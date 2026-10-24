// js/cart.js — корзина, промокоды и кнопки «в корзину» (ТЗ п.3.3, 3.10).
// Подключается на каждой странице: считает бейдж в шапке, рисует кнопки «+ В корзину» / «− n +»
// на карточках товаров и держит всё в синхроне между страницами и вкладками.
(function () {
  var KEY = 'eco_cart';
  var PROMO_KEY = 'eco_promo';
  var MAX_QTY = 99;
  var FREE_DELIVERY_FROM = 500;   // бесплатная доставка от суммы
  var DELIVERY_FEE = 99;          // иначе — столько
  var toastTimer = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }
  function plural(n, one, few, many) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }
  function catalogProduct(id) {
    if (!window.PRODUCTS) return null;
    for (var i = 0; i < window.PRODUCTS.length; i++) if (window.PRODUCTS[i].id === id) return window.PRODUCTS[i];
    return null;
  }
  // ---- единицы продажи: kg (вес вводится вручную), cm (размеры пиццы), pcs (штуки) ----
  function modeOf(p) { return p && p.sell ? p.sell : (p && p.unit === 'кг' ? 'kg' : 'pcs'); }
  function maxFor(mode) { return mode === 'kg' ? 20 : MAX_QTY; }
  function roundQ(mode, q) { return mode === 'kg' ? Math.round(q * 10) / 10 : Math.round(q); }
  function sizePrice(p, size) {
    var base = p.price, bs = p.baseSize || 30;
    return Math.round(base * Math.pow(size / bs, 2) / 10) * 10;
  }
  function fmtKg(q) { return String(q).replace('.', ',') + ' кг'; }
  function lineSum(i) { return Math.round(i.price * i.quantity); }
  function read(key) {
    try { var d = localStorage.getItem(key); return d ? JSON.parse(d) : null; } catch (e) { return null; }
  }
  function write(key, val) {
    try { if (val == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  var EcoCart = {
    FREE_DELIVERY_FROM: FREE_DELIVERY_FROM,
    DELIVERY_FEE: DELIVERY_FEE,
    esc: esc, money: money, plural: plural,
    modeOf: modeOf, sizePrice: sizePrice, fmtKg: fmtKg, lineSum: lineSum, maxFor: maxFor, roundQ: roundQ,
    // подпись количества: «1,5 кг», «30 см × 2», «3»
    qtyLabel: function (i) { return i.mode === 'kg' ? fmtKg(i.quantity) : (i.mode === 'cm' ? i.size + ' см × ' + i.quantity : String(i.quantity)); },

    get promocodes() { return window.PROMOCODES || []; },

    // ---------- данные корзины ----------
    getItems: function () {
      var raw = read(KEY);
      if (!Array.isArray(raw)) return [];
      var out = [];
      raw.forEach(function (it) {
        var id = parseInt(it.id, 10);
        var p = catalogProduct(id);
        if (window.PRODUCTS && !p) return;                // товара больше нет в каталоге
        var mode = modeOf(p), q = roundQ(mode, parseFloat(it.quantity));
        if (!id || !(q > 0)) return;
        q = Math.min(q, maxFor(mode));
        var size = null;
        if (mode === 'cm') {
          size = parseInt(it.size, 10);
          if (!p.sizes || p.sizes.indexOf(size) === -1) size = p.baseSize || 30;
        }
        out.push({
          id: id, mode: mode, size: size, key: id + '|' + (size || ''),
          quantity: q,
          name: p ? p.name : it.name,
          category: p ? p.category : it.category,
          price: p ? (mode === 'cm' ? sizePrice(p, size) : p.price) : Number(it.price) || 0,   // цена за 1 кг / за размер / за шт — из каталога
          unit: mode === 'kg' ? 'кг' : (mode === 'cm' ? size + ' см' : (p ? p.unit : (it.unit || 'шт'))),
          img: p ? window.productImage(p) : (it.img || 'img/categories/grocery.png')
        });
      });
      return out;
    },
    saveItems: function (items) {
      write(KEY, items.map(function (i) { return { id: i.id, quantity: i.quantity, size: i.size }; }));
      this.afterChange();
    },
    afterChange: function () {
      this.updateBadges();
      this.refreshControls();
      this.renderCartPage();
      try { document.dispatchEvent(new CustomEvent('ecocart:change')); } catch (e) {}
    },
    // сколько единиц товара в корзине (по всем размерам)
    getQty: function (id) {
      return roundQ(modeOf(catalogProduct(id)), this.getItems().reduce(function (s, i) { return i.id === id ? s + i.quantity : s; }, 0));
    },
    // для бейджа: товар на вес считается за одну позицию
    count: function () {
      return this.getItems().reduce(function (s, i) { return s + (i.mode === 'kg' ? 1 : i.quantity); }, 0);
    },
    subtotal: function () {
      return this.getItems().reduce(function (s, i) { return s + lineSum(i); }, 0);
    },

    // qty: кг / штуки; size: см (только пицца)
    addItem: function (product, qty, size) {
      if (!product) return;
      var mode = modeOf(product);
      qty = roundQ(mode, qty || (mode === 'kg' ? 1 : 1));
      if (!(qty > 0)) return;
      if (mode === 'cm') size = size || product.baseSize || 30;
      else size = null;
      var items = this.getItems(), ex = null;
      items.forEach(function (i) { if (i.id === product.id && i.size === size) ex = i; });
      if (ex) ex.quantity = Math.min(maxFor(mode), roundQ(mode, ex.quantity + qty));
      else items.push({ id: product.id, size: size, quantity: Math.min(maxFor(mode), qty) });
      this.saveItems(items);
      if (!ex) this.showToast('✓ «' + product.name + '» добавлен в корзину');
    },
    setLine: function (key, q) {
      var items = this.getItems();
      items = items.filter(function (i) { return i.key !== key || q > 0; });
      items.forEach(function (i) { if (i.key === key) i.quantity = Math.min(maxFor(i.mode), roundQ(i.mode, q)); });
      this.saveItems(items);
    },
    changeLine: function (key, delta) {
      var cur = null;
      this.getItems().forEach(function (i) { if (i.key === key) cur = i; });
      if (!cur) return;
      var step = cur.mode === 'kg' ? 0.5 : 1;
      this.setLine(key, cur.quantity + delta * step);
    },
    removeLine: function (key) { this.setLine(key, 0); },
    // для карточек (без размеров): работаем по id товара
    setQty: function (id, q) {
      var items = this.getItems().filter(function (i) { return i.id !== id || i.mode === 'cm'; });
      var p = catalogProduct(id), mode = modeOf(p);
      if (q > 0 && mode !== 'cm') items.push({ id: id, size: null, quantity: Math.min(maxFor(mode), roundQ(mode, q)) });
      this.saveItems(items);
    },
    changeQty: function (id, delta) {
      var step = modeOf(catalogProduct(id)) === 'kg' ? 0.5 : 1;
      this.setQty(id, this.getQty(id) + delta * step);
    },
    removeItem: function (id) { this.setQty(id, 0); },
    clear: function () { write(KEY, []); write(PROMO_KEY, null); this.afterChange(); },

    // ---------- бейджи ----------
    updateBadges: function () {
      var n = this.count();
      var nodes = document.querySelectorAll('.header-actions .badge, a[href="cart.html"] .badge, .mobile-nav-badge');
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].textContent = n > 99 ? '99+' : n;
        nodes[i].style.display = n > 0 ? 'inline-block' : 'none';
      }
    },

    // ---------- кнопки на карточках ----------
    // <div class="cart-ctl" data-id="7"></div> → «+ В корзину» либо степпер «− n +»
    controlHTML: function (id, size) {
      return '<div class="cart-ctl' + (size === 'lg' ? ' cart-ctl--lg' : '') + '" data-id="' + id + '"></div>';
    },
    refreshControls: function () {
      var self = this;
      var nodes = document.querySelectorAll('.cart-ctl[data-id]');
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i], id = parseInt(el.getAttribute('data-id'), 10), q = self.getQty(id);
        var p = catalogProduct(id), mode = modeOf(p);
        var lg = el.className.indexOf('cart-ctl--lg') !== -1;
        var html;
        if (mode === 'cm') {
          html = '<a href="product.html?id=' + id + '" class="btn cart-ctl__add">' + (q ? 'В корзине: ' + q + ' · изменить' : 'Выбрать размер') + '</a>';
        } else if (q === 0) {
          html = '<button type="button" class="btn ' + (lg ? 'btn-primary cart-ctl__add-lg' : 'btn-outline cart-ctl__add') +
                 '" data-cart-act="add">' + (lg ? 'Добавить в корзину' : 'В корзину') + '</button>';
        } else {
          html = '<div class="cart-stepper">' +
                 '<button type="button" data-cart-act="dec" aria-label="Убавить">−</button>' +
                 '<span class="cart-stepper__qty">' + (mode === 'kg' ? fmtKg(q) : q) + '</span>' +
                 '<button type="button" data-cart-act="inc" aria-label="Добавить"' + (q >= maxFor(mode) ? ' disabled' : '') + '>+</button>' +
                 '</div>' +
                 (lg ? '<a href="cart.html" class="cart-ctl__goto">Перейти в корзину →</a>' : '');
        }
        var sig = q + '|' + mode;
        if (el.getAttribute('data-q') !== sig || !el.innerHTML) {
          el.innerHTML = html;
          el.setAttribute('data-q', sig);
        }
      }
    },

    // ---------- промокоды ----------
    getPromoCode: function () { return read(PROMO_KEY); },
    findPromo: function (code) {
      code = (code || '').trim().toUpperCase();
      var list = this.promocodes;
      for (var i = 0; i < list.length; i++) if (list[i].code === code) return list[i];
      return null;
    },
    // Единые правила: возвращает { ok, promo, discount, error }
    evaluatePromo: function (code, items, isNewCustomer) {
      var promo = this.findPromo(code);
      if (!promo) return { ok: false, error: 'Промокод не найден' };
      if (promo.newCustomerOnly && isNewCustomer === false) {
        return { ok: false, promo: promo, error: 'Промокод доступен только новым покупателям' };
      }
      var subtotal = items.reduce(function (s, i) { return s + lineSum(i); }, 0);
      if (subtotal < promo.minAmount) {
        return { ok: false, promo: promo, error: 'Минимальная сумма заказа для этого промокода: ' + money(promo.minAmount) + ' ₽' };
      }
      var base = subtotal;
      if (promo.type === 'category') {
        base = items.filter(function (i) { return i.category === promo.category; })
                    .reduce(function (s, i) { return s + lineSum(i); }, 0);
        if (base === 0) return { ok: false, promo: promo, error: 'В корзине нет товаров из нужной категории' };
      }
      return { ok: true, promo: promo, discount: Math.round(base * promo.discount / 100) };
    },
    isNewCustomer: function () {
      var u = window._currentUser;
      return u && typeof u.orders_count === 'number' ? u.orders_count === 0 : true;
    },
    // Полный расчёт корзины для корзины и оформления
    totals: function (deliveryType) {
      var items = this.getItems();
      var subtotal = items.reduce(function (s, i) { return s + lineSum(i); }, 0);
      var code = this.getPromoCode();
      var res = code ? this.evaluatePromo(code, items, this.isNewCustomer()) : null;
      var discount = res && res.ok ? res.discount : 0;
      var afterDiscount = Math.max(0, subtotal - discount);
      var pickup = deliveryType === 'pickup';
      var delivery = (pickup || afterDiscount === 0 || afterDiscount >= FREE_DELIVERY_FROM) ? 0 : DELIVERY_FEE;
      return {
        items: items, subtotal: subtotal, discount: discount, delivery: delivery,
        total: afterDiscount + delivery, promoCode: res && res.ok ? res.promo.code : null,
        promoError: res && !res.ok ? res.error : null, promoLabel: res && res.ok ? res.promo.label : null
      };
    },
    applyPromo: function (codeStr) {
      var code = (codeStr || '').trim().toUpperCase();
      var msgEl = document.getElementById('promo-message');
      if (!code) { write(PROMO_KEY, null); this.renderCartPage(); return; }
      var res = this.evaluatePromo(code, this.getItems(), this.isNewCustomer());
      if (!res.ok) {
        write(PROMO_KEY, null);
        this.renderCartPage();
        if (msgEl) { msgEl.textContent = res.error; msgEl.style.color = '#ef4444'; }
        return;
      }
      write(PROMO_KEY, res.promo.code);
      this.renderCartPage();
      if (msgEl) { msgEl.textContent = '✓ ' + res.promo.label + ' — применено'; msgEl.style.color = 'var(--primary)'; }
    },
    removePromo: function () { write(PROMO_KEY, null); this.renderCartPage(); },

    // ---------- страница корзины ----------
    renderCartPage: function () {
      var container = document.getElementById('cart-items-container');
      if (!container) return;
      var t = this.totals('courier');
      var items = t.items;
      var q = this.count();

      var title = document.getElementById('cart-count-title');
      if (title) title.textContent = q ? 'Корзина покупок (' + q + ' ' + plural(q, 'товар', 'товара', 'товаров') + ')' : 'Корзина покупок';

      var msgEl = document.getElementById('promo-message');
      var input = document.getElementById('promo-input');
      var checkoutBtn = document.getElementById('cart-checkout-btn');

      if (!items.length) {
        container.innerHTML =
          '<div class="cart-empty"><div style="font-size:48px;margin-bottom:12px;">🛒</div>' +
          '<h2 style="font-size:20px;margin-bottom:8px;">Ваша корзина пуста</h2>' +
          '<p style="margin-bottom:16px;">Перейдите в каталог, чтобы выбрать свежие продукты</p>' +
          '<a href="catalog.html" class="btn btn-primary btn-pill">Перейти в каталог →</a></div>';
      } else {
        container.innerHTML = items.map(function (it) {
          var k = esc(it.key), kg = it.mode === 'kg';
          var sub = kg ? money(it.price) + ' ₽ за 1 кг' : (it.mode === 'cm' ? 'Размер ' + it.size + ' см · ' + money(it.price) + ' ₽' : money(it.price) + ' ₽ / ' + esc(it.unit));
          var mid = kg
            ? '<span class="cart-weight"><input type="text" inputmode="decimal" value="' + String(it.quantity).replace('.', ',') + '" aria-label="Вес, кг" onchange="EcoCart.setLine(\'' + k + '\', parseFloat(this.value.replace(\',\', \'.\')) || 0)"><i>кг</i></span>'
            : '<span class="cart-stepper__qty">' + it.quantity + '</span>';
          return '<div class="cart-row">' +
            '<a href="product.html?id=' + it.id + '" class="cart-row__img" style="background-image:url(\'' + esc(it.img) + '\')"></a>' +
            '<div class="cart-row__info"><a href="product.html?id=' + it.id + '" class="cart-row__name">' + esc(it.name) + '</a>' +
            '<div class="cart-row__price">' + sub + '</div></div>' +
            '<div class="cart-stepper"><button type="button" onclick="EcoCart.changeLine(\'' + k + '\', -1)" aria-label="Убавить">−</button>' + mid +
            '<button type="button" onclick="EcoCart.changeLine(\'' + k + '\', 1)" aria-label="Добавить"' + (it.quantity >= maxFor(it.mode) ? ' disabled' : '') + '>+</button></div>' +
            '<div class="cart-row__sum">' + money(lineSum(it)) + ' ₽</div>' +
            '<button type="button" class="cart-row__del" title="Удалить" onclick="EcoCart.removeLine(\'' + k + '\')">🗑</button></div>';
        }).join('');
      }

      var set = function (id, text) { var e = document.getElementById(id); if (e) e.textContent = text; };
      set('cart-subtotal', money(t.subtotal) + ' ₽');
      set('cart-discount', t.discount > 0 ? '−' + money(t.discount) + ' ₽' : '0 ₽');
      set('cart-delivery', !items.length ? '—' : (t.delivery === 0 ? 'Бесплатно' : money(t.delivery) + ' ₽'));
      set('cart-total', money(t.total) + ' ₽');
      var hint = document.getElementById('cart-delivery-hint');
      if (hint) {
        var left = FREE_DELIVERY_FROM - (t.subtotal - t.discount);
        hint.textContent = items.length && left > 0 ? 'Добавьте товаров ещё на ' + money(left) + ' ₽ — доставка будет бесплатной' : '';
      }
      if (input && t.promoCode && !input.value) input.value = t.promoCode;
      if (msgEl && !msgEl.getAttribute('data-keep')) {
        if (t.promoCode) { msgEl.textContent = '✓ ' + t.promoLabel + ' — применено'; msgEl.style.color = 'var(--primary)'; }
        else if (t.promoError) { msgEl.textContent = 'Промокод отключён: ' + t.promoError.charAt(0).toLowerCase() + t.promoError.slice(1); msgEl.style.color = '#ef4444'; }
      }
      if (checkoutBtn) {
        checkoutBtn.style.opacity = items.length ? '' : '.5';
        checkoutBtn.style.pointerEvents = items.length ? '' : 'none';
      }
    },

    showToast: function (text) {
      var t = document.getElementById('eco-toast');
      if (!t) {
        t = document.createElement('div');
        t.id = 'eco-toast';
        t.className = 'eco-toast';
        document.body.appendChild(t);
      }
      t.textContent = text;
      t.classList.add('eco-toast--show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.classList.remove('eco-toast--show'); }, 2000);
    }
  };

  window.EcoCart = EcoCart;

  // Клики по кнопкам на карточках (делегирование — работает и для динамически созданных карточек)
  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-cart-act]') : null;
    if (!btn) return;
    var ctl = btn.closest('.cart-ctl');
    if (!ctl) return;
    e.preventDefault();
    var id = parseInt(ctl.getAttribute('data-id'), 10);
    var act = btn.getAttribute('data-cart-act');
    if (act === 'add') EcoCart.addItem(catalogProduct(id), modeOf(catalogProduct(id)) === 'kg' ? 1 : 1);
    else if (act === 'inc') EcoCart.changeQty(id, 1);
    else if (act === 'dec') EcoCart.changeQty(id, -1);
  });

  // Синхронизация между вкладками
  window.addEventListener('storage', function (e) {
    if (e.key === KEY || e.key === PROMO_KEY) EcoCart.afterChange();
  });

  document.addEventListener('DOMContentLoaded', function () {
    EcoCart.afterChange();
    var applyBtn = document.getElementById('apply-promo-btn');
    var promoInput = document.getElementById('promo-input');
    if (applyBtn && promoInput) {
      applyBtn.addEventListener('click', function () { EcoCart.applyPromo(promoInput.value); });
      promoInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); EcoCart.applyPromo(promoInput.value); } });
    }
  });
  // После загрузки пользователя (нужно для «только новым покупателям») пересчитываем
  document.addEventListener('ecoauth:ready', function () { EcoCart.renderCartPage(); });
})();
