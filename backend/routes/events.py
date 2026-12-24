from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from database import get_db
from request_data import json_body
from datetime import datetime
import json

events_bp = Blueprint("events", __name__, url_prefix="/api/events")


def _event_to_dict(row):
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "start_time": row["start_time"],
        "end_time": row["end_time"],
        "all_day": bool(row["all_day"]),
        "recurrence": json.loads(row["recurrence"]) if row["recurrence"] else None,
        "color": row["color"],
        "created_at": row["created_at"],
    }


@events_bp.route("", methods=["GET"])
@login_required
def list_events():
    db = get_db()
    start = request.args.get("start")
    end = request.args.get("end")
    query = "SELECT * FROM events WHERE user_id = ?"
    params = [current_user.id]
    if start:
        query += " AND end_time >= ?"
        params.append(start)
    if end:
        query += " AND start_time <= ?"
        params.append(end)
    query += " ORDER BY start_time ASC"
    rows = db.execute(query, params).fetchall()
    return jsonify([_event_to_dict(r) for r in rows]), 200


@events_bp.route("", methods=["POST"])
@login_required
def create_event():
    data = json_body()
    title = str(data.get("title") or "").strip()
    start_time = data.get("start_time")
    end_time = data.get("end_time")
    if not title or not start_time or not end_time:
        return jsonify({"error": "title, start_time, and end_time are required"}), 400
    if str(end_time) < str(start_time):
        return jsonify({"error": "The event must end after it starts"}), 400

    recurrence = data.get("recurrence")
    recurrence_json = json.dumps(recurrence) if recurrence else None

    db = get_db()
    cur = db.execute(
        """INSERT INTO events (user_id, title, description, start_time, end_time, all_day, recurrence, color)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            current_user.id,
            title,
            data.get("description"),
            start_time,
            end_time,
            1 if data.get("all_day") else 0,
            recurrence_json,
            data.get("color") or "#6366f1",
        ),
    )
    db.commit()
    row = db.execute("SELECT * FROM events WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify(_event_to_dict(row)), 201


@events_bp.route("/<int:event_id>", methods=["GET"])
@login_required
def get_event(event_id):
    db = get_db()
    row = db.execute(
        "SELECT * FROM events WHERE id = ? AND user_id = ?", (event_id, current_user.id)
    ).fetchone()
    if not row:
        return jsonify({"error": "Event not found"}), 404
    return jsonify(_event_to_dict(row)), 200


@events_bp.route("/<int:event_id>", methods=["PUT"])
@login_required
def update_event(event_id):
    db = get_db()
    row = db.execute(
        "SELECT * FROM events WHERE id = ? AND user_id = ?", (event_id, current_user.id)
    ).fetchone()
    if not row:
        return jsonify({"error": "Event not found"}), 404

    data = json_body()
    start_time = data.get("start_time") or row["start_time"]
    end_time = data.get("end_time") or row["end_time"]
    if str(end_time) < str(start_time):
        return jsonify({"error": "The event must end after it starts"}), 400
    recurrence = data.get("recurrence", json.loads(row["recurrence"]) if row["recurrence"] else None)
    recurrence_json = json.dumps(recurrence) if recurrence else None

    db.execute(
        """UPDATE events SET title=?, description=?, start_time=?, end_time=?,
           all_day=?, recurrence=?, color=? WHERE id=? AND user_id=?""",
        (
            data.get("title", row["title"]),
            data.get("description", row["description"]),
            start_time,
            end_time,
            1 if data.get("all_day", bool(row["all_day"])) else 0,
            recurrence_json,
            data.get("color") or row["color"],
            event_id,
            current_user.id,
        ),
    )
    db.commit()
    updated = db.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
    return jsonify(_event_to_dict(updated)), 200


@events_bp.route("/<int:event_id>", methods=["DELETE"])
@login_required
def delete_event(event_id):
    db = get_db()
    row = db.execute(
        "SELECT id FROM events WHERE id = ? AND user_id = ?", (event_id, current_user.id)
    ).fetchone()
    if not row:
        return jsonify({"error": "Event not found"}), 404
    db.execute("DELETE FROM events WHERE id = ?", (event_id,))
    db.commit()
    return jsonify({"message": "Deleted"}), 200
