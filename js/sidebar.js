// Подсветка активного пункта в левом сайдбаре категорий — на основе текущей страницы
// и параметров ?cat=/?discount= в адресе, а не зашитая в HTML.
(function () {
  function findByHrefContains(items, needle) {
    for (var i = 0; i < items.length; i++) {
      var href = items[i].getAttribute('href');
      if (href && href.indexOf(needle) !== -1) return items[i];
    }
    return null;
  }

  function findByText(items, text) {
    for (var i = 0; i < items.length; i++) {
      if (items[i].textContent.indexOf(text) !== -1) return items[i];
    }
    return null;
  }

  function getParam(name) {
    try {
      return new URLSearchParams(window.location.search).get(name);
    } catch (e) {
      return null;
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var sidebar = document.querySelector('.app-sidebar');
    if (!sidebar) return;

    var items = Array.prototype.slice.call(sidebar.querySelectorAll('a.cat-nav-item'));
    items.forEach(function (el) { el.classList.remove('active'); });

    var page = (window.location.pathname.split('/').pop() || 'index.html');
    var target = null;

    if (page === 'catalog.html' || page === '') {
      var cat = getParam('cat');
      var discount = getParam('discount');
      if (cat) {
        target = findByHrefContains(items, 'cat=' + cat);
      } else if (discount === '1') {
        target = findByHrefContains(items, 'discount=1');
      } else {
        target = findByText(items, 'Хиты продаж');
      }
    } else if (page === 'index.html') {
      target = findByText(items, 'Собрали для вас');
    } else if (page === 'product.html' && window.PRODUCTS) {
      var id = parseInt(getParam('id'), 10);
      var p = null;
      for (var j = 0; j < window.PRODUCTS.length; j++) {
        if (window.PRODUCTS[j].id === id) { p = window.PRODUCTS[j]; break; }
      }
      if (p) target = findByHrefContains(items, 'cat=' + p.category);
    }
    // На cart.html / profile.html нет «текущей категории» — сайдбар остаётся без подсветки.

    if (target) target.classList.add('active');
  });
})();// Подсветка активного пункта в левом сайдбаре категорий — на основе текущей страницы
// и параметров ?cat=/?discount= в адресе, а не зашитая в HTML.
(function () {
  function findByHrefContains(items, needle) {
    for (var i = 0; i < items.length; i++) {
      var href = items[i].getAttribute('href');
      if (href && href.indexOf(needle) !== -1) return items[i];
    }
    return null;
  }

  function findByText(items, text) {
    for (var i = 0; i < items.length; i++) {
      if (items[i].textContent.indexOf(text) !== -1) return items[i];
    }
    return null;
  }

  function getParam(name) {
    try {
      return new URLSearchParams(window.location.search).get(name);
    } catch (e) {
      return null;
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var sidebar = document.querySelector('.app-sidebar');
    if (!sidebar) return;

    var items = Array.prototype.slice.call(sidebar.querySelectorAll('a.cat-nav-item'));
    items.forEach(function (el) { el.classList.remove('active'); });

    var page = (window.location.pathname.split('/').pop() || 'index.html');
    var target = null;

    if (page === 'catalog.html' || page === '') {
      var cat = getParam('cat');
      var discount = getParam('discount');
      if (cat) {
        target = findByHrefContains(items, 'cat=' + cat);
      } else if (discount === '1') {
        target = findByHrefContains(items, 'discount=1');
      } else {
        target = findByText(items, 'Хиты продаж');
      }
    } else if (page === 'index.html') {
      target = findByText(items, 'Собрали для вас');
    } else if (page === 'product.html' && window.PRODUCTS) {
      var id = parseInt(getParam('id'), 10);
      var p = null;
      for (var j = 0; j < window.PRODUCTS.length; j++) {
        if (window.PRODUCTS[j].id === id) { p = window.PRODUCTS[j]; break; }
      }
      if (p) target = findByHrefContains(items, 'cat=' + p.category);
    }
    // На cart.html / profile.html нет «текущей категории» — сайдбар остаётся без подсветки.

    if (target) target.classList.add('active');
  });
})();