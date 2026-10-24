// Промокоды магазина — единый источник для корзины (js/cart.js) и сервера (app.py).
// Формат: code — код; discount — процент скидки; type: "all" (вся корзина) или "category";
// category — id категории из data/products.js; minAmount — минимальная сумма заказа;
// newCustomerOnly — только для покупателей без заказов. Меняйте/добавляйте строки здесь.
window.PROMOCODES = [
  {"code": "WELCOME10", "discount": 10, "type": "all", "minAmount": 500, "label": "Скидка 10% на весь заказ"},
  {"code": "EDIK2026", "discount": 15, "type": "all", "minAmount": 400, "label": "Скидка 15% по промокоду практики"},
  {"code": "NEWUSER20", "discount": 20, "type": "all", "minAmount": 600, "newCustomerOnly": true, "label": "Скидка 20% для новых покупателей"},
  {"code": "MILK10", "discount": 10, "type": "category", "category": "dairy", "minAmount": 300, "label": "Скидка 10% на молочные продукты"},
  {"code": "BREAD15", "discount": 15, "type": "category", "category": "bread", "minAmount": 200, "label": "Скидка 15% на выпечку"}
];
