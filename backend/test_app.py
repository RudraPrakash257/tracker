"""Each test runs the real API on its own temporary database. Run with: python -m pytest"""
import io
from datetime import date, timedelta

import pytest

from app import create_app
from routes.habits import current_streak

PASSWORD = "test-password"


@pytest.fixture
def app(tmp_path):
    return create_app({"DATABASE_PATH": str(tmp_path / "test.db"), "TESTING": True, "SECRET_KEY": "test"})


def sign_up(app, name):
    client = app.test_client()
    body = {"username": name, "email": f"{name}@example.com", "password": PASSWORD}
    assert client.post("/api/auth/register", json=body).status_code == 201
    return client


@pytest.fixture
def ana(app):
    return sign_up(app, "ana")


def upload(client, entity, text):
    file = (io.BytesIO(text if isinstance(text, bytes) else text.encode()), "items.csv")
    return client.post(f"/api/csv/import/{entity}", data={"file": file})


def days_ago(count):
    return (date.today() - timedelta(days=count)).isoformat()


def test_everything_needs_a_sign_in(app):
    for path in ("tasks", "events", "goals", "habits", "analytics/summary", "csv/export/tasks", "auth/me"):
        assert app.test_client().get(f"/api/{path}").status_code == 401


def test_users_cannot_reach_each_others_items(app, ana):
    ben = sign_up(app, "ben")
    items = {
        "tasks": {"title": "Private"},
        "events": {"title": "Private", "start_time": "2026-10-20T09:00", "end_time": "2026-10-20T10:00"},
        "goals": {"title": "Private", "target_value": 5},
        "habits": {"title": "Private"},
    }
    for kind, body in items.items():
        item = ana.post(f"/api/{kind}", json=body).json["id"]
        assert ben.get(f"/api/{kind}").json == []
        assert ben.put(f"/api/{kind}/{item}", json={"title": "Taken"}).status_code == 404
        assert ben.delete(f"/api/{kind}/{item}").status_code == 404
        assert ana.get(f"/api/{kind}").json[0]["title"] == "Private"


def test_normal_use_is_not_rate_limited_but_password_guessing_is(app, ana):
    assert {ana.get("/api/tasks").status_code for _ in range(100)} == {200}
    guess = {"username": "ana", "password": "wrong-password"}
    codes = [app.test_client().post("/api/auth/login", json=guess).status_code for _ in range(12)]
    assert codes[0] == 401 and codes[-1] == 429


def test_very_long_password_is_refused_not_a_crash(app):
    client = app.test_client()
    body = {"username": "long", "email": "long@example.com", "password": "x" * 73}
    assert client.post("/api/auth/register", json=body).status_code == 400
    assert client.post("/api/auth/login", json=body).status_code == 401


@pytest.mark.parametrize("kind, body", [
    ("tasks", {"title": "A", "status": "unknown"}),
    ("tasks", {"title": ["A"]}),
    ("tasks", {"title": "   "}),
    ("goals", {"title": "A", "target_value": "many"}),
    ("goals", {"title": "A", "target_value": "nan"}),
    ("goals", {"title": "A", "target_value": 0}),
    ("habits", {"title": "A", "frequency": "hourly"}),
    ("events", {"title": "A", "start_time": "2026-10-20T10:00", "end_time": "2026-10-20T09:00"}),
])
def test_bad_values_get_a_clear_error(ana, kind, body):
    response = ana.post(f"/api/{kind}", json=body)
    assert response.status_code == 400 and response.json["error"]


def test_a_blank_due_date_means_no_due_date(ana):
    ana.post("/api/tasks", json={"title": "Any time", "due_date": ""})
    assert ana.get("/api/tasks").json[0]["due_date"] is None
    assert ana.get("/api/analytics/summary").json["today"]["total"] == 1


def test_a_task_title_cannot_be_blanked(ana):
    task = ana.post("/api/tasks", json={"title": "Keep"}).json["id"]
    assert ana.put(f"/api/tasks/{task}", json={"title": ""}).status_code == 400
    assert ana.get(f"/api/tasks/{task}").json["title"] == "Keep"


def test_completion_rate_never_passes_100(ana):
    upload(ana, "tasks", f"title,status,created_at\nOld,completed,{days_ago(90)}\nNew,completed,\n")
    assert ana.get("/api/analytics/summary").json["last_30_days"] == {"total": 1, "completed": 1, "rate": 100.0}


def test_a_reached_goal_is_completed(ana):
    goal = ana.post("/api/goals", json={"title": "Read", "target_value": 10}).json["id"]
    updated = ana.put(f"/api/goals/{goal}", json={"current_value": 10}).json
    assert (updated["status"], updated["progress_pct"]) == ("completed", 100)


def test_streaks():
    assert current_streak([], "daily") == 0
    assert current_streak([days_ago(1), days_ago(2)], "daily") == 2  # today is still open
    assert current_streak([days_ago(0), days_ago(2)], "daily") == 1
    assert current_streak([days_ago(2)], "daily") == 0
    assert current_streak([days_ago(0), days_ago(7), days_ago(14)], "weekly") == 3
    assert current_streak([days_ago(n) for n in range(400)], "daily") == 400


def test_dashboard_and_habit_page_show_the_same_streak(ana):
    habit = ana.post("/api/habits", json={"title": "Run"}).json["id"]
    ana.post(f"/api/habits/{habit}/log", json={"date": days_ago(1)})
    assert ana.get("/api/habits").json[0]["streak"] == 1
    assert ana.get("/api/analytics/summary").json["total_habit_streak"] == 1


def test_import_keeps_good_rows_and_explains_bad_ones(ana):
    result = upload(ana, "tasks", "title,status\nGood,\n,pending\nBad,unknown\nShort\n")
    assert result.status_code == 207
    assert result.json["inserted"] == 2
    assert [error.split(":")[0] for error in result.json["errors"]] == ["Row 3", "Row 4"]
    assert upload(ana, "habits", "title,frequency\nRun,hourly\nRead,weekly\n").json["inserted"] == 1
    assert upload(ana, "goals", "title,target_value\nA,many\nB,0\nC,5\n").json["inserted"] == 1
    assert upload(ana, "tasks", b"title\n\xff\xfe\n").status_code == 400


def test_exported_tasks_import_back_unchanged(app, ana):
    task = ana.post("/api/tasks", json={"title": "Comma, and \"quotes\"", "due_date": "2026-10-20"}).json["id"]
    ana.put(f"/api/tasks/{task}", json={"status": "completed"})
    exported = ana.get("/api/csv/export/tasks").data
    ben = sign_up(app, "ben")
    assert upload(ben, "tasks", exported).json == {"inserted": 1, "errors": []}
    fields = ("title", "status", "due_date", "completed_at", "created_at")
    before, after = ana.get("/api/tasks").json[0], ben.get("/api/tasks").json[0]
    assert [before[f] for f in fields] == [after[f] for f in fields]


def test_production_needs_its_own_secret(tmp_path):
    with pytest.raises(RuntimeError):
        create_app({"DATABASE_PATH": str(tmp_path / "x.db"), "SESSION_COOKIE_SECURE": True,
                    "SECRET_KEY": "dev-secret-change-me"})
