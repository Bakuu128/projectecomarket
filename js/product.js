// js/product.js — Карточка товара: читает ?id=, корзина и живые отзывы
(function () {
  function money(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
  }

  function getIdFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const id = parseInt(params.get('id'), 10);
      return isNaN(id) ? null : id;
    } catch (e) {
      return null;
    }
  }

  function pad3(n) {
    var s = String(n);
    while (s.length < 3) s = '0' + s;
    return s;
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  let currentProductId = 1;
  let currentProduct = null;

  document.addEventListener('DOMContentLoaded', () => {
    if (!window.PRODUCTS || !window.CATEGORIES) return;
    currentProductId = getIdFromUrl() || 1;
    const p = window.PRODUCTS.find(x => x.id === currentProductId) || window.PRODUCTS[0];
    const cat = window.CATEGORIES.find(c => c.id === p.category);

    document.title = p.name + ' — ЭкоМаркет';
    setText('product-breadcrumb-name', p.name);
    const catLink = document.getElementById('product-breadcrumb-cat');
    if (catLink) {
      catLink.textContent = cat ? cat.name : '';
      catLink.href = 'catalog.html?cat=' + p.category;
    }

    setText('product-title', p.name);
    setText('product-rating', p.rating.toFixed(1));
    setText('product-reviews', p.reviews);
    setText('product-sku', '2026-' + pad3(p.id));
    setText('product-unit', p.unit);
    setText('product-description', p.desc);

    const specRows = [
      ['Тип продукта', p.ptype],
      ['Калорийность', p.kcal + ' ккал / 100 г'],
      ['Вес / объём', p.sell === 'kg' ? 'на вес, цена за 1 кг' : (p.sell === 'cm' ? 'размеры: ' + p.sizes.join(' / ') + ' см' : p.unit)],
      ['Страна происхождения', p.country],
      ['Содержание лактозы', p.lactose],
      ['Подходит веганам', p.vegan],
    ];
    const specBox = document.getElementById('product-spec-table');
    if (specBox) {
      specBox.innerHTML = specRows.map(row =>
        '<tr><td>' + row[0] + '</td><td>' + row[1] + '</td></tr>'
      ).join('');
    }

    const priceEl = document.getElementById('product-price');
    if (priceEl) priceEl.textContent = money(p.price);

    const oldPriceEl = document.getElementById('product-old-price');
    const savingsEl = document.getElementById('product-savings');
    if (p.discount) {
      const op = Math.round(p.price / (1 - p.discount / 100));
      if (oldPriceEl) { oldPriceEl.textContent = money(op); oldPriceEl.style.display = ''; }
      if (savingsEl) {
        savingsEl.textContent = 'Скидка ' + p.discount + '% — экономия ' + money(op - p.price);
        savingsEl.style.display = '';
      }
    }

    const imgBox = document.getElementById('product-image');
    if (imgBox) imgBox.style.backgroundImage = "url('" + window.productImage(p) + "')";

    const discountTag = document.getElementById('product-discount-tag');
    if (discountTag && p.discount) {
      discountTag.textContent = '-' + p.discount + '% Акция';
      discountTag.style.display = '';
    }

    // Покупка: единицы зависят от товара — кг (вес вводится вручную), см (размер пиццы) или шт
    const cartBox = document.getElementById('product-cart-box');
    const totalEl = document.getElementById('product-total');
    const C = window.EcoCart;
    if (cartBox && C) {
      const mode = C.modeOf(p);
      const fmt = n => String(n).replace('.', ',');
      let weight = 1, size = p.baseSize || 30, pieces = 1;

      const inCart = function () {
        const rows = C.getItems().filter(i => i.id === p.id);
        if (!rows.length) return '';
        return 'В корзине: ' + rows.map(i => i.mode === 'kg' ? C.fmtKg(i.quantity) : (i.mode === 'cm' ? i.size + ' см × ' + i.quantity : i.quantity + ' шт')).join(', ');
      };

      if (mode === 'kg') {
        setText('product-unit', 'кг');
        cartBox.innerHTML =
          '<div class="qty-panel">' +
          '<label class="qty-label">Вес, кг</label>' +
          '<div class="qty-row"><button type="button" class="qty-step" data-d="-0.5" aria-label="Меньше">−</button>' +
          '<input type="text" inputmode="decimal" id="qty-weight" value="1" aria-label="Вес в килограммах">' +
          '<span class="qty-unit">кг</span>' +
          '<button type="button" class="qty-step" data-d="0.5" aria-label="Больше">+</button></div>' +
          '<div class="qty-chips">' + [0.3, 0.5, 1, 2, 3, 5].map(v => '<button type="button" class="qty-chip" data-w="' + v + '">' + fmt(v) + ' кг</button>').join('') + '</div>' +
          '<div class="qty-sum" id="qty-sum"></div>' +
          '<button type="button" class="btn btn-primary cart-ctl__add-lg" id="qty-add">Добавить в корзину</button></div>';
        const inp = document.getElementById('qty-weight');
        const read = () => { const v = parseFloat(String(inp.value).replace(',', '.')); return isFinite(v) ? Math.round(v * 10) / 10 : 0; };
        const paint = () => {
          weight = Math.min(20, Math.max(0, read()));
          const ok = weight >= 0.1;
          document.getElementById('qty-sum').textContent = ok ? 'Итого: ' + money(Math.round(p.price * weight)) + ' (' + money(p.price) + ' за 1 кг)' : 'Введите вес от 0,1 до 20 кг';
          document.getElementById('qty-add').disabled = !ok;
          cartBox.querySelectorAll('.qty-chip').forEach(c => c.classList.toggle('on', parseFloat(c.dataset.w) === weight));
        };
        inp.addEventListener('input', paint);
        inp.addEventListener('blur', () => { const w = Math.min(20, Math.max(0.1, read() || 1)); inp.value = fmt(w); paint(); });
        cartBox.querySelectorAll('.qty-step').forEach(b => b.addEventListener('click', () => { const w = Math.min(20, Math.max(0.1, Math.round((read() + parseFloat(b.dataset.d)) * 10) / 10)); inp.value = fmt(w); paint(); }));
        cartBox.querySelectorAll('.qty-chip').forEach(b => b.addEventListener('click', () => { inp.value = fmt(parseFloat(b.dataset.w)); paint(); }));
        document.getElementById('qty-add').addEventListener('click', () => { if (weight >= 0.1) C.addItem(p, weight); C.showToast('✓ Добавлено: ' + C.fmtKg(weight)); });
        paint();
      } else if (mode === 'cm') {
        setText('product-unit', 'см');
        cartBox.innerHTML =
          '<div class="qty-panel">' +
          '<label class="qty-label">Размер пиццы, см</label>' +
          '<div class="qty-chips qty-chips--size">' + p.sizes.map(z => '<button type="button" class="qty-chip" data-z="' + z + '"><b>' + z + ' см</b><small>' + money(C.sizePrice(p, z)) + '</small></button>').join('') + '</div>' +
          '<label class="qty-label">Количество</label>' +
          '<div class="qty-row"><button type="button" class="qty-step" data-d="-1" aria-label="Меньше">−</button><span class="qty-num" id="qty-pcs">1</span><button type="button" class="qty-step" data-d="1" aria-label="Больше">+</button></div>' +
          '<div class="qty-sum" id="qty-sum"></div>' +
          '<button type="button" class="btn btn-primary cart-ctl__add-lg" id="qty-add">Добавить в корзину</button></div>';
        const paint = () => {
          document.getElementById('qty-pcs').textContent = pieces;
          document.getElementById('qty-sum').textContent = 'Итого: ' + money(C.sizePrice(p, size) * pieces) + ' (' + size + ' см)';
          if (priceEl) priceEl.textContent = money(C.sizePrice(p, size));
          cartBox.querySelectorAll('.qty-chip').forEach(c => c.classList.toggle('on', parseInt(c.dataset.z, 10) === size));
        };
        cartBox.querySelectorAll('.qty-chip').forEach(b => b.addEventListener('click', () => { size = parseInt(b.dataset.z, 10); paint(); }));
        cartBox.querySelectorAll('.qty-step').forEach(b => b.addEventListener('click', () => { pieces = Math.min(99, Math.max(1, pieces + parseInt(b.dataset.d, 10))); paint(); }));
        document.getElementById('qty-add').addEventListener('click', () => { C.addItem(p, pieces, size); C.showToast('✓ Добавлено: ' + size + ' см × ' + pieces); });
        paint();
      } else {
        cartBox.innerHTML = C.controlHTML(p.id, 'lg');
        C.refreshControls();
      }

      const paintTotal = function () { if (totalEl) totalEl.textContent = inCart(); };
      paintTotal();
      document.addEventListener('ecocart:change', paintTotal);
    }

    currentProduct = p;
    // Загрузка отзывов: отзывы покупателей из базы + стартовые отзывы каталога
    loadReviews(p);

    // Привязка формы отзыва
    const reviewForm = document.getElementById('review-form');
    if (reviewForm) {
      reviewForm.onsubmit = handleReviewSubmit;
    }
  });

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function reviewHTML(name, stars, meta, text) {
    return '' +
      '<div style="border-bottom: 1px solid var(--gray-border); padding-bottom: 14px;">' +
      '  <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">' +
      '    <strong>' + esc(name) + '</strong>' +
      '    <span style="color: #eab308;">' + stars + '</span>' +
      '  </div>' +
      '  <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 6px;">' + esc(meta) + '</div>' +
      '  <p style="font-size: 14px;">' + esc(text) + '</p>' +
      '</div>';
  }

  function shortName(full) {
    var parts = String(full || 'Покупатель').trim().split(/\s+/);
    return parts.length > 1 ? parts[0] + ' ' + parts[1].charAt(0) + '.' : parts[0];
  }

  function starsOf(n) { return '★'.repeat(n) + '☆'.repeat(5 - n); }

  function reviewWord(n) {
    var n10 = n % 10, n100 = n % 100;
    if (n100 >= 11 && n100 <= 14) return 'отзывов';
    if (n10 === 1) return 'отзыв';
    if (n10 >= 2 && n10 <= 4) return 'отзыва';
    return 'отзывов';
  }

  // Показываем ВМЕСТЕ: отзывы из базы (новые сверху) и стартовые отзывы товара из каталога.
  // Раньше после отправки отзыва список перезагружался с пустым запасным списком и всё пропадало.
  async function loadReviews(p) {
    const box = document.getElementById('product-reviews-list');
    if (!box) return;

    let dbReviews = [];
    try {
      const res = await fetch('/api/products/' + p.id + '/reviews', { credentials: 'same-origin' });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.reviews)) dbReviews = data.reviews;
    } catch (e) { /* сервера нет — покажем только отзывы каталога */ }

    const seed = Array.isArray(p.reviewsList) ? p.reviewsList : [];
    const html = dbReviews.map(function (r) {
      return reviewHTML(shortName(r.author_name), starsOf(r.rating), r.created_date, r.comment);
    }).concat(seed.map(function (r) {
      return reviewHTML(r.name, '★★★★★', r.date + ' • Проверенная покупка', r.text);
    }));

    box.innerHTML = html.length
      ? html.join('')
      : '<div style="color: var(--text-muted); font-size: 14px;">Пока нет отзывов. Будьте первым!</div>';

    // Рейтинг и счётчик: стартовые значения каталога + оценки из базы
    var sum = p.rating * p.reviews, n = p.reviews;
    dbReviews.forEach(function (r) { sum += r.rating; n += 1; });
    setText('product-rating', (n ? sum / n : p.rating).toFixed(1));
    setText('product-reviews', n);
    const word = document.getElementById('product-reviews-word');
    if (word) word.textContent = reviewWord(n);
  }

  async function handleReviewSubmit(e) {
    e.preventDefault();
    const ratingEl = document.getElementById('review-rating-select');
    const commentEl = document.getElementById('review-comment-text');
    const statusEl = document.getElementById('review-status-msg');
    const showStatus = function (text, ok) {
      if (!statusEl) return;
      statusEl.textContent = text;
      statusEl.style.color = ok ? '#16a34a' : '#ef4444';
      statusEl.style.display = 'block';
    };

    const rating = ratingEl ? parseInt(ratingEl.value, 10) : 5;
    const comment = commentEl ? commentEl.value.trim() : '';
    if (!comment) return;

    try {
      const res = await fetch('/api/products/' + currentProductId + '/reviews', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: rating, comment: comment })
      });
      const data = await res.json();

      if (data.success) {
        showStatus(data.message || 'Спасибо за отзыв!', true);
        commentEl.value = '';
        await loadReviews(currentProduct);
      } else if (res.status === 401) {
        showStatus('Чтобы оставить отзыв, войдите в аккаунт', false);
        if (window.EcoAuth) window.EcoAuth.open('login');
      } else {
        showStatus(data.message || 'Не удалось отправить отзыв', false);
      }
    } catch (err) {
      showStatus('Нет связи с сервером. Отзыв не отправлен.', false);
    }
  }
})();
