"""Six-hour, per-source cache shared by FastAPI workers on the same filesystem."""

from datetime import date, timedelta
import json
import logging
import os
from pathlib import Path
import time

from fastapi import APIRouter, HTTPException, Response
from filelock import FileLock, Timeout

from backend.market_sources import fetch_news, fetch_prices, provider_status

router = APIRouter(prefix="/api", tags=["market"])
log = logging.getLogger(__name__)
CACHE = Path(
    os.getenv(
        "PINETWIN_MARKET_CACHE", Path(__file__).resolve().parents[1] / ".market-cache"
    )
)
TTL = 6 * 60 * 60


def _read(path):
    try:
        entry = json.loads(path.read_text(encoding="utf-8"))
        if (
            isinstance(entry, dict)
            and isinstance(entry.get("checked"), (int, float))
            and isinstance(entry.get("stale"), bool)
            and "data" in entry
        ):
            return entry
    except FileNotFoundError:
        pass
    except (OSError, ValueError):
        log.warning("Cannot read %s", path, exc_info=True)
    return {}


def _compare_prices(current, previous):
    """Compare like-for-like reports, retaining the baseline across same-day polls."""
    stamp = current["lastUpdated"]
    if (
        not isinstance(previous, dict)
        or not isinstance(previous.get("prices"), list)
        or not isinstance(previous.get("lastUpdated"), str)
    ):
        return
    if stamp < previous["lastUpdated"]:
        raise ValueError("DA report predates cached report")
    for price in current["prices"]:
        for old in previous["prices"]:
            if not isinstance(old, dict):
                continue
            if (old.get("region"), old.get("variety")) != (
                price["region"],
                price["variety"],
            ):
                continue
            if stamp > previous["lastUpdated"]:
                price["previous"] = {
                    "price": old["price"],
                    "date": previous["lastUpdated"],
                }
            elif "previous" in old:
                price["previous"] = old["previous"]
            break


def _history_path() -> Path:
    return CACHE / "price-history.jsonl"


def _record_history(data):
    """Append each published retail print once per day, region and variety.

    History is a convenience: a broken or read-only history file must never
    discard a fresh DA report, so every failure here is only logged.
    """
    try:
        day = data.get("lastUpdated")
        if not isinstance(day, str):
            return
        path = _history_path()
        seen = set()
        if path.exists():
            for line in path.read_text(encoding="utf-8").splitlines():
                try:
                    row = json.loads(line)
                    seen.add((row["date"], row["region"], row["variety"]))
                except (ValueError, KeyError, TypeError):
                    continue
        rows = []
        for price in data.get("prices", []):
            key = (day, price["region"], price.get("variety"))
            if (
                key not in seen
                and isinstance(price.get("price"), (int, float))
                and not isinstance(price.get("price"), bool)
            ):
                seen.add(key)
                rows.append(
                    {
                        "date": day,
                        "region": price["region"],
                        "variety": price.get("variety"),
                        "price": price["price"],
                    }
                )
        if rows:
            with path.open("a", encoding="utf-8") as handle:
                for row in rows:
                    handle.write(json.dumps(row, allow_nan=False) + "\n")
    except (OSError, ValueError, TypeError, KeyError):
        log.warning("Cannot record price history", exc_info=True)


def _refresh(name, path, fetch):
    # Recheck after acquiring the lock. Neither worker races nor failed attempts
    # should turn repeated page views into repeated upstream requests.
    entry = _read(path)
    if time.time() - entry.get("checked", 0) < TTL:
        return entry
    old = entry.get("data")
    try:
        data = fetch()
        if name == "price" and old:
            _compare_prices(data, old)
        if name == "price":
            _record_history(data)
        entry = {"data": data, "stale": False}
    except Exception:
        log.warning("Pineapple %s refresh failed", name, exc_info=True)
        entry = {"data": old, "stale": True}
    entry["checked"] = time.time()
    temp = path.with_suffix(".tmp")
    try:
        temp.write_text(json.dumps(entry, allow_nan=False), encoding="utf-8")
        temp.replace(path)
    except OSError:
        log.exception("Cannot persist %s", path)
    return entry


