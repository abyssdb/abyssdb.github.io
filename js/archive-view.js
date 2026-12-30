/* Archivo (blog): pinta la lista de entradas y la entrada abierta a partir de
   window.ARCHIVE_DATA (public/data/archive.js).
   · Lista: búsqueda de texto, filtro por temas, tiempo de lectura, contador.
   · Entrada: barra de progreso de lectura, imágenes y vídeos
     ({ video: 'ruta.mp4' | ['a.webm','a.mp4'] | enlace de YouTube/Vimeo,
        poster, caption, alt, autoplay, controls, loop, align, captionAlign }).
   Los textos de la interfaz salen de translations.json; el contenido, de archive.js. */
(function () {
  'use strict';

  /* Las rutas de public/archive.js son relativas a la raíz del sitio, no a la página
     (/en/archive/…): abyssAsset (i18n.js) las resuelve. */
  function asset(p) { return window.abyssAsset ? window.abyssAsset(p) : p; }


  var view = document.querySelector('.view[data-view="archive"]');
  var list = document.getElementById('archiveList');
  var article = document.getElementById('archiveArticle');
  if (!view || !list || !article) return;

  var articleBody = article.querySelector('.arc-article-body');
  var backBtn = article.querySelector('.arc-back');
  var progressEl = article.querySelector('.arc-progress');
  var emptyEl = document.getElementById('archiveEmpty');
  var noResultsEl = document.getElementById('archiveNoResults');
  var searchEl = document.getElementById('archiveSearch');
  var tagsEl = document.getElementById('archiveTags');
  var countEl = document.getElementById('archiveCount');
  var sortBtn = document.getElementById('archiveSort');
  var sortLabel = document.getElementById('archiveSortLabel');
  var scroller = document.getElementById('stageBody');
  var data = window.ARCHIVE_DATA || {};
  var entries = (data.entries || []).slice();
  var tagDefs = data.tags || {};

  var currentId = null;
  var listScroll = 0;
  var query = '';
  var activeTag = '';
  var sortDir = 'asc';                   /* por defecto: más antiguas primero · 'desc': más nuevas primero */
  try { if (window.localStorage.getItem('abyssal-archive-order') === 'desc') sortDir = 'desc'; } catch (e) { }
  var TR = null;
  var TR_CONTENT = null;
  var blobCache = {};
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 5.8L18.4 12l-9.8 6.2z"/></svg>';
  var ICON_FISH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12c3-5 9-6 13-2l5-3v10l-5-3c-4 4-10 3-13-2z"/><path d="M8 11h.01"/></svg>';

  /* ---------- Idioma y textos ---------- */
  function loadTrData() {
    if (!TR) {
      try {
        var parsed = JSON.parse(document.getElementById('translation-data').textContent);
        TR = parsed.languages || {};
        TR_CONTENT = parsed.content || {};
      } catch (e) {
        TR = {};
        TR_CONTENT = {};
      }
    }
  }
  function lang() { return window.abyssLang ? window.abyssLang() : (document.documentElement.lang || 'es'); }
  function chain() { return window.abyssFallbackChain ? window.abyssFallbackChain(lang()) : [lang(), 'en', 'es']; }
  function tr(key, vars) {
    if (typeof window.abyssT === 'function') return window.abyssT(key, vars);
    loadTrData();
    var c = chain(), s = null;
    for (var i = 0; i < c.length; i++) {
      if (TR[c[i]] && TR[c[i]][key] != null) { s = TR[c[i]][key]; break; }
    }
    s = s == null ? '' : String(s);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  /* ---------- Datos ---------- */
  /* Fecha: se escribe como DD/MM/AAAA (también vale D/M/AAAA, con "/" o "-"; AAAA-MM-DD sigue admitido). */
  function parseDate(str) {
    str = String(str || '').trim();
    var m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(str);
    if (m) return { d: +m[1], m: +m[2], y: +m[3] };
    m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(str);
    return m ? { d: +m[3], m: +m[2], y: +m[1] } : null;
  }
  function dateKey(str) { var p = parseDate(str); return p ? p.y * 10000 + p.m * 100 + p.d : 0; }

  var fileOrder = {};                    /* posición de cada entrada en archive.js (desempata fechas iguales) */
  entries.forEach(function (e, i) { if (!e.id) e.id = 'entry-' + (i + 1); fileOrder[e.id] = i; });
  entries.sort(function (a, b) { return dateKey(b.date) - dateKey(a.date); });

  function text(entry) {
    loadTrData();
    var c = chain();
    var out = {};
    for (var i = c.length - 1; i >= 0; i--) {
      var lg = c[i];
      var inlineBlock = entry[lg];
      var overlayBlock = TR_CONTENT[lg] && TR_CONTENT[lg].archive && TR_CONTENT[lg].archive.entries && TR_CONTENT[lg].archive.entries[entry.id];
      if (inlineBlock) Object.assign(out, inlineBlock);
      if (overlayBlock) Object.assign(out, overlayBlock);
    }
    return out;
  }
  function byId(id) { return entries.filter(function (e) { return e.id === id; })[0] || null; }
  function norm(s) {
    s = String(s || '').toLowerCase();
    return s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s;
  }

  function tagLabel(key) {
    loadTrData();
    var d = tagDefs[key];
    var c = chain();
    for (var i = 0; i < c.length; i++) {
      var lg = c[i];
      var ov = TR_CONTENT[lg] && TR_CONTENT[lg].archive && TR_CONTENT[lg].archive.tags && TR_CONTENT[lg].archive.tags[key];
      if (ov) return ov;
      if (d && d[lg]) return d[lg];
    }
    return key;
  }

  function formatDate(str) {
    var p = parseDate(str);
    if (!p) return { label: String(str || ''), iso: '' };
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    var label = window.abyssFormatDate
      ? window.abyssFormatDate(p, lang())
      : (lang() === 'en' ? two(p.m) + '/' + two(p.d) + '/' + p.y : two(p.d) + '/' + two(p.m) + '/' + p.y);
    return { label: label, iso: p.y + '-' + two(p.m) + '-' + two(p.d) };
  }

  function bodyStrings(t) {
    var out = [];
    (t.body || []).forEach(function (b) {
      if (typeof b === 'string') out.push(b);
      else if (b && b.heading) out.push(b.heading);
    });
    return out;
  }

  function excerptOf(t) {
    if (t.excerpt) return t.excerpt;
    var first = (t.body || []).filter(function (b) { return typeof b === 'string'; })[0] || '';
    return first.length > 170 ? first.slice(0, 167).replace(/\s+\S*$/, '') + '…' : first;
  }

  function readMinutes(t) {
    var words = bodyStrings(t).join(' ').split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
  }

  function blobOf(entry) {
    var key = entry.id + '|' + lang();
    if (blobCache[key] == null) {
      var t = text(entry), parts = [t.title, t.excerpt].concat(bodyStrings(t));
      (t.body || []).forEach(function (b) { if (b && b.caption) parts.push(b.caption); });
      (entry.tags || []).forEach(function (k) { parts.push(tagLabel(k)); });
      blobCache[key] = norm(parts.join(' '));
    }
    return blobCache[key];
  }

  function visibleEntries() {
    var q = norm(query).trim().split(/\s+/).filter(Boolean);
    var found = entries.filter(function (e) {
      if (activeTag && (e.tags || []).indexOf(activeTag) === -1) return false;
      if (!q.length) return true;
      var blob = blobOf(e);
      return q.every(function (w) { return blob.indexOf(w) !== -1; });
    });
    /* «entries» está ordenado de más nueva a más antigua; para el otro sentido se invierte. */
    return sortDir === 'asc' ? found.reverse() : found;
  }

  function updateSort() {
    if (!sortBtn) return;
    var label = tr(sortDir === 'asc' ? 'archiveSortAsc' : 'archiveSortDesc');
    if (sortLabel) sortLabel.textContent = label;
    sortBtn.classList.toggle('is-asc', sortDir === 'asc');
    var title = tr('archiveSortTitle');
    sortBtn.setAttribute('aria-label', title + ': ' + label);
    sortBtn.title = title + ': ' + label;
    sortBtn.hidden = entries.length < 2;
  }

  /* ---------- Utilidades DOM ---------- */
  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  /* Portada en vídeo (como un GIF): quieta en el primer fotograma hasta que se pone el cursor
     encima de la tarjeta. Opcional: "coverPoster" en archive.js como imagen de reposo. */
  function coverVideo(entry, fig) {
    var v = document.createElement('video');
    v.className = 'arc-cover-video';
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('aria-hidden', 'true');
    v.preload = 'metadata';
    v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;';
    if (entry.coverPoster) v.poster = asset(entry.coverPoster);
    v.addEventListener('error', function () { fig.classList.add('is-broken'); v.remove(); });
    v.src = asset(entry.cover) + (entry.coverPoster ? '' : '#t=0.001');   /* #t: pinta el primer fotograma */
    return v;
  }

  function playOnHover(card) {
    var v = card.querySelector('.arc-cover-video');
    if (!v) return;
    var play = function () {
      var p = v.play();
      if (p && typeof p.catch === 'function') p.catch(function () { });
    };
    var stop = function () { v.pause(); };
    card.addEventListener('mouseenter', play);
    card.addEventListener('mouseleave', stop);
    card.addEventListener('focusin', play);
    card.addEventListener('focusout', stop);
  }

  function coverFigure(entry, cls) {
    var fig = el('div', cls);
    if (entry.cover && /\.(mp4|m4v|webm|ogv|mov)(?:[?#]|$)/i.test(entry.cover)) {
      fig.style.position = 'relative';
      fig.appendChild(coverVideo(entry, fig));
    } else if (entry.cover) {
      /* Dos copias: una desenfocada de fondo (rellena huecos) y la portada entera encima. */
      var bg = document.createElement('img');
      bg.className = 'arc-cover-bg';
      bg.alt = '';
      bg.setAttribute('aria-hidden', 'true');
      bg.decoding = 'async';
      bg.loading = 'lazy';
      var img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.loading = 'lazy';
      img.addEventListener('error', function () { fig.classList.add('is-broken'); img.remove(); bg.remove(); });
      bg.src = asset(entry.cover);
      img.src = asset(entry.cover);
      fig.appendChild(bg);
      fig.appendChild(img);
    } else {
      fig.classList.add('is-broken');
    }
    var ph = el('span', 'arc-cover-ph');
    ph.innerHTML = ICON_FISH;
    fig.appendChild(ph);
    return fig;
  }

  function metaRow(entry, t) {
    var row = el('div', 'arc-meta');
    var f = formatDate(entry.date);
    var time = el('time', 'arc-date', f.label);
    if (f.iso) time.setAttribute('datetime', f.iso);
    row.appendChild(time);
    row.appendChild(el('span', 'arc-read', tr('archiveMinRead', { n: readMinutes(t) })));
    return row;
  }

  function tagChips(entry) {
    if (!(entry.tags || []).length) return null;
    var wrap = el('span', 'arc-chips');
    entry.tags.forEach(function (k) { wrap.appendChild(el('span', 'arc-chip', tagLabel(k))); });
    return wrap;
  }

  /* ---------- Barra de búsqueda y temas ---------- */
  /* Temas en el orden en que se introdujeron: se recorren las entradas de la más antigua a la
     más nueva (a igual fecha, en el orden de archive.js) y cada tema entra la primera vez que aparece.
     No depende del botón de orden de la lista. «Todos» se añade siempre delante. */
  function tagsByIntroduction() {
    var used = [];
    entries.slice().sort(function (a, b) {
      return (dateKey(a.date) - dateKey(b.date)) || (fileOrder[a.id] - fileOrder[b.id]);
    }).forEach(function (e) {
      (e.tags || []).forEach(function (k) { if (k && used.indexOf(k) === -1) used.push(k); });
    });
    return used;
  }

  function renderToolbar() {
    var used = tagsByIntroduction();
    if (used.indexOf(activeTag) === -1) activeTag = '';

    if (tagsEl) {
      tagsEl.textContent = '';
      tagsEl.hidden = used.length < 2;
      if (used.length > 1) {
        [''].concat(used).forEach(function (k) {
          var b = el('button', 'arc-tag' + (k === activeTag ? ' is-active' : ''), k ? tagLabel(k) : tr('archiveAll'));
          b.type = 'button';
          b.setAttribute('data-tag', k);
          b.setAttribute('aria-pressed', k === activeTag ? 'true' : 'false');
          tagsEl.appendChild(b);
        });
      }
    }
    if (searchEl && searchEl.parentNode) searchEl.parentNode.hidden = entries.length < 2;
  }

  /* ---------- Lista ---------- */
  function renderList() {
    var shown = visibleEntries();
    list.textContent = '';
    if (emptyEl) emptyEl.hidden = entries.length > 0;
    if (noResultsEl) noResultsEl.hidden = !entries.length || shown.length > 0;
    if (countEl) {
      countEl.textContent = entries.length ? tr(shown.length === 1 ? 'archiveCountOne' : 'archiveCountMany', { n: shown.length }) : '';
    }

    var frag = document.createDocumentFragment();
    shown.forEach(function (entry, i) {
      var t = text(entry);
      var card = el('article', 'arc-card');
      card.setAttribute('data-id', entry.id);
      card.style.setProperty('--i', Math.min(i, 8));
      card.appendChild(coverFigure(entry, 'arc-cover'));
      var body = el('div', 'arc-card-body');
      var meta = metaRow(entry, t);
      var chips = tagChips(entry);
      if (chips) meta.appendChild(chips);
      body.appendChild(meta);
      body.appendChild(el('h2', 'arc-card-title', t.title || ''));
      body.appendChild(el('p', 'arc-card-text', excerptOf(t)));
      var more = el('button', 'arc-more', tr('archiveRead'));
      more.type = 'button';
      body.appendChild(more);
      card.appendChild(body);
      playOnHover(card);
      frag.appendChild(card);
    });
    list.appendChild(frag);
  }

  function refreshList() { renderToolbar(); updateSort(); renderList(); }

  /* ---------- Entrada abierta ---------- */
  /* Minutos de lectura junto a «Archivo» (kicker). Solo visible con una entrada abierta. */
  var kickerEl = view.querySelector(':scope > .v-kicker');
  var kickerMin = null;
  function setKickerMinutes(t) {
    if (!kickerEl) return;
    if (!kickerMin) {
      kickerMin = el('span', 'arc-kicker-min');
      kickerEl.appendChild(kickerMin);
    }
    if (t) { kickerMin.textContent = tr('archiveMin', { n: readMinutes(t) }); kickerMin.hidden = false; }
    else { kickerMin.hidden = true; }
  }

  function renderArticle(entry) {
    var t = text(entry);
    setKickerMinutes(t);
    articleBody.textContent = '';

    /* Cabecera propia (imagen o vídeo) arriba del todo, antes de la fecha y el título.
       Solo si la entrada define "header"; la portada de la tarjeta no se repite aquí. */
    var hero = headerFigure(entry, t);
    if (hero) articleBody.appendChild(hero);

    var head = metaRow(entry, t);
    var chips = tagChips(entry);
    if (chips) head.appendChild(chips);
    articleBody.appendChild(head);
    articleBody.appendChild(el('h1', 'arc-article-title', t.title || ''));

    var prose = el('div', 'arc-prose');
    (t.body || []).forEach(function (item) {
      if (typeof item === 'string') {
        prose.appendChild(el('p', null, item));
      } else if (item && item.heading) {
        var h2 = el('h2', null, item.heading);
        var ha = normAlign(item.align);
        if (ha) h2.classList.add('arc-h-' + ha);
        prose.appendChild(h2);
      } else if (item && item.img) {
        var fig = el('figure', 'arc-figure');
        var img = document.createElement('img');
        img.alt = item.alt || item.caption || '';
        img.decoding = 'async';
        img.loading = 'lazy';
        img.addEventListener('error', function () { fig.classList.add('is-broken'); });
        img.src = asset(item.img);
        fig.appendChild(img);
        if (item.caption) fig.appendChild(el('figcaption', null, item.caption));
        prose.appendChild(placeFigure(fig, item));
      } else if (item && item.video) {
        prose.appendChild(placeFigure(videoFigure(item), item));
      }
    });
    articleBody.appendChild(prose);

    updateProgress();
  }

  /* ---------- Cabecera de la entrada ----------
     header: 'ruta.jpg'                        → imagen
     header: 'ruta.mp4' / enlace YouTube/Vimeo → vídeo (se detecta por la extensión o el enlace)
     header: { video: 'ruta.mp4', poster: 'img.jpg', autoplay: true } → vídeo con opciones
     header: { img: 'ruta.jpg' }               → imagen (forma larga)
     Cada idioma puede tener su propia cabecera poniendo "header" dentro de es / en. */
  var VIDEO_EXT = /\.(mp4|m4v|webm|ogv|ogg|mov)(?:[?#]|$)/i;

  function headerFigure(entry, t) {
    var h = t.header || entry.header;
    if (!h) return null;
    var cfg = typeof h === 'string' ? (VIDEO_EXT.test(h) || embedUrl(h) ? { video: h } : { img: h }) : h;
    var caption = t.headerCaption || cfg.caption || '';

    if (cfg.video) {
      var vfig = videoFigure({
        video: cfg.video, poster: cfg.poster, autoplay: cfg.autoplay, loop: cfg.loop,
        controls: cfg.controls, alt: cfg.alt || caption, caption: caption
      });
      vfig.className = 'arc-article-cover arc-video';
      return placeFigure(vfig, cfg);
    }
    if (!cfg.img) return null;

    var fig = el('figure', 'arc-article-cover');
    var img = document.createElement('img');
    img.alt = cfg.alt || caption;
    img.decoding = 'async';
    img.addEventListener('error', function () { fig.remove(); });
    img.src = asset(cfg.img);
    fig.appendChild(img);
    if (caption) fig.appendChild(el('figcaption', null, caption));
    return placeFigure(fig, cfg);
  }

  /* Alineación: 'left' | 'right' | 'center' (también 'izquierda' | 'derecha' | 'centro').
     · align        → imagen o vídeo (y width opcional). En el texto, left/right flotan y el
                      texto los rodea; en la cabecera solo se alinean. Sin align ocupa todo el ancho.
     · captionAlign → alineación del pie (caption) respecto al contenido. */
  function normAlign(v) {
    v = String(v || '').toLowerCase().trim();
    if (v === 'izquierda') return 'left';
    if (v === 'derecha') return 'right';
    if (v === 'centro') return 'center';
    return (v === 'left' || v === 'right' || v === 'center') ? v : '';
  }

  function placeFigure(fig, cfg) {
    cfg = cfg || {};
    var ca = normAlign(cfg.captionAlign);
    if (ca) fig.classList.add('arc-cap-' + ca);
    var al = normAlign(cfg.align);
    if (!al) return fig;
    fig.classList.add('arc-align-' + al);
    var w = cfg.width;
    if (typeof w === 'number') w = w + '%';
    if (w && /^\d+(\.\d+)?(%|px|rem|em|vw)$/.test(String(w).trim())) fig.style.setProperty('--arc-w', String(w).trim());
    return fig;
  }

  /* ---------- Vídeo ---------- */
  function embedUrl(src) {
    var m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(src);
    if (m) return 'https://www.youtube-nocookie.com/embed/' + m[1];
    m = /vimeo\.com\/(?:video\/)?(\d+)/.exec(src);
    if (m) return 'https://player.vimeo.com/video/' + m[1];
    return '';
  }

  function videoFigure(item) {
    var fig = el('figure', 'arc-figure arc-video');
    var label = item.alt || item.caption || '';
    var sources = [].concat(item.video).filter(Boolean).map(String);
    var embed = sources.length === 1 ? embedUrl(sources[0]) : '';

    if (embed) {
      var frame = document.createElement('iframe');
      frame.src = embed;
      frame.title = label || 'Video';
      frame.loading = 'lazy';
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      fig.appendChild(frame);
    } else {
      var v = document.createElement('video');
      var auto = !!item.autoplay && !reduceMotion;   /* autoplay = clip tipo GIF: silenciado y en bucle */
      var custom = item.controls === false;   /* sin barra de controles: botón de play en el centro */
      v.controls = !custom;
      v.preload = 'metadata';
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      /* El navegador solo deja autoplay en silencio; con controls:false no se fuerza el bucle. */
      if (auto) { v.muted = true; v.autoplay = true; if (!custom) v.loop = true; }
      if (item.loop) v.loop = true;
      if (item.poster) v.poster = asset(item.poster);
      if (label) v.setAttribute('aria-label', label);
      var fails = 0;
      var failed = function (why) {
        if (fig.classList.contains('is-broken')) return;
        fig.classList.add('is-broken');
        var abs = sources.map(function (src) { try { return new URL(asset(src), location.href).href; } catch (e) { return src; } });
        console.warn('[archive] No se pudo reproducir el vídeo (' + why + '):', abs.join(' | '));
        var box = el('div', 'arc-video-error');
        box.appendChild(el('strong', null, window.abyssT ? window.abyssT('arcVideoError') : ''));
        v.parentNode.insertBefore(box, v);
      };
      v.addEventListener('error', function () { failed('formato o códec no compatible'); });
      sources.forEach(function (src) {
        var s = document.createElement('source');
        s.src = asset(src);
        var ext = (src.split(/[?#]/)[0].split('.').pop() || '').toLowerCase();
        if (ext === 'mp4' || ext === 'm4v') s.type = 'video/mp4';
        else if (ext === 'webm') s.type = 'video/webm';
        else if (ext === 'ogv' || ext === 'ogg') s.type = 'video/ogg';
        else if (ext === 'mov') s.type = 'video/quicktime';
        s.addEventListener('error', function () { if (++fails >= sources.length) failed('archivo no encontrado o formato no admitido'); });
        v.appendChild(s);
      });
      if (custom) {
        var wrap = el('div', 'arc-video-box');
        var btn = el('button', 'arc-video-play');
        btn.type = 'button';
        btn.innerHTML = ICON_PLAY;
        var playLabel = tr('archiveVideoPlay');
        if (playLabel) { btn.setAttribute('aria-label', playLabel); btn.title = playLabel; }
        var toggle = function () {
          if (v.paused || v.ended) { var p = v.play(); if (p && p.catch) p.catch(function () { }); }
          else v.pause();
        };
        var sync = function () { wrap.classList.toggle('is-playing', !v.paused && !v.ended); };
        btn.addEventListener('click', toggle);
        v.addEventListener('click', toggle);
        v.tabIndex = 0;
        v.addEventListener('keydown', function (e) {
          if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); }
        });
        ['play', 'playing', 'pause', 'ended'].forEach(function (ev) { v.addEventListener(ev, sync); });
        wrap.appendChild(v);
        wrap.appendChild(btn);
        fig.appendChild(wrap);
        sync();
      } else {
        fig.appendChild(v);
      }
    }
    if (item.caption) fig.appendChild(el('figcaption', null, item.caption));
    return fig;
  }

  /* Para la reproducción al salir de la entrada o de la vista. */
  function stopMedia() {
    articleBody.querySelectorAll('video').forEach(function (v) { try { v.pause(); } catch (e) { } });
    articleBody.querySelectorAll('.arc-video iframe').forEach(function (f) { var s = f.src; f.src = 'about:blank'; f.src = s; });
  }

  /* Chispas azules: ráfaga sutil al terminar el artículo. */
  var sparksEl = null;
  function burstSparks() {
    if (!progressEl || reduceMotion) return;
    if (sparksEl) sparksEl.remove();
    sparksEl = el('span', 'arc-sparks');
    sparksEl.setAttribute('aria-hidden', 'true');
    var n = 16;
    for (var k = 0; k < n; k++) {
      var s = document.createElement('span');
      var angle = (Math.random() * 2 - 1) * Math.PI * 0.85 - Math.PI / 2;   /* abanico hacia arriba y los lados */
      var dist = 14 + Math.random() * 30;
      s.style.setProperty('--dx', (Math.cos(angle) * dist).toFixed(1) + 'px');
      s.style.setProperty('--dy', (Math.sin(angle) * dist).toFixed(1) + 'px');
      s.style.setProperty('--s', (1.2 + Math.random() * 1.6).toFixed(1) + 'px');
      s.style.setProperty('--dur', (0.7 + Math.random() * 0.7).toFixed(2) + 's');
      s.style.setProperty('--delay', (Math.random() * 0.18).toFixed(2) + 's');
      sparksEl.appendChild(s);
    }
    progressEl.appendChild(sparksEl);
    var mine = sparksEl;
    setTimeout(function () { if (mine.parentNode) mine.remove(); if (sparksEl === mine) sparksEl = null; }, 1800);
  }

  function setDone(done) {
    if (!progressEl || progressEl.classList.contains('is-done') === done) return;
    progressEl.classList.toggle('is-done', done);
    if (done) burstSparks();
  }

  function updateProgress() {
    if (!progressEl || !articleBody || currentId === null) return;
    var max = articleBody.scrollHeight - articleBody.clientHeight;
    var p = max > 1 ? Math.min(1, Math.max(0, articleBody.scrollTop / max)) : 0;
    progressEl.style.setProperty('--p', p.toFixed(3));
    /* Histéresis: termina al llegar al final y se rearma al subir un poco */
    if (p >= 0.99) setDone(true);
    else if (p < 0.97) setDone(false);
  }

  /* ---------- Navegación lista ↔ entrada ---------- */
  function openEntry(id) {
    var entry = byId(id);
    if (!entry) return;
    if (currentId === null) listScroll = scroller ? scroller.scrollTop : 0;
    currentId = id;
    renderArticle(entry);
    view.classList.add('is-reading');
    list.hidden = true;
    article.hidden = false;
    articleBody.scrollTop = 0;
    if (scroller) scroller.scrollTop = 0;
    setDone(false);
    updateProgress();
    if (backBtn) backBtn.focus({ preventScroll: true });
    if (window.abyssTrack) {
      var arcTitle = (entry.title && (typeof entry.title === 'object' ? (entry.title.es || entry.title.en || '') : entry.title)) || '';
      window.abyssTrack('ver_articulo_archivo', {
        articulo_id: id,
        articulo_titulo: arcTitle
      });
    }
  }

  function closeEntry(restore) {
    if (currentId === null) return;
    var id = currentId;
    currentId = null;
    stopMedia();
    view.classList.remove('is-reading');
    setKickerMinutes(null);
    article.hidden = true;
    list.hidden = false;
    if (progressEl) { progressEl.style.setProperty('--p', 0); progressEl.classList.remove('is-done'); }
    if (sparksEl) { sparksEl.remove(); sparksEl = null; }
    if (restore && scroller) scroller.scrollTop = listScroll;
    var card = list.querySelector('.arc-card[data-id="' + id + '"]');
    var again = card && card.querySelector('.arc-more');
    if (again && restore) again.focus({ preventScroll: true });
  }

  list.addEventListener('click', function (e) {
    var card = e.target.closest && e.target.closest('.arc-card');
    if (card) openEntry(card.getAttribute('data-id'));
  });
  if (backBtn) backBtn.addEventListener('click', function () { closeEntry(true); });
  articleBody.addEventListener('scroll', function () { if (currentId !== null) updateProgress(); }, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });

  if (tagsEl) tagsEl.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.arc-tag');
    if (!b) return;
    activeTag = b.getAttribute('data-tag') || '';
    refreshList();
    var again = Array.prototype.filter.call(tagsEl.querySelectorAll('.arc-tag'), function (el) {
      return (el.getAttribute('data-tag') || '') === activeTag;
    })[0];
    if (again) again.focus({ preventScroll: true });
  });

  if (sortBtn) sortBtn.addEventListener('click', function () {
    sortDir = sortDir === 'asc' ? 'desc' : 'asc';
    try { window.localStorage.setItem('abyssal-archive-order', sortDir); } catch (e) { }
    updateSort();
    renderList();
  });

  if (searchEl) searchEl.addEventListener('input', function () {
    query = searchEl.value;
    renderList();
  });

  /* Esc: vuelve a la lista. */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (currentId !== null && view.classList.contains('active')) closeEntry(true);
  }, true);

  /* Al pulsar «Archivo» en el menú se vuelve siempre a la lista. */
  var menuBtn = document.querySelector('.menu button[data-view="archive"]');
  if (menuBtn) menuBtn.addEventListener('click', function () { closeEntry(false); });

  /* Si la vista Archivo deja de estar activa (se cambia de sección), se paran los vídeos. */
  new MutationObserver(function () {
    if (!view.classList.contains('active') && currentId !== null) stopMedia();
  }).observe(view, { attributes: true, attributeFilter: ['class'] });

  /* Anima los textos visibles del archivo con el mismo efecto scramble que el resto de la web. */
  function scrambleArchiveScope(scope, selectors) {
    if (!scope || typeof window.abyssScramble !== 'function') return;
    var vw = window.innerWidth, vh = window.innerHeight;
    scope.querySelectorAll(selectors).forEach(function (node) {
      if (!node.textContent || !node.getClientRects().length) return;
      /* Solo nodos hoja (evita destruir hijos HTML si los hubiera). */
      if (node.children && node.children.length) return;
      var r = node.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) return;
      window.abyssScramble(node, node.textContent);
    });
  }

  /* Al cambiar de idioma se vuelve a pintar con los textos del idioma nuevo y efecto scramble. */
  window.addEventListener('abyss:languagechange', function (e) {
    var shouldAnimate = !!(e && e.detail && e.detail.animate && view.classList.contains('active'));
    blobCache = {};
    refreshList();
    if (currentId !== null) {
      var entry = byId(currentId), keep = articleBody.scrollTop;
      if (entry) { renderArticle(entry); articleBody.scrollTop = keep; }
      if (shouldAnimate) {
        scrambleArchiveScope(view, '.arc-kicker-min, .arc-article-title, figcaption, .arc-read, .arc-date, .arc-chip, .arc-prose p, .arc-prose h2');
      }
    } else if (shouldAnimate) {
      scrambleArchiveScope(view, '.arc-tag, .arc-card-title, .arc-card-excerpt, .arc-date, .arc-chip, .arc-empty');
    }
  });

  refreshList();

  /* Página de artículo generada por build-seo: trae el texto ya escrito (para buscadores y sin JS);
     aquí se abre el artículo completo para que funcionen sus imágenes, vídeos y el botón «Volver». */
  var routeMeta = document.querySelector('meta[name="abyss-route"][data-article]');
  if (routeMeta && byId(routeMeta.getAttribute('data-article'))) openEntry(routeMeta.getAttribute('data-article'));
})();
