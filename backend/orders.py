"""Доставка и оформление заказа."""
import math
import secrets
from datetime import datetime

from flask import Blueprint, jsonify, request

from db import get_db_connection
from .catalog import evaluate_promo, load_js_array
from .config import (AVG_SPEED_KMH, BUFFER_MIN, DELIVERY_FEE, FREE_DELIVERY_FROM, PREP_MIN, STORE_LAT, STORE_LNG,
                     ZONE_RADIUS_KM)
from .utils import current_user_id, distance_km, json_error


bp = Blueprint("orders", __name__)


@bp.route("/api/delivery/estimate", methods=["POST"])
def delivery_estimate():
    """Проверка зоны доставки и запасной расчёт времени по расстоянию (без внешних сервисов)."""
    data = request.get_json(silent=True) or {}
    try:
        lat, lng = float(data.get("lat")), float(data.get("lng"))
    except (TypeError, ValueError):
        return json_error("Не указаны координаты адреса", 400)

    if not (math.isfinite(lat) and math.isfinite(lng)):
        return json_error("Не указаны координаты адреса", 400)

    dist = distance_km(STORE_LAT, STORE_LNG, lat, lng)
    in_zone = dist <= ZONE_RADIUS_KM
    minutes = None
    if in_zone:
        road = math.ceil(dist * 1.3 / AVG_SPEED_KMH * 60)
        minutes = PREP_MIN + road + BUFFER_MIN
    return jsonify({"success": True, "in_zone": in_zone, "distance_km": round(dist, 2),
                    "minutes": minutes, "max_radius_km": ZONE_RADIUS_KM})


@bp.route("/api/orders", methods=["POST"])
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

    if len(address) > 255:
        return json_error("Слишком длинный адрес", 400)

    # Зона доставки проверяется на сервере — данным из браузера не доверяем
    if delivery_type == "courier":
        try:
            lat, lng = float(data.get("lat")), float(data.get("lng"))
        except (TypeError, ValueError):
            return json_error("Укажите адрес доставки на карте", 400)
        if not (math.isfinite(lat) and math.isfinite(lng)):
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
        if not math.isfinite(qty):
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
