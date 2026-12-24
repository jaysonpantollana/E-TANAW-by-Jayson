import json
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import main
from backend.terrain_engine import _height, _mosaic, build_twin


class AdminGuard(TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        self.tmp = self.enterContext(TemporaryDirectory())
        self.fields = Path(self.tmp)
        self.enterContext(patch.object(main, "FIELDS", self.fields))
        self.enterContext(patch.object(main, "ADMIN_TOKEN", ""))

    def _field(self, fid="aaaaaaaa"):
        d = self.fields / fid
        d.mkdir()
        (d / "meta.json").write_text(json.dumps({"id": fid, "created": 1}))
        return d

    def test_delete_rejects_bad_id(self):
        self.assertEqual(400, self.client.delete("/api/fields/nothex").status_code)

    def test_delete_unknown_field_is_404(self):
        self.assertEqual(404, self.client.delete("/api/fields/aaaaaaaa").status_code)

    def test_delete_rejects_active_build(self):
        d = self._field()
        with patch.dict(main.JOBS, {"aaaaaaaa": {"status": "running"}}, clear=True):
            self.assertEqual(409, self.client.delete("/api/fields/aaaaaaaa").status_code)
        self.assertTrue(d.exists())

    def test_delete_loopback_allowed_without_token(self):
        d = self._field()
        r = self.client.delete("/api/fields/aaaaaaaa")
        self.assertEqual(200, r.status_code)
        self.assertFalse(d.exists())

    def test_delete_requires_token_when_configured(self):
        main.ADMIN_TOKEN = "secret"
        d = self._field()
        self.assertEqual(403, self.client.delete("/api/fields/aaaaaaaa").status_code)
        self.assertTrue(d.exists())
        r = self.client.delete(
            "/api/fields/aaaaaaaa", headers={"X-Admin-Token": "secret"}
        )
        self.assertEqual(200, r.status_code)
        self.assertFalse(d.exists())

    def test_fields_lists_saved_meta(self):
        self._field()
        r = self.client.get("/api/fields")
        self.assertEqual(200, r.status_code)
        self.assertEqual("aaaaaaaa", r.json()[0]["id"])

    def test_fields_skips_invalid_metadata(self):
        self._field()
        for fid, content in [("bbbbbbbb", "[]"), ("cccccccc", '{"created": "unknown"}'), ("dddddddd", "invalid")]:
            d = self._field(fid)
            (d / "meta.json").write_text(content)
        self.assertEqual(["aaaaaaaa"], [m["id"] for m in self.client.get("/api/fields").json()])


class RequestValidation(TestCase):
    def setUp(self):
        self.client = TestClient(main.app)

    def test_lat_out_of_range(self):
        self.assertEqual(
            422, self.client.post("/api/twin", json={"lat": 91, "lon": 0}).status_code
        )

    def test_lon_out_of_range(self):
        self.assertEqual(
            422, self.client.post("/api/twin", json={"lat": 0, "lon": 181}).status_code
        )

    def test_radius_bounds(self):
        self.assertEqual(
            422,
            self.client.post(
                "/api/twin", json={"lat": 0, "lon": 0, "radius": 5}
            ).status_code,
        )

    def test_twin_rejects_unbounded_tile_download(self):
        with patch("backend.terrain_engine._dem") as dem:
            for lat, lon in [(90, 0), (0, 180), (-90, 0)]:
                with self.assertRaises(ValueError):
                    build_twin(lat, lon, 100, "unused.glb")
            dem.assert_not_called()

    def test_mosaic_reduces_zoom_for_large_tile_ranges(self):
        with (
            patch("backend.terrain_engine.requests.Session") as session,
            patch("backend.terrain_engine.Image.new"),
            patch("backend.terrain_engine.Image.open"),
        ):
            session.return_value.get.return_value.content = b""
            _mosaic(84.96, 0, 84.99, 0.3, 16, "https://example/{z}/{x}/{y}")
            calls = session.return_value.get.call_args_list
            self.assertLessEqual(len(calls), 256)
            self.assertTrue(all("/16/" not in call.args[0] for call in calls))

    def test_invalid_osm_heights_use_default(self):
        for value in ("", "nan", "inf", "-1", "0"):
            self.assertEqual(6, _height({"height": value}))
        self.assertEqual(13, _height({"height": "13 m"}))


class WeatherValidation(TestCase):
    def setUp(self):
        self.client = TestClient(main.app)

    def test_rejects_non_date_plant(self):
        r = self.client.get(
            "/api/weather", params={"lat": 0, "lon": 0, "plant": "pineapple"}
        )
        self.assertEqual(422, r.status_code)

    def test_rejects_out_of_range_coordinates(self):
        r = self.client.get(
            "/api/weather", params={"lat": 100, "lon": 0, "plant": "2025-01-01"}
        )
        self.assertEqual(422, r.status_code)


class NdviCache(TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        self.tmp = self.enterContext(TemporaryDirectory())
        self.fields = Path(self.tmp)
        self.enterContext(patch.object(main, "FIELDS", self.fields))

    def test_corrupt_cache_is_recomputed_and_rewritten(self):
        d = self.fields / "aaaaaaaa"
        d.mkdir()
        (d / "meta.json").write_text(json.dumps({"lat": 0, "lon": 0, "radius": 100}))
        fresh = {"grid": [1], "mean": 0.5}
        for corrupt in ("{not json", "[]", '{"grid": null}'):
            (d / "ndvi.json").write_text(corrupt)
            with patch.object(main.fs, "ndvi", return_value=fresh):
                r = self.client.get("/api/ndvi/aaaaaaaa")
            self.assertEqual(200, r.status_code)
            self.assertEqual(fresh, r.json())
            self.assertEqual(fresh, json.loads((d / "ndvi.json").read_text()))


class JobBookkeeping(TestCase):
    def setUp(self):
        self.client = TestClient(main.app)

    def test_rejects_when_at_capacity(self):
        with (
            patch.object(main, "MAX_JOBS", 1),
            patch.dict(main.JOBS, {"x": {"status": "running"}}, clear=True),
        ):
            r = self.client.post("/api/twin", json={"lat": 0, "lon": 0})
        self.assertEqual(429, r.status_code)

    def test_prune_removes_only_old_finished_jobs(self):
        old = time.time() - main.JOB_TTL - 1
        with patch.dict(
            main.JOBS,
            {"a": {"status": "done", "finished": old}, "b": {"status": "running"}},
            clear=True,
        ):
            main._prune_jobs()
            self.assertEqual({"b"}, set(main.JOBS))
