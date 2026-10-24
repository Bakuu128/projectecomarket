// js/common.js — общие мелочи для всех страниц: поиск в шапке и бейдж корзины в мобильном меню.
(function () {
  function page() { return (window.location.pathname.split('/').pop() || 'index.html'); }

  function getQ() {
    var m = /[?&]q=([^&]*)/.exec(window.location.search);
    if (!m) return '';
    try { return decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { return ''; }
  }

  document.addEventListener('DOMContentLoaded', function () {
    // Поиск: Enter ведёт в каталог с ?q=… (на самой странице каталога фильтрует catalog.js)
    var input = document.querySelector('.search-bar input');
    if (input) {
      input.setAttribute('placeholder', 'Поиск товаров…');
      input.setAttribute('type', 'search');
      if (page() === 'catalog.html') input.value = getQ();
      input.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var q = input.value.trim();
        if (page() !== 'catalog.html') {
          window.location.href = 'catalog.html' + (q ? '?q=' + encodeURIComponent(q) : '');
        }
      });
    }

    // Бейдж количества товаров на иконке корзины в нижнем мобильном меню
    var cartItems = document.querySelectorAll('.mobile-bottom-nav a[href="cart.html"]');
    for (var i = 0; i < cartItems.length; i++) {
      if (!cartItems[i].querySelector('.mobile-nav-badge')) {
        var b = document.createElement('span');
        b.className = 'mobile-nav-badge';
        b.style.display = 'none';
        cartItems[i].appendChild(b);
      }
    }
    if (window.EcoCart) window.EcoCart.updateBadges();
  });
})();
