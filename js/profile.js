// ЭкоМаркет — личный кабинет покупателя (ТЗ п.3.8, 5.2): профиль, история заказов, редактирование.
(function () {
  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function formatPhone(p) {
    var d = String(p || '').replace(/\D/g, '');
    if (d.length === 11 && (d[0] === '7' || d[0] === '8')) {
      return '+7 (' + d.slice(1, 4) + ') ' + d.slice(4, 7) + '-' + d.slice(7, 9) + '-' + d.slice(9, 11);
    }
    return p || '';
  }

  function money(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  var STATUS = {
    paid:       { text: 'Оплачен',                cls: 'badge-success' },
    packing:    { text: '📦 Собирается на складе', cls: 'badge-warning' },
    delivering: { text: '🚚 В пути (Курьер)',      cls: 'badge-warning' },
    delivered:  { text: '✓ Доставлен',            cls: 'badge-success' },
    cancelled:  { text: '✕ Отменён',              cls: 'badge-danger' }
  };

  function showState(kind) {
    $('profile-content').style.display = kind === 'ok' ? 'grid' : 'none';
    $('profile-guest').style.display = kind === 'guest' ? 'block' : 'none';
    $('profile-offline').style.display = kind === 'offline' ? 'block' : 'none';
  }

  function renderOrders(orders) {
    var box = $('profile-orders-list');
    if (!orders.length) {
      box.innerHTML =
        '<div style="text-align:center; padding:32px; color:var(--text-muted);">' +
        '<div style="font-size:40px; margin-bottom:8px;">🛒</div>' +
        '<p>У вас пока нет оформленных заказов.</p>' +
        '<a href="catalog.html" class="btn btn-primary btn-pill" style="margin-top:12px;">Перейти в каталог</a></div>';
      return;
    }
    box.innerHTML = orders.map(function (o) {
      var st = STATUS[o.status] || { text: o.status, cls: 'badge-blue' };
      return '' +
        '<div class="order-card">' +
        '  <div class="order-card__head">' +
        '    <div><strong>Заказ № ' + esc(o.order_number) + '</strong>' +
        '    <span class="order-card__date">от ' + esc(o.created_date) + '</span></div>' +
        '    <span class="badge ' + st.cls + '">' + esc(st.text) + '</span>' +
        '  </div>' +
        (o.items && o.items.length
          ? '  <div class="order-card__addr"><strong>Состав:</strong> ' + o.items.map(function (i) { return esc(i.name) + (i.quantity > 1 ? ' × ' + i.quantity : ''); }).join(', ') + '</div>'
          : '') +
        '  <div class="order-card__addr"><strong>Адрес:</strong> ' + esc(o.delivery_address) +
        '  (' + (o.delivery_type === 'courier' ? 'курьер' : 'самовывоз') + ')</div>' +
        '  <div class="order-card__foot">' +
        '    <span>Сумма: <strong>' + money(o.total_amount) + ' ₽</strong> (' +
        (o.payment_method === 'card_online' ? 'картой онлайн' : 'при получении') + ')</span>' +
        '    <span class="order-card__hint">' + esc(st.text) + '</span>' +
        '  </div>' +
        '</div>';
    }).join('');
  }

  function fill(user, orders) {
    var name = user.full_name || 'Покупатель';
    $('user-full-name').textContent = name;
    $('user-email').textContent = /@market\.local$/.test(user.email || '') ? 'Не указан' : (user.email || 'Не указан');
    $('user-phone').textContent = formatPhone(user.phone) || 'Не указан';
    $('user-address').textContent = user.address || 'Адрес ещё не добавлен';
    $('user-role-label').textContent = user.role === 'admin' ? 'Администратор' : 'Постоянный клиент';

    var parts = name.trim().split(/\s+/);
    $('user-avatar-initials').textContent =
      (parts.length >= 2 ? parts[0].charAt(0) + parts[1].charAt(0) : parts[0].charAt(0)).toUpperCase();

    $('edit-name').value = user.full_name || '';
    $('edit-phone').value = formatPhone(user.phone);
    $('edit-address').value = user.address || '';

    var mail = $('notify-email-label');
    if (mail) mail.textContent = 'Отправлять электронные чеки на почту' +
      (user.email && !/@market\.local$/.test(user.email) ? ' ' + user.email : '');

    if (user.role === 'admin') $('admin-link').style.display = 'block';
    renderOrders(orders);
    initNotifications(user.id);
  }

  // Настройки уведомлений хранятся в браузере (localStorage) отдельно для каждого пользователя.
  function initNotifications(userId) {
    var key = 'eco_notify_' + userId;
    var boxes = [$('notify-sms'), $('notify-email')];
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    if (saved) { boxes[0].checked = !!saved.sms; boxes[1].checked = !!saved.email; }
    boxes.forEach(function (b) {
      b.onchange = function () {
        try { localStorage.setItem(key, JSON.stringify({ sms: boxes[0].checked, email: boxes[1].checked })); } catch (e) {}
      };
    });
  }

  function load() {
    fetch('/api/user/profile', { credentials: 'same-origin' }).then(function (res) {
      if (res.status === 401) { showState('guest'); return null; }
      return res.json();
    }).then(function (data) {
      if (!data) return;
      if (!data.success || !data.user) { showState('offline'); return; }
      showState('ok');
      fill(data.user, data.orders || []);
    }).catch(function () { showState('offline'); });
  }

  function openEdit() { $('edit-error').style.display = 'none'; $('edit-profile-modal').style.display = 'flex'; }
  function closeEdit() { $('edit-profile-modal').style.display = 'none'; }

  function save(e) {
    e.preventDefault();
    var err = $('edit-error');
    err.style.display = 'none';
    fetch('/api/user/profile/update', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: $('edit-name').value.trim(),
        phone: $('edit-phone').value.trim(),
        address: $('edit-address').value.trim()
      })
    }).then(function (r) { return r.json(); }).then(function (result) {
      if (result.success) { location.reload(); }
      else { err.textContent = result.message || 'Ошибка при сохранении'; err.style.display = 'block'; }
    }).catch(function () {
      err.textContent = 'Ошибка соединения с сервером'; err.style.display = 'block';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('btn-edit-profile').addEventListener('click', openEdit);
    $('edit-close').addEventListener('click', closeEdit);
    $('edit-profile-modal').addEventListener('click', function (e) { if (e.target === this) closeEdit(); });
    $('edit-form').addEventListener('submit', save);
    $('btn-logout').addEventListener('click', function () { EcoAuth.logout(); });
    $('btn-guest-login').addEventListener('click', function () { EcoAuth.open('login'); });
    $('btn-guest-register').addEventListener('click', function () { EcoAuth.open('register'); });
    load();
  });
})();