"""Точка входа: создаёт Flask-приложение и подключает модули из backend/."""
import os
import secrets

from dotenv import load_dotenv
from flask import Flask

load_dotenv()

from backend import admin, auth, orders, pages, reviews, support  # noqa: E402


def create_app():
    """Фабрика приложения."""
    app = Flask(__name__, static_folder=None)
    app.secret_key = os.getenv("SECRET_KEY") or secrets.token_hex(32)
    app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax")
    for module in (auth, reviews, orders, admin, support, pages):
        app.register_blueprint(module.bp)
    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.getenv("PORT", 5000)), debug=os.getenv("FLASK_DEBUG") == "1")
