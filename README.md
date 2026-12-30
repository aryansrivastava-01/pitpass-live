# PitPass 2.0: Solar-Integrated Floating Mine Monitoring OS

    ESP32 --POST JSON--> pitpass-backend (server.py + SQLite/Postgres) <--same-origin/GET-- PitPass OS (React)

## 1. Local Development (2 Terminals in VS Code)

### Terminal 1 — Backend
```bash
cd pitpass-backend
DEVICE_KEY=choose-a-secret python3 server.py
```
Uses local `pitpass.db` (SQLite) with zero extra installs. Check: `http://localhost:8000/health`

### Terminal 2 — Frontend
```bash
cd pitpass-frontend
cp .env.example .env   # set VITE_API_URL=http://localhost:8000
npm install
npm run dev -- --host
```
Open `http://localhost:5173`.

---

## 2. Unified Cloud Deployment (Frontend + Backend at One URL + Permanent Postgres)

### Step A — Create Free PostgreSQL Database (24/7 Permanent Storage)
1. Create a free PostgreSQL database on **Neon** (`neon.tech`) or **Supabase** and copy its connection string (`postgresql://...`).

### Step B — Push to GitHub & Deploy on Render
1. Push this repository to GitHub.
2. On **Render** (`render.com`), click **New → Blueprint** (or **New → Web Service** using `Dockerfile`) and select your GitHub repo.
3. Add environment variables:
   - `DEVICE_KEY`: your secret key (must match ESP32)
   - `DATABASE_URL`: your `postgresql://...` connection string
4. Render builds `pitpass-frontend` and runs `pitpass-backend/server.py` together on one `https://...onrender.com` URL.
5. On first boot with an empty Postgres database, `seed_initial.json` seeds your initial 266 `JH-001` records automatically.

### Step C — Point ESP32 to Live URL
Open `pitpass-frontend/esp32/pitpass_post.ino`, set:
- `SERVER = "https://your-site.onrender.com/api/telemetry"`
- `DEVICE_KEY` matching Render's `DEVICE_KEY`
- `PIT_ID = "JH-001"`
(`pitpass_post.ino` automatically uses `WiFiClientSecure` + timeout/retry for `https://` URLs.)
