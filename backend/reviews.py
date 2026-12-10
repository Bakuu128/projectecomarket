"""Отзывы о товарах."""
from flask import Blueprint, jsonify, request

from db import get_db_connection
from .utils import current_user_id, json_error


bp = Blueprint("reviews", __name__)


@bp.route("/api/products/<int:product_id>/reviews", methods=["GET"])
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


@bp.route("/api/products/<int:product_id>/reviews", methods=["POST"])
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

    if len(comment) > 1000:
        return json_error("Отзыв не длиннее 1000 символов", 400)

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
