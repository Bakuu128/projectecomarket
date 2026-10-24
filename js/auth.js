// ЭкоМаркет — авторизация и регистрация (перенесено из старой версии, ТЗ п.3.1, 5.1).
// Подключается на каждой странице: сам создаёт окно входа, кнопку в шапке и следит за сессией.
(function () {
  var isRegister = false;
  var currentUser = null;
  var backendOk = true;

  var MODAL_HTML =
    '<div class="modal-box">' +
    '  <button type="button" class="modal-close" data-auth-close aria-label="Закрыть">✕</button>' +
    '  <h3 id="auth-modal-title" style="margin-bottom:16px;">Вход в личный кабинет</h3>' +
    '  <div id="auth-error-msg" class="auth-msg auth-msg--error" style="display:none;"></div>' +
    '  <div id="auth-success-msg" class="auth-msg auth-msg--ok" style="display:none;"></div>' +
    '  <form id="auth-form" novalidate>' +
    '    <div id="register-extra-fields" style="display:none;">' +
    '      <div class="form-group"><label for="auth-fullname">Имя и Фамилия</label>' +
    '      <input type="text" id="auth-fullname" placeholder="Например: Иван Иванов" autocomplete="name"></div>' +
    '    </div>' +
    '    <div class="form-group"><label for="auth-identifier">Email или Телефон</label>' +
    '    <input type="text" id="auth-identifier" placeholder="+7 (999) 000-00-00 или email@domain.ru" autocomplete="username"></div>' +
    '    <div class="form-group"><label for="auth-password">Пароль</label>' +
    '    <input type="password" id="auth-password" placeholder="••••••••" autocomplete="current-password"></div>' +
    '    <div id="register-consent-box" style="display:none; margin-bottom:14px; font-size:12px;">' +
    '      <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">' +
    '      <input type="checkbox" id="auth-consent" checked style="width:auto;">' +
    '      <span>Согласен на обработку персональных данных (152-ФЗ РФ)</span></label>' +
    '    </div>' +
    '    <button type="submit" id="auth-submit-btn" class="btn btn-primary" style="width:100%; margin-bottom:12px;">Войти</button>' +
    '  </form>' +
    '  <div style="text-align:center; font-size:13px; color:var(--text-muted);">' +
    '    <a href="javascript:void(0)" id="auth-toggle-link" style="color:var(--primary); font-weight:600;">Нет аккаунта? Зарегистрироваться</a>' +
    '  </div>' +
    '  <p style="margin-top:14px; font-size:11px; color:#94a3b8; text-align:center;">Входя на сайт, вы соглашаетесь с условиями 152-ФЗ и политикой конфиденциальности.</p>' +
    '</div>';

  function $(id) { return document.getElementById(id); }

  function api(url, options) {
    return fetch(url, options).then(function (res) {
      return res.json().then(function (data) {
        return { status: res.status, data: data };
      });
    });
  }

  function ensureModal() {
    var modal = $('auth-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'auth-modal';
      modal.className = 'modal-overlay';
      document.body.appendChild(modal);
    }
    if (!$('auth-form')) {
      modal.innerHTML = MODAL_HTML;
      modal.addEventListener('click', function (e) {
        if (e.target === modal || (e.target.hasAttribute && e.target.hasAttribute('data-auth-close'))) closeModal();
      });
      $('auth-form').addEventListener('submit', handleSubmit);
      $('auth-toggle-link').addEventListener('click', function () { setMode(!isRegister); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
    }
    return modal;
  }

  function setMode(register) {
    isRegister = !!register;
    $('auth-error-msg').style.display = 'none';
    $('auth-success-msg').style.display = 'none';
    $('auth-modal-title').textContent = isRegister ? 'Регистрация в ЭкоМаркет' : 'Вход в личный кабинет';
    $('auth-submit-btn').textContent = isRegister ? 'Зарегистрироваться' : 'Войти';
    $('auth-toggle-link').textContent = isRegister ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться';
    $('register-extra-fields').style.display = isRegister ? 'block' : 'none';
    $('register-consent-box').style.display = isRegister ? 'block' : 'none';
    $('auth-password').setAttribute('autocomplete', isRegister ? 'new-password' : 'current-password');
  }

  function openModal(mode) {
    var modal = ensureModal();
    setMode(mode === 'register');
    modal.style.display = 'flex';
    setTimeout(function () { var f = $('auth-identifier'); if (f) f.focus(); }, 30);
  }

  function closeModal() {
    var modal = $('auth-modal');
    if (modal) modal.style.display = 'none';
  }

  function showError(text) {
    var el = $('auth-error-msg');
    el.textContent = text;
    el.style.display = 'block';
    $('auth-success-msg').style.display = 'none';
  }

  function handleSubmit(e) {
    e.preventDefault();
    var identifier = $('auth-identifier').value.trim();
    var password = $('auth-password').value;
    $('auth-error-msg').style.display = 'none';
    $('auth-success-msg').style.display = 'none';

    if (!identifier || !password) { showError('Пожалуйста, заполните логин и пароль.'); return; }

    var payload = { identifier: identifier, password: password };
    if (isRegister) {
      if (password.length < 6) { showError('Пароль должен быть не короче 6 символов.'); return; }
      if (!$('auth-consent').checked) { showError('Необходимо согласие на обработку персональных данных (152-ФЗ).'); return; }
      var fullName = $('auth-fullname').value.trim();
      if (!fullName) { showError('Пожалуйста, укажите имя и фамилию.'); return; }
      payload.full_name = fullName;
      payload.consent_152_fz = 1;
    }

    var btn = $('auth-submit-btn');
    btn.disabled = true;
    api(isRegister ? '/api/register' : '/api/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      btn.disabled = false;
      if (r.data && r.data.success) {
        var ok = $('auth-success-msg');
        ok.textContent = (r.data.message || 'Готово!') + ' Перенаправление...';
        ok.style.display = 'block';
        setTimeout(function () { window.location.href = r.data.redirect_url || 'profile.html'; }, 800);
      } else {
        showError((r.data && r.data.message) || 'Ошибка авторизации');
      }
    }).catch(function () {
      btn.disabled = false;
      showError('Нет связи с сервером. Запустите сайт через Flask: python app.py (см. ЗАПУСК.txt).');
    });
  }

  // ---------- Шапка ----------
  function renderHeader(user) {
    var box = document.querySelector('.header-actions');
    if (!box) return;

    var btn = $('header-auth-btn');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'header-auth-btn';
      btn.type = 'button';
      box.insertBefore(btn, box.firstChild);
    }
    // сбрасываем старые обработчики/inline-onclick
    var fresh = btn.cloneNode(false);
    fresh.removeAttribute('onclick');
    fresh.className = 'btn btn-outline btn-pill desktop-only';
    btn.parentNode.replaceChild(fresh, btn);
    btn = fresh;

    var cabinetLinks = box.querySelectorAll('a[href="profile.html"]');

    if (user) {
      var first = (user.full_name || 'Профиль').split(' ')[0];
      btn.textContent = first;
      btn.title = user.role === 'admin' ? 'Админ-панель' : 'Личный кабинет';
      btn.addEventListener('click', function () {
        window.location.href = user.role === 'admin' ? 'admin.html' : 'profile.html';
      });
      for (var i = 0; i < cabinetLinks.length; i++) cabinetLinks[i].style.display = 'none';
    } else {
      btn.textContent = 'Войти';
      btn.title = 'Войти или зарегистрироваться';
      btn.addEventListener('click', function () { openModal('login'); });
      for (var j = 0; j < cabinetLinks.length; j++) cabinetLinks[j].style.display = '';
    }
  }

  function logout() {
    return fetch('/api/logout', { method: 'POST', credentials: 'same-origin' })
      .catch(function () {})
      .then(function () { window.location.href = 'index.html'; });
  }

  function loadUser() {
    return api('/api/current_user', { credentials: 'same-origin' }).then(function (r) {
      backendOk = true;
      currentUser = r.data && r.data.authenticated ? r.data : null;
      window._currentUser = currentUser;
      return currentUser;
    }).catch(function () {
      backendOk = false;
      currentUser = null;
      window._currentUser = null;
      return null;
    });
  }

  window.EcoAuth = {
    open: openModal,
    close: closeModal,
    logout: logout,
    // совместимость со старыми вызовами
    openlogin: function () { openModal('login'); },
    openregister: function () { openModal('register'); },
    refresh: loadUser,
    isBackendOk: function () { return backendOk; },
    getUser: function () { return currentUser; }
  };

  document.addEventListener('DOMContentLoaded', function () {
    renderHeader(null);               // кнопка «Войти» видна сразу, даже без сервера
    loadUser().then(function (user) {
      renderHeader(user);
      // защита страницы администратора на стороне клиента (основная защита — на сервере)
      if (document.body.getAttribute('data-require') === 'admin' && backendOk) {
        if (!user) window.location.href = 'index.html?login=1';
        else if (user.role !== 'admin') window.location.href = 'profile.html';
        else {
          var n = $('admin-name'); if (n) n.textContent = user.full_name;
        }
      }
      if (/[?&]login=1/.test(window.location.search) && !user) openModal('login');
      document.dispatchEvent(new CustomEvent('ecoauth:ready', { detail: { user: user, backendOk: backendOk } }));
    });
  });
})();
