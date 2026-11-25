"""
ЭкоМаркет — сервер (Flask + MySQL).
Раздаёт страницы сайта и даёт API регистрации, входа и личного кабинета (ТЗ п.3.1, 3.8, 5.1, 5.2).
Запуск: python app.py  →  http://localhost:5000
"""
import json
import math
import os
import re
import secrets
from datetime import datetime

import bcrypt
import pymysql
from dotenv import load_dotenv
from flask import Flask, request, jsonify, session, send_from_directory, redirect, abort

load_dotenv()

from db import get_db_connection  # noqa: E402  (db.py тоже читает .env)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
# Отдаём наружу только файлы сайта. Исходники (.py), .env, .sql и т.п. недоступны по URL.
PUBLIC_EXT = {".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico", ".gif", ".woff", ".woff2"}
PUBLIC_DIRS = {"data", "js", "img"}

app = Flask(__name__, static_folder=None)
app.secret_key = os.getenv("SECRET_KEY") or secrets.token_hex(32)
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax")


# ---------------------------------------------------------------- утилиты
def normalize_phone(phone_str: str) -> str:
    """Приводит номер к виду +79991234567 (8XXXXXXXXXX и 7XXXXXXXXXX → +7XXXXXXXXXX)."""
    cleaned = re.sub(r"[^\d+]", "", phone_str or "")
    digits = cleaned.replace("+", "")
    if len(digits) == 11 and digits[0] in "78":
        return "+7" + digits[1:]
    return cleaned


def looks_like_phone(value: str) -> bool:
    return len(re.sub(r"\D", "", value)) >= 10 and "@" not in value


PHONE_SQL = "REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '(', ''), ')', ''), '-', '')"


# ---------------------------------------------------------------- каталог и промокоды (из data/*.js)
FREE_DELIVERY_FROM = 500   # бесплатная доставка от суммы (должно совпадать с js/cart.js)
DELIVERY_FEE = 99

# Зона доставки (должна совпадать с js/delivery.js)
STORE_LAT, STORE_LNG = 55.7558, 37.6173   # координаты склада
ZONE_RADIUS_KM = 7                         # радиус зоны доставки, км
PREP_MIN = 15                              # сборка заказа, мин
BUFFER_MIN = 5                             # запас времени, мин
AVG_SPEED_KMH = 25                         # средняя скорость курьера для запасного расчёта

_js_cache = {}


def distance_km(lat1, lng1, lat2, lng2):
    """Расстояние между двумя точками по прямой (формула гаверсинусов), км."""
    r, p = 6371, math.pi / 180
    a = (math.sin((lat2 - lat1) * p / 2) ** 2
         + math.cos(lat1 * p) * math.cos(lat2 * p) * math.sin((lng2 - lng1) * p / 2) ** 2)
    return 2 * r * math.asin(math.sqrt(a))


def load_js_array(filename, var_name):
    """Читает массив window.<var_name> = [...] из data/<filename> — единый источник данных для сайта и сервера."""
    path = os.path.join(BASE_DIR, "data", filename)
    mtime = os.path.getmtime(path)
    cached = _js_cache.get(path)
    if cached and cached[0] == mtime:
        return cached[1]
    text = open(path, encoding="utf-8").read()
    start = text.index("[", text.index(f"window.{var_name}"))
    data, _ = json.JSONDecoder().raw_decode(text[start:])
    _js_cache[path] = (mtime, data)
    return data


def evaluate_promo(code, items, orders_count):
    """Те же правила, что в js/cart.js. items: [{category, price, quantity}]. Возвращает (скидка, ошибка)."""
    code = (code or "").strip().upper()
    promo = next((p for p in load_js_array("promocodes.js", "PROMOCODES") if p["code"] == code), None)
    if not promo:
        return 0, "Промокод не найден"
    if promo.get("newCustomerOnly") and orders_count > 0:
        return 0, "Промокод доступен только новым покупателям"
    subtotal = sum(i["price"] * i["quantity"] for i in items)
    if subtotal < promo["minAmount"]:
        return 0, f"Минимальная сумма заказа для этого промокода: {promo['minAmount']} ₽"
    base = subtotal
    if promo["type"] == "category":
        base = sum(i["price"] * i["quantity"] for i in items if i["category"] == promo.get("category"))
        if base == 0:
            return 0, "В корзине нет товаров из нужной категории"
    return int(round(base * promo["discount"] / 100)), None


