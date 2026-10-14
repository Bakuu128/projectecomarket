// js/catalog.js — Каталог товаров с фильтрацией и добавлением в корзину
(function () {
  const PAGESIZE = 18;
  const state = {
    categories: new Set(),
    sort: 'popular',
    page: 1,
    discountOnly: false,
  };

  function money(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function oldPrice(price, discount) {
    if (!discount) return null;
    return Math.round(price / (1 - discount / 100));
  }

  function getFiltered() {
    let list = window.PRODUCTS.slice();
    if (state.categories.size > 0) {
      list = list.filter(p => state.categories.has(p.category));
    }
    if (state.discountOnly) {
      list = list.filter(p => !!p.discount);
    }
    switch (state.sort) {
      case 'cheap':
        list.sort((a, b) => a.price - b.price);
        break;
      case 'expensive':
        list.sort((a, b) => b.price - a.price);
        break;
      case 'rating':
        list.sort((a, b) => b.rating - a.rating);
        break;
      default: // popular
        list.sort((a, b) => b.reviews - a.reviews);
    }
    return list;
  }

  function renderFilters() {
    const box = document.getElementById('category-filters');
    if (!box) return;

    const counts = {};
    window.PRODUCTS.forEach(p => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });

    const allChecked = state.categories.size === 0;
    let html =
      '<label class="filter-option">' +
      '<input type="checkbox" data-cat="all"' + (allChecked ? ' checked' : '') + '> Все категории' +
      '</label>';

    window.CATEGORIES.forEach(c => {
      const checked = state.categories.has(c.id);
      html +=
        '<label class="filter-option">' +
        '<input type="checkbox" data-cat="' + c.id + '"' + (checked ? ' checked' : '') + '> ' +
        c.icon + ' ' + c.name + ' (' + (counts[c.id] || 0) + ')' +
        '</label>';
    });

    box.innerHTML = html;

    Array.prototype.slice.call(box.querySelectorAll('input[type="checkbox"]')).forEach(cb => {
      cb.addEventListener('change', () => {
        const cat = cb.getAttribute('data-cat');
        if (cat === 'all') {
          state.categories.clear();
        } else if (cb.checked) {
          state.categories.add(cat);
        } else {
          state.categories.delete(cat);
        }
        state.page = 1;
        renderFilters();
        renderGrid();
      });
    });
  }

  function cardHTML(p) {
    const cat = window.CATEGORIES.find(c => c.id === p.category);
    const op = oldPrice(p.price, p.discount);
    const img = window.productImage(p);

    return (
      '<div class="product-card" data-id="' + p.id + '">' +
      '  <div class="product-img" style="background-image: url(\'' + img + '\');">' +
      (p.discount ? '    <span class="discount-tag">-' + p.discount + '%</span>' : '') +
      '  </div>' +
      '  <div class="product-info">' +
      '    <span class="product-cat">' + (cat ? cat.name : '') + '</span>' +
      '    <a href="product.html?id=' + p.id + '" class="product-title">' + p.name + '</a>' +
      '    <div class="product-rating">★ ' + p.rating.toFixed(1) + ' (' + p.reviews + ' ' + reviewWord(p.reviews) + ')</div>' +
      '    <div class="product-kcal">🔥 ' + p.kcal + ' ккал / 100 г</div>' +
      '    <div class="product-bottom">' +
      '      <div class="price-box">' +
      '        <span class="current-price">' + money(p.price) + ' ₽ <small style="font-size:11px;font-weight:400;color:#64748b;">/ ' + p.unit + '</small></span>' +
      (op ? '        <span class="old-price">' + money(op) + ' ₽</span>' : '') +
      '      </div>' +
      '      <button type="button" class="btn btn-outline" style="padding: 8px 12px;" onclick="handleAddToCart(' + p.id + ')">+ В корзину</button>' +
      '    </div>' +
      '  </div>' +
      '</div>'
    );
  }

  window.handleAddToCart = function(id) {
    const product = window.PRODUCTS.find(p => p.id === id);
    if (product && window.EcoCart) {
      window.EcoCart.addItem(product, 1);
    }
  };

  function reviewWord(n) {
    const n10 = n % 10, n100 = n % 100;
    if (n100 >= 11 && n100 <= 14) return 'отзывов';
    if (n10 === 1) return 'отзыв';
    if (n10 >= 2 && n10 <= 4) return 'отзыва';
    return 'отзывов';
  }

  function renderPagination(total) {
    const box = document.getElementById('catalog-pagination');
    if (!box) return;
    const pages = Math.max(1, Math.ceil(total / PAGESIZE));
    if (state.page > pages) state.page = pages;

    let html = '<button class="btn btn-outline" style="padding: 6px 12px;" data-page="prev">←</button>';
    for (let i = 1; i <= pages; i++) {
      html +=
        '<button class="btn ' + (i === state.page ? 'btn-primary' : 'btn-outline') +
        '" style="padding: 6px 14px;" data-page="' + i + '">' + i + '</button>';
    }
    html += '<button class="btn btn-outline" style="padding: 6px 12px;" data-page="next">→</button>';
    box.innerHTML = html;

    Array.prototype.slice.call(box.querySelectorAll('button[data-page]')).forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-page');
        if (val === 'prev') state.page = Math.max(1, state.page - 1);
        else if (val === 'next') state.page = Math.min(pages, state.page + 1);
        else state.page = parseInt(val, 10);
        renderGrid();
        const grid = document.querySelector('.product-grid');
        if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function renderGrid() {
    const grid = document.querySelector('.product-grid');
    const countEl = document.getElementById('catalog-count');
    if (!grid) return;

    const filtered = getFiltered();
    if (countEl) countEl.textContent = filtered.length;

    const start = (state.page - 1) * PAGESIZE;
    const pageItems = filtered.slice(start, start + PAGESIZE);
    grid.innerHTML = pageItems.map(cardHTML).join('');
    renderPagination(filtered.length);
  }

  function wireSort() {
    const select = document.getElementById('sort-select');
    if (!select) return;
    select.addEventListener('change', () => {
      const map = ['popular', 'cheap', 'expensive', 'rating'];
      state.sort = map[select.value] || 'popular';
      state.page = 1;
      renderGrid();
    });
  }

  function wireResetApply() {
    const resetBtn = document.getElementById('filters-reset');
    if (!resetBtn) return;
    resetBtn.addEventListener('click', () => {
      state.categories.clear();
      state.discountOnly = false;
      state.page = 1;
      const discountBox = document.getElementById('filter-discount');
      if (discountBox) discountBox.checked = false;
      renderFilters();
      renderGrid();
    });
  }

  function wireDiscountFilter() {
    const box = document.getElementById('filter-discount');
    if (!box) return;
    box.checked = state.discountOnly;
    box.addEventListener('change', () => {
      state.discountOnly = box.checked;
      state.page = 1;
      renderGrid();
    });
  }

  function applyUrlParams() {
    try {
      const params = new URLSearchParams(window.location.search);
      const cat = params.get('cat');
      if (cat && window.CATEGORIES.some(c => c.id === cat)) {
        state.categories.add(cat);
      }
      if (params.get('discount') === '1') {
        state.discountOnly = true;
      }
    } catch (e) {}
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!window.PRODUCTS || !window.CATEGORIES) return;
    applyUrlParams();
    renderFilters();
    renderGrid();
    wireSort();
    wireResetApply();
    wireDiscountFilter();
  });
})();
