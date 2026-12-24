import csv
import io
import sqlite3
from flask import Blueprint, request, jsonify, Response
from flask_login import login_required, current_user
from database import get_db
from datetime import datetime
from math import isfinite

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


# For each kind of item: the required columns, the optional ones and the value used when one is blank.
IMPORTS = {
    "tasks": (["title"], {"description": None, "status": "pending", "priority": "medium", "category": None,
                          "due_date": None, "completed_at": None, "created_at": None}),
    "events": (["title", "start_time", "end_time"], {"description": None, "all_day": "0", "color": "#6366f1"}),
    "goals": (["title", "target_value"], {"description": None, "current_value": "0", "unit": None,
                                          "deadline": None, "status": "active"}),
    "habits": (["title"], {"description": None, "frequency": "daily", "color": "#6366f1"}),
}


def _convert(entity, item):
    """Turn a row's text into the types the table expects. Raises ValueError for a bad value."""
    now = datetime.now().isoformat()
    if entity == "tasks":
        item["created_at"] = item["created_at"] or now
        item["completed_at"] = (item["completed_at"] or now) if item["status"] == "completed" else None
    elif entity == "events":
        item["all_day"] = int(item["all_day"].lower() in ("1", "true", "yes"))
        if item["end_time"] < item["start_time"]:
            raise ValueError("the event must end after it starts")
    elif entity == "goals":
        try:
            item["target_value"], item["current_value"] = float(item["target_value"]), float(item["current_value"])
        except ValueError:
            raise ValueError("target_value and current_value must be numbers") from None
        if not (isfinite(item["target_value"]) and isfinite(item["current_value"]) and item["target_value"] > 0):
            raise ValueError("target_value must be a positive number")


@csv_bp.route("/import/<entity>", methods=["POST"])
@login_required
def import_csv(entity):
    if entity not in IMPORTS:
        return jsonify({"error": "entity must be tasks, events, goals, or habits"}), 400
    file = request.files.get("file")
    if not file or not file.filename.lower().endswith(".csv"):
        return jsonify({"error": "Choose a .csv file"}), 400
    try:
        content = file.read().decode("utf-8-sig")  # handle BOM
    except UnicodeDecodeError:
        return jsonify({"error": "Save the file as CSV UTF-8 and try again"}), 400

    required, optional = IMPORTS[entity]
    # Column names come from IMPORTS, never from the file.
    columns = ["user_id", *required, *optional]
    query = f"INSERT INTO {entity} ({', '.join(columns)}) VALUES ({', '.join('?' * len(columns))})"

    db = get_db()
    inserted = 0
    errors = []
    for line, row in enumerate(csv.DictReader(io.StringIO(content)), start=2):
        item = {name: (row.get(name) or "").strip() or optional.get(name) for name in columns[1:]}
        missing = [name for name in required if not item[name]]
        if missing:
            errors.append(f"Row {line}: missing {', '.join(missing)}")
            continue
        try:
            _convert(entity, item)
            db.execute(query, (current_user.id, *item.values()))
            inserted += 1
        except ValueError as error:
            errors.append(f"Row {line}: {error}")
        except sqlite3.IntegrityError:
            errors.append(f"Row {line}: a value is not allowed (check status, priority or frequency)")
    db.commit()
    return jsonify({"inserted": inserted, "errors": errors}), 207 if errors else 200
