// js/delivery.js — карта доставки, проверка зоны и расчёт времени доставки.
(function () {
  var STORE = [55.7558, 37.6173];   // координаты склада (должны совпадать с STORE_LAT/STORE_LNG в app.py)
  var RADIUS_KM = 7;                // радиус зоны доставки (как ZONE_RADIUS_KM в app.py)
  var PREP_MIN = 15;                // сборка заказа, мин
  var BUFFER_MIN = 5;               // запас времени, мин
  var $ = window.EcoUtils.byId;
  var map, marker, foundByText = false;

  var state = window.EcoDelivery = { lat: null, lng: null, inZone: false, minutes: null };

  function haversine(a, b) {
    var R = 6371, rad = Math.PI / 180;
    var dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  function show(text, warn) {
    var el = $('co-eta');
    el.textContent = text;
    el.className = 'co-note' + (warn ? ' co-note--warn' : '');
  }

  // Время в пути: OSRM (публичный сервер), при ошибке — запасной расчёт по расстоянию
  function roadMinutes(lat, lng) {
    var url = 'https://router.project-osrm.org/route/v1/driving/' +
      STORE[1] + ',' + STORE[0] + ';' + lng + ',' + lat + '?overview=false';
    return fetch(url)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.routes || !d.routes.length) throw new Error('no route');
        return Math.ceil(d.routes[0].duration / 60);
      })
      .catch(function () {
        return Math.ceil(haversine(STORE, [lat, lng]) * 1.3 / 25 * 60);
      });
  }

  function setPoint(lat, lng) {
    foundByText = false;
    state.lat = lat;
    state.lng = lng;
    if (marker) marker.setLatLng([lat, lng]);
    else marker = L.marker([lat, lng]).addTo(map);

    state.inZone = haversine(STORE, [lat, lng]) <= RADIUS_KM;
    if (!state.inZone) {
      state.minutes = null;
      $('co-eta-sub').textContent = 'Адрес вне зоны доставки';
      show('Этот адрес вне зоны доставки (радиус ' + RADIUS_KM + ' км). Выберите самовывоз или другой адрес.', true);
      return;
    }

    show('Считаем время доставки…');
    roadMinutes(lat, lng).then(function (road) {
      if (state.lat !== lat || state.lng !== lng) return;
      var total = PREP_MIN + road + BUFFER_MIN;
      state.minutes = total;
      var text = total + '–' + (total + 10) + ' минут';
      $('co-eta-sub').textContent = 'Расчётное время: ' + text;
      show('✓ Доставим за ' + text + ' (сборка ' + PREP_MIN + ' мин + дорога ' + road + ' мин + запас ' + BUFFER_MIN + ' мин)');
    });
  }

  function geocode() {
    var q = $('co-address').value.trim();
    if (q.length < 6) { show('Введите адрес полностью', true); return; }
    show('Ищем адрес…');
    window.EcoMap.geocode(q)
      .then(function (p) {
        if ($('co-address').value.trim() !== q) return;   // адрес уже изменили
        if (!p) { show('Адрес не найден. Уточните его или кликните по карте.', true); return; }
        map.setView(p, 15);
        setPoint(p[0], p[1]);
        foundByText = true;
      })
      .catch(function () { show('Не удалось найти адрес. Кликните по карте.', true); });
  }

  // Текст адреса изменили после поиска — старая точка больше не годится
  function resetFound() {
    if (!foundByText) return;
    foundByText = false;
    state.lat = state.lng = state.minutes = null;
    state.inZone = false;
    if (marker) { marker.remove(); marker = null; }
    $('co-eta-sub').textContent = 'Укажите адрес на карте';
    show('Адрес изменён. Нажмите «Найти на карте» ещё раз.');
  }

  document.addEventListener('DOMContentLoaded', function () {
    map = L.map('co-map').setView(STORE, 11);
    window.EcoMap.addTiles(map);
    L.marker(STORE).addTo(map).bindTooltip('Склад ЭкоМаркет');
    L.circle(STORE, { radius: RADIUS_KM * 1000, color: '#2e7d32', fillOpacity: 0.08 }).addTo(map);

    map.on('click', function (e) { setPoint(e.latlng.lat, e.latlng.lng); });
    $('co-find').addEventListener('click', geocode);
    $('co-address').addEventListener('input', resetFound);
    $('co-address').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); geocode(); }
    });

    // Карта лежит в скрытом блоке — пересчитываем размер, когда блок появляется
    var fix = function () { setTimeout(function () { map.invalidateSize(); }, 200); };
    document.addEventListener('ecocart:change', fix);
    document.addEventListener('ecoauth:ready', fix);
    var radios = document.querySelectorAll('input[name="delivery_type"]');
    for (var i = 0; i < radios.length; i++) radios[i].addEventListener('change', fix);
    fix();
    setTimeout(fix, 800);
  });
})();
