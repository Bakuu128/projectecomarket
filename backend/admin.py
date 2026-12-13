"""Админ-панель."""
from flask import Blueprint, jsonify, request, session

from db import get_db_connection
from .utils import json_error


bp = Blueprint("admin", __name__)

ORDER_STATUSES = ("paid", "packing", "delivering", "delivered", "cancelled")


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


def require_admin():
    if session.get("user_role") != "admin":
        return json_error("Доступно только администратору", 403)
    return None


@bp.route("/api/admin/overview", methods=["GET"])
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


@bp.route("/api/admin/orders/<int:order_id>/status", methods=["POST"])
def admin_set_order_status(order_id):
    denied = require_admin()
    if denied:
        return denied
    status = (request.get_json(silent=True) or {}).get("status")
    if status not in ORDER_STATUSES:
        return json_error("Неизвестный статус", 400)
    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            # раньше несуществующий заказ молча «обновлялся» и возвращал success
            cursor.execute("SELECT id FROM orders WHERE id = %s", (order_id,))
            if not cursor.fetchone():
                return json_error("Заказ не найден", 404)
            cursor.execute("UPDATE orders SET status = %s WHERE id = %s", (status, order_id))
        return jsonify({"success": True})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR ADMIN STATUS]: {e}")
        return json_error("Ошибка базы данных", 500)
    finally:
        if conn:
            conn.close()
