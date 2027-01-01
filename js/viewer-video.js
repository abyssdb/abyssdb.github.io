/* Visor de imagen ampliada: botón «Ver vídeo / Ver imagen».
   Se añade a la izquierda del botón «Restablecer zoom» (data-iv="reset") de la barra del visor.
   Si la imagen ampliada es public/species_galleries/1.jpeg, el vídeo es public/species_videos/1.mp4
   (mismo nombre, otra carpeta y extensión .mp4). Se reproduce en bucle, sin sonido y sin controles,
   encima de la imagen, que se queda de fondo (mismo marco: el zoom y el arrastre afectan a las dos).
   El vídeo ocupa como máximo el rectángulo que dibuja la imagen (nunca lo desborda): si es menos alto,
   queda alineado con ella y el sobrante de la imagen se ve sin tapar.
   El botón se ve siempre; si la imagen no tiene vídeo (o aún está cargando) aparece desactivado, como
   «Restablecer zoom» sin zoom. Al cerrar el visor o abrir otra especie se vuelve a la imagen.
   Ubicación: js/viewer-video.js (se carga DESPUÉS de js/image-viewer.js).
   No modifica image-viewer.js: mejora cada .iv cuando aparece. Estilos en css/image-viewer.css.
   Textos en translations.json (ivVideo, ivImage, ivNoVideo). */
