/* Portada del farol y apartado nocturno · T-21.
   La portada solo abre por gesto; el cielo usa la foto local exacta y una
   transición azul profunda. Sin audio, red ni texto visual en la portada. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  function init(opts) {
    const o = opts || {};
    const root = o.root || (typeof document !== 'undefined' ? document.getElementById('regalo') : null);
    if (!root) return null;
    const doc = root.ownerDocument || document;
    const intro = doc.getElementById('inicio');
    const start = intro ? intro.querySelector('.inicio__abrir') : null;
    const cielo = doc.getElementById('cielo-apartado');
    const cerrar = cielo ? cielo.querySelector('.cielo-apartado__cerrar') : null;
    const reduced = !!o.reduced;
    let introTimer = 0;
    let cieloTimer = 0;
    let cieloAbierto = false;
    let abriendo = false;
    let focoPrevio = null;

    if (intro) intro.hidden = !o.intro;
    if (cielo) cielo.hidden = true;

    function terminarIntro() {
      introTimer = 0;
      if (intro) intro.hidden = true;
      if (typeof o.onStart === 'function') o.onStart();
    }

    function entrar(ev) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      if (!intro || intro.hidden || abriendo) return;
      abriendo = true;
      if (typeof o.isNight === 'function' && o.isNight()) intro.classList.add('inicio--noche');
      else intro.classList.remove('inicio--noche');
      if (start) start.disabled = true;
      if (reduced) {
        terminarIntro();
        return;
      }
      intro.classList.add('inicio--abriendo');
      introTimer = setTimeout(terminarIntro, 1080);
    }

    function restaurarFoco() {
      const previo = focoPrevio;
      focoPrevio = null;
      if (previo && typeof previo.focus === 'function') previo.focus();
    }

    function cerrarCielo() {
      if (!cieloAbierto || !cielo) return false;
      cieloAbierto = false;
      cielo.classList.remove('cielo-apartado--abierto');
      doc.removeEventListener('keydown', tecla);
      if (cieloTimer) clearTimeout(cieloTimer);
      if (reduced) {
        cielo.hidden = true;
        cieloTimer = 0;
        restaurarFoco();
      } else {
        cieloTimer = setTimeout(function () {
          cielo.hidden = true;
          cieloTimer = 0;
          restaurarFoco();
        }, 740);
      }
      return true;
    }

    function tecla(ev) {
      if (!ev) return;
      if (ev.key === 'Escape') {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        cerrarCielo();
        return;
      }
      // El visor solo contiene el botón Cerrar: Tab queda dentro del diálogo
      // y no desplaza el foco a controles del bosque que está debajo.
      if (ev.key === 'Tab' && cieloAbierto && cerrar) {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        cerrar.focus();
      }
    }

    function abrirCielo() {
      if (!cielo || cieloAbierto || !intro || !intro.hidden) return false;
      if (cieloTimer) {
        clearTimeout(cieloTimer);
        cieloTimer = 0;
      }
      focoPrevio = doc.activeElement || null;
      cielo.hidden = false;
      cieloAbierto = true;
      doc.addEventListener('keydown', tecla);
      const raf = doc.defaultView && doc.defaultView.requestAnimationFrame;
      if (reduced || typeof raf !== 'function') cielo.classList.add('cielo-apartado--abierto');
      else raf.call(doc.defaultView, function () { if (cieloAbierto) cielo.classList.add('cielo-apartado--abierto'); });
      if (cerrar && typeof cerrar.focus === 'function') cerrar.focus();
      return true;
    }

    function clickCielo(ev) {
      if (ev && ev.target === cielo) cerrarCielo();
    }

    if (start) start.addEventListener('click', entrar);
    if (cerrar) cerrar.addEventListener('click', cerrarCielo);
    if (cielo) cielo.addEventListener('click', clickCielo);

    const api = {
      openCielo: abrirCielo,
      closeCielo: cerrarCielo,
      state: function () {
        return { intro: !!(intro && !intro.hidden), cielo: cieloAbierto };
      },
      destroy: function () {
        if (introTimer) clearTimeout(introTimer);
        if (cieloTimer) clearTimeout(cieloTimer);
        if (start) start.removeEventListener('click', entrar);
        if (cerrar) cerrar.removeEventListener('click', cerrarCielo);
        if (cielo) cielo.removeEventListener('click', clickCielo);
        doc.removeEventListener('keydown', tecla);
        if (cielo) cielo.hidden = true;
        if (intro) intro.hidden = true;
        cieloAbierto = false;
      },
    };
    return api;
  }

  R.portal = { init: init };
})();
