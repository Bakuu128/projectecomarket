// js/admin_support.js — админ-панель: обращения в техподдержку и ответы покупателям.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var LABELS = { open: 'Ждёт ответа', answered: 'Отвечено', closed: 'Закрыто' };
  var BADGES = { open: 'badge-warning', answered: 'badge-success', closed: '' };
  var tickets = [], currentId = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function api(url, body) {
    var opts = { credentials: 'same-origin' };
    if (body !== undefined) {
      opts.method = 'POST';
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(body);
    }
    return fetch(url, opts).then(function (r) { return r.json(); });
  }
  function showError(t) { var e = $('sp-error'); e.textContent = t || ''; e.style.display = t ? 'block' : 'none'; }

  function renderList() {
    var f = $('sp-filter').value;
    var list = tickets.filter(function (t) { return f === 'all' || t.status === f; });
    if (!list.length) {
      $('sp-rows').innerHTML = '<tr><td colspan="6" style="text-align:center; color: var(--text-muted);">Обращений нет</td></tr>';
      return;
    }
    $('sp-rows').innerHTML = list.map(function (t) {
      return '<tr><td>#' + t.id + '</td>' +
        '<td>' + esc(t.full_name) + '<br><small style="color:var(--text-muted)">' + esc(t.email) + '</small></td>' +
        '<td><strong>' + esc(t.subject) + '</strong>' + (t.order_number ? '<br><small>заказ ' + esc(t.order_number) + '</small>' : '') + '</td>' +
        '<td><span class="badge ' + (BADGES[t.status] || '') + '">' + esc(LABELS[t.status] || t.status) + '</span></td>' +
        '<td>' + esc(t.updated_date) + '</td>' +
        '<td><button type="button" class="btn btn-outline" style="padding:4px 10px; font-size:12px;" data-open="' + t.id + '">Открыть</button></td></tr>';
    }).join('');
  }

  function loadList() {
    return api('/api/admin/support/tickets').then(function (d) {
      if (!d.success) { showError(d.message || 'Не удалось загрузить обращения'); return; }
      tickets = d.tickets;
      $('st-tickets').textContent = d.open_count;
      renderList();
    }).catch(function () { showError('Нет связи с сервером'); });
  }

  function renderThread(d) {
    var t = d.ticket;
    $('sp-thread-title').textContent = '#' + t.id + ' — ' + t.subject;
    $('sp-thread-meta').textContent = t.full_name + ' · ' + (t.email || '') + (t.order_number ? ' · заказ ' + t.order_number : '') + ' · ' + (LABELS[t.status] || t.status);
    $('sp-messages').innerHTML = d.messages.map(function (m) {
      var admin = m.author_role === 'admin';
      return '<div class="sp-msg ' + (admin ? 'sp-msg--admin' : 'sp-msg--cust') + '"><div class="sp-msg__who">' +
        (admin ? 'Поддержка' : esc(t.full_name)) + ' · ' + esc(m.created_date) + '</div>' + esc(m.body) + '</div>';
    }).join('');
    var closed = t.status === 'closed';
    $('sp-reply-form').style.display = closed ? 'none' : 'block';
    $('sp-toggle').textContent = closed ? 'Открыть заново' : 'Закрыть обращение';
    $('sp-toggle').setAttribute('data-status', closed ? 'open' : 'closed');
    var box = $('sp-messages'); box.scrollTop = box.scrollHeight;
  }

  function openTicket(id) {
    currentId = id;
    showError('');
    return api('/api/support/tickets/' + id).then(function (d) {
      if (!d.success) { showError(d.message || 'Не удалось открыть обращение'); return; }
      $('sp-thread').style.display = 'block';
      renderThread(d);
    }).catch(function () { showError('Нет связи с сервером'); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    loadList();
    setInterval(function () { if (!document.hidden) loadList(); }, 30000);
    $('sp-filter').addEventListener('change', renderList);
    $('sp-rows').addEventListener('click', function (e) {
      var b = e.target.closest('[data-open]');
      if (b) openTicket(parseInt(b.getAttribute('data-open'), 10));
    });
    $('sp-reply-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!currentId) return;
      api('/api/support/tickets/' + currentId + '/messages', { body: $('sp-reply').value }).then(function (d) {
        if (!d.success) { showError(d.message || 'Не удалось отправить ответ'); return; }
        $('sp-reply').value = '';
        openTicket(currentId); loadList();
      }).catch(function () { showError('Нет связи с сервером'); });
    });
    $('sp-toggle').addEventListener('click', function () {
      if (!currentId) return;
      api('/api/admin/support/tickets/' + currentId + '/status', { status: $('sp-toggle').getAttribute('data-status') }).then(function (d) {
        if (!d.success) { showError(d.message || 'Не удалось изменить статус'); return; }
        openTicket(currentId); loadList();
      }).catch(function () { showError('Нет связи с сервером'); });
    });
  });
})();
