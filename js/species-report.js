/* Reporte de error de la ficha de especie (js/species-report.js).
   Botón #speciesReportBtn → modal .srm (estilos en species-detail.css).
   El envío es directo, sin abrir el correo del usuario, a través de web3forms.com.
   Pega abajo la clave (ACCESS_KEY) que llega al correo de destino. */
(function () {
  'use strict';

  var btn = document.getElementById('speciesReportBtn');
  if (!btn) return;

  /* Clave de Web3Forms asociada a abyssdbteam. Es pública por diseño: no contiene el correo. */
  var ACCESS_KEY = '7976e716-1432-4ddf-b39b-b7efe0419e87';
  var ENDPOINT = 'https://api.web3forms.com/submit';

  var TEXT = {
    es: {
      kicker: 'Reportar un error', intro: 'Cuéntanos qué dato de esta ficha está mal.',
      type: 'Dato erróneo', message: 'Descripción del error',
      placeholder: 'Qué está mal y, si lo sabes, cuál es el dato correcto (con fuente)',
      email: 'Tu correo (opcional, para responderte)', send: 'Enviar', sending: 'Enviando…',
      ok: 'Reporte enviado. ¡Gracias!', fail: 'No se ha podido enviar. Inténtalo de nuevo en unos minutos.',
      short: 'Describe el error con al menos 10 caracteres.', badMail: 'Revisa el correo o déjalo vacío.',
      close: 'Cerrar',
      types: ['Nombre', 'Imagen o vídeo', 'Profundidad', 'Distribución', 'Temperatura o zona FAO', 'Estado UICN', 'Notas o descripción', 'Otro']
    },
    en: {
      kicker: 'Report an error', intro: 'Tell us which information on this profile is wrong.',
      type: 'Wrong information', message: 'Error description',
      placeholder: 'What is wrong and, if you know it, the correct value (with source)',
      email: 'Your email (optional, so we can reply)', send: 'Send', sending: 'Sending…',
      ok: 'Report sent. Thank you!', fail: 'The report could not be sent. Try again in a few minutes.',
      short: 'Describe the error in at least 10 characters.', badMail: 'Check the email or leave it empty.',
      close: 'Close',
      types: ['Name', 'Image or video', 'Depth', 'Distribution', 'Temperature or FAO area', 'IUCN status', 'Notes or description', 'Other']
    }
  };

  var modal = null;

  function lang() { return window.abyssLang ? window.abyssLang() : (document.documentElement.lang || 'es'); }
  function texts() { return TEXT[lang().split('-')[0]] || TEXT.en; }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function field(label, control) {
    var wrap = el('label', 'srm-field');
    wrap.appendChild(el('span', 'srm-label', label));
    wrap.appendChild(control);
    return wrap;
  }

  function close(returnFocus) {
    var m = modal;
    if (!m) return;
    modal = null;
    window.removeEventListener('keydown', m.onKey, true);
    m.overlay.classList.remove('is-open');
    setTimeout(function () { m.overlay.remove(); }, 200);
    if (returnFocus !== false) btn.focus({ preventScroll: true });
  }

  function open() {
    close(false);
    var t = texts();
    var data = {
      common: btn.dataset.speciesCommon || '',
      latin: btn.dataset.speciesLatin || '',
      zone: btn.dataset.speciesZone || '',
      url: location.href
    };

    var overlay = el('div', 'srm');
    var panel = el('div', 'srm-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'srmTitle');

    var head = el('div', 'srm-head');
    var titles = el('div', 'srm-titles');
    var title = el('h2', 'srm-title', data.common || data.latin);
    title.id = 'srmTitle';
    titles.appendChild(el('span', 'srm-kicker', t.kicker));
    titles.appendChild(title);
    if (data.common) titles.appendChild(el('span', 'srm-latin', data.latin));
    var x = el('button', 'srm-close');
    x.type = 'button';
    x.setAttribute('aria-label', t.close);
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    head.appendChild(titles);
    head.appendChild(x);

    var form = el('form', 'srm-body');
    form.noValidate = true;
    var type = el('select', 'srm-select');
    t.types.forEach(function (name, i) {
      var o = el('option', '', name);
      o.value = TEXT.es.types[i];          /* el correo llega siempre en español */
      type.appendChild(o);
    });
    var message = el('textarea', 'srm-textarea');
    message.maxLength = 2000;
    message.placeholder = t.placeholder;
    var email = el('input', 'srm-select');
    email.type = 'email';
    email.autocomplete = 'email';
    var honey = el('input');               /* trampa antispam: una persona no la ve */
    honey.name = '_honey';
    honey.tabIndex = -1;
    honey.autocomplete = 'off';
    honey.hidden = true;
    var status = el('p', 'srm-status');
    status.setAttribute('role', 'status');
    var actions = el('div', 'srm-actions');
    var send = el('button', 'srm-btn srm-btn-primary', t.send);
    send.type = 'submit';
    actions.appendChild(send);

    [el('p', 'srm-intro', t.intro), field(t.type, type), field(t.message, message),
      field(t.email, email), honey, status, actions].forEach(function (n) { form.appendChild(n); });

    function say(text, isError) {
      status.textContent = text;
      status.classList.toggle('is-error', !!isError);
    }

    var busy = false;
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (busy) return;
      if (honey.value) return;               /* robot */
      if (!ACCESS_KEY) { console.warn('[species-report] Falta ACCESS_KEY'); say(t.fail, true); return; }
      if (message.value.trim().length < 10) { say(t.short, true); message.focus(); return; }
      if (email.value && !email.checkValidity()) { say(t.badMail, true); email.focus(); return; }

      busy = true;
      send.disabled = true;
      send.textContent = t.sending;
      say('');

      var body = {
        access_key: ACCESS_KEY,
        subject: 'ABYSSDB · Error en ' + data.latin,
        from_name: 'ABYSSDB',
        'Especie': data.common || '(sin nombre común)',
        'Nombre en latín': data.latin,
        'Zona': data.zone,
        'Dato erróneo': type.value,
        'Descripción': message.value.trim(),
        'Idioma': lang(),
        'Página': data.url
      };
      if (email.value) body.email = email.value.trim();

      var abort = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (abort) abort.abort(); }, 15000);

      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(body),
        signal: abort ? abort.signal : undefined
      }).then(function (res) {
        return res.json().then(function (json) {
          if (!res.ok || !json.success) throw new Error(json.message || res.status);
        });
      }).then(function () {
        say(t.ok);
        send.textContent = t.send;
        message.value = '';
        setTimeout(function () { if (modal && modal.overlay === overlay) close(); }, 1800);
      }).catch(function (error) {
        console.warn('[species-report]', error.message);
        busy = false;
        send.disabled = false;
        send.textContent = t.send;
        say(t.fail, true);
      }).then(function () { clearTimeout(timer); });
    });

    panel.appendChild(head);
    panel.appendChild(form);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    /* Mientras la modal está abierta, las teclas no llegan a los atajos de la web (Esc, flechas). */
    function onKey(event) {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.key !== 'Tab') return;
      var f = panel.querySelectorAll('button:not(:disabled), select, textarea, input:not([hidden])');
      var first = f[0], last = f[f.length - 1];
      if (!panel.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    window.addEventListener('keydown', onKey, true);
    x.addEventListener('click', function () { close(); });
    overlay.addEventListener('mousedown', function (event) { if (event.target === overlay) close(); });

    modal = { overlay: overlay, onKey: onKey };
    requestAnimationFrame(function () {
      overlay.classList.add('is-open');
      message.focus({ preventScroll: true });
    });
  }

  btn.addEventListener('click', open);
  window.addEventListener('abyss:languagechange', function () { close(false); });
  window.addEventListener('popstate', function () { close(false); });
})();
