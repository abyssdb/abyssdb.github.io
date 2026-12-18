/* Acerca de: al pulsar la foto del creador se reproduce about.mp4 y,
   al terminar, vuelve a mostrarse about.png. */
(function () {
  'use strict';

  var VIDEO_SRC = 'public/logo/aboutme/about.mp4';

  function init() {
    var img = document.querySelector('.about-photo');
    if (!img) return;
    var frame = img.closest('.about-photo-frame');
    if (!frame) return;

    var video = null;
    var playing = false;

    // Accesible por teclado y con aspecto de elemento pulsable
    frame.setAttribute('role', 'button');
    frame.setAttribute('tabindex', '0');
    frame.classList.add('is-playable');

    function createVideo() {
      var v = document.createElement('video');
      v.className = 'about-video';
      /* La ruta es relativa a la raíz del sitio, no a la página (/en/about/…): abyssAsset la resuelve. */
      v.src = window.abyssAsset ? window.abyssAsset(VIDEO_SRC) : VIDEO_SRC;
      v.poster = img.getAttribute('src');
      v.preload = 'auto';
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true');
      v.addEventListener('ended', stop);
      v.addEventListener('error', stop);
      frame.appendChild(v);
      return v;
    }

    function stop() {
      playing = false;
      frame.classList.remove('is-playing');
      if (video) {
        video.pause();
        try { video.currentTime = 0; } catch (e) { }
      }
    }

    function play() {
      if (playing) return;
      if (!video) video = createVideo();
      playing = true;
      try { video.currentTime = 0; } catch (e) { }
      frame.classList.add('is-playing');
      var p = video.play();
      if (p && typeof p.catch === 'function') p.catch(stop);
    }

    frame.addEventListener('click', play);
    frame.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        play();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
