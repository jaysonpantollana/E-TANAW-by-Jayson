"""Read the DA Daily Price Index and Google News RSS without browser requests."""

from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from io import BytesIO
import logging
import os
import re
import time
from urllib.parse import quote_plus, urljoin, urlsplit

from defusedxml import ElementTree
import httpx
from pypdf import PdfReader

log = logging.getLogger(__name__)

INDEX = "https://www.da.gov.ph/price-monitoring/"
QUERY = "pineapple Philippines (agriculture OR farming OR prices OR exports) when:30d"
NEWS = f"https://news.google.com/rss/search?q={quote_plus(QUERY)}&hl=en-PH&gl=PH&ceid=PH:en"
HEADERS = {"User-Agent": "PineTwin/1.0 (agricultural price monitoring)"}
MANILA = timezone(timedelta(hours=8))
MONTHS = "january february march april may june july august september october november december".split()
REPORT_DATE = re.compile(
    r"\b(" + "|".join(MONTHS) + r")\s+(\d{1,2}),?\s+(\d{4})\b", re.I
)
REGION = re.compile(
    r"^(?:National Capital Region(?:\s*\(NCR\))?|NCR|Region\s+(?:[IVX]+|\d+)(?:-[AB])?"
    r"(?:\s*(?:[-–:]|\().+)?|[A-Za-z -]+ Region(?:\s*\([A-Za-z -]+\))?)$",
    re.I,
)


def download(client: httpx.Client, url: str, limit: int, deadline: float) -> bytes:
    remaining = deadline - time.monotonic()
    if remaining <= 0:
        raise TimeoutError("Feed deadline exceeded")
    with client.stream("GET", url, timeout=min(remaining, 6)) as response:
        response.raise_for_status()
        data = bytearray()
        for block in response.iter_bytes():
            if time.monotonic() > deadline:
                raise TimeoutError("Feed deadline exceeded")
            if len(data) + len(block) > limit:
                raise ValueError("Feed exceeded size limit")
            data.extend(block)
        return bytes(data)


def report_url(html: str) -> str:
    # The DA lists newest first, with weekly and regional archives on the same page.
    for href in re.findall(r"""\bhref\s*=\s*["']([^"']+\.pdf)["']""", html, re.I):
        url = urljoin(INDEX, href)
        if re.fullmatch(
            r"https://(?:www\.)?da\.gov\.ph/wp-content/uploads/\d{4}/\d{2}/"
            r"Daily-Price-Index-[\w.-]+\.pdf",
            url,
            re.I,
        ):
            return url
    raise ValueError("Missing daily DA report link")


def parse_prices(text: str) -> dict:
    """Extract only published retail averages with a confirmed kilogram unit."""
    header = " ".join(text[:1200].split())
    stamp = REPORT_DATE.search(header)
    if (
        not stamp
        or not re.search(r"daily price index", header, re.I)
        or not re.search(r"(?:prevailing|average)\s+retail\s+price", header, re.I)
    ):
        raise ValueError("Unrecognized DA report")
    month, day, year = stamp.groups()
    as_of = date(int(year), MONTHS.index(month.lower()) + 1, int(day))
    if as_of > datetime.now(MANILA).date():
        raise ValueError("Future DA report")
    kg_default = bool(
        re.search(
            r"agri-fishery commodities except eggs?\s*:\s*pesos?\s+per\s+kilogram",
            text,
            re.I,
        )
    )
    region = None
    prices = []
    for raw in text.splitlines():
        line = " ".join(raw.split())
        if REGION.fullmatch(line):
            region = (
                "NCR" if line.lower().startswith(("national capital", "ncr")) else line
            )
            continue
        row = re.fullmatch(
            r"Pineapple\b(.*?)\s+(?:₱|PHP)?\s*(\d{1,4}(?:\.\d{1,2})?)"
            r"(?:\s*/\s*kg)?",
            line,
            re.I,
        )
        if not region or not row:
            continue
        spec, amount = row.groups()
        if not kg_default and not re.search(r"\b(?:kg|kilogram)\b", line, re.I):
            continue
        if re.search(
            r"\b(?:pieces?|pcs?|cans?|juice|slices?|dried|bottles?|pack|each|g|grams?|lbs?)\b",
            spec,
            re.I,
        ):
            continue
        spec = re.sub(r"\b1\s*(?:kg|kilogram)\b", "", spec, flags=re.I)
        if re.search(r"\d", re.sub(r"\bMD-?2\b", "", spec, flags=re.I)):
            continue
        variety = re.sub(
            r"\b(?:ripe|variety|kg|kilogram|per|average)\b", "", spec, flags=re.I
        )
        variety = (
            " ".join(re.sub(r"[(),:/]", " ", variety).strip(" -–").split()) or None
        )
        price = {"region": region, "variety": variety, "price": float(amount)}
        if price["price"] > 0 and price not in prices:
            prices.append(price)
    if not prices:
        raise ValueError("No pineapple retail price per kg in report")
    return {
        "commodity": "Pineapple",
        "prices": prices,
        "currency": "PHP",
        "unit": "kg",
        "lastUpdated": as_of.isoformat(),
    }


