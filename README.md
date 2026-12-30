# PitPass — Solar-Integrated Floating Mine Monitoring & Smart Energy Management OS

> **Live Platform:** [pitpass-live.onrender.com](https://pitpass-live.onrender.com) · **API Health:** [`/health`](https://pitpass-live.onrender.com/health) · **Site ID:** `JH-001`

PitPass is an end-to-end **IoT telemetry, mine-water screening, and floating solar monitoring platform** designed for post-mining reservoirs. It connects an **ESP32-based floating buoy** (`Jal-Prahari`) to a unified **Python + PostgreSQL/SQLite** backend and a modular **React/Vite** enterprise dashboard served from a single origin.

---

## System Architecture

```text
ESP32 Buoy (C++ / WiFiClientSecure)
   │  HTTPS POST /api/telemetry  (Header: X-Device-Key)
   ▼
Python Backend (pitpass-backend/server.py)
   ├─► Validation & Fault Filtering (out-of-range values -> NULL / "No data")
   ├─► Derived Electrical Analytics (P = V × I, Peer Mismatch %, Integrated Wh)
   ├─► Persistence: Neon PostgreSQL (Cloud) or SQLite pitpass.db (Local)
   └─► Unified Static Serving: Built React UI (pitpass-frontend/dist) + /api/telemetry/export.csv
```

---

## Core Capabilities

### 1. Enterprise Monitoring & Analytics (8 Modules)
- **Company Introduction Experience:** Brand presentation (Vision, Mission, Core Technology) with smooth transition into the control platform.
- **01 · Overview:** Operational KPI snapshot, threshold status breakdown, primary trend curve, recent alerts, and activity timeline.
- **02 · Live Monitoring & Solar Topology:** Dedicated cards for water, ambient, and solar parameters (`NORMAL`, `WARNING`, `CRITICAL`, `OFFLINE`), sparklines, provenance badges (`ESP32 LIVE` vs `DEMO DATA`), **Animated Energy Flow Topology**, and **Dual-Channel PV Comparison + Mismatch Gauge**.
- **03 · Parameter Analysis:** Individual parameter deep-dive with Min/Max/Mean metrics, time-window filters (`24h`, `7d`, `30d`, `90d`, `Custom`), shaded acceptable operating bands, and abnormality history.
- **04 · Historical Data:** Searchable, filterable, sortable, paginated archive with **Filtered CSV** and **Full Database CSV** export (`/api/telemetry/export.csv`).
- **05 · Reports & Documentation:** 7 report categories (Daily, Weekly, Monthly, Custom, Individual Parameter, Abnormality, Overall System Performance) with **Print / PDF**, **CSV**, and **Excel (`.xls`)** export plus the Section 13 evaluation checklist.
- **06 · Alerts & Notifications:** Active/resolved threshold violation tracking with resolve/reopen actions.
- **07 · Device Management & Buoy Hardware:** Node connectivity status (`ONLINE`, `MAINTENANCE`, `OFFLINE`), Jal-Prahari buoy diagram, bench rig photo, live demo video, and Pit Grade `A / B / C` framework.
- **08 · Settings:** Live-editable `Safe Min`, `Warn Low`, `Warn High`, and `Safe Max` limits persisted in browser storage, plus Soft Dark Industrial / Field Light theme toggle.

### 2. Engineering & Safety Principles
- **Strict Data Provenance:** Measured hardware telemetry (`ESP32 LIVE`), calculated values, and demonstration signals (`DEMO DATA`) are explicitly distinguished. Disconnected or out-of-range sensors store `NULL` and display `No data`, never a fabricated safe reading.
- **Monitoring-Only Safety Boundary:** PitPass acts strictly as a supervisory monitoring layer. The ESP32 never performs direct AC mains changeover or utility grid synchronization.
- **Screening Disclaimer:** Sensor readings are preliminary screening indicators and do not substitute for certified laboratory water testing or regulatory site approvals.

---

## Tech Stack & Codebase Scale

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Edge Firmware** | C++ (Arduino / PlatformIO, `WiFiClientSecure`) | Reads water/ambient/PV channels and posts HTTPS JSON telemetry |
| **Backend API** | Python 3 (`http.server`), `psycopg[binary]` | Validates payloads, computes electrical metrics, serves REST/CSV + static UI |
| **Database** | SQLite (Local) / Neon PostgreSQL (Cloud) | Stores timestamped telemetry (`266` seeded `JH-001` baseline rows on first boot) |
| **Frontend UI** | React, Vite, JavaScript (ES6+), CSS3 | 8-module enterprise workspace, custom SVG charts, animated topology |
| **Deployment** | Docker (2-stage Node 20 + Python 3.12), Render | Single-origin HTTPS container with auto-deploy from GitHub `main` |

Measured project size: **5,280 lines (5.28 KLOC)** across 23 active source and deployment files.

---

## Repository Structure

```text
PitPass-Integrated-Live/
├── Dockerfile                        # Multi-stage frontend build + Python unified server
├── render.yaml                       # Render deployment blueprint
├── pitpass-backend/
│   ├── server.py                     # API, SQLite/Postgres adapter, CSV export, static UI server
│   ├── requirements.txt              # psycopg[binary] for PostgreSQL
│   └── seed_initial.json             # Initial JH-001 baseline dataset (266 records)
└── pitpass-frontend/
    ├── esp32/pitpass_post.ino        # HTTPS-ready ESP32 telemetry helper
    ├── public/                       # Buoy architecture diagram, prototype rig photo, demo video
    └── src/
        ├── App.jsx                   # Enterprise shell, sidebar, topbar, command palette
        ├── styles.css                # Soft dark industrial & light field design system
        ├── components/               # IntroScreen, Charts, EnergyFlowTopology, Icons
        ├── pages/                    # 8 PRD operational modules
        ├── services/                 # Telemetry polling, simulation layer, CSV/Excel exports
        └── utils/                    # Configurable parameter threshold governance
```

---

## Local Development (VS Code)

### 1. Start the Backend (Terminal 1)
```bash
cd pitpass-backend
DEVICE_KEY=change-me python3 server.py
```
Runs with local `pitpass.db` (SQLite) at `http://localhost:8000` (check `http://localhost:8000/health`).

### 2. Start the Frontend (Terminal 2)
```bash
cd pitpass-frontend
cp .env.example .env   # sets VITE_API_URL=http://localhost:8000 and VITE_PIT_ID=JH-001
npm install
npm run dev -- --host
```
Open `http://localhost:5173`.

---

## Cloud Deployment (Render + Neon PostgreSQL)

1. **PostgreSQL (Neon):** Create a free project on [neon.tech](https://neon.tech) and copy its `postgresql://...` connection string.
2. **Render Web Service:** Connect this GitHub repository using **Docker** runtime (`./Dockerfile`) and set:
   - `DATABASE_URL` = your Neon `postgresql://...` connection string
   - `DEVICE_KEY` = shared secret matching your ESP32 firmware
   - `SEED_INITIAL` = `1`
   - `STALE_SECONDS` = `300`
3. Render builds `pitpass-frontend` and runs `pitpass-backend/server.py` together on one HTTPS URL.

---

## ESP32 Configuration

Copy the functions from [`pitpass-frontend/esp32/pitpass_post.ino`](pitpass-frontend/esp32/pitpass_post.ino) into your ESP32 sketch and configure:

```cpp
const char* SERVER = "https://pitpass-live.onrender.com/api/telemetry";
const char* DEVICE_KEY = "change-me"; // must match Render DEVICE_KEY
const char* PIT_ID = "JH-001";
```

Pass `NAN` for any unconnected sensor (for example, DS18B20 `-127` open-wire readings) so the backend stores `NULL` and the dashboard reports `No data` / `OFFLINE`.
