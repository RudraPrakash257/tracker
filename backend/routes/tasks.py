from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from database import get_db
from datetime import datetime

tasks_bp = Blueprint("tasks", __name__, url_prefix="/api/tasks")


def _task_to_dict(row):
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "status": row["status"],
        "priority": row["priority"],
        "category": row["category"],
        "due_date": row["due_date"],
        "completed_at": row["completed_at"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


@tasks_bp.route("", methods=["GET"])
@login_required
def list_tasks():
    db = get_db()
    status = request.args.get("status")
    priority = request.args.get("priority")
    category = request.args.get("category")

    query = "SELECT * FROM tasks WHERE user_id = ?"
    params = [current_user.id]

    if status:
        query += " AND status = ?"
        params.append(status)
    if priority:
        query += " AND priority = ?"
        params.append(priority)
    if category:
        query += " AND category = ?"
        params.append(category)

    query += " ORDER BY CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, due_date ASC NULLS LAST"
    rows = db.execute(query, params).fetchall()
    return jsonify([_task_to_dict(r) for r in rows]), 200


@tasks_bp.route("", methods=["POST"])
@login_required
def create_task():
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    if not title:
        return jsonify({"error": "title is required"}), 400

    db = get_db()
    now = datetime.utcnow().isoformat()
    cur = db.execute(
        """INSERT INTO tasks (user_id, title, description, status, priority, category, due_date, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            current_user.id,
            title,
            data.get("description"),
            data.get("status", "pending"),
            data.get("priority", "medium"),
            data.get("category"),
            data.get("due_date"),
            now,
            now,
        ),
    )
    db.commit()
    row = db.execute("SELECT * FROM tasks WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify(_task_to_dict(row)), 201


@tasks_bp.route("/<int:task_id>", methods=["GET"])
@login_required
def get_task(task_id):
    db = get_db()
    row = db.execute(
        "SELECT * FROM tasks WHERE id = ? AND user_id = ?", (task_id, current_user.id)
    ).fetchone()
    if not row:
        return jsonify({"error": "Task not found"}), 404
    return jsonify(_task_to_dict(row)), 200


@tasks_bp.route("/<int:task_id>", methods=["PUT"])
@login_required
def update_task(task_id):
    db = get_db()
    row = db.execute(
        "SELECT * FROM tasks WHERE id = ? AND user_id = ?", (task_id, current_user.id)
    ).fetchone()
    if not row:
        return jsonify({"error": "Task not found"}), 404

    data = request.get_json(silent=True) or {}
    now = datetime.utcnow().isoformat()

    # Track completion timestamp
    completed_at = row["completed_at"]
    new_status = data.get("status", row["status"])
    if new_status == "completed" and row["status"] != "completed":
        completed_at = now
    elif new_status != "completed":
        completed_at = None

    db.execute(
        """UPDATE tasks SET title=?, description=?, status=?, priority=?, category=?,
           due_date=?, completed_at=?, updated_at=? WHERE id=? AND user_id=?""",
        (
            data.get("title", row["title"]),
            data.get("description", row["description"]),
            new_status,
            data.get("priority", row["priority"]),
            data.get("category", row["category"]),
            data.get("due_date", row["due_date"]),
            completed_at,
            now,
            task_id,
            current_user.id,
        ),
    )
    db.commit()
    updated = db.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return jsonify(_task_to_dict(updated)), 200


@tasks_bp.route("/<int:task_id>", methods=["DELETE"])
@login_required
def delete_task(task_id):
    db = get_db()
    row = db.execute(
        "SELECT id FROM tasks WHERE id = ? AND user_id = ?", (task_id, current_user.id)
    ).fetchone()
    if not row:
        return jsonify({"error": "Task not found"}), 404
    db.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    db.commit()
    return jsonify({"message": "Deleted"}), 200