def ensure_order_items_table(cursor):
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS order_items (
            id INT AUTO_INCREMENT PRIMARY KEY,
            order_id INT NOT NULL,
            product_id INT NOT NULL,
            name VARCHAR(255) NOT NULL,
            price DECIMAL(10,2) NOT NULL,
            quantity INT NOT NULL,
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """
    )


def attach_order_items(cursor, orders):
    """Добавляет к заказам список позиций (если таблица ещё не создана — просто пустой список)."""
    for o in orders:
        o["items"] = []
    if not orders:
        return
    try:
        ids = [o["id"] for o in orders]
        cursor.execute(
            "SELECT order_id, product_id, name, price, quantity FROM order_items WHERE order_id IN (%s) ORDER BY id"
            % ",".join(["%s"] * len(ids)),
            ids,
        )
        by_order = {}
        for row in cursor.fetchall():
            row["price"] = float(row["price"])
            by_order.setdefault(row["order_id"], []).append(row)
        for o in orders:
            o["items"] = by_order.get(o["id"], [])
    except Exception as e:  # noqa: BLE001
        print(f"[order_items недоступны]: {e}")


def json_error(message, status):
    return jsonify({"success": False, "message": message}), status


def current_user_id():
    return session.get("user_id")


# ---------------------------------------------------------------- страницы
@app.route("/")
def index():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/admin.html")
def admin_page():
    # Админ-панель — только для роли admin (проверка на сервере, а не только в браузере)
    if session.get("user_role") != "admin":
        return redirect("/index.html?login=1" if not current_user_id() else "/profile.html")
    return send_from_directory(BASE_DIR, "admin.html")


@app.route("/<path:filename>")
def serve_static(filename):
    top = filename.split("/")[0]
    ext = os.path.splitext(filename)[1].lower()
    if ext not in PUBLIC_EXT or (("/" in filename) and top not in PUBLIC_DIRS):
        abort(404)
    return send_from_directory(BASE_DIR, filename)


# ---------------------------------------------------------------- регистрация / вход
@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or request.form
    full_name = (data.get("full_name") or data.get("fullname") or data.get("name") or "").strip()
    identifier = (data.get("identifier") or "").strip()
    password = data.get("password") or ""

    if not identifier or not password:
        return json_error("Заполните логин (Email/Телефон) и пароль", 400)
    if len(password) < 6:
        return json_error("Пароль должен быть не короче 6 символов", 400)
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


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or request.form
    identifier = (data.get("identifier") or "").strip()
    password = data.get("password") or ""

    if not identifier or not password:
        return json_error("Введите логин и пароль", 400)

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

            if not user:
                return json_error("Пользователь не найден", 401)
            if not bcrypt.checkpw(password.encode("utf-8"), user["password_hash"].encode("utf-8")):
                return json_error("Неверный пароль", 401)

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


# ---------------------------------------------------------------- личный кабинет
@app.route("/api/user/profile", methods=["GET"])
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


@app.route("/api/user/profile/update", methods=["POST"])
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


@app.route("/api/current_user", methods=["GET"])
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


@app.route("/api/logout", methods=["POST", "GET"])
def logout():
    session.clear()
    if request.method == "GET":
        return redirect("/index.html")
    return jsonify({"success": True})



# ==========================================
# ОТЗЫВЫ И РЕЙТИНГИ ТОВАРОВ (ТЗ п.3.9)
# ==========================================

@app.route("/api/products/<int:product_id>/reviews", methods=["GET"])
def get_product_reviews(product_id):
    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            user_id = current_user_id() or 0
            cursor.execute(
                """
                SELECT r.id, r.rating, r.comment, r.is_approved,
                       DATE_FORMAT(r.created_at, '%%d.%%m.%%Y') as created_date,
                       u.full_name as author_name
                FROM reviews r
                JOIN users u ON r.user_id = u.id
                WHERE r.product_id = %s AND (r.is_approved = 1 OR r.user_id = %s)
                ORDER BY r.id DESC
                """,
                (product_id, user_id),
            )
            reviews = cursor.fetchall()

            cursor.execute(
                """
                SELECT AVG(rating) as avg_rating, COUNT(*) as count
                FROM reviews
                WHERE product_id = %s AND is_approved = 1
                """,
                (product_id,),
            )
            stat = cursor.fetchone()
            avg_rating = float(stat["avg_rating"]) if stat and stat["avg_rating"] else 5.0
            total_reviews = stat["count"] if stat else 0

            return jsonify({
                "success": True,
                "reviews": reviews,
                "avg_rating": round(avg_rating, 1),
                "total_reviews": total_reviews,
            })
    except Exception as e:
        return json_error(f"Ошибка БД: {e}", 500)
    finally:
        if conn:
            conn.close()

@app.route("/api/products/<int:product_id>/reviews", methods=["POST"])
def add_product_review(product_id):
    user_id = current_user_id()
    if not user_id:
        return json_error("Оставлять отзывы могут только авторизованные покупатели", 401)

    data = request.get_json(silent=True) or request.form
    try:
        rating = int(data.get("rating", 5))
    except (ValueError, TypeError):
        rating = 5

    comment = (data.get("comment") or "").strip()

    if not (1 <= rating <= 5):
        return json_error("Оценка должна быть от 1 до 5", 400)
    if len(comment) < 3:
        return json_error("Напишите подробнее (минимум 3 символа)", 400)

    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("SELECT id FROM products WHERE id = %s", (product_id,))
            if not cursor.fetchone():
                cursor.execute(
                    """
                    INSERT INTO products (id, category_id, title, price, unit, emoji)
                    VALUES (%s, 1, 'Товар каталога', 100.00, 'шт', '📦')
                    ON DUPLICATE KEY UPDATE id=id
                    """,
                    (product_id,),
                )

            cursor.execute(
                """
                INSERT INTO reviews (user_id, product_id, rating, comment, is_approved)
                VALUES (%s, %s, %s, %s, 1)
                """,
                (user_id, product_id, rating, comment),
            )

        return jsonify({
            "success": True,
            "message": "Спасибо за ваш отзыв! Он успешно опубликован.",
        })
    except Exception as e:
        print(f"[ERROR ADD REVIEW]: {e}")
        return json_error(f"Ошибка сохранения отзыва: {e}", 500)
    finally:
        if conn:
            conn.close()


# ---------------------------------------------------------------- доставка: зона и время
@app.route("/api/delivery/estimate", methods=["POST"])
def delivery_estimate():
    """Проверка зоны доставки и запасной расчёт времени по расстоянию (без внешних сервисов)."""
    data = request.get_json(silent=True) or {}
    try:
        lat, lng = float(data.get("lat")), float(data.get("lng"))
    except (TypeError, ValueError):
        return json_error("Не указаны координаты адреса", 400)

    dist = distance_km(STORE_LAT, STORE_LNG, lat, lng)
    in_zone = dist <= ZONE_RADIUS_KM
    minutes = None
    if in_zone:
        road = math.ceil(dist * 1.3 / AVG_SPEED_KMH * 60)
        minutes = PREP_MIN + road + BUFFER_MIN
    return jsonify({"success": True, "in_zone": in_zone, "distance_km": round(dist, 2),
                    "minutes": minutes, "max_radius_km": ZONE_RADIUS_KM})


# ---------------------------------------------------------------- оформление заказа
@app.route("/api/orders", methods=["POST"])
def create_order():
    user_id = current_user_id()
    if not user_id:
        return json_error("Войдите в аккаунт, чтобы оформить заказ", 401)

    data = request.get_json(silent=True) or {}
    delivery_type = data.get("delivery_type")
    payment_method = data.get("payment_method")
    if delivery_type not in ("courier", "pickup") or payment_method not in ("card_online", "cash_courier"):
        return json_error("Выберите способ получения и оплаты", 400)

    address = (data.get("address") or "").strip()
    if delivery_type == "courier" and len(address) < 6:
        return json_error("Укажите адрес доставки", 400)
    if delivery_type == "pickup":
        address = "Самовывоз: ул. Студенческая, 10"

    # Зона доставки проверяется на сервере — данным из браузера не доверяем
    if delivery_type == "courier":
        try:
            lat, lng = float(data.get("lat")), float(data.get("lng"))
        except (TypeError, ValueError):
            return json_error("Укажите адрес доставки на карте", 400)
        if distance_km(STORE_LAT, STORE_LNG, lat, lng) > ZONE_RADIUS_KM:
            return json_error("Адрес вне зоны доставки", 400)

    # Цены берём из каталога на сервере — данным из браузера не доверяем
    catalog = {p["id"]: p for p in load_js_array("products.js", "PRODUCTS")}
    items = []
    def _round(x):                      # как Math.round в js/cart.js
        return int(x + 0.5)

    for raw in data.get("items") or []:
        try:
            pid = int(raw.get("id"))
            qty = float(raw.get("quantity"))
        except (TypeError, ValueError, AttributeError):
            return json_error("Некорректный состав корзины", 400)
        product = catalog.get(pid)
        if not product:
            return json_error("Некорректное количество или товара нет в каталоге", 400)
        sell = product.get("sell") or ("kg" if product.get("unit") == "кг" else "pcs")
        name, price = product["name"], product["price"]
        if sell == "kg":                # вес вводится вручную, цена — за 1 кг
            w = round(qty * 10) / 10
            if not (0.1 <= w <= 20):
                return json_error("Вес должен быть от 0,1 до 20 кг", 400)
            price = _round(product["price"] * w)
            name = "%s (%s кг)" % (product["name"], ("%g" % w).replace(".", ","))
            qty = 1
        else:
            if qty != int(qty) or not (1 <= qty <= 99):
                return json_error("Некорректное количество или товара нет в каталоге", 400)
            qty = int(qty)
            if sell == "cm":            # размер пиццы в см: цена пропорциональна площади
                try:
                    size = int(raw.get("size"))
                except (TypeError, ValueError):
                    size = product.get("baseSize", 30)
                if size not in product.get("sizes", []):
                    return json_error("Недоступный размер", 400)
                price = _round(product["price"] * (size / product.get("baseSize", 30)) ** 2 / 10) * 10
                name = "%s, %d см" % (product["name"], size)
        items.append({"id": pid, "name": name, "category": product["category"],
                      "price": price, "quantity": qty})
    if not items:
        return json_error("Корзина пуста", 400)

    subtotal = sum(i["price"] * i["quantity"] for i in items)

    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) AS n FROM orders WHERE user_id = %s AND status <> 'cancelled'", (user_id,))
            orders_count = int(cursor.fetchone()["n"])

            discount = 0
            promo = (data.get("promo") or "").strip()
            if promo:
                discount, error = evaluate_promo(promo, items, orders_count)
                if error:
                    return json_error(error, 400)

            after_discount = max(0, subtotal - discount)
            delivery = 0 if (delivery_type == "pickup" or after_discount >= FREE_DELIVERY_FROM) else DELIVERY_FEE
            total = after_discount + delivery

            ensure_order_items_table(cursor)
            temp_number = "TMP-" + secrets.token_hex(8)
            status = "paid" if payment_method == "card_online" else "packing"
            cursor.execute(
                """
                INSERT INTO orders (user_id, order_number, delivery_address, delivery_type, payment_method, total_amount, status)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (user_id, temp_number, address, delivery_type, payment_method, total, status),
            )
            order_id = cursor.lastrowid
            order_number = f"{datetime.now().year}-{order_id + 1000}"
            cursor.execute("UPDATE orders SET order_number = %s WHERE id = %s", (order_number, order_id))
            for i in items:
                cursor.execute(
                    "INSERT INTO order_items (order_id, product_id, name, price, quantity) VALUES (%s, %s, %s, %s, %s)",
                    (order_id, i["id"], i["name"], i["price"], i["quantity"]),
                )

            # Сохраняем адрес в профиль, если он ещё не заполнен
            if delivery_type == "courier":
                cursor.execute("UPDATE users SET address = %s WHERE id = %s AND (address IS NULL OR address = '')", (address, user_id))

        return jsonify({"success": True, "order_number": order_number, "total_amount": total,
                        "discount": discount, "delivery": delivery})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR CREATE ORDER]: {e}")
        return json_error("Не удалось сохранить заказ. Проверьте подключение к базе данных.", 500)
    finally:
        if conn:
            conn.close()


