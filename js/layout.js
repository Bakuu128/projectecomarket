// js/layout.js — единая шапка и левое меню категорий для всех страниц (рисуются отсюда, чтобы не дублировать HTML).
// Подсветка активного пункта делается в sidebar.js.
(function () {
  var LEAF = '<svg class="logo-leaf" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 20c0-8 6-13 14-13 0 8-5 14-14 13z" fill="#0f7a4a"/><path d="M13 27c-1-7 3-12 11-13 1 7-3 12-11 13z" fill="#2aa866"/></svg>';
  var PIN = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.5" fill="currentColor"/></svg>';
  var CART = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 4h2.5l2.2 10.5h10.2l2-7.5H7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9.5" cy="19" r="1.5" fill="currentColor"/><circle cx="17" cy="19" r="1.5" fill="currentColor"/></svg>';

  var ITEMS = [
    { t: 'Продукты к рождественскому столу', cat: 'christmas', img: 'christmas' },
    { t: 'Овощи и фрукты', cat: 'vegetables,fruits', img: 'vegetables' },
    { t: 'Молочные продукты', cat: 'dairy', img: 'dairy' },
    { t: 'Хлеб и выпечка', cat: 'bread', img: 'bread' },
    { t: 'Мясо и птица', cat: 'meat', img: 'meat' },
    { t: 'Рыба и морепродукты', cat: 'seafood', img: 'seafood' },
    { t: 'Бакалея', cat: 'grocery', img: 'grocery' },
    { t: 'Замороженные продукты', cat: 'frozen', img: 'frozen' },
    { t: 'Готовая еда', cat: 'ready', img: 'ready' },
    { t: 'Сладости и снеки', cat: 'sweets', img: 'sweets' },
    { t: 'Напитки', cat: 'drinks', img: 'drinks' },
    { t: 'Корма для животных', cat: 'pets', img: 'pets' }
  ];

  function icon(it) {
    return '<span class="cat-nav-icon"><img src="img/categories/' + it.img + '.png" alt="" loading="lazy"></span>';
  }

  function buildHeader() {
    var h = document.querySelector('.header');
    if (!h) return;
    h.innerHTML =
      '<div class="header-inner">' +
        '<a href="index.html" class="logo">' + LEAF + '<span>ЭкоМаркет</span></a>' +
        '<div class="search-bar"><input type="text" placeholder="Поиск продуктов, товаров и категорий..."></div>' +
        '<div class="header-actions">' +
          '<span class="city-btn desktop-only" title="Доставка по Москве">' + PIN + '<span>Москва</span></span>' +
          '<button type="button" id="header-auth-btn" class="btn btn-outline btn-pill desktop-only">Войти</button>' +
          '<button type="button" class="chat-btn" id="chat-btn" title="Чат с поддержкой" aria-label="Чат с поддержкой"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button>' +
          '<a href="cart.html" class="cart-btn">' + CART + '<span class="cart-btn__text">Корзина</span><span class="badge" style="display:none">0</span></a>' +
        '</div>' +
      '</div>';
  }

  function buildSidebar() {
    var side = document.querySelector('.app-sidebar');
    var html = ITEMS.map(function (it) {
      return '<a href="catalog.html?cat=' + it.cat + '" class="cat-nav-item" data-cat="' + it.cat + '">' + icon(it) + '<span class="cat-nav-label">' + it.t + '</span></a>';
    }).join('');
    if (side) side.innerHTML = html;

    // Мобильная лента категорий (сайдбар на узких экранах скрыт)
    var shell = document.querySelector('.app-shell');
    if (shell && !document.querySelector('.cat-strip')) {
      var strip = document.createElement('nav');
      strip.className = 'cat-strip';
      strip.innerHTML = ITEMS.map(function (it) {
        return '<a href="catalog.html?cat=' + it.cat + '" class="cat-chip" data-cat="' + it.cat + '"><img src="img/categories/' + it.img + '.png" alt="">' + it.t + '</a>';
      }).join('');
      shell.parentNode.insertBefore(strip, shell);
    }
  }

  var FAQ = [
    [/достав|курьер|врем/i, 'Доставляем от 30 минут. Бесплатно при заказе от 500 ₽, иначе 99 ₽.'],
    [/оплат|карт|налич/i, 'Оплатить можно картой онлайн или при получении.'],
    [/промокод|скидк|купон/i, 'Промокод вводится в корзине. Действующие акции — в разделе «Смотреть предложения» на главной.'],
    [/возврат|брак|качеств/i, 'Если товар не устроил — напишите номер заказа, и мы вернём деньги или заменим товар.'],
    [/заказ|статус/i, 'Статус заказа можно посмотреть в личном кабинете.']
  ];
  function initChat() {
    var btn = document.getElementById('chat-btn'); if (!btn) return;
    var box = document.createElement('div'); box.className = 'chat-box'; box.hidden = true;
    box.innerHTML = '<div class="chat-head"><b>Поддержка ЭкоМаркет</b><button type="button" class="chat-close" aria-label="Закрыть">×</button></div>' +
      '<div class="chat-log" id="chat-log"><div class="chat-msg chat-msg--bot">Здравствуйте! Спросите про доставку, оплату, промокоды или заказ.</div></div>' +
      '<form class="chat-form" id="chat-form"><input type="text" id="chat-input" placeholder="Напишите сообщение…" autocomplete="off"><button type="submit" class="btn btn-primary">→</button></form>';
    document.body.appendChild(box);
    var log = box.querySelector('#chat-log'), inp = box.querySelector('#chat-input');
    function add(t, cls) { var d = document.createElement('div'); d.className = 'chat-msg ' + cls; d.textContent = t; log.appendChild(d); log.scrollTop = log.scrollHeight; }
    btn.addEventListener('click', function (e) { e.stopPropagation(); box.hidden = !box.hidden; if (!box.hidden) inp.focus(); });
    box.querySelector('.chat-close').addEventListener('click', function () { box.hidden = true; });
    box.addEventListener('click', function (e) { e.stopPropagation(); });
    box.querySelector('#chat-form').addEventListener('submit', function (e) {
      e.preventDefault(); var t = inp.value.trim(); if (!t) return; add(t, 'chat-msg--me'); inp.value = '';
      var ans = 'Спасибо за обращение! Оператор ответит в течение нескольких минут. Срочные вопросы — по телефону 8 800 000-00-00.';
      for (var i = 0; i < FAQ.length; i++) if (FAQ[i][0].test(t)) { ans = FAQ[i][1]; break; }
      setTimeout(function () { add(ans, 'chat-msg--bot'); }, 500);
    });
  }

  buildHeader();
  buildSidebar();
  initChat();
})();
