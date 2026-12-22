/* Modo ligero (html.perf-lite). Se carga en el <head>. Totalmente automático:
   1) mira lo que el navegador deja saber del equipo y 2) mide si la web va fluida.
   Solo para pruebas (no se recuerda): ?lite=true o ?lite=false. */
(function () {
  'use strict';
  var AUTO = 'abyss-perf-auto';          /* fecha en que la medición activó el modo */
  var CADUCA = 7 * 24 * 60 * 60 * 1000;  /* a la semana se vuelve a medir */
  var root = document.documentElement;

  function measuredSlow() {
    try { return Date.now() - Number(localStorage.getItem(AUTO) || 0) < CADUCA; } catch (e) { return false; }
  }
  function enable() { root.classList.add('perf-lite'); }

  /* Indicios claros de equipo o conexión limitados. */
  function weakDevice() {
    var net = navigator.connection;
    if ((net && net.saveData) || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4) return true;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    try {
      var gl = document.createElement('canvas').getContext('webgl');
      if (!gl) return true;             /* sin aceleración gráfica */
      var info = gl.getExtension('WEBGL_debug_renderer_info');
      var name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return /swiftshader|llvmpipe|software|basic render|vega|radeon\(tm\) graphics|uhd graphics|hd graphics/i.test(name);
    } catch (e) { return false; }
  }

  /* Mide fotogramas durante 20 s: dos tandas seguidas con muchos saltos activan el modo. */
  function watch() {
    var last = 0, total = 0, slow = 0, bad = 0, end = performance.now() + 20000;
    function tick(now) {
      if (root.classList.contains('perf-lite')) return;
      if (document.hidden) last = 0;
      else {
        if (last) { total++; if (now - last > 28) slow++; }
        last = now;
      }
      if (total >= 60) {
        bad = slow / total > 0.2 ? bad + 1 : 0;
        total = slow = 0;
        if (bad >= 2) { try { localStorage.setItem(AUTO, String(Date.now())); } catch (e) { } enable(); return; }
      }
      if (now < end) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  var forced = /[?&]lite=(true|false)(?=&|$)/.exec(location.search);
  if (forced) { if (forced[1] === 'true') enable(); return; }
  if (measuredSlow() || weakDevice()) { enable(); return; }

  function start() { setTimeout(watch, 1500); }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
