from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from database import get_db
from request_data import json_body
from datetime import datetime, date, timedelta
import json

habits_bp = Blueprint("habits", __name__, url_prefix="/api/habits")


def _habit_to_dict(row):
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "frequency": row["frequency"],
        "target_days": json.loads(row["target_days"]) if row["target_days"] else [],
        "color": row["color"],
        "created_at": row["created_at"],
    }


def current_streak(logs, frequency):
    """Count the days (or weeks, for a weekly habit) in a row, up to today or the one before."""
    weekly = frequency == "weekly"
    step = timedelta(days=7 if weekly else 1)

    def period(day):
        return day - timedelta(days=day.weekday()) if weekly else day

    done = {period(date.fromisoformat(log)) for log in logs}
    current = period(date.today())
    if current not in done:  # not logged yet, but the streak is still alive
        current -= step
    streak = 0
    while current in done:
        streak += 1
        current -= step
    return streak


@habits_bp.route("", methods=["GET"])
@login_required
def list_habits():
    db = get_db()
    rows = db.execute(
        "SELECT * FROM habits WHERE user_id = ? ORDER BY created_at ASC", (current_user.id,)
    ).fetchall()
    result = []
    today = str(date.today())
    for row in rows:
        logs = db.execute(
            "SELECT logged_at FROM habit_logs WHERE habit_id = ? ORDER BY logged_at DESC",
            (row["id"],),
        ).fetchall()
        log_dates = [l["logged_at"] for l in logs]
        d = _habit_to_dict(row)
        d["streak"] = current_streak(log_dates, row["frequency"])
        d["completed_today"] = today in log_dates
        d["recent_logs"] = log_dates[:30]
        result.append(d)
    return jsonify(result), 200


@habits_bp.route("", methods=["POST"])
@login_required
def create_habit():
    data = json_body()
    title = str(data.get("title") or "").strip()
    if not title:
        return jsonify({"error": "title is required"}), 400
    target_days = data.get("target_days", [])
    db = get_db()
    cur = db.execute(
        """INSERT INTO habits (user_id, title, description, frequency, target_days, color)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (current_user.id, title, data.get("description"),
         data.get("frequency") or "daily",
         json.dumps(target_days) if target_days else None,
         data.get("color") or "#6366f1"),
    )
    db.commit()
    row = db.execute("SELECT * FROM habits WHERE id = ?", (cur.lastrowid,)).fetchone()
    d = _habit_to_dict(row)
    d["streak"] = 0
    d["completed_today"] = False
    d["recent_logs"] = []
    return jsonify(d), 201


@habits_bp.route("/<int:habit_id>", methods=["PUT"])
@login_required
def update_habit(habit_id):
    db = get_db()
    row = db.execute(
        "SELECT * FROM habits WHERE id = ? AND user_id = ?", (habit_id, current_user.id)
    ).fetchone()
    if not row:
        return jsonify({"error": "Habit not found"}), 404
    data = json_body()
    target_days = data.get("target_days", json.loads(row["target_days"]) if row["target_days"] else [])
    db.execute(
        "UPDATE habits SET title=?, description=?, frequency=?, target_days=?, color=? WHERE id=? AND user_id=?",
        (data.get("title", row["title"]), data.get("description", row["description"]),
         data.get("frequency") or row["frequency"], json.dumps(target_days) if target_days else None,
         data.get("color") or row["color"], habit_id, current_user.id),
    )
    db.commit()
    updated = db.execute("SELECT * FROM habits WHERE id = ?", (habit_id,)).fetchone()
    return jsonify(_habit_to_dict(updated)), 200


@habits_bp.route("/<int:habit_id>", methods=["DELETE"])
@login_required
def delete_habit(habit_id):
    db = get_db()
    row = db.execute(
        "SELECT id FROM habits WHERE id = ? AND user_id = ?", (habit_id, current_user.id)
    ).fetchone()
    if not row:
        return jsonify({"error": "Habit not found"}), 404
    db.execute("DELETE FROM habits WHERE id = ?", (habit_id,))
    db.commit()
    return jsonify({"message": "Deleted"}), 200


@habits_bp.route("/<int:habit_id>/log", methods=["POST"])
@login_required
def log_habit(habit_id):
    db = get_db()
    habit = db.execute(
        "SELECT id FROM habits WHERE id = ? AND user_id = ?", (habit_id, current_user.id)
    ).fetchone()
    if not habit:
        return jsonify({"error": "Habit not found"}), 404
    data = json_body()
    logged_at = str(data.get("date") or date.today())
    try:
        logged_at = datetime.strptime(logged_at, "%Y-%m-%d").date().isoformat()
    except ValueError:
        return jsonify({"error": "date must be YYYY-MM-DD"}), 400
    try:
        db.execute(
            "INSERT INTO habit_logs (habit_id, user_id, logged_at, note) VALUES (?, ?, ?, ?)",
            (habit_id, current_user.id, logged_at, data.get("note")),
        )
        db.commit()
    except Exception:
        return jsonify({"error": "Already logged for this date"}), 409
    return jsonify({"habit_id": habit_id, "logged_at": logged_at}), 201


@habits_bp.route("/<int:habit_id>/log/<log_date>", methods=["DELETE"])
@login_required
def unlog_habit(habit_id, log_date):
    db = get_db()
    habit = db.execute(
        "SELECT id FROM habits WHERE id = ? AND user_id = ?", (habit_id, current_user.id)
    ).fetchone()
    if not habit:
        return jsonify({"error": "Habit not found"}), 404
    db.execute(
        "DELETE FROM habit_logs WHERE habit_id = ? AND user_id = ? AND logged_at = ?",
        (habit_id, current_user.id, log_date),
    )
    db.commit()
    return jsonify({"message": "Removed"}), 200
