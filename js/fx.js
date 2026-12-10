// js/fx.js — анимации: появление, наклон карточек за курсором, слайдер, снег, баннер категории.
(function () {
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CARDS = '.pcard, .product-card, .promo-tile';

  function stagger() {
    document.querySelectorAll('.cat-nav-item, .cat-chip, ' + CARDS).forEach(function (el) {
      el.style.setProperty('--i', Math.min(Array.prototype.indexOf.call(el.parentNode.children, el), 12));
    });
  }

  var current = null;
  function reset() { if (current) current.classList.remove('fx-tilt'); current = null; }
  document.addEventListener('pointermove', function (e) {
    if (calm || e.pointerType === 'touch') return;
    var card = e.target.closest && e.target.closest(CARDS);
    if (card !== current) { reset(); current = card; }
    if (!card) return;
    var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--rx', ((0.5 - y) * 9) + 'deg');
    card.style.setProperty('--ry', ((x - 0.5) * 9) + 'deg');
    card.style.setProperty('--mx', (x * 100) + '%');
    card.style.setProperty('--my', (y * 100) + '%');
    card.classList.add('fx-tilt');
  });
  document.documentElement.addEventListener('pointerleave', reset);

  function slider() {
    var box = document.querySelector('.slider'); if (!box) return;
    var track = box.querySelector('.slider__track'), slides = track.children, n = slides.length, i = 0, timer, startX = null;
    var dots = document.createElement('div'); dots.className = 'slider__dots'; box.appendChild(dots);
    function go(k) {
      i = (k + n) % n;
      track.style.transform = 'translateX(' + (-100 * i) + '%)';
      for (var j = 0; j < n; j++) {
        slides[j].classList.toggle('is-active', j === i);
        slides[j].inert = j !== i;
        dots.children[j].classList.toggle('on', j === i);
      }
    }
    function button(parent, cls, text, label, fn) {
      var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text;
      b.setAttribute('aria-label', label); b.onclick = function () { fn(); play(); }; parent.appendChild(b); return b;
    }
    function stop() { clearInterval(timer); }
    function play() { stop(); if (!calm) timer = setInterval(function () { if (!document.hidden) go(i + 1); }, 6000); }
    Array.prototype.forEach.call(slides, function (_, j) { button(dots, '', '', 'Слайд ' + (j + 1), function () { go(j); }); });
    button(box, 'slider__btn', '‹', 'Назад', function () { go(i - 1); }).style.left = '8px';
    button(box, 'slider__btn', '›', 'Вперёд', function () { go(i + 1); }).style.right = '8px';
    box.addEventListener('mouseenter', stop);
    box.addEventListener('mouseleave', play);
    box.addEventListener('touchstart', function (e) { startX = e.touches[0].clientX; stop(); }, { passive: true });
    box.addEventListener('touchend', function (e) {
      var d = e.changedTouches[0].clientX - startX;
      if (Math.abs(d) > 40) go(i + (d < 0 ? 1 : -1));
      play();
    });
    go(0); play();
  }

  function snow() {
    if (calm || !/(index\.html|\/)$|christmas/.test(location.pathname + location.search)) return;
    for (var k = 0; k < 18; k++) {
      var f = document.createElement('span'); f.className = 'fx-snow'; f.textContent = '❄';
      f.style.cssText = 'left:' + Math.random() * 98 + 'vw;font-size:' + (8 + Math.random() * 10) + 'px;animation-duration:' + (9 + Math.random() * 10) + 's;animation-delay:-' + Math.random() * 15 + 's';
      document.body.appendChild(f);
    }
  }

  function categoryBanner() {
    if (!/[?&]cat=christmas(&|$)/.test(location.search)) return;
    var main = document.querySelector('.app-main'); if (!main) return;
    var b = document.createElement('div'); b.className = 'cat-banner';
    b.innerHTML = '<h2>Продукты к рождественскому столу</h2>';
    main.insertBefore(b, main.firstChild);
  }

  document.addEventListener('DOMContentLoaded', function () {
    categoryBanner(); slider(); snow(); stagger();
    new MutationObserver(stagger).observe(document.body, { childList: true, subtree: true });
  });
})();