def fetch_prices() -> dict:
    deadline = time.monotonic() + 12
    with httpx.Client(headers=HEADERS) as client:
        index = download(client, INDEX, 4_000_000, deadline)
        url = report_url(index.decode("utf-8", errors="replace"))
        pdf = download(client, url, 6_000_000, deadline)
    if not pdf.startswith(b"%PDF-"):
        raise ValueError("DA did not return a PDF")
    reader = PdfReader(BytesIO(pdf))
    if len(reader.pages) > 50:
        raise ValueError("Unexpected DA report length")
    return parse_prices("\n".join(page.extract_text() for page in reader.pages))


def parse_news(xml: bytes) -> list[dict]:
    items = []
    root = ElementTree.fromstring(xml, forbid_dtd=True)
    for item in root.findall("./channel/item"):
        title, link, published, source = (
            (item.findtext(field) or "").strip()
            for field in ("title", "link", "pubDate", "source")
        )
        try:
            url = urlsplit(link)
            dt = parsedate_to_datetime(published)
        except (ValueError, OverflowError, TypeError):
            continue
        if (
            url.scheme != "https"
            or not url.hostname
            or url.username
            or dt.tzinfo is None
            or not source
        ):
            continue
        title = title.removesuffix(" - " + source).strip()
        if title:
            items.append(
                {
                    "title": title,
                    "link": link,
                    "source": source,
                    "pubDate": dt.astimezone(timezone.utc).isoformat(),
                }
            )
    recent = {}
    for article in sorted(items, key=lambda a: a["pubDate"], reverse=True):
        recent.setdefault(article["link"], article)
        if len(recent) == 6:
            break
    if not recent:
        raise ValueError("No usable Google News articles")
    return list(recent.values())


def _clean_article(title: str, link: str, source: str, published: str) -> dict | None:
    try:
        url = urlsplit(link)
        dt = datetime.fromisoformat(published.replace("Z", "+00:00"))
    except (ValueError, TypeError, AttributeError):
        return None
    if (
        url.scheme != "https"
        or not url.hostname
        or url.username
        or dt.tzinfo is None
        or not title
        or not source
    ):
        return None
    return {
        "title": title.strip(),
        "link": link,
        "source": source.strip(),
        "pubDate": dt.astimezone(timezone.utc).isoformat(),
    }


def _api_news() -> list[dict]:
    """Optional paid or keyed feeds; a missing key or failure never breaks the RSS feed."""
    articles = []
    gnews = os.getenv("GNEWS_KEY")
    if gnews:
        try:
            r = httpx.get(
                "https://gnews.io/api/v4/search",
                timeout=6,
                params={
                    "q": '"pineapple" Philippines',
                    "lang": "en",
                    "max": 10,
                    "token": gnews,
                },
            )
            r.raise_for_status()
            articles += [
                a
                for item in r.json().get("articles", [])
                if (
                    a := _clean_article(
                        item.get("title", ""),
                        item.get("url", ""),
                        (item.get("source") or {}).get("name", "GNews"),
                        item.get("publishedAt", ""),
                    )
                )
            ]
        except Exception:
            log.warning("GNews fetch failed", exc_info=True)
    newsapi = os.getenv("NEWSAPI_KEY")
    if newsapi:
        try:
            r = httpx.get(
                "https://newsapi.org/v2/everything",
                timeout=6,
                params={
                    "q": "pineapple Philippines",
                    "language": "en",
                    "sortBy": "publishedAt",
                    "pageSize": 10,
                    "apiKey": newsapi,
                },
            )
            r.raise_for_status()
            articles += [
                a
                for item in r.json().get("articles", [])
                if (
                    a := _clean_article(
                        item.get("title", ""),
                        item.get("url", ""),
                        (item.get("source") or {}).get("name", "NewsAPI"),
                        item.get("publishedAt", ""),
                    )
                )
            ]
        except Exception:
            log.warning("NewsAPI fetch failed", exc_info=True)
    return articles


def fetch_news() -> list[dict]:
    articles, errors = [], []
    try:
        with httpx.Client(headers=HEADERS) as client:
            articles = parse_news(
                download(client, NEWS, 2_000_000, time.monotonic() + 8)
            )
    except Exception as error:
        errors.append(error)
    articles += _api_news()
    unique = {}
    for article in sorted(articles, key=lambda a: a["pubDate"], reverse=True):
        unique.setdefault(article["title"].casefold(), article)
    if not unique:
        raise errors[0] if errors else ValueError("No usable news articles")
    return list(unique.values())[:6]


def provider_status() -> list[dict]:
    """Which market sources this deployment can actually read, and how each is reached."""
    return [
        {
            "id": "da",
            "label": "DA Bantay Presyo",
            "access": "Daily price index PDF",
            "role": "Retail prices",
            "configured": True,
            "free": True,
        },
        {
            "id": "gnews",
            "label": "GNews",
            "access": "REST API",
            "role": "Market news",
            "configured": bool(os.getenv("GNEWS_KEY")),
            "free": "tier",
        },
        {
            "id": "newsapi",
            "label": "NewsAPI",
            "access": "REST API",
            "role": "Market news",
            "configured": bool(os.getenv("NEWSAPI_KEY")),
            "free": "tier",
        },
    ]
