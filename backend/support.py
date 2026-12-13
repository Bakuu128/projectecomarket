"""Техподдержка: обращения покупателей и ответы администратора."""
from flask import Blueprint, jsonify, request, session

from db import get_db_connection
from .utils import current_user_id, json_error


bp = Blueprint("support", __name__)

MAX_ACTIVE_TICKETS = 5          # не больше 5 незакрытых обращений у одного покупателя
STATUSES = ("open", "answered", "closed")


def _fmt(value):
    if hasattr(value, "strftime"):
        return value.strftime("%d.%m.%Y %H:%M")
    return str(value or "")[:16]


def _is_admin():
    return session.get("user_role") == "admin"


def _clean(data, key):
    return str(data.get(key) or "").strip()


def _find_ticket(cursor, ticket_id):
    cursor.execute(
        "SELECT t.id, t.user_id, t.subject, t.order_number, t.status, t.created_at, u.full_name, u.email "
        "FROM support_tickets t JOIN users u ON u.id = t.user_id WHERE t.id = %s",
        (ticket_id,),
    )
    return cursor.fetchone()


def _can_access(ticket):
    return bool(ticket) and (_is_admin() or ticket["user_id"] == current_user_id())


@bp.route("/api/support/tickets", methods=["POST"])
def create_ticket():
    user_id = current_user_id()
    if not user_id:
        return json_error("Войдите в аккаунт, чтобы написать в поддержку", 401)

    data = request.get_json(silent=True) or {}
    subject, message = _clean(data, "subject"), _clean(data, "message")
    order_number = _clean(data, "order_number")[:50] or None
    if not (3 <= len(subject) <= 150):
        return json_error("Тема должна быть от 3 до 150 символов", 400)
    if not (5 <= len(message) <= 2000):
        return json_error("Опишите проблему: от 5 до 2000 символов", 400)

    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT COUNT(*) AS n FROM support_tickets WHERE user_id = %s AND status <> 'closed'", (user_id,))
            if int(cursor.fetchone()["n"]) >= MAX_ACTIVE_TICKETS:
                return json_error("У вас уже %d открытых обращений. Дождитесь ответа поддержки." % MAX_ACTIVE_TICKETS, 429)
            if order_number:
                cursor.execute("SELECT id FROM orders WHERE order_number = %s AND user_id = %s", (order_number, user_id))
                if not cursor.fetchone():
                    return json_error("Заказ с таким номером не найден в вашем аккаунте", 400)
            cursor.execute(
                "INSERT INTO support_tickets (user_id, subject, order_number, status) VALUES (%s, %s, %s, 'open')",
                (user_id, subject, order_number),
            )
            ticket_id = cursor.lastrowid
            cursor.execute(
                "INSERT INTO support_messages (ticket_id, author_role, author_id, body) VALUES (%s, 'customer', %s, %s)",
                (ticket_id, user_id, message),
            )
        return jsonify({"success": True, "ticket_id": ticket_id})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR SUPPORT CREATE]: {e}")
        return json_error("Не удалось отправить обращение. Попробуйте позже.", 500)
    finally:
        if conn:
            conn.close()


@bp.route("/api/support/tickets", methods=["GET"])
def my_tickets():
    user_id = current_user_id()
    if not user_id:
        return json_error("Необходима авторизация", 401)
    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT t.id, t.subject, t.order_number, t.status, t.created_at, t.updated_at, "
                "(SELECT COUNT(*) FROM support_messages m WHERE m.ticket_id = t.id) AS messages_count "
                "FROM support_tickets t WHERE t.user_id = %s ORDER BY t.updated_at DESC, t.id DESC",
                (user_id,),
            )
            tickets = cursor.fetchall()
        for t in tickets:
            t["created_date"], t["updated_date"] = _fmt(t.pop("created_at")), _fmt(t.pop("updated_at"))
        return jsonify({"success": True, "tickets": tickets})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR SUPPORT LIST]: {e}")
        return json_error("Ошибка базы данных", 500)
    finally:
        if conn:
            conn.close()


