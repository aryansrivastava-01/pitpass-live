#!/usr/bin/env python3
"""PitPass 2.0 unified backend:
- Local mode: SQLite (zero pip dependencies needed)
- Cloud mode: PostgreSQL via DATABASE_URL (persistent 24/7 storage)
- Unified mode: Also serves built React frontend from PITPASS_STATIC_DIR
"""
import csv
import io
import json
import mimetypes
import os
import sqlite3
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

try:
    import psycopg
    from psycopg.rows import dict_row
except ImportError:
    psycopg = None
    dict_row = None

DB = os.getenv("PITPASS_DB", os.path.join(os.path.dirname(__file__), "pitpass.db"))
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
KEY = os.getenv("DEVICE_KEY", "change-me")
STALE = int(os.getenv("STALE_SECONDS", "300"))
PORT = int(os.getenv("PORT", "8000"))
ORIGIN = os.getenv("ALLOW_ORIGIN", "*")
SEED_INITIAL = os.getenv("SEED_INITIAL", "1") == "1"
DEFAULT_DIST = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "pitpass-frontend", "dist"))
STATIC_DIR = os.getenv("PITPASS_STATIC_DIR", DEFAULT_DIST)
SEED_FILE = os.path.join(os.path.dirname(__file__), "seed_initial.json")

USE_PG = DATABASE_URL.startswith(("postgres://", "postgresql://"))
if USE_PG and psycopg is None:
    raise RuntimeError("DATABASE_URL is set to PostgreSQL, but psycopg is not installed.")

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("video/mp4", ".mp4")

RANGES = {
    "temp": (-5, 60),
    "tds": (0, 5000),
    "ec": (0, 20000),
    "turbidity": (0, 5000),
    "battery": (0, 100),
    "ph": (0, 14),
    "air_temp": (-40, 80),
    "humidity": (0, 100),
    "lm35": (-5, 110),
    "rain": (0, 1),
    "pv_a_v": (0, 120),
    "pv_a_i": (0, 50),
    "pv_b_v": (0, 120),
    "pv_b_i": (0, 50),
    "pv_energy_wh": (0, 1000000),
    "batt_v": (0, 120),
    "batt_i": (-60, 60),
    "batt_temp": (-20, 85),
    "batt_soc": (0, 100),
    "load_v": (0, 120),
    "load_i": (0, 60),
    "grid_available": (0, 1),
    "grid_import_w": (0, 50000),
    "grid_energy_wh": (0, 1000000),
}

TEXT_COLS = ("bms_alarm", "source")


def _pg_url():
    if DATABASE_URL.startswith("postgres://"):
        return "postgresql://" + DATABASE_URL[len("postgres://"):]
    return DATABASE_URL


def db_connect():
    if USE_PG:
        return psycopg.connect(_pg_url(), row_factory=dict_row)
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    return c


def db_exec(cur, sql, params=()):
    if USE_PG:
        sql = sql.replace("?", "%s")
    cur.execute(sql, params)
    return cur


def init_db():
    with db_connect() as c:
        cur = c.cursor()
        if USE_PG:
            cur.execute(
                """CREATE TABLE IF NOT EXISTS telemetry(
                    id SERIAL PRIMARY KEY,
                    pit TEXT,
                    ts DOUBLE PRECISION,
                    temp DOUBLE PRECISION, tds DOUBLE PRECISION, ec DOUBLE PRECISION,
                    turbidity DOUBLE PRECISION, battery DOUBLE PRECISION, ph DOUBLE PRECISION,
                    faults TEXT
                )"""
            )
            cur.execute("CREATE INDEX IF NOT EXISTS i_pit_ts ON telemetry(pit, ts)")
            cur.execute(
                "SELECT column_name FROM information_schema.columns WHERE table_name='telemetry'"
            )
            have = {r["column_name"] for r in cur.fetchall()}
            for k in RANGES:
                if k not in have:
                    cur.execute(f"ALTER TABLE telemetry ADD COLUMN IF NOT EXISTS {k} DOUBLE PRECISION")
            for tc in TEXT_COLS:
                if tc not in have:
                    cur.execute(f"ALTER TABLE telemetry ADD COLUMN IF NOT EXISTS {tc} TEXT")
        else:
            cur.execute(
                """CREATE TABLE IF NOT EXISTS telemetry(
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    pit TEXT,
                    ts REAL,
                    temp REAL, tds REAL, ec REAL, turbidity REAL, battery REAL, ph REAL, faults TEXT
                )"""
            )
            cur.execute("CREATE INDEX IF NOT EXISTS i_pit_ts ON telemetry(pit, ts)")
            have = {r["name"] for r in cur.execute("PRAGMA table_info(telemetry)").fetchall()}
            for k in RANGES:
                if k not in have:
                    cur.execute(f"ALTER TABLE telemetry ADD COLUMN {k} REAL")
            for tc in TEXT_COLS:
                if tc not in have:
                    cur.execute(f"ALTER TABLE telemetry ADD COLUMN {tc} TEXT")

        if SEED_INITIAL and os.path.isfile(SEED_FILE):
            cur.execute("SELECT COUNT(*) AS cnt FROM telemetry")
            row = cur.fetchone()
            count = row["cnt"] if isinstance(row, dict) else row[0]
            if count == 0:
                with open(SEED_FILE, "r", encoding="utf-8") as f:
                    seed_rows = json.load(f)
                seed_cols = ["pit", "ts", "temp", "tds", "ec", "turbidity", "battery", "ph", "faults", "air_temp", "humidity", "lm35", "rain", "source"]
                placeholders = ",".join(["%s" if USE_PG else "?"] * len(seed_cols))
                sql = f"INSERT INTO telemetry({','.join(seed_cols)}) VALUES({placeholders})"
                for sr in seed_rows:
                    cur.execute(
                        sql,
                        (
                            sr.get("pit", "JH-001"),
                            sr.get("ts"),
                            sr.get("temp"),
                            sr.get("tds"),
                            sr.get("ec"),
                            sr.get("turbidity"),
                            sr.get("battery"),
                            sr.get("ph"),
                            sr.get("faults") or "",
                            sr.get("air_temp"),
                            sr.get("humidity"),
                            sr.get("lm35"),
                            sr.get("rain"),
                            "esp32-seed",
                        ),
                    )
        c.commit()


