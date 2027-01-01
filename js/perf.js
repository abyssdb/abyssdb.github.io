/* Modos de rendimiento en 3 niveles (se carga en el <head>):
   · lite=0 (o false): calidad completa (sin clases; ordenadores y móviles potentes).
   · lite=1: término medio (html.perf-lite; reduce filtros/partículas manteniendo efectos).
   · lite=2 (o true): máximo rendimiento (html.perf-lite + html.perf-ultra; para móviles
     como TECNO BG7 / Helio G36 / PowerVR GE8320).
   El nivel detectado se muestra en la dirección (?lite=N). */
(function () {
  'use strict';
  var AUTO_LVL = 'abyss-perf-auto-v4';   /* nivel guardado por medición real */
  var AUTO_TS = 'abyss-perf-auto-v4-ts'; /* fecha en que se guardó */
  var CADUCA = 7 * 24 * 60 * 60 * 1000;  /* a la semana se vuelve a medir */
  var root = document.documentElement;
  var currentLevel = 0;

  /* Limpia marcas antiguas para evitar falsos positivos heredados. */
  try {
    localStorage.removeItem('abyss-perf-auto');
    localStorage.removeItem('abyss-perf-auto-v2');
  } catch (e) { }

  function measuredLevel() {
    try {
      var ts = Number(localStorage.getItem(AUTO_TS) || 0);
      if (Date.now() - ts >= CADUCA) return 0;
      var lvl = Number(localStorage.getItem(AUTO_LVL) || 0);
      return (lvl === 1 || lvl === 2) ? lvl : 0;
    } catch (e) { return 0; }
  }

  /* lite=N en la dirección solo muestra el nivel detectado: el que traiga el enlace se ignora
     y cada dispositivo se comprueba al abrirlo. */
  function showInUrl(level) {
    var parts = location.search.slice(1).split('&').filter(function (p) {
      return p && !/^(lite|auto)(=|$)/.test(p);   /* "auto": limpia enlaces antiguos */
    });
    parts.push('lite=' + level);
    try {
      history.replaceState(history.state, '', location.pathname + '?' + parts.join('&') + location.hash);
    } catch (e) { }
  }

  function apply(level, save) {
    level = level === 2 ? 2 : (level === 1 ? 1 : 0);
    currentLevel = level;
    showInUrl(level);
    window.ABYSS_PERF_LEVEL = level;
    root.classList.toggle('perf-lite', level >= 1);
    root.classList.toggle('perf-ultra', level >= 2);
    if (save && level >= 1) {
      try {
        localStorage.setItem(AUTO_LVL, String(level));
        localStorage.setItem(AUTO_TS, String(Date.now()));
      } catch (e) { }
    }
    try {
      window.dispatchEvent(new CustomEvent('abyss:perf-change', { detail: { level: level } }));
      if (level >= 1) window.dispatchEvent(new CustomEvent('abyss:perf-lite', { detail: { level: level } }));
    } catch (e) { }
  }

  var HW_LVL = 'abyss-perf-hw-v2';
  var HW_TS = 'abyss-perf-hw-v2-ts';

  function cachedHwLevel() {
    try {
      var ts = Number(localStorage.getItem(HW_TS) || 0);
      if (!ts || Date.now() - ts >= CADUCA) return -1;
      var lvl = Number(localStorage.getItem(HW_LVL));
      return (lvl === 0 || lvl === 1 || lvl === 2) ? lvl : -1;
    } catch (e) { return -1; }
  }

  function saveHwLevel(lvl) {
    try {
      localStorage.setItem(HW_LVL, String(lvl));
      localStorage.setItem(HW_TS, String(Date.now()));
    } catch (e) { }
  }

  var isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
    !!(navigator.maxTouchPoints > 1 && window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var gpuName = '';
  var model = '';
  /* Modelos concretos que van mal aunque sus datos no lo indiquen. */
  var SLOW_MODELS = /TECNO BG7/i;

  /* Detecta el nivel adecuado según hardware real sin bloquear el <head> con WebGL. */
  function detectFastLevel() {
    var net = navigator.connection;
    if (net && net.saveData) return 2;
    if (SLOW_MODELS.test(navigator.userAgent || '')) return 2;
    if (isMobile) {
      if (navigator.deviceMemory && navigator.deviceMemory <= 4) return 2;
      /* Safari en iPhone/iPad no informa de la memoria y limita los núcleos que declara: no se
         juzga por ellos. Si alguno va lento de verdad, la medición de fotogramas lo baja. */
      var isApple = /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent || '');
      if (!isApple && ((navigator.deviceMemory && navigator.deviceMemory <= 6) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4))) return 1;
    }
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 1;
    return 0;
  }

  function probeWebGL() {
    var lvl = 0;
    try {
      var gl = document.createElement('canvas').getContext('webgl');
      if (!gl) lvl = 2;                 /* sin aceleración gráfica */
      else {
        var info = gl.getExtension('WEBGL_debug_renderer_info');
        var name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
        gpuName = name;
        var lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        if (/swiftshader|llvmpipe|software|basic render|powervr|ge8\d{3}|mali-4\d\d|mali-t\d+|mali-g31|mali-g51|mali-g52|adreno[^\d]*(3\d\d|4\d\d|50\d|51\d|530|610)\b/i.test(name)) {
          lvl = 2;
        }
      }
    } catch (e) { }
    saveHwLevel(lvl);
    if (lvl > currentLevel) apply(lvl, false);
  }

  function detectLevel() {
    var fast = detectFastLevel();
    /* En móviles la gráfica se mira ya, antes de pintar la página (una vez por semana). */
    if (isMobile && cachedHwLevel() < 0) probeWebGL();
    var cached = cachedHwLevel();
    if (cached >= 0) return Math.max(fast, cached);
    return fast;
  }

  /* Mide fotogramas durante 25 s: si hay lag sostenido (<20 FPS) baja un escalón (0→1 o 1→2). */
  function watch() {
    var last = 0, total = 0, slow = 0, bad = 0, end = performance.now() + 25000;
    function tick(now) {
      if (currentLevel >= 2) return;
      if (document.hidden) { last = 0; bad = 0; }
      else {
        if (last) {
          var dt = now - last;
          if (dt < 500) { total++; if (dt > 50) slow++; }
        }
        last = now;
      }
      if (total >= 60) {
        bad = slow / total > 0.35 ? bad + 1 : 0;
        total = slow = 0;
        if (bad >= 3) {
          bad = 0;
          apply(currentLevel + 1, true);
          if (currentLevel >= 2) return;
        }
      }
      if (now < end) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  var initial = Math.max(measuredLevel(), detectLevel());
  apply(initial, false);

  /* Chrome oculta el modelo en el userAgent; hay que pedirlo aparte. */
  var uaData = navigator.userAgentData;
  if (uaData && uaData.getHighEntropyValues) {
    uaData.getHighEntropyValues(['model']).then(function (d) {
      model = d.model || '';
      if (SLOW_MODELS.test(model) && currentLevel < 2) apply(2, true);
    }).catch(function () { });
  }

  /* Diagnóstico: abrir la web con ?perfinfo muestra qué detecta este dispositivo. */
  if (/[?&]perfinfo(?=[=&]|$)/.test(location.search)) {
    window.addEventListener('load', function () {
      setTimeout(function () {
        alert(JSON.stringify({
          nivel: currentLevel, modelo: model, memoria: navigator.deviceMemory,
          nucleos: navigator.hardwareConcurrency, movil: isMobile, grafica: gpuName,
          userAgent: navigator.userAgent
        }, null, 1));
      }, 3000);
    });
  }
  if (initial >= 2) return;

  function start() {
    if (cachedHwLevel() < 0) {
      if (window.requestIdleCallback) window.requestIdleCallback(probeWebGL, { timeout: 1500 });
      else setTimeout(probeWebGL, 400);
    }
    setTimeout(watch, 1500);
  }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
