# 🗂️ Tracker — Personal Productivity App

A full-stack productivity tracker for two users. Built with **React + Vite + Tailwind CSS** (frontend) and **Flask + SQLite** (backend).

## Features

- **Dashboard** — Today's tasks, stats, weekly chart, upcoming events
- **Tasks** — Full CRUD, priority/status/category filters, completion tracking
- **Calendar** — Month/week/day/list views (FullCalendar), drag-to-create, drag-to-move events
- **Goals** — Measurable goals with milestones, progress bars, inline updates
- **Habits** — Daily/weekly habits, 30-day activity strip, streak counter
- **Analytics** — GitHub-style heatmap, weekly bar chart, planned vs. completed line chart, goals progress
- **Calculator** — Standard, time-duration, and percentage/goal calculators
- **CSV** — Import and export tasks/events/goals/habits with row-level error reporting
- **Auth** — Two user accounts, bcrypt passwords, session cookies
- **PWA** — Installable on mobile, service worker, manifest

---

## Quick Start (Local Development)

### 1. Backend

```bash
cd backend
pip install -r requirements.txt

# Copy and edit environment
copy .env.example .env   # Windows
cp .env.example .env     # Mac/Linux

python app.py            # starts on http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev              # starts on http://localhost:5173
```

Open **http://localhost:5173** and register your accounts.

---

## Environment Variables (`backend/.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `SECRET_KEY` | Flask session secret — **change this!** | dev-secret |
| `DATABASE_PATH` | Path to SQLite file | `../data/tracker.db` |
| `FRONTEND_URL` | CORS allowed origin | `http://localhost:5173` |
| `FLASK_ENV` | `development` or `production` | `development` |

---

## Production Deployment

### Option A — Railway (Recommended)

1. **Backend** (Python service):
   - Set root to `backend/`
   - Start command: `python app.py`
   - Mount a **persistent disk** at `/data`
   - Set `DATABASE_PATH=/data/tracker.db`
   - Set `FRONTEND_URL=https://your-frontend-url.com`
   - Set a strong `SECRET_KEY`

2. **Frontend** (Static site):
   - Set root to `frontend/`
   - Build command: `npm run build`
   - Publish directory: `dist/`
   - Set `VITE_API_URL` if using a different base URL (update `client.js` accordingly)

### Option B — Single-Service (Flask serves static files)

Build the frontend and copy `dist/` into `backend/static/`, then configure Flask to serve it:

```python
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    if path and os.path.exists(os.path.join('static', path)):
        return send_from_directory('static', path)
    return send_from_directory('static', 'index.html')
```

---

## Database Backup

```bash
# Manual backup
sqlite3 data/tracker.db .dump > backup_$(date +%Y%m%d).sql

# Or copy the file directly (server should be idle or WAL mode ensures consistency)
cp data/tracker.db backup_tracker.db
```

> **Note**: SQLite in WAL mode supports one writer + multiple readers simultaneously. This is sufficient for 2 users. Scale to PostgreSQL only if you add more than ~20 concurrent writers.

---

## CSV Import Format

| Entity | Required Fields | Optional Fields |
|--------|----------------|-----------------|
| tasks | `title` | `description`, `status`, `priority`, `category`, `due_date` |
| events | `title`, `start_time`, `end_time` | `description`, `all_day`, `color` |
| goals | `title`, `target_value` | `description`, `current_value`, `unit`, `deadline` |
| habits | `title` | `description`, `frequency`, `color` |

- First row must be headers
- Dates: `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM`
- Tip: **Export first** to see exact format, then import back

---

## Security Notes

- All passwords hashed with bcrypt (12 rounds)
- Session cookie: `HttpOnly`, `SameSite=Lax`, `Secure` in production
- Every data endpoint enforces `WHERE user_id = current_user.id`
- All SQL uses parameterized queries (no f-strings)
- Auth endpoints rate-limited to 10 requests/minute
- SQLite file should **not** be inside the web server's document root

---

## Phase Status

| Phase | Feature | Status |
|-------|---------|--------|
| 1 | Auth, DB schema, Tasks API, Dashboard | ✅ Done |
| 2 | Tasks page, React scaffold | ✅ Done |
| 3 | FullCalendar integration | ✅ Done |
| 4 | Goals + Habits pages | ✅ Done |
| 5 | Analytics (heatmap, charts) | ✅ Done |
| 6 | Calculator, CSV import/export UI | ✅ Done |
| 7 | PWA manifest, service worker, icons | ✅ Done |
| 8 | README, deployment docs | ✅ Done |
