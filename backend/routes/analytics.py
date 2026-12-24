from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from database import get_db
from datetime import date, timedelta

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


@analytics_bp.route("/weekly", methods=["GET"])
@login_required
def weekly():
    """Return task counts (total/completed) for each of the last 7 days."""
    db = get_db()
    today = date.today()
    result = []
    for i in range(6, -1, -1):
        day = today - timedelta(days=i)
        day_str = str(day)
        total = db.execute(
            "SELECT COUNT(*) FROM tasks WHERE user_id=? AND DATE(created_at)<=? AND (due_date IS NULL OR due_date>=?)",
            (current_user.id, day_str, day_str),
        ).fetchone()[0]
        completed = db.execute(
            "SELECT COUNT(*) FROM tasks WHERE user_id=? AND status='completed' AND DATE(completed_at)=?",
            (current_user.id, day_str),
        ).fetchone()[0]
        result.append({
            "date": day_str,
            "day": day.strftime("%a"),
            "total": total,
            "completed": completed,
        })
    return jsonify(result), 200


@analytics_bp.route("/heatmap", methods=["GET"])
@login_required
def heatmap():
    """Return daily task completion counts for the last 365 days."""
    db = get_db()
    rows = db.execute(
        """SELECT DATE(completed_at) as day, COUNT(*) as count
           FROM tasks WHERE user_id=? AND status='completed'
           AND completed_at >= DATE('now', '-365 days')
           GROUP BY day""",
        (current_user.id,),
    ).fetchall()
    return jsonify([{"date": r["day"], "count": r["count"]} for r in rows]), 200


@analytics_bp.route("/summary", methods=["GET"])
@login_required
def summary():
    """Dashboard summary: today's tasks, streaks, completion rate, upcoming events."""
    db = get_db()
    today = str(date.today())

    # Today's tasks
    today_tasks = db.execute(
        "SELECT * FROM tasks WHERE user_id=? AND (due_date=? OR (due_date IS NULL AND DATE(created_at)=?))",
        (current_user.id, today, today),
    ).fetchall()
    total_today = len(today_tasks)
    done_today = sum(1 for t in today_tasks if t["status"] == "completed")

    # Overall completion rate (last 30 days)
    total_30 = db.execute(
        "SELECT COUNT(*) FROM tasks WHERE user_id=? AND created_at >= DATE('now','-30 days')",
        (current_user.id,),
    ).fetchone()[0]
    done_30 = db.execute(
        "SELECT COUNT(*) FROM tasks WHERE user_id=? AND status='completed' AND completed_at >= DATE('now','-30 days')",
        (current_user.id,),
    ).fetchone()[0]

    # Upcoming events (next 7 days)
    upcoming = db.execute(
        "SELECT title, start_time FROM events WHERE user_id=? AND start_time >= ? ORDER BY start_time ASC LIMIT 5",
        (current_user.id, today),
    ).fetchall()

    # Active goals count
    active_goals = db.execute(
        "SELECT COUNT(*) FROM goals WHERE user_id=? AND status='active'", (current_user.id,)
    ).fetchone()[0]

    # Habit streaks
    habits = db.execute("SELECT id FROM habits WHERE user_id=?", (current_user.id,)).fetchall()
    total_streak = 0
    for h in habits:
        logs = db.execute(
            "SELECT logged_at FROM habit_logs WHERE habit_id=? ORDER BY logged_at DESC LIMIT 365",
            (h["id"],),
        ).fetchall()
        # simple streak count
        from datetime import date as d, timedelta as td
        log_set = {l["logged_at"] for l in logs}
        streak = 0
        cur = d.today()
        while str(cur) in log_set:
            streak += 1
            cur -= td(days=1)
        total_streak += streak

    return jsonify({
        "today": {"total": total_today, "completed": done_today},
        "last_30_days": {"total": total_30, "completed": done_30,
                         "rate": round(done_30 / total_30 * 100, 1) if total_30 else 0},
        "upcoming_events": [{"title": e["title"], "start_time": e["start_time"]} for e in upcoming],
        "active_goals": active_goals,
        "total_habit_streak": total_streak,
    }), 200


@analytics_bp.route("/goals-progress", methods=["GET"])
@login_required
def goals_progress():
    db = get_db()
    rows = db.execute(
        "SELECT title, target_value, current_value, status FROM goals WHERE user_id=?",
        (current_user.id,),
    ).fetchall()
    return jsonify([{
        "title": r["title"],
        "target": r["target_value"],
        "current": r["current_value"],
        "pct": round(min(100, r["current_value"] / r["target_value"] * 100), 1) if r["target_value"] else 0,
        "status": r["status"],
    } for r in rows]), 200
