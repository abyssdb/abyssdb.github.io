/* Cabecera de la ficha: junto al nombre en latín se añaden, a su derecha y en este orden,
     1.º un botón «Copiar» (solo icono) que copia el nombre en latín
     2.º un botón con icono de mapa que alterna el contenedor general de datos (.species-detail-panels) entre
        su vista principal (.sd-view-main: datos clave, profundidad, distribución y UICN) y su
        vista de datos extra (.sd-view-info: temperatura y presencia por zona FAO).
   Ubicación: js/species-head-more.js (se carga después de js/app.js).
   No toca el código que genera la ficha: mejora cada .species-detail-head cuando aparece.
   El nombre en latín nunca se recorta con «…». La cabecera se mide al cambiar su ancho, al
   cambiar de idioma y al cargar las fuentes; mientras el nombre no quepa entero se suman pasos
   en data-sd-fit (ver los comentarios de species-detail.css): nolabel → small → latin2
   Los textos salen de translations.json (uiNameMore, uiNameBack, uiNameCopy, uiNameCopied). */
(function () {
  'use strict';

  var uid = 0;
  /* Vista abierta (mapa / datos extra) de la ficha actual. Al cambiar de idioma app.js vuelve a
     dibujar la ficha entera; aquí se recuerda qué especie tenía la vista abierta para reabrirla. */
  var infoOpenFor = '';      /* nombre en latín de la ficha con la vista de datos extra abierta ('' = ninguna) */
  var restore = null;        /* { latin, at }: reabrir esa vista en la ficha que se dibuje a continuación */
  /* Mapa plegado: abre la vista de datos extra (temperatura y presencia por zona FAO). Los dos
     puntos que marcan la vista activa (1 de 2) los dibuja species-detail.css con ::before / ::after. */
  var ICON_MORE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5L9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/></svg>';
  var ICON_COPY = '<svg class="ic-copy" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg>' +
                  '<svg class="ic-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  function lang() { return window.abyssLang ? window.abyssLang() : (document.documentElement.lang || 'es'); }

  function tr(key) {
    if (typeof window.abyssT === 'function') return window.abyssT(key);
    var src = window.TRANSLATIONS && window.TRANSLATIONS.languages;
    if (!src) {
      try { src = JSON.parse(document.getElementById('translation-data').textContent).languages; }
      catch (e) { src = {}; }
    }
    var s = (src[lang()] || {})[key];
    if (s == null) s = (src.en || src.es || {})[key];
    return s == null ? '' : String(s);
  }

  function el(tag, cls) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  }

  /* ---------- Copiar ---------- */
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { }
      ta.remove();
      if (ok) resolve(); else reject();
    });
  }

  function headKey(head) {
    var latin = head.querySelector('.species-detail-latin');
    /* El texto puede estar a medias del efecto «scramble»; title lleva siempre el nombre completo */
    return latin ? (latin.getAttribute('title') || latin.textContent || '').trim().toLowerCase() : '';
  }

  /* ---------- Vistas del contenedor general ---------- */
  function views(head) {
    var copy = head.closest('.species-detail-copy') || head.parentNode;
    var panels = copy && copy.querySelector('.species-detail-panels');
    return {
      panels: panels,
      main: panels && panels.querySelector('.sd-view-main'),
      info: panels && panels.querySelector('.sd-view-info')
    };
  }

  function isInfoOpen(head) {
    var btn = head.querySelector('.sd-more');
    return !!btn && btn.getAttribute('aria-expanded') === 'true';
  }

  function setInfo(head, open) {
    var btn = head.querySelector('.sd-more');
    var v = views(head);
    if (!btn || !v.main || !v.info) return;
    v.main.hidden = open;
    v.info.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    head.classList.toggle('is-info-open', open);
    infoOpenFor = open ? headKey(head) : '';
    labels(head);
  }

  /* ---------- Textos ---------- */
  function labels(head) {
    var btn = head.querySelector('.sd-more');
    var copy = head.querySelector('.sd-copy');
    if (btn) {
      var more = tr(isInfoOpen(head) ? 'uiNameBack' : 'uiNameMore');
      if (more) { btn.setAttribute('aria-label', more); btn.title = more; }
    }
    if (copy) {
      var tip = tr(copy.classList.contains('is-copied') ? 'uiNameCopied' : 'uiNameCopy');
      if (tip) { copy.setAttribute('aria-label', tip); copy.title = tip; }
    }
    fit(head);
  }

  /* ---------- Ajuste: el nombre en latín manda ---------- */
  var STEPS = ['small', 'latin2'];

  function fit(head) {
    var latin = head.querySelector('.species-detail-latin');
    if (!latin) return;
    var row = head.querySelector('.species-detail-title-row') || latin.parentNode;
    var used = [];
    head.removeAttribute('data-sd-fit');
    for (var i = 0; i < STEPS.length; i++) {
      if (row.scrollWidth <= row.clientWidth + 1) break;
      used.push(STEPS[i]);
      head.setAttribute('data-sd-fit', used.join(' '));
    }
  }

  /* ---------- Poco scroll = sin scroll ----------
     Si a la ficha (o a la casilla de distribución) le faltan pocos píxeles, se compacta en dos
     pasos (data-sd-compact, estilos en species-detail.css). Si falta mucho, se deja el scroll. */
  var MAX_SQUEEZE = 90;

  function overflowOf(copy) {
    var total = 0;
    if (/auto|scroll/.test(getComputedStyle(copy).overflowY)) total += Math.max(0, copy.scrollHeight - copy.clientHeight);
    var geo = copy.querySelector('.sd-view-main .species-detail-geo strong');
    if (geo && geo.clientHeight) total += Math.max(0, geo.scrollHeight - geo.clientHeight);
    return total;
  }

  function fitHeight(copy) {
    copy.removeAttribute('data-sd-compact');
    var over = overflowOf(copy);
    if (over <= 1 || over > MAX_SQUEEZE) return;
    copy.setAttribute('data-sd-compact', '1');
    if (overflowOf(copy) > 1) copy.setAttribute('data-sd-compact', '1 2');
  }

  function watchHeight(head) {
    var copy = head.closest('.species-detail-copy');
    if (!copy) return;
    var queued = false;
    var run = function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () {
        queued = false;
        if (copy.isConnected) fitHeight(copy);
      });
    };
    if (window.ResizeObserver) new ResizeObserver(run).observe(copy);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
    setTimeout(run, 900);   /* tras la animación de entrada y el efecto de letras */
  }

  function enhance(head) {
    var latin = head.querySelector('.species-detail-latin');
    if (!latin) return;
    if (head.querySelector('.sd-more')) return;

    var v = views(head);

    var copy = el('button', 'sd-copy');
    copy.type = 'button';
    copy.innerHTML = ICON_COPY;

    var btn = el('button', 'sd-more');
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = ICON_MORE;
    if (v.panels) {
      if (!v.panels.id) v.panels.id = 'sdPanels' + (++uid);
      btn.setAttribute('aria-controls', v.panels.id);
    }

    var actions = el('div', 'sd-head-actions');
    actions.appendChild(copy);
    actions.appendChild(btn);
    var notesBtn = head.querySelector('.species-detail-notes-btn');
    if (notesBtn) {
      notesBtn.parentNode.insertBefore(actions, notesBtn);
      actions.appendChild(notesBtn);
    } else {
      var panel = head.querySelector('.species-detail-notes-panel');
      if (panel) head.insertBefore(actions, panel);
      else head.appendChild(actions);
    }

    btn.addEventListener('click', function () { setInfo(head, !isInfoOpen(head)); });

    /* Ficha redibujada por un cambio de idioma: se mantiene la vista (mapa) que estaba abierta */
    var key = headKey(head);
    if (restore && Date.now() - restore.at < 1500 && restore.latin === key) {
      restore = null;
      setInfo(head, true);
    } else {
      infoOpenFor = '';
    }

    var timer = 0;
    copy.addEventListener('click', function () {
      var name = (latin.textContent || '').trim();
      if (!name) return;
      copyText(name).then(function () {
        copy.classList.add('is-copied');
        labels(head);
        clearTimeout(timer);
        timer = setTimeout(function () { copy.classList.remove('is-copied'); labels(head); }, 1600);
      }, function () { });
    });

    if (window.ResizeObserver) {
      var lastW = -1, fitQueued = false;
      new ResizeObserver(function (entries) {
        var w = Math.round(entries[0].contentRect.width);
        if (w === lastW) return;           /* solo si cambia el ANCHO (evita bucles al cambiar el alto) */
        lastW = w;
        if (fitQueued) return;
        fitQueued = true;
        requestAnimationFrame(function () {
          fitQueued = false;
          if (head.isConnected) fit(head);
        });
      }).observe(head);
    }

    labels(head);
    watchHeight(head);
  }

  /* ---------- Detecta cada cabecera nueva ---------- */
  var scheduled = false;
  function scan() {
    scheduled = false;
    document.querySelectorAll('.species-detail-head').forEach(enhance);
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(scan);
  }

  new MutationObserver(schedule).observe(document.getElementById('stageBody') || document.body, { childList: true, subtree: true });
  /* Al cargar las fuentes cambia el ancho del nombre: se vuelve a medir */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      document.querySelectorAll('.species-detail-head').forEach(fit);
    });
  }
  window.addEventListener('abyss:languagechange', function () {
    /* app.js ya ha redibujado la ficha (cabecera nueva, vista principal): se reabre la del mapa */
    restore = infoOpenFor ? { latin: infoOpenFor, at: Date.now() } : null;
    document.querySelectorAll('.species-detail-head').forEach(labels);
  });
  schedule();
})();
