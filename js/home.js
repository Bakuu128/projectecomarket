// Главная страница: промо-карусель, плитки "Акции" и "Выгодная полка" — из единого источника данных.
(function () {
  function byId(id) {
    return window.CATEGORIES.find(c => c.id === id);
  }
  function byProductId(id) {
    return window.PRODUCTS.find(p => p.id === id);
  }

  function renderPromoRow() {
    const box = document.getElementById('promo-row');
    if (!box) return;
    const items = [
      { cat: 'vegetables', cls: 'promo-1', label: 'Скидки недели на овощи и зелень' },
      { cat: 'dairy',      cls: 'promo-2', label: 'Фермерские новинки в молочном отделе' },
      { cat: 'meat',       cls: 'promo-3', label: 'Что приготовить на ужин сегодня' },
      { cat: 'frozen',     cls: 'promo-4', label: 'Готовые обеды и полуфабрикаты' },
      { cat: 'grocery',    cls: 'promo-5', label: 'Бакалея и крупы по выгодным ценам' },
    ];
    box.innerHTML = items.map(it => {
      const c = byId(it.cat);
      const img = c ? c.img : '';
      return `<a href="catalog.html?cat=${it.cat}" class="promo-card ${it.cls}"
                 style="background-image:linear-gradient(rgba(15,23,42,.25),rgba(15,23,42,.55)), url('${img}')">
                ${it.label}
              </a>`;
    }).join('');
  }

  function renderDealGrid() {
    const box = document.getElementById('deal-grid');
    if (!box) return;
    const items = [
      { cat: 'fruits',  cls: 'deal-tile--peach',  badge: '-20%',    label: 'Скидка на фрукты и ягоды' },
      { cat: 'dairy',   cls: 'deal-tile--mint',   badge: '-15%',    label: 'Молоко, сыр и яйца' },
      { cat: 'bread',   cls: 'deal-tile--butter', badge: '39 ₽',    label: 'Хлеб дня из пекарни' },
      { cat: 'drinks',  cls: 'deal-tile--rose',   badge: '67 ₽',    label: 'Напитки по фиксированной цене' },
      { cat: 'frozen',  cls: 'deal-tile--sky',    badge: 'выгодно', label: 'Полуфабрикаты и заморозка' },
      { cat: 'grocery', cls: 'deal-tile--lilac',  badge: '-30%',    label: 'Бакалея и крупы' },
    ];
    box.innerHTML = items.map(it => {
      const c = byId(it.cat);
      const img = c ? c.img : '';
      return `<a href="catalog.html?cat=${it.cat}" class="deal-tile ${it.cls}">
          <span class="deal-badge">${it.badge}</span>
          <span class="deal-label">${it.label}</span>
          <img class="deal-thumb" src="${img}" alt="${c ? c.name : ''}">
        </a>`;
    }).join('');
  }

  function money(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
  }

  function shelfCardHTML(p) {
    const img = window.productImage(p);
    return `
      <div class="product-card shelf-card">
        <div class="product-img" style="background-image:url('${img}')">
          ${p.discount ? `<span class="discount-tag">-${p.discount}%</span>` : ''}
        </div>
        <div class="product-info">
          <a href="product.html?id=${p.id}" class="product-title">${p.name}</a>
          <div class="product-bottom">
            <div class="price-box"><span class="current-price">${money(p.price)}</span></div>
          </div>
        </div>
      </div>`;
  }

  function renderShelf() {
    const row = document.getElementById('shelf-row');
    if (!row) return;
    // По одному характерному товару из каждой категории (приоритет — со скидкой)
    const featuredIds = [3, 2, 26, 14, 10, 12, 6, 29, 47, 23];
    const items = featuredIds.map(byProductId).filter(Boolean);
    row.insertAdjacentHTML('beforeend', items.map(shelfCardHTML).join(''));
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!window.PRODUCTS || !window.CATEGORIES) return;
    renderPromoRow();
    renderDealGrid();
    renderShelf();
  });
})();