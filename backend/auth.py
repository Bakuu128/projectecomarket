"""Регистрация, вход и профиль."""
import re
import secrets
import time

import bcrypt
import pymysql
from flask import Blueprint, jsonify, redirect, request, session

from db import get_db_connection
from .admin import attach_order_items
from .utils import PHONE_SQL, current_user_id, json_error, looks_like_phone, normalize_phone


bp = Blueprint("auth", __name__)
MAX_ATTEMPTS = 5          # неудачных входов подряд
LOCK_SECONDS = 300        # на это время вход блокируется
_failed_logins = {}       # (ip, логин) -> список времён неудачных попыток

@bp.route("/api/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or request.form
    full_name = (data.get("full_name") or data.get("fullname") or data.get("name") or "").strip()
    identifier = (data.get("identifier") or "").strip()
    password = data.get("password") or ""

    if not identifier or not password:
        return json_error("Заполните логин (Email/Телефон) и пароль", 400)
    if len(password) < 6:
        return json_error("Пароль должен быть не короче 6 символов", 400)
    if len(password.encode("utf-8")) > 72:
        return json_error("Пароль слишком длинный", 400)
    if len(full_name) > 150 or len(identifier) > 191:
        return json_error("Слишком длинное имя или логин", 400)
    if str(data.get("consent_152_fz", "")).lower() not in ("1", "true", "on"):
        return json_error("Необходимо согласие на обработку персональных данных (152-ФЗ)", 400)

    if "@" in identifier:
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", identifier):
            return json_error("Некорректный адрес электронной почты", 400)
        email = identifier.lower()
        # телефон при регистрации по почте не запрашивается — ставим служебный уникальный
        phone = f"+79{secrets.randbelow(900000000) + 100000000}"
    else:
        if not looks_like_phone(identifier):
            return json_error("Введите корректный номер телефона или e-mail", 400)
        phone = normalize_phone(identifier)
        email = f"user_{phone.replace('+', '')}@market.local"

    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    user_full_name = full_name if full_name else "Покупатель"

    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            if "@" in identifier:
                cursor.execute("SELECT id FROM users WHERE email = %s", (email,))
                if cursor.fetchone():
                    return json_error("Пользователь с такой электронной почтой уже зарегистрирован", 409)
            else:
                cursor.execute(f"SELECT id FROM users WHERE {PHONE_SQL} = %s", (phone,))
                if cursor.fetchone():
                    return json_error("Пользователь с таким номером телефона уже зарегистрирован", 409)

            cursor.execute(
                "INSERT INTO users (full_name, email, phone, password_hash, role, consent_152_fz) "
                "VALUES (%s, %s, %s, %s, 'customer', 1)",
                (user_full_name, email, phone, password_hash),
            )
            user_id = cursor.lastrowid

        session.clear()
        session["user_id"] = user_id
        session["user_name"] = user_full_name
        session["user_role"] = "customer"
        return jsonify({"success": True, "message": "Регистрация успешно завершена!", "redirect_url": "profile.html"})
    except pymysql.err.IntegrityError:
        return json_error("Такой пользователь уже существует", 409)
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR REGISTER]: {e}")
        return json_error("Ошибка базы данных. Проверьте, что MySQL запущен и настроен .env", 500)
    finally:
        if conn:
            conn.close()


@bp.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or request.form
    identifier = (data.get("identifier") or "").strip()
    password = data.get("password") or ""

    if not identifier or not password:
        return json_error("Введите логин и пароль", 400)

    key = (request.remote_addr, identifier.lower())
    recent = [t for t in _failed_logins.get(key, []) if time.time() - t < LOCK_SECONDS]
    if len(recent) >= MAX_ATTEMPTS:
        return json_error("Слишком много попыток. Повторите через 5 минут", 429)
    if len(password.encode("utf-8")) > 72:
        return json_error("Неверный логин или пароль", 401)

    phone = normalize_phone(identifier) if looks_like_phone(identifier) else None

    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            if phone:
                cursor.execute(f"SELECT * FROM users WHERE {PHONE_SQL} = %s", (phone,))
            else:
                cursor.execute("SELECT * FROM users WHERE email = %s", (identifier.lower(),))
            user = cursor.fetchone()

            if not user or not bcrypt.checkpw(password.encode("utf-8"), user["password_hash"].encode("utf-8")):
                _failed_logins[key] = recent + [time.time()]
                return json_error("Неверный логин или пароль", 401)
            _failed_logins.pop(key, None)

            session.clear()
            session["user_id"] = user["id"]
            session["user_name"] = user["full_name"]
            session["user_role"] = user["role"]

            return jsonify({
                "success": True,
                "message": f"Добро пожаловать, {user['full_name']}!",
                "role": user["role"],
                "redirect_url": "admin.html" if user["role"] == "admin" else "profile.html",
            })
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR LOGIN]: {e}")
        return json_error("Ошибка сервера. Проверьте, что MySQL запущен и настроен .env", 500)
    finally:
        if conn:
            conn.close()


