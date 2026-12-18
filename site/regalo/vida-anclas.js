/* Un bosque que florece contigo · anclas de vida (flora/fauna/efectos).
   Resuelve las coordenadas lógicas 384×216 para `vida.js` en este orden:
   1. window.REGALO.anclas  (publicadas por IA1 en bosque-base.js)
   2. window.REGALO.bosque  (geometría viva: streamAt / inWater / onLand / Y_FAR)
   3. fallback embebido      (contrato .agents/contracts.md §4)
   Expone window.REGALO.vidaAnclas = { resolve(root, built) }. Sin DOM ni aleatoriedad. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const W = 384;
  const H = 216;

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  /* Polilínea del cauce [y, cx, semiancho] del contrato §4 (fallback). */
  const KNOTS = [
    [118, 205, 0],
    [120, 205, 1],
    [124, 205, 6],
    [130, 206, 8],
    [138, 207, 11],
    [146, 207, 17],
    [154, 206, 22],
    [162, 203, 26],
    [170, 200, 30],
    [178, 194, 36],
    [186, 184, 45],
    [194, 175, 55],
    [202, 174, 61],
    [210, 174, 62],
    [216, 174, 62],
  ].map((k) => ({ y: k[0], cx: k[1], hw: k[2] }));

  const FALLBACK = {
    setas: {
      rojas: [
        { x: 54, y: 207, n: 3, kind: 0 },
        { x: 321, y: 180, n: 3, kind: 0 },
      ],
      riberas: [
        { x: 60, y: 134, n: 3, kind: 1 },
        { x: 100, y: 164, n: 2, kind: 0 },
        { x: 236, y: 146, n: 2, kind: 1 },
        { x: 292, y: 192, n: 4, kind: 0 },
        { x: 152, y: 132, n: 2, kind: 1 },
      ],
      especial: { x: 250, y: 178, kind: 2 },
      repisas: [],
    },
    pradera: {
      region: { x0: 238, x1: 350, y0: 120, y1: 200 },
      flores: [
        { x: 252, y: 162, kind: 0 },
        { x: 276, y: 158, kind: 1 },
        { x: 294, y: 150, kind: 0 },
        { x: 330, y: 138, kind: 2 },
        { x: 348, y: 128, kind: 0 },
        { x: 246, y: 186, kind: 2 },
        { x: 282, y: 190, kind: 1 },
      ],
    },
    piedra: { x: 72, y: 179 },
    tronco: { x0: 28, x1: 112, y0: 122, y1: 148, alto: 131, ardilla: { x: 81, y: 126 } },
    puente: { x0: 186, x1: 228, y0: 106, y1: 126, centro: { x: 207, y: 115 } },
    ciervo: { x: 157, y: 112, x0: 144, x1: 175, y0: 96, y1: 124, hocico: { x: 171, y: 119 } },
    luciernagas: { x: 262, y: 146, radio: 22, zona: { x0: 235, x1: 300, y0: 122, y1: 172 } },
    rana: {
      x: 147,
      y: 197,
      orilla: { x0: 125, x1: 220, y0: 185, y1: 205 },
      salto: { x: 176, y: 186 },
    },
    caracol: { x: 86, y: 152 },
    arroyo: {
      boca: { x: 205, y: 124 },
      centro: { x: 190, y: 170 },
      poza: { x: 174, y: 204, rx: 62, ry: 12 },
    },
  };

  function streamAtFromKnots(knots, y) {
    const n = knots.length;
    if (!n) return { cx: 174, hw: 0 };
    const first = knots[0];
    const last = knots[n - 1];
    if (y <= first.y) return { cx: first.cx, hw: first.hw };
    if (y >= last.y) return { cx: last.cx, hw: last.hw };
    for (let i = 0; i < n - 1; i++) {
      const a = knots[i];
      const b = knots[i + 1];
      if (y >= a.y && y <= b.y) {
        const t = b.y === a.y ? 0 : (y - a.y) / (b.y - a.y);
        return { cx: a.cx + (b.cx - a.cx) * t, hw: a.hw + (b.hw - a.hw) * t };
      }
    }
    return { cx: last.cx, hw: last.hw };
  }

  function normKnots(src) {
    if (!Array.isArray(src) || !src.length) return KNOTS;
    const out = [];
    for (const k of src) {
      if (Array.isArray(k)) out.push({ y: k[0], cx: k[1], hw: k[2] });
      else if (k && typeof k === 'object') out.push({ y: k.y, cx: k.cx, hw: k.hw });
    }
    return out.length ? out : KNOTS;
  }

  function geometryFromArrays(SCX, SHW, yFar, knots) {
    const localStream = (y) => {
      if (SCX && SHW) {
        const yi = clamp(Math.round(y), 0, H - 1);
        return { cx: SCX[yi], hw: SHW[yi] };
      }
      return streamAtFromKnots(knots, y);
    };
    const water = SCX && SHW
      ? (x, y) => {
          if (y < yFar || y >= H) return false;
          const yi = clamp(Math.round(y), 0, H - 1);
          return Math.abs(x - SCX[yi]) < SHW[yi] - 1;
        }
      : (x, y) => {
          if (y < yFar || y >= H) return false;
          const s = streamAtFromKnots(knots, Math.round(y));
          return Math.abs(x - s.cx) < s.hw - 1;
        };
    return { localStream, water };
  }

  function pickFn() {
    for (let i = 0; i < arguments.length; i++) {
      if (typeof arguments[i] === 'function') return arguments[i];
    }
    return null;
  }

  function pair(v, fx, fy) {
    if (Array.isArray(v)) return [v[0], v[1]];
    if (v && typeof v === 'object') return [v.x, v.y];
    return [fx, fy];
  }

  function resolve(root, built) {
    const R0 = root && root.REGALO ? root.REGALO : root || {};
    const anclas = R0.anclas || null;
    const bosque = R0.bosque || null;
    const geoSource = bosque || built || null;
    const aArroyo = (anclas && anclas.arroyo) || null;
    const bArroyo = (bosque && bosque.arroyo) || bosque || null;

    const yFar =
      aArroyo && typeof aArroyo.yFar === 'number'
        ? aArroyo.yFar
        : bosque && typeof bosque.Y_FAR === 'number'
          ? bosque.Y_FAR
          : 120;
    const knots = normKnots(aArroyo && aArroyo.knots);

    const SCX =
      (geoSource && geoSource.SCX) || (built && built.SCX) || null;
    const SHW =
      (geoSource && geoSource.SHW) || (built && built.SHW) || null;
    const gy = (geoSource && geoSource.gy) || (built && built.gy) || null;

    const geom = geometryFromArrays(SCX, SHW, yFar, knots);
    const streamAt =
      pickFn(
        aArroyo && aArroyo.streamAt,
        bosque && bosque.streamAt,
        built && built.streamAt,
      ) || geom.localStream;

    const waterFromGeom = geom.water;
    const inWater =
      pickFn(
        aArroyo && aArroyo.inWater,
        bosque && bosque.inWater,
        built && built.inWater,
      ) || waterFromGeom;

    const onLandFromGeom = (x, y, margin) => {
      const m = margin == null ? 2 : margin;
      const xi = clamp(Math.round(x), 0, W - 1);
      const g = gy ? gy[xi] : 114;
      if (y < g + 1 || y >= H) return false;
      if (y >= yFar && inWater(x, y)) return false;
      if (y >= yFar) {
        const s = streamAt(Math.round(y));
        if (Math.abs(x - s.cx) <= s.hw + m) return false;
      }
      return true;
    };
    const onLand =
      pickFn(
        aArroyo && aArroyo.onLand,
        bosque && bosque.onLand,
        built && built.onLand,
      ) || onLandFromGeom;

    /* ---- setas ---- */
    const sSrc = (anclas && anclas.setas) || null;
    const rojas = ((sSrc && sSrc.rojas) || FALLBACK.setas.rojas).map((s) => ({
      x: s.x,
      y: s.y,
      n: s.n == null ? 3 : s.n,
      kind: s.kind == null ? 0 : s.kind,
    }));
    const riberas = ((sSrc && sSrc.riberas) || FALLBACK.setas.riberas).map((s) => ({
      x: s.x,
      y: s.y,
      n: s.n == null ? 2 : s.n,
      kind: s.kind == null ? 0 : s.kind,
    }));
    const eSrc = (sSrc && sSrc.especial) || FALLBACK.setas.especial;
    const especial = {
      x: eSrc.x,
      y: eSrc.y,
      kind: eSrc.kind == null ? 2 : eSrc.kind,
    };
    const repisas = (sSrc && sSrc.repisas) || FALLBACK.setas.repisas;

    /* ---- pradera / flores ---- */
    const pSrc = (anclas && anclas.pradera) || FALLBACK.pradera;
    const region = pSrc.region || FALLBACK.pradera.region;
    const flores = ((pSrc.flores && pSrc.flores.length ? pSrc.flores : FALLBACK.pradera.flores)).map(
      (f) => ({
        x: f.x,
        y: f.y,
        kind: f.kind == null ? 0 : f.kind,
      }),
    );

    /* ---- rana ---- */
    const rSrc = (anclas && anclas.rana) || FALLBACK.rana;
    const rOrilla = rSrc.orilla || FALLBACK.rana.orilla;
    const orilla = Array.isArray(rOrilla)
      ? { x0: rOrilla[0], y0: rOrilla[1], x1: rOrilla[2], y1: rOrilla[3] }
      : { x0: rOrilla.x0, x1: rOrilla.x1, y0: rOrilla.y0, y1: rOrilla.y1 };
    const salto = pair(rSrc.salto, FALLBACK.rana.salto.x, FALLBACK.rana.salto.y);

    /* ---- luciérnagas ---- */
    const lSrc = (anclas && anclas.luciernagas) || FALLBACK.luciernagas;
    const centro = lSrc.centro ? pair(lSrc.centro, 262, 146) : [lSrc.x, lSrc.y];
    const lZona = lSrc.zona || FALLBACK.luciernagas.zona;
    const zona = Array.isArray(lZona)
      ? [lZona[0], lZona[1], lZona[2], lZona[3]]
      : [lZona.x0, lZona.y0, lZona.x1, lZona.y1];
    const iniciales =
      lSrc.iniciales && lSrc.iniciales.length === 2
        ? [pair(lSrc.iniciales[0], centro[0] + 16, centro[1] - 4), pair(lSrc.iniciales[1], centro[0] - 16, centro[1] - 4)]
        : [
            [centro[0] + 16, centro[1] - 4],
            [centro[0] - 16, centro[1] - 4],
          ];

    /* ---- puntos de escena ---- */
    const piedraSrc = (anclas && anclas.piedra) || FALLBACK.piedra;
    const piedra = pair(piedraSrc, 72, 179);
    const tSrc = (anclas && anclas.tronco) || FALLBACK.tronco;
    const tArdilla = pair(tSrc.ardilla, 81, 126);
    const tronco = {
      x0: tSrc.x0 == null ? FALLBACK.tronco.x0 : tSrc.x0,
      x1: tSrc.x1 == null ? FALLBACK.tronco.x1 : tSrc.x1,
      y0: tSrc.y0 == null ? FALLBACK.tronco.y0 : tSrc.y0,
      y1: tSrc.y1 == null ? FALLBACK.tronco.y1 : tSrc.y1,
      alto: tSrc.alto == null ? FALLBACK.tronco.alto : tSrc.alto,
      ardilla: tArdilla,
    };
    const puenteSrc = (anclas && anclas.puente) || FALLBACK.puente;
    const puente =
      Array.isArray(puenteSrc)
        ? [puenteSrc[0], puenteSrc[1]]
        : pair(puenteSrc.centro || puenteSrc, 207, 115);
    const cSrc = (anclas && anclas.ciervo) || FALLBACK.ciervo;
    const ciervo = pair(cSrc, 157, 112);
    const hocico = pair(cSrc.hocico, 171, 119);
    const caracolSrc = (anclas && anclas.caracol) || FALLBACK.caracol;
    const caracol = pair(caracolSrc, 86, 152);

    const aBase = aArroyo || FALLBACK.arroyo;
    const boca = aBase.boca ? pair(aBase.boca, 205, 124) : [205, 124];
    const centroArroyo = aBase.centro ? pair(aBase.centro, 190, 170) : [190, 170];
    const poza = aBase.poza || FALLBACK.arroyo.poza;

    return {
      lienzo: (anclas && anclas.lienzo) || { w: W, h: H },
      arroyo: {
        yFar,
        knots,
        streamAt,
        inWater,
        onLand,
        aguaX: (y, u) => streamAt(y).cx + u * Math.max(0, streamAt(y).hw - 3),
        boca,
        centro: centroArroyo,
        poza,
        hwAt: (x, y) => streamAt(y).hw,
      },
      setas: { rojas, riberas, especial, repisas },
      pradera: { region, flores },
      flores,
      rana: { x: rSrc.x, y: rSrc.y, salto, orilla },
      luciernagas: { centro, radio: lSrc.radio == null ? 22 : lSrc.radio, zona, iniciales },
      piedra,
      tronco,
      ardilla: tArdilla,
      puente,
      ciervo,
      hocico,
      caracol,
      claro: (anclas && anclas.claro) || null,
      fuente: anclas ? 'anclas' : bosque ? 'bosque' : 'fallback',
    };
  }

  R.vidaAnclas = {
    resolve,
    fallback: () => resolve({ REGALO: {} }),
    KNOTS,
  };
})();
