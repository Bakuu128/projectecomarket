// js/support.js — страница техподдержки: создать обращение, переписка с администратором.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var LABELS = { open: 'Ждёт ответа', answered: 'Есть ответ', closed: 'Закрыто' };
  var BADGES = { open: 'badge-warning', answered: 'badge-success', closed: '' };
  var currentId = null, timer = null;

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
  function show(id, text) {
    var el = $(id);
    el.textContent = text || '';
    el.style.display = text ? 'block' : 'none';
  }

  function renderList(tickets) {
    if (!tickets.length) {
      $('sp-list').innerHTML = '<p style="color:var(--text-muted);">Обращений пока нет.</p>';
      return;
    }
    $('sp-list').innerHTML = tickets.map(function (t) {
      return '<div class="sp-ticket' + (t.id === currentId ? ' sp-ticket--on' : '') + '" data-id="' + t.id + '">' +
        '<div><strong>' + esc(t.subject) + '</strong>' + (t.order_number ? ' <small>· заказ ' + esc(t.order_number) + '</small>' : '') +
        '<br><small style="color:var(--text-muted)">' + esc(t.updated_date) + ' · сообщений: ' + t.messages_count + '</small></div>' +
        '<span class="badge ' + (BADGES[t.status] || '') + '">' + esc(LABELS[t.status] || t.status) + '</span></div>';
    }).join('');
  }

  function loadList() {
    return api('/api/support/tickets').then(function (d) {
      if (!d.success) { show('sp-error', d.message || 'Не удалось загрузить обращения'); return; }
      renderList(d.tickets);
    }).catch(function () { show('sp-error', 'Нет связи с сервером. Запустите python app.py.'); });
  }

  function renderThread(d) {
    var t = d.ticket;
    $('sp-thread-title').textContent = t.subject + (t.order_number ? ' (заказ ' + t.order_number + ')' : '');
    $('sp-thread-status').textContent = LABELS[t.status] || t.status;
    $('sp-messages').innerHTML = d.messages.map(function (m) {
      var mine = m.author_role === 'customer';
      return '<div class="sp-msg ' + (mine ? 'sp-msg--me' : 'sp-msg--admin') + '"><div class="sp-msg__who">' +
        (mine ? 'Вы' : 'Поддержка ЭкоМаркет') + ' · ' + esc(m.created_date) + '</div>' + esc(m.body) + '</div>';
    }).join('');
    $('sp-reply-box').style.display = t.status === 'closed' ? 'none' : 'block';
    $('sp-closed-note').style.display = t.status === 'closed' ? 'block' : 'none';
    var box = $('sp-messages'); box.scrollTop = box.scrollHeight;
  }

  function openTicket(id) {
    currentId = id;
    show('sp-error', '');
    return api('/api/support/tickets/' + id).then(function (d) {
      if (!d.success) { show('sp-error', d.message || 'Не удалось открыть обращение'); return; }
      $('sp-thread').style.display = 'block';
      renderThread(d);
      loadList();
    }).catch(function () { show('sp-error', 'Нет связи с сервером'); });
  }

  function start() {
    $('sp-guest').style.display = 'none';
    $('sp-content').style.display = 'block';
    loadList();
    timer = setInterval(function () {
      if (document.hidden) return;
      loadList();
      if (currentId) openTicket(currentId);
    }, 20000);
  }

  document.addEventListener('DOMContentLoaded', function () {
    fetch('/api/current_user', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (u) {
      if (u && u.authenticated) { start(); } else { $('sp-guest').style.display = 'block'; }
    }).catch(function () { show('sp-error', 'Нет связи с сервером. Запустите python app.py.'); });

    $('sp-login').addEventListener('click', function () { if (window.EcoAuth) window.EcoAuth.open('login'); });

    $('sp-list').addEventListener('click', function (e) {
      var row = e.target.closest('[data-id]');
      if (row) openTicket(parseInt(row.getAttribute('data-id'), 10));
    });

    $('sp-form').addEventListener('submit', function (e) {
      e.preventDefault();
      show('sp-error', ''); show('sp-ok', '');
      var btn = $('sp-submit'); btn.disabled = true;
      api('/api/support/tickets', {
        subject: $('sp-subject').value, order_number: $('sp-order').value, message: $('sp-message').value
      }).then(function (d) {
        btn.disabled = false;
        if (!d.success) { show('sp-error', d.message || 'Не удалось отправить обращение'); return; }
        $('sp-form').reset();
        show('sp-ok', 'Обращение отправлено. Ответ появится здесь же.');
        openTicket(d.ticket_id);
      }).catch(function () { btn.disabled = false; show('sp-error', 'Нет связи с сервером'); });
    });

    $('sp-reply-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!currentId) return;
      show('sp-error', '');
      api('/api/support/tickets/' + currentId + '/messages', { body: $('sp-reply').value }).then(function (d) {
        if (!d.success) { show('sp-error', d.message || 'Не удалось отправить сообщение'); return; }
        $('sp-reply').value = '';
        openTicket(currentId);
      }).catch(function () { show('sp-error', 'Нет связи с сервером'); });
    });
  });
})();
