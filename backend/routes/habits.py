from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from database import get_db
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


def _streak(logs: list[str]) -> int:
    """Calculate current consecutive streak from list of 'YYYY-MM-DD' log dates."""
    if not logs:
        return 0
    log_set = set(logs)
    today = date.today()
    streak = 0
    cur = today
    while str(cur) in log_set:
        streak += 1
        cur -= timedelta(days=1)
    # If today isn't logged yet check if yesterday was (streak still alive)
    if streak == 0 and str(today - timedelta(days=1)) in log_set:
        cur = today - timedelta(days=1)
        while str(cur) in log_set:
            streak += 1
            cur -= timedelta(days=1)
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
            "SELECT logged_at FROM habit_logs WHERE habit_id = ? ORDER BY logged_at DESC LIMIT 365",
            (row["id"],),
        ).fetchall()
        log_dates = [l["logged_at"] for l in logs]
        d = _habit_to_dict(row)
        d["streak"] = _streak(log_dates)
        d["completed_today"] = today in log_dates
        d["recent_logs"] = log_dates[:30]
        result.append(d)
    return jsonify(result), 200


@habits_bp.route("", methods=["POST"])
@login_required
def create_habit():
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    if not title:
        return jsonify({"error": "title is required"}), 400
    target_days = data.get("target_days", [])
    db = get_db()
    cur = db.execute(
        """INSERT INTO habits (user_id, title, description, frequency, target_days, color)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (current_user.id, title, data.get("description"),
         data.get("frequency", "daily"),
         json.dumps(target_days) if target_days else None,
         data.get("color", "#6366f1")),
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
    data = request.get_json(silent=True) or {}
    target_days = data.get("target_days", json.loads(row["target_days"]) if row["target_days"] else [])
    db.execute(
        "UPDATE habits SET title=?, description=?, frequency=?, target_days=?, color=? WHERE id=? AND user_id=?",
        (data.get("title", row["title"]), data.get("description", row["description"]),
         data.get("frequency", row["frequency"]), json.dumps(target_days) if target_days else None,
         data.get("color", row["color"]), habit_id, current_user.id),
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
    data = request.get_json(silent=True) or {}
    logged_at = data.get("date", str(date.today()))
    try:
        datetime.strptime(logged_at, "%Y-%m-%d")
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
