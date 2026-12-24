import os
import sqlite3
from flask import Flask, jsonify
from flask_cors import CORS
from flask_login import LoginManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from werkzeug.exceptions import HTTPException

from config import DEV_SECRET, Config
from database import init_db, close_db, get_db
from models import User


def create_app(settings=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    app.config.update(settings or {})
    if app.config["SESSION_COOKIE_SECURE"] and app.config["SECRET_KEY"] == DEV_SECRET:
        raise RuntimeError("Set SECRET_KEY before running in production")

    # ── CORS ────────────────────────────────────────────────────────────────
    CORS(
        app,
        origins=[app.config["FRONTEND_URL"]],
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )

    # ── Rate limiter ─────────────────────────────────────────────────────────
    limiter = Limiter(
        get_remote_address,
        app=app,
        storage_uri="memory://",
    )

    # ── Flask-Login ──────────────────────────────────────────────────────────
    login_manager = LoginManager(app)

    @login_manager.user_loader
    def load_user(user_id):
        db = get_db()
        row = db.execute(
            "SELECT id, username, email, theme FROM users WHERE id = ?", (int(user_id),)
        ).fetchone()
        if row:
            return User(row["id"], row["username"], row["email"], row["theme"])
        return None

    @login_manager.unauthorized_handler
    def unauthorized():
        return jsonify({"error": "Authentication required"}), 401

    # ── Teardown ─────────────────────────────────────────────────────────────
    app.teardown_appcontext(close_db)

    # ── Blueprints ───────────────────────────────────────────────────────────
    from routes.auth import auth_bp
    from routes.tasks import tasks_bp
    from routes.events import events_bp
    from routes.goals import goals_bp
    from routes.habits import habits_bp
    from routes.analytics import analytics_bp
    from routes.csv_io import csv_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(tasks_bp)
    app.register_blueprint(events_bp)
    app.register_blueprint(goals_bp)
    app.register_blueprint(habits_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(csv_bp)

    # Rate-limit auth endpoints more aggressively
    for name in ("auth.login", "auth.register"):
        app.view_functions[name] = limiter.limit("10 per minute")(app.view_functions[name])

    # ── Errors as JSON, so the website can show them ─────────────────────────
    @app.errorhandler(HTTPException)
    def http_error(error):
        return jsonify({"error": error.description}), error.code

    @app.errorhandler(sqlite3.IntegrityError)
    def invalid_value(_error):
        return jsonify({"error": "A value is missing or not allowed"}), 400

    # ── Health check ─────────────────────────────────────────────────────────
    @app.route("/api/health")
    def health():
        return jsonify({"status": "ok"}), 200

    # ── Init DB ───────────────────────────────────────────────────────────────
    with app.app_context():
        init_db(app)

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(
        host=os.environ.get("HOST", "127.0.0.1"),
        port=int(os.environ.get("PORT", 5000)),
        debug=os.environ.get("FLASK_DEBUG", "0") == "1",
    )