init_db()


def clean(p):
    """Missing or impossible values become NULL (shown as 'No data'), never a made-up number."""
    out, faults = {}, []
    for k, (lo, hi) in RANGES.items():
        v = p.get(k)
        if v is None:
            out[k] = None
            continue
        try:
            v = float(v)
        except (TypeError, ValueError):
            out[k] = None
            faults.append(k)
            continue
        if v != v or not (lo <= v <= hi):
            out[k] = None
            faults.append(k)
        else:
            out[k] = round(v, 3 if k in ("pv_a_i", "pv_b_i", "batt_i", "load_i") else 2)
    bms_alarm = str(p.get("bms_alarm") or "").strip()[:40] or None
    source = str(p.get("source") or "esp32").strip()[:30] or "esp32"
    return out, faults, bms_alarm, source


def enrich_row(row):
    """Compute derived electrical quantities (P = V * I, mismatch %) without fabricating missing inputs."""
    d = dict(row)
    pa = round(d["pv_a_v"] * d["pv_a_i"], 2) if d.get("pv_a_v") is not None and d.get("pv_a_i") is not None else None
    pb = round(d["pv_b_v"] * d["pv_b_i"], 2) if d.get("pv_b_v") is not None and d.get("pv_b_i") is not None else None
    d["pv_a_w"] = pa
    d["pv_b_w"] = pb
    d["pv_total_w"] = round((pa or 0.0) + (pb or 0.0), 2) if (pa is not None or pb is not None) else None
    if pa is not None and pb is not None and max(pa, pb) > 0.05:
        d["mismatch_pct"] = round(abs(pa - pb) / max(pa, pb) * 100.0, 1)
    else:
        d["mismatch_pct"] = None
    d["batt_w"] = (
        round(d["batt_v"] * d["batt_i"], 2)
        if d.get("batt_v") is not None and d.get("batt_i") is not None
        else None
    )
    d["load_w"] = (
        round(d["load_v"] * d["load_i"], 2)
        if d.get("load_v") is not None and d.get("load_i") is not None
        else None
    )
    return d


def integrate_energy(rows):
    pv_wh = 0.0
    load_wh = 0.0
    grid_wh = 0.0
    has_pv = False
    has_load = False
    for i in range(1, len(rows)):
        prev_r, cur_r = rows[i - 1], rows[i]
        dt = cur_r["ts"] - prev_r["ts"]
        if dt <= 0 or dt > 1800:
            continue
        if cur_r.get("pv_total_w") is not None:
            has_pv = True
            pv_wh += cur_r["pv_total_w"] * dt / 3600.0
        if cur_r.get("load_w") is not None:
            has_load = True
            load_wh += cur_r["load_w"] * dt / 3600.0
        if cur_r.get("grid_import_w") is not None:
            grid_wh += cur_r["grid_import_w"] * dt / 3600.0
    return {
        "pv_integrated_wh": round(pv_wh, 3) if has_pv else None,
        "load_integrated_wh": round(load_wh, 3) if has_load else None,
        "grid_integrated_wh": round(grid_wh, 3) if has_load else None,
    }


