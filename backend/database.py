import sqlite3
import os
from flask import g

def get_db_path(app):
    return app.config["DATABASE_PATH"]

def get_db():
    """Return a thread-local DB connection attached to the Flask request context."""
    if "db" not in g:
        from flask import current_app
        db_path = get_db_path(current_app)
        os.makedirs(os.path.dirname(os.path.abspath(db_path)), exist_ok=True)
        g.db = sqlite3.connect(db_path, detect_types=sqlite3.PARSE_DECLTYPES)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA journal_mode=WAL")
        g.db.execute("PRAGMA foreign_keys=ON")
    return g.db

def close_db(e=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()

def init_db(app):
    """Create all tables if they don't exist."""
    db_path = get_db_path(app)
    os.makedirs(os.path.dirname(os.path.abspath(db_path)), exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")

    conn.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            username    TEXT    UNIQUE NOT NULL,
            email       TEXT    UNIQUE NOT NULL,
            password    TEXT    NOT NULL,
            theme       TEXT    DEFAULT 'dark',
            created_at  TEXT    DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS tasks (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title        TEXT    NOT NULL,
            description  TEXT,
            status       TEXT    DEFAULT 'pending'
                         CHECK(status IN ('pending','in_progress','completed')),
            priority     TEXT    DEFAULT 'medium'
                         CHECK(priority IN ('low','medium','high','urgent')),
            category     TEXT,
            due_date     TEXT,
            completed_at TEXT,
            created_at   TEXT    DEFAULT (datetime('now')),
            updated_at   TEXT    DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id);
        CREATE INDEX IF NOT EXISTS idx_tasks_due  ON tasks(user_id, due_date);

        CREATE TABLE IF NOT EXISTS events (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title        TEXT    NOT NULL,
            description  TEXT,
            start_time   TEXT    NOT NULL,
            end_time     TEXT    NOT NULL,
            all_day      INTEGER DEFAULT 0,
            recurrence   TEXT,
            color        TEXT    DEFAULT '#6366f1',
            created_at   TEXT    DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_events_user ON events(user_id);

        CREATE TABLE IF NOT EXISTS goals (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title         TEXT    NOT NULL,
            description   TEXT,
            target_value  REAL    NOT NULL,
            current_value REAL    DEFAULT 0,
            unit          TEXT,
            deadline      TEXT,
            status        TEXT    DEFAULT 'active'
                          CHECK(status IN ('active','completed','paused')),
            created_at    TEXT    DEFAULT (datetime('now')),
            updated_at    TEXT    DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);

        CREATE TABLE IF NOT EXISTS milestones (
            id       INTEGER PRIMARY KEY AUTOINCREMENT,
            goal_id  INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
            title    TEXT    NOT NULL,
            done     INTEGER DEFAULT 0,
            due_date TEXT
        );

        CREATE TABLE IF NOT EXISTS habits (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title       TEXT    NOT NULL,
            description TEXT,
            frequency   TEXT    DEFAULT 'daily'
                        CHECK(frequency IN ('daily','weekly')),
            target_days TEXT,
            color       TEXT    DEFAULT '#6366f1',
            created_at  TEXT    DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_habits_user ON habits(user_id);

        CREATE TABLE IF NOT EXISTS habit_logs (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            habit_id  INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
            user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            logged_at TEXT    NOT NULL,
            note      TEXT,
            UNIQUE(habit_id, logged_at)
        );
        CREATE INDEX IF NOT EXISTS idx_habit_logs ON habit_logs(habit_id, logged_at);
    """)
    conn.commit()
    conn.close()
