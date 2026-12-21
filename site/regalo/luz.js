/* Un bosque que florece contigo · luz natural por hora (T-20).
   Amanecer → día pleno → atardecer → crepúsculo → noche. Calcula pesos
   continuos (C1, velocidad nula en los extremos) a partir de la hora y la
   noche visibles, y pinta halos/velos suaves sobre la composición. Mantiene
   el tratamiento por capas para evitar filtros CSS de pantalla completa.
   Sin recursos externos ni aleatoriedad. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  /* smoothstep con extremos suaves (derivada 0 en 0 y 1) */
  function smooth(v) {
    const t = clamp01(v);
    return t * t * (3 - 2 * t);
  }

  /* Pesos de luz visibles para una hora (0..24) y una noche visible 0..1.
     - amanecer: sube 4.0→5.8 y baja 6.4→8.8 (0 en día pleno)
     - atardecer: sube 15.2→18.2 y baja 18.8→20.5 (0 en día pleno)
     - crepusculo: 4·n·(1−n), campana simétrica que acompaña el cruce día↔noche
     - noche: el peso nocturno visible tal cual
     Día 9.0–15.2 y noche ≥20.5 / <4.5 quedan exactamente a 0/1. */
  function pesos(hora, noche) {
    let h = typeof hora === 'number' && isFinite(hora) ? hora : 0;
    if (h < 0 || h >= 24) h = ((h % 24) + 24) % 24;
    const n = clamp01(typeof noche === 'number' && isFinite(noche) ? noche : 0);
    const amanecer = smooth((h - 4.0) / 1.8) * (1 - smooth((h - 6.4) / 2.4));
    const atardecer = smooth((h - 15.2) / 3.0) * (1 - smooth((h - 18.8) / 1.7));
    return {
      amanecer: amanecer,
      atardecer: atardecer,
      crepusculo: 4 * n * (1 - n),
      noche: n,
    };
  }

  /* Cadena opcional para consumidores que quieran filtrar una imagen. El
     bucle principal usa las capas ligeras de aplicar() para evitar filtrar
     la fotografía completa en cada fotograma. */
  function filtroDia(p) {
    if (!p) return '';
    const a = clamp01(p.amanecer || 0);
    const b = clamp01(p.atardecer || 0);
    if (a < 0.002 && b < 0.002) return '';
    const br = 1 - 0.035 * a - 0.045 * b;
    const sat = 1 - 0.07 * a + 0.035 * b;
    const con = 1 + 0.015 * a + 0.02 * b;
    const hue = 4 * a - 5 * b;
    const sep = 0.015 * a + 0.045 * b;
    let s =
      'brightness(' + br.toFixed(4) + ') saturate(' + sat.toFixed(4) +
      ') contrast(' + con.toFixed(4) + ')';
    if (sep > 0.002) s += ' sepia(' + sep.toFixed(4) + ')';
    if (Math.abs(hue) > 0.05) s += ' hue-rotate(' + hue.toFixed(2) + 'deg)';
    return s;
  }

  function soportaGradientes(ctx) {
    return (
      !!ctx &&
      typeof ctx.createLinearGradient === 'function' &&
      typeof ctx.createRadialGradient === 'function' &&
      typeof ctx.fillRect === 'function' &&
      typeof ctx.save === 'function' &&
      typeof ctx.restore === 'function'
    );
  }

  /* Capa de gradiente lineal en coordenadas normalizadas (0..1). */
  function capaLineal(ctx, x0, y0, x1, y1, stops, comp, alpha, w, h) {
    const a = clamp01(alpha);
    if (a <= 0.002) return;
    ctx.save();
    ctx.globalCompositeOperation = comp;
    ctx.globalAlpha = a;
    const g = ctx.createLinearGradient(x0 * w, y0 * h, x1 * w, y1 * h);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /* Halo radial elíptico: se traslada al centro y se escala a (rx, ry). */
  function glowElipse(ctx, cx, cy, rx, ry, stops, comp, alpha, w, h) {
    const a = clamp01(alpha);
    if (a <= 0.002) return;
    ctx.save();
    ctx.globalCompositeOperation = comp;
    ctx.globalAlpha = a;
    if (typeof ctx.translate === 'function') ctx.translate(cx * w, cy * h);
    if (typeof ctx.scale === 'function') ctx.scale(rx * w, ry * h);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function mezclarRGB(colores, pesos) {
    let suma = 0;
    const rgb = [0, 0, 0];
    for (let i = 0; i < colores.length; i++) {
      const p = pesos[i] > 0 ? pesos[i] : 0;
      suma += p;
      for (let canal = 0; canal < 3; canal++) rgb[canal] += colores[i][canal] * p;
    }
    if (suma <= 0) return 'rgb(90, 100, 145)';
    return 'rgb(' + rgb.map((v) => Math.round(v / suma)).join(', ') + ')';
  }

  /* Pinta la luz de la fase visible sobre la pantalla de alta resolución.
     `opts = { w, h, conFiltro?, sinNoche? }`; no toca día pleno ni noche
     plena (pesos nulos) y se degrada sin error si faltan gradientes. */
  function aplicar(ctx, p, opts) {
    if (!ctx || !p || !soportaGradientes(ctx)) return;
    const o = opts || {};
    const w = o.w > 0 ? o.w : 0;
    const h = o.h > 0 ? o.h : 0;
    if (!w || !h) return;
    const a = clamp01(p.amanecer || 0);
    const b = clamp01(p.atardecer || 0);
    const c = clamp01(p.crepusculo || 0);
    // Cuando un salto horario atraviesa la frontera del día y la noche,
    // amanecer/atardecer y crepúsculo pueden estar activos a la vez. Atenúa
    // la tinta cálida según crece el velo nocturno para que no se apilen como
    // tres focos saturados durante el fundido.
    const aFase = a * (1 - 0.48 * c);
    const bFase = b * (1 - 0.62 * c);

    /* Una capa de ambiente + un halo. Mezcla el tono dominante de las fases
       activas para que un salto rápido no pinte tres gradientes de pantalla
       completa encima (principal fuente del tirón de GPU y del lavado). */
    const pesosFase = [aFase * 0.9, bFase, c * 0.9];
    const ambiente = Math.min(0.2, aFase * 0.2 + bFase * 0.19 + c * 0.18);
    const halo = Math.min(0.2, aFase * 0.15 + bFase * 0.17 + c * 0.085);
    if (ambiente <= 0.002 && halo <= 0.002) return;
    const arriba = mezclarRGB([[94, 119, 174], [177, 119, 82], [56, 66, 125]], pesosFase);
    const medio = mezclarRGB([[127, 132, 174], [173, 103, 91], [83, 69, 124]], pesosFase);
    const abajo = mezclarRGB([[51, 65, 102], [64, 43, 88], [24, 30, 69]], pesosFase);
    capaLineal(ctx, 0, 0, 0.18, 1, [
      [0, arriba],
      [0.46, medio],
      [1, abajo],
    ], 'multiply', ambiente, w, h);

    const horizonte = mezclarRGB([[245, 202, 165], [248, 158, 91], [190, 135, 163]], pesosFase);
    const resplandor = mezclarRGB([[220, 153, 157], [225, 105, 99], [119, 95, 157]], pesosFase);
    glowElipse(ctx, 0.715, 0.45, 0.38, 0.39, [
      [0, horizonte],
      [0.38, resplandor],
      [1, 'rgba(90, 90, 150, 0)'],
    ], 'screen', halo, w, h);
  }

  R.luz = {
    pesos: pesos,
    filtroDia: filtroDia,
    aplicar: aplicar,
  };
})();
