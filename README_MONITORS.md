Monitors (frontend + backend)

This project includes small monitors you can run independently to observe vendor and delivery endpoints during development.

Monitors have been consolidated under `tools/monitors`.

Run from repo root:

```powershell
cd tools/monitors
npm install
# vendor monitor
npm run monitor:vendor
# delivery monitor (set DELIVERY_USER_ID if needed)
npm run monitor:delivery
```

Environment variables supported:
- BACKEND_URL (default http://localhost:4001)
- MONITOR_TOKEN or MONITOR_EMAIL & MONITOR_PASSWORD
- DELIVERY_USER_ID (for delivery monitor)
- POLL_INTERVAL (ms)

Vendor-only backend server
- Start a vendor-only backend on port 4100 (default):
  cd backend
  npm run vendor

Notes
- Monitors support MONITOR_TOKEN or MONITOR_EMAIL/MONITOR_PASSWORD auto-login.
- Adjust POLL_INTERVAL (ms) via env var (default 10000).
