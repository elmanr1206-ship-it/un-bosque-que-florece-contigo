/* Visor del cielo nocturno y constelaciones en pixel-art (384×216 nítido).
   Mantiene la fotografía local exacta (cielo-apartado.jpg), el halo y el arco
   lunar, y anima encima una capa limpia sin ruido: estrellas bien espaciadas,
   constelaciones interactivas de Géminis y Piscis que se despiertan al pasar
   el cursor, puente estelar «M · A · R» al iluminar ambas, estrellas fugaces
   al hacer clic y lluvia de deseos al dar 3 clics seguidos. Sin audio ni red. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const TAU = Math.PI * 2;
  const LW = 384;
  const LH = 216;
  const LUNA_X = 235;
  const LUNA_Y = 35;
  const LUNA_R = 38;

  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Constelaciones interactivas en el visor (fuera del disco lunar) */
  const GEMINIS_NODOS = [
    [62, 26],  // 0 Cástor
    [76, 30],  // 1 Pólux
    [58, 42],  // 2 τ
    [73, 45],  // 3 υ
    [53, 58],  // 4 Mebsuta
    [69, 60],  // 5 Wasat
    [47, 73],  // 6 Tejat
    [64, 75],  // 7 Mekbuda
    [76, 78],  // 8 Alhena
  ];
  const GEMINIS_ARISTAS = [
    [0, 1], [0, 2], [2, 4], [4, 6],
    [1, 3], [3, 5], [5, 7], [5, 8],
  ];

  const PISCIS_NODOS = [
    [224, 126], // 0 Alrescha (nudo)
    [244, 121], // 1
    [264, 117], // 2
    [286, 114], // 3
    [304, 108], // 4 anillo oeste
    [316, 113], // 5
    [313, 123], // 6
    [299, 121], // 7
    [214, 138], // 8 cinta norte/este
    [204, 150], // 9
    [196, 161], // 10
  ];
  const PISCIS_ARISTAS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 8], [8, 9], [9, 10],
  ];

  /* Matriz 5×7 de estrellas para el destello «M · A · R» */
  const GLIFOS_MAR = {
    M: [
      '#...#',
      '##.##',
      '#.#.#',
      '#...#',
      '#...#',
    ],
    A: [
      '.###.',
      '#...#',
      '#####',
      '#...#',
      '#...#',
    ],
    R: [
      '####.',
      '#...#',
      '####.',
      '#..#.',
      '#...#',
    ],
  };
  const PUNTOS_MAR = [];
  {
    const letras = ['M', 'A', 'R'];
    const ox0 = 132;
    const oy0 = 88;
    for (let li = 0; li < letras.length; li++) {
      const rows = GLIFOS_MAR[letras[li]];
      const bx = ox0 + li * 26;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          if (rows[r].charAt(c) === '#') {
            PUNTOS_MAR.push({ x: bx + c * 3, y: oy0 + r * 3, ph: (li * 1.7 + r * 0.6 + c * 0.9) });
          }
        }
      }
      if (li < 2) {
        PUNTOS_MAR.push({ x: bx + 18, y: oy0 + 6, ph: li * 2.1, dot: true });
      }
    }
  }

  /* Estrellas pixel-art bien espaciadas (nunca encima de la Luna) */
  const ESTRELLAS = [];
  const BRISAS_LUNA = [];
  const LUCES_BAJAS = [];
  {
    const r = rng(0xc1e10);
    const pal = [
      { core: '#ffffff', arm: '#c2dcff' },
      { core: '#fff5d8', arm: '#d8bc84' },
      { core: '#e2f0ff', arm: '#8ab4f0' },
      { core: '#f2e8ff', arm: '#b29ce8' },
    ];
    let guard = 0;
    while (ESTRELLAS.length < 68 && guard < 600) {
      guard++;
      const x = Math.floor(8 + r() * (LW - 16));
      const y = Math.floor(6 + r() * (LH - 28));
      if (Math.hypot(x - LUNA_X, y - LUNA_Y) < LUNA_R) continue;
      let cerca = false;
      for (let j = 0; j < ESTRELLAS.length; j++) {
        if (Math.hypot(x - ESTRELLAS[j].x, y - ESTRELLAS[j].y) < 11) {
          cerca = true;
          break;
        }
      }
      if (cerca) continue;
      const tier = r();
      ESTRELLAS.push({
        x,
        y,
        sp: 0.65 + r() * 1.9,
        ph: r() * TAU,
        tier: tier < 0.16 ? 2 : tier < 0.45 ? 1 : 0,
        col: pal[(r() * pal.length) | 0],
      });
    }

    for (let i = 0; i < 7; i++) {
      BRISAS_LUNA.push({
        ang0: (i / 7) * TAU + r() * 0.35,
        rad: LUNA_R + 4 + r() * 16,
        sp: 0.04 + r() * 0.05,
        tw: 1.1 + r() * 1.4,
        ph: r() * TAU,
      });
    }

    for (let i = 0; i < 16; i++) {
      LUCES_BAJAS.push({
        x: 16 + r() * (LW - 32),
        y: 120 + r() * 94,
        vx: (r() - 0.5) * 1.8,
        vy: -1.2 - r() * 1.8,
        ph: r() * TAU,
        col: i % 3 === 0 ? '#ffe9be' : '#b8d6ff',
      });
    }
  }

  function init(opts) {
    const o = opts || {};
    const root = o.root || (typeof document !== 'undefined' ? document.getElementById('regalo') : null);
    if (!root) return null;
    const doc = root.ownerDocument || document;
    const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    const cielo = doc.getElementById('cielo-apartado');
    const cerrar = cielo ? cielo.querySelector('.cielo-apartado__cerrar') : null;
    const lienzo = cielo && typeof cielo.querySelector === 'function' ? cielo.querySelector('.cielo-apartado__lienzo') : null;
    const ctx = lienzo && typeof lienzo.getContext === 'function' ? lienzo.getContext('2d') : null;
    const reduced = !!o.reduced;

    let cieloTimer = 0;
    let cieloAbierto = false;
    let focoPrevio = null;
    let rafId = 0;
    let animT = 0;
    let lastNow = 0;
    const ptr = { x: -999, y: -999, inside: false };
    const rndWish = rng(0x57a2);

    /* Estado de constelaciones despertadas y lluvia de deseos */
    const gemLit = new Float32Array(GEMINIS_NODOS.length);
    const pisLit = new Float32Array(PISCIS_NODOS.length);
    let puenteMarMostrado = false;
    let puenteMarTimer = 0;
    let puenteMarDisuelto = false;
    const clickTimestamps = [];
    let lluviasDeseos = 0;

    /* Pools fijos en coordenadas lógicas 384×216 */
    const sparks = [];
    for (let i = 0; i < 80; i++) {
      sparks.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, col: '#dcebff' });
    }
    let sparkCursor = 0;
    const wishes = [];
    for (let i = 0; i < 12; i++) {
      wishes.push({ on: false, x0: 0, y0: 0, ang: 0.34, dist: 72, tail: 26, age: 0, delay: 0, dur: 0.9 });
    }
    let wishCursor = 0;

    if (cielo) cielo.hidden = true;

    function toLogical(clientX, clientY) {
      const vw = Math.max(1, (win && win.innerWidth) || LW);
      const vh = Math.max(1, (win && win.innerHeight) || LH);
      return { x: (clientX / vw) * LW, y: (clientY / vh) * LH };
    }

    function spawnSpark(x, y, vx, vy, life, col) {
      const s = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % sparks.length;
      s.on = true;
      s.x = x;
      s.y = y;
      s.vx = vx;
      s.vy = vy;
      s.age = 0;
      s.life = life;
      s.col = col;
    }

    function queueMeteor(x0, y0, delay, grand) {
      const w = wishes[wishCursor];
      wishCursor = (wishCursor + 1) % wishes.length;
      w.on = true;
      w.x0 = x0;
      w.y0 = y0;
      w.ang = 0.22 + rndWish() * 0.34;
      w.dist = (grand ? 76 : 58) + rndWish() * 52;
      w.tail = (grand ? 28 : 22) + rndWish() * 16;
      w.age = 0;
      w.delay = delay || 0;
      w.dur = (grand ? 0.95 : 0.85) + rndWish() * 0.32;
    }

    function spawnWish(clientX, clientY) {
      const p = toLogical(clientX, clientY);
      queueMeteor(p.x, p.y, 0, false);

      const cols = ['#fff6db', '#cfe4ff', '#e4d4ff', '#9ec4ff'];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + rndWish() * 0.35;
        const sp = 7 + rndWish() * 18;
        spawnSpark(
          p.x,
          p.y,
          Math.cos(a) * sp,
          Math.sin(a) * sp - 3,
          0.55 + rndWish() * 0.5,
          cols[i % cols.length],
        );
      }
    }

    function desatarLluviaDeseos() {
      lluviasDeseos++;
      for (let i = 0; i < 6; i++) {
        // Trayectorias escalonadas evitando la cara de la Luna (235, 35)
        let x0 = 18 + ((i * 53 + rndWish() * 28) % 300);
        let y0 = 10 + (i % 3) * 28 + rndWish() * 16;
        if (Math.hypot(x0 - LUNA_X, y0 - LUNA_Y) < LUNA_R + 18) {
          x0 = Math.max(16, LUNA_X - LUNA_R - 36 - rndWish() * 40);
        }
        queueMeteor(x0, y0, i * 0.24, true);
      }
    }

    function despertarNodos(px, py) {
      let gCount = 0;
      for (let i = 0; i < GEMINIS_NODOS.length; i++) {
        const n = GEMINIS_NODOS[i];
        if (Math.hypot(px - n[0], py - n[1]) <= 20) {
          if (gemLit[i] < 0.1) {
            spawnSpark(n[0], n[1], (rndWish() - 0.5) * 8, -4 - rndWish() * 5, 0.6, '#ffe7a8');
            spawnSpark(n[0], n[1], (rndWish() - 0.5) * 8, 2 + rndWish() * 4, 0.55, '#fff6d8');
          }
          gemLit[i] = 1;
        }
        if (gemLit[i] > 0.5) gCount++;
      }
      let pCount = 0;
      for (let i = 0; i < PISCIS_NODOS.length; i++) {
        const n = PISCIS_NODOS[i];
        if (Math.hypot(px - n[0], py - n[1]) <= 20) {
          if (pisLit[i] < 0.1) {
            spawnSpark(n[0], n[1], (rndWish() - 0.5) * 8, -4 - rndWish() * 5, 0.6, '#bfe0ff');
            spawnSpark(n[0], n[1], (rndWish() - 0.5) * 8, 2 + rndWish() * 4, 0.55, '#e6f2ff');
          }
          pisLit[i] = 1;
        }
        if (pisLit[i] > 0.5) pCount++;
      }
      if (!puenteMarMostrado && gCount === GEMINIS_NODOS.length && pCount === PISCIS_NODOS.length) {
        puenteMarMostrado = true;
        puenteMarDisuelto = false;
        puenteMarTimer = 6.2;
      }
    }

    function ajustarLienzo() {
      if (!lienzo) return;
      if (lienzo.width !== LW || lienzo.height !== LH) {
        lienzo.width = LW;
        lienzo.height = LH;
      }
      if (ctx) ctx.imageSmoothingEnabled = false;
    }

    function plotPx(x, y, col, a) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= LW || iy < 0 || iy >= LH || a <= 0.02) return;
      ctx.globalAlpha = a;
      ctx.fillStyle = col;
      ctx.fillRect(ix, iy, 1, 1);
    }

    /* Línea pixel-art Bresenham punteada o continua */
    function linePx(x0, y0, x1, y1, col, a, stepEvery) {
      let ix0 = Math.round(x0);
      let iy0 = Math.round(y0);
      const ix1 = Math.round(x1);
      const iy1 = Math.round(y1);
      const dx = Math.abs(ix1 - ix0);
      const dy = Math.abs(iy1 - iy0);
      const sx = ix0 < ix1 ? 1 : -1;
      const sy = iy0 < iy1 ? 1 : -1;
      let err = dx - dy;
      let n = 0;
      for (let guard = 0; guard < 500; guard++) {
        if (!stepEvery || n % stepEvery === 0) plotPx(ix0, iy0, col, a);
        if (ix0 === ix1 && iy0 === iy1) break;
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          ix0 += sx;
        }
        if (e2 < dx) {
          err += dx;
          iy0 += sy;
        }
        n++;
      }
    }

    function dibujarConstelacionViva(t, nodos, aristas, lit, colCore, colLine) {
      for (let i = 0; i < aristas.length; i++) {
        const ia = aristas[i][0];
        const ib = aristas[i][1];
        const la = lit[ia];
        const lb = lit[ib];
        if (la > 0.2 && lb > 0.2) {
          const a = Math.min(la, lb) * (0.34 + 0.12 * Math.sin(t * 1.8 + i));
          linePx(nodos[ia][0], nodos[ia][1], nodos[ib][0], nodos[ib][1], colLine, a, 2);
        }
      }
      for (let i = 0; i < nodos.length; i++) {
        const x = nodos[i][0];
        const y = nodos[i][1];
        const l = lit[i];
        const tw = 0.55 + 0.45 * Math.sin(t * 2.1 + i * 1.4);
        plotPx(x, y, colCore, (0.3 + 0.65 * l) * tw);
        if (l > 0.4) {
          const armA = l * 0.55 * tw;
          plotPx(x - 1, y, colLine, armA);
          plotPx(x + 1, y, colLine, armA);
          plotPx(x, y - 1, colLine, armA);
          plotPx(x, y + 1, colLine, armA);
        }
      }
    }

    function dibujarPuenteMar(t, dt) {
      if (puenteMarTimer <= 0) return;
      puenteMarTimer = Math.max(0, puenteMarTimer - dt);
      const p = 1 - puenteMarTimer / 6.2;
      const env = Math.min(1, p * 4.5) * Math.min(1, (1 - p) * 3.8);

      // Hilo punteado entre Géminis (Alhena 76,78) y Piscis (Alrescha 224,126)
      linePx(76, 78, 224, 126, '#ffe7a8', env * 0.36, 4);

      for (let i = 0; i < PUNTOS_MAR.length; i++) {
        const pt = PUNTOS_MAR[i];
        const tw = 0.6 + 0.4 * Math.sin(t * 3.2 + pt.ph);
        const col = pt.dot ? '#a8d4ff' : '#fff5d6';
        plotPx(pt.x, pt.y, col, env * tw * 0.92);
        if (!pt.dot && tw > 0.86) {
          plotPx(pt.x, pt.y - 1, '#ffd98a', env * 0.35);
          plotPx(pt.x, pt.y + 1, '#ffd98a', env * 0.35);
        }
      }

      if (puenteMarTimer <= 0.08 && !puenteMarDisuelto) {
        puenteMarDisuelto = true;
        for (let i = 0; i < PUNTOS_MAR.length; i += 2) {
          const pt = PUNTOS_MAR[i];
          spawnSpark(pt.x, pt.y, (rndWish() - 0.5) * 6, -3 - rndWish() * 5, 0.8 + rndWish() * 0.5, '#ffe8b0');
        }
      }
    }

    function dibujarMeteorPx(x0, y0, ang, dist, tail, p, alphaScale, dt) {
      const ease = 1 - (1 - p) * (1 - p);
      const hx = x0 + Math.cos(ang) * dist * ease;
      const hy = y0 + Math.sin(ang) * dist * ease;
      const vis = Math.sin(p * Math.PI) * alphaScale;
      if (vis <= 0.03) return;
      const steps = Math.max(5, Math.round(tail * (0.45 + 0.55 * Math.sin(p * Math.PI))));
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);

      for (let i = steps; i >= 1; i--) {
        const k = 1 - i / steps;
        const px = hx - dx * i;
        const py = hy - dy * i;
        const col = k > 0.72 ? '#f4f9ff' : k > 0.38 ? '#a8ceff' : '#668fd8';
        plotPx(px, py, col, vis * (0.16 + 0.84 * k * k));
      }

      const cx = Math.round(hx);
      const cy = Math.round(hy);
      plotPx(cx, cy, '#ffffff', Math.min(1, vis * 1.1));
      plotPx(cx - 1, cy, '#d6e8ff', vis * 0.65);
      plotPx(cx + 1, cy, '#d6e8ff', vis * 0.65);
      plotPx(cx, cy - 1, '#d6e8ff', vis * 0.65);
      plotPx(cx, cy + 1, '#d6e8ff', vis * 0.65);

      if (dt > 0 && p > 0.15 && p < 0.82 && rndWish() < 0.25) {
        spawnSpark(
          hx - dx * 3,
          hy - dy * 3,
          (rndWish() - 0.5) * 4,
          1 + rndWish() * 3,
          0.35 + rndWish() * 0.3,
          rndWish() < 0.4 ? '#fff4d6' : '#bedaff',
        );
      }
    }

    function dibujarCielo(t, dt) {
      if (!ctx || !lienzo) return;
      ctx.clearRect(0, 0, LW, LH);
      ctx.imageSmoothingEnabled = false;

      // 1. Destellos finos que orbitan despacio por fuera del borde lunar
      for (let i = 0; i < BRISAS_LUNA.length; i++) {
        const b = BRISAS_LUNA[i];
        const ang = b.ang0 + t * b.sp;
        const x = LUNA_X + Math.cos(ang) * b.rad;
        const y = LUNA_Y + Math.sin(ang) * (b.rad * 0.78);
        const tw = 0.5 + 0.5 * Math.sin(t * b.tw + b.ph);
        if (tw < 0.35) continue;
        const a = (tw - 0.35) * 0.85;
        plotPx(x, y, '#eef6ff', a);
        if (tw > 0.82) {
          plotPx(x - 1, y, '#a8ccff', a * 0.45);
          plotPx(x + 1, y, '#a8ccff', a * 0.45);
          plotPx(x, y - 1, '#a8ccff', a * 0.45);
          plotPx(x, y + 1, '#a8ccff', a * 0.45);
        }
      }

      // 2. Motas suaves subiendo despacio desde la franja inferior
      for (let i = 0; i < LUCES_BAJAS.length; i++) {
        const p = LUCES_BAJAS[i];
        const x = ((p.x + t * p.vx) % LW + LW) % LW;
        const yOff = ((p.y + t * p.vy - 116) % 100 + 100) % 100;
        const y = 116 + yOff;
        const fade = Math.sin((yOff / 100) * Math.PI);
        const tw = 0.45 + 0.55 * Math.sin(t * 1.4 + p.ph);
        const a = fade * tw * 0.48;
        if (a < 0.05) continue;
        plotPx(x, y, p.col, a);
      }

      // 3. Estrellas pixel-art limpias lejos de la Luna
      for (let i = 0; i < ESTRELLAS.length; i++) {
        const s = ESTRELLAS[i];
        const wave = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
        if (wave < 0.22) continue;
        const x = s.x;
        const y = s.y;
        const a = 0.28 + 0.72 * wave;

        plotPx(x, y, s.col.core, a);
        if (s.tier >= 1 && wave > 0.52) {
          const armA = (wave - 0.46) * 1.1;
          plotPx(x - 1, y, s.col.arm, armA);
          plotPx(x + 1, y, s.col.arm, armA);
          plotPx(x, y - 1, s.col.arm, armA);
          plotPx(x, y + 1, s.col.arm, armA);
        }
        if (s.tier === 2 && wave > 0.78) {
          const tipA = (wave - 0.74) * 1.7;
          plotPx(x - 2, y, s.col.arm, tipA * 0.65);
          plotPx(x + 2, y, s.col.arm, tipA * 0.65);
          plotPx(x, y - 2, s.col.arm, tipA * 0.65);
          plotPx(x, y + 2, s.col.arm, tipA * 0.65);
        }
      }

      // 4. Constelaciones interactivas de Géminis y Piscis + puente «M · A · R»
      dibujarConstelacionViva(t, GEMINIS_NODOS, GEMINIS_ARISTAS, gemLit, '#fff5d6', '#f2cf88');
      dibujarConstelacionViva(t, PISCIS_NODOS, PISCIS_ARISTAS, pisLit, '#eef7ff', '#9ec8ff');
      dibujarPuenteMar(t, dt);

      // 5. Estrellas fugaces automáticas + lluvia de deseos / clics
      const streams = [
        { period: 3.4, dur: 1.0, seedA: 0x7f4a, seedB: 0x31c9, scale: 0.95 },
        { period: 5.3, dur: 0.92, seedA: 0x9b2d, seedB: 0x44e1, scale: 0.75 },
      ];
      for (let k = 0; k < streams.length; k++) {
        const st = streams[k];
        const ciclo = Math.floor((t + k * 1.7) / st.period);
        const fase = (t + k * 1.7) - ciclo * st.period;
        if (fase < st.dur) {
          const r1 = rng(st.seedA + (ciclo >>> 0))();
          const r2 = rng(st.seedB + (ciclo >>> 0))();
          const x0 = 28 + r1 * 180;
          const y0 = 12 + r2 * 78;
          const ang = 0.22 + r1 * 0.3;
          const dist = 66 + r2 * 56;
          const tail = 24 + r2 * 16;
          dibujarMeteorPx(x0, y0, ang, dist, tail, fase / st.dur, st.scale, dt);
        }
      }
      for (let i = 0; i < wishes.length; i++) {
        const wi = wishes[i];
        if (!wi.on) continue;
        if (wi.delay > 0) {
          wi.delay -= dt;
          continue;
        }
        wi.age += dt;
        if (wi.age >= wi.dur) {
          wi.on = false;
          continue;
        }
        dibujarMeteorPx(wi.x0, wi.y0, wi.ang, wi.dist, wi.tail, wi.age / wi.dur, 1.0, dt);
      }

      // 6. Chispas pixel-art
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        if (!sp.on) continue;
        sp.age += dt;
        if (sp.age >= sp.life) {
          sp.on = false;
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.95;
        sp.vy *= 0.95;
        const k = 1 - sp.age / sp.life;
        plotPx(sp.x, sp.y, sp.col, k * 0.92);
        if (k > 0.68) {
          plotPx(sp.x - 1, sp.y, sp.col, k * 0.32);
          plotPx(sp.x + 1, sp.y, sp.col, k * 0.32);
        }
      }

      ctx.globalAlpha = 1;
    }

    function pasoAnim(now) {
      if (!cieloAbierto) return;
      const dt = lastNow ? Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000)) : 1 / 24;
      if (lastNow && now - lastNow < 38) {
        if (win && typeof win.requestAnimationFrame === 'function') {
          rafId = win.requestAnimationFrame(pasoAnim);
        }
        return;
      }
      lastNow = now;
      animT += dt;
      dibujarCielo(animT, dt);
      if (win && typeof win.requestAnimationFrame === 'function') {
        rafId = win.requestAnimationFrame(pasoAnim);
      }
    }

    function detenerAnim() {
      if (rafId && win && typeof win.cancelAnimationFrame === 'function') {
        win.cancelAnimationFrame(rafId);
      }
      rafId = 0;
      lastNow = 0;
    }

    function iniciarAnim() {
      detenerAnim();
      if (!ctx || !lienzo) return;
      ajustarLienzo();
      if (reduced) {
        dibujarCielo(2.4, 0);
        return;
      }
      if (win && typeof win.requestAnimationFrame === 'function') {
        rafId = win.requestAnimationFrame(pasoAnim);
      }
    }

    function onPointerMove(ev) {
      if (!ev || !cieloAbierto) return;
      const p = toLogical(ev.clientX, ev.clientY);
      const moved = Math.hypot(p.x - ptr.x, p.y - ptr.y);
      ptr.x = p.x;
      ptr.y = p.y;
      ptr.inside = true;
      despertarNodos(p.x, p.y);
      if (!reduced && moved > 2.4) {
        spawnSpark(
          p.x + (rndWish() - 0.5) * 2,
          p.y + (rndWish() - 0.5) * 2,
          (rndWish() - 0.5) * 4.5,
          -2.2 - rndWish() * 4,
          0.45 + rndWish() * 0.4,
          rndWish() < 0.35 ? '#fff2cc' : '#bedbff',
        );
      }
    }

    function onPointerLeave() {
      ptr.inside = false;
    }

    function restaurarFoco() {
      const previo = focoPrevio;
      focoPrevio = null;
      if (previo && typeof previo.focus === 'function') previo.focus();
    }

    function cerrarCielo() {
      if (!cieloAbierto || !cielo) return false;
      cieloAbierto = false;
      detenerAnim();
      ptr.inside = false;
      cielo.classList.remove('cielo-apartado--abierto');
      doc.removeEventListener('keydown', tecla);
      if (cieloTimer) clearTimeout(cieloTimer);
      if (reduced) {
        cielo.hidden = true;
        cieloTimer = 0;
        restaurarFoco();
      } else {
        cieloTimer = setTimeout(function () {
          cielo.hidden = true;
          cieloTimer = 0;
          restaurarFoco();
        }, 740);
      }
      return true;
    }

    function tecla(ev) {
      if (!ev) return;
      if (ev.key === 'Escape') {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        cerrarCielo();
        return;
      }
      if (ev.key === 'Tab' && cieloAbierto && cerrar) {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        cerrar.focus();
      }
    }

    function abrirCielo() {
      if (!cielo || cieloAbierto) return false;
      if (cieloTimer) {
        clearTimeout(cieloTimer);
        cieloTimer = 0;
      }
      focoPrevio = doc.activeElement || null;
      cielo.hidden = false;
      cieloAbierto = true;
      doc.addEventListener('keydown', tecla);
      iniciarAnim();
      const raf = win && win.requestAnimationFrame;
      if (reduced || typeof raf !== 'function') cielo.classList.add('cielo-apartado--abierto');
      else raf.call(win, function () { if (cieloAbierto) cielo.classList.add('cielo-apartado--abierto'); });
      if (cerrar && typeof cerrar.focus === 'function') cerrar.focus();
      return true;
    }

    function clickCielo(ev) {
      if (!ev || !cieloAbierto) return;
      if (ev.target === cerrar) return;
      if (typeof ev.clientX === 'number' && typeof ev.clientY === 'number') {
        const p = toLogical(ev.clientX, ev.clientY);
        despertarNodos(p.x, p.y);
        if (!reduced) {
          const nowMs = typeof ev.timeStamp === 'number' && ev.timeStamp > 0 ? ev.timeStamp : Date.now();
          clickTimestamps.push(nowMs);
          while (clickTimestamps.length > 0 && nowMs - clickTimestamps[0] > 1400) {
            clickTimestamps.shift();
          }
          if (clickTimestamps.length >= 3) {
            clickTimestamps.length = 0;
            desatarLluviaDeseos();
          } else {
            spawnWish(ev.clientX, ev.clientY);
          }
        }
      }
    }

    if (cerrar) cerrar.addEventListener('click', cerrarCielo);
    if (cielo) {
      cielo.addEventListener('click', clickCielo);
      cielo.addEventListener('pointermove', onPointerMove);
      cielo.addEventListener('pointerleave', onPointerLeave);
    }

    function contarDespiertas(arr) {
      let n = 0;
      for (let i = 0; i < arr.length; i++) if (arr[i] > 0.5) n++;
      return n;
    }

    return {
      openCielo: abrirCielo,
      closeCielo: cerrarCielo,
      nodos: { geminis: GEMINIS_NODOS, piscis: PISCIS_NODOS },
      state: function () {
        return {
          cielo: cieloAbierto,
          animado: !reduced && !!ctx,
          geminisDespiertas: contarDespiertas(gemLit),
          piscisDespiertas: contarDespiertas(pisLit),
          puenteMar: puenteMarMostrado,
          lluviasDeseos: lluviasDeseos,
        };
      },
      destroy: function () {
        detenerAnim();
        if (cieloTimer) clearTimeout(cieloTimer);
        if (cerrar) cerrar.removeEventListener('click', cerrarCielo);
        if (cielo) {
          cielo.removeEventListener('click', clickCielo);
          cielo.removeEventListener('pointermove', onPointerMove);
          cielo.removeEventListener('pointerleave', onPointerLeave);
        }
        doc.removeEventListener('keydown', tecla);
        if (cielo) cielo.hidden = true;
        cieloAbierto = false;
      },
    };
  }

  R.portal = { init: init };
})();
