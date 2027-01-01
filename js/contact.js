(function () {
  'use strict';

  /* Los enlaces se editan en public/data/social.js. Se leen cada vez que hacen falta,
     no al arrancar: así da igual si social.js se carga antes o después de este script. */

  var root = document.querySelector('.contact');
  if (!root) return;

  /* El correo no está escrito en ningún sitio: se compone solo cuando una persona lo pide,
     para que los robots que rastrean direcciones no lo encuentren en el código. */
  function address() {
    var user = ['maet', 'bdssyba'].join('').split('').reverse().join('');
    var host = ['gmail', 'com'].join(String.fromCharCode(46));
    return user + String.fromCharCode(64) + host;
  }

  var channelsBox = root.querySelector('.contact-channels');
  var panel = root.querySelector('.contact-mail');
  var output = root.querySelector('.contact-address');
  var status = root.querySelector('.contact-status');
  if (!channelsBox || !panel || !output || !status) return;

  /* La ficha de red de la versión anterior ya no se usa. */
  if (!panel.id) panel.id = 'contactMail';

  function t(key) { return key && window.abyssT ? window.abyssT(key) : ''; }

  function urlOf(name, fallbackUrl) {
    var social = window.ABYSS_SOCIAL || {};
    var url = Object.prototype.hasOwnProperty.call(social, name) ? social[name] : fallbackUrl;
    return typeof url === 'string' && url.indexOf('https://') === 0 ? url : '';
  }

  /* Clave específica de una red (p. ej. contactFollowOn_discord) o, si no existe, la genérica. */
  function keyFor(prefix, name, fallback) {
    return t(prefix + '_' + name) ? prefix + '_' + name : fallback;
  }

  /* Datos que se deducen del propio enlace: sin textos escritos aquí. */
  var GENERIC_PATHS = ['channel', 'c', 'user', 'users', 'pages', 'profile.php', 'in', 'company', 'groups', 'people', 'share', 'invite'];

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (error) { return ''; }
  }

  function handleOf(url) {
    try {
      var segment = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean)[0] || '');
      if (/^@?[\w.\-]{2,40}$/.test(segment) && GENERIC_PATHS.indexOf(segment.toLowerCase()) < 0) {
        return '@' + segment.replace(/^@/, '');
      }
    } catch (error) { }
    return '';
  }

  /* Iconos de interfaz (marcado fijo, sin datos de nadie) */
  var ARROW = '<span class="ch-cta-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></span>';
  var CHEVRON = '<span class="ch-cta-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span>';
  var COPY = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

  function make(tag, className) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  /* ---------- Tarjetas: se construyen a partir de los botones [data-contact] ---------- */
  var cards = [];
  var byName = {};
  var mailOpen = false;

  Array.prototype.forEach.call(channelsBox.querySelectorAll('[data-contact]'), function (button, index) {
    var name = button.getAttribute('data-contact');
    var fallbackUrl = button.getAttribute('data-url') || '';
    var isMail = name === 'email';
    var icon = button.querySelector('svg');

    var el = make('div', 'ch');
    el.setAttribute('data-net', name);
    el.style.setProperty('--i', index);

    var head = make('div', 'ch-head');
    var iconBox = make('span', 'ch-icon');
    iconBox.setAttribute('aria-hidden', 'true');
    if (icon) iconBox.appendChild(icon.cloneNode(true));
    var badge = make('span', 'ch-badge');
    head.appendChild(iconBox);
    head.appendChild(badge);

    var title = make('h3', 'ch-name');
    var handle = make('p', 'ch-handle');

    var foot = make('div', 'ch-foot');
    var cta;
    if (isMail) {
      cta = make('button', 'ch-cta');
      cta.type = 'button';
      cta.setAttribute('aria-controls', panel.id);
      cta.setAttribute('aria-expanded', 'false');
    } else {
      cta = make('a', 'ch-cta');
      cta.target = '_blank';
      cta.rel = 'noopener noreferrer';
    }
    var label = make('span', 'ch-cta-label');
    cta.appendChild(label);
    cta.insertAdjacentHTML('beforeend', isMail ? CHEVRON : ARROW);
    foot.appendChild(cta);

    var copy = null;
    if (!isMail) {
      copy = make('button', 'ch-copy');
      copy.type = 'button';
      copy.innerHTML = COPY;
      foot.appendChild(copy);
    }

    var mark = make('span', 'ch-mark');
    mark.setAttribute('aria-hidden', 'true');
    if (icon) mark.appendChild(icon.cloneNode(true));

    el.appendChild(mark);
    el.appendChild(head);
    el.appendChild(title);
    el.appendChild(handle);
    el.appendChild(foot);

    var card = { name: name, fallbackUrl: fallbackUrl, isMail: isMail, el: el, badge: badge, title: title, handle: handle,
      foot: foot, cta: cta, label: label, copy: copy };
    cards.push(card);
    byName[name] = card;
  });

  channelsBox.textContent = '';
  cards.forEach(function (card) { channelsBox.appendChild(card.el); });

  var live = make('p', 'ch-status');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  channelsBox.insertAdjacentElement('afterend', live);

  /* El panel va siempre justo después de la tarjeta de correo y ocupa todo el ancho.
     "dense" deja que en escritorio las demás tarjetas sigan en la primera fila. */
  if (byName.email) {
    byName.email.el.insertAdjacentElement('afterend', panel);
    channelsBox.style.gridAutoFlow = 'row dense';
    panel.style.gridColumn = '1 / -1';
    panel.style.width = '100%';
    panel.style.boxSizing = 'border-box';
  }

  /* Rellena una tarjeta con su estado y su idioma actuales. */
  function update(card) {
    var url = card.isMail ? '' : urlOf(card.name, card.fallbackUrl);
    var active = card.isMail || !!url;
    var netName = card.isMail ? (t('contactMailName') || card.name)
      : (t('contactNet_' + card.name) || hostOf(url) || card.name);

    card.el.classList.toggle('is-soon', !active);
    card.title.textContent = netName;

    var handle = !card.isMail && url ? (handleOf(url) || t(keyFor('contactProfile', card.name, ''))) : '';
    card.handle.textContent = handle;
    card.handle.hidden = !handle;

    /* Sin descripción: solo el estado, y únicamente cuando el canal aún no está disponible. */
    card.badge.textContent = active ? '' : t('contactSoon');
    card.badge.hidden = active;
    card.foot.hidden = !active;

    if (url && !card.cta.parentNode) card.foot.insertBefore(card.cta, card.copy);

    if (card.isMail) {
      card.label.textContent = t(mailOpen ? 'contactEmailHide' : 'contactEmailHint');
      card.cta.setAttribute('aria-expanded', String(mailOpen));
    } else if (url) {
      card.cta.href = url;
      /* Etiqueta corta y de una sola línea; el nombre completo de la acción va en aria-label. */
      card.label.textContent = t(keyFor('contactFollowShort', card.name, 'contactFollowShort'));
      card.cta.setAttribute('aria-label',
        t(keyFor('contactFollowOn', card.name, 'contactFollowOn')).replace('{name}', netName));
      card.copy.setAttribute('aria-label', t('contactCopyLink'));
      card.copy.title = t('contactCopyLink');
    } else {
      card.cta.remove();   /* sin destino no se deja un enlace sin href */
    }
  }

  function refreshAll() {
    cards.forEach(update);
  }

  function renderMail() {
    panel.hidden = !mailOpen;
    output.textContent = mailOpen ? address() : '';
    status.textContent = '';
    if (byName.email) {
      byName.email.el.classList.toggle('is-open', mailOpen);
      update(byName.email);
    }
  }

  /* ---------- Interacción ---------- */
  var doneTimer = 0;

  channelsBox.addEventListener('click', function (event) {
    if (!event.isTrusted) return;
    var el = event.target.closest('.ch');
    var card = el && byName[el.getAttribute('data-net')];
    if (!card) return;

    if (card.isMail && event.target.closest('.ch-cta')) {
      mailOpen = !mailOpen;                    /* pulsar de nuevo lo oculta */
      renderMail();
      /* Al abrir, baja hasta el formulario (sin enfocar, para no abrir el teclado del móvil). */
      if (mailOpen) {
        var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        panel.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
      }
    } else if (!card.isMail && event.target.closest('.ch-copy')) {
      var url = urlOf(card.name, card.fallbackUrl);
      if (!url) return;
      var done = function () {
        live.textContent = t('contactLinkCopied');
        card.copy.classList.add('is-done');
        card.copy.innerHTML = CHECK;
        clearTimeout(doneTimer);
        doneTimer = setTimeout(function () {
          card.copy.classList.remove('is-done');
          card.copy.innerHTML = COPY;
          live.textContent = '';
        }, 2200);
      };
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(done, function () { live.textContent = t('contactLinkCopyFail'); });
      } else {
        live.textContent = t('contactLinkCopyFail');
      }
    }
  });

  /* Foco de luz que sigue al cursor dentro de la tarjeta (una escritura por fotograma). */
  var frame = 0;
  var moved = null;
  channelsBox.addEventListener('pointermove', function (event) {
    if (event.pointerType === 'touch' || !window.requestAnimationFrame) return;
    var el = event.target.closest && event.target.closest('.ch');
    if (!el) return;
    moved = { el: el, x: event.clientX, y: event.clientY };
    if (frame) return;
    frame = window.requestAnimationFrame(function () {
      frame = 0;
      var rect = moved.el.getBoundingClientRect();
      moved.el.style.setProperty('--mx', (moved.x - rect.left) + 'px');
      moved.el.style.setProperty('--my', (moved.y - rect.top) + 'px');
    });
  }, { passive: true });

  function say(key, kind) {
    status.classList.remove('is-error', 'is-success');
    if (kind === 'error') status.classList.add('is-error');
    else if (kind === 'success') status.classList.add('is-success');
    var msg = t(key) || '';
    if (kind === 'success' && msg) {
      status.innerHTML = '<span class="contact-status-icon" aria-hidden="true">' + CHECK + '</span><span></span>';
      status.lastChild.textContent = msg;
    } else {
      status.textContent = msg;
    }
  }

  panel.addEventListener('click', function (event) {
    var button = event.target.closest('[data-mail]');
    if (!button || !event.isTrusted) return;
    if (button.getAttribute('data-mail') !== 'copy') return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(address()).then(
        function () { say('contactCopied', 'success'); },
        function () { say('contactCopyFail', 'error'); });
    } else {
      say('contactCopyFail', 'error');
    }
  });

  /* ---------- Formulario propio (envío directo con Web3Forms) ---------- */
  var ACCESS_KEY = '7976e716-1432-4ddf-b39b-b7efe0419e87';
  var form = document.getElementById('contactForm');
  var nameInput = document.getElementById('contactName');
  var mailInput = document.getElementById('contactEmail');
  var topicSelect = document.getElementById('contactTopic');
  var messageInput = document.getElementById('contactMessage');
  var sendBtn = document.getElementById('contactSubmit');

  if (form && nameInput && mailInput && messageInput && sendBtn) {
    var honey = make('input');               /* trampa antispam */
    honey.type = 'text';
    honey.hidden = true;
    honey.tabIndex = -1;
    honey.autocomplete = 'off';
    form.appendChild(honey);

    var sending = false;

    [nameInput, mailInput, messageInput].forEach(function (el) {
      el.addEventListener('input', function () {
        if (status.classList.contains('is-error')) {
          status.classList.remove('is-error');
          status.textContent = '';
        }
      });
    });

    /* Evita que atajos globales de la web intercepten teclas al escribir */
    form.addEventListener('keydown', function (event) {
      event.stopPropagation();
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!event.isTrusted || sending || honey.value) return;

      var name = nameInput.value.trim();
      if (!name) {
        say('contactFormNameRequired', 'error');
        nameInput.focus({ preventScroll: true });
        return;
      }

      var email = mailInput.value.trim();
      if (!email || !mailInput.checkValidity()) {
        say('contactFormEmailInvalid', 'error');
        mailInput.focus({ preventScroll: true });
        return;
      }

      var message = messageInput.value.trim();
      if (message.length < 10) {
        say('contactFormMessageRequired', 'error');
        messageInput.focus({ preventScroll: true });
        return;
      }

      var topicText = topicSelect && topicSelect.selectedOptions && topicSelect.selectedOptions[0]
        ? topicSelect.selectedOptions[0].textContent.trim()
        : '';

      var subject = (t('contactFormSubject') || '[ABYSSDB] {topic} — {name}')
        .replace('{topic}', topicText || 'Contacto')
        .replace('{name}', name);

      sending = true;
      sendBtn.disabled = true;
      sendBtn.textContent = t('contactFormSending') || 'Enviando…';
      status.classList.remove('is-error', 'is-success');
      status.textContent = '';

      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          access_key: ACCESS_KEY,
          subject: subject,
          from_name: 'ABYSSDB',
          name: name,
          email: email,
          topic: topicText || '-',
          message: message
        })
      })
        .then(function (res) {
          return res.json().then(function (json) {
            if (!res.ok || !json.success) throw new Error(json.message || String(res.status));
            return json;
          });
        })
        .then(function () {
          form.reset();
          say('contactFormSent', 'success');
        })
        .catch(function (error) {
          console.warn('[contact]', error && error.message ? error.message : error);
          say('contactFormFail', 'error');
        })
        .then(function () {
          sending = false;
          sendBtn.disabled = false;
          sendBtn.textContent = t('contactFormSend') || 'Enviar mensaje';
        });
    });
  }

  refreshAll();
  window.addEventListener('load', refreshAll);     /* por si social.js o los textos llegan después */
  window.addEventListener('abyss:languagechange', function () {
    status.classList.remove('is-error', 'is-success');
    status.textContent = '';
    live.textContent = '';
    if (sendBtn && !sendBtn.disabled) sendBtn.textContent = t('contactFormSend') || 'Enviar mensaje';
    refreshAll();
  });
})();
