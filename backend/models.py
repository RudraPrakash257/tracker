from flask_login import UserMixin


class User(UserMixin):
    """Lightweight user object for flask-login (not an ORM model)."""

    def __init__(self, id, username, email, theme="dark"):
        self.id = id
        self.username = username
        self.email = email
        self.theme = theme
