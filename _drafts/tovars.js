// Товары в корзине
const cart = [
    {
        id: 1,
        name: "Молоко",
        category: "Молочные продукты",
        price: 100,
        quantity: 2
    },
    {
        id: 2,
        name: "Сыр",
        category: "Молочные продукты",
        price: 500,
        quantity: 1
    },
    {
        id: 3,
        name: "Хлеб",
        category: "Хлебобулочные продукты",
        price: 100,
        quantity: 2
    },
    {
        id: 4,
        name: "Кофе",
        category: "Напитки",
        price: 700,
        quantity: 1
    }
];


// Промокоды
const promocodes = [
    {
        code: "MILK10",
        discount: 10,
        type: "category",
        category: "Молочные продукты",
        minAmount: 500,
        maxUses: 500,
        used: 0,
        expirationDate: "2026-11-03"
    },

    {
        code: "BREAD15",
        discount: 15,
        type: "category",
        category: "Хлебобулочные продукты",
        minAmount: 700,
        maxUses: 1500,
        used: 0,
        expirationDate: "2026-10-26"
    },

    {
        code: "DRINK20",
        discount: 20,
        type: "category",
        category: "Напитки",
        minAmount: 800,
        maxUses: 750,
        used: 0,
        expirationDate: "2026-11-20"
    },

    {
        code: "SWEET20",
        discount: 20,
        type: "category",
        category: "Кондитерские изделия",
        minAmount: 1000,
        maxUses: 750,
        used: 0,
        expirationDate: "2026-11-25"
    },

    {
        code: "WELCOME10",
        discount: 10,
        type: "all",
        minAmount: 500,
        maxUses: null,
        used: 0,
        expirationDate: "2026-12-19"
    },

    {
        code: "NEWUSER20",
        discount: 20,
        type: "newCustomer",
        minAmount: 0,
        maxUses: null,
        used: 0,
        expirationDate: null
    }
];


// Проверка промокода
function applyPromocode(code, isNewCustomer = false) {

    code = code.trim().toUpperCase();

    const promo = promocodes.find(
        item => item.code === code
    );

    // Промокод не найден
    if (!promo) {
        return {
            success: false,
            message: "Промокод не найден"
        };
    }


    // Проверяем дату окончания
    if (promo.expirationDate) {

        const today = new Date();
        const expiration = new Date(promo.expirationDate);

        if (today > expiration) {
            return {
                success: false,
                message: "Срок действия промокода истёк"
            };
        }
    }


    // Проверяем количество активаций
    if (
        promo.maxUses !== null &&
        promo.used >= promo.maxUses
    ) {
        return {
            success: false,
            message: "Лимит активаций промокода исчерпан"
        };
    }


    // Считаем стоимость корзины
    let cartTotal = 0;

    cart.forEach(item => {
        cartTotal += item.price * item.quantity;
    });


    // Проверяем минимальную сумму
    if (cartTotal < promo.minAmount) {
        return {
            success: false,
            message:
                Минимальная сумма заказа: ${promo.minAmount} ₽
        };
    }


    let discountAmount = 0;


    // ====================================
    // СКИДКА НА ВСЮ КОРЗИНУ
    // ====================================

    if (promo.type === "all") {

        discountAmount =
            cartTotal * promo.discount / 100;
    }


    // ====================================
    // СКИДКА НА КАТЕГОРИЮ
    // ====================================

    else if (promo.type === "category") {

        let categoryTotal = 0;

        cart.forEach(item => {

            if (item.category === promo.category) {

                categoryTotal +=
                    item.price * item.quantity;
            }
        });


        if (categoryTotal === 0) {

            return {
                success: false,
                message:
                    "В корзине нет подходящих товаров"
            };
        }


        if (categoryTotal < promo.minAmount) {

return {
                success: false,
                message:
                    Для этой скидки нужно купить товаров  +
                    минимум на ${promo.minAmount} ₽
            };
        }


        discountAmount =
            categoryTotal * promo.discount / 100;
    }


    // ====================================
    // ТОЛЬКО ДЛЯ НОВОГО КЛИЕНТА
    // ====================================

    else if (promo.type === "newCustomer") {

        if (!isNewCustomer) {

            return {
                success: false,
                message:
                    "Промокод доступен только новым клиентам"
            };
        }


        discountAmount =
            cartTotal * promo.discount / 100;
    }


    // Новая стоимость
    const newTotal =
        cartTotal - discountAmount;


    // Увеличиваем количество использований
    promo.used++;


    return {
        success: true,
        message: "Промокод успешно применён",
        promocode: promo.code,
        discountPercent: promo.discount,
        discountAmount: discountAmount,
        oldTotal: cartTotal,
        newTotal: newTotal
    };
}