(function () {
  'use strict';

  var VIDEO_DIR = 'public/species_videos/';
  var VIDEO_EXT = '.mp4';
  /* Si el vídeo es menos alto que la imagen, dónde se coloca dentro de ella: 'center' | 'top' | 'bottom'.
     El resto de la imagen queda a la vista, nítido y sin tapar. */
  var VIDEO_ALIGN = 'center';
  var GALLERY_RE = /species_galleries\/([^\/?#]+?)\.[a-z0-9]+(?:[?#].*)?$/i;

  /* Vídeo (cámara) → pasa a imagen al estar el vídeo activo, y viceversa */
  var ICON_VIDEO = '<svg class="ic-video" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="12.5" height="12" rx="2.5"/><path d="M15.5 10.5l5.5-3.2v9.4l-5.5-3.2"/></svg>';
  var ICON_IMAGE = '<svg class="ic-image" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="9.5" r="1.7"/><path d="M21 16l-5-5-9 9"/></svg>';

  var states = new WeakMap();

  function label(key) {
    return (typeof window.abyssT === 'function') ? window.abyssT(key) : '';
  }

  function videoUrlFor(src) {
    var m = GALLERY_RE.exec(String(src || '').replace(/\\/g, '/'));
    return m ? VIDEO_DIR + m[1] + VIDEO_EXT : '';
  }

  /* ---------- Textos del botón ---------- */
  function labels(st) {
    var isVideo = st.mode === 'video';
    var text = isVideo ? label('ivImage')
             : st.ready ? label('ivVideo')
             : label('ivNoVideo');
    st.btn.disabled = !st.ready;
    st.btn.setAttribute('aria-label', text);
    st.btn.title = text;
    st.btn.setAttribute('aria-pressed', isVideo ? 'true' : 'false');
    st.btn.setAttribute('data-mode', st.mode);
  }

  /* ---------- El vídeo se encaja en el rectángulo que dibuja la imagen ----------
     La imagen se pinta con object-fit: contain dentro del marco; aquí se calcula ese rectángulo
     (centrado en el marco) y se le da al <video>, que también usa contain dentro de él. */
  var ALIGN_Y = { top: 0, center: .5, bottom: 1 };

  function fitVideo(st) {
    var v = st.video, img = st.img;
    if (!v || !img) return;
    var nw = img.naturalWidth, nh = img.naturalHeight;
    /* La imagen anima su padding (12 px → 0) al abrir y cerrar: el contenido es el área sin padding */
    var cs = getComputedStyle(img);
    var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
    var pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
    var cw = img.clientWidth - pl - pr, ch = img.clientHeight - pt - pb;
    if (!(cw > 0) || !(ch > 0) || !nw || !nh) return;
    /* Rectángulo que dibuja la imagen dentro del marco */
    var iw = Math.min(cw, ch * nw / nh), ih = iw * nh / nw;
    var ix = pl + (cw - iw) / 2, iy = pt + (ch - ih) / 2;
    /* La caja del <video> es exactamente la del propio vídeo (contain dentro de ese rectángulo):
       no deja franjas, así no tapa nada de la imagen que queda a su alrededor. */
    var dw = iw, dh = ih, ay = ALIGN_Y.hasOwnProperty(VIDEO_ALIGN) ? ALIGN_Y[VIDEO_ALIGN] : .5;
    if (v.videoWidth && v.videoHeight) {
      var k = Math.min(iw / v.videoWidth, ih / v.videoHeight);
      dw = v.videoWidth * k;
      dh = v.videoHeight * k;
    }
    v.style.left = (ix + (iw - dw) / 2) + 'px';
    v.style.top = (iy + (ih - dh) * ay) + 'px';
    v.style.width = dw + 'px';
    v.style.height = dh + 'px';
  }

  function watchImage(st, img) {
    st.img = img;
    st.onload = function () { fitVideo(st); };
    img.addEventListener('load', st.onload);
    if (window.ResizeObserver) {
      var fitQueued = false;
      st.ro = new ResizeObserver(function () {
        if (fitQueued) return;
        fitQueued = true;
        requestAnimationFrame(function () {
          fitQueued = false;
          if (st.img === img) fitVideo(st);
        });
      });   /* también durante la animación de apertura */
      st.ro.observe(img);
    }
  }

  function unwatchImage(st) {
    if (st.ro) { st.ro.disconnect(); st.ro = null; }
    if (st.img && st.onload) st.img.removeEventListener('load', st.onload);
    st.img = null;
    st.onload = null;
  }

  function stopWatchdog(st) {
    if (st.watchdog) { clearInterval(st.watchdog); st.watchdog = 0; }
    st.lastTime = -1;
    st.stuckCount = 0;
  }

  function tryPlay(st, v) {
    if (!v || st.video !== v || st.mode !== 'video' || document.hidden) return;
    try {
      if (v.ended || (v.duration && isFinite(v.duration) && v.currentTime >= v.duration - 0.1)) {
        v.currentTime = 0;
      }
      var p = v.play();
      if (p && p.then) {
        p.then(function () {
          if (st.video === v && st.mode === 'video') v.classList.add('is-playing');
        }).catch(function () { });
      }
    } catch (e) { }
  }

  function startWatchdog(st, v) {
    stopWatchdog(st);
    st.lastTime = -1;
    st.stuckCount = 0;
    st.watchdog = setInterval(function () {
      if (st.video !== v || st.mode !== 'video') { stopWatchdog(st); return; }
      if (document.hidden) return;
      if (v.paused || v.ended) {
        st.stuckCount = 0;
        tryPlay(st, v);
      } else if (v.readyState >= 2 && st.lastTime >= 0 && v.currentTime === st.lastTime) {
        st.stuckCount += 1;
        /* Solo actuamos si lleva 2 comprobaciones seguidas parado (3 s): un seek hacia atrás
           en cada tick obliga a re-decodificar desde el keyframe anterior y agrava el lag. */
        if (st.stuckCount >= 2) {
          st.stuckCount = 0;
          if (v.duration && isFinite(v.duration) && v.currentTime >= v.duration - 0.25) {
            try { v.currentTime = 0; } catch (e) { }
          }
          tryPlay(st, v);
        }
      } else {
        st.stuckCount = 0;
      }
      st.lastTime = v.currentTime;
    }, 1500);
  }

  function isLite2() {
    return document.documentElement.classList.contains('perf-ultra');
  }

  /* lite=2: el vídeo se descarga entero antes de arrancar, para que no se corte por la conexión.
     Mientras tanto se sigue viendo la imagen. */
  function loadWhole(st, v, url) {
    if (st.fetching === v) return;
    st.fetching = v;
    var start = function (src) {
      if (st.fetching === v) st.fetching = null;
      if (st.video !== v) return;
      v.src = src;
      tryPlay(st, v);
    };
    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error(res.status);
        return res.blob();
      })
      .then(function (blob) {
        if (st.video !== v) return;
        st.blobUrl = URL.createObjectURL(blob);
        start(st.blobUrl);
      })
      .catch(function () { start(url); });   /* p. ej. abriendo la web con file:// */
  }

  /* ---------- Cambio imagen ↔ vídeo ---------- */
  function setMode(st, mode) {
    if (mode === 'video' && !st.ready) mode = 'image';
    st.mode = mode;
    if (mode === 'video') st.iv.setAttribute('data-iv-mode', 'video');
    else st.iv.removeAttribute('data-iv-mode');
    if (st.video) {
      if (mode === 'video') {
        st.video.preload = 'auto';
        if (st.pending && !st.video.getAttribute('src')) {
          if (isLite2()) loadWhole(st, st.video, st.pending);
          else st.video.src = st.pending;
        }
        try { st.video.currentTime = 0; } catch (e) { }
        tryPlay(st, st.video);
        startWatchdog(st, st.video);
      } else {
        stopWatchdog(st);
        try { st.video.pause(); st.video.currentTime = 0; } catch (e) { }
        st.video.classList.remove('is-playing');
      }
      if (st.img) {
        /* La imagen es el fondo: siempre visible mientras el vídeo se reproduce encima */
        if (mode === 'video') {
          st.img.style.setProperty('visibility', 'visible', 'important');
          st.img.style.setProperty('opacity', '1', 'important');
        } else {
          st.img.style.removeProperty('visibility');
          st.img.style.removeProperty('opacity');
        }
      }
    }
    labels(st);
  }

  function dropVideo(st) {
    stopWatchdog(st);
    unwatchImage(st);
    if (st.video) {
      try { st.video.pause(); } catch (e) { }
      st.video.removeAttribute('src');
      try { st.video.load(); } catch (e) { }
      st.video.remove();
    }
    if (st.blobUrl) { URL.revokeObjectURL(st.blobUrl); st.blobUrl = ''; }
    st.fetching = null;
    st.video = null;
    st.pending = '';
    st.retried = false;
    st.ready = false;
    labels(st);
  }

  /* Crea el <video> (oculto) junto a la imagen y comprueba que existe */
  function loadVideo(st, img, src) {
    var url = videoUrlFor(src);
    if (!url) return;
    /* build.mjs publica qué especies tienen vídeo: así no hay que pedirlo para saberlo */
    var list = window.ABYSS_MEDIA && window.ABYSS_MEDIA.video;
    if (list && list.indexOf(url.slice(VIDEO_DIR.length)) < 0) return;
    var v = document.createElement('video');
    v.className = 'iv-video';
    v.loop = true;
    v.muted = true;
    v.defaultMuted = true;
    v.controls = false;
    v.playsInline = true;
    v.disablePictureInPicture = true;
    v.disableRemotePlayback = true;
    v.preload = 'metadata';
    v.setAttribute('muted', '');
    v.setAttribute('loop', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.setAttribute('aria-hidden', 'true');
    v.setAttribute('controlsList', 'nodownload nofullscreen noremoteplayback');
    st.video = v;
    st.retried = false;
    /* Aparece con un fundido cuando empieza a reproducirse; hasta entonces se ve la imagen de fondo */
    var show = function () {
      if (st.video !== v || st.mode !== 'video') return;
      if (!v.classList.contains('is-playing')) v.classList.add('is-playing');
    };
    var resumeIfNeeded = function () {
      if (st.video !== v || st.mode !== 'video') return;
      if (v.paused || v.ended) tryPlay(st, v);
    };
    v.addEventListener('playing', show);
    v.addEventListener('timeupdate', show);
    v.addEventListener('canplay', resumeIfNeeded);
    v.addEventListener('ended', function () { tryPlay(st, v); });
    v.addEventListener('pause', function () {
      if (st.video !== v || st.mode !== 'video' || document.hidden) return;
      setTimeout(resumeIfNeeded, 80);
    });
    v.addEventListener('stalled', function () {
      if (st.video !== v || st.mode !== 'video') return;
      setTimeout(resumeIfNeeded, 600);
    });
    v.addEventListener('waiting', function () {
      if (st.video !== v || st.mode !== 'video') return;
      setTimeout(resumeIfNeeded, 900);
    });

    v.addEventListener('loadedmetadata', function () {
      if (st.video !== v) return;
      st.ready = true;
      fitVideo(st);
      labels(st);
    });
    v.addEventListener('error', function () {
      if (st.video !== v) return;
      var currentSrc = st.pending || v.getAttribute('src');
      if (!st.retried && st.mode === 'video' && currentSrc) {
        st.retried = true;
        v.src = currentSrc;
        try { v.load(); } catch (e) { }
        tryPlay(st, v);
        return;
      }
      dropVideo(st);
      setMode(st, 'image');
    });

    img.parentNode.insertBefore(v, img.nextSibling);
    watchImage(st, img);
    fitVideo(st);
    var full = window.abyssAsset ? window.abyssAsset(url) : url;   /* relativa a la raíz del sitio */
    if (list) {
      st.pending = full;          /* se descarga al pulsar el botón */
      st.ready = true;
      labels(st);
    } else v.src = full;
  }

  /* ---------- Sincroniza con la imagen que muestra el visor ---------- */
  function sync(st) {
    var iv = st.iv;
    var open = !iv.hidden;
    var img = iv.querySelector('.iv-img');
    var src = img ? (img.getAttribute('src') || '') : '';

    /* Visor cerrado: siempre queda en imagen y el vídeo en pausa */
    if (!open) {
      if (st.mode === 'video') setMode(st, 'image');
      return;
    }
    if (!img || !src) return;

    if (st.video && !st.video.isConnected) { dropVideo(st); st.src = null; }
    if (src !== st.src) {
      st.src = src;
      dropVideo(st);
      setMode(st, 'image');
      loadVideo(st, img, src);
    }
  }

  /* ---------- Alta del botón en cada visor ---------- */
  function enhance(iv) {
    var st = states.get(iv);
    var bar = iv.querySelector('.iv-bar');
    var reset = bar && bar.querySelector('[data-iv="reset"]');
    if (!bar || !reset) return;
    if (st && st.btn.isConnected) return;

    if (!st) {
      st = { iv: iv, btn: null, video: null, img: null, ro: null, onload: null, ready: false, mode: 'image', src: null, watchdog: 0, lastTime: -1, stuckCount: 0, retried: false };
      states.set(iv, st);
      var queued = false;
      var run = function () {
        queued = false;
        if (!st.btn || !st.btn.isConnected) enhance(iv);   /* el visor rehizo la barra: se vuelve a poner */
        sync(st);
      };
      new MutationObserver(function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(run);
      }).observe(iv, { attributes: true, attributeFilter: ['class', 'hidden', 'src'], childList: true, subtree: true });
    }

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'iv-btn iv-video-btn';
    btn.setAttribute('data-iv', 'video');
    btn.disabled = !st.ready;
    btn.innerHTML = ICON_VIDEO + ICON_IMAGE;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var nextMode = st.mode === 'video' ? 'image' : 'video';
      setMode(st, nextMode);
      if (nextMode === 'video' && window.abyssTrack) {
        var vTitle = iv.querySelector('.iv-title');
        var vLatin = iv.querySelector('.iv-latin');
        window.abyssTrack('ver_video_especie', {
          especie_cientifico: (vLatin && vLatin.textContent) || '',
          titulo: (vTitle && vTitle.textContent) || ''
        });
      }
    });
    /* El visor puede cerrar/gestionar clics en la capa: no se propaga ningún gesto del botón */
    ['pointerdown', 'dblclick'].forEach(function (type) {
      btn.addEventListener(type, function (e) { e.stopPropagation(); });
    });

    st.btn = btn;
    bar.insertBefore(btn, reset);     /* a la izquierda de «Restablecer zoom» */
    labels(st);
    sync(st);
  }

  function scan() {
    document.querySelectorAll('.iv').forEach(enhance);
  }

  /* Diagnóstico: con el visor abierto y el vídeo activo, ejecuta window.abyssViewerVideoDebug() en la consola */
  window.abyssViewerVideoDebug = function () {
    var out = [];
    document.querySelectorAll('.iv').forEach(function (iv) {
      var st = states.get(iv), img = iv.querySelector('.iv-img'), v = iv.querySelector('.iv-video');
      var r = function (el) { if (!el) return null; var b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(','); };
      var cs = img ? getComputedStyle(img) : null;
      out.push({
        modo: st && st.mode, hidden: iv.hidden, botonActivo: !!(st && st.ready),
        imagen: img && { src: img.getAttribute('src'), natural: img.naturalWidth + 'x' + img.naturalHeight, rect: r(img), visibility: cs.visibility, opacity: cs.opacity, display: cs.display },
        video: v && { src: v.getAttribute('src'), nativo: v.videoWidth + 'x' + v.videoHeight, rect: r(v), opacity: getComputedStyle(v).opacity, display: getComputedStyle(v).display, jugando: !v.paused }
      });
    });
    console.log(JSON.stringify(out, null, 2));
    return out;
  };

  /* El visor se crea al abrir (o ya existe): se busca al cargar, al añadirse nodos al <body>
     y justo después de pulsar una imagen ampliable. */
  var scanQueued = false;
  function scheduleScan() {
    if (scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(function () { scanQueued = false; scan(); });
  }
  new MutationObserver(scheduleScan).observe(document.body, { childList: true });
  document.addEventListener('click', function () {
    scheduleScan();
    setTimeout(scan, 150);
  }, true);
  window.addEventListener('abyss:languagechange', function () {
    document.querySelectorAll('.iv').forEach(function (iv) {
      var st = states.get(iv);
      if (st && st.btn) labels(st);
    });
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    document.querySelectorAll('.iv').forEach(function (iv) {
      var st = states.get(iv);
      if (st && st.mode === 'video' && st.video) tryPlay(st, st.video);
    });
  });
  scan();
})();
