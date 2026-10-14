// js/auth.js — Модуль авторизации и регистрации
(function() {
  let isRegister = false;

  function injectModalIfNeeded() {
    if (document.getElementById("eco-auth-modal")) return;

    const modalHTML = `
      <div id="eco-auth-modal" class="modal-overlay" style="display: none;">
        <div class="modal-box">
          <button type="button" class="modal-close" id="eco-auth-close-btn" aria-label="Закрыть">✕</button>
          <h3 id="eco-auth-title" style="margin-bottom: 16px;">Вход в личный кабинет</h3>

          <div id="eco-auth-error" class="auth-msg auth-msg--error" style="display: none; color: #ef4444; background: #fef2f2; padding: 10px; border-radius: 8px; border: 1px solid #fecaca; margin-bottom: 14px; font-size: 13px;"></div>
          <div id="eco-auth-success" class="auth-msg auth-msg--ok" style="display: none; color: #15803d; background: #f0fdf4; padding: 10px; border-radius: 8px; border: 1px solid #bbf7d0; margin-bottom: 14px; font-size: 13px;"></div>

          <form id="eco-auth-form">
            <div id="eco-reg-name-group" class="form-group" style="display: none;">
              <label for="eco-auth-name">Имя и Фамилия</label>
              <input type="text" id="eco-auth-name" placeholder="Например: Иван Иванов" autocomplete="name">
            </div>

            <div class="form-group">
              <label for="eco-auth-ident">Email или Телефон</label>
              <input type="text" id="eco-auth-ident" placeholder="+7 (999) 000-00-00 или email@domain.ru" required autocomplete="username">
            </div>

            <div class="form-group">
              <label for="eco-auth-pass">Пароль</label>
              <input type="password" id="eco-auth-pass" placeholder="••••••••" required autocomplete="current-password">
            </div>

            <div id="eco-reg-consent-group" class="form-group" style="display: none; margin-bottom: 14px; font-size: 12px;">
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; font-weight: normal;">
                <input type="checkbox" id="eco-auth-consent" checked>
                <span>Согласен на обработку данных (152-ФЗ РФ)</span>
              </label>
            </div>

            <button type="submit" id="eco-auth-submit-btn" class="btn btn-primary btn-pill" style="width: 100%; margin-bottom: 12px;">Войти</button>
          </form>

          <div style="text-align: center; font-size: 13px; color: var(--text-muted);">
            <a href="javascript:void(0)" id="eco-auth-toggle-btn" style="color: var(--primary); font-weight: 600;">Нет аккаунта? Зарегистрироваться</a>
          </div>
          <p style="margin-top: 14px; font-size: 11px; color: #94a3b8; text-align: center;">Входя на сайт, вы соглашаетесь с условиями 152-ФЗ РФ.</p>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML("beforeend", modalHTML);

    document.getElementById("eco-auth-close-btn").onclick = closeAuthModal;
    document.getElementById("eco-auth-modal").onclick = function(e) {
      if (e.target.id === "eco-auth-modal") closeAuthModal();
    };
    document.getElementById("eco-auth-toggle-btn").onclick = toggleAuthMode;
    document.getElementById("eco-auth-form").onsubmit = handleFormSubmit;
  }

  function openAuthModal(mode) {
    injectModalIfNeeded();
    isRegister = (mode === "register");
    updateModalUI();
    const modal = document.getElementById("eco-auth-modal");
    if (modal) {
      modal.style.display = "flex";
      setTimeout(() => {
        const inp = isRegister ? document.getElementById("eco-auth-name") : document.getElementById("eco-auth-ident");
        if (inp) inp.focus();
      }, 50);
    }
  }

  function closeAuthModal() {
    const modal = document.getElementById("eco-auth-modal");
    if (modal) modal.style.display = "none";
    hideMessages();
  }

  function toggleAuthMode() {
    isRegister = !isRegister;
    updateModalUI();
  }

  function updateModalUI() {
    hideMessages();
    const title = document.getElementById("eco-auth-title");
    const submitBtn = document.getElementById("eco-auth-submit-btn");
    const toggleBtn = document.getElementById("eco-auth-toggle-btn");
    const nameGroup = document.getElementById("eco-reg-name-group");
    const consentGroup = document.getElementById("eco-reg-consent-group");

    if (isRegister) {
      if (title) title.textContent = "Регистрация в ЭкоМаркет";
      if (submitBtn) submitBtn.textContent = "Зарегистрироваться";
      if (toggleBtn) toggleBtn.textContent = "Уже есть аккаунт? Войти";
      if (nameGroup) nameGroup.style.display = "block";
      if (consentGroup) consentGroup.style.display = "block";
    } else {
      if (title) title.textContent = "Вход в личный кабинет";
      if (submitBtn) submitBtn.textContent = "Войти";
      if (toggleBtn) toggleBtn.textContent = "Нет аккаунта? Зарегистрироваться";
      if (nameGroup) nameGroup.style.display = "none";
      if (consentGroup) consentGroup.style.display = "none";
    }
  }

  function hideMessages() {
    const err = document.getElementById("eco-auth-error");
    const ok = document.getElementById("eco-auth-success");
    if (err) err.style.display = "none";
    if (ok) ok.style.display = "none";
  }

  function showError(msg) {
    const errEl = document.getElementById("eco-auth-error");
    if (errEl) {
      errEl.textContent = msg;
      errEl.style.display = "block";
    } else {
      alert(msg);
    }
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    hideMessages();

    const ident = (document.getElementById("eco-auth-ident")?.value || "").trim();
    const pass = (document.getElementById("eco-auth-pass")?.value || "").trim();
    const submitBtn = document.getElementById("eco-auth-submit-btn");
    const okEl = document.getElementById("eco-auth-success");

    if (!ident || !pass) {
      showError("Заполните логин и пароль");
      return;
    }

    const payload = { identifier: ident, password: pass };
    const endpoint = isRegister ? "/api/register" : "/api/login";

    if (isRegister) {
      const name = (document.getElementById("eco-auth-name")?.value || "").trim();
      const consent = document.getElementById("eco-auth-consent")?.checked;
      if (!consent) {
        showError("Необходимо согласие на обработку персональных данных (152-ФЗ)");
        return;
      }
      if (!name) {
        showError("Пожалуйста, укажите имя и фамилию");
        return;
      }
      // Отправляем имя во всех возможных форматах ключей для бэкенда!
      payload.full_name = name;
      payload.fullname = name;
      payload.name = name;
      payload.consent_152_fz = 1;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Проверка...";
    }

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      console.log("[AUTH RESPONSE]:", data);

      if (data.success) {
        if (okEl) {
          okEl.textContent = (data.message || "Успешно!") + " Переходим в кабинет...";
          okEl.style.display = "block";
        }
        const redirectUrl = data.redirect_url || (data.role === "admin" ? "admin.html" : "profile.html");
        setTimeout(() => {
          window.location.href = redirectUrl;
        }, 500);
      } else {
        showError(data.message || "Ошибка авторизации");
      }
    } catch (err) {
      showError("Ошибка соединения с сервером. Убедитесь, что python app.py запущен");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = isRegister ? "Зарегистрироваться" : "Войти";
      }
    }
  }

  window.EcoAuth = {
    openlogin: () => openAuthModal("login"),
    openregister: () => openAuthModal("register"),
    logout: async () => {
      try { await fetch("/api/logout", { method: "POST" }); } catch (e) {}
      window.location.href = "index.html";
    }
  };

  document.addEventListener("DOMContentLoaded", async () => {
    injectModalIfNeeded();

    const authBtn = document.getElementById("header-auth-btn");

    try {
      const res = await fetch("/api/current_user");
      const user = await res.json();

      if (user && user.authenticated) {
        window._currentUser = user;
        if (authBtn) {
          const display = user.full_name || user.fullname || "Покупатель";
          authBtn.textContent = "👤 " + display.split(" ")[0];
          authBtn.onclick = () => window.location.href = (user.role === "admin" ? "admin.html" : "profile.html");
        }
      } else {
        window._currentUser = null;
        if (authBtn) {
          authBtn.textContent = "👤 Войти";
          authBtn.onclick = () => openAuthModal("login");
        }
      }
    } catch (e) {
      if (authBtn) {
        authBtn.onclick = () => openAuthModal("login");
      }
    }
  });
})();
