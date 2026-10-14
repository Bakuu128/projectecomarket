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
      ['Вес / объём', p.unit],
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

    // Привязываем кнопку добавления в корзину
    const addCartBtn = document.getElementById('btn-add-to-cart');
    const qtyInput = document.getElementById('product-qty');
    if (addCartBtn) {
      addCartBtn.onclick = function(e) {
        e.preventDefault();
        const qty = qtyInput ? parseInt(qtyInput.value, 10) || 1 : 1;
        if (window.EcoCart) {
          window.EcoCart.addItem(p, qty);
        }
      };
    }

    // Загрузка отзывов из MySQL
    loadReviews(currentProductId, p.reviewsList);

    // Привязка формы отзыва
    const reviewForm = document.getElementById('review-form');
    if (reviewForm) {
      reviewForm.onsubmit = handleReviewSubmit;
    }
  });

  async function loadReviews(productId, fallbackList) {
    const box = document.getElementById('product-reviews-list');
    if (!box) return;

    try {
      const res = await fetch(`/api/products/${productId}/reviews`);
      const data = await res.json();

      if (data.success && data.reviews && data.reviews.length > 0) {
        setText('product-rating', data.avg_rating.toFixed(1));
        setText('product-reviews', data.total_reviews);

        box.innerHTML = data.reviews.map(function (r) {
          const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
          return '' +
            '<div style="border-bottom: 1px solid var(--gray-border); padding-bottom: 14px;">' +
            '  <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">' +
            '    <strong>' + r.author_name + '</strong>' +
            '    <span style="color: #eab308;">' + stars + '</span>' +
            '  </div>' +
            '  <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 6px;">' + r.created_date + ' • Проверенная покупка</div>' +
            '  <p style="font-size: 14px;">' + r.comment + '</p>' +
            '</div>';
        }).join('');
        return;
      }
    } catch (e) {}

    if (fallbackList && fallbackList.length > 0) {
      box.innerHTML = fallbackList.map(function (r) {
        return '' +
          '<div style="border-bottom: 1px solid var(--gray-border); padding-bottom: 14px;">' +
          '  <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">' +
          '    <strong>' + r.name + '</strong>' +
          '    <span style="color: #eab308;">★★★★★</span>' +
          '  </div>' +
          '  <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 6px;">' + r.date + ' • Проверенная покупка</div>' +
          '  <p style="font-size: 14px;">' + r.text + '</p>' +
          '</div>';
      }).join('');
    } else {
      box.innerHTML = '<div style="color: var(--text-muted); font-size: 14px;">Пока нет отзывов. Будьте первым!</div>';
    }
  }

  async function handleReviewSubmit(e) {
    e.preventDefault();
    const ratingEl = document.getElementById('review-rating-select');
    const commentEl = document.getElementById('review-comment-text');
    const statusEl = document.getElementById('review-status-msg');

    const rating = ratingEl ? parseInt(ratingEl.value, 10) : 5;
    const comment = commentEl ? commentEl.value.trim() : '';

    if (!comment) return;

    try {
      const res = await fetch(`/api/products/${currentProductId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: rating, comment: comment })
      });
      const data = await res.json();

      if (data.success) {
        if (statusEl) {
          statusEl.textContent = data.message;
          statusEl.style.display = 'block';
        }
        commentEl.value = '';
        loadReviews(currentProductId, []);
      } else {
        if (res.status === 401 && window.EcoAuth) {
          window.EcoAuth.openlogin();
        } else {
          alert(data.message || 'Ошибка отправки отзыва');
        }
      }
    } catch (err) {
      alert('Ошибка подключения к серверу');
    }
  }
})();
