/* Sección «Apoyar». La web nunca toca datos de pago: solo enlaza a la página alojada
   del proveedor. No pongas aquí claves secretas ni formularios de tarjeta. */
(function () {
  'use strict';

  /* ▼ PEGA AQUÍ LA DIRECCIÓN DE TU PÁGINA DE KO-FI, p. ej. 'https://ko-fi.com/tu_usuario' */
  var SUPPORT_URL = '';

  var link = document.getElementById('supportLink');
  if (!link || !SUPPORT_URL) return;

  var url;
  try { url = new URL(SUPPORT_URL); } catch (e) { url = null; }
  /* Solo se acepta https y el dominio exacto, para no enviar a nadie a una web falsa por error */
  if (!url || url.protocol !== 'https:' || url.hostname !== 'ko-fi.com' || url.pathname.length < 2) {
    console.warn('[support] La dirección debe ser https://ko-fi.com/tu_usuario');
    return;
  }
  link.href = url.href;
  link.hidden = false;
  document.getElementById('supportNote').hidden = false;
  document.getElementById('supportSoon').hidden = true;
})();
