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

### 3. Tests

```bash
cd backend
python -m pytest         # 21 tests, each on its own temporary database
```

---

## Environment Variables (`backend/.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `SECRET_KEY` | Flask session secret — **change this!** | dev-secret |
| `DATABASE_PATH` | Path to SQLite file | `../data/tracker.db` |
| `FRONTEND_URL` | CORS allowed origin | `http://localhost:5173` |
| `FLASK_ENV` | `development` or `production`. Production refuses to start without a `SECRET_KEY` | `development` |
| `FLASK_DEBUG` | `1` shows detailed errors. Never use it on a public server | `0` |
| `HOST` | `127.0.0.1` for this computer only, `0.0.0.0` on a server | `127.0.0.1` |

---

## Production Deployment

### Option A — Railway (Recommended)

1. **Backend** (Python service):
   - Set root to `backend/`
   - Start command: `python app.py`
   - Mount a **persistent disk** at `/data`
   - Set `DATABASE_PATH=/data/tracker.db`
   - Set `FRONTEND_URL=https://your-frontend-url.com`
   - Set a strong `SECRET_KEY`, `FLASK_ENV=production` and `HOST=0.0.0.0`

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
- User values always go into SQL as parameters. The CSV import builds column names from a fixed list, never from the file
- Sign-in and sign-up are limited to 10 requests a minute per address
- SQLite file should **not** be inside the web server's document root

---

## Known limits

- All-day events end the day before their end date, because the calendar treats that date as "until".
- "Today" on the dashboard uses the server's date. That is right on your own computer, but can be hours off on a server in another country.
- Request limits are kept in memory, so they reset when the server restarts.
- The deployment steps above have not been tried yet.
