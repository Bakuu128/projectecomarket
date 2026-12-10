"""Настройки и константы."""
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_EXT = {".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico", ".gif", ".woff", ".woff2"}
PUBLIC_DIRS = {"data", "js", "img"}

FREE_DELIVERY_FROM = 500   # бесплатная доставка от суммы (должно совпадать с js/cart.js)
DELIVERY_FEE = 99

# Зона доставки (должна совпадать с js/delivery.js)
STORE_LAT, STORE_LNG = 55.7558, 37.6173   # координаты склада
ZONE_RADIUS_KM = 7                         # радиус зоны доставки, км
PREP_MIN = 15                              # сборка заказа, мин
BUFFER_MIN = 5                             # запас времени, мин
AVG_SPEED_KMH = 25                         # средняя скорость курьера для запасного расчёта
