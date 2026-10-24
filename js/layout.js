// js/layout.js — единая шапка и левое меню категорий для всех страниц (рисуются отсюда, чтобы не дублировать HTML).
// Подсветка активного пункта делается в sidebar.js.
(function () {
  var LEAF = '<svg class="logo-leaf" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 20c0-8 6-13 14-13 0 8-5 14-14 13z" fill="#0f7a4a"/><path d="M13 27c-1-7 3-12 11-13 1 7-3 12-11 13z" fill="#2aa866"/></svg>';
  var PIN = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.5" fill="currentColor"/></svg>';
  var CHEV = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CART = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 4h2.5l2.2 10.5h10.2l2-7.5H7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9.5" cy="19" r="1.5" fill="currentColor"/><circle cx="17" cy="19" r="1.5" fill="currentColor"/></svg>';

  var ITEMS = [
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
    { t: 'Здоровое питание', soon: true, emoji: '🥗', tint: '#dcf3e4' },
    { t: 'Для детей', soon: true, emoji: '👶', tint: '#ffe3e3' },
    { t: 'Бытовая химия', soon: true, emoji: '🧴', tint: '#dbeafe' },
    { t: 'Для животных', soon: true, emoji: '🐾', tint: '#fde9d2' }
  ];

  function icon(it) {
    if (it.img) return '<span class="cat-nav-icon"><img src="img/categories/' + it.img + '.png" alt="" loading="lazy"></span>';
    return '<span class="cat-nav-icon cat-nav-icon--emoji" style="background:' + it.tint + '">' + it.emoji + '</span>';
  }

  function buildHeader() {
    var h = document.querySelector('.header');
    if (!h) return;
    h.innerHTML =
      '<div class="header-inner">' +
        '<a href="index.html" class="logo">' + LEAF + '<span>ЭкоМаркет</span></a>' +
        '<div class="search-bar"><input type="text" placeholder="Поиск продуктов, товаров и категорий..."></div>' +
        '<div class="header-actions">' +
          '<div class="city-wrap desktop-only"><button type="button" class="city-btn" title="Город доставки" aria-haspopup="true">' + PIN + '<span id="city-name">Москва</span>' + CHEV + '</button><div class="city-menu" id="city-menu" hidden></div></div>' +
          '<button type="button" id="header-auth-btn" class="btn btn-outline btn-pill desktop-only">Войти</button>' +
          '<button type="button" class="chat-btn" id="chat-btn" title="Чат с поддержкой" aria-label="Чат с поддержкой"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button>' +
          '<a href="cart.html" class="cart-btn">' + CART + '<span class="cart-btn__text">Корзина</span><span class="badge" style="display:none">0</span></a>' +
        '</div>' +
      '</div>';
  }

  function buildSidebar() {
    var side = document.querySelector('.app-sidebar');
    var html = ITEMS.map(function (it) {
      if (it.soon) return '<span class="cat-nav-item cat-nav-item--soon">' + icon(it) + '<span class="cat-nav-label">' + it.t + '</span><span class="cat-nav-soon-badge">скоро</span></span>';
      return '<a href="catalog.html?cat=' + it.cat + '" class="cat-nav-item" data-cat="' + it.cat + '">' + icon(it) + '<span class="cat-nav-label">' + it.t + '</span></a>';
    }).join('');
    if (side) side.innerHTML = html;

    // Мобильная лента категорий (сайдбар на узких экранах скрыт)
    var shell = document.querySelector('.app-shell');
    if (shell && !document.querySelector('.cat-strip')) {
      var strip = document.createElement('nav');
      strip.className = 'cat-strip';
      strip.innerHTML = ITEMS.filter(function (i) { return !i.soon; }).map(function (it) {
        return '<a href="catalog.html?cat=' + it.cat + '" class="cat-chip" data-cat="' + it.cat + '"><img src="img/categories/' + it.img + '.png" alt="">' + it.t + '</a>';
      }).join('');
      shell.parentNode.insertBefore(strip, shell);
    }
  }

  var CITIES = ['Москва', 'Санкт-Петербург', 'Казань', 'Екатеринбург', 'Новосибирск'];
  function getCity() { try { return localStorage.getItem('eco_city') || 'Москва'; } catch (e) { return 'Москва'; } }

  function toast(text) {
    if (window.EcoCart && EcoCart.showToast) { EcoCart.showToast(text); return; }
    alert(text);
  }
  function showNope() {
    var ov = document.getElementById('nope-modal');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'nope-modal'; ov.className = 'nope-overlay';
      ov.innerHTML = '<div class="nope-card" role="dialog" aria-modal="true"><button type="button" class="nope-close" aria-label="Закрыть">×</button>' +
        '<img src="img/popups/nope.jpg" alt="">' +
        '<div class="nope-text">no you vvill not choose dis city chud</div></div>';
      document.body.appendChild(ov);
      ov.addEventListener('click', function (e) { if (e.target === ov || e.target.className === 'nope-close') ov.hidden = true; });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') ov.hidden = true; });
    }
    ov.hidden = false;
  }

  function initCity() {
    var btn = document.querySelector('.city-btn'), menu = document.getElementById('city-menu'), name = document.getElementById('city-name');
    if (!btn || !menu) return;
    name.textContent = getCity();
    // Доставка работает только в Москве: остальные города выбрать нельзя
    try { localStorage.setItem('eco_city', 'Москва'); } catch (x) {}
    name.textContent = 'Москва';
    menu.innerHTML = CITIES.map(function (c) {
      return c === 'Москва'
        ? '<button type="button" data-city="' + c + '" class="on">' + c + '</button>'
        : '<button type="button" data-city="' + c + '" class="off">' + c + '<small>недоступно</small></button>';
    }).join('');
    btn.addEventListener('click', function (e) { e.stopPropagation(); menu.hidden = !menu.hidden; });
    var tries = 0;
    menu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-city]'); if (!b) return;
      if (b.getAttribute('data-city') === 'Москва') { menu.hidden = true; return; }
      e.stopPropagation();
      tries++;
      if (tries >= 3) { showNope(); return; }
      toast('Город «' + b.getAttribute('data-city') + '» пока недоступен — доставляем только по Москве');
    });
    document.addEventListener('click', function () { menu.hidden = true; });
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
  initCity();
  initChat();
})();
