/* El camino de los girasoles · carta final accesible (T-19).
   La carta se construye en DOM solo al abrirse (nada de texto en reposo),
   con diálogo modal, foco en el cierre, Escape y región aria-live. Sin
   innerHTML y sin Math.random: todo se crea con createElement/textContent. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  function init(opts) {
    const o = opts || {};
    const root = o.root;
    if (!root) return null;
    const doc = root.ownerDocument || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;

    const section = doc.createElement('section');
    section.className = 'carta';
    if (o.reduced) section.classList.add('carta--reduced');
    section.hidden = true;
    section.setAttribute('role', 'dialog');
    section.setAttribute('aria-modal', 'true');
    section.setAttribute('aria-labelledby', 'carta-titulo');

    // región viva: anuncia pistas aunque la carta esté cerrada (el nodo vive
    // oculto dentro de la sección, que también está oculta en reposo)
    const live = doc.createElement('div');
    live.className = 'carta__sr-only';
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('aria-atomic', 'true');
    section.appendChild(live);

    root.appendChild(section);

    let abierta = false;
    let previo = null;
    let velo = null;
    let cerrarBtn = null;

    function quitarTecla() {
      doc.removeEventListener('keydown', onKey);
    }

    function cerrar() {
      if (!abierta) return false;
      abierta = false;
      section.hidden = true;
      quitarTecla();
      if (previo && typeof previo.focus === 'function') previo.focus();
      previo = null;
      return true;
    }

    function avisarCierre() {
      if (typeof o.onClose === 'function') o.onClose();
    }

    function onKey(ev) {
      if (!ev || ev.key !== 'Escape') return;
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      const estaba = abierta;
      cerrar();
      if (estaba) avisarCierre();
    }

    function parrafo(clase, texto) {
      const p = doc.createElement('p');
      p.className = clase;
      p.textContent = texto == null ? '' : String(texto);
      return p;
    }

    function abrir(payload) {
      const letras = (payload && payload.letras) || R.caminoLetras || null;
      previo = doc.activeElement || null;

      if (velo && velo.parentNode) velo.parentNode.removeChild(velo);
      velo = doc.createElement('div');
      velo.className = 'carta__velo';

      const papel = doc.createElement('div');
      papel.className = 'carta__papel';

      const carta = letras && letras.carta ? letras.carta : null;
      if (carta) {
        const titulo = doc.createElement('h2');
        titulo.className = 'carta__titulo';
        titulo.id = 'carta-titulo';
        titulo.textContent = String(carta.titulo || '');
        papel.appendChild(titulo);

        if (carta.saludo) papel.appendChild(parrafo('carta__saludo', carta.saludo));
        const lineas = Array.isArray(carta.parrafos) ? carta.parrafos : [];
        for (let i = 0; i < lineas.length; i++) {
          papel.appendChild(parrafo('carta__parrafo', lineas[i]));
        }
        if (carta.firma) papel.appendChild(parrafo('carta__firma', carta.firma));

        const sello = doc.createElement('div');
        sello.className = 'carta__sello';
        sello.setAttribute('aria-hidden', 'true');
        papel.appendChild(sello);
      }

      cerrarBtn = doc.createElement('button');
      cerrarBtn.className = 'carta__cerrar';
      cerrarBtn.setAttribute('type', 'button');
      cerrarBtn.textContent = 'Cerrar';
      cerrarBtn.addEventListener('click', function (ev) {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        const estaba = abierta;
        cerrar();
        if (estaba) avisarCierre();
      });
      papel.appendChild(cerrarBtn);

      velo.appendChild(papel);
      section.appendChild(velo);
      section.hidden = false;
      abierta = true;
      doc.addEventListener('keydown', onKey);
      if (typeof cerrarBtn.focus === 'function') cerrarBtn.focus();
      return api;
    }

    function anunciar(texto) {
      live.textContent = texto == null ? '' : String(texto);
    }

    function destroy() {
      quitarTecla();
      abierta = false;
      previo = null;
      if (section.parentNode) section.parentNode.removeChild(section);
    }

    const api = {
      open: abrir,
      close: cerrar,
      isOpen: function () {
        return abierta;
      },
      anunciar: anunciar,
      destroy: destroy,
    };
    return api;
  }

  R.caminoCarta = { init: init };
})();