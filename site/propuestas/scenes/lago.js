/* Propuesta 1 · «Lago de noche» — calma nocturna, luna, muelle con farol.
   Inspiración: la quietud lo-fi de 1041uuu y los reflejos de Mark Ferrari. */
(function () {
  'use strict';
  const S = window.SOLAZ;
  const W = S.W;
  const H = S.H;
  const HORIZON = 126;
  const MOON = { x: 112, y: 43, r: 16 };
  const LAMP = { x: 257, y: 151 };

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  const SKY_RAMP = ['#03071a', '#06102a', '#0a1a3c', '#102a55', '#173d70', '#225489', '#34719b'];

  function paintFar(canvas) {
    const ctx = S.ctx2d(canvas);
    const img = ctx.createImageData(W, H);
    // línea de la Vía Láctea (banda diagonal suave)
    const ax = 252;
    const ay = -12;
    const bx = 42;
    const by = 124;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    S.paintSky(img, {
      W,
      H,
      ramp: SKY_RAMP,
      y0: 0,
      y1: HORIZON,
      curve: 1.12,
      mod(x, y, t) {
        let tt = t;
        // halo de la luna
        const d = Math.hypot(x - MOON.x, y - MOON.y);
        const g = Math.exp(-Math.pow(Math.max(0, d - MOON.r) / 46, 2));
        tt += g * 0.34;
        // banda láctea
        const u = ((x - ax) * dx + (y - ay) * dy) / len2;
        if (u > -0.1 && u < 1.15) {
          const px = ax + dx * u;
          const py = ay + dy * u;
          const dist = Math.abs((x - px) * dy - (y - py) * dx) / Math.sqrt(len2);
          const n = 0.45 + 0.55 * S.fbm2(x * 0.035 + 3, y * 0.035 + 7, 3);
          const band = Math.exp(-Math.pow(dist / 17, 2)) * n;
          tt += band * 0.17;
        }
        // leve claridad cerca del horizonte
        tt += Math.pow(t, 3) * 0.04;
        return tt;
      },
    });
    ctx.putImageData(img, 0, 0);

    // estrellas
    const stars = S.makeStars(W, {
      seed: 23,
      count: 230,
      yMax: HORIZON - 6,
      bigRatio: 0.075,
      colors: ['#ffffff', '#dbe8ff', '#a9c4ee', '#ffe9c9'],
      densityFn(x, y) {
        // menos estrellas dentro del halo de la luna
        const d = Math.hypot(x - MOON.x, y - MOON.y);
        return d < 28 ? 0.15 : 1;
      },
    });
    ctx.drawImage(stars.canvas, 0, 0);

    // halo + luna
    S.drawHalo(ctx, MOON.x, MOON.y, 18, 44, '#cfe4ff', 0.32);
    S.drawHalo(ctx, MOON.x, MOON.y, 16, 30, '#f2f7ff', 0.5);
    S.disc(ctx, MOON.x, MOON.y, MOON.r, '#ffedc2');
    S.disc(ctx, MOON.x - 2, MOON.y - 2, MOON.r - 3, '#fff7de');
    // mares lunares
    const maria = [
      [106, 38, 3, 2],
      [116, 46, 2, 2],
      [119, 36, 2, 1],
      [109, 49, 1, 2],
    ];
    for (const [mx, my, rx, ry] of maria) S.ellipse(ctx, mx, my, rx, ry, '#ecd4a0');
    S.ellipse(ctx, 103, 45, 1.4, 1, '#f5e2b6');
    return stars;
  }

  function paintMountains(ctx) {
    // cordillera lejana
    const far = S.ridgeLine(W, 91, {
      baseY: 118,
      amp: 26,
      octaves: 6,
      gain: 0.5,
      shape(u, n) {
        const envelope = 0.55 + 0.45 * Math.sin(u * Math.PI);
        return n * envelope;
      },
    });
    S.fillRidge(ctx, far, {
      ramp: ['#3d6c99', '#2d5886', '#20446f'],
      depth: 34,
      yBottom: HORIZON,
    });
    S.rimLight(ctx, far, { color: '#77a2c9', side: 'left', density: 0.5, minSlope: 0.15 });

    // colina media
    const mid = S.ridgeLine(W, 57, {
      baseY: 124,
      amp: 16,
      octaves: 5,
      gain: 0.5,
      shape(u, n) {
        return n * (0.35 + 0.65 * Math.pow(1 - Math.abs(u - 0.42) * 1.3, 2));
      },
    });
    S.fillRidge(ctx, mid, { ramp: ['#1a3a63', '#112a4c', '#0b1f3b'], depth: 24, yBottom: HORIZON });
    S.rimLight(ctx, mid, { color: '#4d7ba6', side: 'left', density: 0.32, minSlope: 0.12 });
  }

  function drawPine(ctx, x, baseY, h, dark, rim) {
    // tronco
    ctx.fillStyle = dark;
    ctx.fillRect(x, baseY - Math.round(h * 0.2), 1, Math.round(h * 0.2) + 1);
    const tiers = Math.max(3, Math.round(h / 4));
    for (let i = 0; i < tiers; i++) {
      const k = i / (tiers - 1);
      const half = Math.max(1, Math.round(k * h * 0.26 + 0.6));
      const y0 = Math.round(baseY - h + k * h * 0.78);
      const y1 = Math.round(baseY - h + (k + 0.62) * (h * 0.78 / 1) + 3);
      const yEnd = Math.min(baseY, Math.round(y0 + h * 0.22 / (0.8 + k)));
      ctx.fillStyle = dark;
      for (let y = y0; y < yEnd; y++) {
        const w = Math.max(1, Math.round(((y - y0 + 1) / Math.max(1, yEnd - y0)) * half));
        ctx.fillRect(x - w + 1, y, w * 2 - 1, 1);
      }
      if (rim) {
        // borde iluminado hacia la luna (izquierda)
        ctx.fillStyle = rim;
        for (let y = y0; y < Math.min(yEnd, y0 + 4); y++) {
          const w = Math.max(1, Math.round(((y - y0 + 1) / Math.max(1, yEnd - y0)) * half));
          if ((x + y) % 2 === 0) ctx.fillRect(x - w + 1, y, 1, 1);
        }
      }
    }
  }

  function paintShore(ctx) {
    const rnd = S.rng(404);
    // franja de tierra lejana
    for (let x = 0; x < W; x++) {
      const h = 1 + Math.floor(S.fbm2(x * 0.05, 3.2, 2) * 3);
      ctx.fillStyle = '#071326';
      ctx.fillRect(x, HORIZON - h, 1, h);
    }
    // bosque de pinos a la izquierda
    for (let x = 2; x < 98; x += 4 + Math.floor(rnd() * 5)) {
      const h = 13 + Math.round(rnd() * 17 * (1 - Math.abs(x - 42) / 120));
      drawPine(ctx, x, HORIZON - 1, h, '#061021', x < 70 ? '#1a3d63' : null);
    }
    // cabaña con ventana cálida
    S.stamp(
      ctx,
      98,
      116,
      [
        '..rrrr..',
        '.rrrrrr.',
        'wwwwwwww',
        '.w..w..w',
        '.w..o..w',
        '.wwwwwww',
      ],
      { r: '#0e1c33', w: '#1b2538', o: '#ffcf7a' }
    );
    ctx.fillStyle = '#ffd78a';
    ctx.fillRect(104, 116, 2, 2);
    S.drawHalo(ctx, 105, 117, 2, 7, '#ffc46e', 0.35);
    // pinos sueltos a la derecha
    for (const [x, h] of [
      [316, 12],
      [330, 17],
      [347, 14],
      [362, 20],
      [377, 16],
    ]) {
      drawPine(ctx, x, HORIZON - 1, h, '#061021', '#163656');
    }
  }

  function paintDock(ctx) {
    const wood = '#2b1c2e';
    const woodDark = '#140d1c';
    const woodLit = '#6b4046';
    const edge = '#9a623f';
    // pasarela inclinada desde la esquina inferior derecha
    for (let x = 252; x < W; x++) {
      const k = (x - 252) / (W - 252);
      const top = Math.round(166 + k * 22);
      const thick = Math.round(2 + k * 6);
      ctx.fillStyle = wood;
      ctx.fillRect(x, top, 1, thick);
      // borde superior iluminado por el farol / luna
      ctx.fillStyle = x % 7 === 0 ? woodDark : woodLit;
      ctx.fillRect(x, top, 1, 1);
      if (x % 13 === 0) {
        ctx.fillStyle = woodDark;
        ctx.fillRect(x, top, 1, thick);
      }
      // canto inferior oscuro
      ctx.fillStyle = woodDark;
      ctx.fillRect(x, top + thick - 1, 1, 1);
    }
    // postes
    const posts = [
      [260, 168, 187, 2],
      [298, 175, 198, 2],
      [342, 183, 210, 3],
      [381, 188, 216, 3],
    ];
    for (const [px, y0, y1, pw] of posts) {
      ctx.fillStyle = woodDark;
      ctx.fillRect(px, y0, pw, y1 - y0);
      ctx.fillStyle = woodLit;
      ctx.fillRect(px, y0, 1, Math.min(10, y1 - y0));
      ctx.fillStyle = edge;
      if (px === 260) ctx.fillRect(px, y0 + 1, 1, 4);
    }
    // farol: poste al final del muelle
    ctx.fillStyle = woodDark;
    ctx.fillRect(256, 146, 2, 21);
    ctx.fillStyle = woodLit;
    ctx.fillRect(256, 146, 1, 14);
    ctx.fillRect(252, 146, 7, 1);
    // farol colgante
    ctx.fillStyle = '#3a1e1a';
    ctx.fillRect(252, 148, 5, 1);
    ctx.fillRect(251, 149, 1, 5);
    ctx.fillRect(257, 149, 1, 5);
    ctx.fillRect(252, 155, 5, 1);
    // luz
    ctx.fillStyle = '#ffb35c';
    ctx.fillRect(252, 150, 5, 5);
    ctx.fillStyle = '#ffe3a1';
    ctx.fillRect(253, 151, 3, 3);
    ctx.fillStyle = '#fff8e0';
    ctx.fillRect(254, 152, 1, 1);
  }

  const BOAT = [
    '....m..........',
    '...mnm.........',
    '..mnnmm...h....',
    '.mnnnnnmm.hh...',
    'bwwwwwwwwwwww..',
    '.bdddddddddddb.',
    '..bbbbbbbbbbb..',
  ];

  function build() {
    // ---- capa estática: cielo + luna + montañas + orilla ----
    const farCanvas = S.canvas(W, H);
    const farStars = paintFar(farCanvas);
    const farCtx = S.ctx2d(farCanvas);
    // nubes tenues altas
    const mist = S.makeCloud({
      w: 130,
      h: 26,
      blobs: [
        { x: 38, y: 14, rx: 34, ry: 7 },
        { x: 70, y: 11, rx: 40, ry: 8 },
        { x: 100, y: 15, rx: 28, ry: 6 },
      ],
      colors: ['#2c568a', '#35608f', '#4a7aa8', '#7aa6cb'],
      light: [0, 1],
      threshold: 0.3,
      soft: 0.55,
      edgeDither: 0.9,
      shift: 2,
    });
    farCtx.globalAlpha = 0.5;
    farCtx.drawImage(mist, 232, 56);
    farCtx.globalAlpha = 1;
    const mist2 = S.makeCloud({
      w: 110,
      h: 18,
      blobs: [
        { x: 30, y: 10, rx: 28, ry: 5 },
        { x: 62, y: 8, rx: 34, ry: 6 },
        { x: 90, y: 11, rx: 22, ry: 4 },
      ],
      colors: ['#2f5b8c', '#3a6897', '#5283b0', '#82aed1'],
      light: [0, 1],
      threshold: 0.3,
      soft: 0.55,
      edgeDither: 0.9,
      shift: 2,
    });
    farCtx.globalAlpha = 0.42;
    farCtx.drawImage(mist2, 12, 66);
    farCtx.globalAlpha = 1;

    paintMountains(farCtx);
    paintShore(farCtx);

    // ---- reflejo ----
    const reflection = S.reflect(farCanvas, {
      horizon: HORIZON,
      height: H - HORIZON,
      tint: '#061226',
      tintAmt: 0.3,
      compress: 0.94,
      wobble: 1.35,
      band: 5,
    });

    const base = S.canvas(W, H);
    const bctx = S.ctx2d(base);
    bctx.drawImage(farCanvas, 0, 0);
    // agua base: gradiente azul profundo con dithering
    {
      const ramp = ['#22507f', '#1a4270', '#143560', '#0f2b53', '#0b2247', '#081a3a', '#06142f'].map(S.hex);
      const n = ramp.length - 1;
      const wimg = bctx.createImageData(W, H - HORIZON);
      const wd = wimg.data;
      for (let y = HORIZON; y < H; y++) {
        const k = (y - HORIZON) / (H - HORIZON - 1);
        for (let x = 0; x < W; x++) {
          const wave = 0.09 * Math.sin(y * 0.85 + S.noise2(x * 0.025, y * 0.11) * 4) + 0.06 * (S.noise2(x * 0.03 + 5, y * 0.22) - 0.5);
          const v = S.clamp(Math.pow(k, 0.92) + wave, 0, 1) * n;
          const lo = Math.floor(v);
          const hi = Math.min(n, lo + 1);
          const c = S.bayer(x, y) < v - lo ? ramp[hi] : ramp[lo];
          const o = ((y - HORIZON) * W + x) * 4;
          wd[o] = c[0];
          wd[o + 1] = c[1];
          wd[o + 2] = c[2];
          wd[o + 3] = 255;
        }
      }
      bctx.putImageData(wimg, 0, HORIZON);
    }
    bctx.save();
    bctx.globalAlpha = 0.52;
    bctx.drawImage(reflection, 0, HORIZON);
    bctx.restore();
    // línea de luz en el horizonte
    for (let x = 0; x < W; x++) {
      const d = Math.exp(-Math.pow((x - MOON.x) / 70, 2));
      if (S.bayer(x, HORIZON) < 0.35 + d * 0.5) {
        bctx.fillStyle = d > 0.45 ? '#9cc3e6' : '#3f6f9e';
        bctx.fillRect(x, HORIZON, 1, 1);
      }
    }
    // resplandor ancho bajo la luna
    for (let y = HORIZON + 2; y < HORIZON + 52; y++) {
      const dy = y - HORIZON;
      const spread = 7 + dy * 0.55;
      for (let x = MOON.x - spread; x <= MOON.x + spread; x++) {
        const f = (1 - Math.abs(x - MOON.x) / spread) * (1 - dy / 56) * 0.34;
        if (f > 0 && S.bayer(x, y) < f) {
          bctx.fillStyle = dy < 18 ? '#3f6f9e' : '#2c568a';
          bctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // neblina baja sobre el horizonte
    for (let x = 0; x < W; x++) {
      for (let y = HORIZON - 4; y < HORIZON + 2; y++) {
        const f = (1 - Math.abs(y - (HORIZON - 1)) / 4) * 0.32;
        if (f > 0 && S.bayer(x, y) < f * (0.4 + 0.6 * S.noise2(x * 0.04, 1.7))) {
          bctx.fillStyle = '#3d719c';
          bctx.fillRect(x, y, 1, 1);
        }
      }
    }
    paintDock(bctx);
    // sombra del muelle en el agua
    bctx.fillStyle = 'rgba(4,8,20,0.55)';
    for (let x = 256; x < W; x++) {
      const k = (x - 256) / (W - 256);
      const top = Math.round(170 + k * 23);
      const len = Math.round(4 + k * 9);
      for (let y = top; y < Math.min(H, top + len); y++) {
        if (S.bayer(x, y) < 0.75) bctx.fillRect(x, y, 1, 1);
      }
    }
    // fuegos artificiales de luciérnagas (posiciones base)
    const rnd = S.rng(88);
    const flies = [];
    for (let i = 0; i < 16; i++) {
      flies.push({
        x: 14 + rnd() * 250,
        y: 104 + rnd() * 86,
        ax: 5 + rnd() * 12,
        ay: 2 + rnd() * 7,
        sx: 0.2 + rnd() * 0.35,
        sy: 0.3 + rnd() * 0.4,
        ph: rnd() * S.TAU,
        blink: 1.2 + rnd() * 2.2,
      });
    }
    // juncos en primer plano (esquina izquierda)
    const reeds = [];
    for (let i = 0; i < 15; i++) {
      reeds.push({
        x: 2 + i * 3.1 + rnd() * 2,
        h: 26 + rnd() * 42,
        lean: 3 + rnd() * 5,
        ph: rnd() * S.TAU,
        head: i % 4 === 0,
      });
    }
    const boatHash = [];

    return {
      render(ctx, t, still) {
        ctx.drawImage(base, 0, 0);

        // parpadeo de estrellas grandes
        for (const st of farStars.twinkle) {
          const s = Math.sin(t * st.speed + st.phase);
          if (s > 0.62) {
            ctx.fillStyle = st.col;
            ctx.fillRect(st.x, st.y - 1, 1, 3);
            ctx.fillRect(st.x - 1, st.y, 3, 1);
            if (s > 0.9 && !still) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(st.x, st.y, 1, 1);
            }
          }
        }

        // estrella fugaz ocasional
        const cycle = 13;
        const ct = ((t + 4) % cycle) / cycle;
        if (!still && ct < 0.075) {
          const p = ct / 0.075;
          const sx = 286 - p * 62;
          const sy = 14 + p * 26;
          const len = 9;
          for (let i = 0; i < len; i++) {
            const a = 1 - i / len;
            ctx.fillStyle = a > 0.55 ? '#ffffff' : a > 0.25 ? '#bfd8ff' : '#6f93cc';
            ctx.fillRect(Math.round(sx + (i / len) * 10), Math.round(sy - (i / len) * 4), 1, 1);
          }
        }

        // reflejo parpadeante de la luna
        for (let yr = 0; yr < 40; yr++) {
          const y = HORIZON + 1 + yr * 2 + (yr % 3 === 0 ? 1 : 0);
          const spread = 2.5 + yr * 0.8;
          const tick = Math.floor(t * 2.4 + yr * 0.37);
          const count = 2 + Math.min(4, Math.floor(yr / 6));
          for (let j = 0; j < count; j++) {
            const r1 = hash(yr * 7 + j, tick);
            const r2 = hash(yr * 13 + j + 40, tick * 3 + 1);
            if (r1 < 0.14) continue;
            const cx = MOON.x + (r1 - 0.5) * spread * 2;
            const w = 1 + Math.floor(r2 * (2 + yr * 0.11));
            ctx.fillStyle = j === 0 ? '#fff2cf' : r2 > 0.55 ? '#c6dcf5' : '#7fa6cf';
            ctx.fillRect(Math.round(cx - w / 2), y, w, 1);
          }
        }
        // reflejo del farol
        for (let yr = 0; yr < 27; yr++) {
          const y = HORIZON + 28 + yr * 2;
          if (y > H - 2) break;
          const tick = Math.floor(t * 3.1 + yr * 0.41);
          const r1 = hash(yr * 5 + 3, tick);
          const r2 = hash(yr * 11 + 9, tick * 2 + 5);
          if (r1 < 0.3) continue;
          const spread = 1.5 + yr * 0.26;
          const cx = LAMP.x + (r1 - 0.5) * spread * 2;
          const w = 1 + Math.floor(r2 * (2 + yr * 0.06));
          ctx.fillStyle = r2 > 0.62 ? '#ffe0a3' : r2 > 0.3 ? '#ffb45e' : '#b96a3f';
          ctx.fillRect(Math.round(cx - w / 2), y, w, 1);
        }
        // reflejo cálido de la cabaña
        for (let yr = 0; yr < 9; yr++) {
          const y = HORIZON + 2 + yr * 2;
          const tick = Math.floor(t * 1.8 + yr * 0.6);
          if (hash(yr + 90, tick) < 0.35) continue;
          ctx.fillStyle = yr < 3 ? '#ffcf7a' : '#c98547';
          ctx.fillRect(104 + Math.round((hash(yr, tick) - 0.5) * 4), y, 2 + (yr % 2), 1);
        }

        // destellos suaves en el agua
        for (let y = HORIZON + 4; y < H - 2; y += 3) {
          const tick = Math.floor(t * 1.6 + y * 0.21);
          for (let i = 0; i < 4; i++) {
            const rr = hash(y * 17 + i, tick);
            if (rr < 0.52) continue;
            const x = Math.floor(hash(y * 3 + i + 7, tick * 2) * W);
            if (Math.abs(x - MOON.x) < 14 && y < 190) continue;
            ctx.fillStyle = rr > 0.86 ? '#4d7ba8' : '#2b4f7c';
            ctx.fillRect(x, y, 1 + Math.floor(rr * 3), 1);
          }
        }

        // barquito que se mece
        const bob = still ? 0 : Math.round(Math.sin(t * 1.15) * 1.1);
        const bx = 196;
        const by = 180 + bob;
        ctx.fillStyle = 'rgba(3,7,18,0.55)';
        for (let i = 0; i < 24; i++) {
          const yy = 189 + bob + Math.round(Math.sin(i * 0.6 + t) * 0.6);
          if (S.bayer(bx + i, yy) < 0.7) ctx.fillRect(bx + i, yy, 1, 1 + (i % 3 === 0 ? 1 : 0));
        }
        S.stamp(ctx, bx, by, [
          '.....m..........',
          '....mnm.........',
          '...mnnmm....h...',
          '..mnnnnnmm..hj..',
          '.mnnnnnnnmm.hjh.',
          'bwwwwwwwwwwwwww.',
          '.bddddddddddddb.',
          '..bbbbbbbbbbbb..',
        ], { m: '#1b2b4a', n: '#2c466e', w: '#8a6a55', b: '#0c1428', d: '#33263a', h: '#0c1428', j: '#ffb45e' });
        // luz del farolito de proa
        if (!still && Math.sin(t * 5.3) > -0.2) {
          ctx.fillStyle = '#ffd78a';
          ctx.fillRect(bx + 13, by + 3, 1, 1);
        }

        // luciérnagas
        for (const f of flies) {
          const x = f.x + Math.sin(t * f.sx * 2 + f.ph) * f.ax + Math.sin(t * 0.31 + f.ph) * 3;
          const y = f.y + Math.cos(t * f.sy * 2 + f.ph) * f.ay;
          const glow = 0.5 + 0.5 * Math.sin(t * f.blink + f.ph * 2);
          if (glow < 0.28) continue;
          ctx.fillStyle = glow > 0.75 ? '#fff3b0' : '#e8c56a';
          ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
          if (glow > 0.62) {
            ctx.fillStyle = 'rgba(255,214,120,0.55)';
            const xi = Math.round(x);
            const yi = Math.round(y);
            if (S.bayer(xi, yi + 1) < 0.5) ctx.fillRect(xi, yi + 1, 1, 1);
            if (S.bayer(xi + 1, yi) < 0.5) ctx.fillRect(xi - 1, yi, 1, 1);
            if (glow > 0.86 && S.bayer(xi, yi) < 0.7) {
              ctx.fillRect(xi + 1, yi, 1, 1);
              ctx.fillRect(xi, yi - 1, 1, 1);
            }
          }
        }

        // parpadeo del farol
        const flick = still ? 0.55 : 0.5 + 0.08 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 13.1 + 1);
        S.drawHalo(ctx, LAMP.x, LAMP.y, 3, 13, '#ffbd6b', flick * 0.8, 1);
        S.drawHalo(ctx, LAMP.x, LAMP.y, 2, 7, '#ffe9b4', flick, 1);
        ctx.fillStyle = '#fff2c9';
        ctx.fillRect(253, 151, 3, 3);

        // juncos en movimiento
        for (const r of reeds) {
          const sway = still ? 0 : Math.sin(t * 1.25 + r.ph) * r.lean;
          for (let yy = 0; yy < r.h; yy++) {
            const k = yy / r.h;
            const x = Math.round(r.x + sway * k * k);
            const y = H - 1 - yy;
            ctx.fillStyle = yy > r.h * 0.55 ? '#071022' : '#040a17';
            ctx.fillRect(x, y, yy > r.h * 0.5 ? 2 : 1, 1);
          }
          if (r.head) {
            const hx = Math.round(r.x + sway - 1);
            const hy = H - r.h - 5;
            ctx.fillStyle = '#0a1426';
            ctx.fillRect(hx, hy, 3, 6);
            ctx.fillStyle = '#152a44';
            ctx.fillRect(hx, hy, 1, 2);
          }
        }

        // hierba oscura en el borde inferior izquierdo
        ctx.fillStyle = '#030814';
        for (let x = 0; x < 58; x++) {
          const h = Math.round(3 + S.fbm2(x * 0.17, 9.1, 2) * 9 * (1 - x / 70));
          ctx.fillRect(x, H - h, 1, h);
        }
      },
    };
  }

  S.scenes = S.scenes || [];
  S.scenes.push({
    id: 'lago',
    title: 'Lago de noche',
    subtitle: 'Luna, pinos y un muelle con farol sobre el lago quieto.',
    ref: 'Inspirado en la calma nocturna de 1041uuu y los reflejos de Mark Ferrari.',
    build,
  });
})();
