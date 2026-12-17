/* Propuesta 6 · «La colina» — crepúsculo, árbol solitario, columpio y luciérnagas.
   Inspiración: los atardeceres melancólicos de Hyper Light Drifter y Pixel Jeff. */
(function () {
  'use strict';
  const S = window.SOLAZ;
  const W = S.W;
  const H = S.H;
  const SKY_RAMP = ['#090d2e', '#131343', '#211954', '#371f60', '#552768', '#7c336c', '#a9446a', '#d15f63', '#ef8565', '#faa76f'];
  const MOON = { x: 298, y: 40, r: 9 };
  const HILL_CX = 120;

  function hillY(x) {
    const g = 187 - 69 * Math.exp(-Math.pow((x - HILL_CX) / 88, 2));
    const n = (S.fbm2(x * 0.028, 7.1, 3) - 0.5) * 7;
    return Math.round(g + n);
  }

  /* ---------- cielo ---------- */
  function paintSky(canvas) {
    const ctx = S.ctx2d(canvas);
    const img = ctx.createImageData(W, H);
    S.paintSky(img, {
      W,
      H,
      ramp: SKY_RAMP,
      y0: 0,
      y1: 172,
      curve: 1.12,
      mod(x, y, t) {
        let tt = t;
        tt += Math.exp(-Math.pow((x - 304) / 140, 2)) * Math.exp(-Math.pow((y - 162) / 40, 2)) * 0.17;
        tt -= Math.exp(-Math.pow((x - 40) / 160, 2)) * Math.exp(-Math.pow((y - 10) / 70, 2)) * 0.05;
        return tt;
      },
    });
    ctx.putImageData(img, 0, 0);

    // estrellas
    const stars = S.makeStars(W, {
      seed: 63,
      count: 150,
      yMax: 104,
      bigRatio: 0.06,
      colors: ['#ffffff', '#e3e8ff', '#c4c2ff', '#fff0d8'],
    });
    ctx.globalAlpha = 0.9;
    ctx.drawImage(stars.canvas, 0, 0);
    ctx.globalAlpha = 1;

    // halo suave de la luna
    for (let y = -24; y <= 24; y++) {
      for (let x = -24; x <= 24; x++) {
        const d = Math.hypot(x, y);
        if (d <= MOON.r - 0.5 || d > 24) continue;
        const f = 1 - (d - MOON.r) / (24 - MOON.r);
        const dens = Math.pow(f, 2.2) * 0.5;
        if (S.bayer(MOON.x + x, MOON.y + y) >= dens) continue;
        ctx.fillStyle =
          d < MOON.r + 3 ? '#f4e6c2' : d < MOON.r + 7 ? '#d3c4fa' : d < MOON.r + 12 ? '#9a8cda' : '#6a61b0';
        ctx.fillRect(MOON.x + x, MOON.y + y, 1, 1);
      }
    }
    for (let y = -12; y <= 12; y++) {
      for (let x = -12; x <= 12; x++) {
        const px = MOON.x + x;
        const py = MOON.y + y;
        const d1 = Math.hypot(x, y);
        if (d1 > MOON.r + 0.4) continue;
        const d2 = Math.hypot(x - 4.2, y + 2.6);
        if (d2 < MOON.r - 1.2) continue;
        if (d1 > MOON.r - 0.9 && d2 < MOON.r + 0.4 && S.bayer(px, py) > 0.45) continue;
        ctx.fillStyle = d1 < MOON.r - 2.2 ? '#fff7e2' : '#f1e4c4';
        ctx.fillRect(px, py, 1, 1);
      }
    }
    return stars;
  }

  /* ---------- colinas lejanas ---------- */
  function paintFarHills(ctx, t) {
    const far = S.ridgeLine(W, 811, {
      baseY: 154,
      amp: 30,
      octaves: 4,
      gain: 0.46,
      shape(u, n) {
        const a = Math.exp(-Math.pow((u - 0.86) / 0.16, 2));
        const b = Math.exp(-Math.pow((u - 0.3) / 0.2, 2));
        return S.clamp(0.24 + n * 0.55 + a * 0.36 + b * 0.2, 0, 1);
      },
    });
    S.fillRidge(ctx, far, { ramp: ['#7a4a80', '#5f3c76', '#48326a', '#372a5c'], depth: 34, yBottom: H });
    S.rimLight(ctx, far, { color: '#ffad84', side: 'right', density: 0.5, minSlope: 0.08, yMax: 162 });
    S.rimLight(ctx, far, { color: '#ffad84', side: 'left', density: 0.42, minSlope: 0.08, yMax: 162 });

    const mid = S.ridgeLine(W, 337, {
      baseY: 164,
      amp: 22,
      octaves: 4,
      gain: 0.48,
      shape(u, n) {
        const a = Math.exp(-Math.pow((u - 0.78) / 0.18, 2));
        return S.clamp(0.18 + n * 0.52 + a * 0.34, 0, 1);
      },
    });
    S.fillRidge(ctx, mid, { ramp: ['#4c3472', '#3b2b61', '#2d2452', '#231e44'], depth: 28, yBottom: H });
    S.rimLight(ctx, mid, { color: '#f58f7c', side: 'right', density: 0.46, minSlope: 0.08, yMax: 174 });
    S.rimLight(ctx, mid, { color: '#f58f7c', side: 'left', density: 0.34, minSlope: 0.08, yMax: 174 });
  }

  /* ---------- árbol solitario ---------- */
  function branchY(baseX, baseY, x) {
    const dx = x - baseX;
    return baseY - 25 - dx * 0.26 - Math.sin(dx * 0.075) * 2.2;
  }

  function drawTree(ctx, baseX, baseY) {
    const dark = '#120f2e';
    // tronco con raíces
    for (let y = baseY + 2; y > baseY - 58; y--) {
      const k = S.clamp((baseY - y) / 58, 0, 1);
      let w = 3 + (1 - k) * 4.2;
      if (y > baseY - 3) w += (y - (baseY - 3)) * 2;
      const lean = Math.round(Math.sin(k * 2.1) * 2.4 - k * 1.2);
      const left = Math.round(baseX - w / 2 + lean);
      ctx.fillStyle = dark;
      ctx.fillRect(left, y, Math.round(w), 1);
      // luz cálida en el borde derecho del tronco
      if (k < 0.86 && k > 0.04) {
        const edgeX = left + Math.round(w) - 1;
        if (S.bayer(edgeX, y) < 0.72) {
          ctx.fillStyle = k > 0.55 ? '#f0957a' : '#8f5c92';
          ctx.fillRect(edgeX, y, 1, 1);
        }
      }
    }
    // ramita izquierda bajo la copa
    S.line(ctx, baseX - 3, baseY - 35, baseX - 17, baseY - 45, dark);
    S.line(ctx, baseX - 17, baseY - 45, baseX - 26, baseY - 42, dark);
    // rama del columpio (derecha), arqueada y con luz en el lomo
    for (let x = baseX + 1; x <= baseX + 46; x++) {
      const yy = Math.round(branchY(baseX, baseY, x));
      const thick = x < baseX + 12 ? 2 : 1;
      ctx.fillStyle = dark;
      ctx.fillRect(x, yy, 1, thick);
      if (x > baseX + 5 && x < baseX + 44 && S.bayer(x, yy) < 0.6) {
        ctx.fillStyle = x > baseX + 28 ? '#f59a78' : '#b9688f';
        ctx.fillRect(x, yy, 1, 1);
      }
    }

    // copa frondosa: unión de racimos con borde recortado por ruido
    const blobs = [
      [-34, -58, 13, 11],
      [-23, -72, 15, 13],
      [-5, -81, 17, 14],
      [15, -80, 16, 13],
      [32, -72, 14, 12],
      [42, -60, 10, 10],
      [-40, -49, 10, 9],
      [-26, -51, 13, 10],
      [-7, -57, 15, 11],
      [12, -55, 15, 11],
      [29, -52, 12, 9],
      [3, -68, 17, 12],
      [-16, -62, 14, 11],
      [-46, -62, 8, 8],
      [19, -67, 14, 11],
    ];
    const crownQ = (px, py) => {
      let best = -2;
      for (const b of blobs) {
        const dx = (px - (baseX + b[0])) / b[2];
        const dy = (py - (baseY + b[1])) / b[3];
        const q = 1 - dx * dx - dy * dy;
        if (q > best) best = q;
      }
      return best;
    };
    const ox = baseX - 56;
    const oy = baseY - 100;
    const cw = 114;
    const ch = 68;
    const filled = new Uint8Array(cw * ch);
    const dens = new Float32Array(cw * ch);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const px = ox + x;
        const py = oy + y;
        const nz = S.fbm2(px * 0.11 + 3.1, py * 0.11 + 1.7, 3) - 0.5;
        const q = crownQ(px, py) + nz * 0.6;
        dens[y * cw + x] = q;
        if (q > 0.02) filled[y * cw + x] = 1;
      }
    }
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const idx = y * cw + x;
        if (!filled[idx]) continue;
        const px = ox + x;
        const py = oy + y;
        const q = dens[idx];
        const leaf = S.fbm2(px * 0.33 + 7, py * 0.33 + 2, 2);
        let col = dark;
        if (leaf > 0.6 && q > 0.16 && S.bayer(px, py) < 0.55) col = '#1b1742';
        else if (leaf < 0.38 && q > 0.2 && S.bayer(px + 1, py) < 0.35) col = '#0c0a24';
        // luz cálida traslúcida cerca del borde derecho/inferior
        if (q < 0.3 && px > baseX + 8 && py > baseY - 72) {
          if (S.bayer(px, py) < (0.3 - q) * 1.7) col = py > baseY - 58 ? '#6e3b7a' : '#4a2f72';
        }
        // borde exterior iluminado por el atardecer
        const ex1 = x + 1 < cw ? filled[idx + 1] : 0;
        const ex2 = x + 2 < cw ? filled[idx + 2] : 0;
        const eu = y + 2 < ch ? filled[idx + cw * 2] : 0;
        const rightEdge = px > baseX + 2 && (!ex1 || !ex2);
        const bottomEdge = px > baseX + 2 && !eu;
        if (rightEdge && q < 0.58 && S.bayer(px, py) < 0.86) {
          col = py < baseY - 78 ? '#c06a9e' : py < baseY - 64 ? '#f08a86' : '#ffab7a';
        } else if (bottomEdge && q < 0.5 && px > baseX + 6 && S.bayer(px, py + 1) < 0.5) {
          col = px > baseX + 26 ? '#e8837f' : '#8f4f8f';
        }
        // borde izquierdo con luz fría tenue
        const lx = x - 2 >= 0 ? filled[idx - 2] : 0;
        if (!lx && px > baseX - 52 && S.bayer(px, py) < 0.22) col = '#2c2760';
        ctx.fillStyle = col;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }

  /* ---------- flores ---------- */
  function drawFlower(ctx, x, y, h, col, center, big) {
    for (let i = 0; i < h; i++) {
      ctx.fillStyle = '#1a1740';
      ctx.fillRect(x + (i > h * 0.6 ? 1 : 0), y - i, 1, 1);
    }
    const fx = x + (h > 2 ? 1 : 0);
    const fy = y - h;
    ctx.fillStyle = col;
    ctx.fillRect(fx - 1, fy, 1, 1);
    ctx.fillRect(fx + 1, fy, 1, 1);
    ctx.fillRect(fx, fy - 1, 1, 1);
    ctx.fillRect(fx, fy + 1, 1, 1);
    if (big) {
      ctx.fillRect(fx - 1, fy - 1, 1, 1);
      ctx.fillRect(fx + 1, fy + 1, 1, 1);
      ctx.fillRect(fx - 1, fy + 1, 1, 1);
      ctx.fillRect(fx + 1, fy - 1, 1, 1);
    }
    ctx.fillStyle = center;
    ctx.fillRect(fx, fy, 1, 1);
  }

  function build() {
    // ---- cielo y colinas lejanas ----
    const bg = S.canvas(W, H);
    const bctx = S.ctx2d(bg);
    // relleno de seguridad bajo la banda de cielo (luego lo cubren las colinas)
    bctx.fillStyle = '#faa76f';
    bctx.fillRect(0, 168, W, H - 168);
    const starInfo = paintSky(bg);
    paintFarHills(bctx, 0);

    // ---- colina principal ----
    const ridge = new Int16Array(W);
    for (let x = 0; x < W; x++) ridge[x] = hillY(x);
    const hill = S.canvas(W, H);
    const hctx = S.ctx2d(hill);
    S.fillRidge(hctx, ridge, {
      ramp: ['#2f2862', '#272052', '#1f1a45', '#18143a', '#131030', '#0f0d28', '#0b0a20'],
      depth: 78,
      yBottom: H,
    });
    S.rimLight(hctx, ridge, { color: '#f79b7c', side: 'right', density: 0.62, minSlope: 0.04, yMax: H - 2 });
    S.rimLight(hctx, ridge, { color: '#8d5a9c', side: 'left', density: 0.26, minSlope: 0.04, yMax: H - 2 });

    // textura de hierba y matas en la ladera
    const rndT = S.rng(3303);
    for (let i = 0; i < 480; i++) {
      const x = Math.floor(rndT() * W);
      const top = ridge[x];
      const y = top + 3 + Math.floor(Math.pow(rndT(), 1.3) * (H - top - 4));
      const len = 1 + Math.floor(rndT() * 3);
      const lit = x > 150 && rndT() < 0.32;
      hctx.fillStyle = lit ? (rndT() > 0.5 ? '#4d3a78' : '#7a4a80') : rndT() > 0.5 ? '#151238' : '#0d0b26';
      hctx.fillRect(x, y, len, 1);
    }
    // flores silvestres sobre la colina
    const rndF = S.rng(7711);
    const flowerCols = [
      ['#fbf2da', '#f2c879'],
      ['#f7d68c', '#d99a52'],
      ['#e7d6f5', '#f2c879'],
      ['#f6c3b4', '#f5e8cb'],
      ['#dfe6f5', '#f2c879'],
    ];
    const flowers = [];
    for (let i = 0; i < 44; i++) {
      const x = 8 + Math.floor(rndF() * (W - 16));
      const top = ridge[x];
      const y = Math.min(H - 3, top + 4 + Math.floor(Math.pow(rndF(), 1.1) * (H - top - 7)));
      const fc = flowerCols[Math.floor(rndF() * flowerCols.length)];
      const big = y > 200 && rndF() > 0.48;
      flowers.push({ x, y, h: big ? 5 + Math.floor(rndF() * 4) : 2 + Math.floor(rndF() * 3), c: fc[0], k: fc[1], big });
    }

    // árbol
    const treeX = HILL_CX + 2;
    const treeY = ridge[treeX];
    drawTree(hctx, treeX, treeY);

    // ---- hierba animada (sobre la cresta y en primer plano) ----
    const blades = [];
    const rndG = S.rng(5410);
    for (let i = 0; i < 170; i++) {
      const x = Math.floor(rndG() * W);
      const top = ridge[x];
      blades.push({
        x,
        len: 2 + rndG() * 5,
        lean: (rndG() - 0.35) * 5,
        ph: rndG() * S.TAU,
        col: rndG() > 0.5 ? '#0d0b26' : '#131030',
        lit: x > 168 && rndG() < 0.45,
      });
    }
    blades.sort((a, b) => a.x - b.x);
    // hierba alta del borde inferior
    const fgBlades = [];
    const rndFg = S.rng(8820);
    for (let i = 0; i < 110; i++) {
      const x = Math.floor(rndFg() * W);
      fgBlades.push({
        x,
        len: 5 + rndFg() * 14,
        lean: (rndFg() - 0.5) * 10,
        ph: rndFg() * S.TAU,
        col: rndFg() > 0.6 ? '#0c0a24' : '#09081c',
        lit: rndFg() > 0.72 && x > 140,
      });
    }
    fgBlades.sort((a, b) => a.x - b.x);

    // ---- luciérnagas ----
    const flies = [];
    const rndL = S.rng(1919);
    for (let i = 0; i < 34; i++) {
      const x = 20 + rndL() * (W - 40);
      flies.push({
        x,
        y: 116 + rndL() * 86,
        ph: rndL() * S.TAU,
        sp: 0.4 + rndL() * 0.9,
        ax: 5 + rndL() * 11,
        ay: 3 + rndL() * 6,
        blink: 0.7 + rndL() * 1.6,
      });
    }

    // ---- columpio (pivotes sobre la rama) ----
    const pivX1 = treeX + 19;
    const pivX2 = treeX + 33;
    const pivY1 = branchY(treeX, treeY, pivX1) + 1;
    const pivY2 = branchY(treeX, treeY, pivX2) + 1;
    const ropeL = 17;

    return {
      render(ctx, t, still) {
        ctx.drawImage(bg, 0, 0);

        // estrellas que titilan
        for (const st of starInfo.twinkle) {
          const s = Math.sin(t * st.speed + st.phase);
          if (s > 0.6) {
            ctx.fillStyle = st.col;
            ctx.fillRect(st.x - 1, st.y, 1, 1);
            ctx.fillRect(st.x + 1, st.y, 1, 1);
            ctx.fillRect(st.x, st.y - 1, 1, 1);
            ctx.fillRect(st.x, st.y + 1, 1, 1);
          }
        }

        ctx.drawImage(hill, 0, 0);

        // flores
        for (const f of flowers) drawFlower(ctx, f.x, f.y, f.h, f.c, f.k, f.big);

        // columpio meciéndose
        const theta = still ? 0.08 : Math.sin(t * 1.0) * 0.17 + Math.sin(t * 2.3 + 1) * 0.025;
        const ex1 = pivX1 + Math.sin(theta) * ropeL;
        const ey1 = pivY1 + Math.cos(theta) * ropeL;
        const ex2 = pivX2 + Math.sin(theta) * ropeL;
        const ey2 = pivY2 + Math.cos(theta) * ropeL;
        // cuerdas
        S.line(ctx, pivX1, pivY1, ex1, ey1, '#d9b08e');
        S.line(ctx, pivX2, pivY2, ex2, ey2, '#b58c86');
        // asiento: tabla de madera clara, inclinada con las cuerdas
        const xa = Math.round(ex1) - 3;
        const xb = Math.round(ex2) + 3;
        for (let x = xa; x <= xb; x++) {
          const u = (x - xa) / Math.max(1, xb - xa);
          const yy = Math.round(ey1 + (ey2 - ey1) * u);
          ctx.fillStyle = '#6d4a52';
          ctx.fillRect(x, yy + 2, 1, 1);
          ctx.fillStyle = '#b27c64';
          ctx.fillRect(x, yy + 1, 1, 1);
          ctx.fillStyle = S.bayer(x, yy) < 0.72 ? '#f6c692' : '#d9a172';
          ctx.fillRect(x, yy, 1, 1);
        }
        // brillo suave en el canto derecho del asiento
        ctx.fillStyle = '#ffe2b0';
        const exR = Math.round(ex2) + 3;
        const eyR = Math.round(ey2 + 0.5);
        ctx.fillRect(exR, eyR, 1, 1);

        // hierba de la cresta
        for (const b of blades) {
          const top = ridge[b.x];
          const sway = still ? 0 : Math.sin(t * 1.4 + b.ph) * 1.5;
          for (let k = 0; k < b.len; k++) {
            const u = k / b.len;
            const px = Math.round(b.x + (b.lean + sway) * u * u);
            const py = top - k + 1;
            const isTip = k >= b.len - 1 && b.lit;
            ctx.fillStyle = isTip ? '#f09a78' : b.col;
            if (isTip && S.bayer(px, py) > 0.62) continue;
            ctx.fillRect(px, py, 1, 1);
          }
        }

        // hierba alta del borde inferior
        for (const b of fgBlades) {
          const sway = still ? 0 : Math.sin(t * 1.1 + b.ph) * 2.2;
          for (let k = 0; k < b.len; k++) {
            const u = k / b.len;
            const px = Math.round(b.x + (b.lean + sway) * u * u);
            const py = H - 1 - k;
            const isTip = k >= b.len - 2 && b.lit;
            ctx.fillStyle = isTip ? '#e08f72' : b.col;
            if (isTip && S.bayer(px, py) > 0.55) continue;
            ctx.fillRect(px, py, 1, 1);
          }
        }

        // luciérnagas
        for (const f of flies) {
          const x = f.x + Math.sin(t * f.sp * 0.7 + f.ph) * f.ax;
          const y = f.y + Math.cos(t * f.sp * 1.1 + f.ph * 1.7) * f.ay;
          const g = 0.5 + 0.5 * Math.sin(t * f.blink * 2 + f.ph);
          const px = Math.round(x);
          const py = Math.round(y);
          if (g > 0.35 && S.bayer(px, py) < 0.42) {
            ctx.fillStyle = '#b6bd66';
            ctx.fillRect(px + 1, py, 1, 1);
            ctx.fillRect(px - 1, py, 1, 1);
            ctx.fillRect(px, py + 1, 1, 1);
            ctx.fillRect(px, py - 1, 1, 1);
          }
          if (g > 0.45) {
            ctx.fillStyle = g > 0.8 ? '#fdf8b4' : '#e3e37f';
            ctx.fillRect(px, py, 1, 1);
          }
          if (g > 0.9) {
            ctx.fillStyle = '#fffbd0';
            ctx.fillRect(px, py, 2, 2);
          }
        }
      },
    };
  }

  S.scenes = S.scenes || [];
  S.scenes.push({
    id: 'colina',
    title: 'La colina',
    subtitle: 'Crepúsculo, luna creciente y un árbol con columpio meciéndose entre luciérnagas.',
    ref: 'Inspirado en los atardeceres de Hyper Light Drifter y Pixel Jeff.',
    build,
  });
})();
