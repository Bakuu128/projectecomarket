
def calculate_discount(promo, cart, cart_total, is_new_customer=False):

    # Проверяем промокод только для новых клиентов
    if promo.new_customer_only and not is_new_customer:
        return 0, "Промокод доступен только новым клиентам"

    # Проверяем минимальную сумму
    if cart_total < promo.min_order_amount:
        return 0, (
            f"Минимальная сумма заказа: "
            f"{promo.min_order_amount} ₽"
        )

    # Проверяем количество активаций
    if promo.max_uses is not None:
        if promo.used_count >= promo.max_uses:
            return 0, "Лимит активаций промокода исчерпан"

    # Проверяем срок действия
    if promo.expiration_date is not None:
        from datetime import date

        if date.today() > promo.expiration_date:
            return 0, "Срок действия промокода истёк"

    amount_for_discount = 0

    # Вся корзина
    if promo.scope_type == "ALL":

        amount_for_discount = cart_total

    # Конкретная категория
    elif promo.scope_type == "CATEGORY":

        for item in cart:
            if item["category_id"] == promo.category_id:
                amount_for_discount += (
                    item["price"] * item["quantity"]
                )

    # Конкретный товар
    elif promo.scope_type == "PRODUCT":

        for item in cart:
            if item["product_id"] == promo.product_id:
                amount_for_discount += (
                    item["price"] * item["quantity"]
                )

    # Рассчитываем скидку
    discount = (
        amount_for_discount *
        promo.discount_percent / 100
    )

    return discount, None​