/* El claro · nota de papel accesible (T-20).
   Se crea en DOM solo al abrirse (nada de texto en reposo): diálogo modal,
   foco en el cierre, Escape, clic en el velo y devolución del foco. Sin
   innerHTML y sin Math.random. */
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
    section.className = 'mundo-nota';
    if (o.reduced) section.classList.add('mundo-nota--reduced');
    section.hidden = true;
    section.setAttribute('role', 'dialog');
    section.setAttribute('aria-modal', 'true');
    section.setAttribute('aria-labelledby', 'mundo-nota-titulo');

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

    function avisar() {
      if (typeof o.onClose === 'function') o.onClose();
    }

    function onKey(ev) {
      if (!ev || ev.key !== 'Escape') return;
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      const estaba = abierta;
      cerrar();
      if (estaba) avisar();
    }

    function abrir(payload) {
      const letras = (payload && payload.letras) || R.mundoLetras || null;
      previo = doc.activeElement || null;

      if (velo && velo.parentNode) velo.parentNode.removeChild(velo);
      velo = doc.createElement('div');
      velo.className = 'mundo-nota__velo';
      velo.addEventListener('click', function (ev) {
        if (!ev || ev.target !== velo) return;
        const estaba = abierta;
        cerrar();
        if (estaba) avisar();
      });

      const papel = doc.createElement('div');
      papel.className = 'mundo-nota__papel';

      const titulo = doc.createElement('h2');
      titulo.className = 'mundo-nota__titulo';
      titulo.id = 'mundo-nota-titulo';
      titulo.textContent = letras ? String(letras.titulo || '') : '';
      papel.appendChild(titulo);

      const texto = letras ? String(letras.texto || '') : '';
      const parrafos = texto.split('\n\n');
      for (let i = 0; i < parrafos.length; i++) {
        const p = doc.createElement('p');
        p.className = 'mundo-nota__texto';
        p.textContent = parrafos[i];
        papel.appendChild(p);
      }

      cerrarBtn = doc.createElement('button');
      cerrarBtn.className = 'mundo-nota__cerrar';
      cerrarBtn.setAttribute('type', 'button');
      cerrarBtn.textContent = 'Cerrar';
      cerrarBtn.addEventListener('click', function (ev) {
        if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
        const estaba = abierta;
        cerrar();
        if (estaba) avisar();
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
      destroy: destroy,
    };
    return api;
  }

  R.mundoNota = { init: init };
})();