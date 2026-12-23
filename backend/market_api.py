"""Six-hour, per-source cache shared by FastAPI workers on the same filesystem."""
import json
import logging
import os
from pathlib import Path
import time

from fastapi import APIRouter, HTTPException, Response
from filelock import FileLock, Timeout

from backend.market_sources import fetch_news, fetch_prices

router = APIRouter(prefix="/api", tags=["market"])
log = logging.getLogger(__name__)
CACHE = Path(os.getenv("PINETWIN_MARKET_CACHE", Path(__file__).resolve().parents[1] / ".market-cache"))
TTL = 6 * 60 * 60


def _read(path):
    try:
        entry = json.loads(path.read_text(encoding="utf-8"))
        if (isinstance(entry, dict) and isinstance(entry.get("checked"), (int, float))
                and isinstance(entry.get("stale"), bool) and "data" in entry):
            return entry
    except FileNotFoundError:
        pass
    except (OSError, ValueError):
        log.warning("Cannot read %s", path, exc_info=True)
    return {}


def _compare_prices(current, previous):
    """Compare like-for-like reports, retaining the baseline across same-day polls."""
    date = current["lastUpdated"]
    if date < previous["lastUpdated"]:
        raise ValueError("DA report predates cached report")
    for price in current["prices"]:
        for old in previous["prices"]:
            if (old["region"], old["variety"]) != (price["region"], price["variety"]):
                continue
            if date > previous["lastUpdated"]:
                price["previous"] = {"price": old["price"], "date": previous["lastUpdated"]}
            elif "previous" in old:
                price["previous"] = old["previous"]
            break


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
        retry = max(1, int(entry.get("checked", time.time() - TTL + 30) + TTL - time.time()))
        raise HTTPException(503, f"Pineapple {name} temporarily unavailable.",
                            headers={"Retry-After": str(retry), "Cache-Control": "no-store"})
    response.headers["X-Data-Stale"] = str(entry["stale"]).lower()
    response.headers["X-Refresh-After"] = str(max(1, int(entry["checked"] + TTL - time.time()) + 1))
    response.headers["Cache-Control"] = "no-store"
    return entry["data"]


@router.get("/pineapple-price")
def pineapple_price(response: Response) -> dict:
    return _serve("price", fetch_prices, response)


@router.get("/pineapple-news")
def pineapple_news(response: Response) -> list[dict]:
    return _serve("news", fetch_news, response)
