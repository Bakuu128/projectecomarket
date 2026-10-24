// js/admin.js — админ-панель: сводка и заказы из базы, каталог из data/products.js.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function phone(p) {
    var d = String(p || '').replace(/\D/g, '');
    return d.length === 11 ? '+7 (' + d.slice(1, 4) + ') ' + d.slice(4, 7) + '-' + d.slice(7, 9) + '-' + d.slice(9) : (p || '');
  }
  var STATUSES = [['paid', 'Оплачен'], ['packing', 'Собирается на складе'], ['delivering', 'В пути (у курьера)'], ['delivered', 'Доставлен'], ['cancelled', 'Отменён']];

  function showError(t) { var e = $('admin-error'); e.textContent = t; e.style.display = t ? 'block' : 'none'; }

  function renderProducts() {
    var cats = {};
    (window.CATEGORIES || []).forEach(function (c) { cats[c.id] = c.name; });
    var list = window.PRODUCTS || [];
    $('st-products').textContent = list.length;
    $('admin-products').innerHTML = list.map(function (p) {
      return '<tr><td>#' + p.id + '</td><td><strong>' + esc(p.name) + '</strong></td><td>' + esc(cats[p.category] || p.category) +
             '</td><td>' + money(p.price) + ' ₽</td><td>' + esc(p.unit) + '</td><td>' + (p.discount ? p.discount + '%' : '—') + '</td></tr>';
    }).join('');
  }

  function renderOrders(orders) {
    if (!orders.length) {
      $('admin-orders').innerHTML = '<tr><td colspan="7" style="text-align:center; color: var(--text-muted);">Заказов пока нет</td></tr>';
      return;
    }
    $('admin-orders').innerHTML = orders.map(function (o) {
      var items = (o.items || []).map(function (i) { return esc(i.name) + (i.quantity > 1 ? ' × ' + i.quantity : ''); }).join(', ');
      var opts = STATUSES.map(function (s) {
        return '<option value="' + s[0] + '"' + (s[0] === o.status ? ' selected' : '') + '>' + s[1] + '</option>';
      }).join('');
      return '<tr>' +
        '<td><strong>#' + esc(o.order_number) + '</strong><br><small style="color:var(--text-muted)">' + esc(o.created_date) + '</small></td>' +
        '<td>' + esc(o.full_name) + '<br><small style="color:var(--text-muted)">' + esc(phone(o.phone)) + '</small></td>' +
        '<td>' + esc(o.delivery_address) + (items ? '<div class="admin-items">' + items + '</div>' : '') + '</td>' +
        '<td><strong>' + money(o.total_amount) + ' ₽</strong></td>' +
        '<td><span class="badge ' + (o.payment_method === 'card_online' ? 'badge-success' : 'badge-warning') + '">' + (o.payment_method === 'card_online' ? 'Картой онлайн' : 'При получении') + '</span></td>' +
        '<td><select class="admin-status" data-id="' + o.id + '">' + opts + '</select></td>' +
        '<td><button type="button" class="btn btn-outline" style="padding:4px 10px; font-size:12px;" data-save="' + o.id + '">Сохранить</button></td></tr>';
    }).join('');
  }

  function load() {
    fetch('/api/admin/overview', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.success) { showError(d.message || 'Не удалось загрузить данные'); return; }
      $('st-orders').textContent = d.orders_today;
      $('st-revenue').textContent = money(d.revenue_today) + ' ₽';
      $('st-reviews').textContent = d.reviews_total;
      renderOrders(d.orders);
    }).catch(function () { showError('Нет связи с сервером. Запустите python app.py.'); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderProducts();
    load();
    $('admin-orders').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-save]');
      if (!btn) return;
      var id = btn.getAttribute('data-save');
      var sel = document.querySelector('select[data-id="' + id + '"]');
      btn.disabled = true;
      fetch('/api/admin/orders/' + id + '/status', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: sel.value })
      }).then(function (r) { return r.json(); }).then(function (d) {
        btn.disabled = false;
        btn.textContent = d.success ? 'Сохранено ✓' : 'Ошибка';
        setTimeout(function () { btn.textContent = 'Сохранить'; }, 1500);
      }).catch(function () { btn.disabled = false; showError('Нет связи с сервером'); });
    });
  });
})();
