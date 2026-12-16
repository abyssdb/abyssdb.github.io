(function () {
  'use strict';

  /* Los enlaces se editan en public/data/social.js */
  var SOCIAL = window.ABYSS_SOCIAL || {};

  var root = document.querySelector('.contact');
  if (!root) return;

  /* El correo no está escrito en ningún sitio: se compone solo cuando una persona lo pide,
     para que los robots que rastrean direcciones no lo encuentren en el código. */
  function address() {
    var user = ['maet', 'bdssyba'].join('').split('').reverse().join('');
    var host = ['gmail', 'com'].join(String.fromCharCode(46));
    return user + String.fromCharCode(64) + host;
  }

  var buttons = root.querySelectorAll('[data-contact]');
  var panel = root.querySelector('.contact-mail');
  var social = root.querySelector('.contact-social');
  var soon = root.querySelector('.contact-soon');
  var link = root.querySelector('.contact-link');
  var output = root.querySelector('.contact-address');
  var status = root.querySelector('.contact-status');
  var selected = '';               /* ningún botón marcado al entrar */

  function urlOf(name) {
    var url = SOCIAL[name];
    return typeof url === 'string' && url.indexOf('https://') === 0 ? url : '';
  }

  function setHint(element, key) {
    element.setAttribute('data-i18n', key);
    if (window.abyssT) element.textContent = window.abyssT(key);
  }

  function render() {
    buttons.forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-contact') === selected));
    });
    var isMail = selected === 'email';
    panel.hidden = !isMail;
    output.textContent = isMail ? address() : '';
    status.textContent = '';
    social.hidden = !selected || isMail;
    var url = isMail ? '' : urlOf(selected);
    soon.hidden = !!url;
    link.hidden = !url;
    if (url) link.href = url;
    else link.removeAttribute('href');
  }

  buttons.forEach(function (button) {
    var name = button.getAttribute('data-contact');
    if (urlOf(name)) setHint(button.querySelector('span'), 'contactFollow');
    button.addEventListener('click', function (event) {
      if (!event.isTrusted) return;
      selected = selected === name ? '' : name;   /* pulsar de nuevo lo desmarca */
      render();
    });
  });

  function say(key) {
    status.textContent = window.abyssT ? window.abyssT(key) : '';
  }

  panel.addEventListener('click', function (event) {
    var button = event.target.closest('[data-mail]');
    if (!button || !event.isTrusted) return;
    var action = button.getAttribute('data-mail');
    if (action === 'gmail') {
      window.open('https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(address()),
        '_blank', 'noopener,noreferrer');
    } else if (action === 'app') {
      window.location.href = 'mailto:' + address();
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(address()).then(
        function () { say('contactCopied'); },
        function () { say('contactCopyFail'); });
    } else {
      say('contactCopyFail');
    }
  });

  window.addEventListener('abyss:languagechange', function () { status.textContent = ''; });
})();
