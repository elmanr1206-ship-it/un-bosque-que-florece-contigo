/* Propuesta 2 · «Bahía al atardecer» — sol bajo sobre el mar, cabos, bote y palmeras.
   Inspiración: los atardeceres saturados de Pixel Jeff y la calidez costera de Eastward. */
(function () {
  'use strict';
  const S = window.SOLAZ;
  const W = S.W;
  const H = S.H;
  const HORIZON = 124;
  const SUN = { x: 262, y: 107, r: 13 };
  const SKY_RAMP = ['#1a1140', '#2b1550', '#491c5c', '#702861', '#9d3a61', '#ca575d', '#ea7b55', '#f9a05c', '#ffc978'];

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /* ---------- cielo, sol, nubes ---------- */
  function paintSky(canvas) {
    const ctx = S.ctx2d(canvas);
    const img = ctx.createImageData(W, H);
    S.paintSky(img, {
      W,
      H,
      ramp: SKY_RAMP,
      y0: 0,
      y1: HORIZON + 2,
      curve: 1.02,
      mod(x, y, t) {
        let tt = t;
        const d = Math.hypot(x - SUN.x, (y - SUN.y) * 1.15);
        tt += Math.exp(-Math.pow(Math.max(0, d - SUN.r) / 52, 2)) * 0.36;
        // franja cálida pegada al horizonte
        tt += Math.exp(-Math.pow((y - HORIZON) / 26, 2)) * 0.1 * (0.55 + 0.45 * Math.exp(-Math.pow((x - SUN.x) / 150, 2)));
        return tt;
      },
    });
    ctx.putImageData(img, 0, 0);

    // halo y sol
    S.drawHalo(ctx, SUN.x, SUN.y, 15, 46, '#ffcf8a', 0.3);
    S.drawHalo(ctx, SUN.x, SUN.y, 13, 30, '#ffe2a8', 0.5);
    S.drawHalo(ctx, SUN.x, SUN.y, 12, 22, '#fff3cf', 0.65);
    S.disc(ctx, SUN.x, SUN.y, SUN.r, '#ffdf9a');
    S.disc(ctx, SUN.x, SUN.y, SUN.r - 2, '#ffefc0');
    S.disc(ctx, SUN.x, SUN.y, SUN.r - 6, '#fffbe8');

    // nubes altas y finas
    const streaks = [
      { x: 26, y: 30, w: 124, h: 14, cols: ['#3c1c56', '#622763', '#9c3f6a', '#dd6f63'], a: 1 },
      { x: 226, y: 44, w: 140, h: 15, cols: ['#3c1c56', '#662a64', '#a8466c', '#e77d63'], a: 1 },
      { x: 96, y: 70, w: 108, h: 12, cols: ['#5a2663', '#8a386c', '#c85a66', '#f6905f'], a: 0.85 },
    ];
    for (const s of streaks) {
      const sprite = S.makeCloud({
        w: s.w,
        h: s.h,
        blobs: [
          { x: s.w * 0.22, y: s.h * 0.56, rx: s.w * 0.2, ry: s.h * 0.32 },
          { x: s.w * 0.42, y: s.h * 0.44, rx: s.w * 0.22, ry: s.h * 0.4 },
          { x: s.w * 0.62, y: s.h * 0.52, rx: s.w * 0.24, ry: s.h * 0.36 },
          { x: s.w * 0.82, y: s.h * 0.6, rx: s.w * 0.16, ry: s.h * 0.28 },
        ],
        colors: s.cols,
        light: [0, 1],
        threshold: 0.28,
        soft: 0.62,
        edgeDither: 0.95,
        shift: 2.4,
      });
      ctx.globalAlpha = s.a;
      ctx.drawImage(sprite, s.x, s.y);
      ctx.globalAlpha = 1;
    }
    return ctx;
  }

  /* ---------- cabos y pueblo ---------- */
  function paintHeadlands(ctx) {
    // cabo derecho (detrás)
    const right = S.ridgeLine(W, 311, {
      baseY: HORIZON + 1,
      amp: 44,
      octaves: 5,
      gain: 0.5,
      shape(u, n) {
        if (u < 0.8) return 0;
        const k = (u - 0.8) / 0.2;
        return Math.pow(k, 1.15) * (0.72 + 0.28 * n);
      },
    });
    S.fillRidge(ctx, right, { ramp: ['#472052', '#341641', '#25102f'], depth: 34, yBottom: HORIZON + 1 });
    S.rimLight(ctx, right, { color: '#c95f6a', side: 'left', density: 0.55, minSlope: 0.1, yMax: HORIZON });

    // cabo izquierdo (el grande)
    const left = S.ridgeLine(W, 77, {
      baseY: HORIZON + 1,
      amp: 62,
      octaves: 6,
      gain: 0.52,
      shape(u, n) {
        if (u > 0.47) return 0.015 * n;
        const k = 1 - u / 0.47;
        const bump = Math.sin(u * 26) * 0.045 + Math.sin(u * 61 + 1) * 0.02;
        return Math.pow(k, 1.32) * (0.72 + 0.28 * n) + bump * k * (0.6 + n * 0.6);
      },
    });
    S.fillRidge(ctx, left, { ramp: ['#3d1c48', '#2d143a', '#210e2e', '#180a24'], depth: 48, yBottom: HORIZON + 1 });
    S.rimLight(ctx, left, { color: '#c0576a', side: 'right', density: 0.5, minSlope: 0.1, yMax: HORIZON - 2 });
    // segunda loma delante, más oscura
    const left2 = S.ridgeLine(W, 190, {
      baseY: HORIZON + 1,
      amp: 30,
      octaves: 5,
      gain: 0.5,
      shape(u, n) {
        if (u > 0.3) return 0;
        const k = 1 - u / 0.3;
        return Math.pow(k, 1.25) * (0.7 + 0.3 * n);
      },
    });
    S.fillRidge(ctx, left2, { ramp: ['#2a1238', '#1e0c2b', '#150821'], depth: 26, yBottom: HORIZON + 1 });
    S.rimLight(ctx, left2, { color: '#8a3a5c', side: 'right', density: 0.4, minSlope: 0.1, yMax: HORIZON - 1 });

    // casitas con ventanas encendidas, junto a la orilla del cabo
    const rnd = S.rng(setupSeed());
    const houses = [
      [88, 5, 4],
      [97, 4, 3],
      [105, 6, 4],
      [116, 4, 3],
      [123, 5, 4],
      [131, 3, 3],
    ];
    for (const [hx, hw, hh] of houses) {
      const baseY = left[hx] + 2;
      ctx.fillStyle = '#170a24';
      ctx.fillRect(hx, baseY - hh, hw, hh);
      // tejadillo a dos aguas
      ctx.fillStyle = '#2a1236';
      ctx.fillRect(hx - 1, baseY - hh, hw + 2, 1);
      ctx.fillRect(hx + (hw > 3 ? 1 : 0), baseY - hh - 1, hw - (hw > 3 ? 2 : 1), 1);
      // ventanitas encendidas
      if (rnd() > 0.18) {
        const wx = hx + 1 + Math.floor(rnd() * Math.max(1, hw - 2));
        const wy = baseY - hh + 1;
        ctx.fillStyle = rnd() > 0.4 ? '#ffd486' : '#ffab5e';
        ctx.fillRect(wx, wy, 1, 1);
      }
    }
    // brillo cálido muy tenue sobre el pueblito
    for (const [gx, gy, r] of [
      [101, HORIZON - 8, 8],
      [124, HORIZON - 5, 7],
    ]) {
      S.drawHalo(ctx, gx, gy + 3, 2, r, '#ffbe6a', 0.16);
    }

    // farito sobre una roca en el agua (a la izquierda del sol)
    const lx = 150;
    const ly = HORIZON - 3;
    ctx.fillStyle = '#1d0d2a';
    ctx.fillRect(lx - 3, ly + 2, 9, 2);
    ctx.fillRect(lx - 2, ly - 6, 4, 8);
    ctx.fillRect(lx - 2, ly - 9, 4, 3);
    ctx.fillRect(lx - 1, ly - 11, 2, 2);
    ctx.fillStyle = '#2f163b';
    ctx.fillRect(lx + 2, ly - 6, 1, 8);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(lx, ly - 10, 1, 2);
    S.drawHalo(ctx, lx, ly - 10, 1, 8, '#ffd183', 0.4);
  }

  function setupSeed() {
    return 515;
  }

  /* ---------- mar ---------- */
  function paintSea(base) {
    const ctx = S.ctx2d(base);
    const ramp = ['#ffb973', '#f4935f', '#d76a5f', '#ab465e', '#7a2f5b', '#502354', '#321846', '#201136'].map(S.hex);
    const n = ramp.length - 1;
    const img = ctx.createImageData(W, H - HORIZON - 1);
    const d = img.data;
    for (let y = HORIZON + 1; y < H; y++) {
      const k = (y - HORIZON) / (H - HORIZON - 1);
      for (let x = 0; x < W; x++) {
        const wob = Math.sin(y * 0.72 + S.noise2(x * 0.02 + 3, y * 0.12) * 5.5) * 0.06;
        let tt = Math.pow(k, 0.82) + wob + (S.noise2(x * 0.035 + 11, y * 0.2) - 0.5) * 0.07;
        // camino de sol
        const spread = 5 + k * 46;
        const path = Math.exp(-Math.pow((x - SUN.x) / spread, 2));
        tt -= path * (1 - k * 0.55) * 0.55;
        tt = S.clamp(tt, 0, 1);
        const v = tt * n;
        const lo = Math.floor(v);
        const hi = Math.min(n, lo + 1);
        const c = S.bayer(x, y) < v - lo ? ramp[hi] : ramp[lo];
        const o = ((y - HORIZON - 1) * W + x) * 4;
        d[o] = c[0];
        d[o + 1] = c[1];
        d[o + 2] = c[2];
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, HORIZON + 1);

    // línea de horizonte luminosa
    for (let x = 0; x < W; x++) {
      const p = Math.exp(-Math.pow((x - SUN.x) / 60, 2));
      if (S.bayer(x, HORIZON) < 0.3 + p * 0.6) {
        ctx.fillStyle = p > 0.35 ? '#ffe2a6' : '#e88a63';
        ctx.fillRect(x, HORIZON, 1, 1);
      }
    }
    // destellos quietos de olas
    const rnd = S.rng(909);
    for (let i = 0; i < 150; i++) {
      const y = HORIZON + 2 + Math.floor(rnd() * rnd() * (H - HORIZON - 4));
      const x = Math.floor(rnd() * W);
      const nearSun = Math.exp(-Math.pow((x - SUN.x) / (16 + (y - HORIZON) * 0.9), 2));
      const len = 2 + Math.floor(rnd() * (2 + (y - HORIZON) * 0.05));
      if (nearSun > 0.25 && rnd() < nearSun) {
        ctx.fillStyle = rnd() > 0.5 ? '#ffe4a8' : '#ffc178';
      } else {
        ctx.fillStyle = rnd() > 0.55 ? '#6a2a58' : '#45204f';
      }
      ctx.fillRect(x, y, len, 1);
    }
  }

  /* ---------- palmera ---------- */
  function drawPalm(ctx, baseX, baseY, topX, topY, color, sway, size) {
    const sz = size || 1;
    // tronco: curva cuadrática
    const midX = baseX + (topX - baseX) * 0.22;
    const midY = (baseY + topY) / 2;
    ctx.fillStyle = color;
    for (let i = 0; i <= 90; i++) {
      const s = i / 90;
      const x = (1 - s) * (1 - s) * baseX + 2 * (1 - s) * s * midX + s * s * topX;
      const y = (1 - s) * (1 - s) * baseY + 2 * (1 - s) * s * midY + s * s * topY;
      const w = Math.max(1, Math.round((4.4 - s * 2.6) * sz));
      ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, 2);
    }
    // corona de frondas
    const crownX = topX;
    const crownY = topY;
    const fronds = 9;
    for (let f = 0; f < fronds; f++) {
      const ang = -Math.PI * (0.04 + 0.92 * (f / (fronds - 1)));
      const len = (24 + ((f * 37) % 11) + (f === 3 || f === 4 ? 9 : 0)) * sz;
      const droop = (14 + ((f * 13) % 8)) * sz;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const sw = sway * (0.6 + 0.4 * Math.abs(dy));
      const steps = Math.round(44 * Math.max(0.7, sz));
      for (let s = 1; s <= steps; s++) {
        const u = s / steps;
        const px = crownX + dx * len * u + sw * u * u;
        const py = crownY + dy * len * u * 0.72 + droop * u * u;
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(px), Math.round(py), 2, 1);
        if (s % 2 === 0) {
          const lw = Math.round((0.35 + Math.sin(u * Math.PI) * 0.9) * 4.6 * sz);
          if (lw > 0) {
            for (let k = 1; k <= lw; k++) {
              const ax = px - dy * k * 0.72;
              const ay = py + dx * k * 0.72 + 0.9;
              ctx.fillRect(Math.round(ax), Math.round(ay), 1, 1);
              const bx = px + dy * k * 0.72;
              const by = py - dx * k * 0.72 + 1.4;
              ctx.fillRect(Math.round(bx), Math.round(by), 1, 1);
            }
          }
        }
      }
    }
    // cocos
    ctx.fillRect(Math.round(crownX - 2), Math.round(crownY + 2), 2, 2);
    ctx.fillRect(Math.round(crownX + 1), Math.round(crownY + 3), 2, 2);
    ctx.fillRect(Math.round(crownX - 1), Math.round(crownY + 4), 2, 2);
  }

  function build() {
    const skyLand = S.canvas(W, H);
    const skyCtx = paintSky(skyLand);
    paintHeadlands(skyCtx);

    const base = S.canvas(W, H);
    const bctx = S.ctx2d(base);
    bctx.drawImage(skyLand, 0, 0);

    // reflejo tenue de cielo y cabos sobre el mar
    const reflection = S.reflect(skyLand, {
      horizon: HORIZON,
      height: H - HORIZON,
      tint: '#3b1848',
      tintAmt: 0.38,
      compress: 0.9,
      wobble: 1.7,
    });
    // mar pintado
    paintSea(base);
    bctx.save();
    bctx.globalAlpha = 0.42;
    bctx.drawImage(reflection, 0, HORIZON + 1);
    bctx.restore();

    // nubes que se deslizan (sprites)
    const cloudA = S.makeCloud({
      w: 146,
      h: 38,
      blobs: [
        { x: 32, y: 23, rx: 28, ry: 11 },
        { x: 58, y: 17, rx: 30, ry: 13 },
        { x: 84, y: 21, rx: 32, ry: 12 },
        { x: 112, y: 26, rx: 26, ry: 9 },
        { x: 132, y: 29, rx: 14, ry: 6 },
      ],
      colors: ['#47205a', '#7a2f68', '#bd4c6a', '#f28a62'],
      light: [0.7, 0.7],
      threshold: 0.32,
      soft: 0.55,
      edgeDither: 0.95,
      shift: 2.6,
    });
    const cloudB = S.makeCloud({
      w: 126,
      h: 30,
      blobs: [
        { x: 24, y: 17, rx: 22, ry: 8 },
        { x: 46, y: 13, rx: 24, ry: 10 },
        { x: 72, y: 15, rx: 28, ry: 9 },
        { x: 98, y: 19, rx: 24, ry: 7 },
      ],
      colors: ['#5a2664', '#933b6c', '#d7626a', '#ffae6a'],
      light: [0.7, 0.7],
      threshold: 0.3,
      soft: 0.58,
      edgeDither: 0.95,
      shift: 2.6,
    });

    // botes (silueta)
    const boats = [
      { x: 188, y: 146, s: 1, sp: 0.9, ph: 0.4, lantern: true },
      { x: 98, y: 133, s: 0.62, sp: 0.7, ph: 2.1, lantern: false },
    ];

    // aves
    const birds = [
      { x: 138, y: 46, sp: -6.5, ph: 0.2, s: 1.1 },
      { x: 156, y: 52, sp: -6.5, ph: 1.3, s: 0.9 },
      { x: 122, y: 58, sp: -6.2, ph: 2.4, s: 0.8 },
      { x: 318, y: 66, sp: -7.4, ph: 3.7, s: 0.95 },
    ];

    // motas de luz sobre el agua
    const motes = [];
    const rnd = S.rng(2024);
    for (let i = 0; i < 26; i++) {
      motes.push({
        x: rnd() * W,
        y: HORIZON + 6 + rnd() * 70,
        ph: rnd() * S.TAU,
        sp: 0.8 + rnd() * 1.8,
        w: 1 + Math.floor(rnd() * 3),
      });
    }

    return {
      render(ctx, t, still) {
        ctx.drawImage(base, 0, 0);

        // nubes lentas
        const wrapA = W + cloudA.width + 30;
        const ax = ((24 + (still ? 0 : t * 2.2)) % wrapA) - cloudA.width - 10;
        ctx.globalAlpha = 0.92;
        ctx.drawImage(cloudA, Math.round(ax), 44);
        const wrapB = W + cloudB.width + 40;
        const bx = ((214 + (still ? 0 : t * 1.4)) % wrapB) - cloudB.width - 16;
        ctx.drawImage(cloudB, Math.round(bx), 62);
        ctx.globalAlpha = 1;

        // sol: latido muy leve del halo
        const pulse = still ? 0.5 : 0.5 + 0.06 * Math.sin(t * 1.3);
        S.drawHalo(ctx, SUN.x, SUN.y, SUN.r + 1, 26, '#fff0c0', pulse * 0.5, 1);

        // camino de sol parpadeante
        for (let yr = 0; yr < 44; yr++) {
          const k = yr / 43;
          const y = HORIZON + 2 + yr * 2;
          if (y >= H - 1) break;
          const spread = 4 + k * 44;
          const tick = Math.floor(t * 2.2 + yr * 0.33);
          const count = yr < 6 ? 2 : yr < 20 ? 3 : 4;
          for (let j = 0; j < count; j++) {
            const r1 = hash(yr * 13 + j, tick);
            const r2 = hash(yr * 7 + j + 50, tick * 3 + 1);
            if (r1 < 0.34) continue;
            const cx = SUN.x + (r1 - 0.5) * spread * 2.1;
            const w = 1 + Math.floor(r2 * (1.5 + k * 4.5));
            ctx.fillStyle = j === 0 ? '#fff4cf' : r2 > 0.55 ? '#ffd68c' : '#ff9f5f';
            ctx.fillRect(Math.round(cx - w / 2), y, w, 1);
          }
        }

        // olas: guiones suaves que se mecen
        for (let y = HORIZON + 6; y < H - 2; y += 5) {
          const k = (y - HORIZON) / (H - HORIZON);
          const row = Math.floor(y * 0.7);
          const drift = Math.floor((still ? 0 : t * (2 + k * 6)) + row * 3) % 90;
          for (let i = 0; i < 5; i++) {
            const r = hash(row * 31 + i, Math.floor((still ? 0 : t * 0.8) + i));
            if (r < 0.45) continue;
            const x = ((hash(row * 17 + i, 7) * 130 + i * 44 - drift * (i % 2 ? 1 : -1) + W * 2) % W) | 0;
            const len = 2 + Math.floor(r * (1 + k * 4));
            if (Math.abs(x - SUN.x) < 10 + k * 30) continue;
            ctx.fillStyle = r > 0.74 ? '#7a315e' : '#5a2857';
            ctx.fillRect(x, y, len, 1);
          }
        }

        // botes
        for (const b of boats) {
          const bob = still ? 0 : Math.sin(t * b.sp + b.ph) * 1.2;
          const bx0 = b.x + (still ? 0 : Math.sin(t * 0.12 + b.ph) * 2.5);
          const by = b.y + bob;
          const s = b.s;
          // silueta del casco
          const hullW = Math.round(26 * s);
          const hullH = Math.max(2, Math.round(5 * s));
          ctx.fillStyle = '#1d0e2c';
          for (let r = 0; r < hullH; r++) {
            const shrink = Math.round((r / hullH) * 3.5 * s);
            ctx.fillRect(Math.round(bx0 + shrink), Math.round(by + r), hullW - shrink * 2, 1);
          }
          // proa levantada
          ctx.fillRect(Math.round(bx0 + hullW - 2 * s), Math.round(by - 1), Math.max(2, Math.round(3 * s)), 1);
          ctx.fillRect(Math.round(bx0 - 1), Math.round(by), Math.max(2, Math.round(2 * s)), 1);
          // mástil y farolito
          const mastX = Math.round(bx0 + hullW * 0.42);
          ctx.fillStyle = '#1d0e2c';
          ctx.fillRect(mastX, Math.round(by - 13 * s), 1, Math.max(4, Math.round(13 * s)));
          if (b.lantern) {
            const glow = still ? 0.6 : 0.55 + 0.2 * Math.sin(t * 5.1 + b.ph) + 0.1 * Math.sin(t * 9.7);
            ctx.fillStyle = '#ffd27a';
            ctx.fillRect(mastX, Math.round(by - 14 * s), 2, 2);
            S.drawHalo(ctx, mastX + 1, Math.round(by - 13 * s), 2, 9, '#ffb95e', glow * 0.6, 1);
            // reflejo del farolito
            for (let r = 0; r < 8; r++) {
              if (hash(r + 70, Math.floor(t * 3)) < 0.45) continue;
              ctx.fillStyle = r < 3 ? '#ffcf7c' : '#c9774f';
              ctx.fillRect(mastX + Math.round((hash(r, Math.floor(t * 2)) - 0.5) * 4), Math.round(by + hullH + 1 + r * 2), 1 + (r % 2), 1);
            }
          } else {
            // vela pequeña
            ctx.fillStyle = '#3a1a44';
            ctx.fillRect(mastX - 1, Math.round(by - 12 * s), 1, Math.round(9 * s));
            ctx.fillStyle = '#55215a';
            for (let r = 0; r < Math.round(9 * s); r++) {
              ctx.fillRect(mastX - 2 - Math.round(r * 0.5), Math.round(by - 12 * s + r), 1 + Math.round(r * 0.45), 1);
            }
          }
          // reflejo oscuro del casco
          ctx.fillStyle = 'rgba(26,12,40,0.5)';
          for (let i = 0; i < hullW; i++) {
            if (S.bayer(Math.round(bx0 + i), Math.round(by + hullH + 1)) < 0.7) {
              ctx.fillRect(Math.round(bx0 + i), Math.round(by + hullH + 1), 1, 1 + (i % 3 === 0 ? 1 : 0));
            }
          }
        }

        // aves
        for (const b of birds) {
          const span = W + 80;
          let x = ((b.x + (still ? 0 : t * b.sp)) % span + span) % span - 40;
          const y = b.y + (still ? 0 : Math.sin(t * 0.6 + b.ph) * 4) + Math.sin(x * 0.02) * 3;
          const flap = Math.floor((still ? 0 : t * 2.6) + b.ph) % 3;
          const s = b.s;
          const wing = flap === 0 ? -2 : flap === 1 ? 0 : 1;
          const xi = Math.round(x);
          const yi = Math.round(y);
          ctx.fillStyle = '#38183f';
          ctx.fillRect(xi, yi, 1, 1);
          const w = Math.max(2, Math.round(3 * s));
          ctx.fillRect(xi - w, yi + wing, w, 1);
          ctx.fillRect(xi + 1, yi + wing, w, 1);
          if (w >= 3) {
            ctx.fillRect(xi - w - 1, yi + wing + (wing === -2 ? -1 : 1), 1, 1);
            ctx.fillRect(xi + w + 1, yi + wing + (wing === -2 ? -1 : 1), 1, 1);
          }
        }

        // motas de luz
        for (const m of motes) {
          const blink = 0.5 + 0.5 * Math.sin(t * m.sp * 1.7 + m.ph);
          if (blink < 0.55) continue;
          ctx.fillStyle = blink > 0.82 ? '#fff0c4' : '#ffc47c';
          ctx.fillRect(Math.round(m.x + Math.sin(t * 0.4 + m.ph) * 3), Math.round(m.y), m.w, 1);
        }

        // palmeras en primer plano
        const swayR = still ? 0 : Math.sin(t * 0.85 + 0.5) * 1.6;
        const swayL = still ? 0 : Math.sin(t * 0.9 + 2.2) * 1.2;
        drawPalm(ctx, 366, 222, 330, 104, '#140a21', swayR, 1.05);
        drawPalm(ctx, 6, 222, 34, 142, '#150b23', swayL, 0.8);

        // suelo y follaje en primer plano
        ctx.fillStyle = '#120a1f';
        // colina izquierda
        for (let x = 0; x < 108; x++) {
          const h = Math.round(16 * Math.pow(1 - x / 108, 1.7)) + Math.round(S.fbm2(x * 0.12, 3.3, 2) * 5);
          ctx.fillRect(x, H - h, 1, h);
        }
        // rocas y matorral derecho
        for (let x = 300; x < W; x++) {
          const k = (x - 300) / (W - 300);
          const h = Math.round(10 + Math.pow(k, 1.4) * 24 + S.fbm2(x * 0.1, 8.8, 2) * 6);
          ctx.fillRect(x, H - h, 1, h);
        }
        // briznas
        for (let i = 0; i < 46; i++) {
          const side = i % 2 === 0;
          const x = side ? hash(i, 1) * 104 : W - hash(i, 2) * 80;
          const h0 = side ? Math.round(16 * Math.pow(1 - x / 108, 1.7)) : Math.round(10 + Math.pow((x - 300) / 84, 1.4) * 24);
          const len = 4 + Math.floor(hash(i, 3) * 9);
          const sway = still ? 0 : Math.sin(t * 1.6 + i) * 1.6;
          for (let k = 0; k < len; k++) {
            const u = k / len;
            ctx.fillRect(Math.round(x + sway * u * u), H - h0 - k, 1, 1);
          }
        }
        // un par de hojas grandes a la izquierda
        ctx.fillStyle = '#150c24';
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI * (0.12 + i * 0.1);
          const len = 24 + i * 3;
          for (let s = 1; s <= len; s++) {
            const u = s / len;
            const px = 12 + Math.cos(a) * 58 * u;
            const py = H - 22 + Math.sin(a) * 40 * u + 30 * u * u;
            const w = Math.round(2 + Math.sin(u * Math.PI) * 4);
            ctx.fillRect(Math.round(px), Math.round(py), w, 1);
          }
        }
      },
    };
  }

  S.scenes = S.scenes || [];
  S.scenes.push({
    id: 'bahia',
    title: 'Bahía al atardecer',
    subtitle: 'El sol se hunde en el mar entre dos cabos; un bote mece su farolito.',
    ref: 'Inspirado en los cielos cálidos de Pixel Jeff y la costa de Eastward.',
    build,
  });
})();
