/* Muro de comentarios. Los publicados están en public/data/comments.js.
   GitHub Pages no puede escribir archivos: cada comentario nuevo te llega por
   correo (Web3Forms, como el formulario de contacto) y tú lo añades al array. */
(function () {
  'use strict';

  var ACCESS_KEY = '7976e716-1432-4ddf-b39b-b7efe0419e87';
  var PAGE_SIZE = 6;
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

  var root = document.getElementById('comments');
  if (!root) return;
  var form = root.querySelector('form');
  var list = root.querySelector('.comments-list');
  var status = root.querySelector('.comments-status');
  var countEl = root.querySelector('.comments-count');
  var charEl = root.querySelector('.comments-char');
  var controls = root.querySelector('.comments-controls');
  var searchInput = root.querySelector('.comments-search');
  var sortButtons = root.querySelectorAll('.comments-sort-btn');
  var noResults = root.querySelector('.comments-no-results');
  var moreBtn = root.querySelector('.comments-more');
  var button = form.querySelector('button[type="submit"]');
  var nameInput = form.elements.name;
  var messageInput = form.elements.message;

  var rows = [];
  var statusKey = '';
  var statusKind = '';
  var query = '';
  var sortOrder = 'newest';
  var visibleLimit = PAGE_SIZE;

  function t(key) { return window.abyssT ? window.abyssT(key) : ''; }

  function norm(text) {
    var str = String(text || '').toLowerCase();
    return str.normalize ? str.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : str;
  }

  function say(key, kind) {
    statusKey = key || '';
    statusKind = kind || '';
    status.classList.remove('is-error', 'is-success');
    if (statusKind === 'error') status.classList.add('is-error');
    else if (statusKind === 'success') status.classList.add('is-success');

    var msg = statusKey ? t(statusKey) : '';
    if (statusKind === 'success' && msg) {
      status.innerHTML = '<span class="comments-status-icon" aria-hidden="true">' + CHECK + '</span><span></span>';
      status.lastChild.textContent = msg;
    } else {
      status.textContent = msg;
    }
  }

  function node(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;   /* textContent: nadie puede inyectar HTML */
    return el;
  }

  function updateCount() {
    if (!countEl) return;
    if (!rows.length) {
      countEl.hidden = true;
      countEl.textContent = '';
      return;
    }
    var label = rows.length === 1
      ? (t('commentsCountOne') || '1')
      : (t('commentsCountMany') || '{n}').replace('{n}', String(rows.length));
    countEl.textContent = label;
    countEl.hidden = false;
  }

  function updateChar() {
    if (!charEl || !messageInput) return;
    var len = messageInput.value.length;
    var max = Number(messageInput.getAttribute('maxlength')) || 600;
    charEl.textContent = len + ' / ' + max;
    charEl.classList.toggle('is-near', len >= max * 0.9);
  }

  function getFiltered() {
    var needle = norm(query).trim();
    var filtered = needle
      ? rows.filter(function (row) { return norm(row.name + ' ' + row.message).indexOf(needle) !== -1; })
      : rows.slice();

    filtered.sort(function (x, y) {
      var cmp = String(x.date).localeCompare(String(y.date));
      return sortOrder === 'oldest' ? cmp : -cmp;
    });
    return filtered;
  }

  function render() {
    var lang = document.documentElement.lang || 'es';
    var filtered = getFiltered();
    var slice = filtered.slice(0, visibleLimit);

    list.textContent = '';
    updateCount();

    if (controls) controls.hidden = !rows.length;
    if (noResults) noResults.hidden = !(rows.length && !filtered.length);

    slice.forEach(function (row) {
      var item = node('li', 'comment-item');
      var head = node('div', 'comment-head');
      head.appendChild(node('strong', 'comment-author', row.name));
      head.appendChild(node('time', 'comment-date', new Date(row.date).toLocaleDateString(lang, { dateStyle: 'medium' })));
      item.appendChild(head);
      item.appendChild(node('p', 'comment-body', row.message));
      list.appendChild(item);
    });

    if (moreBtn) {
      var remaining = filtered.length - slice.length;
      if (remaining > 0) {
        moreBtn.textContent = (t('commentsShowMore') || 'Mostrar más ({n})').replace('{n}', String(remaining));
        moreBtn.hidden = false;
      } else {
        moreBtn.hidden = true;
      }
    }
  }

  function load() {
    rows = Array.isArray(window.ABYSS_COMMENTS) ? window.ABYSS_COMMENTS.slice() : [];
    render();
    if (!rows.length && !statusKey) say('commentsEmpty');
  }

  if (controls) {
    controls.addEventListener('keydown', function (e) { e.stopPropagation(); });
  }

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      query = searchInput.value;
      visibleLimit = PAGE_SIZE;
      render();
    });
  }

  Array.prototype.forEach.call(sortButtons, function (btn) {
    btn.addEventListener('click', function () {
      var next = btn.getAttribute('data-sort') || 'newest';
      if (next === sortOrder) return;
      sortOrder = next;
      visibleLimit = PAGE_SIZE;
      Array.prototype.forEach.call(sortButtons, function (b) {
        var active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      render();
    });
  });

  if (moreBtn) {
    moreBtn.addEventListener('click', function () {
      visibleLimit += PAGE_SIZE;
      render();
    });
  }

  form.addEventListener('keydown', function (e) { e.stopPropagation(); });

  [nameInput, messageInput].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', function () {
      if (statusKind === 'error') say('');
      if (el === messageInput) updateChar();
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (form.elements.website.value) return;   /* trampa antispam */
    var name = nameInput.value.trim();
    var message = messageInput.value.trim();
    if (name.length < 2 || message.length < 3) {
      say('commentsInvalid', 'error');
      if (name.length < 2) nameInput.focus({ preventScroll: true });
      else messageInput.focus({ preventScroll: true });
      return;
    }
    button.disabled = true;
    say('commentsSending');
    var entry = { date: new Date().toISOString().slice(0, 10), name: name, message: message };
    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: ACCESS_KEY,
        subject: '[ABYSSDB] Comentario de ' + name,
        from_name: 'ABYSSDB',
        name: name,
        message: message,
        json: JSON.stringify(entry)
      })
    })
      .then(function (res) { return res.json(); })
      .then(function (json) {
        if (!json.success) throw new Error(json.message);
        form.reset();
        updateChar();
        say('commentsPending', 'success');
      })
      .catch(function () { say('commentsFail', 'error'); })
      .then(function () { button.disabled = false; });
  });

  window.addEventListener('abyss:languagechange', function () { render(); say(statusKey, statusKind); });

  updateChar();
  load();
})();
