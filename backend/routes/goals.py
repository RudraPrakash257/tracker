from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from database import get_db
from request_data import json_body, number
from datetime import datetime
import json

goals_bp = Blueprint("goals", __name__, url_prefix="/api/goals")


def _goal_to_dict(row, milestones=None):
    d = {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "target_value": row["target_value"],
        "current_value": row["current_value"],
        "unit": row["unit"],
        "deadline": row["deadline"],
        "status": row["status"],
        "progress_pct": round(min(100, (row["current_value"] / row["target_value"]) * 100), 1)
            if row["target_value"] else 0,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }
    if milestones is not None:
        d["milestones"] = milestones
    return d


def _milestone_to_dict(row):
    return {"id": row["id"], "title": row["title"], "done": bool(row["done"]), "due_date": row["due_date"]}


@goals_bp.route("", methods=["GET"])
@login_required
def list_goals():
    db = get_db()
    rows = db.execute(
        "SELECT * FROM goals WHERE user_id = ? ORDER BY created_at DESC", (current_user.id,)
    ).fetchall()
    result = []
    for row in rows:
        ms = db.execute("SELECT * FROM milestones WHERE goal_id = ?", (row["id"],)).fetchall()
        result.append(_goal_to_dict(row, [_milestone_to_dict(m) for m in ms]))
    return jsonify(result), 200


@goals_bp.route("", methods=["POST"])
@login_required
def create_goal():
    data = json_body()
    title = str(data.get("title") or "").strip()
    if not title:
        return jsonify({"error": "title is required"}), 400
    target = number(data.get("target_value"), "target_value")
    if target <= 0:
        return jsonify({"error": "target_value must be a positive number"}), 400

    now = datetime.now().isoformat()
    db = get_db()
    cur = db.execute(
        """INSERT INTO goals (user_id, title, description, target_value, current_value, unit, deadline, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (current_user.id, title, data.get("description"), target,
         number(data.get("current_value") or 0, "current_value"), data.get("unit"), data.get("deadline"), now, now),
    )
    db.commit()
    row = db.execute("SELECT * FROM goals WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify(_goal_to_dict(row, [])), 201


@goals_bp.route("/<int:goal_id>", methods=["PUT"])
@login_required
def update_goal(goal_id):
    db = get_db()
    row = db.execute(
        "SELECT * FROM goals WHERE id = ? AND user_id = ?", (goal_id, current_user.id)
    ).fetchone()
    if not row:
        return jsonify({"error": "Goal not found"}), 404

    data = json_body()
    now = datetime.now().isoformat()
    new_current = number(data.get("current_value", row["current_value"]), "current_value")
    new_target = number(data.get("target_value", row["target_value"]), "target_value")
    if new_target <= 0:
        return jsonify({"error": "target_value must be a positive number"}), 400
    new_status = data.get("status") or row["status"]
    if new_current >= new_target and new_status == "active":
        new_status = "completed"

    db.execute(
        """UPDATE goals SET title=?, description=?, target_value=?, current_value=?,
           unit=?, deadline=?, status=?, updated_at=? WHERE id=? AND user_id=?""",
        (data.get("title", row["title"]), data.get("description", row["description"]),
         new_target, new_current, data.get("unit", row["unit"]),
         data.get("deadline", row["deadline"]), new_status, now, goal_id, current_user.id),
    )
    db.commit()
    updated = db.execute("SELECT * FROM goals WHERE id = ?", (goal_id,)).fetchone()
    ms = db.execute("SELECT * FROM milestones WHERE goal_id = ?", (goal_id,)).fetchall()
    return jsonify(_goal_to_dict(updated, [_milestone_to_dict(m) for m in ms])), 200


@goals_bp.route("/<int:goal_id>", methods=["DELETE"])
@login_required
def delete_goal(goal_id):
    db = get_db()
    row = db.execute(
        "SELECT id FROM goals WHERE id = ? AND user_id = ?", (goal_id, current_user.id)
    ).fetchone()
    if not row:
        return jsonify({"error": "Goal not found"}), 404
    db.execute("DELETE FROM goals WHERE id = ?", (goal_id,))
    db.commit()
    return jsonify({"message": "Deleted"}), 200


@goals_bp.route("/<int:goal_id>/milestones", methods=["POST"])
@login_required
def add_milestone(goal_id):
    db = get_db()
    goal = db.execute(
        "SELECT id FROM goals WHERE id = ? AND user_id = ?", (goal_id, current_user.id)
    ).fetchone()
    if not goal:
        return jsonify({"error": "Goal not found"}), 404
    data = json_body()
    title = str(data.get("title") or "").strip()
    if not title:
        return jsonify({"error": "title is required"}), 400
    cur = db.execute(
        "INSERT INTO milestones (goal_id, title, due_date) VALUES (?, ?, ?)",
        (goal_id, title, data.get("due_date")),
    )
    db.commit()
    ms = db.execute("SELECT * FROM milestones WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify(_milestone_to_dict(ms)), 201


@goals_bp.route("/<int:goal_id>/milestones/<int:ms_id>", methods=["PATCH"])
@login_required
def toggle_milestone(goal_id, ms_id):
    db = get_db()
    goal = db.execute(
        "SELECT id FROM goals WHERE id = ? AND user_id = ?", (goal_id, current_user.id)
    ).fetchone()
    if not goal:
        return jsonify({"error": "Goal not found"}), 404
    ms = db.execute("SELECT * FROM milestones WHERE id = ? AND goal_id = ?", (ms_id, goal_id)).fetchone()
    if not ms:
        return jsonify({"error": "Milestone not found"}), 404
    db.execute("UPDATE milestones SET done = ? WHERE id = ?", (0 if ms["done"] else 1, ms_id))
    db.commit()
    updated = db.execute("SELECT * FROM milestones WHERE id = ?", (ms_id,)).fetchone()
    return jsonify(_milestone_to_dict(updated)), 200
