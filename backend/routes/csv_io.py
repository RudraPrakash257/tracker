import csv
import io
from flask import Blueprint, request, jsonify, Response
from flask_login import login_required, current_user
from database import get_db
from datetime import datetime

csv_bp = Blueprint("csv_io", __name__, url_prefix="/api/csv")

TASK_FIELDS = ["id", "title", "description", "status", "priority", "category", "due_date", "completed_at", "created_at"]
EVENT_FIELDS = ["id", "title", "description", "start_time", "end_time", "all_day", "color"]
GOAL_FIELDS = ["id", "title", "description", "target_value", "current_value", "unit", "deadline", "status"]
HABIT_FIELDS = ["id", "title", "description", "frequency", "color"]


@csv_bp.route("/export/<entity>", methods=["GET"])
@login_required
def export_csv(entity):
    db = get_db()
    if entity == "tasks":
        rows = db.execute("SELECT * FROM tasks WHERE user_id=?", (current_user.id,)).fetchall()
        fields = TASK_FIELDS
    elif entity == "events":
        rows = db.execute("SELECT * FROM events WHERE user_id=?", (current_user.id,)).fetchall()
        fields = EVENT_FIELDS
    elif entity == "goals":
        rows = db.execute("SELECT * FROM goals WHERE user_id=?", (current_user.id,)).fetchall()
        fields = GOAL_FIELDS
    elif entity == "habits":
        rows = db.execute("SELECT * FROM habits WHERE user_id=?", (current_user.id,)).fetchall()
        fields = HABIT_FIELDS
    else:
        return jsonify({"error": "entity must be tasks, events, goals, or habits"}), 400

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=fields, extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow({f: row[f] for f in fields if f in row.keys()})

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename={entity}_{current_user.id}.csv"},
    )


@csv_bp.route("/import/<entity>", methods=["POST"])
@login_required
def import_csv(entity):
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded. Send as multipart form-data with key 'file'"}), 400

    file = request.files["file"]
    if not file.filename.endswith(".csv"):
        return jsonify({"error": "File must have a .csv extension"}), 400

    content = file.read().decode("utf-8-sig")  # handle BOM
    reader = csv.DictReader(io.StringIO(content))
    db = get_db()
    inserted = 0
    errors = []

    if entity == "tasks":
        required = ["title"]
        valid_statuses = {"pending", "in_progress", "completed"}
        valid_priorities = {"low", "medium", "high", "urgent"}
        for i, row in enumerate(reader, start=2):
            missing = [f for f in required if not row.get(f, "").strip()]
            if missing:
                errors.append(f"Row {i}: missing {missing}")
                continue
            status = row.get("status", "pending")
            priority = row.get("priority", "medium")
            if status not in valid_statuses:
                errors.append(f"Row {i}: invalid status '{status}'"); continue
            if priority not in valid_priorities:
                errors.append(f"Row {i}: invalid priority '{priority}'"); continue
            now = datetime.utcnow().isoformat()
            db.execute(
                """INSERT INTO tasks (user_id, title, description, status, priority, category, due_date, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (current_user.id, row["title"].strip(), row.get("description"),
                 status, priority, row.get("category"), row.get("due_date"), now, now),
            )
            inserted += 1

    elif entity == "events":
        required = ["title", "start_time", "end_time"]
        for i, row in enumerate(reader, start=2):
            missing = [f for f in required if not row.get(f, "").strip()]
            if missing:
                errors.append(f"Row {i}: missing {missing}"); continue
            db.execute(
                """INSERT INTO events (user_id, title, description, start_time, end_time, all_day, color)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (current_user.id, row["title"].strip(), row.get("description"),
                 row["start_time"], row["end_time"],
                 1 if str(row.get("all_day", "")).lower() in ("1", "true", "yes") else 0,
                 row.get("color", "#6366f1")),
            )
            inserted += 1

    elif entity == "goals":
        required = ["title", "target_value"]
        for i, row in enumerate(reader, start=2):
            missing = [f for f in required if not row.get(f, "").strip()]
            if missing:
                errors.append(f"Row {i}: missing {missing}"); continue
            try:
                target = float(row["target_value"])
                current = float(row.get("current_value") or 0)
            except ValueError:
                errors.append(f"Row {i}: target_value and current_value must be numbers"); continue
            now = datetime.utcnow().isoformat()
            db.execute(
                """INSERT INTO goals (user_id, title, description, target_value, current_value, unit, deadline, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (current_user.id, row["title"].strip(), row.get("description"),
                 target, current, row.get("unit"), row.get("deadline"), now, now),
            )
            inserted += 1

    elif entity == "habits":
        required = ["title"]
        for i, row in enumerate(reader, start=2):
            missing = [f for f in required if not row.get(f, "").strip()]
            if missing:
                errors.append(f"Row {i}: missing {missing}"); continue
            db.execute(
                """INSERT INTO habits (user_id, title, description, frequency, color)
                   VALUES (?, ?, ?, ?, ?)""",
                (current_user.id, row["title"].strip(), row.get("description"),
                 row.get("frequency", "daily"), row.get("color", "#6366f1")),
            )
            inserted += 1
    else:
        return jsonify({"error": "entity must be tasks, events, goals, or habits"}), 400

    db.commit()
    return jsonify({"inserted": inserted, "errors": errors}), 200 if not errors else 207
