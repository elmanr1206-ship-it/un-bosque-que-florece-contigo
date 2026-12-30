/* El claro · nota de papel accesible.
   Se crea en DOM solo al abrirse (nada de texto en reposo): diálogo modal,
   trampa de foco con Tab, Escape, clic en el velo, botón opcional de acción
   (p. ej. sello dorado «✦ Mar») y devolución limpia del foco. */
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
    let accionBtn = null;
    let closeCb = null;

    function quitarTecla() {
      doc.removeEventListener('keydown', onKey);
    }

    function cerrar() {
      if (!abierta) return false;
      abierta = false;
      section.hidden = true;
      quitarTecla();
      accionBtn = null;
      if (previo && typeof previo.focus === 'function') previo.focus();
      previo = null;
      return true;
    }

    function avisar() {
      const cb = closeCb;
      closeCb = null;
      if (typeof cb === 'function') cb();
      if (typeof o.onClose === 'function') o.onClose();
    }

    function onKey(ev) {
      if (!ev) return;
      if (ev.key === 'Escape') {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        const estaba = abierta;
        cerrar();
        if (estaba) avisar();
        return;
      }
      if (ev.key === 'Tab' && abierta && cerrarBtn && typeof cerrarBtn.focus === 'function') {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        if (accionBtn && typeof accionBtn.focus === 'function') {
          if (doc.activeElement === cerrarBtn) accionBtn.focus();
          else cerrarBtn.focus();
        } else {
          cerrarBtn.focus();
        }
      }
    }

    function abrir(payload) {
      const letras = (payload && payload.letras) || R.mundoLetras || null;
      const accion = payload && payload.accion ? payload.accion : null;
      closeCb = payload && typeof payload.onClose === 'function' ? payload.onClose : null;
      if (!abierta) {
        previo = doc.activeElement || null;
      }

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
      if (payload && payload.especial) papel.classList.add('mundo-nota__papel--especial');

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

      accionBtn = null;
      if (accion && accion.texto && typeof accion.onClick === 'function') {
        const pie = doc.createElement('div');
        pie.className = 'mundo-nota__pie';
        accionBtn = doc.createElement('button');
        accionBtn.className = 'mundo-nota__accion';
        accionBtn.setAttribute('type', 'button');
        accionBtn.textContent = String(accion.texto);
        accionBtn.addEventListener('click', function (ev) {
          if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
          accion.onClick();
        });
        pie.appendChild(accionBtn);
        papel.appendChild(pie);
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
      if (!abierta) {
        abierta = true;
        doc.addEventListener('keydown', onKey);
      }
      if (typeof cerrarBtn.focus === 'function') cerrarBtn.focus();
      return api;
    }

    function destroy() {
      quitarTecla();
      abierta = false;
      previo = null;
      accionBtn = null;
      closeCb = null;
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
