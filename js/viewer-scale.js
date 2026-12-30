/* Visor de imagen ampliada: botón «Ver escala / Ver imagen», a la derecha del botón de vídeo.
   Si la imagen ampliada es public/species_galleries/1.jpeg, abre public/species_scale/1.png
   (mismo nombre, otra carpeta y extensión .png). Ocupa el mismo marco: admite zoom y arrastre.
   El botón se ve siempre; sin imagen de escala (o mientras carga) aparece desactivado.
   Ubicación: js/viewer-scale.js (se carga DESPUÉS de js/viewer-video.js).
   Estilos en css/image-viewer.css. Textos: ivScale, ivImage, ivNoScale. */
(function () {
  'use strict';

  var SCALE_DIR = 'public/species_scale/';
  var SCALE_EXT = '.png';
  var GALLERY_RE = /species_galleries\/([^\/?#]+?)\.[a-z0-9]+(?:[?#].*)?$/i;

  /* Pez sobre una cota de medida */
  var ICON_SCALE = '<svg class="ic-scale" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5c2.5-4 8.5-5 13-.5l5-3v9l-5-3c-4.5 4.5-10.5 3.5-13-.5z"/><path d="M3 17v5M21 17v5M3 19.5h18M9 19.5v1.8M15 19.5v1.8"/></svg>';
  var ICON_IMAGE = '<svg class="ic-image" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="9.5" r="1.7"/><path d="M21 16l-5-5-9 9"/></svg>';

  /* Se usan solo si los archivos de idioma aún no tienen la clave */
  var FALLBACK = {
    es: { ivScale: 'Ver escala', ivImage: 'Ver imagen', ivNoScale: 'Escala no disponible' },
    en: { ivScale: 'View scale', ivImage: 'View image', ivNoScale: 'Scale not available' }
  };

  var states = new WeakMap();

  function label(key) {
    var text = typeof window.abyssT === 'function' ? window.abyssT(key) : '';
    if (text) return text;
    var lang = String(window.abyssLang ? window.abyssLang() : document.documentElement.lang).split('-')[0];
    return (FALLBACK[lang] || FALLBACK.en)[key];
  }

  function scaleUrlFor(src) {
    var m = GALLERY_RE.exec(String(src || '').replace(/\\/g, '/'));
    if (!m) return '';
    var url = SCALE_DIR + m[1] + SCALE_EXT;
    return window.abyssAsset ? window.abyssAsset(url) : url;
  }

  function labels(st) {
    var text = label(st.active ? 'ivImage' : st.ready ? 'ivScale' : 'ivNoScale');
    st.btn.disabled = !st.ready;
    st.btn.setAttribute('aria-label', text);
    st.btn.title = text;
    st.btn.setAttribute('aria-pressed', st.active ? 'true' : 'false');
  }

  function setActive(st, on) {
    st.active = !!on && st.ready;
    if (st.active && st.img && !st.img.getAttribute('src')) st.img.src = st.pending;
    if (st.active) {
      /* Si el vídeo está puesto, se apaga con su propio botón */
      var video = st.iv.querySelector('.iv-video-btn[data-mode="video"]');
      if (video) video.click();
      st.iv.setAttribute('data-iv-scale', '');
    } else {
      st.iv.removeAttribute('data-iv-scale');
    }
    /* Cada cambio de vista empieza sin zoom */
    var reset = st.iv.querySelector('[data-iv="reset"]');
    if (reset && !reset.disabled) reset.click();
    labels(st);
  }

  function drop(st) {
    if (st.layer) st.layer.remove();
    st.layer = null;
    st.img = null;
    st.ready = false;
    st.active = false;
    st.iv.removeAttribute('data-iv-scale');
    labels(st);
  }

  /* Precarga la imagen (oculta) dentro de .iv-pan para compartir zoom y arrastre */
  function load(st, photo, src) {
    var url = scaleUrlFor(src);
    if (!url) return;
    var list = window.ABYSS_MEDIA && window.ABYSS_MEDIA.scale;
    if (list && list.indexOf(url.slice(url.lastIndexOf('/') + 1)) < 0) return;
    var img = document.createElement('img');
    img.className = 'iv-scale-img';
    img.alt = '';
    img.draggable = false;
    st.img = img;
    /* Capa de escala: copia desenfocada a marco completo y, encima, la imagen entera */
    var layer = document.createElement('div');
    layer.className = 'iv-scale-layer';
    var bg = document.createElement('img');
    bg.className = 'iv-scale-bg';
    bg.alt = '';
    bg.draggable = false;
    bg.setAttribute('aria-hidden', 'true');
    layer.appendChild(bg);
    layer.appendChild(img);
    st.layer = layer;
    img.addEventListener('load', function () {
      if (st.img !== img) return;
      layer.style.setProperty('--ar', img.naturalWidth / img.naturalHeight);
      bg.src = img.src;
      st.ready = true;
      img.alt = photo.alt || '';
      labels(st);
    });
    img.addEventListener('error', function () { if (st.img === img) drop(st); });
    photo.parentNode.appendChild(layer);
    if (list) {
      st.pending = url;          /* se descarga al pulsar el botón */
      st.ready = true;
      labels(st);
    } else img.src = url;
  }

  function sync(st) {
    if (st.iv.hidden || st.iv.classList.contains('is-closing')) {
      if (st.active) setActive(st, false);
      return;
    }
    var photo = st.iv.querySelector('.iv-img');
    var src = photo ? (photo.getAttribute('src') || '') : '';
    if (!src || src === st.src) return;
    st.src = src;
    drop(st);
    load(st, photo, src);
  }

  function enhance(iv) {
    if (states.has(iv)) return;
    var bar = iv.querySelector('.iv-bar');
    var reset = bar && bar.querySelector('[data-iv="reset"]');
    if (!reset) return;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'iv-btn iv-scale-btn';
    btn.setAttribute('data-iv', 'scale');
    btn.innerHTML = ICON_SCALE + ICON_IMAGE;

    var st = { iv: iv, btn: btn, img: null, ready: false, active: false, src: null };
    states.set(iv, st);

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var nextActive = !st.active;
      setActive(st, nextActive);
      if (nextActive && window.abyssTrack) {
        var sTitle = iv.querySelector('.iv-title');
        var sLatin = iv.querySelector('.iv-latin');
        window.abyssTrack('ver_escala_especie', {
          especie_cientifico: (sLatin && sLatin.textContent) || '',
          titulo: (sTitle && sTitle.textContent) || ''
        });
      }
    });
    ['pointerdown', 'dblclick'].forEach(function (type) {
      btn.addEventListener(type, function (e) { e.stopPropagation(); });
    });
    /* Al pulsar el botón de vídeo se sale de la escala */
    bar.addEventListener('click', function (e) {
      if (st.active && e.target.closest('.iv-video-btn')) setActive(st, false);
    }, true);

    var video = bar.querySelector('.iv-video-btn');
    bar.insertBefore(btn, video ? video.nextSibling : reset);   /* a la derecha del de vídeo */

    new MutationObserver(function () { sync(st); })
      .observe(iv, { attributes: true, attributeFilter: ['class', 'hidden', 'src'], subtree: true });

    labels(st);
    sync(st);
  }

  function scan() { document.querySelectorAll('.iv').forEach(enhance); }

  /* El visor se crea al abrir la primera imagen: viewer-video.js ya habrá puesto su botón */
  new MutationObserver(function () { requestAnimationFrame(scan); })
    .observe(document.body, { childList: true });
  window.addEventListener('abyss:languagechange', function () {
    document.querySelectorAll('.iv').forEach(function (iv) {
      var st = states.get(iv);
      if (st) labels(st);
    });
  });
  scan();
})();
