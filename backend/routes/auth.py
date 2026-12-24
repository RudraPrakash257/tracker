from flask import Blueprint, request, jsonify, session
from flask_login import login_user, logout_user, login_required, current_user
import bcrypt
from database import get_db
from request_data import json_body

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt(12)).decode()


def _check_password(plain: str, hashed: str) -> bool:
    return len(plain.encode()) <= 72 and bcrypt.checkpw(plain.encode(), hashed.encode())


@auth_bp.route("/register", methods=["POST"])
def register():
    data = json_body()
    username = str(data.get("username") or "").strip()
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")

    if not username or not email or not password:
        return jsonify({"error": "username, email, and password are required"}), 400
    if len(username) < 3:
        return jsonify({"error": "Username must be at least 3 characters"}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400
    if len(password.encode()) > 72:  # bcrypt's limit
        return jsonify({"error": "Password must be at most 72 characters"}), 400
    if "@" in username:  # sign-in accepts either, so a username must not look like an email
        return jsonify({"error": "Username cannot contain @"}), 400
    if "@" not in email:
        return jsonify({"error": "Invalid email address"}), 400

    db = get_db()
    existing = db.execute(
        "SELECT id FROM users WHERE username = ? OR email = ?", (username, email)
    ).fetchone()
    if existing:
        return jsonify({"error": "Username or email already taken"}), 409

    hashed = _hash_password(password)
    cur = db.execute(
        "INSERT INTO users (username, email, password) VALUES (?, ?, ?)",
        (username, email, hashed),
    )
    db.commit()
    user_id = cur.lastrowid

    from models import User
    user = User(user_id, username, email)
    login_user(user, remember=True)
    return jsonify({"id": user_id, "username": username, "email": email}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = json_body()
    identifier = str(data.get("username") or data.get("email") or "").strip()
    password = str(data.get("password") or "")

    if not identifier or not password:
        return jsonify({"error": "Credentials required"}), 400

    db = get_db()
    row = db.execute(
        "SELECT id, username, email, password, theme FROM users WHERE username = ? OR email = ?",
        (identifier, identifier.lower()),
    ).fetchone()

    if not row or not _check_password(password, row["password"]):
        return jsonify({"error": "Invalid credentials"}), 401

    from models import User
    user = User(row["id"], row["username"], row["email"], row["theme"])
    login_user(user, remember=True)
    return jsonify({"id": row["id"], "username": row["username"], "email": row["email"], "theme": row["theme"]}), 200


@auth_bp.route("/logout", methods=["POST"])
@login_required
def logout():
    logout_user()
    return jsonify({"message": "Logged out"}), 200


@auth_bp.route("/me", methods=["GET"])
@login_required
def me():
    return jsonify({
        "id": current_user.id,
        "username": current_user.username,
        "email": current_user.email,
        "theme": current_user.theme,
    }), 200


@auth_bp.route("/me", methods=["PATCH"])
@login_required
def update_me():
    data = json_body()
    theme = data.get("theme")
    if theme not in ("dark", "light"):
        return jsonify({"error": "theme must be 'dark' or 'light'"}), 400
    db = get_db()
    db.execute("UPDATE users SET theme = ? WHERE id = ?", (theme, current_user.id))
    db.commit()
    return jsonify({"theme": theme}), 200
