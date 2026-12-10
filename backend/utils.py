"""Общие функции сервера."""
import math
import re

from flask import jsonify, session

PHONE_SQL = "REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '(', ''), ')', ''), '-', '')"


def normalize_phone(phone_str: str) -> str:
    """Приводит номер к виду +79991234567 (8XXXXXXXXXX и 7XXXXXXXXXX → +7XXXXXXXXXX)."""
    cleaned = re.sub(r"[^\d+]", "", phone_str or "")
    digits = cleaned.replace("+", "")
    if len(digits) == 11 and digits[0] in "78":
        return "+7" + digits[1:]
    return cleaned


def looks_like_phone(value: str) -> bool:
    return len(re.sub(r"\D", "", value)) >= 10 and "@" not in value


def distance_km(lat1, lng1, lat2, lng2):
    """Расстояние между двумя точками по прямой (формула гаверсинусов), км."""
    r, p = 6371, math.pi / 180
    a = (math.sin((lat2 - lat1) * p / 2) ** 2
         + math.cos(lat1 * p) * math.cos(lat2 * p) * math.sin((lng2 - lng1) * p / 2) ** 2)
    return 2 * r * math.asin(math.sqrt(a))


def json_error(message, status):
    return jsonify({"success": False, "message": message}), status


def current_user_id():
    return session.get("user_id")
