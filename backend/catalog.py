"""Каталог и промокоды из data/*.js."""
import json
import os

from .config import BASE_DIR

_js_cache = {}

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