# ---------------------------------------------------------------- админ-панель
def require_admin():
    if session.get("user_role") != "admin":
        return json_error("Доступно только администратору", 403)
    return None


@app.route("/api/admin/overview", methods=["GET"])
def admin_overview():
    denied = require_admin()
    if denied:
        return denied
    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT COUNT(*) AS n, COALESCE(SUM(total_amount), 0) AS revenue FROM orders "
                "WHERE DATE(created_at) = CURDATE() AND status <> 'cancelled'"
            )
            today = cursor.fetchone()
            cursor.execute("SELECT COUNT(*) AS n FROM reviews")
            reviews = cursor.fetchone()["n"]
            cursor.execute(
                """
                SELECT o.id, o.order_number, o.delivery_address, o.delivery_type, o.payment_method,
                       o.total_amount, o.status, DATE_FORMAT(o.created_at, '%%d.%%m.%%Y %%H:%%i') AS created_date,
                       u.full_name, u.phone
                FROM orders o JOIN users u ON u.id = o.user_id
                ORDER BY o.id DESC LIMIT 100
                """
            )
            orders = cursor.fetchall()
            for o in orders:
                o["total_amount"] = float(o["total_amount"])
            attach_order_items(cursor, orders)
        return jsonify({"success": True, "orders_today": int(today["n"]), "revenue_today": float(today["revenue"]),
                        "reviews_total": int(reviews), "orders": orders})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR ADMIN OVERVIEW]: {e}")
        return json_error("Ошибка базы данных", 500)
    finally:
        if conn:
            conn.close()


@app.route("/api/admin/orders/<int:order_id>/status", methods=["POST"])
def admin_set_order_status(order_id):
    denied = require_admin()
    if denied:
        return denied
    status = (request.get_json(silent=True) or {}).get("status")
    if status not in ("paid", "packing", "delivering", "delivered", "cancelled"):
        return json_error("Неизвестный статус", 400)
    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("UPDATE orders SET status = %s WHERE id = %s", (status, order_id))
        return jsonify({"success": True})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR ADMIN STATUS]: {e}")
        return json_error("Ошибка базы данных", 500)
    finally:
        if conn:
            conn.close()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.getenv("PORT", 5000)), debug=os.getenv("FLASK_DEBUG") == "1")
