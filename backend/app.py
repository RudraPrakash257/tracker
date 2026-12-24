import os
from flask import Flask, jsonify
from flask_cors import CORS
from flask_login import LoginManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from config import Config
from database import init_db, close_db, get_db
from models import User


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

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
        default_limits=["200 per day", "60 per hour"],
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
    limiter.limit("10 per minute")(auth_bp)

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
        host="0.0.0.0",
        port=int(os.environ.get("PORT", 5000)),
        debug=os.environ.get("FLASK_DEBUG", "1") == "1",
    )
