/* El camino de los girasoles · escena viva del camino (T-19).
   Une estado, arte, carta y ambiente: cinco pistas que hacen crecer un
   girasol, un morpho azul que guía y el sobre final en el jardín. Todo
   determinista (sin Math.random) y sin texto en reposo: los versos solo
   aparecen durante su momento poético. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  let estado = null;
  let cartaApi = null;
  let cfgRef = { camino: 0, carta: false, still: false, reduced: false };
  let lastMomento = null;
  let lastEtapa = 0;

  const SONIDOS = {
    setas: 'esporas',
    arroyo: 'agua',
    ardilla: 'semilla',
    ciervo: 'aleteo',
    jardin: 'flor',
  };

  function sonido(nombre, fuerza) {
    try {
      if (R.ambiente && typeof R.ambiente.sfx === 'function') R.ambiente.sfx(nombre, fuerza);
    } catch (e) {
      /* sin audio: el camino sigue */
    }
  }

  function atenuar(valor, tc) {
    try {
      if (R.ambiente && typeof R.ambiente.setDuck === 'function') R.ambiente.setDuck(valor, tc);
    } catch (e) {
      /* sin audio: el camino sigue */
    }
  }

  function letras() {
    return R.caminoLetras || { pistas: [], carta: { titulo: '', saludo: '', parrafos: [], firma: '' } };
  }

  function abrirCarta() {
    if (!estado || !cartaApi) return false;
    if (!R.caminoEstado.openLetter(estado)) return false;
    try {
      cartaApi.open({ letras: letras() });
    } catch (e) {
      estado.carta = false;
      return false;
    }
    atenuar(0.55, 0.25);
    sonido('sobre', 0.7);
    return true;
  }

  function cerrarCarta() {
    if (!estado || !estado.carta) return false;
    estado.carta = false;
    if (cartaApi) {
      try {
        cartaApi.close();
      } catch (e) {
        /* la sección ya estaba cerrada */
      }
    }
    atenuar(1, 0.4);
    return true;
  }

  function init(opts) {
    const o = opts || {};
    const cfg = o.cfg || {};
    cfgRef = cfg;
    estado = R.caminoEstado.create({ etapa: cfg.camino, still: cfg.still });

    const doc = typeof document !== 'undefined' ? document : null;
    const root = doc && doc.getElementById ? doc.getElementById('regalo') : null;
    cartaApi = null;
    if (root && R.caminoCarta && typeof R.caminoCarta.init === 'function') {
      cartaApi = R.caminoCarta.init({
        root: root,
        reduced: !!cfg.reduced,
        onClose: function () {
          if (estado) estado.carta = false;
          atenuar(1, 0.4);
        },
      });
    }

    lastMomento = estado.momento;
    lastEtapa = estado.etapa;
    if (cfg.carta) abrirCarta();
    return api;
  }

  function update(dt, dtReal, t, snap, ptr) {
    if (!estado) return;
    const paso = cfgRef.still ? 0 : dt;
    R.caminoEstado.update(estado, paso, t);

    if (estado.momento && estado.momento !== lastMomento) {
      sonido(SONIDOS[estado.momento] || 'flor', 0.8);
    }
    if (estado.etapa >= R.caminoEstado.ESTACIONES.length && lastEtapa < R.caminoEstado.ESTACIONES.length) {
      sonido('sobre', 0.6);
    }
    lastMomento = estado.momento;
    lastEtapa = estado.etapa;
  }

  function envolver(texto, maximo) {
    const palabras = String(texto || '').split(' ');
    const lineas = [];
    let linea = '';
    for (let i = 0; i < palabras.length; i++) {
      const p = palabras[i];
      if (!p) continue;
      if (linea && (linea + ' ' + p).length > maximo) {
        lineas.push(linea);
        linea = p;
      } else {
        linea = linea ? linea + ' ' + p : p;
      }
    }
    if (linea) lineas.push(linea);
    return lineas;
  }

  function dibujarPista(ctx, s) {
    const cam = R.caminoEstado.cameraOf(estado);
    const w = 224;
    const h = 45;
    const x = Math.round(cam.x - w / 2);
    const y = Math.round(cam.y - 74 / (cam.zoom || 1));
    const fase = typeof s.fase === 'number' ? s.fase : 1;
    let alfa = 1;
    if (fase < 0.2) alfa = fase / 0.2;
    else if (fase > 0.86) alfa = (1 - fase) / 0.14;
    if (alfa < 0.08) alfa = 0.08;
    if (alfa > 1) alfa = 1;

    ctx.save();
    ctx.globalAlpha = 0.82 * alfa;
    ctx.fillStyle = '#0d1b26';
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 0.9 * alfa;
    ctx.strokeStyle = '#bfe4ff';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.globalAlpha = alfa;
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '6px "Departure Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(s.pista.titulo, cam.x, y + 6);
    ctx.fillStyle = '#d7e9f5';
    const lineas = envolver(s.pista.verso, 36);
    for (let i = 0; i < lineas.length && i < 3; i++) {
      ctx.fillText(lineas[i], cam.x, y + 17 + i * 9);
    }
    ctx.restore();
  }

  function dibujar(ctx, t, snap, virt) {
    if (!estado) return;
    const s = R.caminoEstado.stateOf(estado);
    if (!s || s.etapa === 0) return;
    const A = R.caminoArte;
    if (!A) return;
    const E = R.caminoEstado.ESTACIONES;
    const noche = snap && typeof snap.night === 'number' ? snap.night : 0;
    const viento = snap && typeof snap.wind === 'number' ? snap.wind : 1;

    // girasoles ganados y sus pétalos flotando
    for (let i = 0; i < E.length; i++) {
      const g = s.girasoles[i];
      if (!g || !g.visible) continue;
      const fl = E[i].flor;
      A.dibujarGirasol(ctx, fl.x, fl.y, g.grow, t, { noche: noche, viento: viento });
      if (g.grow >= 1) {
        for (let k = 0; k < 2; k++) {
          const ph = t * (0.45 + 0.17 * k) + i * 1.7 + k * 2.1;
          const px = fl.x + Math.sin(ph) * (5 + 2 * k);
          const py = fl.y - 27 - (k % 2) * 4 + Math.cos(ph * 1.3) * 2;
          A.dibujarPetalo(ctx, px, py, t, i * 7 + k);
        }
      }
    }

    // pista siguiente: anillo de luz sobre la estación que toca
    if (!s.momento && !s.final && s.etapa < E.length) {
      const est = E[s.etapa];
      const pulso = 0.5 + 0.5 * Math.sin(t * 2.2);
      A.dibujarAnillo(ctx, est.x, est.y, 12 + 3 * pulso, 0.35, t);
    }

    // morpho azul: guía al siguiente punto y se posa en el sobre
    if (s.morpho.visible) {
      let mx;
      let my;
      if (s.final) {
        mx = R.caminoEstado.SOBRE.x - 11;
        my = R.caminoEstado.SOBRE.y - 17 + Math.sin(t * 1.6);
      } else if (s.momento) {
        const est = E[s.etapa - 1] || E[0];
        mx = est.flor.x + 13;
        my = est.flor.y - 47 + Math.sin(t * 3) * 2;
      } else {
        const est = E[Math.min(s.etapa, E.length - 1)];
        mx = est.x + 14 + Math.sin(t * 0.7) * 8;
        my = est.y - 34 + Math.sin(t * 1.1) * 5;
      }
      A.dibujarMorpho(ctx, mx, my, t, { modo: s.morpho.modo });
    }

    // el sobre azul espera en el jardín
    if (s.sobre.visible) {
      A.dibujarSobre(ctx, R.caminoEstado.SOBRE.x, R.caminoEstado.SOBRE.y, t, { abierto: !!s.carta });
    }

    // verso del momento: único texto de la escena, y solo mientras dura
    if (s.momento && s.pista) dibujarPista(ctx, s);
  }

  function pointerDown(x, y, tipo) {
    if (!estado) return false;
    if (estado.carta) return false;
    const s = R.caminoEstado.stateOf(estado);
    if (s && s.final) {
      const dx = x - R.caminoEstado.SOBRE.x;
      const dy = y - R.caminoEstado.SOBRE.y;
      if (Math.hypot(dx, dy) <= 22) return abrirCarta() ? 'carta' : false;
    }
    const r = R.caminoEstado.pointerDown(estado, x, y, tipo);
    if (r && r.consumed) sonido('semilla', 0.35);
    return !!(r && r.consumed);
  }

  function pointerMove(x, y) {
    if (!estado) return false;
    const r = R.caminoEstado.pointerMove(estado, x, y);
    if (r && r.completada) sonido(SONIDOS[r.estacion] || 'agua', 0.7);
    return !!(r && r.consumed);
  }

  function pointerUp(x, y) {
    if (!estado) return false;
    const r = R.caminoEstado.pointerUp(estado, x, y);
    return !!(r && r.completada);
  }

  function pointerCancel() {
    if (estado && estado.gesto) estado.gesto = null;
  }

  function pointerLeave() {
    if (estado && estado.gesto) estado.gesto = null;
  }

  function state() {
    return estado ? R.caminoEstado.stateOf(estado) : null;
  }

  function camera() {
    return estado ? R.caminoEstado.cameraOf(estado) : { x: 192, y: 108, zoom: 1, activa: false };
  }

  const api = {
    init: init,
    update: update,
    draw: dibujar,
    pointerDown: pointerDown,
    pointerMove: pointerMove,
    pointerUp: pointerUp,
    pointerCancel: pointerCancel,
    pointerLeave: pointerLeave,
    state: state,
    openLetter: abrirCarta,
    closeLetter: cerrarCarta,
    camera: camera,
  };

  R.camino = api;
})();