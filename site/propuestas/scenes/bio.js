/* Propuesta 4 · «Costa que brilla» — noche de Vía Láctea y olas bioluminiscentes.
   Inspiración: las noches cian de 1041uuu y los mares nocturnos de Waneella. */
(function () {
  'use strict';
  const S = window.SOLAZ;
  const W = S.W;
  const H = S.H;
  const HORIZON = 110;
  const SKY_RAMP = ['#04071a', '#080e2b', '#0e183e', '#152652', '#1f3a68', '#2a4f7c'];
  const MW_RAMP = ['#1b2452', '#2f3a78', '#4f5599', '#7d78b8', '#b3a3d8', '#e6d5ee'];
  const WATER_RAMP = ['#0a1c3c', '#0b2748', '#0c3354', '#0d4162', '#0e5270'];
  const SAND_RAMP = ['#0a1328', '#081020', '#060c19', '#050912'];
  const CYAN = ['#d9fff7', '#7cf2e2', '#2cc9cf', '#128fa8', '#0b5f80'];

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const shoreY = (x) => 164 + Math.sin(x * 0.022 + 0.8) * 5 + Math.sin(x * 0.06) * 1.6;

  /* ---------- cielo + Vía Láctea ---------- */
  function paintSky(canvas) {
    const ctx = S.ctx2d(canvas);
    const img = ctx.createImageData(W, H);
    S.paintSky(img, {
      W,
      H,
      ramp: SKY_RAMP,
      y0: 0,
      y1: HORIZON + 2,
      curve: 1.1,
      mod(x, y, t) {
        let tt = t;
        tt += Math.exp(-Math.pow((y - HORIZON) / 16, 2)) * 0.1;
        tt += Math.exp(-Math.pow((x - 60) / 150, 2)) * Math.exp(-Math.pow((y - (14 + x * 0.26)) / 34, 2)) * 0.12;
        return tt;
      },
    });
    ctx.putImageData(img, 0, 0);

    // franja de Vía Láctea
    const mw = MW_RAMP.map(S.hex);
    const mn = mw.length - 1;
    for (let y = 0; y < HORIZON; y++) {
      for (let x = 0; x < W; x++) {
        const lineY = 14 + x * 0.265;
        const d = (y - lineY) * 0.96;
        const band = Math.exp(-Math.pow(d / (18 + x * 0.018), 2));
        if (band < 0.05) continue;
        const cloud = S.fbm2(x * 0.045 + 3.1, y * 0.045 + 7.7, 4);
        const fine = S.fbm2(x * 0.14 + 11, y * 0.14 + 2, 3);
        const rift = S.fbm2(x * 0.032 + 9.3, y * 0.032 + 4.2, 3);
        let dens = band * (0.35 + cloud * 0.85) * (0.72 + fine * 0.5);
        dens *= 1 - S.smooth(S.clamp((rift - 0.5) / 0.16, 0, 1)) * 0.72;
        if (S.bayer(x, y) > dens * 1.25) continue;
        let v = S.clamp(dens * 0.78 + (fine - 0.5) * 0.25 + 0.1, 0, 1) * mn;
        v = Math.min(mn, v);
        const lo = Math.floor(v);
        const hi = Math.min(mn, lo + 1);
        const col = S.bayer(x + 2, y + 1) < v - lo ? mw[hi] : mw[lo];
        ctx.fillStyle = S.rgb(col);
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // estrellas del fondo
    const stars = S.makeStars(W, {
      seed: 77,
      count: 210,
      yMax: HORIZON + 2,
      bigRatio: 0.07,
      colors: ['#ffffff', '#dbe6ff', '#bcd0ff', '#fff2d8'],
    });
    ctx.drawImage(stars.canvas, 0, 0);

    // estrellas apiñadas en la Vía Láctea
    const rnd = S.rng(918);
    let placed = 0;
    let guard = 0;
    while (placed < 420 && guard < 4000) {
      guard++;
      const x = Math.floor(rnd() * W);
      const lineY = 14 + x * 0.265;
      const spread = 20 + x * 0.018;
      const y = Math.round(lineY + (rnd() + rnd() + rnd() - 1.5) * spread * 1.15);
      if (y < 1 || y >= HORIZON - 1) continue;
      placed++;
      const r = rnd();
      const bright = r > 0.94;
      ctx.fillStyle = bright ? '#ffffff' : r > 0.7 ? '#cfd6ff' : r > 0.4 ? '#9aa6e0' : '#7a86c4';
      ctx.fillRect(x, y, 1, 1);
      if (bright) {
        ctx.fillStyle = '#aeb9f0';
        ctx.fillRect(x - 1, y, 1, 1);
        ctx.fillRect(x + 1, y, 1, 1);
        ctx.fillRect(x, y - 1, 1, 1);
        ctx.fillRect(x, y + 1, 1, 1);
      }
    }
    return stars;
  }

  /* ---------- mar ---------- */
  function paintWater(ctx) {
    const wr = WATER_RAMP.map(S.hex);
    const wn = wr.length - 1;
    for (let y = HORIZON; y < HORIZON + 64; y++) {
      const t = Math.pow((y - HORIZON) / 62, 1.55);
      for (let x = 0; x < W; x++) {
        // brillo frío del horizonte
        const hz = Math.exp(-Math.pow((y - HORIZON) / 2.2, 2)) * 0.35;
        let v = S.clamp(t - hz * 0.2, 0, 1) * wn;
        const lo = Math.floor(v);
        const hi = Math.min(wn, lo + 1);
        const col = S.bayer(x, y) < v - lo ? wr[hi] : wr[lo];
        ctx.fillStyle = S.rgb(col);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // reflejo tenue de la Vía Láctea / estrellas en el agua
    const rnd = S.rng(51);
    for (let i = 0; i < 120; i++) {
      const x = Math.floor(rnd() * W);
      const y = HORIZON + 1 + Math.floor(Math.pow(rnd(), 1.5) * 34);
      if (rnd() < 0.55) {
        ctx.fillStyle = rnd() > 0.5 ? '#2c4f80' : '#24406e';
        ctx.fillRect(x, y, 1 + Math.floor(rnd() * 2), 1);
      }
    }
  }

  /* ---------- cabo con faro ---------- */
  function paintHeadland(ctx) {
    const ridge = new Int16Array(W);
    for (let x = 0; x < W; x++) {
      if (x > 128) {
        ridge[x] = 300;
        continue;
      }
      const k = x / 128;
      const n = S.fbm2(x * 0.055, 12.3, 3) - 0.5;
      const y = 82 + Math.pow(k, 1.4) * 34 + n * 9 * (0.35 + k) + (x < 12 ? (12 - x) * 1.7 : 0);
      ridge[x] = Math.round(y);
    }
    S.fillRidge(ctx, ridge, {
      ramp: ['#131d3c', '#0c142c', '#080e20', '#060a18', '#040712'],
      depth: 32,
      yBottom: HORIZON + 2,
    });
    S.rimLight(ctx, ridge, { color: '#1f6f86', side: 'right', density: 0.55, minSlope: 0.1, yMax: HORIZON });

    // faro
    const fx = 33;
    const fy = ridge[fx];
    const dark = '#050914';
    ctx.fillStyle = dark;
    for (let i = 0; i < 16; i++) {
      const w = Math.round(4 + i * 0.11);
      ctx.fillRect(fx - (w >> 1), fy - 14 + i, w, 1);
    }
    ctx.fillRect(fx - 3, fy - 17, 7, 3);
    ctx.fillRect(fx - 2, fy - 21, 5, 4);
    ctx.fillRect(fx - 3, fy - 22, 7, 1);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(fx - 1, fy - 20, 3, 2);
    ctx.fillStyle = '#fff4cf';
    ctx.fillRect(fx, fy - 20, 1, 1);
  }

  /* ---------- palmera en silueta ---------- */
  function drawPalm(ctx, baseX, baseY, height, lean, seed) {
    const dark = '#040812';
    const steps = height * 1.6;
    let topX = baseX;
    let topY = baseY;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = baseX - lean * Math.pow(u, 1.55);
      const y = baseY - height * u;
      const w = Math.max(2, Math.round(4.4 * (1 - u * 0.55)));
      ctx.fillStyle = dark;
      ctx.fillRect(Math.round(x) - (w >> 1), Math.round(y), w, 2);
      if (i % 7 === 2) {
        ctx.fillStyle = '#0c1830';
        ctx.fillRect(Math.round(x) - (w >> 1), Math.round(y), 1, 1);
      }
      topX = x;
      topY = y;
    }
    const rnd = S.rng(seed);
    const fronds = [
      { a: -2.85, len: 30, droop: 0.55 },
      { a: -2.45, len: 34, droop: 0.42 },
      { a: -2.05, len: 36, droop: 0.34 },
      { a: -1.6, len: 38, droop: 0.38 },
      { a: -1.15, len: 36, droop: 0.5 },
      { a: -0.7, len: 32, droop: 0.62 },
      { a: -0.3, len: 26, droop: 0.72 },
      { a: -3.25, len: 26, droop: 0.68 },
    ];
    for (let fi = 0; fi < fronds.length; fi++) {
      const f = fronds[fi];
      const len = f.len * (0.86 + rnd() * 0.28);
      let px = topX;
      let py = topY;
      for (let i = 1; i <= len; i++) {
        const u = i / len;
        const ang = f.a + u * f.droop * 1.1;
        px = topX + Math.cos(ang) * i * 1.05;
        py = topY + Math.sin(ang) * i * 0.52 + u * u * len * f.droop;
        ctx.fillStyle = dark;
        ctx.fillRect(Math.round(px), Math.round(py), 2, 1);
        ctx.fillRect(Math.round(px), Math.round(py) - 1, 1, 1);
        if (i > 3 && i % 2 === 0) {
          const leaf = 2 + Math.round(Math.sin(u * Math.PI) * 4);
          const nx = Math.cos(ang + Math.PI / 2);
          const ny = Math.sin(ang + Math.PI / 2);
          for (let k = 1; k <= leaf; k++) {
            const lx = Math.round(px + nx * k * 0.6);
            const ly = Math.round(py + ny * k + k * 0.55);
            ctx.fillRect(lx, ly, 1, 1);
            ctx.fillRect(lx, ly - 1, 1, 1);
          }
        }
      }
    }
    // cocos
    ctx.fillStyle = dark;
    ctx.fillRect(Math.round(topX) - 2, Math.round(topY) + 2, 2, 2);
    ctx.fillRect(Math.round(topX) + 2, Math.round(topY) + 3, 2, 2);
  }

  /* ---------- build ---------- */
  function build() {
    // cielo + Vía Láctea
    const skyCanvas = S.canvas(W, H);
    const skyCtx = S.ctx2d(skyCanvas);
    const starInfo = paintSky(skyCanvas);
    paintWater(skyCtx);
    paintHeadland(skyCtx);

    // ---- olas bioluminiscentes (se dibujan por frame) ----
    // cada ola: línea base, amplitud, fase, fuerza
    const waves = [
      { y: 117, amp: 1.1, k: 0.05, sp: 0.55, ph: 0.2, force: 0.4, speed: 0.4 },
      { y: 124, amp: 1.5, k: 0.046, sp: 0.6, ph: 1.9, force: 0.5, speed: 0.55 },
      { y: 134, amp: 1.9, k: 0.04, sp: 0.65, ph: 3.4, force: 0.65, speed: 0.7 },
      { y: 146, amp: 2.2, k: 0.035, sp: 0.7, ph: 5.0, force: 0.8, speed: 0.85 },
      { y: 157, amp: 2.4, k: 0.03, sp: 0.75, ph: 0.9, force: 0.92, speed: 1.0 },
    ];

    function waveY(wv, x, t, shift) {
      return (
        wv.y +
        shift +
        Math.sin(x * wv.k + t * wv.sp + wv.ph) * wv.amp +
        Math.sin(x * wv.k * 2.4 - t * wv.sp * 0.7 + wv.ph * 1.7) * wv.amp * 0.45
      );
    }

    // arena
    const sandRamp = SAND_RAMP.map(S.hex);
    const sn = sandRamp.length - 1;

    // motas brillantes en la arena
    const sandMotes = [];
    const rndM = S.rng(3301);
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(rndM() * W);
      const band = shoreY(x);
      sandMotes.push({
        x,
        y: Math.round(band + 1 + Math.pow(rndM(), 1.7) * (H - band)),
        ph: rndM() * S.TAU,
        sp: 0.7 + rndM() * 1.8,
        col: rndM() > 0.65 ? '#b9fff4' : rndM() > 0.4 ? '#4fe8dc' : '#1fa9b8',
      });
    }

    // estrellas fugaces
    const meteors = [];
    const rndS = S.rng(808);
    for (let i = 0; i < 3; i++) {
      meteors.push({
        t0: 3 + i * 9 + rndS() * 4,
        x: 40 + rndS() * 200,
        y: 8 + rndS() * 32,
        dx: 34 + rndS() * 22,
        dy: 10 + rndS() * 8,
      });
    }

    const sandCanvas = S.canvas(W, H);
    const sandCtx = S.ctx2d(sandCanvas);
    // pintar arena una sola vez
    for (let x = 0; x < W; x++) {
      const top = Math.round(shoreY(x));
      for (let y = top; y < H; y++) {
        const k = (y - top) / Math.max(1, H - top);
        let v = S.clamp(0.16 + k * 0.84, 0, 1) * sn;
        const lo = Math.floor(v);
        const hi = Math.min(sn, lo + 1);
        const col = S.bayer(x, y) < v - lo ? sandRamp[hi] : sandRamp[lo];
        sandCtx.fillStyle = S.rgb(col);
        sandCtx.fillRect(x, y, 1, 1);
      }
    }

    return {
      render(ctx, t, still) {
        ctx.drawImage(skyCanvas, 0, 0);

        // parpadeo de estrellas grandes
        for (const st of starInfo.twinkle) {
          const s = Math.sin(t * st.speed + st.phase);
          if (s > 0.55) {
            ctx.fillStyle = st.col;
            ctx.fillRect(st.x - 1, st.y, 1, 1);
            ctx.fillRect(st.x + 1, st.y, 1, 1);
            ctx.fillRect(st.x, st.y - 1, 1, 1);
            ctx.fillRect(st.x, st.y + 1, 1, 1);
          }
        }

        // estrellas fugaces
        for (const m of meteors) {
          if (still) continue;
          const cycle = 16;
          const u = (((t - m.t0) % cycle) + cycle) % cycle;
          if (u > 0.85) continue;
          const p = u / 0.85;
          const hx = m.x + m.dx * p;
          const hy = m.y + m.dy * p;
          for (let k = 0; k < 9; k++) {
            const back = k / 9;
            const px = Math.round(hx - m.dx * back * 0.5);
            const py = Math.round(hy - m.dy * back * 0.5);
            const a = 1 - back;
            if (a < 0.25 && S.bayer(px, py) > 0.3) continue;
            ctx.fillStyle = k < 2 ? '#ffffff' : k < 5 ? '#cfd8ff' : '#8f9ce0';
            ctx.fillRect(px, py, 1, 1);
          }
        }

        // faro: destello cálido latiendo
        const pulse = still ? 0.6 : 0.55 + 0.35 * Math.sin(t * 1.3);
        ctx.fillStyle = '#ffe0a0';
        ctx.fillRect(32, 69, 3, 2);
        for (let y = -6; y <= 6; y++) {
          for (let x = -8; x <= 8; x++) {
            const d = Math.hypot(x, y * 1.2);
            if (d < 1 || d > 8) continue;
            const f = (1 - d / 8) * 0.5 * pulse;
            if (S.bayer(32 + x, 69 + y) < f) {
              ctx.fillStyle = d < 3 ? '#ffe7ad' : '#f5b56b';
              ctx.fillRect(32 + x, 69 + y, 1, 1);
            }
          }
        }

        // olas bioluminiscentes
        for (let wi = 0; wi < waves.length; wi++) {
          const wv = waves[wi];
          const roll = still ? 0 : Math.sin(t * wv.speed + wv.ph) * 1.3;
          const glowBoost = still ? 0.85 : 0.8 + 0.2 * Math.sin(t * wv.speed * 1.4 + wv.ph * 2);
          for (let x = 0; x < W; x++) {
            const yc = waveY(wv, x, t, roll);
            const shimmer = 0.62 + 0.38 * Math.sin(x * 0.17 + t * 1.4 + wv.ph * 3);
            const brk = S.noise2(x * 0.052 + (still ? 0 : t * 0.16 * wv.speed) + wi * 7.3, wi * 3.1 + 0.5);
            const gate = Math.pow(S.clamp((brk - 0.24) * 2.7, 0, 1), 0.8);
            const force = wv.force * glowBoost * (0.35 + 0.65 * gate) * (0.55 + 0.45 * shimmer);
            // halo superior e inferior
            for (let dy = -3; dy <= 3; dy++) {
              const y = Math.round(yc) + dy;
              if (y < HORIZON + 1 || y >= shoreY(x) - 1) continue;
              const fall = Math.exp(-(dy * dy) / (dy === 0 ? 0.6 : 2.4));
              const f = fall * force;
              if (S.bayer(x, y + wi * 3) > f * 1.05) continue;
              let col;
              if (dy === 0) col = shimmer > 0.78 ? CYAN[0] : force > 0.62 ? CYAN[1] : CYAN[2];
              else if (Math.abs(dy) === 1) col = force > 0.55 ? CYAN[2] : CYAN[3];
              else col = CYAN[3];
              ctx.fillStyle = col;
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }

        // orilla: espuma que rompe y brilla
        for (let x = 0; x < W; x++) {
          const sy = shoreY(x);
          const breakFlick = still ? 0.5 : 0.5 + 0.5 * Math.sin(x * 0.09 - t * 1.5);
          const edge = 1.6 + breakFlick * 1.2;
          for (let dy = -4; dy <= 3; dy++) {
            const y = Math.round(sy) + dy;
            if (y < 0 || y >= H) continue;
            const f = Math.exp(-Math.pow((dy + 0.5) / edge, 2)) * (0.72 + 0.28 * breakFlick);
            if (S.bayer(x, y) > f) continue;
            let col;
            if (dy === 0 && breakFlick > 0.55) col = CYAN[0];
            else if (dy >= -1 && dy <= 0) col = CYAN[1];
            else if (dy >= -3 && dy <= 1) col = CYAN[2];
            else col = CYAN[3];
            ctx.fillStyle = col;
            ctx.fillRect(x, y, 1, 1);
          }
        }

        // arena
        ctx.drawImage(sandCanvas, 0, 0);

        // reflejo húmedo de la orilla sobre la arena
        for (let x = 0; x < W; x++) {
          const sy = Math.round(shoreY(x));
          for (let dy = 1; dy <= 9; dy++) {
            const f = (1 - dy / 10) * 0.4;
            if (S.bayer(x, sy + dy) > f) continue;
            ctx.fillStyle = dy < 3 ? CYAN[2] : CYAN[3];
            ctx.fillRect(x, sy + dy, 1, 1);
          }
        }

        // motas bioluminiscentes en la arena
        for (const m of sandMotes) {
          const g = 0.5 + 0.5 * Math.sin(t * m.sp + m.ph);
          if (g < 0.55) continue;
          ctx.fillStyle = g > 0.86 ? '#e2fffa' : m.col;
          ctx.fillRect(m.x, m.y, 1, 1);
          if (g > 0.93) {
            ctx.fillStyle = CYAN[3];
            ctx.fillRect(m.x - 1, m.y, 1, 1);
            ctx.fillRect(m.x + 1, m.y, 1, 1);
          }
        }

        // palmera en primer plano derecho
        drawPalm(ctx, 352, 204, 108, 34, 606);

        // hierba y rocas en la esquina inferior derecha
        const rnd = S.rng(707);
        ctx.fillStyle = '#040812';
        for (let i = 0; i < 34; i++) {
          const bx = 306 + Math.floor(rnd() * 78);
          const by = 214;
          const len = 4 + Math.floor(rnd() * 12);
          const bend = (rnd() - 0.5) * 8 - 2;
          for (let k = 0; k < len; k++) {
            const u = k / len;
            const px = Math.round(bx + bend * u * u);
            const py = by - k;
            ctx.fillStyle = k > len - 2 ? '#134a5c' : '#050b16';
            ctx.fillRect(px, py, 1, 1);
          }
        }
      },
    };
  }

  S.scenes = S.scenes || [];
  S.scenes.push({
    id: 'bio',
    title: 'Costa que brilla',
    subtitle: 'Vía Láctea sobre un mar nocturno; las olas rompen en cian bioluminiscente.',
    ref: 'Inspirado en las noches cian de 1041uuu y Waneella.',
    build,
  });
})();
