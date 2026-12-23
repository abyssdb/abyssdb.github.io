/* Prepara los datos antes de js/i18n.js:
   1) Une public/data/languages.js + public/data/locales/*.js (+ *.content.js opcional)
      y public/data/timeline.js en window.TRANSLATIONS y en el
      <script type="application/json" id="translation-data"> que lee i18n.js.
   2) Aplica overlays opcionales de especies (content.<lang>.species) sobre window.ABYSS_DATA.species.
   3) Construye en el HTML los puntos y las tarjetas de la línea temporal. */
(function () {
  'use strict';

  var tl = window.TIMELINE_DATA || { ui: {}, events: [] };

  function pruneEmptyContent(value) {
    if (typeof value === 'string') return value.trim() ? value : undefined;
    if (Array.isArray(value)) {
      var arr = [];
      for (var i = 0; i < value.length; i++) {
        var cleanedItem = pruneEmptyContent(value[i]);
        if (cleanedItem !== undefined) arr.push(cleanedItem);
      }
      return arr.length ? arr : undefined;
    }
    if (value && typeof value === 'object') {
      var out = {};
      var has = false;
      Object.keys(value).forEach(function (k) {
        if (k.charAt(0) === '_') return;
        var cleanedVal = pruneEmptyContent(value[k]);
        if (cleanedVal !== undefined) { out[k] = cleanedVal; has = true; }
      });
      return has ? out : undefined;
    }
    return (value === undefined || value === null) ? undefined : value;
  }

  // ---- 0) Ensamblado en memoria desde languages.js + locales/*.js ----
  var reg = window.ABYSS_LANGUAGES || {};
  var rawLocales = window.ABYSS_LOCALES || {};
  var rawContent = window.ABYSS_LOCALE_CONTENT || {};

  var base = {
    defaultLanguage: reg.defaultLanguage || 'es',
    fallbackLanguage: reg.fallbackLanguage || 'en',
    xDefaultLanguage: reg.xDefaultLanguage || reg.fallbackLanguage || 'en',
    languageMeta: {},
    languages: {},
    content: {}
  };

  if (Array.isArray(reg.languages)) {
    reg.languages.forEach(function (meta) {
      if (!meta || !meta.code) return;
      base.languageMeta[meta.code] = meta;
    });
  }

  Object.keys(rawLocales).forEach(function (lg) {
    if (rawLocales[lg] && typeof rawLocales[lg] === 'object') {
      base.languages[lg] = Object.assign({}, rawLocales[lg]);
    }
  });

  Object.keys(rawContent).forEach(function (lg) {
    var cleaned = pruneEmptyContent(rawContent[lg]);
    if (cleaned) base.content[lg] = cleaned;
  });

  // Compatibilidad por si algún script externo lee window.TRANSLATIONS
  window.TRANSLATIONS = base;

  var langs = base.languages;
  var langCodes = Object.keys(langs);
  if (!langCodes.length) {
    console.error('[data-loader] No hay idiomas cargados en public/data/locales/*.js.');
  }

  // Asegura metadatos mínimos para cualquier idioma definido aunque no tenga entrada en languageMeta
  langCodes.forEach(function (lg) {
    var existing = base.languageMeta[lg];
    var upper = lg.split('-')[0].toUpperCase();
    if (!existing) {
      base.languageMeta[lg] = {
        code: lg,
        name: (langs[lg] && langs[lg].languageNativeName) || upper,
        shortCode: upper,
        locale: lg === 'en' ? 'en_US' : (lg === 'es' ? 'es_ES' : lg + '_' + upper),
        intl: lg,
        fallback: base.fallbackLanguage || base.defaultLanguage || 'en',
        match: ['^' + lg.split('-')[0] + '\\b'],
        dateFormat: lg === 'en' ? 'mdy' : 'dmy',
        thousandsSep: lg === 'en' ? ',' : '.',
        percentSpace: lg !== 'en'
      };
    } else if (!existing.code) {
      existing.code = lg;
    }
    if (!langs[lg].languageToggleCode) {
      langs[lg].languageToggleCode = base.languageMeta[lg].shortCode || upper;
    }
    if (!langs[lg].languageToggleTitle && langs[lg].languageSelectorLabel) {
      langs[lg].languageToggleTitle = langs[lg].languageSelectorLabel;
    }
    if (!langs[lg].pageTitle) langs[lg].pageTitle = 'ABYSSDB';
  });

  // ---- 1) Overlays opcionales de contenido por idioma (locales/<lang>.content.js) ----
  var content = base.content;
  var speciesList = (window.ABYSS_DATA && Array.isArray(window.ABYSS_DATA.species)) ? window.ABYSS_DATA.species : [];
  if (speciesList.length && Object.keys(content).length) {
    var speciesById = {};
    var speciesByLatin = {};
    speciesList.forEach(function (sp) {
      if (sp.id) speciesById[String(sp.id).trim()] = sp;
      if (sp.latin) speciesByLatin[String(sp.latin).trim().toLowerCase()] = sp;
    });
    Object.keys(content).forEach(function (lg) {
      var spMap = content[lg] && content[lg].species;
      if (!spMap) return;
      Object.keys(spMap).forEach(function (key) {
        var tr = spMap[key];
        if (!tr || typeof tr !== 'object') return;
        var target = speciesById[key] || speciesByLatin[key.toLowerCase()];
        if (!target) return;
        target.i18n = target.i18n || {};
        target.i18n[lg] = Object.assign({}, target.i18n[lg] || {}, tr);
        var mapFields = {
          name: 'name_' + lg,
          notes: 'notes_' + lg,
          habitat: 'habitat_' + lg,
          diet: 'diet_' + lg,
          distribution: 'distribucion_' + lg,
          range: 'range_' + lg,
          temperature: 'temperature_' + lg,
          depth: 'depth_' + lg,
          status: 'status_' + lg
        };
        Object.keys(mapFields).forEach(function (srcKey) {
          var v = tr[srcKey];
          if (v != null && String(v).trim() !== '' && !target[mapFields[srcKey]]) {
            target[mapFields[srcKey]] = v;
          }
        });
      });
    });
  }

  // ---- 2) Traducciones de timeline unificadas (incluye overlays de content.<lang>.timeline) ----
  Object.keys(content).forEach(function (lg) {
    var tlOverlay = content[lg] && content[lg].timeline;
    if (!tlOverlay) return;
    if (tlOverlay.ui) {
      tl.ui = tl.ui || {};
      tl.ui[lg] = Object.assign({}, tl.ui[lg] || {}, tlOverlay.ui);
    }
    if (tlOverlay.events) {
      Object.keys(tlOverlay.events).forEach(function (idxStr) {
        var idx = Number(idxStr);
        var ev = tl.events[idx];
        var patch = tlOverlay.events[idxStr];
        if (ev && patch && (patch.title || patch.text)) {
          ev[lg] = Object.assign({}, ev[lg] || {}, patch);
        }
      });
    }
  });

  Object.keys(tl.ui || {}).forEach(function (lg) {
    if (!langs[lg]) return;
    Object.keys(tl.ui[lg]).forEach(function (k) {
      if (tl.ui[lg][k] && !(k in langs[lg])) langs[lg][k] = tl.ui[lg][k];
    });
  });

  var def = base.defaultLanguage || 'es';
  var fb = base.fallbackLanguage || 'en';
  tl.events.forEach(function (ev, i) {
    var n = i + 1;
    Object.keys(langs).forEach(function (lg) {
      var meta = base.languageMeta[lg] || {};
      var t = ev[lg] || (meta.fallback && ev[meta.fallback]) || ev[fb] || ev[def] || ev.es || ev.en;
      if (!t) return;
      if (!(('tl' + n + 'Title') in langs[lg])) langs[lg]['tl' + n + 'Title'] = t.title;
      if (!(('tl' + n + 'Text') in langs[lg])) langs[lg]['tl' + n + 'Text'] = t.text;
    });
  });

  var node = document.createElement('script');
  node.type = 'application/json';
  node.id = 'translation-data';
  node.textContent = JSON.stringify(base);
  document.head.appendChild(node);

  // ---- 3) Línea temporal en el HTML ----
  var track = document.querySelector('#tline .tline-track');
  var stage = document.querySelector('#tline .tline-stage');
  if (!track || !stage) return;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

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
    var n = i + 1, t = ev[def] || ev.es || ev.en || {};
    return '<article class="tline-item" data-year="' + ev.year + '" aria-hidden="true">' +
      '<h3 data-i18n="tl' + n + 'Title">' + esc(t.title || '') + '</h3>' +
      '<p data-i18n="tl' + n + 'Text">' + esc(t.text || '') + '</p></article>';
  }).join(''));
})();