@bp.route("/api/support/tickets/<int:ticket_id>", methods=["GET"])
def get_ticket(ticket_id):
    if not current_user_id():
        return json_error("Необходима авторизация", 401)
    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            ticket = _find_ticket(cursor, ticket_id)
            if not _can_access(ticket):
                return json_error("Обращение не найдено", 404)
            cursor.execute(
                "SELECT id, author_role, body, created_at FROM support_messages WHERE ticket_id = %s ORDER BY id",
                (ticket_id,),
            )
            messages = cursor.fetchall()
        for m in messages:
            m["created_date"] = _fmt(m.pop("created_at"))
        ticket["created_date"] = _fmt(ticket.pop("created_at"))
        if not _is_admin():
            ticket.pop("email", None)
        return jsonify({"success": True, "ticket": ticket, "messages": messages})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR SUPPORT GET]: {e}")
        return json_error("Ошибка базы данных", 500)
    finally:
        if conn:
            conn.close()


@bp.route("/api/support/tickets/<int:ticket_id>/messages", methods=["POST"])
def add_message(ticket_id):
    user_id = current_user_id()
    if not user_id:
        return json_error("Необходима авторизация", 401)
    body = _clean(request.get_json(silent=True) or {}, "body")
    if not (2 <= len(body) <= 2000):
        return json_error("Сообщение должно быть от 2 до 2000 символов", 400)

    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            ticket = _find_ticket(cursor, ticket_id)
            if not _can_access(ticket):
                return json_error("Обращение не найдено", 404)
            if ticket["status"] == "closed":
                return json_error("Обращение закрыто", 400)
            role = "admin" if _is_admin() else "customer"
            cursor.execute(
                "INSERT INTO support_messages (ticket_id, author_role, author_id, body) VALUES (%s, %s, %s, %s)",
                (ticket_id, role, user_id, body),
            )
            new_status = "answered" if role == "admin" else "open"
            cursor.execute(
                "UPDATE support_tickets SET status = %s, updated_at = CURRENT_TIMESTAMP WHERE id = %s",
                (new_status, ticket_id),
            )
        return jsonify({"success": True, "status": new_status})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR SUPPORT MESSAGE]: {e}")
        return json_error("Не удалось отправить сообщение", 500)
    finally:
        if conn:
            conn.close()


@bp.route("/api/admin/support/tickets", methods=["GET"])
def admin_tickets():
    if not _is_admin():
        return json_error("Доступно только администратору", 403)
    status = request.args.get("status", "")
    where, params = "", ()
    if status:
        if status not in STATUSES:
            return json_error("Неизвестный статус", 400)
        where, params = "WHERE t.status = %s", (status,)
    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT t.id, t.subject, t.order_number, t.status, t.created_at, t.updated_at, u.full_name, u.email, "
                "(SELECT COUNT(*) FROM support_messages m WHERE m.ticket_id = t.id) AS messages_count "
                "FROM support_tickets t JOIN users u ON u.id = t.user_id " + where +
                " ORDER BY (t.status = 'open') DESC, t.updated_at DESC, t.id DESC LIMIT 200",
                params,
            )
            tickets = cursor.fetchall()
            cursor.execute("SELECT COUNT(*) AS n FROM support_tickets WHERE status = 'open'")
            open_count = int(cursor.fetchone()["n"])
        for t in tickets:
            t["created_date"], t["updated_date"] = _fmt(t.pop("created_at")), _fmt(t.pop("updated_at"))
        return jsonify({"success": True, "tickets": tickets, "open_count": open_count})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR SUPPORT ADMIN LIST]: {e}")
        return json_error("Ошибка базы данных", 500)
    finally:
        if conn:
            conn.close()


@bp.route("/api/admin/support/tickets/<int:ticket_id>/status", methods=["POST"])
def admin_set_ticket_status(ticket_id):
    if not _is_admin():
        return json_error("Доступно только администратору", 403)
    status = (request.get_json(silent=True) or {}).get("status")
    if status not in STATUSES:
        return json_error("Неизвестный статус", 400)
    conn = None
    try:
        conn = get_db_connection()
        with conn.cursor() as cursor:
            cursor.execute("SELECT id FROM support_tickets WHERE id = %s", (ticket_id,))
            if not cursor.fetchone():
                return json_error("Обращение не найдено", 404)
            cursor.execute(
                "UPDATE support_tickets SET status = %s, updated_at = CURRENT_TIMESTAMP WHERE id = %s",
                (status, ticket_id),
            )
        return jsonify({"success": True})
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR SUPPORT STATUS]: {e}")
        return json_error("Ошибка базы данных", 500)
    finally:
        if conn:
            conn.close()
