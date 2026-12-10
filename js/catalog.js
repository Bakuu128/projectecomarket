// js/catalog.js — Каталог товаров с фильтрацией и добавлением в корзину
(function () {
  const PAGESIZE = 18;
  const state = {
    categories: new Set(),
    sort: 'popular',
    page: 1,
    discountOnly: false,
    q: '',
    min: null,
    max: null,
  };

  var money = window.EcoUtils.money;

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
    if (state.min !== null) list = list.filter(p => p.price >= state.min);
    if (state.max !== null) list = list.filter(p => p.price <= state.max);
    if (state.q) {
      const q = state.q.toLowerCase();
      list = list.filter(p => (p.name + ' ' + (p.ptype || '') + ' ' + (p.desc || '')).toLowerCase().indexOf(q) !== -1);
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
      '        <span class="current-price">' + (p.sell === 'cm' ? 'от ' + money(window.EcoCart.sizePrice(p, p.sizes[0])) + ' ₽ <small style="font-size:11px;font-weight:400;color:#64748b;">/ ' + p.sizes[0] + '–' + p.sizes[p.sizes.length - 1] + ' см</small>' : money(p.price) + ' ₽ <small style="font-size:11px;font-weight:400;color:#64748b;">/ ' + p.unit + '</small>') + '</span>' +
      (op && p.sell !== 'cm' ? '        <span class="old-price">' + money(op) + ' ₽</span>' : '') +
      '      </div>' +
      '      ' + window.EcoCart.controlHTML(p.id) +
      '    </div>' +
      '  </div>' +
      '</div>'
    );
  }

  function productWord(n) {
    const n10 = n % 10, n100 = n % 100;
    if (n100 >= 11 && n100 <= 14) return 'товаров';
    if (n10 === 1) return 'товар';
    if (n10 >= 2 && n10 <= 4) return 'товара';
    return 'товаров';
  }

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
    if (countEl) {
      const n = filtered.length;
      countEl.textContent = n ? 'Найдено ' + n + ' ' + productWord(n) : 'Ничего не найдено — измените фильтры или запрос';
    }

    const start = (state.page - 1) * PAGESIZE;
    const pageItems = filtered.slice(start, start + PAGESIZE);
    grid.innerHTML = pageItems.length
      ? pageItems.map(cardHTML).join('')
      : state.categories.size === 1 && state.categories.has('christmas') && !state.q
      ? '<div class="cat-empty"><div style="font-size:44px">🎄</div>В этой категории пока нет товаров. Скоро они появятся!</div>'
      : '<div style="grid-column:1/-1; text-align:center; padding:48px 16px; color:var(--text-muted);"><div style="font-size:44px;margin-bottom:8px;">🔍</div>Товаров по вашему запросу не нашлось</div>';
    renderPagination(filtered.length);
    if (window.EcoCart) window.EcoCart.refreshControls();
  }

  function wireSort() {
    const select = document.getElementById('sort-select');
    if (!select) return;
    select.addEventListener('change', () => {
      state.sort = select.value || 'popular';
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
      state.q = '';
      state.min = null;
      state.max = null;
      const qInput = document.querySelector('.search-bar input');
      if (qInput) qInput.value = '';
      ['filter-price-min', 'filter-price-max'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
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

  function wirePriceAndSearch() {
    const toNum = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
    const minEl = document.getElementById('filter-price-min');
    const maxEl = document.getElementById('filter-price-max');
    const prices = window.PRODUCTS.map(p => p.price);
    if (minEl) minEl.placeholder = 'От ' + Math.min.apply(null, prices);
    if (maxEl) maxEl.placeholder = 'До ' + Math.max.apply(null, prices);
    const onPrice = () => { state.min = toNum(minEl.value); state.max = toNum(maxEl.value); state.page = 1; renderGrid(); };
    if (minEl) minEl.addEventListener('input', onPrice);
    if (maxEl) maxEl.addEventListener('input', onPrice);

    const search = document.querySelector('.search-bar input');
    if (search) {
      search.addEventListener('input', () => { state.q = search.value.trim(); state.page = 1; renderGrid(); });
    }
  }

  function applyUrlParams() {
    try {
      const params = new URLSearchParams(window.location.search);
      state.q = (params.get('q') || '').trim();
      const cat = params.get('cat');
      const catList = (cat || '').split(',').filter(id => window.CATEGORIES.some(c => c.id === id));
      if (catList.length) {
        catList.forEach(id => state.categories.add(id));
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
    wirePriceAndSearch();
  });
})();