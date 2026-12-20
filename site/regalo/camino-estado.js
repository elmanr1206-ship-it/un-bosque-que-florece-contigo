/* El camino de los girasoles · máquina de las cinco pistas (T-19).
   Estado puro y determinista (sin Math.random): cada estación se completa
   sosteniendo, arrastrando o con un toque/clic; al completarla nace un
   girasol, se abre su momento poético y la cámara se activa. Al cerrar la
   quinta pista el sobre espera en el jardín y la carta puede abrirse. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const ESTACIONES = [
    { id: 'setas', x: 96, y: 176, radio: 24, hold: 0.8, momento: 2.6, flor: { x: 118, y: 165 } },
    { id: 'arroyo', x: 190, y: 170, radio: 26, hold: 0.9, momento: 3.0, flor: { x: 210, y: 162 } },
    { id: 'ardilla', x: 81, y: 126, radio: 22, hold: 0.9, momento: 3.0, flor: { x: 104, y: 136 } },
    { id: 'ciervo', x: 163, y: 116, radio: 24, hold: 1.0, momento: 3.2, flor: { x: 145, y: 136 } },
    { id: 'jardin', x: 288, y: 180, radio: 26, hold: 1.2, momento: 6.2, flor: { x: 292, y: 166 } },
  ];

  const ARRASTRE_ARROYO = 38;
  const SOBRE = { x: 318, y: 190 };

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function estacionDe(id) {
    for (let i = 0; i < ESTACIONES.length; i++) {
      if (ESTACIONES[i].id === id) return ESTACIONES[i];
    }
    return null;
  }

  function indiceDe(id) {
    for (let i = 0; i < ESTACIONES.length; i++) {
      if (ESTACIONES[i].id === id) return i;
    }
    return -1;
  }

  function pistaDe(id) {
    const letras = R.caminoLetras;
    if (letras && Array.isArray(letras.pistas)) {
      for (let i = 0; i < letras.pistas.length; i++) {
        const p = letras.pistas[i];
        if (p && p.id === id) {
          return { id: p.id, titulo: String(p.titulo || ''), verso: String(p.verso || '') };
        }
      }
    }
    const e = estacionDe(id);
    return { id: id, titulo: e ? e.id : '', verso: '' };
  }

  function create(opts) {
    const o = opts || {};
    let etapa = typeof o.etapa === 'number' && isFinite(o.etapa) ? Math.floor(o.etapa) : 0;
    etapa = clamp(etapa, 0, ESTACIONES.length);
    const girasoles = [];
    for (let i = 0; i < ESTACIONES.length; i++) {
      girasoles.push({ visible: i < etapa, grow: i < etapa ? 1 : 0 });
    }
    return {
      etapa: etapa,
      still: !!o.still,
      momento: null, // id de la estación cuyo momento poético está abierto
      momentoDur: 0,
      momentoElapsed: 0,
      pista: null, // { id, titulo, verso } mientras dura el momento
      gesto: null, // { estacion, x0, y0, t } mientras se sostiene/arrastra
      carta: false,
      girasoles: girasoles,
    };
  }

  function esFinal(st) {
    return st.etapa >= ESTACIONES.length && !st.momento;
  }

  function estacionActual(st) {
    if (st.etapa < 0 || st.etapa >= ESTACIONES.length) return null;
    return ESTACIONES[st.etapa];
  }

  function iniciarMomento(st, est) {
    st.etapa = indiceDe(est.id) + 1;
    st.momento = est.id;
    st.momentoDur = est.momento;
    st.momentoElapsed = 0;
    st.pista = pistaDe(est.id);
    st.gesto = null;
    const i = indiceDe(est.id);
    if (i >= 0 && st.girasoles[i]) {
      st.girasoles[i].visible = true;
      st.girasoles[i].grow = 0.3;
    }
  }

  function completarSiToca(st) {
    if (!st.gesto) return false;
    const est = estacionDe(st.gesto.estacion);
    if (!est) return false;
    iniciarMomento(st, est);
    return true;
  }

  function pointerDown(st, x, y, tipo) {
    if (!st || st.carta) return { consumed: false };
    if (st.momento) return { consumed: false };
    if (st.gesto) return { consumed: false };
    const est = estacionActual(st);
    if (!est) return { consumed: false };
    const dx = x - est.x;
    const dy = y - est.y;
    if (Math.hypot(dx, dy) > est.radio) return { consumed: false };
    st.gesto = { estacion: est.id, x0: x, y0: y, t: 0, tipo: tipo || 'mouse' };
    return { consumed: true };
  }

  function pointerMove(st, x, y) {
    if (!st || !st.gesto || st.momento || st.carta) return { consumed: false };
    if (st.gesto.estacion !== 'arroyo') return { consumed: true };
    const dx = x - st.gesto.x0;
    const dy = y - st.gesto.y0;
    if (Math.hypot(dx, dy) >= ARRASTRE_ARROYO) {
      const ok = completarSiToca(st);
      return { consumed: true, completada: ok };
    }
    return { consumed: true };
  }

  function pointerUp(st, x, y) {
    if (!st || !st.gesto || st.momento || st.carta) return { completada: false };
    const g = st.gesto;
    const est = estacionDe(g.estacion);
    if (!est) {
      st.gesto = null;
      return { completada: false };
    }
    // toque/clic directo sobre la estación: alternativa al gesto sostenido
    const dx = x - est.x;
    const dy = y - est.y;
    if (Math.hypot(dx, dy) > est.radio) {
      st.gesto = null;
      return { completada: false };
    }
    const ok = completarSiToca(st);
    return { completada: ok };
  }

  function update(st, dt, t) {
    if (!st || st.still) return;
    if (!(dt > 0)) return;
    if (st.carta) return;
    if (st.momento) {
      st.momentoElapsed += dt;
      const i = indiceDe(st.momento);
      const est = estacionDe(st.momento);
      const dur = st.momentoDur > 0 ? st.momentoDur : 1;
      if (i >= 0 && st.girasoles[i] && st.girasoles[i].visible) {
        st.girasoles[i].grow = clamp(0.3 + 0.7 * (st.momentoElapsed / dur), 0.3, 1);
      }
      if (st.momentoElapsed >= dur) {
        if (i >= 0 && st.girasoles[i]) st.girasoles[i].grow = 1;
        st.momento = null;
        st.momentoDur = 0;
        st.momentoElapsed = 0;
        st.pista = null;
      }
      return;
    }
    if (st.gesto) {
      const est = estacionDe(st.gesto.estacion);
      if (!est) {
        st.gesto = null;
        return;
      }
      st.gesto.t += dt;
      if (st.gesto.t >= est.hold) completarSiToca(st);
    }
  }

  function openLetter(st) {
    if (!st) return false;
    if (!esFinal(st)) return false;
    st.carta = true;
    return true;
  }

  function closeLetter(st) {
    if (!st || !st.carta) return false;
    st.carta = false;
    return true;
  }

  function stateOf(st) {
    if (!st) return null;
    let pista = null;
    if (st.pista) pista = { id: st.pista.id, titulo: st.pista.titulo, verso: st.pista.verso };
    const girasoles = [];
    for (let i = 0; i < ESTACIONES.length; i++) {
      const g = st.girasoles[i] || { visible: false, grow: 0 };
      girasoles.push({ visible: !!g.visible, grow: g.visible ? g.grow : 0 });
    }
    const visible = st.etapa > 0;
    const final = esFinal(st);
    const enMomento = !!st.momento;
    const dur = st.momentoDur > 0 ? st.momentoDur : 1;
    const fase = enMomento ? clamp(st.momentoElapsed / dur, 0, 1) : 0;
    let progreso = st.etapa;
    if (st.gesto) {
      const est = estacionDe(st.gesto.estacion);
      if (est && est.hold > 0) progreso = clamp(st.etapa + 0.4 * clamp(st.gesto.t / est.hold, 0, 1), 0, ESTACIONES.length);
    }
    if (enMomento) progreso = clamp(st.etapa - 0.6 + 0.6 * fase, 0, ESTACIONES.length);
    return {
      etapa: st.etapa,
      progreso: progreso,
      momento: st.momento,
      fase: fase,
      carta: !!st.carta,
      gesto: st.gesto ? { activo: true, estacion: st.gesto.estacion } : null,
      pista: pista,
      girasoles: girasoles,
      morpho: { visible: visible, modo: final ? 'posado' : 'vuelo' },
      sobre: { visible: final },
      final: final,
    };
  }

  function cameraOf(st) {
    const base = { x: 192, y: 108, zoom: 1, activa: false };
    if (!st) return base;
    const final = esFinal(st);
    if (st.momento) {
      const est = estacionDe(st.momento);
      const f = est ? est.flor : { x: 192, y: 108 };
      return {
        x: clamp(f.x, 192, 288),
        y: clamp(f.y - 6, 108, 164),
        zoom: 1.18,
        activa: true,
      };
    }
    if (final) {
      return { x: 288, y: 150, zoom: 1.35, activa: true };
    }
    return base;
  }

  R.caminoEstado = {
    ESTACIONES,
    SOBRE,
    ARRASTRE_ARROYO,
    create,
    stateOf,
    cameraOf,
    pointerDown,
    pointerMove,
    pointerUp,
    update,
    openLetter,
    closeLetter,
  };
})();
