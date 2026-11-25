// js/checkout.js — оформление заказа: товары из корзины, данные из профиля, отправка на сервер.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var E = function () { return window.EcoCart; };
  var user = null;

  function val(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : '';
  }
  function formatPhone(p) {
    var d = String(p || '').replace(/\D/g, '');
    if (d.length === 11 && (d[0] === '7' || d[0] === '8')) {
      return '+7 (' + d.slice(1, 4) + ') ' + d.slice(4, 7) + '-' + d.slice(7, 9) + '-' + d.slice(9, 11);
    }
    return p || '';
  }
  function showError(t) { var e = $('co-error'); e.textContent = t; e.style.display = t ? 'block' : 'none'; }

  function highlightOptions() {
    ['co-opt-courier', 'co-opt-pickup', 'co-pay-card', 'co-pay-cash'].forEach(function (id) {
      var el = $(id); if (!el) return;
      el.className = 'co-option' + (el.querySelector('input').checked ? ' co-option--on' : '');
    });
  }

  function render() {
    var c = E();
    var t = c.totals(val('delivery_type'));
    var empty = t.items.length === 0;
    if ($('co-done').style.display === 'block') return;
    $('co-empty').style.display = empty ? 'block' : 'none';
    $('co-main').style.display = empty ? 'none' : 'grid';
    if (empty) return;

    $('co-items').innerHTML = t.items.map(function (i) {
      return '<div class="co-item"><span>' + c.esc(i.name) + (i.mode === 'kg' ? ' — ' + c.fmtKg(i.quantity) : (i.mode === 'cm' ? ', ' + i.size + ' см × ' + i.quantity : ' × ' + i.quantity)) + '</span><span>' + c.money(c.lineSum(i)) + ' ₽</span></div>';
    }).join('');

    $('co-promo-line').style.display = t.promoCode ? 'flex' : 'none';
    if (t.promoCode) {
      $('co-promo-name').textContent = 'Промокод: ' + t.promoCode;
      $('co-discount').textContent = '−' + c.money(t.discount) + ' ₽';
    }
    $('co-delivery').textContent = t.delivery === 0 ? 'Бесплатно' : c.money(t.delivery) + ' ₽';
    $('co-total').textContent = c.money(t.total) + ' ₽';

    var pickup = val('delivery_type') === 'pickup';
    $('co-address-box').style.display = pickup ? 'none' : 'block';
    var note = $('co-delivery-note');
    if (t.delivery === 0) {
      note.className = 'co-note';
      note.innerHTML = '✓ Доставка бесплатно (заказ от ' + c.money(c.FREE_DELIVERY_FROM) + ' ₽)';
    } else {
      var left = c.FREE_DELIVERY_FROM - (t.subtotal - t.discount);
      note.className = 'co-note co-note--warn';
      note.textContent = 'Доставка ' + c.money(t.delivery) + ' ₽. Добавьте товаров ещё на ' + c.money(left) + ' ₽ — и доставка будет бесплатной.';
    }
    highlightOptions();
  }

  function fillFromUser() {
    $('co-guest').style.display = user ? 'none' : 'block';
    if (!user) return;
    if (!$('co-name').value) $('co-name').value = user.full_name || '';
    if (!$('co-phone').value) $('co-phone').value = formatPhone(user.phone);
    var mail = /@market\.local$/.test(user.email || '') ? '' : (user.email || '');
    if (!$('co-email').value) $('co-email').value = mail;
    var saved = '';
    try { saved = localStorage.getItem('eco_address') || ''; } catch (e) {}
    if (!$('co-address').value) $('co-address').value = user.address || saved;
  }

  function submit() {
    showError('');
    if (!user) { window.EcoAuth.open('login'); return; }
    var c = E(), t = c.totals(val('delivery_type'));
    if (!t.items.length) return;
    var pickup = val('delivery_type') === 'pickup';
    var address = pickup ? 'Самовывоз: ул. Студенческая, 10' : $('co-address').value.trim();
    if (!$('co-name').value.trim()) return showError('Укажите имя и фамилию');
    if (String($('co-phone').value).replace(/\D/g, '').length < 10) return showError('Укажите корректный номер телефона');
    if (!pickup && address.length < 6) return showError('Укажите адрес доставки');

    var D = window.EcoDelivery || { lat: null, lng: null, inZone: false };
    if (!pickup) {
      if (D.lat === null) return showError('Найдите адрес на карте или кликните по нужной точке');
      if (!D.inZone) return showError('Адрес вне зоны доставки. Выберите другой адрес или самовывоз');
    }

    var btn = $('co-submit');
    btn.disabled = true; btn.textContent = 'Оформляем…';
    fetch('/api/orders', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: t.items.map(function (i) { return { id: i.id, quantity: i.quantity, size: i.size }; }),
        promo: t.promoCode || c.getPromoCode() || '',
        delivery_type: val('delivery_type'),
        payment_method: val('payment_method'),
        address: address,
        lat: pickup ? null : D.lat,
        lng: pickup ? null : D.lng,
        name: $('co-name').value.trim(),
        phone: $('co-phone').value.trim()
      })
    }).then(function (r) { return r.json().then(function (d) { return { status: r.status, d: d }; }); })
      .then(function (r) {
        btn.disabled = false; btn.textContent = 'Подтвердить заказ';
        if (r.d.success) {
          try { if (!pickup) localStorage.setItem('eco_address', address); } catch (e) {}
          $('co-done-number').textContent = r.d.order_number;
          var etaText = (!pickup && D.minutes) ? ' Ожидаемое время доставки: ' + D.minutes + '–' + (D.minutes + 10) + ' минут.' : '';
          $('co-done-text').textContent = 'Сумма заказа: ' + c.money(r.d.total_amount) + ' ₽.' + etaText + ' Статус заказа можно отслеживать в личном кабинете.';
          $('co-done').style.display = 'block'; $('co-main').style.display = 'none'; $('co-empty').style.display = 'none';
          c.clear();
        } else if (r.status === 401) {
          showError('Войдите в аккаунт, чтобы оформить заказ'); window.EcoAuth.open('login');
        } else {
          showError(r.d.message || 'Не удалось оформить заказ');
        }
      }).catch(function () {
        btn.disabled = false; btn.textContent = 'Подтвердить заказ';
        showError('Нет связи с сервером. Запустите python app.py и повторите попытку.');
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var radios = document.querySelectorAll('input[type="radio"]');
    for (var i = 0; i < radios.length; i++) radios[i].addEventListener('change', render);
    $('co-submit').addEventListener('click', submit);
    $('co-login').addEventListener('click', function () { window.EcoAuth.open('login'); });
    render();
  });
  document.addEventListener('ecoauth:ready', function (e) {
    user = e.detail.user; fillFromUser(); render();
  });
  document.addEventListener('ecocart:change', render);
})();
