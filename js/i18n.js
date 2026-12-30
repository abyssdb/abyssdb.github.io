(function () {
  'use strict';

  var dataEl = document.getElementById('translation-data');
  var dictionaries;
  try {
    dictionaries = JSON.parse(dataEl.textContent);
  } catch (error) {
    console.error('[i18n] No se pudo leer #translation-data', error);
    return;
  }

  var langsMap = dictionaries.languages || {};
  var metaMap = dictionaries.languageMeta || {};
  var langCodes = Object.keys(metaMap).filter(function (c) { return !!langsMap[c]; });
  Object.keys(langsMap).forEach(function (c) {
    if (langCodes.indexOf(c) === -1) langCodes.push(c);
  });

  var defaultLang = (dictionaries.defaultLanguage && langsMap[dictionaries.defaultLanguage])
    ? dictionaries.defaultLanguage
    : (langCodes[0] || 'es');
  var fallbackLang = (dictionaries.fallbackLanguage && langsMap[dictionaries.fallbackLanguage])
    ? dictionaries.fallbackLanguage
    : (langsMap.en ? 'en' : defaultLang);

  function metaOf(code) {
    var c = (code && langsMap[code]) ? code : currentLanguage;
    return metaMap[c] || {
      code: c,
      name: (c || '').toUpperCase(),
      shortCode: (c || '').split('-')[0].toUpperCase(),
      locale: c,
      intl: c,
      fallback: fallbackLang,
      dateFormat: c === 'en' ? 'mdy' : 'dmy',
      thousandsSep: c === 'en' ? ',' : '.',
      percentSpace: c !== 'en'
    };
  }

  var chainCache = {};
  function fallbackChain(code) {
    var c = (code && langsMap[code]) ? code : currentLanguage;
    if (chainCache[c]) return chainCache[c];
    var out = [];
    function push(x) {
      if (x && langsMap[x] && out.indexOf(x) === -1) out.push(x);
    }
    push(c);
    var m = metaMap[c];
    if (m && m.fallback) push(m.fallback);
    push(fallbackLang);
    push(defaultLang);
    push('en');
    push('es');
    langCodes.forEach(push);
    chainCache[c] = out;
    return out;
  }

  var toggle = document.getElementById('languageToggle');
  var searchShell = document.getElementById('searchShell');
  var currentLanguage = defaultLang;

  /* Raíz del sitio (la carpeta que contiene js/ y public/). Las páginas estáticas viven en
     /en/…, /especies/…, etc., así que las rutas relativas no pueden resolverse contra la URL
     de la página: se resuelven contra la ubicación de este script. */
  var ownScript = document.currentScript;
  var siteRoot;
  try {
    siteRoot = new URL('../', ownScript && ownScript.src ? ownScript.src : window.location.href).href;
  } catch (error) { siteRoot = ''; }
  window.ABYSS_ROOT = siteRoot;
  window.abyssAsset = function (path) {
    var p = String(path == null ? '' : path).trim();
    if (!p || !siteRoot || /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(p)) return p;
    try { return new URL(p.replace(/^\.\//, ''), siteRoot).href; } catch (error) { return p; }
  };

  function detectBrowserLanguage() {
    var navList = (navigator.languages && navigator.languages.length)
      ? navigator.languages
      : [navigator.language || ''];
    for (var i = 0; i < navList.length; i++) {
      var cand = String(navList[i] || '').trim();
      if (!cand) continue;
      for (var j = 0; j < langCodes.length; j++) {
        var code = langCodes[j];
        var m = metaOf(code);
        var patterns = Array.isArray(m.match) && m.match.length ? m.match : ['^' + code.split('-')[0] + '\\b'];
        for (var k = 0; k < patterns.length; k++) {
          try {
            if (new RegExp(patterns[k], 'i').test(cand)) return code;
          } catch (e) { }
        }
      }
    }
    return fallbackLang;
  }

  try {
    var savedLanguage = window.localStorage.getItem('abyssal-language');
    if (savedLanguage && langsMap[savedLanguage]) currentLanguage = savedLanguage;
    else currentLanguage = detectBrowserLanguage();
  } catch (error) { }

  /* Las páginas generadas por build-seo (/en/…, /especies/…) declaran su idioma en
     <meta name="abyss-route" data-lang>. Manda el de la URL, no el guardado en el navegador. */
  var routeMeta = document.querySelector('meta[name="abyss-route"]');
  var routeLanguage = routeMeta ? routeMeta.getAttribute('data-lang') : '';
  if (routeLanguage && langsMap[routeLanguage]) currentLanguage = routeLanguage;

  /* ── Efecto scramble: caracteres aleatorios parpadean hasta que cada letra
        cristaliza en su posición final de forma aleatoria ── */
  var SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&';
  var SCRAMBLE_LEN = SCRAMBLE_CHARS.length;
  var FRAME_MS = 40;                      /* ~25 fps */
  var reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* Un único bucle requestAnimationFrame para TODOS los textos que se animan. */
  var active = new Map();                 /* nodo -> estado */
  var rafId = 0;
  var lastFrame = 0;

  /* Acepta un elemento o un nodo de texto. */
  function setText(target, value) {
    if (target.nodeType === 3) { if (target.nodeValue !== value) target.nodeValue = value; return; }
    var first = target.firstChild;
    if (first && first.nodeType === 3 && first === target.lastChild) {
      if (first.nodeValue !== value) first.nodeValue = value;
    } else {
      target.textContent = value;
    }
  }

  function frame(now) {
    rafId = 0;
    if (!active.size) return;
    if (now - lastFrame < FRAME_MS) { rafId = requestAnimationFrame(frame); return; }
    lastFrame = now;

    active.forEach(function (st, node) {
      var progress = Math.min((now - st.start) / st.duration, 1);
      if (progress >= 1) {
        setText(node, st.text);
        active.delete(node);
        return;
      }
      var chance = progress * 1.6;
      var resolved = st.resolved, text = st.text, len = st.len, out = '';
      for (var i = 0; i < len; i++) {
        if (!resolved[i] && Math.random() < chance) resolved[i] = 1;
        var ch = text.charAt(i);
        out += (resolved[i] || ch === ' ') ? ch : SCRAMBLE_CHARS.charAt((Math.random() * SCRAMBLE_LEN) | 0);
      }
      setText(node, out);
    });

    if (active.size) rafId = requestAnimationFrame(frame);
  }

  function scrambleText(element, finalText, duration) {
    finalText = String(finalText == null ? '' : finalText);
    active.delete(element);
    if (!finalText || reducedMotion) { setText(element, finalText); return; }

    duration = duration || Math.min(900, 420 + finalText.length * 1.6);

    active.set(element, {
      text: finalText,
      len: finalText.length,
      resolved: new Uint8Array(finalText.length),
      start: performance.now(),
      duration: duration
    });
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  /* Solo se anima lo que está realmente a la vista. */
  function isOnScreen(node, vw, vh, stageRect) {
    if (!node.getClientRects().length) return false;
    if (node.closest('.curio-item:not(.is-current), .tline-item:not(.is-current)')) return false;
    var r = node.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) return false;
    if (stageRect && node.closest('#stageBody') && (r.bottom < stageRect.top || r.top > stageRect.bottom)) return false;
    return true;
  }

  function resolveKey(key, code) {
    var chain = fallbackChain(code || currentLanguage);
    for (var i = 0; i < chain.length; i++) {
      var dict = langsMap[chain[i]];
      if (dict && Object.prototype.hasOwnProperty.call(dict, key)) {
        var val = dict[key];
        if (val != null && val !== '') return val;
      }
    }
    return null;
  }

  /* API pública de idioma para todos los módulos JS */
  window.abyssLang = function () { return currentLanguage; };
  window.abyssLangMeta = function (code) { return metaOf(code || currentLanguage); };
  window.abyssLanguages = function () {
    return langCodes.map(function (c) { return metaOf(c); });
  };
  window.abyssFallbackChain = function (code) {
    return fallbackChain(code || currentLanguage).slice();
  };

  window.abyssT = function (key, vars) {
    var raw = resolveKey(key, currentLanguage);
    var s = raw == null ? '' : String(raw);
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.split('{' + k + '}').join(vars[k]);
      });
    }
    return s;
  };

  window.abyssFormatNumber = function (n, code) {
    var meta = metaOf(code || currentLanguage);
    var sep = meta.thousandsSep != null ? meta.thousandsSep : ',';
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  };

  window.abyssFormatDate = function (p, code) {
    if (!p) return '';
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    var fmt = metaOf(code || currentLanguage).dateFormat || 'dmy';
    if (fmt === 'mdy') return two(p.m) + '/' + two(p.d) + '/' + p.y;
    if (fmt === 'ymd') return p.y + '/' + two(p.m) + '/' + two(p.d);
    return two(p.d) + '/' + two(p.m) + '/' + p.y;
  };

  function isBlankVal(v, treatDashBlank) {
    if (v === undefined || v === null) return true;
    var s = String(v).trim();
    if (!s) return true;
    if (treatDashBlank && /^[-\u2010-\u2015\u2212]+$/.test(s)) return true;
    return false;
  }

  function rawSpeciesFieldForLang(item, field, lang) {
    if (!item) return '';
    var nested = item.i18n && item.i18n[lang];
    var v = '';
    switch (field) {
      case 'commonName':
      case 'ownCommonName':
        if (lang === 'es') v = item.nombre || item.name_es || (nested && nested.name);
        else if (lang === 'en') v = item.name || item.name_en || (nested && nested.name);
        else v = item['name_' + lang] || item['nombre_' + lang] || (nested && nested.name);
        return isBlankVal(v, true) ? '' : String(v).trim();
      case 'notes':
        v = item['notes_' + lang] || (nested && nested.notes);
        return isBlankVal(v, true) ? '' : String(v).trim();
      case 'habitat':
        if (lang === 'es') v = item.habitat;
        else if (lang === 'en') v = item.habitat_en;
        else v = item['habitat_' + lang] || (nested && nested.habitat);
        return isBlankVal(v, false) ? '' : String(v).trim();
      case 'diet':
        if (lang === 'es') v = item.dieta || item.diet;
        else if (lang === 'en') v = item.diet_en;
        else v = item['diet_' + lang] || item['dieta_' + lang] || (nested && nested.diet);
        return isBlankVal(v, false) ? '' : String(v).trim();
      case 'distribution':
        if (lang === 'es') v = item.distribucion || item.distribution;
        else if (lang === 'en') v = item.distribucion_en || item.distribution_en;
        else v = item['distribucion_' + lang] || item['distribution_' + lang] || (nested && nested.distribution);
        return isBlankVal(v, false) ? '' : String(v).trim();
      case 'range':
        if (lang === 'es') v = item.range;
        else if (lang === 'en') v = item.range_en;
        else v = item['range_' + lang] || (nested && nested.range);
        return isBlankVal(v, false) ? '' : String(v).trim();
      case 'temperature':
        if (lang === 'es') v = item.temperature;
        else if (lang === 'en') v = item.temperature_en;
        else v = item['temperature_' + lang] || (nested && nested.temperature);
        return isBlankVal(v, false) ? '' : String(v).trim();
      case 'depth':
        if (lang === 'es') v = item.depth || item.profundidad;
        else if (lang === 'en') v = item.depth_en;
        else v = item['depth_' + lang] || (nested && nested.depth);
        return isBlankVal(v, false) ? '' : String(v).trim();
      case 'status':
        if (lang === 'es') v = item.estado || item.status;
        else if (lang === 'en') v = item.status_en;
        else v = item['status_' + lang] || item['estado_' + lang] || (nested && nested.status);
        return isBlankVal(v, false) ? '' : String(v).trim();
      default:
        return '';
    }
  }

  window.abyssSpeciesField = function (item, field, code) {
    if (!item) return '';
    var lang = (code && langsMap[code]) ? code : currentLanguage;
    if (field === 'ownCommonName') {
      return rawSpeciesFieldForLang(item, 'ownCommonName', lang);
    }
    /* Sin nombre propio («-») se usa el latín de species.js; nunca el nombre de otro idioma. */
    if (field === 'commonName') {
      return rawSpeciesFieldForLang(item, 'ownCommonName', lang) || String(item.latin || '').trim();
    }
    var chain = fallbackChain(lang);
    for (var i = 0; i < chain.length; i++) {
      if (field === 'otherCommonName' && chain[i] === lang) continue;
      var val = rawSpeciesFieldForLang(item, field === 'otherCommonName' ? 'ownCommonName' : field, chain[i]);
      if (val) return val;
    }
    if (field === 'diet' && !isBlankVal(item.diet, false)) return String(item.diet).trim();
    if (field === 'distribution' && !isBlankVal(item.distribution, false)) return String(item.distribution).trim();
    if (field === 'depth' && !isBlankVal(item.depth, false)) return String(item.depth).trim();
    if (field === 'status' && !isBlankVal(item.status, false)) return String(item.status).trim();
    return '';
  };

  window.abyssScramble = scrambleText;
  window.abyssScrambleCancel = function (element) { active.delete(element); };

  function applyAttr(attr, target, lang) {
    document.querySelectorAll('[' + attr + ']').forEach(function (element) {
      var key = element.getAttribute(attr);
      var val = resolveKey(key, lang);
      if (val != null) element.setAttribute(target, String(val));
    });
  }

  /* ── Selector de idioma directo (sin desplegable ni listados) ──
        - Con 2 idiomas: interruptor deslizante táctil (ES | EN) con cápsula luminosa.
        - Con 3+ idiomas: conmutador circular de 1 clic (rueda del ratón + puntos de progreso).
        En ambos casos muestra un pulso sonar y un breve aviso flotante con el nombre nativo. */
  var langMode = langCodes.length === 2 ? 'switch' : (langCodes.length > 2 ? 'cycle' : 'single');
  var langToast = null;
  var langToastTimer = 0;
  var langPulseTimer = 0;
  var langSwitchItems = [];
  var langCycleDots = [];
  var langWheelLock = 0;

  function nextLanguageCode(fromCode, step) {
    if (!langCodes.length) return currentLanguage;
    var delta = typeof step === 'number' ? step : 1;
    var idx = langCodes.indexOf(fromCode || currentLanguage);
    if (idx === -1) idx = 0;
    return langCodes[(idx + delta + langCodes.length) % langCodes.length];
  }

  function ensureLanguageToast() {
    if (langToast) return langToast;
    langToast = document.createElement('div');
    langToast.className = 'lang-switch-toast';
    langToast.setAttribute('aria-live', 'polite');
    langToast.setAttribute('role', 'status');
    langToast.hidden = true;
    document.body.appendChild(langToast);
    return langToast;
  }

  function positionLanguageToast() {
    if (!toggle || !langToast) return;
    var r = toggle.getBoundingClientRect();
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    if (r.top + r.height + 44 < vh) {
      langToast.style.top = Math.round(r.bottom + 8) + 'px';
    } else {
      langToast.style.top = Math.max(8, Math.round(r.top - 34)) + 'px';
    }
    langToast.style.right = Math.max(8, Math.round(vw - r.right)) + 'px';
  }

  function flashLanguageFeedback(code) {
    if (!toggle) return;
    var meta = metaOf(code);
    toggle.classList.remove('is-pulsing');
    if (!reducedMotion) {
      /* Reinicia la animación del pulso sonar */
      void toggle.offsetWidth;
      toggle.classList.add('is-pulsing');
      clearTimeout(langPulseTimer);
      langPulseTimer = setTimeout(function () {
        if (toggle) toggle.classList.remove('is-pulsing');
      }, 620);
    }

    var toast = ensureLanguageToast();
    toast.textContent = meta.name || meta.shortCode || String(code || '').toUpperCase();
    toast.hidden = false;
    positionLanguageToast();
    requestAnimationFrame(function () {
      if (toast) toast.classList.add('is-visible');
    });
    clearTimeout(langToastTimer);
    langToastTimer = setTimeout(function () {
      if (!toast) return;
      toast.classList.remove('is-visible');
      setTimeout(function () {
        if (toast && !toast.classList.contains('is-visible')) toast.hidden = true;
      }, 240);
    }, 1150);
  }

  function buildLanguageControl() {
    if (!toggle) return;
    /* Elimina atributos y chevron de la versión antigua con menú desplegable (páginas estáticas). */
    toggle.removeAttribute('aria-haspopup');
    toggle.removeAttribute('aria-expanded');
    toggle.removeAttribute('aria-controls');
    var oldChev = toggle.querySelector('.language-toggle-chev');
    if (oldChev) oldChev.remove();

    var globe = toggle.querySelector('svg');
    if (globe) globe.classList.add('language-toggle-globe');

    var oldCode = toggle.querySelector('#languageToggleCode');

    if (langMode === 'switch') {
      toggle.classList.add('is-lang-switch');
      toggle.classList.remove('is-lang-cycle');
      if (globe) globe.setAttribute('aria-hidden', 'true');

      var track = toggle.querySelector('.lang-switch-track');
      if (!track) {
        track = document.createElement('span');
        track.className = 'lang-switch-track';
        track.setAttribute('aria-hidden', 'true');

        var thumb = document.createElement('span');
        thumb.className = 'lang-switch-thumb';
        track.appendChild(thumb);

        langSwitchItems = langCodes.map(function (code) {
          var m = metaOf(code);
          var item = document.createElement('span');
          item.className = 'lang-switch-opt';
          item.setAttribute('data-lang', code);
          item.textContent = (m.shortCode || code.split('-')[0].toUpperCase()).slice(0, 3);
          track.appendChild(item);
          return item;
        });

        toggle.appendChild(track);
      }
      if (oldCode) oldCode.classList.add('lang-sr-only');
    } else if (langMode === 'cycle') {
      toggle.classList.add('is-lang-cycle');
      toggle.classList.remove('is-lang-switch');
      var dots = toggle.querySelector('.lang-cycle-dots');
      if (!dots) {
        dots = document.createElement('span');
        dots.className = 'lang-cycle-dots';
        dots.setAttribute('aria-hidden', 'true');
        langCycleDots = langCodes.map(function (code) {
          var d = document.createElement('span');
          d.className = 'lang-cycle-dot';
          d.setAttribute('data-lang', code);
          dots.appendChild(d);
          return d;
        });
        toggle.appendChild(dots);
      }
    }
  }

  function updateLanguageControlState() {
    if (!toggle) return;
    var idx = langCodes.indexOf(currentLanguage);
    if (idx === -1) idx = 0;

    if (langMode === 'switch') {
      toggle.setAttribute('data-lang-index', String(idx));
      toggle.setAttribute('data-active-lang', currentLanguage);
      langSwitchItems.forEach(function (el) {
        el.classList.toggle('is-active', el.getAttribute('data-lang') === currentLanguage);
      });
    } else if (langMode === 'cycle') {
      langCycleDots.forEach(function (el) {
        el.classList.toggle('is-active', el.getAttribute('data-lang') === currentLanguage);
      });
    }

    var nextCode = nextLanguageCode(currentLanguage, 1);
    var curMeta = metaOf(currentLanguage);
    var nextMeta = metaOf(nextCode);
    var baseLabel = resolveKey('languageToggleTitle', currentLanguage) || resolveKey('languageSelectorLabel', currentLanguage) || 'Language';
    var hintLabel = (nextCode !== currentLanguage)
      ? (baseLabel + ' (' + (curMeta.shortCode || currentLanguage.toUpperCase()) + ' → ' + (nextMeta.name || nextCode.toUpperCase()) + ')')
      : String(baseLabel);
    toggle.setAttribute('aria-label', hintLabel);
    toggle.setAttribute('title', hintLabel);
  }

  function cycleLanguage(step) {
    if (langCodes.length < 2) return;
    var next = nextLanguageCode(currentLanguage, step);
    if (next && next !== currentLanguage) {
      flashLanguageFeedback(next);
      window.abyssSetLanguage(next, true);
    }
  }

  function applyLanguage(language, animate) {
    var safeLanguage = langsMap[language] ? language : defaultLang;
    var words = langsMap[safeLanguage];
    var meta = metaOf(safeLanguage);
    currentLanguage = safeLanguage;
    document.documentElement.lang = safeLanguage;
    /* En una página generada, su <title> y su descripción son los suyos (ficha, zona…): solo se
       sustituyen por los genéricos si la persona cambia de idioma respecto al de la página. */
    if (!routeLanguage || routeLanguage !== safeLanguage) {
      var titleText = resolveKey('pageTitle', safeLanguage);
      if (titleText) document.title = String(titleText);
      var metaDesc = document.querySelector('meta[name="description"]');
      var descText = resolveKey('metaDescription', safeLanguage);
      if (metaDesc && descText) metaDesc.setAttribute('content', String(descText));
    }

    /* Lectura (sin escribir) y escritura por separado: evita layout forzado. */
    var pending = [];
    document.querySelectorAll('[data-i18n]').forEach(function (element) {
      var key = element.getAttribute('data-i18n');
      if (key === 'languageToggleCode') return;
      var val = resolveKey(key, safeLanguage);
      if (val != null) pending.push([element, String(val)]);
    });
    var flags = null;
    if (animate && !reducedMotion) {
      var vw = window.innerWidth, vh = window.innerHeight;
      var stageEl = document.getElementById('stageBody');
      var stageRect = stageEl ? stageEl.getBoundingClientRect() : null;
      flags = pending.map(function (p) { return isOnScreen(p[0], vw, vh, stageRect); });
    }
    pending.forEach(function (p, i) {
      if (flags && flags[i]) scrambleText(p[0], p[1]);
      else { active.delete(p[0]); setText(p[0], p[1]); }
    });

    applyAttr('data-i18n-placeholder', 'placeholder', safeLanguage);
    applyAttr('data-i18n-title', 'title', safeLanguage);
    applyAttr('data-i18n-aria-label', 'aria-label', safeLanguage);

    var codeEl = toggle && toggle.querySelector('#languageToggleCode');
    var codeText = (words && words.languageToggleCode) || meta.shortCode || safeLanguage.toUpperCase();
    if (codeEl) {
      active.delete(codeEl);
      setText(codeEl, codeText);
    }
    updateLanguageControlState();
    try { window.localStorage.setItem('abyssal-language', safeLanguage); } catch (error) { }
    window.dispatchEvent(new CustomEvent('abyss:languagechange', { detail: { lang: safeLanguage, animate: !!animate } }));
  }

  window.abyssSetLanguage = function (next, animate) {
    if (!next || !langsMap[next]) return;
    if (window.abyssTrack && next !== currentLanguage) {
      window.abyssTrack('cambiar_idioma', { idioma_nuevo: next, idioma_anterior: currentLanguage });
    }
    /* En una página generada manda la dirección: se va a su equivalente en el otro idioma
       para que al recargar no vuelva el anterior. */
    var alt = routeLanguage && document.querySelector('link[rel="alternate"][hreflang="' + next + '"]');
    applyLanguage(next, animate !== false);
    /* Sin recargar: se traduce en el sitio y la dirección pasa a ser la de ese idioma,
       de modo que al recargar o compartir se mantiene. */
    if (alt) {
      var path = new URL(alt.href, window.location.href).pathname;
      var depth = function (p) { return p.split('/').length; };
      if (path !== window.location.pathname && depth(path) === depth(window.location.pathname)) {
        try { history.replaceState(history.state, '', path + window.location.search + window.location.hash); } catch (error) { }
      }
      var canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) canonical.href = alt.href;
      routeLanguage = next;
    }
  };

  if (toggle) {
    buildLanguageControl();
    updateLanguageControlState();
    toggle.addEventListener('click', function (event) {
      event.stopPropagation();
      cycleLanguage(1);
    });
    toggle.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        cycleLanguage(1);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        cycleLanguage(-1);
      }
    });
    /* Rueda del ratón sobre el botón para cambiar de idioma al instante (escritorio) */
    toggle.addEventListener('wheel', function (event) {
      if (langCodes.length < 2) return;
      var now = Date.now();
      if (now - langWheelLock < 280) return;
      if (Math.abs(event.deltaY) < 6 && Math.abs(event.deltaX) < 6) return;
      event.preventDefault();
      langWheelLock = now;
      cycleLanguage((event.deltaY > 0 || event.deltaX > 0) ? 1 : -1);
    }, { passive: false });
    window.addEventListener('resize', positionLanguageToast, { passive: true });
  }

  /* ── Buscador ── */
  var futureSearch = document.getElementById('futureSearch');
  var searchModeToggle = document.getElementById('searchModeToggle');
  var searchSuggestions = document.getElementById('searchSuggestions');

  /* Se lee en cada búsqueda: si species.js carga después de este script, también funciona. */
  function getSpecies() {
    return (window.ABYSS_DATA && Array.isArray(window.ABYSS_DATA.species)) ? window.ABYSS_DATA.species : [];
  }

  function capitalizeFirst(str) {
    return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
  }

  function normalizeSearchText(str) {
    var text = String(str || '').trim().toLowerCase();
    return text.normalize ? text.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : text;
  }

  function speciesCommonMatches(item, q) {
    var checked = [];
    for (var i = 0; i < langCodes.length; i++) {
      var name = window.abyssSpeciesField(item, 'ownCommonName', langCodes[i]);
      if (name && checked.indexOf(name) === -1) {
        checked.push(name);
        if (normalizeSearchText(name).indexOf(q) !== -1) return true;
      }
    }
    return normalizeSearchText(item.nombre).indexOf(q) !== -1 ||
      normalizeSearchText(item.name).indexOf(q) !== -1;
  }

  if (searchModeToggle && futureSearch && searchSuggestions) {
    var modeButtons = searchModeToggle.querySelectorAll('[data-search-mode]');
    var currentSearchMode = 'common';
    var shown = [];                         /* [{item, label}] de las sugerencias visibles */

    var setSearchMode = function (mode) {
      currentSearchMode = mode === 'latin' ? 'latin' : 'common';
      searchModeToggle.setAttribute('data-mode', currentSearchMode);
      futureSearch.setAttribute('data-search-mode', currentSearchMode);
      modeButtons.forEach(function (button) {
        var isActive = button.getAttribute('data-search-mode') === currentSearchMode;
        button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        button.classList.toggle('is-active', isActive);
      });
      filterAndShowSuggestions(futureSearch.value);
    };

    modeButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        setSearchMode(button.getAttribute('data-search-mode'));
      });
    });

    var MAX_SUGGESTIONS = 30;
    var activeSuggestion = -1;
    searchSuggestions.setAttribute('role', 'listbox');
    if (!searchSuggestions.id) searchSuggestions.id = 'searchSuggestions';
    futureSearch.setAttribute('role', 'combobox');
    futureSearch.setAttribute('aria-autocomplete', 'list');
    futureSearch.setAttribute('aria-controls', searchSuggestions.id);
    futureSearch.setAttribute('aria-expanded', 'false');
    futureSearch.setAttribute('autocomplete', 'off');

    var hideSuggestions = function () {
      searchSuggestions.style.display = 'none';
      activeSuggestion = -1;
      futureSearch.setAttribute('aria-expanded', 'false');
      futureSearch.removeAttribute('aria-activedescendant');
    };

    var setActive = function (index) {
      var options = searchSuggestions.querySelectorAll('.search-suggestion-item');
      if (!options.length) return;
      activeSuggestion = (index + options.length) % options.length;
      options.forEach(function (option, i) {
        var on = i === activeSuggestion;
        option.classList.toggle('is-active', on);
        option.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      futureSearch.setAttribute('aria-activedescendant', options[activeSuggestion].id);
      options[activeSuggestion].scrollIntoView({ block: 'nearest' });
    };

    var openSuggestion = function (index) {
      var entry = shown[index];
      if (!entry) return;
      var query = futureSearch.value;
      futureSearch.value = '';
      futureSearch.blur();
      filterAndShowSuggestions('');
      if (window.abyssTrack) {
        var item = entry.item || {};
        window.abyssTrack('seleccionar_busqueda', {
          especie_cientifico: item.latin || '',
          especie_nombre: window.abyssSpeciesField(item, 'commonName', currentLanguage) || item.latin || '',
          search_term: query,
          modo_busqueda: currentSearchMode
        });
      }
      window.dispatchEvent(new CustomEvent('abyss:open-species', { detail: { item: entry.item } }));
    };

    var addNote = function (text, extraClass) {
      var note = document.createElement('div');
      note.className = extraClass ? 'search-suggestions-note ' + extraClass : 'search-suggestions-note';
      note.setAttribute('role', 'status');
      note.textContent = text;
      searchSuggestions.appendChild(note);
    };

    var buildSuggestion = function (entry, index) {
      var item = entry.item;
      var div = document.createElement('div');
      div.className = 'search-suggestion-item';
      div.style.setProperty('--i', index);
      div.dataset.index = index;
      div.id = 'searchOption' + index;
      div.setAttribute('role', 'option');
      div.setAttribute('aria-selected', 'false');

      var baseCommon = window.abyssSpeciesField(item, 'commonName', currentLanguage);
      var baseLatin = item.latin || '';
      var hasName = !!window.abyssSpeciesField(item, 'ownCommonName', currentLanguage);
      var depth = item.depth ? ' (' + item.depth + ')' : '';
      var main, sub;
      if (currentSearchMode === 'latin') {
        main = baseLatin.toUpperCase();
        sub = (hasName ? capitalizeFirst(baseCommon) + depth : depth.trim());
      } else {
        main = baseCommon.toUpperCase();
        sub = (hasName ? capitalizeFirst(baseLatin) + depth : depth.trim());
      }
      entry.label = main;

      /* textContent en lugar de innerHTML: los nombres nunca se interpretan como HTML. */
      var mainEl = document.createElement('span');
      mainEl.textContent = main;
      var subEl = document.createElement('span');
      subEl.className = 's-latin';
      subEl.textContent = sub;

      div.append(mainEl, subEl);
      return div;
    };

    var filterAndShowSuggestions = function (query) {
      var q = normalizeSearchText(query);
      searchSuggestions.textContent = '';
      shown = [];
      hideSuggestions();
      if (!q) return;

      getSpecies().forEach(function (item) {
        var hit;
        if (currentSearchMode === 'latin') {
          hit = normalizeSearchText(item.latin).indexOf(q) !== -1;
        } else {
          hit = speciesCommonMatches(item, q);
        }
        if (hit) shown.push({ item: item, label: '' });
      });

      var total = shown.length;
      shown = shown.slice(0, MAX_SUGGESTIONS);

      var fragment = document.createDocumentFragment();
      shown.forEach(function (entry, index) { fragment.appendChild(buildSuggestion(entry, index)); });
      searchSuggestions.appendChild(fragment);
      if (!total) addNote(window.abyssT('searchNoResults'), 'is-empty');
      else if (total > shown.length) addNote(window.abyssT('searchMore').replace('{n}', total - shown.length));
      searchSuggestions.style.display = 'block';
      futureSearch.setAttribute('aria-expanded', 'true');
      if (window.abyssTrackSearch) {
        window.abyssTrackSearch(futureSearch.value, {
          modo_busqueda: currentSearchMode,
          ubicacion: 'buscador_global',
          resultados: total
        });
      }
    };

    /* Polvo luminoso abisal: solo se crea la primera vez que el cursor pasa por una sugerencia
       (antes se creaban 8 nodos por cada coincidencia, aunque nunca se mirara). */
    var ensureParticles = function (div) {
      if (div._particles) return;
      div._particles = true;
      var layer = document.createElement('span');
      layer.className = 'suggestion-particles';
      layer.setAttribute('aria-hidden', 'true');
      for (var p = 0; p < 8; p++) {
        var particle = document.createElement('i');
        particle.style.setProperty('--x', (7 + Math.random() * 86) + '%');
        particle.style.setProperty('--size', (1 + Math.random() * 1.5) + 'px');
        particle.style.setProperty('--delay', (-Math.random() * 4) + 's');
        particle.style.setProperty('--duration', (3.2 + Math.random() * 2.2) + 's');
        particle.style.setProperty('--drift', ((Math.random() - 0.5) * 22) + 'px');
        layer.appendChild(particle);
      }
      div.prepend(layer);
    };
    searchSuggestions.addEventListener('pointerover', function (event) {
      var div = event.target.closest && event.target.closest('.search-suggestion-item');
      if (div) ensureParticles(div);
    }, { passive: true });

    /* Delegación: un único listener en lugar de varios por cada sugerencia. */
    var lastSuggDiv = null, lastSuggRect = null;
    searchSuggestions.addEventListener('pointermove', function (event) {
      var div = event.target.closest && event.target.closest('.search-suggestion-item');
      if (!div) return;
      if (div !== lastSuggDiv) { lastSuggDiv = div; lastSuggRect = div.getBoundingClientRect(); }
      div.style.setProperty('--sx', (event.clientX - lastSuggRect.left) + 'px');
      div.style.setProperty('--sy', (event.clientY - lastSuggRect.top) + 'px');
    }, { passive: true });

    searchSuggestions.addEventListener('pointerout', function (event) {
      var div = event.target.closest && event.target.closest('.search-suggestion-item');
      if (!div || div.contains(event.relatedTarget)) return;
      if (div === lastSuggDiv) { lastSuggDiv = null; lastSuggRect = null; }
      div.style.setProperty('--sx', '50%');
      div.style.setProperty('--sy', '50%');
    }, { passive: true });

    searchSuggestions.addEventListener('click', function (event) {
      var div = event.target.closest && event.target.closest('.search-suggestion-item');
      if (!div) return;
      openSuggestion(Number(div.dataset.index));
    });

    futureSearch.addEventListener('keydown', function (event) {
      if (event.isComposing) return;
      var open = searchSuggestions.style.display === 'block';
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!open) { filterAndShowSuggestions(futureSearch.value); return; }
        var down = event.key === 'ArrowDown';
        setActive(activeSuggestion < 0 ? (down ? 0 : -1) : activeSuggestion + (down ? 1 : -1));
      } else if (event.key === 'Enter' && open) {
        event.preventDefault();
        openSuggestion(activeSuggestion < 0 ? 0 : activeSuggestion);
      } else if (event.key === 'Escape' && open) {
        event.preventDefault();
        hideSuggestions();
      }
    });

    futureSearch.addEventListener('input', function () {
      filterAndShowSuggestions(futureSearch.value);
    });

    futureSearch.addEventListener('focus', function () {
      if (futureSearch.value.trim()) filterAndShowSuggestions(futureSearch.value);
    });

    document.addEventListener('click', function (e) {
      if (!searchShell || !searchShell.contains(e.target)) hideSuggestions();
    });

    setSearchMode('common');
  }

  if (searchShell) {
    var shellRect = null;
    searchShell.addEventListener('pointerenter', function () { shellRect = searchShell.getBoundingClientRect(); }, { passive: true });
    searchShell.addEventListener('pointermove', function (event) {
      var rect = shellRect || (shellRect = searchShell.getBoundingClientRect());
      searchShell.style.setProperty('--mx', (event.clientX - rect.left) + 'px');
      searchShell.style.setProperty('--my', (event.clientY - rect.top) + 'px');
    }, { passive: true });
    searchShell.addEventListener('pointerleave', function () {
      shellRect = null;
      searchShell.style.setProperty('--mx', '50%');
      searchShell.style.setProperty('--my', '50%');
    }, { passive: true });

    if (futureSearch) {
      futureSearch.addEventListener('focus', function () { searchShell.classList.add('is-input-focused'); });
      futureSearch.addEventListener('blur', function () { searchShell.classList.remove('is-input-focused'); });
    }
  }

  applyLanguage(currentLanguage);
})();
