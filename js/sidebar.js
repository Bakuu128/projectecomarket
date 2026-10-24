// Подсветка активного пункта в левом меню категорий (и в мобильной ленте) по адресу страницы.
// Пункт активен, если его список категорий data-cat совпадает с ?cat= (порядок не важен).
(function () {
  function getParam(name) {
    try { return new URLSearchParams(window.location.search).get(name); } catch (e) { return null; }
  }
  function norm(list) { return (list || '').split(',').filter(Boolean).sort().join(','); }

  document.addEventListener('DOMContentLoaded', function () {
    var items = Array.prototype.slice.call(document.querySelectorAll('.cat-nav-item[data-cat], .cat-chip[data-cat]'));
    items.forEach(function (el) { el.classList.remove('active'); });

    var page = (window.location.pathname.split('/').pop() || 'index.html');
    var want = null;

    if (page === 'catalog.html') {
      var cat = getParam('cat');
      if (cat) want = norm(cat);
    } else if (page === 'index.html') {
      want = norm('vegetables,fruits');
    } else if (page === 'product.html' && window.PRODUCTS) {
      var id = parseInt(getParam('id'), 10);
      var p = window.PRODUCTS.filter(function (x) { return x.id === id; })[0];
      if (p) want = p.category;
    }
    if (!want) return;

    var exact = items.filter(function (el) { return norm(el.getAttribute('data-cat')) === want; });
    // для товара/одиночной категории ищем пункт, в список которого она входит
    if (!exact.length) exact = items.filter(function (el) { return el.getAttribute('data-cat').split(',').indexOf(want) !== -1; });
    exact.forEach(function (el) { el.classList.add('active'); });
    var chip = document.querySelector('.cat-chip.active');
    if (chip && chip.scrollIntoView) { try { chip.parentNode.scrollLeft = chip.offsetLeft - 16; } catch (e) {} }
  });
})();
