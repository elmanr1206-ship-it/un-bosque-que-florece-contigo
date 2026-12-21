/* Un bosque que florece contigo · luz natural por hora (T-20).
   Amanecer → día pleno → atardecer → crepúsculo → noche. Calcula pesos
   continuos (C1, velocidad nula en los extremos) a partir de la hora y la
   noche visibles, filtra la foto diurna y pinta halos/velos suaves sobre la
   composición de alta resolución. Sin recursos externos ni aleatoriedad. */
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

  /* Filtro CSS de canvas para la foto diurna. En día pleno devuelve '' para
     que la imagen de referencia quede intacta; amanecer es más fresco y
     atardecer más dorado/cálido. */
  function filtroDia(p) {
    if (!p) return '';
    const a = clamp01(p.amanecer || 0);
    const b = clamp01(p.atardecer || 0);
    if (a < 0.002 && b < 0.002) return '';
    const br = 1 - 0.08 * a - 0.09 * b;
    const sat = 1 - 0.14 * a + 0.10 * b;
    const con = 1 - 0.02 * a + 0.04 * b;
    const hue = 7 * a - 8 * b;
    const sep = 0.03 * a + 0.10 * b;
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

    /* ---------- AMANECER ---------- */
    if (a > 0.002) {
      // ambiente fresco (multiply azul suave de arriba abajo)
      capaLineal(ctx, 0, 0, 0, 1, [
        [0, 'rgba(122, 148, 206, 0.78)'],
        [0.40, 'rgba(150, 172, 218, 0.46)'],
        [0.68, 'rgba(206, 194, 228, 0.26)'],
        [1, 'rgba(84, 104, 146, 0.60)'],
      ], 'multiply', a * 0.78, w, h);
      // resplandor de horizonte en el claro (melocotón → rosa → violeta)
      glowElipse(ctx, 0.715, 0.43, 0.40, 0.44, [
        [0, 'rgba(255, 236, 198, 0.92)'],
        [0.22, 'rgba(255, 200, 152, 0.62)'],
        [0.50, 'rgba(255, 150, 142, 0.26)'],
        [0.78, 'rgba(186, 130, 190, 0.10)'],
        [1, 'rgba(120, 110, 190, 0)'],
      ], 'screen', a * 0.88, w, h);
      // neblina baja entre pradera y arroyo
      capaLineal(ctx, 0, 0.48, 0, 1, [
        [0, 'rgba(220, 226, 246, 0)'],
        [0.32, 'rgba(214, 222, 244, 0.80)'],
        [0.62, 'rgba(206, 216, 238, 0.38)'],
        [1, 'rgba(190, 204, 232, 0)'],
      ], 'screen', a * 0.26, w, h);
      // borde superior fresco en sombra
      capaLineal(ctx, 0, 0, 0, 0.40, [
        [0, 'rgba(24, 44, 86, 0.62)'],
        [1, 'rgba(24, 44, 86, 0)'],
      ], 'multiply', a * 0.62, w, h);
    }

    /* ---------- ATARDECER ---------- */
    if (b > 0.002) {
      // luz dorada envolvente (multiply cálido)
      capaLineal(ctx, 0, 0, 0.25, 1, [
        [0, 'rgba(255, 190, 120, 0.90)'],
        [0.38, 'rgba(255, 168, 106, 0.78)'],
        [0.68, 'rgba(224, 128, 124, 0.68)'],
        [1, 'rgba(140, 88, 142, 0.74)'],
      ], 'multiply', b * 0.62, w, h);
      // sol bajo en el claro: halo naranja-dorado
      glowElipse(ctx, 0.705, 0.44, 0.42, 0.46, [
        [0, 'rgba(255, 220, 138, 0.95)'],
        [0.20, 'rgba(255, 170, 84, 0.72)'],
        [0.46, 'rgba(255, 110, 74, 0.34)'],
        [0.76, 'rgba(214, 86, 120, 0.12)'],
        [1, 'rgba(160, 80, 160, 0)'],
      ], 'screen', b * 0.92, w, h);
      // cálido extra en sombras medias (soft-light)
      glowElipse(ctx, 0.68, 0.34, 0.55, 0.5, [
        [0, 'rgba(255, 186, 104, 0.60)'],
        [0.55, 'rgba(255, 140, 90, 0.26)'],
        [1, 'rgba(255, 120, 100, 0)'],
      ], 'soft-light', b * 0.7, w, h);
      // sombras violáceas en primer plano
      capaLineal(ctx, 0, 0.52, 0, 1, [
        [0, 'rgba(70, 48, 112, 0)'],
        [0.55, 'rgba(72, 46, 108, 0.52)'],
        [1, 'rgba(46, 30, 84, 0.82)'],
      ], 'multiply', b * 0.58, w, h);
    }

    /* ---------- CREPÚSCULO (cruce día↔noche) ---------- */
    if (c > 0.002) {
      // terciopelo violeta-azul que unifica la mezcla
      capaLineal(ctx, 0, 0, 0, 1, [
        [0, 'rgba(88, 92, 160, 0.80)'],
        [0.42, 'rgba(132, 104, 168, 0.58)'],
        [0.72, 'rgba(96, 78, 142, 0.58)'],
        [1, 'rgba(40, 44, 92, 0.80)'],
      ], 'multiply', c * 0.62, w, h);
      // rescoldo cálido en el horizonte del claro
      glowElipse(ctx, 0.715, 0.46, 0.36, 0.36, [
        [0, 'rgba(255, 190, 150, 0.58)'],
        [0.32, 'rgba(255, 132, 118, 0.32)'],
        [0.66, 'rgba(170, 110, 170, 0.12)'],
        [1, 'rgba(100, 90, 170, 0)'],
      ], 'screen', c * 0.66, w, h);
      // velo azul profundo en bordes (multiply)
      capaLineal(ctx, 0, 0, 0, 0.35, [
        [0, 'rgba(26, 34, 78, 0.7)'],
        [1, 'rgba(26, 34, 78, 0)'],
      ], 'multiply', c * 0.5, w, h);
    }
  }

  R.luz = {
    pesos: pesos,
    filtroDia: filtroDia,
    aplicar: aplicar,
  };
})();
