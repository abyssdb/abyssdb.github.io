/* Prepara los datos antes de js/i18n.js:
   1) Une public/data/translations.js + public/data/timeline.js y crea el
      <script type="application/json" id="translation-data"> que lee i18n.js.
   2) Construye en el HTML los puntos y las tarjetas de la línea temporal. */
(function () {
  'use strict';

  var base = window.TRANSLATIONS;
  var tl = window.TIMELINE_DATA || { ui: {}, events: [] };

  if (!base) {
    console.error('[data-loader] Falta window.TRANSLATIONS: comprueba que public/data/translations.js es el archivo nuevo y se carga antes que data-loader.js.');
    base = { defaultLanguage: 'es', languages: {} };
  } else if (!base.languages) {
    // Admite también el formato { es: {...}, en: {...} }
    base = { defaultLanguage: base.defaultLanguage || 'es', languages: base };
    delete base.languages.defaultLanguage;
  }
  var langs = base.languages;
  if (!Object.keys(langs).length) {
    console.error('[data-loader] translations.js no contiene idiomas (es / en).');
  }
  // Red de seguridad: nunca dejar el título de la pestaña sin valor
  Object.keys(langs).forEach(function (lg) {
    if (!langs[lg].pageTitle) langs[lg].pageTitle = 'ABYSSDB';
  });

  // ---- 1) Traducciones unificadas ----
  Object.keys(tl.ui || {}).forEach(function (lg) {
    langs[lg] = langs[lg] || {};
    Object.keys(tl.ui[lg]).forEach(function (k) { langs[lg][k] = tl.ui[lg][k]; });
  });
  tl.events.forEach(function (ev, i) {
    var n = i + 1;
    Object.keys(langs).forEach(function (lg) {
      var t = ev[lg] || ev[base.defaultLanguage];
      if (!t) return;
      langs[lg]['tl' + n + 'Title'] = t.title;
      langs[lg]['tl' + n + 'Text'] = t.text;
    });
  });

  var node = document.createElement('script');
  node.type = 'application/json';
  node.id = 'translation-data';
  node.textContent = JSON.stringify(base);
  document.head.appendChild(node);

  // ---- 2) Línea temporal en el HTML ----
  var track = document.querySelector('#tline .tline-track');
  var stage = document.querySelector('#tline .tline-stage');
  if (!track || !stage) return;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  var def = base.defaultLanguage;

  var seen = {};
  var years = [];
  tl.events.forEach(function (ev) {
    if (!seen[ev.year]) { seen[ev.year] = true; years.push(ev.year); }
  });
  years.sort(function (a, b) { return a - b; });

  track.insertAdjacentHTML('beforeend', years.map(function (y) {
    return '<button type="button" class="tline-dot"><i aria-hidden="true"></i><span class="tline-year">' + y + '</span></button>';
  }).join(''));

  stage.insertAdjacentHTML('beforeend', tl.events.map(function (ev, i) {
    var n = i + 1, t = ev[def] || {};
    return '<article class="tline-item" data-year="' + ev.year + '" aria-hidden="true">' +
      '<h3 data-i18n="tl' + n + 'Title">' + esc(t.title || '') + '</h3>' +
      '<p data-i18n="tl' + n + 'Text">' + esc(t.text || '') + '</p></article>';
  }).join(''));
})();
