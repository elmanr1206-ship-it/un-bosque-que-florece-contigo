/* El camino de los girasoles · arte pixel-art determinista (T-19).
   Sprites y efectos dibujados con Canvas 2D, sin Math.random ni recursos
   externos: girasol creciente, morpho azul, sobre, nomeolvides, pétalos,
   semilla, ardilla, anillos de agua y haces de luz. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const TAU = Math.PI * 2;

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function dibujarGirasol(ctx, x, y, grow, t, opts) {
    if (!(grow > 0)) return;
    const o = opts || {};
    const noche = typeof o.noche === 'number' ? clamp(o.noche, 0, 1) : 0;
    const viento = typeof o.viento === 'number' ? o.viento : 1;
    const g = clamp(grow, 0, 1);
    const bx = Math.round(x);
    const by = Math.round(y);
    const sway = Math.sin(t * 1.7 + x * 0.13) * 1.2 * viento * (0.3 + 0.7 * g);
    const topX = Math.round(x + sway);
    const alto = Math.max(2, Math.round(2 + 24 * g));
    const topY = by - alto;
    const tallo = noche > 0.55 ? '#3b5a43' : '#4f7d3c';
    const hoja = noche > 0.55 ? '#4a6b4c' : '#6a9c47';
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = tallo;
    ctx.fillRect(bx, topY, 2, alto);
    if (g > 0.22) {
      const ly1 = by - Math.round(alto * 0.56);
      const ly2 = by - Math.round(alto * 0.4);
      ctx.fillStyle = hoja;
      ctx.fillRect(bx - 4, ly1, 4, 2);
      ctx.fillRect(bx + 2, ly2, 4, 2);
      ctx.fillStyle = tallo;
      ctx.fillRect(bx - 3, ly1, 1, 1);
      ctx.fillRect(bx + 3, ly2 + 1, 1, 1);
    }
    if (g >= 0.5) {
      const r = Math.max(3, Math.round(3 + 4 * g));
      const petalos = 12;
      const giro = Math.sin(t * 0.8 + x * 0.07) * 0.06;
      for (let k = 0; k < petalos; k++) {
        const a = (k / petalos) * TAU + giro;
        const px = Math.round(topX + Math.cos(a) * (r + 1));
        const py = Math.round(topY + Math.sin(a) * (r + 1));
        ctx.fillStyle = k % 2 === 0 ? '#f6c431' : '#ffd94a';
        ctx.fillRect(px - 2, py - 2, 4, 4);
        if (k % 3 === 0) {
          ctx.fillStyle = '#e09a1c';
          ctx.fillRect(px, py, 1, 1);
        }
      }
      ctx.fillStyle = noche > 0.55 ? '#5a4126' : '#6b4420';
      ctx.beginPath();
      ctx.arc(topX, topY, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = noche > 0.55 ? '#3a2a18' : '#402813';
      ctx.fillRect(topX - 1, topY - 1, 2, 2);
    } else {
      // brote cerrado: sólo un capullo verde
      ctx.fillStyle = noche > 0.55 ? '#6f8f55' : '#8ab550';
      ctx.fillRect(topX - 1, topY - 1, 3, 3);
      ctx.fillStyle = '#59753c';
      ctx.fillRect(topX - 1, topY + 1, 3, 1);
    }
    ctx.restore();
  }

  function dibujarMorpho(ctx, x, y, t, opts) {
    const o = opts || {};
    if (o.visible === false) return;
    const posado = o.modo === 'posado';
    const bx = Math.round(x);
    const by = Math.round(y);
    ctx.save();
    ctx.globalAlpha = 1;
    if (posado) {
      const temblor = Math.sin(t * 2.1) > 0.86 ? 1 : 0;
      ctx.fillStyle = '#1d3f73';
      ctx.fillRect(bx - 4 - temblor, by - 8, 3, 10);
      ctx.fillRect(bx + 2 + temblor, by - 8, 3, 10);
      ctx.fillStyle = '#2f7de0';
      ctx.fillRect(bx - 4 - temblor, by - 7, 2, 7);
      ctx.fillRect(bx + 3 + temblor, by - 7, 2, 7);
      ctx.fillStyle = '#7fc0ff';
      ctx.fillRect(bx - 3 - temblor, by - 6, 1, 3);
      ctx.fillRect(bx + 3 + temblor, by - 6, 1, 3);
      ctx.fillStyle = '#14253f';
      ctx.fillRect(bx - 1, by - 5, 2, 7);
    } else {
      const aleteo = 0.5 + 0.5 * Math.sin(t * 9.5);
      const ala = Math.max(2, Math.round(2 + 5 * aleteo));
      ctx.fillStyle = '#1d3f73';
      ctx.fillRect(bx - ala - 1, by - 4, ala, 6);
      ctx.fillRect(bx + 2, by - 4, ala, 6);
      ctx.fillStyle = '#2f7de0';
      ctx.fillRect(bx - ala, by - 3, ala - 1, 4);
      ctx.fillRect(bx + 2, by - 3, ala - 1, 4);
      ctx.fillStyle = '#8fd0ff';
      ctx.fillRect(bx - ala + 1, by - 2, Math.max(1, ala - 3), 1);
      ctx.fillRect(bx + 3, by - 2, Math.max(1, ala - 3), 1);
      ctx.fillStyle = '#14253f';
      ctx.fillRect(bx - 2, by - 3, 4, 5);
      ctx.fillRect(bx - 1, by + 2, 2, 2);
    }
    // antenas finas
    ctx.fillStyle = '#101c2c';
    ctx.fillRect(bx - 2, by - 6, 1, 2);
    ctx.fillRect(bx + 1, by - 6, 1, 2);
    ctx.restore();
  }

  function dibujarSobre(ctx, x, y, t, opts) {
    const o = opts || {};
    const abierto = !!o.abierto;
    const bx = Math.round(x);
    const by = Math.round(y + Math.sin(t * 1.8) * 0.5);
    ctx.save();
    ctx.globalAlpha = 1;
    if (abierto) {
      // carta asomando
      ctx.fillStyle = '#f7ecd2';
      ctx.fillRect(bx - 9, by - 15, 18, 13);
      ctx.strokeStyle = '#d9c9a6';
      ctx.strokeRect(bx - 9, by - 15, 18, 13);
      ctx.fillStyle = '#2a5b9e';
      for (let i = 0; i < 3; i++) ctx.fillRect(bx - 6, by - 12 + i * 3, 12 - i * 3, 1);
      // solapa abierta hacia arriba
      ctx.fillStyle = '#1b4a86';
      ctx.beginPath();
      ctx.moveTo(bx - 10, by - 3);
      ctx.lineTo(bx, by - 12);
      ctx.lineTo(bx + 10, by - 3);
      ctx.closePath();
      ctx.fill();
    } else {
      // solapa cerrada
      ctx.fillStyle = '#1b4a86';
      ctx.beginPath();
      ctx.moveTo(bx - 10, by - 7);
      ctx.lineTo(bx, by + 1);
      ctx.lineTo(bx + 10, by - 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#2a6fb8';
    ctx.fillRect(bx - 10, by - 7, 20, 14);
    ctx.strokeStyle = '#163b6b';
    ctx.strokeRect(bx - 10, by - 7, 20, 14);
    ctx.fillStyle = '#1b4a86';
    ctx.fillRect(bx - 10, by - 7, 1, 14);
    ctx.fillRect(bx + 9, by - 7, 1, 14);
    if (!abierto) {
      ctx.strokeStyle = '#8fc3ef';
      ctx.beginPath();
      ctx.moveTo(bx - 8, by - 5);
      ctx.lineTo(bx, by + 1);
      ctx.lineTo(bx + 8, by - 5);
      ctx.stroke();
    }
    ctx.fillStyle = '#f6c431';
    ctx.beginPath();
    ctx.arc(bx, by + (abierto ? -1 : 0), 2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(bx - 1, by - 1, 1, 1);
    ctx.restore();
  }

  function dibujarNomeolvides(ctx, x, y, r, t, opts) {
    const o = opts || {};
    let ab = 1;
    if (typeof o.abierto === 'number') ab = clamp(o.abierto, 0, 1);
    else if (o.abierto === false) ab = 0;
    if (!(r > 0) || ab <= 0) return;
    const bx = Math.round(x);
    const by = Math.round(y);
    const n = 12;
    const radio = r * (0.35 + 0.65 * ab);
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.45 * ab;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + k * 0.17;
      const px = Math.round(bx + Math.cos(a) * radio);
      const py = Math.round(by + Math.sin(a) * radio * 0.42);
      const mece = Math.sin(t * 1.4 + k) > 0.72 ? 1 : 0;
      ctx.fillStyle = '#4f7d3c';
      ctx.fillRect(px, py + 1, 1, 2);
      ctx.fillStyle = k % 2 === 0 ? '#5aa9ff' : '#8cc8ff';
      ctx.fillRect(px - 1, py - 1 - mece, 3, 3);
      ctx.fillStyle = '#ffe27a';
      ctx.fillRect(px, py - mece, 1, 1);
    }
    ctx.restore();
  }

  function dibujarPetalo(ctx, x, y, t, seed) {
    const s = typeof seed === 'number' ? seed : 0;
    const px = Math.round(x + Math.sin(t * 1.9 + s * 1.7) * 2);
    const py = Math.round(y + Math.cos(t * 1.3 + s) * 1.5);
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = s % 2 === 0 ? '#ffd94a' : '#f6b62c';
    ctx.fillRect(px, py, 3, 2);
    ctx.fillStyle = '#e09a1c';
    ctx.fillRect(px + 1, py + 1, 1, 1);
    ctx.restore();
  }

  function dibujarSemilla(ctx, x, y, t) {
    const bx = Math.round(x);
    const by = Math.round(y + Math.sin(t * 3.1) * 0.8);
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(bx - 1, by - 2, 3, 4);
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(bx - 1, by - 1, 1, 2);
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(bx + 1, by - 1, 1, 1);
    ctx.restore();
  }

  function dibujarArdilla(ctx, x, y, t, frame) {
    const bx = Math.round(x);
    const by = Math.round(y);
    const salto = frame ? Math.round(Math.sin(t * 6.5) * 1) : 0;
    const cola = Math.sin(t * 5.2) * 2;
    ctx.save();
    ctx.globalAlpha = 1;
    // cola tupida
    ctx.fillStyle = '#b85f2a';
    ctx.fillRect(bx - 6, by - 8 + salto, 3, 8);
    ctx.fillRect(bx - 5 + Math.round(cola), by - 10 + salto, 2, 3);
    ctx.fillStyle = '#e08a45';
    ctx.fillRect(bx - 5, by - 7 + salto, 1, 5);
    // cuerpo y vientre
    ctx.fillStyle = '#c96a2f';
    ctx.fillRect(bx - 2, by - 5 + salto, 5, 6);
    ctx.fillStyle = '#f2d3a8';
    ctx.fillRect(bx, by - 3 + salto, 2, 3);
    // cabeza, oreja y ojo
    ctx.fillStyle = '#d97a3a';
    ctx.fillRect(bx + 1, by - 8 + salto, 4, 4);
    ctx.fillRect(bx + 2, by - 9 + salto, 1, 1);
    ctx.fillStyle = '#22140c';
    ctx.fillRect(bx + 3, by - 7 + salto, 1, 1);
    // patitas
    ctx.fillStyle = '#8a4a20';
    ctx.fillRect(bx - 1, by + 1 + salto, 1, 1);
    ctx.fillRect(bx + 2, by + 1 + salto, 1, 1);
    ctx.restore();
  }

  function dibujarAnillo(ctx, x, y, r, alpha, t) {
    if (!(r > 0)) return;
    const a = clamp(typeof alpha === 'number' ? alpha : 1, 0, 1);
    if (a <= 0) return;
    const rr = r + Math.sin(t * 2.2) * 1.2;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#bfe4ff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, rr), 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = a * 0.55;
    ctx.strokeStyle = '#7fbfe8';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.5, rr * 0.72), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function dibujarRayo(ctx, x0, y0, x1, y1, alpha) {
    const a = clamp(typeof alpha === 'number' ? alpha : 1, 0, 1);
    if (a <= 0) return;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const largo = Math.hypot(dx, dy) || 1;
    const nx = -dy / largo;
    const ny = dx / largo;
    ctx.save();
    ctx.globalAlpha = a * 0.32;
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(x0 + nx * 2, y0 + ny * 2);
    ctx.lineTo(x1 + nx * 8, y1 + ny * 8);
    ctx.lineTo(x1 - nx * 8, y1 - ny * 8);
    ctx.lineTo(x0 - nx * 2, y0 - ny * 2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = a * 0.55;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
  }

  R.caminoArte = {
    dibujarGirasol,
    dibujarMorpho,
    dibujarSobre,
    dibujarNomeolvides,
    dibujarPetalo,
    dibujarSemilla,
    dibujarArdilla,
    dibujarAnillo,
    dibujarRayo,
  };
})();
