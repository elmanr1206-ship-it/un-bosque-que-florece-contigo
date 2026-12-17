/* Propuesta 3 · «Mar de nubes» — amanecer desde el mirador, con un árbol y una banca.
   Inspiración: los cielos pastel de Seerlight y Snatti, y la luz de amanecer de Eastward. */
(function () {
  'use strict';
  const S = window.SOLAZ;
  const W = S.W;
  const H = S.H;
  const SUN = { x: 158, y: 97, r: 12 };
  const SKY_RAMP = ['#0b1440', '#1c2262', '#3c3384', '#6a4592', '#a5528c', '#dc6e7c', '#f6996f', '#ffc682'];

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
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
      y1: 140,
      curve: 1.05,
      mod(x, y, t) {
        let tt = t;
        const d = Math.hypot(x - SUN.x, (y - SUN.y) * 1.1);
        tt += Math.exp(-Math.pow(Math.max(0, d - SUN.r) / 46, 2)) * 0.4;
        tt += Math.exp(-Math.pow((x - SUN.x) / 130, 2)) * Math.exp(-Math.pow((y - 118) / 34, 2)) * 0.14;
        return tt;
      },
    });
    ctx.putImageData(img, 0, 0);

    // estrellas que se apagan
    const stars = S.makeStars(W, {
      seed: 41,
      count: 46,
      yMax: 56,
      bigRatio: 0.05,
      colors: ['#ffffff', '#e6ecff', '#c1c9ff'],
    });
    ctx.globalAlpha = 0.72;
    ctx.drawImage(stars.canvas, 0, 0);
    ctx.globalAlpha = 1;

    // sol naciente
    S.drawHalo(ctx, SUN.x, SUN.y, 13, 48, '#ffc389', 0.3);
    S.drawHalo(ctx, SUN.x, SUN.y, 12, 32, '#ffd9a3', 0.5);
    S.drawHalo(ctx, SUN.x, SUN.y, 11, 22, '#fff0c8', 0.68);
    S.disc(ctx, SUN.x, SUN.y, SUN.r, '#ffe0a0');
    S.disc(ctx, SUN.x, SUN.y, SUN.r - 2, '#ffefc4');
    S.disc(ctx, SUN.x, SUN.y, SUN.r - 6, '#fffbea');

    // valle de nubes en sombra bajo el horizonte (evita huecos negros entre capas)
    const valley = ['#7c548c', '#6a4a84', '#574079', '#46376d', '#382f60'].map(S.hex);
    const vn = valley.length - 1;
    for (let y = 138; y < H; y++) {
      const k = (y - 138) / (H - 138);
      for (let x = 0; x < W; x++) {
        const warm = Math.exp(-Math.pow((x - SUN.x) / 120, 2)) * Math.exp(-Math.pow((y - 150) / 40, 2)) * 0.2;
        const v = S.clamp(Math.pow(k, 0.8) - warm, 0, 1) * vn;
        const lo = Math.floor(v);
        const hi = Math.min(vn, lo + 1);
        const c = S.bayer(x, y) < v - lo ? valley[hi] : valley[lo];
        ctx.fillStyle = S.rgb(c);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return stars;
  }

  /* ---------- picos ---------- */
  // Pinta una montaña con facetas (ladera al sol / ladera en sombra), nieve en la cumbre
  // y luz de borde selectiva.
  function paintPeak(ctx, ridge, cfg) {
    const W = ridge.length;
    const ramp = cfg.ramp.map(S.hex);
    const n = ramp.length - 1;
    const warm = S.hex(cfg.warm);
    const cool = S.hex(cfg.cool);
    const snowLit = S.hex(cfg.snowLit);
    const snowShade = S.hex(cfg.snowShade);
    const slope = new Float32Array(W);
    for (let x = 1; x < W - 1; x++) slope[x] = (ridge[x + 1] - ridge[x - 1]) / 2;
    const yBottom = cfg.yBottom;
    const depth = cfg.depth;

    // línea de nieve irregular alrededor de cada cumbre
    const snowY = new Float32Array(W).fill(999);
    const snowLitAt = new Uint8Array(W);
    for (const cap of cfg.caps) {
      const zx = cap.x;
      let topY = 999;
      for (let x = Math.max(0, zx - 6); x <= Math.min(W - 1, zx + 6); x++) topY = Math.min(topY, ridge[x]);
      const span = cap.r;
      for (let x = Math.max(0, Math.round(zx - span)); x <= Math.min(W - 1, Math.round(zx + span)); x++) {
        const d = Math.abs(x - zx) / span;
        const nz = (S.noise2(x * 0.34 + 5.3, 2.7) - 0.5) * 6 + (S.noise2(x * 0.95, 8.1) - 0.5) * 3;
        const yLine = topY + cap.depth * (1 - d * 0.6) + nz;
        if (yLine < snowY[x]) {
          snowY[x] = yLine;
          const lit = (slope[x] > 0.06 && SUN.x > x) || (slope[x] < -0.06 && SUN.x < x);
          snowLitAt[x] = lit ? 1 : 0;
        }
      }
    }

    for (let x = 0; x < W; x++) {
      const top = ridge[x];
      if (top >= yBottom) continue;
      const lit = (slope[x] > 0.07 && SUN.x > x) || (slope[x] < -0.07 && SUN.x < x);
      const shaded = (slope[x] > 0.07 && SUN.x <= x) || (slope[x] < -0.07 && SUN.x >= x);
      const snowTop = snowY[x];
      for (let y = top; y < yBottom; y++) {
        const t = S.clamp((y - top) / depth, 0, 1);
        const v = t * n;
        const lo = Math.floor(v);
        const hi = Math.min(n, lo + 1);
        let c = S.bayer(x, y) < v - lo ? ramp[hi] : ramp[lo];
        // roca: calidez en la ladera que mira al sol, frío en la umbría
        if (lit) {
          const f = (1 - t * 0.85) * 0.34 * (0.5 + 0.5 * S.noise2(x * 0.13 + 1.7, y * 0.2));
          if (S.bayer(x + 1, y + 2) < f) c = S.mixRgb(c, warm, 0.55);
        } else if (shaded) {
          const f = (1 - t * 0.6) * 0.24 * (0.45 + 0.55 * S.noise2(x * 0.1 + 6.2, y * 0.17));
          if (S.bayer(x + 2, y + 1) < f) c = S.mixRgb(c, cool, 0.5);
        }
        // nieve de la cumbre
        if (y < snowTop) {
          const rowK = S.clamp((y - top) / Math.max(8, snowTop - top), 0, 1);
          if (snowLitAt[x]) {
            c = S.bayer(x, y) < rowK * 0.52 ? snowShade : snowLit;
          } else {
            c = S.bayer(x + 1, y) < 0.3 + rowK * 0.35 ? S.mixRgb(snowShade, snowLit, 0.35) : snowShade;
          }
        }
        ctx.fillStyle = S.rgb(c);
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // luz de borde: cálida en la ladera que mira al sol, tenue en la umbría
    for (let x = 1; x < W - 1; x++) {
      const top = ridge[x];
      if (top >= yBottom) continue;
      const sl = slope[x];
      const isLit = (sl > 0.08 && SUN.x > x) || (sl < -0.08 && SUN.x < x);
      const isShade = (sl > 0.08 && SUN.x <= x) || (sl < -0.08 && SUN.x >= x);
      if (isLit && S.bayer(x, top) < 0.82) {
        ctx.fillStyle = cfg.rimLit;
        ctx.fillRect(x, top, 1, 1);
        if (S.bayer(x, top + 1) < 0.22) ctx.fillRect(x, top + 1, 1, 1);
      } else if (isShade && S.bayer(x, top) < 0.2) {
        ctx.fillStyle = cfg.rimShade;
        ctx.fillRect(x, top, 1, 1);
      }
    }
    return snowY;
  }

  function paintPeaks(ctx) {
    const far = S.ridgeLine(W, 612, {
      baseY: 142,
      amp: 64,
      octaves: 5,
      gain: 0.46,
      shape(u, n) {
        const p1 = Math.exp(-Math.pow((u - 0.155) / 0.05, 2));
        const p2 = Math.exp(-Math.pow((u - 0.735) / 0.045, 2));
        const p3 = Math.exp(-Math.pow((u - 0.895) / 0.036, 2));
        const shoulder = Math.exp(-Math.pow((u - 0.685) / 0.032, 2)) * 0.2;
        return Math.max(0, p1 * 0.56 + p2 * 0.92 + p3 * 0.6 + shoulder + 0.1 + (n - 0.5) * 0.3);
      },
    });
    paintPeak(ctx, far, {
      ramp: ['#b58cba', '#9977ac', '#7f649e', '#67548f', '#534780'],
      depth: 46,
      yBottom: 142,
      warm: '#ffc2ad',
      cool: '#3e3574',
      snowLit: '#fff1dd',
      snowShade: '#f2b9b4',
      rimLit: '#ffe1c2',
      rimShade: '#c9a3c4',
      caps: [
        { x: 59, r: 12, depth: 9 },
        { x: 281, r: 17, depth: 15 },
        { x: 343, r: 11, depth: 9 },
      ],
    });

    const mid = S.ridgeLine(W, 87, {
      baseY: 146,
      amp: 46,
      octaves: 5,
      gain: 0.5,
      shape(u, n) {
        const p2 = Math.exp(-Math.pow((u - 0.875) / 0.048, 2));
        return Math.max(0, p2 * 0.7 + 0.05 + (n - 0.5) * 0.26);
      },
    });
    paintPeak(ctx, mid, {
      ramp: ['#63539a', '#4f4386', '#3f3672', '#322c60', '#282350'],
      depth: 38,
      yBottom: 146,
      warm: '#f0a2a6',
      cool: '#2b2758',
      snowLit: '#f4d6da',
      snowShade: '#bfa4cf',
      rimLit: '#ffb4a2',
      rimShade: '#8d7cb6',
      caps: [{ x: 335, r: 12, depth: 8 }],
    });
  }

  /* ---------- capa de mar de nubes (bancos de cumulus + sombreado por copos) ---------- */
  function makeCloudLayer(seed, tileW, h, opts) {
    const c = S.canvas(tileW, h);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(tileW, h);
    const d = img.data;
    // colores de claro (cresta iluminada) a oscuro (sombra del valle)
    const ramp = opts.colors.map(S.hex);
    const rimCol = S.hex(opts.rim);
    const n = ramp.length - 1;
    const rnd = S.rng(seed);
    const puffs = [];
    const addPuff = (x, y, rx, ry, a) => {
      const w = a == null ? 1 : a;
      puffs.push({ x, y, rx, ry, a: w });
      if (x < rx * 2) puffs.push({ x: x + tileW, y, rx, ry, a: w });
      if (x > tileW - rx * 2) puffs.push({ x: x - tileW, y, rx, ry, a: w });
    };
    // manto base continuo (evita huecos entre bancos)
    let fx = rnd() * 24;
    while (fx < tileW + 24) {
      const rx = opts.rxMin + 8 + rnd() * (opts.rxRange + 6);
      const ry = rx * (0.4 + rnd() * 0.12);
      addPuff(fx, opts.base + 13 + (rnd() - 0.5) * opts.jitter, rx, ry);
      fx += rx * (0.82 + rnd() * 0.36);
    }
    // bancos de cumulus: cuerpo ancho + copos en la cresta
    let x = rnd() * 40;
    while (x < tileW + 10) {
      const bankW = opts.bankMin + rnd() * opts.bankRange;
      const lift = (rnd() - 0.32) * opts.vary;
      const baseY = opts.base + lift + (rnd() - 0.5) * opts.jitter;
      const bodyCount = 3 + Math.floor(rnd() * 3);
      for (let i = 0; i < bodyCount; i++) {
        const u = bodyCount === 1 ? 0.5 : i / (bodyCount - 1);
        const px = x + (u - 0.5) * bankW + (rnd() - 0.5) * 10;
        const bulge = 0.7 + 0.5 * Math.sin(Math.PI * u);
        const rx = (opts.rxMin + rnd() * opts.rxRange) * bulge;
        const ry = rx * (0.46 + rnd() * 0.16);
        addPuff(px, baseY + (rnd() - 0.5) * 4, rx, ry);
      }
      const topCount = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < topCount; i++) {
        const px = x + (rnd() - 0.5) * bankW * 0.85;
        const rx = opts.txMin + rnd() * opts.txRange;
        const ry = rx * (0.72 + rnd() * 0.22);
        const py = baseY - ry * (0.45 + rnd() * 0.35) - opts.lift * (0.25 + rnd() * 0.75);
        addPuff(px, py, rx, ry, 0.9);
      }
      x += bankW * (0.74 + rnd() * 0.3);
    }
    const THR = 0.2;
    const densAt = (px, py) => {
      let sum = 0;
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        const dx = (px - p.x) / p.rx;
        const dy = (py - p.y) / p.ry;
        const q = 1 - dx * dx - dy * dy;
        if (q > 0) sum += q * p.a;
      }
      return sum;
    };
    // cresta de la silueta por columna
    const top = new Int16Array(tileW).fill(h);
    for (let px = 0; px < tileW; px++) {
      for (let py = 0; py < h; py++) {
        if (densAt(px, py) > THR) {
          top[px] = py;
          break;
        }
      }
    }
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < tileW; px++) {
        const tp = top[px];
        if (tp >= h || py < tp) continue;
        const under = py - tp;
        // luz de corona: cada copo tiene su cima clara y su base en sombra
        let crown = 0;
        for (let i = 0; i < puffs.length; i++) {
          const p = puffs[i];
          const dx = (px - p.x) / p.rx;
          if (dx <= -1 || dx >= 1) continue;
          const yTop = p.y - p.ry;
          const v = (py - yTop) / (2 * p.ry);
          if (v <= 0 || v >= 1) continue;
          const cc = (1 - v) * (1 - v) * (1 - dx * dx * 0.6);
          if (cc > crown) crown = cc;
        }
        const glob = 1 - Math.pow(S.clamp(under / opts.depth, 0, 1), 0.62);
        const fold = (S.fbm2(px * 0.02 + seed * 3.1, py * 0.045 + seed, 2) - 0.5) * 0.2;
        const light = S.clamp(0.2 + 0.66 * glob + 0.3 * (crown - 0.42) + fold, 0, 1);
        let col;
        if (under === 0) {
          col = S.bayer(px, py) < 0.55 ? rimCol : ramp[0];
        } else if (under === 1) {
          col = S.bayer(px, py) < 0.22 ? rimCol : ramp[0];
        } else {
          const v = (1 - light) * n;
          const lo = Math.floor(v);
          const hi = Math.min(n, lo + 1);
          col = S.bayer(px, py) < v - lo ? ramp[hi] : ramp[lo];
        }
        const o = (py * tileW + px) * 4;
        d[o] = col[0];
        d[o + 1] = col[1];
        d[o + 2] = col[2];
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /* ---------- árbol solitario ---------- */
  function drawTree(ctx, baseX, baseY) {
    const dark = '#120f2a';
    // tronco esbelto que se inclina un poco hacia el sol
    for (let y = baseY + 1; y > baseY - 42; y--) {
      const k = S.clamp((baseY - y) / 42, 0, 1);
      let w = 2.4 + (1 - k) * 1.7;
      if (y > baseY - 3) w += (y - (baseY - 3)) * 1.5;
      const lean = Math.round(Math.sin(k * 1.9) * 2.2 + k * 1.2);
      const left = Math.round(baseX - w / 2 + lean);
      const wi = Math.max(2, Math.round(w));
      ctx.fillStyle = dark;
      ctx.fillRect(left, y, wi, 1);
      if (k > 0.12) {
        const ex = left + wi - 1;
        if (S.bayer(ex, y) < 0.4 + k * 0.3) {
          ctx.fillStyle = k > 0.58 ? '#e8917c' : '#7a568f';
          ctx.fillRect(ex, y, 1, 1);
        }
      }
    }
    // ramas que entran a la copa
    const cy = baseY - 40;
    S.line(ctx, baseX + 1, cy + 4, baseX - 14, cy - 3, dark);
    S.line(ctx, baseX + 2, cy + 3, baseX + 16, cy - 4, dark);
    S.line(ctx, baseX + 1, cy, baseX - 3, cy - 12, dark);
    S.line(ctx, baseX + 2, cy - 2, baseX + 9, cy - 13, dark);

    // copa frondosa: unión de racimos con borde irregular
    const blobs = [
      [-6, -55, 12, 9],
      [8, -53, 13, 10],
      [-19, -49, 11, 8],
      [22, -47, 12, 9],
      [0, -45, 14, 10],
      [32, -40, 9, 8],
      [-10, -40, 12, 9],
      [13, -38, 13, 9],
      [-24, -38, 10, 8],
      [-34, -34, 6, 6],
      [3, -33, 12, 8],
      [-15, -32, 9, 7],
      [21, -31, 9, 7],
    ];
    const crownQ = (px, py) => {
      let best = -2;
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        const dx = (px - (baseX + b[0])) / b[2];
        const dy = (py - (baseY + b[1])) / b[3];
        const q = 1 - dx * dx - dy * dy;
        if (q > best) best = q;
      }
      return best;
    };
    const ox = baseX - 44;
    const oy = baseY - 72;
    const cw = 90;
    const ch = 50;
    const filled = new Uint8Array(cw * ch);
    const dens = new Float32Array(cw * ch);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const px = ox + x;
        const py = oy + y;
        const nz = (S.fbm2(px * 0.13 + 2.3, py * 0.13 + 5.1, 3) - 0.5) * 0.55;
        const q = crownQ(px, py) + nz;
        dens[y * cw + x] = q;
        if (q > 0.03) filled[y * cw + x] = 1;
      }
    }
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const idx = y * cw + x;
        if (!filled[idx]) continue;
        const px = ox + x;
        const py = oy + y;
        const q = dens[idx];
        const leaf = S.fbm2(px * 0.32 + 8, py * 0.32 + 3, 2);
        let col = dark;
        if (leaf > 0.58 && q > 0.12 && S.bayer(px, py) < 0.5) col = '#1a1640';
        else if (leaf < 0.4 && q > 0.16 && S.bayer(px + 1, py) < 0.32) col = '#0b0a1f';
        // luz cálida traslúcida cerca del borde derecho/inferior (hacia el sol)
        if (q < 0.34 && px > baseX - 4 && py > baseY - 46) {
          if (S.bayer(px, py) < (0.34 - q) * 1.9) col = py > baseY - 36 ? '#5a3672' : '#3b2a62';
        }
        // borde exterior iluminado por el amanecer (derecha y bajo)
        const ex1 = x + 1 < cw ? filled[idx + 1] : 0;
        const ex2 = x + 2 < cw ? filled[idx + 2] : 0;
        const eu = y + 2 < ch ? filled[idx + cw * 2] : 0;
        const rightEdge = px > baseX - 2 && (!ex1 || !ex2);
        const bottomEdge = px > baseX - 8 && !eu;
        if (rightEdge && q < 0.5 && S.bayer(px, py) < 0.88) {
          col = py < baseY - 52 ? '#c9739f' : py < baseY - 42 ? '#f29586' : '#ffb27e';
        } else if (bottomEdge && q < 0.46 && S.bayer(px, py + 1) < 0.45) {
          col = px > baseX + 8 ? '#e08380' : '#8a5490';
        }
        // borde superior e izquierdo: luz fría tenue
        const lx = x - 2 >= 0 ? filled[idx - 2] : 0;
        const up = y - 1 >= 0 ? filled[idx - cw] : 0;
        if (!lx && S.bayer(px, py) < 0.2) col = '#2b2760';
        if (!up && px < baseX - 2 && S.bayer(px, py) < 0.3) col = '#3a326f';
        ctx.fillStyle = col;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }

  /* ---------- acantilado, mirador y banca ---------- */
  function drawCliff(ctx, ridge) {
    S.fillRidge(ctx, ridge, { ramp: ['#342b60', '#251f49', '#191636', '#111028', '#0b0a1c'], depth: 84, yBottom: H });
    S.rimLight(ctx, ridge, { color: '#f79f7c', side: 'right', density: 0.66, minSlope: 0.08, yMax: H - 2 });
    S.rimLight(ctx, ridge, { color: '#a85c8c', side: 'left', density: 0.2, minSlope: 0.08, yMax: H - 2 });
    // estratos y facetas de roca
    const rnd = S.rng(616);
    for (let i = 0; i < 42; i++) {
      const x = Math.floor(rnd() * 140);
      const top = ridge[x];
      if (top >= H) continue;
      const maxD = Math.min(56, H - top - 4);
      if (maxD < 4) continue;
      const y = top + 3 + Math.floor(rnd() * maxD);
      const len = 2 + Math.floor(rnd() * 8);
      ctx.fillStyle = rnd() > 0.55 ? '#241e48' : '#090817';
      for (let k = 0; k < len; k++) {
        if (S.bayer(x + k, y) < 0.82) ctx.fillRect(x + k, y, 1, 1);
      }
    }
  }

  function drawDeck(ctx, bx, by) {
    const dark = '#100e25';
    const b0 = bx + 2;
    // postes que bajan hacia la roca
    ctx.fillStyle = dark;
    ctx.fillRect(bx + 1, by + 3, 2, 9);
    ctx.fillRect(bx + 21, by + 3, 2, 11);
    ctx.fillStyle = '#8a5a86';
    if (S.bayer(bx + 22, by + 5) < 0.9) ctx.fillRect(bx + 22, by + 4, 1, 5);
    // plataforma: canto iluminado, tablones y sombra inferior
    ctx.fillStyle = dark;
    ctx.fillRect(bx - 4, by + 1, 33, 2);
    ctx.fillStyle = '#2e2756';
    for (let x = bx - 2; x < bx + 28; x += 5) ctx.fillRect(x, by + 1, 1, 1);
    for (let x = bx - 4; x < bx + 29; x++) {
      if (S.bayer(x, by) < 0.9) {
        ctx.fillStyle = '#f2a47f';
        ctx.fillRect(x, by, 1, 1);
      }
    }
    // banca (3/4, mirando hacia el sol): patas
    ctx.fillStyle = dark;
    ctx.fillRect(b0 + 1, by - 5, 2, 5);
    ctx.fillRect(b0 + 15, by - 5, 2, 5);
    // asiento
    ctx.fillStyle = '#3b2f5c';
    ctx.fillRect(b0, by - 7, 19, 2);
    ctx.fillStyle = '#ffc198';
    for (let x = b0 + 1; x <= b0 + 18; x++) {
      if (S.bayer(x, by - 7) < 0.88) ctx.fillRect(x, by - 7, 1, 1);
    }
    // respaldo: postes y travesaños con remate cálido
    ctx.fillStyle = dark;
    ctx.fillRect(b0, by - 17, 2, 15);
    ctx.fillRect(b0 + 12, by - 17, 2, 13);
    ctx.fillRect(b0 + 14, by - 10, 1, 9);
    for (const yy of [by - 17, by - 14, by - 11]) {
      ctx.fillStyle = dark;
      ctx.fillRect(b0 + 1, yy, 13, 1);
      ctx.fillStyle = yy === by - 17 ? '#f0a184' : '#b56f8c';
      for (let x = b0 + 2; x <= b0 + 12; x++) {
        if (S.bayer(x, yy) < 0.72) ctx.fillRect(x, yy, 1, 1);
      }
    }
    // remate iluminado de postes y asiento
    ctx.fillStyle = '#ffd2a6';
    if (S.bayer(b0 + 12, by - 17) < 0.85) ctx.fillRect(b0 + 12, by - 17, 2, 1);
    ctx.fillRect(b0 + 18, by - 7, 1, 1);
  }

  function build() {
    // ---- fondo ----
    const farCanvas = S.canvas(W, H);
    const farCtx = S.ctx2d(farCanvas);
    const starInfo = paintSky(farCanvas);
    paintPeaks(farCtx);

    // neblina entre picos
    for (let x = 0; x < W; x++) {
      for (let y = 100; y < 132; y++) {
        const f = (1 - Math.abs(y - 118) / 16) * 0.3 * (0.4 + 0.6 * S.noise2(x * 0.03, 2.2));
        if (f > 0 && S.bayer(x, y) < f) {
          farCtx.fillStyle = '#c78a9f';
          farCtx.fillRect(x, y, 1, 1);
        }
      }
    }

    // ---- capas de nubes ----
    const tileW = 768;
    const cloudFar = makeCloudLayer(3.4, tileW, 124, {
      base: 30,
      jitter: 5,
      vary: 12,
      lift: 9,
      bankMin: 46,
      bankRange: 44,
      rxMin: 15,
      rxRange: 13,
      txMin: 7,
      txRange: 8,
      depth: 34,
      colors: ['#fff1d6', '#ffd7b4', '#f7b2a4', '#d68f9e', '#a8749a', '#7d5b90', '#59477c'],
      rim: '#fff6e2',
    });
    const cloudNear = makeCloudLayer(9.1, tileW, 80, {
      base: 26,
      jitter: 6,
      vary: 13,
      lift: 11,
      bankMin: 52,
      bankRange: 52,
      rxMin: 19,
      rxRange: 15,
      txMin: 8,
      txRange: 9,
      depth: 25,
      colors: ['#ffe4c4', '#fbbfa8', '#ea979c', '#c47a9a', '#93608f', '#6a4a82', '#483b6a'],
      rim: '#ffe9cb',
    });
    const cloudFg = makeCloudLayer(17.3, tileW, 48, {
      base: 22,
      jitter: 4,
      vary: 9,
      lift: 7,
      bankMin: 58,
      bankRange: 56,
      rxMin: 22,
      rxRange: 16,
      txMin: 9,
      txRange: 8,
      depth: 18,
      colors: ['#ffcfae', '#e9a39f', '#bd7b98', '#8d5e8d', '#644a82', '#463a6c', '#2d2a54'],
      rim: '#ffd6b4',
    });
    const Y_FAR = 104;
    const Y_NEAR = 140;
    const Y_FG = 172;

    // lienzo combinado de nubes (para aplicar la luz del sol solo sobre ellas)
    const clouds = S.canvas(W, H);
    const cloudsCtx = S.ctx2d(clouds);

    // ---- primer plano ----
    const cliffRidge = new Int16Array(W);
    for (let x = 0; x < W; x++) {
      if (x > 138) {
        cliffRidge[x] = H + 4;
        continue;
      }
      const k = x / 138;
      const n = S.fbm2(x * 0.05, 4.7, 3) - 0.5;
      const y = 116 + Math.pow(k, 1.25) * 100 + n * 14 * (0.3 + k);
      cliffRidge[x] = Math.round(y);
    }
    const fg = S.canvas(W, H);
    const fgCtx = S.ctx2d(fg);
    drawCliff(fgCtx, cliffRidge);
    drawTree(fgCtx, 62, cliffRidge[62] + 2);
    drawDeck(fgCtx, 21, cliffRidge[33] + 1);

    // hierba en matas y flores silvestres sobre el borde
    const blades = [];
    const flowers = [];
    const rnd = S.rng(4040);
    for (let x = 2; x < 138; ) {
      const tx = Math.floor(x);
      x += 3 + Math.floor(rnd() * 5);
      if (tx >= 16 && tx <= 54) continue; // bajo el mirador
      const top = cliffRidge[tx];
      if (top >= H) continue;
      const nB = 2 + Math.floor(rnd() * 4);
      for (let j = 0; j < nB; j++) {
        blades.push({
          x: tx + Math.round((rnd() - 0.5) * 3),
          len: 3 + rnd() * 8,
          lean: (rnd() - 0.4) * 6,
          ph: rnd() * S.TAU,
          col: rnd() > 0.35 ? '#0f0e26' : '#221d48',
        });
      }
      if (rnd() < 0.2) {
        flowers.push({
          x: tx + Math.round((rnd() - 0.5) * 2),
          len: 4 + rnd() * 5,
          lean: (rnd() - 0.4) * 3,
          ph: rnd() * S.TAU,
          col: rnd() < 0.5 ? '#fff1dc' : rnd() < 0.8 ? '#ffd0a8' : '#ffa9b4',
        });
      }
    }
    blades.sort((a, b) => a.x - b.x);

    // aves
    const birds = [
      { x: 176, y: 72, ph: 0.2, r: 12, sp: 0.22, s: 1.1 },
      { x: 200, y: 82, ph: 1.4, r: 15, sp: 0.18, s: 0.9 },
      { x: 148, y: 62, ph: 2.6, r: 17, sp: 0.16, s: 0.8 },
      { x: 252, y: 58, ph: 3.4, r: 13, sp: 0.2, s: 0.95 },
      { x: 302, y: 76, ph: 4.6, r: 18, sp: 0.15, s: 0.78 },
    ];

    // motas de luz
    const motes = [];
    for (let i = 0; i < 24; i++) {
      motes.push({
        x: 56 + rnd() * 200,
        y: 76 + rnd() * 76,
        ph: rnd() * S.TAU,
        sp: 0.5 + rnd() * 1.1,
      });
    }

    return {
      render(ctx, t, still) {
        ctx.drawImage(farCanvas, 0, 0);

        // estrellas que se apagan
        for (const st of starInfo.twinkle) {
          const s = Math.sin(t * st.speed + st.phase);
          if (s > 0.7) {
            ctx.fillStyle = st.col;
            ctx.fillRect(st.x, st.y - 1, 1, 1);
            ctx.fillRect(st.x, st.y + 1, 1, 1);
          }
        }

        // nubes combinadas
        cloudsCtx.clearRect(0, 0, W, H);
        cloudsCtx.globalCompositeOperation = 'source-over';
        const offFar = (still ? 0 : t * 2.2) % tileW;
        cloudsCtx.drawImage(cloudFar, -Math.round(offFar), Y_FAR);
        cloudsCtx.drawImage(cloudFar, tileW - Math.round(offFar), Y_FAR);
        const offNear = (still ? 0 : t * 5.2) % tileW;
        cloudsCtx.drawImage(cloudNear, -Math.round(offNear), Y_NEAR);
        cloudsCtx.drawImage(cloudNear, tileW - Math.round(offNear), Y_NEAR);
        const offFg = (still ? 0 : t * 9) % tileW;
        cloudsCtx.drawImage(cloudFg, -Math.round(offFg), Y_FG);
        cloudsCtx.drawImage(cloudFg, tileW - Math.round(offFg), Y_FG);

        // luz del amanecer sobre las nubes
        cloudsCtx.globalCompositeOperation = 'source-atop';
        const pulse = still ? 0.5 : 0.5 + 0.08 * Math.sin(t * 1.1);
        for (let y = 98; y < H; y++) {
          for (let x = 48; x < 282; x++) {
            const dx = (x - SUN.x) / (36 + (y - 100) * 0.5);
            const dy = (y - 104) / 78;
            const f = Math.exp(-(dx * dx)) * Math.exp(-dy * dy) * (0.24 + pulse * 0.14);
            if (S.bayer(x, y) < f) {
              cloudsCtx.fillStyle = y < 132 ? '#fff0d2' : '#ffd1a6';
              cloudsCtx.fillRect(x, y, 1, 1);
            }
          }
        }
        // destellos del sol sobre el manto (cortos y dispersos)
        for (let yr = 0; yr < 30; yr++) {
          const y = 116 + yr * 3;
          if (y > 204) break;
          const tick = Math.floor((still ? 0 : t * 1.5) + yr * 0.7);
          const r = hash(yr * 7 + 1, tick);
          if (r < 0.56) continue;
          const spread = 3 + yr * 1.1;
          const cx = SUN.x + Math.round((hash(yr * 3, tick * 2) - 0.5) * spread);
          const w = 1 + Math.floor(hash(yr * 5, tick + 9) * 3 * (1 - yr / 42));
          cloudsCtx.fillStyle = r > 0.84 ? '#fff5da' : '#ffd8a8';
          cloudsCtx.fillRect(cx - (w >> 1), y, w, 1);
          if (r > 0.9) cloudsCtx.fillRect(cx - ((w - 1) >> 1), y + 1, Math.max(1, w - 1), 1);
        }
        cloudsCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(clouds, 0, 0);

        // aves planeando
        for (const b of birds) {
          const x = b.x + Math.cos((still ? 0 : t * b.sp) + b.ph) * b.r * 1.6;
          const y = b.y + Math.sin((still ? 0 : t * b.sp * 1.3) + b.ph) * b.r * 0.42;
          const flap = Math.floor((still ? 0 : t * 2.4) + b.ph * 3) % 4;
          const lift = flap === 0 ? -2 : flap === 1 ? -1 : flap === 2 ? 0 : 1;
          const w = Math.max(2, Math.round(3 * b.s));
          const xi = Math.round(x);
          const yi = Math.round(y);
          ctx.fillStyle = '#4a2a64';
          ctx.fillRect(xi, yi, 1, 1);
          ctx.fillRect(xi - w, yi + lift, w, 1);
          ctx.fillRect(xi + 1, yi + lift, w, 1);
          ctx.fillRect(xi - w - 1, yi + lift - 1, 1, 1);
          ctx.fillRect(xi + w + 1, yi + lift - 1, 1, 1);
        }

        // primer plano
        ctx.drawImage(fg, 0, 0);

        // hierba que se mece
        for (const b of blades) {
          const top = cliffRidge[b.x];
          if (top >= H) continue;
          const sway = still ? 0 : Math.sin(t * 1.5 + b.ph) * 1.8;
          for (let k = 0; k < b.len; k++) {
            const u = k / b.len;
            const px = Math.round(b.x + (b.lean + sway) * u * u);
            const py = top - k + 1;
            ctx.fillStyle = k > b.len * 0.55 ? '#f0a07c' : b.col;
            if (k > b.len * 0.55 && S.bayer(px, py) > 0.6) continue;
            ctx.fillRect(px, py, 1, 1);
          }
        }
        // flores silvestres
        for (const f of flowers) {
          const top = cliffRidge[f.x];
          if (top >= H) continue;
          const sway = still ? 0 : Math.sin(t * 1.4 + f.ph) * 1.7;
          for (let k = 0; k < f.len; k++) {
            const u = k / f.len;
            const px = Math.round(f.x + (f.lean + sway) * u * u);
            ctx.fillStyle = k > f.len * 0.5 ? '#5f4d8a' : '#191637';
            ctx.fillRect(px, top - k + 1, 1, 1);
          }
          const fx = Math.round(f.x + f.lean + sway);
          const fy = top - f.len;
          ctx.fillStyle = f.col;
          ctx.fillRect(fx - 1, fy, 1, 1);
          ctx.fillRect(fx + 1, fy, 1, 1);
          ctx.fillRect(fx, fy - 1, 1, 1);
          ctx.fillRect(fx, fy + 1, 1, 1);
          ctx.fillStyle = '#ffb07c';
          ctx.fillRect(fx, fy, 1, 1);
        }

        // motas de luz flotando
        for (const m of motes) {
          const g = 0.5 + 0.5 * Math.sin(t * m.sp * 2 + m.ph);
          if (g < 0.6) continue;
          const x = m.x + Math.sin(t * m.sp + m.ph) * 8;
          const y = m.y + Math.cos(t * m.sp * 0.8 + m.ph) * 5;
          ctx.fillStyle = g > 0.85 ? '#fff3cf' : '#ffcf9c';
          ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        }
      },
    };
  }

  S.scenes = S.scenes || [];
  S.scenes.push({
    id: 'nubes',
    title: 'Mar de nubes',
    subtitle: 'Amanecer desde un mirador: picos, un árbol solitario y una banca frente al cielo.',
    ref: 'Inspirado en los cielos pastel de Seerlight y Snatti.',
    build,
  });
})();