CSV_HEADERS = [
    "id", "pit", "timestamp_epoch", "timestamp_iso_utc", "source",
    "temp_c", "tds_ppm", "ec_us_cm", "turbidity_rel", "ph",
    "air_temp_c", "humidity_pct", "lm35_c", "rain_wet", "battery_pct",
    "pv_a_v", "pv_a_i", "pv_a_w", "pv_b_v", "pv_b_i", "pv_b_w", "pv_total_w",
    "mismatch_pct", "pv_energy_wh", "batt_v", "batt_i", "batt_w",
    "batt_soc_pct", "batt_temp_c", "bms_alarm", "load_v", "load_i", "load_w",
    "grid_available", "grid_import_w", "grid_energy_wh", "faults", "validation_status",
]


class H(BaseHTTPRequestHandler):
    def _cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", ORIGIN)
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Device-Key")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def _send(self, code, obj=None):
        body = b"" if obj is None else json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self._cors_headers()
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _send_csv(self, filename, content_bytes):
        self.send_response(200)
        self.send_header("Content-Type", "text/csv; charset=utf-8")
        self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self._cors_headers()
        self.send_header("Content-Length", str(len(content_bytes)))
        self.end_headers()
        self.wfile.write(content_bytes)

    def _serve_static(self, req_path):
        if not STATIC_DIR or not os.path.isdir(STATIC_DIR):
            return self._send(404, {"error": "not found"})

        clean_path = req_path.lstrip("/") or "index.html"
        target = os.path.abspath(os.path.join(STATIC_DIR, clean_path))
        root_abs = os.path.abspath(STATIC_DIR)
        if not (target == root_abs or target.startswith(root_abs + os.sep)):
            return self._send(403, {"error": "forbidden"})

        if not os.path.isfile(target):
            # SPA fallback for routes without a file extension
            if "." not in os.path.basename(clean_path):
                target = os.path.join(root_abs, "index.html")
            else:
                return self._send(404, {"error": "not found"})

        if not os.path.isfile(target):
            return self._send(404, {"error": "not found"})

        ctype, _ = mimetypes.guess_type(target)
        ctype = ctype or "application/octet-stream"
        size = os.path.getsize(target)
        range_hdr = self.headers.get("Range")

        if range_hdr and range_hdr.startswith("bytes="):
            try:
                spec = range_hdr.replace("bytes=", "", 1).split(",")[0].strip()
                s_str, e_str = spec.split("-", 1)
                start = int(s_str) if s_str else 0
                end = int(e_str) if e_str else size - 1
                end = min(end, size - 1)
                if start > end or start >= size:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.end_headers()
                    return
                length = end - start + 1
                self.send_response(206)
                self.send_header("Content-Type", ctype)
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                self.send_header("Content-Length", str(length))
                self.end_headers()
                with open(target, "rb") as f:
                    f.seek(start)
                    self.wfile.write(f.read(length))
                return
            except Exception:
                pass

        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(size))
        if target.endswith(".html"):
            self.send_header("Cache-Control", "no-cache")
        elif "/assets/" in target:
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        self.end_headers()
        with open(target, "rb") as f:
            while True:
                chunk = f.read(65536)
                if not chunk:
                    break
                self.wfile.write(chunk)

    def log_message(self, *a):
        pass

    def do_OPTIONS(self):
        self._send(204)

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path == "/health":
            return self._send(200, {"ok": True, "version": "2.0", "db": "postgres" if USE_PG else "sqlite"})

        if u.path in ("/api/telemetry/history", "/api/telemetry/latest"):
            pit = (q.get("pit", ["JH-001"])[0])[:40]
            try:
                n = max(1, min(int(q.get("limit", ["120"])[0]), 2000))
            except ValueError:
                n = 120
            if u.path.endswith("latest"):
                n = 1
            with db_connect() as c:
                cur = c.cursor()
                db_exec(cur, "SELECT COUNT(*) AS cnt FROM telemetry WHERE pit=?", (pit,))
                cnt_row = cur.fetchone()
                total_count = cnt_row["cnt"] if isinstance(cnt_row, dict) else cnt_row[0]
                db_exec(cur, "SELECT * FROM telemetry WHERE pit=? ORDER BY ts DESC LIMIT ?", (pit, n))
                raw_rows = cur.fetchall()
            rows = [enrich_row(r) for r in reversed(raw_rows)]
            last = rows[-1]["ts"] if rows else None
            return self._send(
                200,
                {
                    "pit": pit,
                    "rows": rows,
                    "total_count": total_count,
                    "last_seen": last,
                    "stale": last is None or time.time() - last > STALE,
                    "energy_summary": integrate_energy(rows),
                },
            )

        if u.path == "/api/telemetry/export.csv":
            pit = (q.get("pit", ["JH-001"])[0])[:40]
            with db_connect() as c:
                cur = c.cursor()
                db_exec(cur, "SELECT * FROM telemetry WHERE pit=? ORDER BY ts ASC", (pit,))
                raw_rows = cur.fetchall()
            buf = io.StringIO()
            buf.write("\ufeff")
            w = csv.writer(buf)
            w.writerow(CSV_HEADERS)
            for raw in raw_rows:
                r = enrich_row(raw)
                iso = datetime.fromtimestamp(r["ts"], tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
                w.writerow([
                    r.get("id"),
                    r.get("pit"),
                    round(r["ts"], 3) if r.get("ts") is not None else "",
                    iso,
                    r.get("source") or "esp32",
                    r.get("temp") if r.get("temp") is not None else "",
                    r.get("tds") if r.get("tds") is not None else "",
                    r.get("ec") if r.get("ec") is not None else "",
                    r.get("turbidity") if r.get("turbidity") is not None else "",
                    r.get("ph") if r.get("ph") is not None else "",
                    r.get("air_temp") if r.get("air_temp") is not None else "",
                    r.get("humidity") if r.get("humidity") is not None else "",
                    r.get("lm35") if r.get("lm35") is not None else "",
                    r.get("rain") if r.get("rain") is not None else "",
                    r.get("battery") if r.get("battery") is not None else "",
                    r.get("pv_a_v") if r.get("pv_a_v") is not None else "",
                    r.get("pv_a_i") if r.get("pv_a_i") is not None else "",
                    r.get("pv_a_w") if r.get("pv_a_w") is not None else "",
                    r.get("pv_b_v") if r.get("pv_b_v") is not None else "",
                    r.get("pv_b_i") if r.get("pv_b_i") is not None else "",
                    r.get("pv_b_w") if r.get("pv_b_w") is not None else "",
                    r.get("pv_total_w") if r.get("pv_total_w") is not None else "",
                    r.get("mismatch_pct") if r.get("mismatch_pct") is not None else "",
                    r.get("pv_energy_wh") if r.get("pv_energy_wh") is not None else "",
                    r.get("batt_v") if r.get("batt_v") is not None else "",
                    r.get("batt_i") if r.get("batt_i") is not None else "",
                    r.get("batt_w") if r.get("batt_w") is not None else "",
                    r.get("batt_soc") if r.get("batt_soc") is not None else "",
                    r.get("batt_temp") if r.get("batt_temp") is not None else "",
                    r.get("bms_alarm") or "",
                    r.get("load_v") if r.get("load_v") is not None else "",
                    r.get("load_i") if r.get("load_i") is not None else "",
                    r.get("load_w") if r.get("load_w") is not None else "",
                    r.get("grid_available") if r.get("grid_available") is not None else "",
                    r.get("grid_import_w") if r.get("grid_import_w") is not None else "",
                    r.get("grid_energy_wh") if r.get("grid_energy_wh") is not None else "",
                    r.get("faults") or "",
                    "Screening telemetry - calibration and lab validation required",
                ])
            safe_pit = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in pit)
            return self._send_csv(f"PitPass-{safe_pit}-full-telemetry.csv", buf.getvalue().encode("utf-8"))

        if u.path.startswith("/api/"):
            return self._send(404, {"error": "not found"})

        return self._serve_static(u.path)

    def do_POST(self):
        if urlparse(self.path).path != "/api/telemetry":
            return self._send(404, {"error": "not found"})
        if self.headers.get("X-Device-Key", "") != KEY:
            return self._send(401, {"error": "bad device key"})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size > 8192:
                raise ValueError
            p = json.loads(self.rfile.read(size))
            pit = str(p["pit"]).strip()[:40]
            if not pit:
                raise ValueError
        except Exception:
            return self._send(400, {"error": "send JSON with a pit id"})
        v, faults, bms_alarm, source = clean(p)
        cols = list(RANGES)
        with db_connect() as c:
            cur = c.cursor()
            db_exec(
                cur,
                f"INSERT INTO telemetry(pit,ts,{','.join(cols)},faults,bms_alarm,source) "
                f"VALUES(?,?,{','.join('?' * len(cols))},?,?,?)",
                (pit, time.time(), *[v[k] for k in cols], ",".join(faults), bms_alarm, source),
            )
            c.commit()
        self._send(200, {"saved": True, "faults": faults})


if __name__ == "__main__":
    mode_db = "PostgreSQL" if USE_PG else f"SQLite ({DB})"
    has_ui = os.path.isdir(STATIC_DIR) if STATIC_DIR else False
    print(f"PitPass 2.0 on port {PORT} | DB: {mode_db} | UI bundled: {has_ui} | key set: {KEY != 'change-me'}")
    ThreadingHTTPServer(("0.0.0.0", PORT), H).serve_forever()
