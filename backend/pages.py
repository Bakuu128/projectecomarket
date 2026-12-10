"""Отдача страниц и статики."""
import os

from flask import Blueprint, abort, redirect, send_from_directory, session

from .config import BASE_DIR, PUBLIC_DIRS, PUBLIC_EXT
from .utils import current_user_id


bp = Blueprint("pages", __name__)


@bp.route("/")
def index():
    return send_from_directory(BASE_DIR, "index.html")


@bp.route("/admin.html")
def admin_page():
    # Админ-панель — только для роли admin (проверка на сервере, а не только в браузере)
    if session.get("user_role") != "admin":
        return redirect("/index.html?login=1" if not current_user_id() else "/profile.html")
    return send_from_directory(BASE_DIR, "admin.html")


@bp.route("/<path:filename>")
def serve_static(filename):
    top = filename.split("/")[0]
    ext = os.path.splitext(filename)[1].lower()
    if ext not in PUBLIC_EXT or (("/" in filename) and top not in PUBLIC_DIRS):
        abort(404)
    return send_from_directory(BASE_DIR, filename)
