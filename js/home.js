// Главная страница: акционные плитки, «Популярное сейчас» и карточка доставки — всё из data/products.js.
(function () {
  function money(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  var ARROW = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var HEART = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 20.5S3.5 15 3.5 9.2A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.6C20.5 15 12 20.5 12 20.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

  // Плитки акций: размер скидки считаем из реальных данных (максимальная скидка в категориях плитки)
  var TILES = [
    { cats: ['fruits'],  img: 'promo-fruits',  bg: '#ddf1e8', pos: 'calc(100% + 64px)',  title: 'Свежая<br>клубника',        to: 'catalog.html?cat=fruits&discount=1' },
    { cats: ['dairy'],   img: 'promo-dairy',   bg: '#f6f1de', pos: '100%',   title: 'Молочные<br>продукты',      to: 'catalog.html?cat=dairy&discount=1' },
    { cats: ['seafood'], img: 'promo-seafood', bg: '#fbded6', pos: 'calc(100% + 64px)', title: 'Рыба и<br>морепродукты',    to: 'catalog.html?cat=seafood&discount=1' },
    { cats: ['bread'],   img: 'promo-bread',   bg: '#e4f3ec', pos: '100%',   title: 'Хлеб и выпечка',            to: 'catalog.html?cat=bread&discount=1' }
  ];

  function renderTiles() {
    var box = document.getElementById('promo-tiles');
    if (!box) return;
    box.innerHTML = TILES.map(function (t) {
      var best = 0;
      window.PRODUCTS.forEach(function (p) { if (t.cats.indexOf(p.category) !== -1 && p.discount > best) best = p.discount; });
      var badge = best ? '-' + best + '%' : '';
      // если скидок в категории нет — ссылка ведёт просто в категорию
      var to = best ? t.to : t.to.replace('&discount=1', '');
      return '<a href="' + to + '" class="promo-tile" style="background-color:' + t.bg + ';background-image:url(\'img/banners/' + t.img + '.jpg\');background-position:' + t.pos + ' 100%">' +
             (badge ? '<span class="promo-tile__badge">' + badge + '</span>' : '') +
             '<span class="promo-tile__title">' + t.title + '</span>' +
             '<span class="promo-tile__more">Смотреть ' + ARROW + '</span></a>';
    }).join('');
  }

  function cardHTML(p) {
    var old = p.discount ? Math.round(p.price / (1 - p.discount / 100)) : 0;
    return '<article class="pcard">' +
      '<div class="pcard__top">' +
        (p.hit ? '<span class="pcard__hit">Хит</span>' : (p.discount ? '<span class="pcard__hit pcard__hit--sale">-' + p.discount + '%</span>' : '<span></span>')) +
        '<button type="button" class="pcard__fav" aria-label="В избранное">' + HEART + '</button>' +
      '</div>' +
      '<a href="product.html?id=' + p.id + '" class="pcard__img"><img src="' + window.productImage(p) + '" alt="' + esc(p.name) + '" loading="lazy"></a>' +
      '<a href="product.html?id=' + p.id + '" class="pcard__name">' + esc(p.name) + '</a>' +
      '<div class="pcard__unit">' + esc(p.sell === 'kg' ? 'цена за 1 кг' : (p.sell === 'cm' ? p.sizes[0] + '–' + p.sizes[p.sizes.length - 1] + ' см' : p.unit)) + '</div>' +
      '<div class="pcard__price"><b>' + (p.sell === 'cm' ? 'от ' + money(window.EcoCart.sizePrice(p, p.sizes[0])) : money(p.price)) + ' ₽</b>' + (old && p.sell !== 'cm' ? '<s>' + money(old) + ' ₽</s>' : '') + '</div>' +
      window.EcoCart.controlHTML(p.id) +
    '</article>';
  }

  function renderPopular() {
    var box = document.getElementById('pop-grid');
    if (!box) return;
    var items = window.PRODUCTS.filter(function (p) { return p.hit; });
    // порядок как на макете: томаты, бананы, хлеб, сыр — затем остальные хиты
    var order = [26, 14, 67, 68];
    items.sort(function (a, b) {
      var ia = order.indexOf(a.id), ib = order.indexOf(b.id);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || b.reviews - a.reviews;
    });
    box.innerHTML = items.slice(0, 8).map(cardHTML).join('');
    box.addEventListener('click', function (e) {
      var f = e.target.closest('.pcard__fav');
      if (f) f.classList.toggle('on');
    });
    if (window.EcoCart) window.EcoCart.refreshControls();
  }

  // Карточка адреса: по умолчанию демо-адрес, дальше — адрес из профиля или введённый вручную (хранится в браузере)
  function renderDelivery() {
    var $ = function (id) { return document.getElementById(id); };
    if (!$('delivery-card')) return;
    var KEY = 'eco_address', OK = 'eco_address_ok', DEMO = 'ул. Большая Дмитровка, 12с1';
    function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
    function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function cur() { return get(KEY) || (window._currentUser && window._currentUser.address) || ''; }

    function paint() {
      var addr = cur();
      var confirmed = !!addr && get(OK) === addr;
      $('delivery-title').textContent = (function () { try { return localStorage.getItem('eco_city') || 'Москва'; } catch (e) { return 'Москва'; } })() + ', центр';
      $('delivery-text').textContent = addr && !confirmed ? 'Это верный адрес доставки?' : 'Доставка доступна в вашем районе';
      $('delivery-addr').textContent = addr || DEMO;
      $('delivery-ok').style.display = addr && !confirmed ? '' : 'none';
      $('delivery-caption').textContent = 'Доставка: сегодня, от 30 минут · бесплатно от 500 ₽';
    }
    var form = $('delivery-form'), actions = $('delivery-actions');
    $('delivery-change').onclick = function () {
      form.style.display = 'block'; actions.style.display = 'none';
      $('delivery-input').value = cur();
      $('delivery-input').focus();
    };
    $('delivery-cancel').onclick = function () { form.style.display = 'none'; actions.style.display = ''; };
    form.onsubmit = function (e) {
      e.preventDefault();
      var v = $('delivery-input').value.trim();
      if (v) { set(KEY, v); set(OK, v); }
      form.style.display = 'none'; actions.style.display = ''; paint();
    };
    $('delivery-ok').onclick = function () { set(OK, cur()); paint(); };
    paint();
    document.addEventListener('ecoauth:ready', paint);
    document.addEventListener('ecocity:change', paint);
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!window.PRODUCTS || !window.CATEGORIES) return;
    renderTiles();
    renderPopular();
    renderDelivery();
  });
})();
