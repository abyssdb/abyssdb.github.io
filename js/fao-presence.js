/* ================================================================
   Presencia por zona FAO — en la vista de datos extra de la ficha (.sd-view-info),
   debajo de la casilla de temperatura.
   Ubicación: js/fao-presence.js (se carga después de js/species-head-more.js).
   Datos: window.FAO_PRESENCE (public/data/fao-presence.js, lo genera
          tools/build-fao-presence.mjs a partir de OBIS y de las zonas FAO).
   Mapa: MapLibre GL + teselas de OpenFreeMap. La librería solo se descarga la primera
         vez que se abre la vista de datos extra, para no pesar en la carga de la web.
   No toca app.js: mejora cada .sd-view-info cuando aparece.
   Textos: todos salen de translations.json (claves fp*; ver fao-presence-translations.json),
           leídos con window.abyssT (i18n.js). Aquí no hay ningún texto escrito.
   Distribución: «Zonas FAO» y «Registros aislados» son dos desplegables compactos a la derecha
           de la casilla de Temperatura (misma fila, dentro de .sd-info-meta); su lista flota
           sobre el mapa y se cierra al pulsar fuera o con Esc. El mapa ocupa todo el alto restante.
   ================================================================ */
(function () {
  'use strict';

  var ML_VERSION = '4.7.1';
  var ML_JS = 'https://unpkg.com/maplibre-gl@' + ML_VERSION + '/dist/maplibre-gl.js';
  var ML_CSS = 'https://unpkg.com/maplibre-gl@' + ML_VERSION + '/dist/maplibre-gl.css';
  var OFM_TILES = 'https://tiles.openfreemap.org/planet';
  var OFM_GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';

  function mapStyle() {
    return {
      version: 8,
      sources: {
        ofm: { type: 'vector', url: OFM_TILES }
      },
      glyphs: OFM_GLYPHS,
      layers: [
        { id: 'land', type: 'background', paint: { 'background-color': '#E4E2DE' } },
        { id: 'ocean', type: 'fill', source: 'ofm', 'source-layer': 'water', paint: { 'fill-color': '#5BA8D6' } }
      ]
    };
  }

  function labelTextField() {
    var chain = window.abyssFallbackChain ? window.abyssFallbackChain(lang()) : [lang(), 'en', 'es'];
    var expr = ['coalesce'];
    chain.forEach(function (c) { expr.push(['get', 'name:' + c]); });
    expr.push(['get', 'name:latin'], ['get', 'name']);
    return expr;
  }

  /* Códigos de las zonas FAO; sus nombres están en translations.json (fpArea18 … fpArea88). */
  var AREA_CODES = [18, 21, 27, 31, 34, 37, 41, 47, 48, 51, 57, 58, 61, 67, 71, 77, 81, 87, 88];

  /* ---------- Textos (translations.json) ---------- */
  function fallbackDict() {
    var src = window.TRANSLATIONS && window.TRANSLATIONS.languages;
    if (!src) {
      try { src = JSON.parse(document.getElementById('translation-data').textContent).languages; }
      catch (e) { src = {}; }
    }
    return src;
  }
  function tr(key) {
    if (typeof window.abyssT === 'function') return window.abyssT(key);
    var src = fallbackDict(), s = (src[lang()] || {})[key];
    if (s == null) s = (src.es || {})[key];
    return s == null ? '' : String(s);
  }

  var ICON_GLOBE = '<svg class="species-meta-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/></svg>';
  var ICON_FS_ENTER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  var ICON_FS_EXIT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';

  var data = window.FAO_PRESENCE || null;
  if (!data) console.warn('[fao-presence] Falta public/data/fao-presence.js (node tools/build-fao-presence.mjs)');

  function lang() { return window.abyssLang ? window.abyssLang() : (document.documentElement.lang || 'es'); }
  function t(key, vars) {
    var s = tr('fp' + key.charAt(0).toUpperCase() + key.slice(1));
    if (vars) Object.keys(vars).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  }
  function fmt(n) {
    if (window.abyssFormatNumber) return window.abyssFormatNumber(n, lang());
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, lang() === 'en' ? ',' : '.');
  }
  function recs(n) { return fmt(n) + ' ' + t(n === 1 ? 'record' : 'records'); }
  function areaName(code) { return (AREA_CODES.indexOf(code) !== -1 && tr('fpArea' + code)) || t('unknown'); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- Geohash → caja ---------- */
  var B32 = '0123456789bcdefghjkmnpqrstuvwxyz';
  function bounds(hash) {
    var lat = [-90, 90], lon = [-180, 180], even = true;
    for (var i = 0; i < hash.length; i++) {
      var d = B32.indexOf(hash.charAt(i));
      for (var b = 4; b >= 0; b--) {
        var r = even ? lon : lat, mid = (r[0] + r[1]) / 2;
        if ((d >> b) & 1) r[0] = mid; else r[1] = mid;
        even = !even;
      }
    }
    return [lon[0], lat[0], lon[1], lat[1]];   // w, s, e, n
  }

  /* ---------- Datos de una especie ---------- */
  function prepare(entry) {
    var cells = entry.cells.map(function (c) {
      return { hash: c[0], n: c[1], fao: c[2] || 0, iso: c[3] ? 1 : 0, box: bounds(c[0]) };
    });
    function group(list) {
      var by = {};
      list.forEach(function (c) { (by[c.fao] = by[c.fao] || { code: c.fao, n: 0, cells: [] }).n += c.n; by[c.fao].cells.push(c); });
      return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.n - a.n; });
    }
    var main = cells.filter(function (c) { return !c.iso; });
    var iso = cells.filter(function (c) { return c.iso; });
    var max = cells.reduce(function (m, c) { return Math.max(m, c.n); }, 1);
    return { cells: cells, main: main, iso: iso, areas: group(main), isoAreas: group(iso), max: max };
  }

  function geojson(p) {
    var lmax = Math.log(p.max + 1);
    return {
      type: 'FeatureCollection',
      features: p.cells.map(function (c) {
        var b = c.box;
        var w = lmax ? 0.2 + 0.8 * (Math.log(c.n + 1) / lmax) : 1;
        return {
          type: 'Feature',
          properties: { n: c.n, fao: c.fao, iso: c.iso, w: w },
          geometry: { type: 'Point', coordinates: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] }
        };
      })
    };
  }

  /* Caja que abarca unas celdas; si cruzan el antimeridiano se usa 0–360. */
  function extent(cells) {
    if (!cells.length) return [[-170, -60], [170, 75]];
    function box(shift) {
      var w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
      cells.forEach(function (c) {
        var b = c.box, x0 = b[0], x1 = b[2];
        if (shift && x1 <= 0) { x0 += 360; x1 += 360; }
        w = Math.min(w, x0); e = Math.max(e, x1); s = Math.min(s, b[1]); n = Math.max(n, b[3]);
      });
      return [[w, s], [e, n]];
    }
    var a = box(false), b = box(true);
    return (b[1][0] - b[0][0]) < (a[1][0] - a[0][0]) ? b : a;
  }

  /* ---------- MapLibre bajo demanda ---------- */
  var mlPromise = null;
  function loadMapLibre() {
    if (window.maplibregl) return Promise.resolve(window.maplibregl);
    if (mlPromise) return mlPromise;
    mlPromise = new Promise(function (resolve, reject) {
      var css = document.createElement('link');
      css.rel = 'stylesheet'; css.integrity = 'sha384-MinO0mNliZ3vwppuPOUnGa+iq619pfMhLVUXfC4LHwSCvF9H+6P/KO4Q7qBOYV5V'; css.crossOrigin = 'anonymous'; css.href = ML_CSS;
      document.head.appendChild(css);
      var s = document.createElement('script');
      s.integrity = 'sha384-SYKAG6cglRMN0RVvhNeBY0r3FYKNOJtznwA0v7B5Vp9tr31xAHsZC0DqkQ/pZDmj'; s.crossOrigin = 'anonymous';
      s.src = ML_JS; s.async = true;
      s.onload = function () { window.maplibregl ? resolve(window.maplibregl) : reject(new Error('maplibregl')); };
      s.onerror = function () { mlPromise = null; reject(new Error('No se pudo cargar MapLibre')); };
      document.head.appendChild(s);
    });
    return mlPromise;
  }

  var HEAT_OPACITY = 0.9;
  var maps = [];   // { map, section }

  function addPlaceLabels(map) {
    var textField = labelTextField();
    var halo = { 'text-halo-color': 'rgba(255, 255, 255, 0.85)', 'text-halo-width': 1.4 };
    map.addLayer({
      id: 'label-city',
      type: 'symbol',
      source: 'ofm',
      'source-layer': 'place',
      minzoom: 3,
      filter: [
        'any',
        ['all', ['==', ['get', 'class'], 'city'], ['<=', ['get', 'rank'], ['+', ['zoom'], 1]]],
        ['all', ['==', ['get', 'class'], 'town'], ['>=', ['zoom'], 7]]
      ],
      layout: {
        'text-field': textField,
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 3, 10, 8, 14],
        'text-max-width': 8,
        'symbol-sort-key': ['get', 'rank']
      },
      paint: Object.assign({ 'text-color': '#2B3A44' }, halo)
    });
    map.addLayer({
      id: 'label-country',
      type: 'symbol',
      source: 'ofm',
      'source-layer': 'place',
      maxzoom: 8,
      filter: ['all', ['==', ['get', 'class'], 'country'], ['!=', ['get', 'iso_a2'], 'EH']],
      layout: {
        'text-field': textField,
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 1, 10, 4, 13, 7, 17],
        'text-transform': 'uppercase',
        'text-letter-spacing': 0.08,
        'text-max-width': 7,
        'symbol-sort-key': ['get', 'rank']
      },
      paint: Object.assign({ 'text-color': '#143246' }, halo)
    });
  }

  function createFullscreenControl(section, box, map) {
    var wrap = el('div', 'maplibregl-ctrl maplibregl-ctrl-group');
    var btn = el('button', 'fp-fs-btn');
    btn.type = 'button';
    btn.innerHTML = ICON_FS_ENTER + ICON_FS_EXIT;
    wrap.appendChild(btn);

    var overlay = null, slot = null;

    function nativeEl() {
      return document.fullscreenElement || document.webkitFullscreenElement || null;
    }
    function isFs() {
      return nativeEl() === box || !!overlay;
    }
    var lastActive = null;
    function sync() {
      var active = isFs();
      /* En pantalla completa el mapa se mueve con un dedo; en la ficha hacen falta dos (o Ctrl + rueda) */
      if (lastActive !== null && active !== lastActive && map && map.cooperativeGestures) {
        try { if (active) map.cooperativeGestures.disable(); else map.cooperativeGestures.enable(); } catch (e) { }
      }
      lastActive = active;
      var label = t(active ? 'fullscreenClose' : 'fullscreenOpen');
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.setAttribute('aria-label', label);
      btn.title = label;
      box.classList.toggle('is-fs', active);
      requestAnimationFrame(function () { if (map) map.resize(); });
    }
    function onKey(e) {
      if (e.key === 'Escape' && overlay) {
        e.preventDefault();
        e.stopPropagation();
        exitFallback();
      }
    }
    function onBackdrop(e) {
      if (e.target === overlay) exitFallback();
    }
    function enterFallback() {
      if (overlay || !box.parentNode) return;
      slot = el('div', 'fp-fs-slot');
      box.parentNode.insertBefore(slot, box);
      overlay = el('div', 'fp-fs-overlay');
      overlay.appendChild(box);
      overlay.addEventListener('click', onBackdrop);
      document.body.appendChild(overlay);
      document.addEventListener('keydown', onKey, true);
      sync();
      btn.focus({ preventScroll: true });
    }
    function exitFallback() {
      if (!overlay) return;
      document.removeEventListener('keydown', onKey, true);
      overlay.removeEventListener('click', onBackdrop);
      if (slot && slot.parentNode) slot.parentNode.replaceChild(box, slot);
      overlay.remove();
      overlay = null;
      slot = null;
      sync();
    }
    function toggle() {
      if (nativeEl() === box) {
        var exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) exit.call(document);
        return;
      }
      if (overlay) { exitFallback(); return; }
      var req = box.requestFullscreen || box.webkitRequestFullscreen;
      if (req) {
        try {
          var res = req.call(box);
          if (res && typeof res.catch === 'function') res.catch(enterFallback);
          return;
        } catch (e) { }
      }
      enterFallback();
    }

    btn.addEventListener('click', toggle);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    section._fpUpdateFsLabel = sync;

    return {
      onAdd: function () { sync(); return wrap; },
      onRemove: function () {
        document.removeEventListener('fullscreenchange', sync);
        document.removeEventListener('webkitfullscreenchange', sync);
        exitFallback();
        wrap.remove();
        delete section._fpUpdateFsLabel;
      }
    };
  }

  function initMap(section) {
    var box = section.querySelector('.fp-map');
    var p = section._fp;
    section._fpInit = true;
    loadMapLibre().then(function (ml) {
      if (!box.isConnected) return;
      var isoOn = !!(section.querySelector('.fp-switch input') && section.querySelector('.fp-switch input').checked);
      var map = new ml.Map({
        container: box,
        style: mapStyle(),
        bounds: extent(isoOn ? p.cells : (p.main.length ? p.main : p.cells)),
        fitBoundsOptions: { padding: 36, maxZoom: 4 },
        attributionControl: { compact: true },
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        maxZoom: 8,
        locale: {
          'CooperativeGesturesHandler.WindowsHelpText': t('gesture'),
          'CooperativeGesturesHandler.MacHelpText': t('gestureMac'),
          'CooperativeGesturesHandler.MobileHelpText': t('gestureMobile')
        }
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
      map.addControl(createFullscreenControl(section, box, map), 'top-right');
      section._fpMap = map;
      maps.push({ map: map, section: section });

      var loaded = false;
      map.on('error', function () {
        if (!loaded) box.classList.add('is-error');
      });

      map.on('load', function () {
        loaded = true;
        box.classList.remove('is-error');
        box.classList.add('is-ready');
        var attr = box.querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show');
        if (attr) attr.classList.remove('maplibregl-compact-show');
        if (map.getSource('fp-cells')) return;
        map.addSource('fp-cells', { type: 'geojson', data: geojson(p) });

        var main = ['==', ['get', 'iso'], 0], iso = ['==', ['get', 'iso'], 1];
        var heatColor = [
          'interpolate', ['linear'], ['heatmap-density'],
          0, 'rgba(228, 242, 250, 0)',
          0.08, 'rgba(228, 242, 250, 0.85)',
          0.3, '#3F9C7A',
          0.6, '#0D5678',
          1, '#0A1C28'
        ];
        var heatRadius = ['interpolate', ['exponential', 2], ['zoom'], 1, 6, 8, 420];

        map.addLayer({
          id: 'fp-range',
          type: 'heatmap',
          source: 'fp-cells',
          filter: main,
          paint: {
            'heatmap-weight': ['coalesce', ['get', 'w'], 0.5],
            'heatmap-intensity': 1.6,
            'heatmap-radius': heatRadius,
            'heatmap-color': heatColor,
            'heatmap-opacity': HEAT_OPACITY
          }
        });
        map.addLayer({
          id: 'fp-range-hi',
          type: 'heatmap',
          source: 'fp-cells',
          filter: ['==', ['get', 'fao'], -1],
          paint: {
            'heatmap-weight': ['coalesce', ['get', 'w'], 0.5],
            'heatmap-intensity': 1.9,
            'heatmap-radius': heatRadius,
            'heatmap-color': heatColor,
            'heatmap-opacity': 0.95
          }
        });
        map.addLayer({
          id: 'fp-hit',
          type: 'circle',
          source: 'fp-cells',
          filter: main,
          paint: { 'circle-radius': 14, 'circle-opacity': 0 }
        });

        var isoVis = section.querySelector('.fp-switch input') && section.querySelector('.fp-switch input').checked ? 'visible' : 'none';
        map.addLayer({
          id: 'fp-iso',
          type: 'circle',
          source: 'fp-cells',
          filter: iso,
          layout: { visibility: isoVis },
          paint: {
            'circle-radius': 5,
            'circle-color': '#7A8794',
            'circle-stroke-color': '#ffffff',
            'circle-stroke-width': 1.5,
            'circle-opacity': 1,
            'circle-stroke-opacity': 1
          }
        });

        addPlaceLabels(map);

        /* Etiqueta al pasar por una celda o punto aislado */
        var pop = new ml.Popup({ closeButton: false, closeOnClick: false, offset: 8, className: 'fp-pop' });
        ['fp-hit', 'fp-iso'].forEach(function (id) {
          map.on('mousemove', id, function (e) {
            var f = e.features && e.features[0];
            if (!f) return;
            map.getCanvas().style.cursor = 'pointer';
            pop.setLngLat(e.lngLat)
              .setHTML('<b>' + areaName(f.properties.fao) + '</b><span>FAO ' + (f.properties.fao || '—') + ' · ' + recs(f.properties.n) + '</span>')
              .addTo(map);
          });
          map.on('mouseleave', id, function () { map.getCanvas().style.cursor = ''; pop.remove(); });
        });
      });
    }).catch(function () {
      box.classList.add('is-error');
    });
  }

  /* Resalta las celdas de una zona (o quita el resalte con code = null). */
  function highlight(section, code, isIso) {
    var map = section._fpMap;
    if (!map || !map.getLayer('fp-range')) return;
    if (isIso) {
      map.setPaintProperty('fp-iso', 'circle-opacity', code == null ? 1 : ['case', ['==', ['get', 'fao'], code], 1, 0.2]);
      map.setPaintProperty('fp-iso', 'circle-stroke-opacity', code == null ? 1 : ['case', ['==', ['get', 'fao'], code], 1, 0.2]);
      return;
    }
    if (code == null) {
      map.setPaintProperty('fp-range', 'heatmap-opacity', HEAT_OPACITY);
      map.setFilter('fp-range-hi', ['==', ['get', 'fao'], -1]);
    } else {
      map.setPaintProperty('fp-range', 'heatmap-opacity', 0.2);
      map.setFilter('fp-range-hi', ['all', ['==', ['get', 'iso'], 0], ['==', ['get', 'fao'], code]]);
    }
  }

  function zoomTo(section, cells) {
    var map = section._fpMap;
    if (!map || !cells.length) return;
    map.fitBounds(extent(cells), { padding: 36, maxZoom: 5, duration: 700 });
  }

  function setIsolated(section, on) {
    var map = section._fpMap;
    if (!map || !map.getLayer('fp-iso')) return;
    map.setLayoutProperty('fp-iso', 'visibility', on ? 'visible' : 'none');
    var p = section._fp;
    zoomTo(section, on ? p.cells : (p.main.length ? p.main : p.cells));
  }

  /* ---------- Sección ---------- */
  /* En pantallas sin ratón no hay «pasar por encima»: al tocar una zona se queda resaltada
     (y el desplegable se cierra para ver el mapa) hasta que se elige otra o se abre un desplegable. */
  var TOUCH = !!(window.matchMedia && window.matchMedia('(hover: none)').matches);

  function clearSelection(section) {
    section.querySelectorAll('.fp-row.is-selected').forEach(function (r) { r.classList.remove('is-selected'); });
    highlight(section, null, false);
    highlight(section, null, true);
  }

  function rows(section, list, isIso) {
    var p = section._fp, total = (isIso ? p.iso : p.main).reduce(function (s, c) { return s + c.n; }, 0) || 1;
    var ul = el('ul', 'fp-list' + (isIso ? ' is-iso' : ''));
    list.forEach(function (a) {
      var li = el('li');
      var b = el('button', 'fp-row');
      b.type = 'button';
      b.title = t('zoomTo');
      b.style.setProperty('--p', (a.n / total).toFixed(4));
      b.append(el('span', 'fp-row-name', areaName(a.code)), el('span', 'fp-row-code', a.code ? 'FAO ' + a.code : '—'), el('span', 'fp-row-n', recs(a.n)));
      b.addEventListener('pointerenter', function () { highlight(section, a.code, isIso); });
      b.addEventListener('pointerleave', function () { if (!TOUCH) highlight(section, null, isIso); });
      b.addEventListener('focus', function () { highlight(section, a.code, isIso); });
      b.addEventListener('blur', function () { if (!TOUCH) highlight(section, null, isIso); });
      b.addEventListener('click', function () {
        if (isIso) {
          var input = section.querySelector('.fp-switch input');
          if (input && !input.checked) { input.checked = true; setIsolated(section, true); }
        }
        zoomTo(section, a.cells);
        if (TOUCH) {
          clearSelection(section);
          b.classList.add('is-selected');
          highlight(section, a.code, isIso);
          var acc = b.closest('.fp-acc');
          if (acc) acc.open = false;
        }
      });
      li.append(b);
      ul.append(li);
    });
    return ul;
  }

  /* Desplegable tipo casilla: la etiqueta y el número se ven siempre; la lista flota debajo de
     la fila (sobre el mapa) con scroll propio. Solo uno abierto a la vez. */
  function accordion(section, id, name, count, content, cls) {
    var d = el('details', 'fp-acc' + (cls ? ' ' + cls : ''));
    d.setAttribute('data-acc', id);
    var sum = el('summary', 'fp-acc-sum');
    var num = el('strong', 'fp-acc-count', fmt(count));
    num.append(el('i', 'fp-acc-chev'));
    sum.append(el('span', 'fp-acc-name', name), num);
    var body = el('div', 'fp-acc-body');
    body.append.apply(body, content);
    d.append(sum, body);
    d.open = section._fpOpen === id;
    d.addEventListener('toggle', function () {
      if (d.open) {
        if (TOUCH) clearSelection(section);
        section._fpOpen = id;
        document.querySelectorAll('.fp-acc[open]').forEach(function (o) { if (o !== d) o.open = false; });
      } else if (section._fpOpen === id) {
        section._fpOpen = null;
      }
    });
    return d;
  }

  function paint(section) {
    var p = section._fp;
    section.querySelector('.fp-title-text').textContent = t('title');
    var body = section.querySelector('.fp-body');
    var foot = section.querySelector('.fp-foot');
    var dock = section._fpDock;
    body.replaceChildren();
    foot.replaceChildren();
    dock.replaceChildren();

    if (!p) {
      foot.hidden = true;
      dock.hidden = true;
      body.append(el('p', 'fp-empty', data ? t('empty') : t('missing')));
      return;
    }
    foot.hidden = false;
    dock.hidden = false;

    var sw = section.querySelector('.fp-switch');
    if (sw) sw.querySelector('.fp-switch-label').textContent =
      t('toggle', { n: fmt(p.iso.length), cells: t(p.iso.length === 1 ? 'cell' : 'cells') });

    /* Leyenda: siempre visible, justo debajo del mapa */
    var legend = el('div', 'fp-legend');
    legend.append(el('span', null, t('few')), el('i', 'fp-legend-bar'), el('span', null, t('many')));
    foot.append(legend);

    dock.append(accordion(section, 'zones', t('zones'), p.areas.length, [rows(section, p.areas, false)]));
    if (p.iso.length) {
      dock.append(accordion(section, 'iso', t('isoTitle'), p.iso.length,
        [el('p', 'fp-iso-note', t('isoNote')), rows(section, p.isoAreas, true)], 'is-iso'));
    }
  }

  /* Se cierran al pulsar fuera o con Esc (antes de que Esc «vuelva atrás» en app.js). */
  document.addEventListener('pointerdown', function (e) {
    document.querySelectorAll('.fp-acc[open]').forEach(function (d) { if (!d.contains(e.target)) d.open = false; });
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var d = document.querySelector('.fp-acc[open]');
    if (!d) return;
    d.open = false;
    e.preventDefault();
    e.stopPropagation();
    var sum = d.querySelector('summary');
    if (sum) sum.focus({ preventScroll: true });
  }, true);

  function build(view) {
    var copy = view.closest('.species-detail-copy');
    var latinEl = copy && copy.querySelector('.species-detail-latin');
    /* El texto del nombre puede estar a medias del efecto «scramble» (cambio de idioma):
       se lee del atributo title, que app.js rellena con el nombre completo y nadie anima. */
    var latin = latinEl ? (latinEl.getAttribute('title') || latinEl.textContent).trim().toLowerCase() : '';
    var entry = data && data.species && data.species[latin];
    var p = entry && entry.cells && entry.cells.length ? prepare(entry) : null;

    var section = el('section', 'fp');
    section._fp = p;
    section._fpOpen = null;
    var head = el('div', 'fp-head');
    var title = el('span', 'fp-title');
    title.innerHTML = ICON_GLOBE;
    title.append(el('b', 'fp-title-text'));
    head.append(title);

    if (p && p.iso.length) {
      var label = el('label', 'fp-switch');
      var input = el('input');
      input.type = 'checkbox';
      input.checked = true;
      input.addEventListener('change', function () { setIsolated(section, input.checked); });
      label.append(input, el('span', 'fp-knob'), el('span', 'fp-switch-label'));
      head.append(label);
    }
    section.append(head);

    if (p) {
      var box = el('div', 'fp-map');
      box.append(el('div', 'fp-map-msg', t('mapError')));
      section.append(box);
      /* El mapa se crea cuando la vista se ve por primera vez (antes mide 0 × 0). */
      if (window.ResizeObserver) {
        var fpQueued = false;
        var ro = new ResizeObserver(function () {
          if (fpQueued) return;
          fpQueued = true;
          requestAnimationFrame(function () {
            fpQueued = false;
            if (!box.isConnected) { ro.disconnect(); return; }
            if (box.clientWidth > 0 && box.clientHeight > 0) {
              if (!section._fpInit) initMap(section);
              else if (section._fpMap) section._fpMap.resize();
            }
          });
        });
        ro.observe(box);
      } else {
        initMap(section);
      }
    }
    /* Los desplegables van en la fila de la casilla de Temperatura, a su derecha */
    var anchor = view.querySelector(':scope > .sd-info-meta') || section;
    anchor.classList.add('fp-anchor');
    var dock = el('div', 'fp-dock');
    anchor.append(dock);
    section._fpDock = dock;
    section.append(el('div', 'fp-foot'), el('div', 'fp-body'));
    paint(section);
    view.append(section);
  }

  /* ---------- Detecta cada vista nueva ---------- */
  var queued = false;
  function scan() {
    queued = false;
    document.querySelectorAll('.sd-view-info').forEach(function (view) {
      if (!view.querySelector(':scope > .fp')) build(view);
    });
    /* Libera los mapas de fichas que ya no están en la página */
    maps = maps.filter(function (m) {
      if (m.section.isConnected) return true;
      try { m.map.remove(); } catch (e) { }
      return false;
    });
  }
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(scan);
  }

  new MutationObserver(function (records) {
    if (records.some(function (r) { return !(r.target.closest && r.target.closest('.fp')); })) schedule();
  }).observe(document.getElementById('stageBody') || document.body, { childList: true, subtree: true });

  window.addEventListener('abyss:languagechange', function () {
    document.querySelectorAll('.fp').forEach(function (section) {
      paint(section);
      if (section._fpUpdateFsLabel) section._fpUpdateFsLabel();
      var map = section._fpMap;
      if (map && map.getLayer('label-country')) {
        var tf = labelTextField();
        map.setLayoutProperty('label-country', 'text-field', tf);
        map.setLayoutProperty('label-city', 'text-field', tf);
      }
    });
  });
  schedule();
})();
