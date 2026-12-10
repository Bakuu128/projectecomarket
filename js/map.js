// js/map.js — общая подложка карты и поиск адреса (главная страница и оформление заказа).
(function () {
  function webgl() {
    try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
    catch (e) { return false; }
  }

  // Основная подложка — OpenFreeMap (без ключа). Запасная — тайлы OpenStreetMap:
  // они требуют заголовок Referer, поэтому работают только при открытии через сервер.
  function addTiles(map) {
    if (L.maplibreGL && window.maplibregl && webgl()) {
      L.maplibreGL({
        style: 'https://tiles.openfreemap.org/styles/liberty',
        attribution: '© OpenFreeMap, OpenMapTiles, OpenStreetMap'
      }).addTo(map);
    } else {
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '© OpenStreetMap', referrerPolicy: 'strict-origin-when-cross-origin'
      }).addTo(map);
    }
  }

  // Квартира, подъезд, этаж и сокращения мешают поиску — убираем их из запроса
  function geocode(address) {
    var q = address
      .replace(/(^|[\s,])(кв\.?|квартира|подъезд|этаж)\s*\d+/gi, '$1')
      .replace(/(^|[\s,])(г\.|д\.)\s*/gi, '$1')
      .replace(/[\s,]+$/, '');
    if (!/москв/i.test(q)) q = 'Москва, ' + q;
    return fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q))
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (res) { return res.length ? [parseFloat(res[0].lat), parseFloat(res[0].lon)] : null; });
  }

  // Виджет на главной
  var DEMO = 'ул. Большая Дмитровка, 12с1', DEMO_POINT = [55.7640, 37.6130];
  var mini, marker, last = null;

  function showAddress(address) {
    var el = document.getElementById('home-map');
    if (!el || !window.L || address === last) return;
    last = address;
    if (!mini) {
      mini = L.map(el, { zoomControl: false, scrollWheelZoom: false }).setView(DEMO_POINT, 14);
      mini.attributionControl.setPrefix(false);
      addTiles(mini);
      marker = L.marker(DEMO_POINT);
    }
    function place(p) {
      if (address !== last) return;   // пока искали, адрес уже сменили
      if (p) { marker.setLatLng(p).addTo(mini); mini.setView(p, 15); }
      else { marker.remove(); mini.setView([55.7558, 37.6173], 10); }
    }
    if (address === DEMO) place(DEMO_POINT);
    else geocode(address).then(place).catch(function () { place(null); });
  }

  window.EcoMap = { addTiles: addTiles, geocode: geocode, showAddress: showAddress };
})();
