/* Modo ligero (html.perf-lite). Se carga en el <head>.
   Se activa solo en equipos que van lentos, o a mano con el botón o con ?lite=true / ?lite=false.
   La elección manual se recuerda y manda sobre la detección automática. */
(function () {
  'use strict';
  var KEY = 'abyss-perf-lite';          /* '1' activado, '0' desactivado a mano */
  var AUTO = 'abyss-perf-auto';         /* activado por la detección */
  var root = document.documentElement;
  var button = null;

  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function isLite() { return root.classList.contains('perf-lite'); }

  function label() {
    if (!button) return;
    var en = root.lang === 'en';
    button.textContent = (en ? 'Light mode: ' : 'Modo ligero: ') + (isLite() ? 'ON' : 'OFF');
    button.setAttribute('aria-pressed', String(isLite()));
  }
  function set(on) { root.classList.toggle('perf-lite', on); label(); }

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
      if (read(KEY) !== null || isLite()) return;
      if (document.hidden) last = 0;
      else {
        if (last) { total++; if (now - last > 28) slow++; }
        last = now;
      }
      if (total >= 60) {
        bad = slow / total > 0.2 ? bad + 1 : 0;
        total = slow = 0;
        if (bad >= 2) { write(AUTO, '1'); set(true); return; }
      }
      if (now < end) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  var forced = /[?&]lite=(true|false)(?=&|$)/.exec(location.search);
  if (forced) write(KEY, forced[1] === 'true' ? '1' : '0');
  var choice = forced ? (forced[1] === 'true' ? '1' : '0') : read(KEY);
  if (choice !== null) set(choice === '1');
  else if (read(AUTO) === '1' || weakDevice()) set(true);

  function ready() {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'perf-toggle';
    button.addEventListener('click', function () {
      var on = !isLite();
      write(KEY, on ? '1' : '0');
      set(on);
    });
    document.body.appendChild(button);
    label();
    window.addEventListener('abyss:languagechange', label);
    if (choice === null && !isLite()) setTimeout(watch, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
})();
