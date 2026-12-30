/* Analítica de AbyssDB para GA4 / Google Tag Manager.
 * Envía eventos legibles y vistas de página virtuales en la SPA para mejorar:
 *   1) Vista general de usuario (flujo cronológico real de navegación y especies).
 *   2) Número de eventos por nombre (nombres claros en español, sin ruido).
 *
 * Activar depuración en consola con ?debug_analytics=1 o
 * localStorage.setItem('abyssDebugAnalytics', '1').
 */
(function () {
  var MAX_STR = 100;
  var lastPageKey = '';
  var lastSearchKey = '';
  var searchTimer = 0;

  function ensureGtag() {
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function () { window.dataLayer.push(arguments); };
    }
    return window.gtag;
  }

  function isDebug() {
    try {
      if (/[?&]debug_analytics=1(?:&|$)/.test(location.search)) return true;
      return localStorage.getItem('abyssDebugAnalytics') === '1';
    } catch (e) {
      return false;
    }
  }

  function currentLang() {
    try {
      if (window.abyssI18n && typeof window.abyssI18n.getLanguage === 'function') {
        return window.abyssI18n.getLanguage() || '';
      }
      return (document.documentElement && document.documentElement.lang) || '';
    } catch (e) {
      return '';
    }
  }

  function cleanValue(val) {
    if (val === undefined || val === null || val === '') return undefined;
    if (typeof val === 'number') return isFinite(val) ? val : undefined;
    if (typeof val === 'boolean') return val;
    var s = String(val).replace(/\s+/g, ' ').trim();
    if (!s) return undefined;
    return s.length > MAX_STR ? s.slice(0, MAX_STR) : s;
  }

  function cleanParams(params) {
    var out = {};
    if (params && typeof params === 'object') {
      Object.keys(params).forEach(function (k) {
        var v = cleanValue(params[k]);
        if (v !== undefined) out[k] = v;
      });
    }
    if (!out.idioma) {
      var lang = cleanValue(currentLang());
      if (lang) out.idioma = lang;
    }
    return out;
  }

  function track(eventName, params) {
    if (!eventName || typeof eventName !== 'string') return;
    var name = eventName.toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40);
    if (!name || !/^[a-z]/.test(name)) return;
    var payload = cleanParams(params);
    var debug = isDebug();
    if (debug) payload.debug_mode = true;
    if (debug && window.console && console.debug) {
      console.debug('[analytics]', name, payload);
    }
    try {
      ensureGtag()('event', name, payload);
    } catch (e) { /* no romper la app si la analítica falla */ }
    try {
      if (typeof window.clarity === 'function') {
        if (name === 'page_view') {
          if (payload.vista) window.clarity('set', 'vista', String(payload.vista));
          if (payload.idioma) window.clarity('set', 'idioma', String(payload.idioma));
        } else {
          window.clarity('event', name);
        }
      }
    } catch (e) { /* no romper la app si Clarity falla */ }
  }

  function trackPageView(viewName, extra) {
    var pagePath = location.pathname + location.search + location.hash;
    var pageTitle = (extra && extra.page_title) ? String(extra.page_title) : document.title;
    var key = pagePath + '|' + pageTitle;
    if (key === lastPageKey) return;
    lastPageKey = key;

    var params = {
      page_title: pageTitle,
      page_location: location.href,
      page_path: pagePath,
      vista: viewName || ''
    };
    if (extra && typeof extra === 'object') {
      Object.keys(extra).forEach(function (k) {
        if (k !== 'page_title' && extra[k] !== undefined) params[k] = extra[k];
      });
    }
    track('page_view', params);
  }

  function trackSearch(rawTerm, meta) {
    clearTimeout(searchTimer);
    var term = cleanValue(rawTerm);
    if (!term || term.length < 2) return;
    var lower = term.toLowerCase().slice(0, 80);
    searchTimer = setTimeout(function () {
      var mode = (meta && meta.modo_busqueda) || '';
      var where = (meta && meta.ubicacion) || 'buscador_global';
      var key = where + '|' + mode + '|' + lower;
      if (key === lastSearchKey) return;
      lastSearchKey = key;
      var payload = {
        search_term: lower,
        ubicacion: where
      };
      if (mode) payload.modo_busqueda = mode;
      if (meta && typeof meta.resultados === 'number') payload.resultados = meta.resultados;
      track('buscar_especie', payload);
    }, 900);
  }

  window.abyssTrack = track;
  window.abyssTrackPageView = trackPageView;
  window.abyssTrackSearch = trackSearch;
})();
