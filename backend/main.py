import datetime as dt
import json, os, re, shutil, sys, tempfile, threading, time, uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
_HERE = Path(__file__).resolve().parent
# Vercel may load this as top-level `main` with backend/ as the service root,
# where `backend` is not importable. Keep `backend.*` imports working whether
# the repo layout is preserved or the service root is flattened.
if (ROOT / "backend" / "main.py").is_file():
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
elif "backend" not in sys.modules:
    import types

    _backend = types.ModuleType("backend")
    _backend.__path__ = [str(_HERE)]
    sys.modules["backend"] = _backend

from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from backend.terrain_engine import build_twin
from backend import field_services as fs
from backend.market_api import router as market_router

# Vercel functions are read-only except /tmp, so keep writable data there.
STORAGE = Path(
    os.getenv("PINETWIN_STORAGE")
    or (
        Path(tempfile.gettempdir()) / "pinetwin"
        if os.getenv("VERCEL")
        else ROOT / "storage"
    )
)
FIELDS = STORAGE / "fields"
FIELDS.mkdir(parents=True, exist_ok=True)
# Writable storage may be ephemeral (/tmp on Vercel): seed it with the fields
# shipped in the repo so the viewer can still list and open them.
_SEEDED = ROOT / "storage" / "fields"
if STORAGE.resolve() != (ROOT / "storage").resolve() and _SEEDED.is_dir():
    for _src in _SEEDED.glob("*"):
        _dst = FIELDS / _src.name
        if _src.is_dir() and not _dst.exists():
            try:
                shutil.copytree(_src, _dst)
            except OSError:
                pass
JOBS: dict = {}
MAX_JOBS = max(1, int(os.getenv("PINETWIN_MAX_JOBS", "2")))
ADMIN_TOKEN = os.getenv("PINETWIN_ADMIN_TOKEN", "")
JOB_TTL = 3600
app = FastAPI(title="PineTwin")
app.include_router(market_router)


class Req(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    radius: float = Field(default=400, ge=100, le=1500)
    name: str = Field(default="", max_length=80)


def _atomic_write(path: Path, text: str):
    tmp = path.with_name(path.name + f".{uuid.uuid4().hex[:6]}.tmp")
    tmp.write_text(text)
    tmp.replace(path)


def _is_loopback(request: Request) -> bool:
    host = request.client.host if request.client else ""
    return host in {"127.0.0.1", "::1", "localhost", "testclient"}


def _require_admin(request: Request):
    """Mutating admin actions: token when configured, otherwise loopback only."""
    if ADMIN_TOKEN:
        if request.headers.get("x-admin-token") == ADMIN_TOKEN:
            return
        raise HTTPException(403, "Admin token required")
    if _is_loopback(request):
        return
    raise HTTPException(403, "Set PINETWIN_ADMIN_TOKEN to allow remote admin actions")


def _prune_jobs():
    now = time.time()
    for jid, job in list(JOBS.items()):
        if (
            job.get("status") in {"done", "error"}
            and now - job.get("finished", now) > JOB_TTL
        ):
            JOBS.pop(jid, None)


def run_job(jid: str, r: Req):
    job = JOBS[jid]
    try:
        d = FIELDS / jid
        d.mkdir(exist_ok=True)
        stats = build_twin(
            r.lat,
            r.lon,
            r.radius,
            str(d / "twin.glb"),
            plants_path=str(d / "plants.json"),
            progress=lambda p, m: job.update(progress=p, message=m),
        )
        meta = {
            "id": jid,
            "name": r.name.strip() or time.strftime("Field %d %b %H:%M"),
            "lat": r.lat,
            "lon": r.lon,
            "radius": r.radius,
            "created": time.time(),
            **stats,
        }
        _atomic_write(d / "meta.json", json.dumps(meta))
        job.update(status="done", progress=1, message="Done", field=meta)
    except Exception as ex:
        job.update(status="error", message=f"{type(ex).__name__}: {ex}")
    finally:
        job["finished"] = time.time()


@app.post("/api/twin")
def start(r: Req):
    _prune_jobs()
    if sum(1 for j in JOBS.values() if j.get("status") == "running") >= MAX_JOBS:
        raise HTTPException(429, "Too many builds in progress; try again shortly")
    jid = uuid.uuid4().hex[:8]
    JOBS[jid] = {"status": "running", "progress": 0.0, "message": "Starting"}
    threading.Thread(target=run_job, args=(jid, r), daemon=True).start()
    return {"job": jid}


@app.get("/api/twin/{jid}")
def status(jid: str):
    if jid not in JOBS:
        raise HTTPException(404, "Unknown job")
    return JOBS[jid]


@app.get("/api/fields")
def fields():
    out = []
    for f in FIELDS.glob("*/meta.json"):
        try:
            out.append(json.loads(f.read_text()))
        except Exception:
            pass
    return sorted(out, key=lambda m: m.get("created", 0), reverse=True)


@app.delete("/api/fields/{fid}")
def delete(fid: str, request: Request):
    _require_admin(request)
    if not re.fullmatch(r"[a-f0-9]{8}", fid):
        raise HTTPException(400, "Bad id")
    d = FIELDS / fid
    if not d.is_dir():
        raise HTTPException(404, "Unknown field")
    try:
        shutil.rmtree(d)
    except OSError as ex:
        raise HTTPException(500, f"Could not delete field: {ex}")
    JOBS.pop(fid, None)
    return {"ok": True}


def _bad(ex):
    return HTTPException(502, f"{type(ex).__name__}: {ex}")


@app.get("/api/weather")
def weather(lat: float, lon: float, plant: str, horizon: int = 720):
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise HTTPException(422, "lat/lon out of range")
    try:
        dt.date.fromisoformat(plant)
    except ValueError:
        raise HTTPException(422, "plant must be an ISO date (YYYY-MM-DD)")
    try:
        return {"days": fs.weather_series(lat, lon, plant, min(max(horizon, 60), 900))}
    except Exception as ex:
        raise _bad(ex)


@app.get("/api/market/places")
def places(lat: float, lon: float):
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise HTTPException(422, "lat/lon out of range")
    try:
        return {"places": fs.nearby_places(lat, lon)}
    except Exception as ex:
        raise _bad(ex)


@app.get("/api/ndvi/{fid}")
def ndvi(fid: str):
    if not re.fullmatch(r"[a-f0-9]{8}", fid):
        raise HTTPException(400, "Bad id")
    d = FIELDS / fid
    mp = d / "meta.json"
    if not mp.exists():
        raise HTTPException(404, "Unknown field")
    cp = d / "ndvi.json"
    if cp.exists() and time.time() - cp.stat().st_mtime < 86400:
        try:
            return json.loads(cp.read_text())
        except (OSError, ValueError):
            cp.unlink(missing_ok=True)
    m = json.loads(mp.read_text())
    try:
        out = fs.ndvi(m["lat"], m["lon"], m["radius"])
    except Exception as ex:
        raise _bad(ex)
    if out.get("grid"):
        try:
            _atomic_write(cp, json.dumps(out))
        except OSError:
            pass
    return out


app.mount("/storage", StaticFiles(directory=STORAGE, check_dir=False), name="storage")
_dist = ROOT / "frontend" / "dist"
if _dist.is_dir():
    app.mount("/", StaticFiles(directory=_dist, html=True), name="frontend")