@bp.route("/api/user/profile", methods=["GET"])
def get_user_profile():
    user_id = current_user_id()
    if not user_id:
        return json_error("Необходима авторизация", 401)

    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("SELECT id, full_name, email, phone, address, role FROM users WHERE id = %s", (user_id,))
            user = cursor.fetchone()
            if not user:
                session.clear()
                return json_error("Пользователь не найден", 401)

            cursor.execute(
                """
                SELECT id, order_number, delivery_address, delivery_type, payment_method,
                       total_amount, status, DATE_FORMAT(created_at, '%%d.%%m.%%Y %%H:%%i') AS created_date
                FROM orders WHERE user_id = %s ORDER BY id DESC
                """,
                (user_id,),
            )
            orders = cursor.fetchall()
            for order in orders:
                order["total_amount"] = float(order["total_amount"])
            attach_order_items(cursor, orders)

        return jsonify({"success": True, "user": user, "orders": orders})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR USER PROFILE]: {e}")
        return json_error("Ошибка базы данных", 500)
    finally:
        if conn:
            conn.close()


@bp.route("/api/user/profile/update", methods=["POST"])
def update_user_profile():
    user_id = current_user_id()
    if not user_id:
        return json_error("Необходима авторизация", 401)

    data = request.get_json(silent=True) or request.form
    full_name = (data.get("full_name") or data.get("fullname") or data.get("name") or "").strip()
    phone_raw = (data.get("phone") or "").strip()
    address = (data.get("address") or "").strip()

    if not full_name:
        return json_error("Имя не может быть пустым", 400)
    if phone_raw and not looks_like_phone(phone_raw):
        return json_error("Введите корректный номер телефона", 400)

    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            if phone_raw:
                phone = normalize_phone(phone_raw)
                cursor.execute(f"SELECT id FROM users WHERE {PHONE_SQL} = %s AND id <> %s", (phone, user_id))
                if cursor.fetchone():
                    return json_error("Этот номер телефона уже используется другим аккаунтом", 409)
                cursor.execute(
                    "UPDATE users SET full_name = %s, phone = %s, address = %s WHERE id = %s",
                    (full_name, phone, address or None, user_id),
                )
            else:  # пустое поле — телефон не меняем (в БД он обязателен)
                cursor.execute(
                    "UPDATE users SET full_name = %s, address = %s WHERE id = %s",
                    (full_name, address or None, user_id),
                )
        session["user_name"] = full_name
        return jsonify({"success": True, "message": "Профиль успешно обновлён!"})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR UPDATE PROFILE]: {e}")
        return json_error("Ошибка обновления профиля", 500)
    finally:
        if conn:
            conn.close()


@bp.route("/api/current_user", methods=["GET"])
def current_user():
    user_id = current_user_id()
    if not user_id:
        return jsonify({"authenticated": False})

    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("SELECT id, full_name, email, phone, role, address FROM users WHERE id = %s", (user_id,))
            user = cursor.fetchone()
            if user:
                cursor.execute("SELECT COUNT(*) AS n FROM orders WHERE user_id = %s AND status <> 'cancelled'", (user_id,))
                user["orders_count"] = int(cursor.fetchone()["n"])
        if not user:
            session.clear()
            return jsonify({"authenticated": False})
        user["authenticated"] = True
        return jsonify(user)
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR CURRENT USER]: {e}")
        return jsonify({"authenticated": False})
    finally:
        if conn:
            conn.close()


@bp.route("/api/logout", methods=["POST", "GET"])
def logout():
    session.clear()
    if request.method == "GET":
        return redirect("/index.html")
    return jsonify({"success": True})