def _serve(name, fetch, response):
    path = CACHE / ("news-30d.json" if name == "news" else "price.json")
    entry = _read(path)
    if time.time() - entry.get("checked", 0) >= TTL:
        try:
            CACHE.mkdir(parents=True, exist_ok=True)
            with FileLock(str(path) + ".lock", timeout=0 if entry.get("data") else 20):
                entry = _refresh(name, path, fetch)
        except (Timeout, OSError):
            entry["stale"] = True
            if not entry.get("data"):
                log.warning("Market cache unavailable", exc_info=True)
    if not entry.get("data"):
        retry = max(
            1, int(entry.get("checked", time.time() - TTL + 30) + TTL - time.time())
        )
        raise HTTPException(
            503,
            f"Pineapple {name} temporarily unavailable.",
            headers={"Retry-After": str(retry), "Cache-Control": "no-store"},
        )
    response.headers["X-Data-Stale"] = str(entry["stale"]).lower()
    response.headers["X-Refresh-After"] = str(
        max(1, int(entry["checked"] + TTL - time.time()) + 1)
    )
    response.headers["Cache-Control"] = "no-store"
    return entry["data"]


@router.get("/pineapple-price")
def pineapple_price(response: Response) -> dict:
    return _serve("price", fetch_prices, response)


@router.get("/pineapple-news")
def pineapple_news(response: Response) -> list[dict]:
    return _serve("news", fetch_news, response)


@router.get("/pineapple-history")
def pineapple_history(response: Response, days: int = 90) -> dict:
    """Every recorded DA retail print, grouped into one series per region and variety."""
    response.headers["Cache-Control"] = "no-store"
    latest = {}
    try:
        for line in _history_path().read_text(encoding="utf-8").splitlines():
            try:
                row = json.loads(line)
                key = (row["date"], row["region"], row["variety"])
                if (
                    isinstance(row["date"], str)
                    and isinstance(row["region"], str)
                    and isinstance(row["price"], (int, float))
                    and not isinstance(row["price"], bool)
                    and row["price"] > 0
                ):
                    date.fromisoformat(row["date"])
                    latest[key] = row
            except (ValueError, KeyError, TypeError):
                continue
    except FileNotFoundError:
        pass
    except (OSError, ValueError):
        log.warning("Cannot read price history", exc_info=True)
    current = _read(CACHE / "price.json").get("data")
    prices = current.get("prices") if isinstance(current, dict) else None
    try:
        stamp = date.fromisoformat(current["lastUpdated"])
    except (KeyError, TypeError, ValueError):
        stamp = None
    if stamp and isinstance(prices, list):
        for price in prices:
            try:
                if (
                    isinstance(price["price"], (int, float))
                    and not isinstance(price["price"], bool)
                    and isinstance(price["region"], str)
                    and price["price"] > 0
                ):
                    latest[
                        (current["lastUpdated"], price["region"], price.get("variety"))
                    ] = {
                        "date": current["lastUpdated"],
                        "region": price["region"],
                        "variety": price.get("variety"),
                        "price": price["price"],
                    }
            except (KeyError, TypeError):
                continue
    rows = sorted(latest.values(), key=lambda r: (r["date"], r["region"]))
    if days > 0 and rows:
        try:
            cutoff = date.fromisoformat(rows[-1]["date"]) - timedelta(days=days - 1)
            rows = [r for r in rows if date.fromisoformat(r["date"]) >= cutoff]
        except (ValueError, TypeError):
            pass
    series = {}
    for row in rows:
        series.setdefault((row["region"], row["variety"]), []).append(
            {"date": row["date"], "price": row["price"]}
        )
    return {
        "commodity": "Pineapple",
        "currency": "PHP",
        "unit": "kg",
        "source": "Department of Agriculture daily price index",
        "series": [
            {"region": region, "variety": variety, "points": points}
            for (region, variety), points in series.items()
        ],
    }


@router.get("/market/sources")
def market_source_status() -> dict:
    return {"providers": provider_status()}
