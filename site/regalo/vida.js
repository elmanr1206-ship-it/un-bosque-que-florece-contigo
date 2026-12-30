/* Un bosque que florece contigo · vida, clima e interacciones.
   Capa dibujada encima del fondo graduado: lluvia, niebla, ráfagas, setas,
   helechos, flores que se abren, rana, caracol, colibrí, zorro, luciérnagas
   que danzan y estrella fugaz. Todo es local, determinista y sin allocations
   por frame (pools fijos). */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const W = 384;
  const H = 216;
  const TAU = Math.PI * 2;

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function smooth(t) {
    return t * t * (3 - 2 * t);
  }
  function fract(v) {
    return v - Math.floor(v);
  }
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

  /* PRNG sembrado para toda la vida (determinista con ?still=1) */
  let rnd = rng(0x5eed1a);

  /* Anclas de respaldo (contrato .agents/contracts.md §4) cuando
     vida-anclas.js no está cargado; se prefieren R.anclas / R.bosque. */
  const FALLBACK = {
    rojas: [
      [54, 207, 3, 0],
      [321, 180, 3, 0],
    ],
    riberas: [
      [60, 134, 3, 1],
      [100, 164, 2, 0],
      [236, 146, 2, 1],
      [292, 192, 4, 0],
      [152, 132, 2, 1],
    ],
    especial: { x: 250, y: 178, n: 1, kind: 2 },
    flores: [
      [252, 162, 0],
      [276, 158, 1],
      [294, 150, 0],
      [330, 138, 2],
      [348, 128, 0],
      [246, 186, 2],
      [282, 190, 1],
    ],
    rana: {
      x: 147,
      y: 197,
      salto: [176, 186],
      orilla: { x0: 125, x1: 220, y0: 185, y1: 205 },
    },
    luciernagas: {
      centro: [262, 146],
      radio: 22,
      zona: [235, 122, 300, 172],
      iniciales: [
        [278, 142],
        [246, 142],
      ],
    },
    caracol: [86, 152],
  };

  function pairOf(v, fx, fy) {
    if (Array.isArray(v)) return [v[0], v[1]];
    if (v && typeof v === 'object') return [v.x, v.y];
    return [fx, fy];
  }

  function inlineAnclas(built) {
    const A = R.anclas || null;
    const b = R.bosque || null;
    const sm = A && A.setas ? A.setas : null;
    const mkShroom = (s) =>
      Array.isArray(s)
        ? { x: s[0], y: s[1], n: s[2] == null ? 1 : s[2], kind: s[3] == null ? 0 : s[3] }
        : { x: s.x, y: s.y, n: s.n == null ? 1 : s.n, kind: s.kind == null ? 0 : s.kind };
    const rojas = (sm && sm.rojas ? sm.rojas : FALLBACK.rojas).map(mkShroom);
    const riberas = (sm && sm.riberas ? sm.riberas : FALLBACK.riberas).map(mkShroom);
    const especial = mkShroom((sm && sm.especial) || FALLBACK.especial);
    const pSrc = (A && A.pradera && A.pradera.flores) || FALLBACK.flores;
    const flores = pSrc.map((f) =>
      Array.isArray(f)
        ? { x: f[0], y: f[1], kind: f[2] == null ? 0 : f[2] }
        : { x: f.x, y: f.y, kind: f.kind == null ? 0 : f.kind },
    );
    const rSrc = (A && A.rana) || FALLBACK.rana;
    const rOr = rSrc.orilla || FALLBACK.rana.orilla;
    const orilla = Array.isArray(rOr)
      ? { x0: rOr[0], y0: rOr[1], x1: rOr[2], y1: rOr[3] }
      : rOr;
    const salto = pairOf(rSrc.salto, 176, 186);
    const lSrc = (A && A.luciernagas) || FALLBACK.luciernagas;
    const centro = lSrc.centro ? pairOf(lSrc.centro, 262, 146) : pairOf(lSrc, 262, 146);
    const lz = lSrc.zona || FALLBACK.luciernagas.zona;
    const zona = Array.isArray(lz) ? lz.slice(0, 4) : [lz.x0, lz.y0, lz.x1, lz.y1];
    const iniciales =
      lSrc.iniciales && lSrc.iniciales.length === 2
        ? lSrc.iniciales.map((p) => pairOf(p, centro[0], centro[1]))
        : FALLBACK.luciernagas.iniciales.map((p) => [p[0], p[1]]);
    const caracol = pairOf(A && A.caracol, 86, 152);
    const yFar = 120;
    const aArroyo = (A && A.arroyo) || null;
    const inW =
      (aArroyo && typeof aArroyo.inWater === 'function' && aArroyo.inWater) ||
      (b && typeof b.inWater === 'function' && b.inWater) ||
      (built && typeof built.inWater === 'function' && built.inWater) ||
      function (x, y) {
        if (y < yFar || y >= H) return false;
        const yi = clamp(Math.round(y), 0, H - 1);
        const cx = (built && built.SCX) || (geo && geo.SCX) || null;
        const hw = (built && built.SHW) || (geo && geo.SHW) || null;
        if (!cx || !hw) return false;
        return Math.abs(x - cx[yi]) < hw[yi] - 1;
      };
    return {
      arroyo: { yFar, inWater: inW },
      setas: { rojas, riberas, especial },
      flores,
      rana: { x: rSrc.x, y: rSrc.y, salto, orilla },
      luciernagas: {
        centro,
        radio: lSrc.radio == null ? 22 : lSrc.radio,
        zona,
        iniciales,
      },
      caracol,
    };
  }

  let geo = null;
  let pal = null;
  let anclas = null;
  let halo = null;
  let skymask = null;

  /* ---------- pools ---------- */
  const RAIN_N = 300;
  const rain = [];
  const RINGS_N = 28;
  const rings = [];
  const SPORES_N = 64;
  const spores = [];
  const FALL_N = 32;
  const fallers = [];
  const fish = [];
  const flies = [
    { x: 0, y: 0, ph: 0.4, bl: 1.1 },
    { x: 0, y: 0, ph: 2.1, bl: 0.9 },
    // T-15: más luciérnagas de noche (2 → 6), misma danza y órbita
    { x: 0, y: 0, ph: 3.4, bl: 1.25 },
    { x: 0, y: 0, ph: 4.6, bl: 0.8 },
    { x: 0, y: 0, ph: 5.7, bl: 1.05 },
    { x: 0, y: 0, ph: 0.9, bl: 1.35 },
  ];
  const fox = { active: false, x: 0, dir: 1, t: 0, idle: 0, done: false };
  const frog = { x: 147, y: 197, jumping: false, j: 0, sx: 0, sy: 0, tx: 0, ty: 0, wait: 0 };
  const hum = { active: false, x: 0, y: 0, tx: 0, ty: 0, t: 0, fl: -1, phase: 0, timer: 8 };
  const shoot = { active: false, t0: 0, dur: 0.8, x0: 0, y0: 0, x1: 0, y1: 0, next: 35, cooled: 0 };
  const flyState = {
    turn: 0,
    lastA: 0,
    dance: 0,
    cooldown: 0,
    orb: 0,
    started: false,
    // T-17: curiosidad anclada y suavizada (ox/oy) y envolvente de danza
    ox: 0,
    oy: 0,
    groove: 0,
  };
  const ptr = {
    x: -99,
    y: -99,
    inside: false,
    down: 0,
    px: -99,
    py: -99,
    lastRustle: -9,
    lastRipple: -9,
    moveT: -9,
    stillT: 0,
  };
  let waveTimer = 170;
  let pollenT = 0.25;
  let leafT = 0.9;
  let rippleT = 1.1;
  let react = 0;
  let stillFrame = false;
  let lastNight = 0; // T-15: noche actual para la estrella fugaz a pedido
  let ferns = [];
  let flowers = [];
  let wildflowers = [];
  let shrooms = [];
  /* T-15: flores plantadas con un clic en el prado; persisten entre visitas */
  const PLANT_MAX = 120;
  const PLANT_KEY = 'regalo.flores.v1';
  const planted = [];
  let fogVeil = null;
  let breathLight = null;
  let breathDark = null;
  let wisps = [];
  const toneCache = new Map();
  const snail = { x: 86, y: 152, hide: 0, target: 0, homeX: 86, homeY: 152 };
  const morpho = {
    x: 100,
    y: 120,
    tx: 100,
    ty: 120,
    target: -1,
    plantedIdx: -1,
    onCursor: false,
    mode: 'fly',
    t: 0,
    restDur: 3,
    flee: 0,
    cool: 0,
    vis: 0,
    ph: rnd() * TAU,
  };
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bay(x, y) {
    return (BAY[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
  }

  /* T-15 + jardín evolutivo: persistencia determinista de flores (sin Date.now) */
  function loadPlanted() {
    planted.length = 0;
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(PLANT_KEY);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return;
      for (const it of arr.slice(0, PLANT_MAX)) {
        if (Array.isArray(it) && isFinite(it[0]) && isFinite(it[1])) {
          const prevMat = isFinite(it[3]) ? clamp01(it[3]) : 1;
          // Cada nueva visita hace avanzar un paso la floración guardada
          planted.push({
            x: it[0],
            y: it[1],
            col: (it[2] | 0) % 5,
            ph: (it[0] * 0.7 + it[1] * 1.3) % TAU,
            grow: 1,
            maturity: Math.min(1, prevMat + 0.5),
          });
        }
      }
    } catch (e) {
      /* sin persistencia: seguimos sin flores guardadas */
    }
  }
  function savePlanted() {
    try {
      if (typeof localStorage === 'undefined') return;
      const arr = planted.map((p) => [
        Math.round(p.x),
        Math.round(p.y),
        p.col,
        Math.round(clamp01(p.maturity == null ? 1 : p.maturity) * 100) / 100,
      ]);
      localStorage.setItem(PLANT_KEY, JSON.stringify(arr));
    } catch (e) {
      /* sin persistencia */
    }
  }
  /* ¿se puede plantar aquí? prado despejado, lejos de fauna y flora */
  function canPlant(x, y) {
    if (planted.length >= PLANT_MAX) return false;
    if (x < 8 || x > W - 8 || y < 118 || y > H - 6) return false;
    if (inWater(x, y) || !geo.onLand(x, y, 4)) return false;
    for (const sh of shrooms) if (Math.hypot(x - sh.x, y - (sh.y - 3)) < 13) return false;
    for (const fl of flowers) if (Math.hypot(x - fl.x, y - fl.y) < 10) return false;
    for (const p of planted) if (Math.hypot(p.x - x, p.y - y) < 7) return false;
    if (Math.hypot(x - frog.x, y - frog.y) < 12) return false;
    if (Math.hypot(x - snail.x, y - snail.y) < 10) return false;
    return true;
  }

  function init(built) {
    rnd = rng(0x5eed1a);
    anclas =
      R.vidaAnclas && typeof R.vidaAnclas.resolve === 'function'
        ? R.vidaAnclas.resolve(R, built)
        : inlineAnclas(built);
    frog.x = anclas.rana.x;
    frog.y = anclas.rana.y;
    frog.tx = anclas.rana.salto[0];
    frog.ty = anclas.rana.salto[1];
    frog.jumping = false;
    frog.j = 0;
    frog.wait = 0;
    snail.x = anclas.caracol[0];
    snail.y = anclas.caracol[1];
    snail.homeX = snail.x;
    snail.homeY = snail.y;
    snail.hide = 0;
    snail.target = 0;
    ptr.stillT = 0;
    morpho.onCursor = false;
    morpho.plantedIdx = -1;
    geo = {
      SCX: built.SCX,
      SHW: built.SHW,
      gy: built.gy,
      onLand: built.onLand,
      lightAt: built.lightAt,
    };
    pal = R.paletas;
    skymask = pal.skyMask();

    /* halo cálido de luciérnaga (11×11, tramado a mano): breve y ligero,
       con alfa horneada para no leerse como un disco dorado */
    halo = document.createElement('canvas');
    halo.width = 11;
    halo.height = 11;
    const hc = halo.getContext('2d');
    const hd = hc.createImageData(11, 11);
    for (let y = 0; y < 11; y++) {
      for (let x = 0; x < 11; x++) {
        const dx = x - 5;
        const dy = y - 5;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 4.1) continue;
        const dens = d < 1.5 ? 0.9 : d < 2.6 ? 0.42 : 0.14;
        const b = bay(x, y) + 0.5 / 16;
        if (b > dens) continue;
        const o = (y * 11 + x) * 4;
        hd.data[o] = d < 1.5 ? 238 : d < 2.6 ? 206 : 162;
        hd.data[o + 1] = d < 1.5 ? 224 : d < 2.6 ? 178 : 132;
        hd.data[o + 2] = d < 2.6 ? 116 : 84;
        hd.data[o + 3] = d < 1.5 ? 210 : d < 2.6 ? 140 : 70;
      }
    }
    hc.putImageData(hd, 0, 0);

    const rrRain = rng(0x1f0e57);
    for (let i = 0; i < RAIN_N; i++) {
      rain.push({ x: rrRain() * W, y: rrRain() * H, sp: 150 + rrRain() * 190, len: 1 + Math.floor(rrRain() * 3), ph: rrRain() * TAU });
    }
    for (let i = 0; i < RINGS_N; i++) rings.push({ on: false, x: 0, y: 0, age: 0, life: 1, max: 10, warm: false });
    for (let i = 0; i < SPORES_N; i++) spores.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, ph: 0, kind: 0 });
    for (let i = 0; i < FALL_N; i++) fallers.push({ on: false, x: 0, y: 0, vy: 0, sway: 0, ph: 0, rot: 0, age: 0, kind: 0, big: false });
    for (let i = 0; i < 2; i++) {
      const y = 138 + i * 42;
      const tr = [];
      for (let k = 0; k < 6; k++) tr.push({ x: 0, y: 0, age: 1 });
      fish.push({ x: 0, y, tx: 0, ty: y, sp: 14 + i * 6, spd: 1, dart: 0, ph: i * 2.1, s: i === 0 ? 1 : -1, tr, trT: 0, trI: 0 });
      fish[i].x = geo.SCX[y | 0];
      fish[i].tx = fish[i].x;
    }
    pollenT = 0.25;
    leafT = 0.9;
    rippleT = 1.1;

    /* helechos (ubicaciones fijas sobre las riberas) */
    ferns = [
      [30, 148, 9, 1.0],
      [108, 170, 11, 1.1],
      [252, 180, 11, 1.05],
      [303, 184, 10, 1.0],
      [357, 158, 8, 0.85],
      [68, 200, 12, 1.15],
      [332, 206, 11, 1.0],
    ].map((f, i) => ({
      x: f[0],
      y: Math.max(geo.gy[f[0]] + 8, f[1]),
      len: f[2],
      sc: f[3],
      ph: i * 1.7,
    }));
    for (const f of ferns) {
      while (!geo.onLand(f.x, f.y, 5) && f.y < H - 6) f.y += 3;
    }

    /* flores: anturios, heliconias y orquídeas sobre las anclas de IA1 */
    const fsc = [0.95, 1.0, 0.98, 0.9, 1.0, 0.88, 0.92];
    flowers = anclas.flores.map((fl, i) => ({
      x: fl.x,
      y: fl.y,
      kind: fl.kind,
      sc: fsc[i % fsc.length],
      open: 0,
      target: 0,
      ph: i * 2.3,
      sway: 0,
    }));

    /* T-15: macizo de flores silvestres de la ribera derecha (referencia).
       Pequeñas flores rojas/naranjas/crema en racimo, con vaivén suave. */
    wildflowers = [];
    {
      const wr = rng(0x77f10);
      const wSpots = [
        [240, 159], [245, 163], [250, 158], [255, 162], [260, 157],
        [265, 161], [270, 158], [243, 168], [248, 171], [253, 167],
        [258, 172], [263, 168], [268, 173], [246, 176], [256, 178],
        [266, 177], [251, 174], [261, 175],
      ];
      for (let i = 0; i < wSpots.length; i++) {
        const sp = wSpots[i];
        const kind = wr();
        wildflowers.push({
          x: sp[0] + Math.round((wr() * 2 - 1) * 1.4),
          y: sp[1] + Math.round((wr() * 2 - 1) * 1.1),
          ph: wr() * TAU,
          sc: 0.85 + wr() * 0.4,
          col: kind < 0.46 ? 0 : kind < 0.8 ? 1 : 2,
        });
      }
    }

    /* T-15: flores plantadas por la persona (persisten entre visitas) */
    loadPlanted();

    /* setas: racimos rojos, de ribera y la seta estrella sobre las anclas */
    const sdefs = anclas.setas.rojas.concat(anclas.setas.riberas, [anclas.setas.especial]);
    shrooms = sdefs.map((d, i) => {
      const n = d.n == null ? 1 : d.n;
      const rr = rng(i * 977 + 13);
      const offs = [];
      for (let k = 0; k < n; k++) {
        offs.push(
          k === 0
            ? [0, 0, 1]
            : [Math.round(rr() * 12 - 6), Math.round(rr() * 4 - 2), 0.62 + rr() * 0.3],
        );
      }
      return {
        x: d.x,
        y: d.y,
        n,
        kind: d.kind == null ? 0 : d.kind,
        ph: i * 1.9,
        puff: 0,
        seed: i * 977 + 13,
        offs,
      };
    });

    // posición inicial de las luciérnagas (ancla del claro)
    const lc = anclas.luciernagas;
    for (let i = 0; i < flies.length; i++) {
      const p = lc.iniciales[i % lc.iniciales.length];
      flies[i].x = p[0] + (i >= 2 ? ((i * 5) % 9) - 4 : 0);
      flies[i].y = p[1] + (i >= 2 ? ((i * 3) % 7) - 3 : 0);
    }

    // velos tramados (niebla y respiración) y jirones de niebla.
    // El alfa se atenúa en las zonas en sombra (lightAt bajo) para que la
    // trama no siembre puntos estáticos sobre troncos y masas oscuras.
    function makeVeil(r, g, b, thr, lo, hi, base) {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const cc = c.getContext('2d');
      const im = cc.createImageData(W, H);
      const dd = im.data;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (bay(x, y) >= thr) continue;
          const L = geo.lightAt ? geo.lightAt(x, y) : 0.5;
          const lm = base + (1 - base) * smooth(clamp01((L - lo) / (hi - lo)));
          const o = (y * W + x) * 4;
          dd[o] = r;
          dd[o + 1] = g;
          dd[o + 2] = b;
          dd[o + 3] = Math.round(255 * lm);
        }
      }
      cc.putImageData(im, 0, 0);
      return c;
    }
    fogVeil = makeVeil(208, 224, 218, 0.48, 0.06, 0.38, 0.18);
    breathLight = makeVeil(236, 246, 214, 0.19, 0.1, 0.52, 0.1);
    breathDark = makeVeil(8, 22, 26, 0.19, 0.1, 0.52, 0.12);
    const wr = rng(0xf06);
    wisps = [];
    for (let i = 0; i < 12; i++) {
      wisps.push({
        x: wr() * (W + 80),
        y: 102 + Math.round(wr() * 62),
        len: 18 + Math.round(wr() * 46),
        sp: 0.4 + wr() * 1.3,
        ph: wr() * TAU,
      });
    }
  }

  /* ---------- tono de acentos según luz/clima ---------- */
  function tone(hex, s, snap) {
    const hit = toneCache.get(hex);
    if (hit) return hit;
    // el acento se gradúa con la misma luz que la pintura base (hora/época)
    let c = s && s.map ? s.map(hex) : hex;
    if (snap.night > 0.01) c = pal.mixHex(c, '#345e55', 0.34 * snap.night);
    if (snap.rain > 0.05) c = pal.mixHex(c, '#425c43', 0.16 * Math.min(1, snap.rain));
    if (snap.fog > 0.05) c = pal.mixHex(c, '#c8dcd6', 0.26 * Math.min(1, snap.fog));
    // serenidad: todo acento de vida se aquieta hacia un verde salvia
    c = pal.mixHex(c, '#6e7f74', 0.14);
    toneCache.set(hex, c);
    return c;
  }

  function inWater(x, y) {
    if (anclas && anclas.arroyo && typeof anclas.arroyo.inWater === 'function') {
      return !!anclas.arroyo.inWater(x, y);
    }
    if (y < 120 || y >= H) return false;
    const yi = clamp(Math.round(y), 0, H - 1);
    return Math.abs(x - geo.SCX[yi]) < geo.SHW[yi] - 1;
  }
  function waterX(y, u) {
    const yi = clamp(y | 0, 0, H - 1);
    return geo.SCX[yi] + u * Math.max(0, geo.SHW[yi] - 3);
  }

  function ring(x, y, max, life, warm) {
    for (const r of rings) {
      if (r.on) continue;
      r.on = true;
      r.x = x;
      r.y = y;
      r.age = 0;
      r.life = life || 1.1;
      r.max = max || 8;
      r.warm = !!warm;
      return;
    }
  }
  function spore(x, y, vx, vy, life, kind) {
    for (const p of spores) {
      if (p.on) continue;
      p.on = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.age = 0;
      p.life = life || 1.4;
      p.ph = rnd() * TAU;
      p.kind = kind || 0;
      return;
    }
  }
  function fall(x, y, kind, big) {
    for (const f of fallers) {
      if (f.on) continue;
      f.on = true;
      f.x = x;
      f.y = y;
      f.vy = 10 + rnd() * 8;
      f.sway = 0.8 + rnd() * 1.1;
      f.ph = rnd() * TAU;
      f.rot = rnd() * 3;
      f.age = 0;
      f.kind = kind;
      f.big = !!big;
      return;
    }
  }

  /* ---------- puntero ---------- */
  function pointerMove(x, y) {
    if (Math.hypot(x - ptr.x, y - ptr.y) > 0.4) {
      ptr.stillT = 0;
    }
    ptr.px = ptr.x;
    ptr.py = ptr.y;
    ptr.x = x;
    ptr.y = y;
    ptr.inside = true;
    ptr.moveT = ptr.t;
  }
  function pointerLeave() {
    ptr.inside = false;
    ptr.stillT = 0;
    ptr.x = -99;
    ptr.y = -99;
  }
  function pointerDown(x, y) {
    ptr.x = x;
    ptr.y = y;
    ptr.inside = true;
    ptr.down = 0.08;
    ptr.t = ptr.t || 0;

    // T-15: estrella fugaz a pedido (clic en el cielo nocturno)
    if (
      !shoot.active &&
      lastNight > 0.4 &&
      skymask &&
      x >= 0 && x < W && y >= 0 && y < 110 &&
      skymask[(y | 0) * W + (x | 0)]
    ) {
      shoot.active = true;
      shoot.t0 = ptr.t;
      shoot.dur = 0.75;
      shoot.x0 = clamp(x - 12, 8, W - 70);
      shoot.y0 = clamp(y - 6, 4, 46);
      shoot.x1 = shoot.x0 + 30 + rnd() * 25;
      shoot.y1 = shoot.y0 + 16 + rnd() * 14;
      for (let i = 0; i < 3; i++) spore(x + (rnd() * 6 - 3), y + (rnd() * 6 - 3), 0, -2, 1.2, 2);
      return;
    }

    // estrella fugaz
    if (shoot.active) {
      const u = clamp01((ptr.t - shoot.t0) / shoot.dur);
      const hx = lerp(shoot.x0, shoot.x1, u);
      const hy = lerp(shoot.y0, shoot.y1, u);
      if (Math.hypot(x - hx, y - hy) < 14) {
        shoot.active = false;
        const ea = anclas.setas.especial;
        const wx = ea.x;
        const wy = ea.y;
        ring(wx, wy, 12, 1.4, true);
        for (let i = 0; i < 9; i++) {
          spore(wx + (rnd() * 16 - 8), wy - 2 - rnd() * 6, (rnd() - 0.5) * 10, -8 - rnd() * 10, 1.6, 2);
        }
        return;
      }
    }
    // setas → esporas (la seta estrella, kind 2, libera esporas doradas)
    for (const sh of shrooms) {
      if (Math.hypot(x - sh.x, y - (sh.y - 3)) < 12) {
        sh.puff = 1;
        const star = sh.kind === 2;
        for (let i = 0; i < (star ? 9 : 6); i++) {
          spore(sh.x + (rnd() * 8 - 4), sh.y - 4 - rnd() * 3, (rnd() - 0.5) * 8, -6 - rnd() * 8, 1.5, star ? 2 : 0);
        }
        if (star) ring(sh.x, sh.y, 12, 1.4, true);
        break;
      }
    }
    // rana → salto hacia el ancla de salto
    if (snapWeights.lluvia > 0.3 && !frog.jumping && frog.wait <= 0) {
      if (Math.hypot(x - frog.x, y - (frog.y - 2)) < 12) {
        frog.jumping = true;
        frog.j = 0;
        frog.sx = frog.x;
        frog.sy = frog.y;
        frog.tx = anclas.rana.salto[0];
        frog.ty = anclas.rana.salto[1];
      }
    }
    // agua → onda + pez que huye
    if (inWater(x, y)) {
      ring(x, y, 7 + rnd() * 4, 1.0, false);
      for (const f of fish) {
        if (Math.hypot(x - f.x, y - f.y) < 26) {
          f.dart = 1.2;
          const ty = clamp(f.y + (f.y < y ? -34 : 34), 126, 206);
          f.ty = ty;
          f.tx = waterX(ty, (f.x < geo.SCX[f.y | 0] ? -1 : 1) * 0.55);
          f.spd = 62;
        }
      }
    }
    // luciérnagas: un toque las dispersa en espiral
    if (flyState.dance <= 0) {
      const mx = (flies[0].x + flies[1].x) / 2;
      const my = (flies[0].y + flies[1].y) / 2;
      if (Math.hypot(x - mx, y - my) < 22) {
        flyState.dance = 1;
        flyState.cooldown = Math.max(flyState.cooldown, 10);
      }
    }
    // T-15 + jardín evolutivo: plantar una flor (brote → capullo → flor plena)
    if (canPlant(x, y)) {
      planted.push({
        x,
        y,
        col: (rnd() * 5) | 0,
        ph: rnd() * TAU,
        grow: 0,
        maturity: 0,
      });
      ring(x, y, 7, 1.0, true);
      for (let i = 0; i < 4; i++) {
        spore(x + (rnd() * 8 - 4), y - 2 - rnd() * 3, (rnd() - 0.5) * 6, -4 - rnd() * 6, 1.4, 2);
      }
      savePlanted();
    }
  }

  const snapWeights = { seca: 0, brisa: 0, lluvia: 0, remanso: 0 };

  function pickMorpho(fleeing) {
    let best = -1;
    let bestScore = -1e9;
    for (let i = 0; i < flowers.length; i++) {
      const fl = flowers[i];
      const fx = fl.x;
      const fy = fl.y - 8 * fl.sc - 3;
      if (fleeing) {
        const dPtr = ptr.inside ? Math.hypot(ptr.x - fx, ptr.y - fy) : 999;
        const dFly = Math.hypot(morpho.x - fx, morpho.y - fy);
        if (dPtr < 28 || dFly < 22) continue;
      }
      const score = fl.open * 1.5 + rnd() * 0.8 - Math.hypot(fl.x - morpho.x, fl.y - morpho.y) / 300;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    if (best < 0 && fleeing) {
      /* ninguna flor lejos del cursor y del punto actual: la más alejada */
      let bestD = -1;
      for (let i = 0; i < flowers.length; i++) {
        const fl = flowers[i];
        const fx = fl.x;
        const fy = fl.y - 8 * fl.sc - 3;
        const dPtr = ptr.inside ? Math.hypot(ptr.x - fx, ptr.y - fy) : 999;
        const dFly = Math.hypot(morpho.x - fx, morpho.y - fy);
        const d = Math.min(dPtr, dFly) + 0.35 * (dPtr + dFly);
        if (d > bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    morpho.plantedIdx = -1;
    morpho.onCursor = false;
    // Si hay flores plantadas ya maduras y no está huyendo, puede visitar una
    if (!fleeing && planted.length > 0) {
      let bestP = -1;
      for (let i = 0; i < planted.length; i++) {
        const pf = planted[i];
        if (pf.grow >= 0.9 && (pf.maturity == null || pf.maturity >= 0.75)) {
          if (Math.hypot(pf.x - morpho.x, pf.y - morpho.y) > 16) {
            bestP = i;
            break;
          }
        }
      }
      if (bestP >= 0 && rnd() < 0.35) {
        const pf = planted[bestP];
        morpho.target = -1;
        morpho.plantedIdx = bestP;
        morpho.tx = pf.x;
        morpho.ty = pf.y - 8;
        morpho.mode = 'fly';
        morpho.t = 0;
        if (morpho.flee <= 0) morpho.flee = 0.85;
        return;
      }
    }
    morpho.target = best;
    if (best >= 0) {
      const fl = flowers[best];
      morpho.tx = fl.x;
      morpho.ty = fl.y - 8 * fl.sc - 3;
    }
    morpho.mode = 'fly';
    morpho.t = 0;
    if (fleeing) morpho.flee = Math.max(morpho.flee, 1.1);
    else if (morpho.flee <= 0) morpho.flee = 0.85;
  }

  /* ---------- update ---------- */
  function update(dt, t, snap, audioLevel) {
    if (snap.speed === 0) {
      /* movimiento reducido: tiempo congelado, sin avance de simulación */
      dt = 0;
      t = 4.2;
    }
    stillFrame = dt <= 0;
    ptr.t = t;
    if (dt > 0 && ptr.inside && ptr.y >= 72 && ptr.y <= 204) {
      ptr.stillT += dt;
    } else if (!ptr.inside) {
      ptr.stillT = 0;
    }
    const night = snap.night;
    lastNight = night;
    const rainAmt = snap.rain;
    const fog = snap.fog;
    const wind = snap.wind;
    const W8 = snap.weights;
    for (const k in snapWeights) snapWeights[k] = W8[k];
    react += (clamp01(audioLevel || 0) - react) * Math.min(1, dt * 6);

    // lluvia
    const rn = Math.floor(clamp01(rainAmt) * RAIN_N);
    const slant = (0.16 + 0.14 * wind) * (rainAmt > 0.55 ? 1.25 : 1);
    for (let i = 0; i < rn; i++) {
      const d = rain[i];
      d.y += d.sp * dt * (rainAmt > 0.55 ? 1.35 : 0.8);
      d.x += d.sp * slant * dt;
      if (d.y > H + 4) {
        d.y = -4 - rnd() * 12;
        d.x = rnd() * (W + 40) - 30;
        if (inWater(d.x, 150) && rnd() < 0.4) {
          const wy = 120 + rnd() * 92;
          const wx = waterX(wy, rnd() * 1.6 - 0.8);
          if (rainAmt > 0.5 || rnd() < 0.3) ring(wx, wy, 4 + rnd() * 3, 0.6, false);
        }
      }
      if (d.x > W + 10) d.x -= W + 20;
    }

    // ondas
    for (const r of rings) {
      if (!r.on) continue;
      r.age += dt;
      if (r.age >= r.life) r.on = false;
    }

    // esporas / polvo
    for (const p of spores) {
      if (!p.on) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.on = false;
        continue;
      }
      p.vy += (p.kind === 2 ? 26 : -2) * dt;
      p.vx *= 1 - dt * 0.8;
      p.x += (p.vx + Math.sin(t * 2.2 + p.ph) * 3) * dt;
      p.y += p.vy * dt;
    }

    // hojas / pétalos nuestros
    for (const f of fallers) {
      if (!f.on) continue;
      f.age += dt;
      f.y += (f.vy + Math.sin(t * 2.4 + f.ph) * 3.5) * dt;
      f.x += (Math.sin(t * f.sway + f.ph) * 9 + (wind - 1) * 7) * dt;
      if (f.y > H + 2 || f.x < -6 || f.x > W + 6) {
        if (inWater(f.x, H - 4)) ring(clamp(f.x, 0, W - 1), H - 4, 4, 0.6, false);
        f.on = false;
      }
    }

    // peces
    for (const f of fish) {
      if (f.dart > 0) {
        f.dart -= dt;
        f.spd = 60;
      } else {
        f.spd = f.sp;
      }
      const dx = f.tx - f.x;
      const dy = f.ty - f.y;
      const d = Math.hypot(dx, dy);
      if (d < 3) {
        if (f.dart <= 0) {
          const ty = clamp(126 + rnd() * 80, 124, 208);
          f.ty = ty;
          f.tx = waterX(ty, rnd() * 1.3 - 0.65);
          f.s = f.tx > f.x ? 1 : -1;
        }
      } else {
        const step = f.spd * dt;
        f.x += (dx / d) * step;
        f.y += (dy / d) * step;
        if (Math.abs(dx) > 0.5) f.s = dx > 0 ? 1 : -1;
      }
      // mantener dentro del cauce
      const yi = clamp(f.y | 0, (anclas ? anclas.arroyo.yFar : 120) + 2, H - 2);
      const hw = Math.max(2, geo.SHW[yi] - 5);
      const cx = geo.SCX[yi];
      f.x = clamp(f.x, cx - hw, cx + hw);
      // estela: la posición queda un instante atrás mientras el pez nada
      if (dt > 0) {
        for (const q of f.tr) q.age = Math.min(1, q.age + dt * (f.dart > 0 ? 2.4 : 1.5));
        f.trT -= dt;
        if (f.trT <= 0) {
          f.trT = f.dart > 0 ? 0.08 : 0.28;
          f.trI = (f.trI + 1) % f.tr.length;
          const q = f.tr[f.trI];
          q.x = f.x;
          q.y = f.y;
          q.age = 0;
        }
      }
    }

    // flores: se abren de día, se cierran de noche y se mecen con el viento
    for (const fl of flowers) {
      const near = ptr.inside && Math.hypot(ptr.x - fl.x, ptr.y - fl.y) < 18;
      const daylight = clamp01((0.64 - night) / 0.3);
      const dayOpen = daylight * (0.66 + 0.16 * Math.sin(t * 0.55 + fl.ph));
      const bloom = stillFrame ? W8.remanso * 0.85 : dayOpen + W8.remanso * 0.42;
      fl.target = near ? 1 : clamp01(bloom);
      if (dt > 0) fl.open += (fl.target - fl.open) * Math.min(1, dt * 3.5);
      const swayBase = Math.sin(t * 0.9 + fl.ph) * (0.6 + (wind - 1) * 1.2);
      const swayMusic = !stillFrame && react > 0.02 ? Math.sin(t * 5.2 + fl.ph) * 0.24 * react : 0;
      fl.sway = stillFrame ? swayBase : swayBase + Math.sin(t * 1.7 + fl.ph * 2.1) * 0.18 * wind + swayMusic;
    }
    // T-15 + jardín evolutivo: brotan (~1.1 s) y maduran hacia flor plena (~28 s)
    let maturedNow = false;
    for (const pf of planted) {
      if (pf.grow < 1 && dt > 0) pf.grow = Math.min(1, pf.grow + dt / 1.1);
      if (pf.grow >= 1 && dt > 0 && (pf.maturity == null || pf.maturity < 1)) {
        const before = pf.maturity || 0;
        pf.maturity = Math.min(1, before + dt / 28);
        if (before < 1 && pf.maturity >= 1) maturedNow = true;
      }
    }
    if (maturedNow) savePlanted();

    // rana
    if (frog.wait > 0) frog.wait -= dt;
    if (frog.jumping) {
      frog.j += dt / 0.85;
      if (frog.j >= 1) {
        frog.jumping = false;
        frog.wait = 16;
        frog.x = frog.tx;
        frog.y = frog.ty;
        ring(frog.tx, frog.ty, 9, 1.0, false);
      }
    }

    // setas: se desinflan tras soltar esporas
    for (const sh of shrooms) {
      if (sh.puff > 0) sh.puff = Math.max(0, sh.puff - dt * 2.4);
    }

    // caracol: se esconde si te acercas y se desliza muy despacio en reposo
    const sNear = ptr.inside && Math.hypot(ptr.x - snail.x, ptr.y - (snail.y - 4)) < 22;
    snail.target = sNear ? 1 : 0;
    snail.hide += (snail.target - snail.hide) * Math.min(1, dt * 5);
    if (snail.hide > 0.92) {
      snail.x = Math.min(snail.homeX + 16, snail.x + 0.8 * dt);
    } else if (snail.hide < 0.15) {
      const restX = snail.homeX + Math.sin(t * 0.33) * 1.8;
      snail.x += (restX - snail.x) * Math.min(1, dt * 2.2);
    }

    // mariposa morpho azul: visita flores abiertas y confía en el cursor quieto
    const canM = night < 0.3 && W8.remanso + W8.brisa > 0.35;
    morpho.vis += ((canM ? 1 : 0) - morpho.vis) * Math.min(1, dt * 1.6);
    if (canM) {
      morpho.t += dt;
      if (morpho.flee > 0) morpho.flee -= dt;
      if (morpho.cool > 0) morpho.cool -= dt;
      const calmCursor = ptr.inside && ptr.stillT >= 3.0;
      const pd2 = ptr.inside ? Math.hypot(ptr.x - morpho.x, ptr.y - morpho.y) : 999;

      if (calmCursor) {
        // Confianza por paciencia: vuela despacio y se posa sobre la mota de luz
        morpho.flee = 0;
        morpho.target = -1;
        morpho.plantedIdx = -1;
        morpho.tx = ptr.x;
        morpho.ty = ptr.y - 3;
        const dx = morpho.tx - morpho.x;
        const dy = morpho.ty - morpho.y;
        const d = Math.hypot(dx, dy);
        if (d < 2.8) {
          morpho.x = morpho.tx;
          morpho.y = morpho.ty;
          morpho.mode = 'rest';
          morpho.onCursor = true;
          morpho.t = 0;
        } else {
          morpho.mode = 'fly';
          morpho.onCursor = false;
          const sp = 24;
          morpho.x += (dx / d) * sp * dt;
          morpho.y += ((dy / d) * sp + Math.sin(t * 7 + morpho.ph) * 6) * dt;
        }
      } else {
        if (morpho.onCursor) {
          morpho.onCursor = false;
          pickMorpho(false);
        }
        if (pd2 < 24 && morpho.flee <= 0 && morpho.cool <= 0) {
          pickMorpho(true);
        }
        if (morpho.mode === 'rest') {
          if (morpho.t > morpho.restDur) {
            pickMorpho();
          } else if (morpho.plantedIdx >= 0 && planted[morpho.plantedIdx]) {
            const pf = planted[morpho.plantedIdx];
            morpho.tx = pf.x;
            morpho.ty = pf.y - 8;
            morpho.x += (morpho.tx - morpho.x) * Math.min(1, dt * 7);
            morpho.y += (morpho.ty - morpho.y) * Math.min(1, dt * 7);
          } else if (morpho.target >= 0) {
            const fl = flowers[morpho.target];
            morpho.tx = fl.x + fl.sway * 2.5;
            morpho.ty = fl.y - 8 * fl.sc - 3;
            morpho.x += (morpho.tx - morpho.x) * Math.min(1, dt * 7);
            morpho.y += (morpho.ty - morpho.y) * Math.min(1, dt * 7);
          }
        } else {
          const dx = morpho.tx - morpho.x;
          const dy = morpho.ty - morpho.y;
          const d = Math.hypot(dx, dy) || 1;
          const sp = morpho.flee > 0 ? 66 : 30;
          morpho.x += (dx / d) * sp * dt;
          morpho.y += ((dy / d) * sp + Math.sin(t * 8 + morpho.ph) * 10) * dt;
          if (d < 3.2 || (morpho.flee > 0 && d < 14)) {
            morpho.flee = 0;
            morpho.cool = Math.max(morpho.cool, 0.8);
            if (morpho.target >= 0 && d >= 5) {
              const fl = flowers[morpho.target];
              morpho.x = fl.x;
              morpho.y = fl.y - 8 * fl.sc - 3;
            }
            morpho.mode = 'rest';
            morpho.t = 0;
            morpho.restDur = 1.6 + rnd() * 3.2;
          }
        }
      }
    }

    // colibrí (remanso, de día)
    const canHum = W8.remanso > 0.4 && night < 0.25 && rainAmt < 0.25;
    hum.timer -= dt;
    if (hum.active) {
      hum.t += dt;
      const u = clamp01(hum.t / 2.4);
      if (hum.t < 2.4) {
        hum.x = lerp(hum.sx, hum.tx, smooth(u)) + Math.sin(u * Math.PI) * 10 * hum.fl;
        hum.y = lerp(hum.sy, hum.ty, smooth(u)) - Math.sin(u * Math.PI) * 14;
      } else {
        hum.x = hum.tx + Math.sin(t * 5.2) * 2.4 + Math.sin(hum.t * 2.3) * 3;
        hum.y = hum.ty + Math.cos(t * 5.2) * 1.4;
      }
      hum.phase += dt * (hum.t < 2.4 ? 0 : 1);
      if (hum.t > 4.2) {
        hum.active = false;
        hum.timer = 9 + rnd() * 10;
      }
    } else if (canHum && hum.timer <= 0) {
      let pick = 0;
      for (let tries = 0; tries < 6; tries++) {
        const i = Math.floor(rnd() * flowers.length);
        if (flowers[i].x > 24 && flowers[i].x < W - 24) {
          pick = i;
          break;
        }
      }
      const fl = flowers[pick];
      hum.active = true;
      hum.t = 0;
      hum.sx = fl.x + (rnd() < 0.5 ? -80 : 80);
      hum.sy = 60 + rnd() * 20;
      hum.tx = fl.x + 4;
      hum.ty = fl.y - 12;
      hum.fl = hum.sx < hum.tx ? 1 : -1;
      hum.x = hum.sx;
      hum.y = hum.sy;
    }

    // zorro al atardecer si hay calma: trote con pausas para olisquear
    const h = snap.hour;
    const dusk = h > 17.7 && h < 19.7 && night > 0.02 && night < 0.95;
    const calm = rainAmt < 0.04 && fog < 0.4 && wind < 1.35;
    if (!dusk) fox.done = false;
    if (fox.active) {
      fox.t += dt;
      const sniff = fox.t % 3.2 < 0.7;
      const stride = 0.5 + 0.5 * Math.sin(fox.t * 9);
      // T-15: si el cursor se acerca, el zorro se detiene un instante y observa
      const foxNear = ptr.inside && Math.hypot(ptr.x - fox.x, ptr.y - 138) < 30;
      fox.x += fox.dir * (sniff || foxNear ? 0 : 12 + 9 * stride) * dt;
      if (fox.t > 8.5) fox.active = false;
    } else if (dusk && calm && !fox.done) {
      fox.idle += dt;
      if (fox.idle > 26) {
        fox.active = true;
        fox.done = true;
        fox.idle = 0;
        fox.t = 0;
        fox.dir = rnd() < 0.5 ? 1 : -1;
        fox.x = fox.dir > 0 ? 228 : 360;
      }
    } else {
      fox.idle = Math.max(0, fox.idle - dt * 0.5);
    }

    // T-17: luciérnagas — danza en espiral solo si las rodeas despacio.
    // La curiosidad se calcula sobre el ancla fija (nunca sobre la posición
    // móvil de las luciérnagas) y se suaviza en ox/oy: acercar o mover el
    // cursor las atrae sin realimentar la órbita ni provocar saltos.
    flyState.cooldown = Math.max(0, flyState.cooldown - dt);
    const lc = anclas.luciernagas;
    const ax = lc.centro[0];
    const ay = lc.centro[1];
    const dAnchor = ptr.inside ? Math.hypot(ptr.x - ax, ptr.y - ay) : 999;
    if (ptr.inside && dAnchor > 16 && dAnchor < 44) {
      const a = Math.atan2(ptr.y - ay, ptr.x - ax);
      if (!flyState.started) {
        flyState.started = true;
        flyState.lastA = a;
      }
      let dA = a - flyState.lastA;
      while (dA > Math.PI) dA -= TAU;
      while (dA < -Math.PI) dA += TAU;
      flyState.lastA = a;
      if (Math.abs(dA) > 0.02 && Math.abs(dA) < 0.35) flyState.turn += dA;
      else flyState.turn *= 0.7;
      flyState.turn *= Math.exp(-dt * 0.35);
      if (Math.abs(flyState.turn) > 5.2 && flyState.cooldown <= 0) {
        flyState.dance = 1;
        flyState.cooldown = 16;
        flyState.turn = 0;
        for (let i = 0; i < 4; i++) spore(ax + (rnd() * 12 - 6), ay - 4 - rnd() * 6, 0, -4, 1.6, 3);
      }
    } else {
      flyState.started = false;
      flyState.turn *= Math.exp(-dt * 0.5);
    }
    flyState.dance = Math.max(0, flyState.dance - dt / 9);
    // envolvente suavizada de la danza: coreografía calma, sin latigazos
    flyState.groove = clamp01(
      flyState.groove + (flyState.dance - flyState.groove) * Math.min(1, dt * 3.2),
    );
    // atracción: radio fijo alrededor del ancla y tope de 12 px lógicos
    let tx = 0;
    let ty = 0;
    if (ptr.inside && dAnchor < 46) {
      const pull = Math.min(12, (46 - dAnchor) * 0.42);
      const k = pull / Math.max(1, dAnchor);
      tx = (ptr.x - ax) * k;
      ty = (ptr.y - ay) * k;
    }
    const sk = 1 - Math.exp(-Math.max(0, dt) * 2.8);
    flyState.ox += (tx - flyState.ox) * sk;
    flyState.oy += (ty - flyState.oy) * sk;
    const groove = flyState.groove;
    const orbitSpeed = 0.9 + groove * 1.15;
    flyState.orb += dt * orbitSpeed;
    const liftEnv = smooth(Math.sin(clamp01(1 - flyState.dance) * Math.PI));
    const cx = ax + Math.sin(t * 0.21) * 8 + flyState.ox;
    const cy = ay + Math.cos(t * 0.17) * 5 + flyState.oy - groove * 5 * liftEnv;
    const rad = lc.radio * 0.7 + Math.sin(t * 0.6) * 4 + groove * 2.5;
    const lift = groove * 3;
    for (let i = 0; i < flies.length; i++) {
      const f = flies[i];
      const a = flyState.orb + i * Math.PI * 0.9;
      // radio con variedad determinista por luciérnaga (0.78–1.10)
      const radI = rad * (0.78 + ((i * 7) % 5) * 0.08);
      f.x = cx + Math.cos(a) * radI;
      f.y = cy + Math.sin(a * 1.25) * radI * 0.42 - Math.sin(flyState.orb * 0.8 + i * 2) * lift * 0.5;
      f.ph += dt * f.bl;
    }

    // estrella fugaz
    shoot.cooled = Math.max(0, shoot.cooled - dt);
    if (shoot.active) {
      if (t - shoot.t0 > shoot.dur) {
        shoot.active = false;
        shoot.next = 45 + rnd() * 70;
      }
    } else if (night > 0.55) {
      shoot.next -= dt;
      if (shoot.next <= 0) {
        shoot.active = true;
        shoot.t0 = t;
        shoot.dur = 0.75;
        shoot.x0 = 250 + rnd() * 30;
        shoot.y0 = 6 + rnd() * 14;
        shoot.x1 = shoot.x0 + 30 + rnd() * 25;
        shoot.y1 = shoot.y0 + 16 + rnd() * 14;
      }
    }

    // rozar el dosel hace caer hojas/pétalos
    if (ptr.inside && ptr.y < 108 && t - ptr.lastRustle > 0.24) {
      const speed = Math.hypot(ptr.x - ptr.px, ptr.y - ptr.py);
      if (speed > 2.2 && rnd() < 0.75) {
        ptr.lastRustle = t;
        const kind = rnd() < 0.45 ? 1 : 0;
        fall(ptr.x + (rnd() * 16 - 8), 12 + rnd() * 34, kind, rnd() < 0.3);
      }
    }
    // ondas suaves al pasar el cursor sobre el agua
    if (ptr.inside && inWater(ptr.x, ptr.y) && t - ptr.lastRipple > 0.34) {
      ptr.lastRipple = t;
      ring(ptr.x, ptr.y, 5 + rnd() * 3, 0.8, false);
    }

    // pétalos sueltos de las flores abiertas (día)
    if (dt > 0 && flowers.length && night < 0.5 && rnd() < dt * 0.22) {
      const fl = flowers[(rnd() * flowers.length) | 0];
      if (fl.open > 0.45) fall(fl.x + fl.sway * 2.6, fl.y - 8 * fl.sc, 1, false);
    }

    // vida ambiental continua: polen/motas, hojas que caen y ondas del arroyo
    if (dt > 0) {
      pollenT -= dt;
      if (pollenT <= 0) {
        pollenT = 0.35 + rnd() * 0.55;
        if (night < 0.55 && flowers.length) {
          const fl = flowers[(rnd() * flowers.length) | 0];
          spore(fl.x + (rnd() * 12 - 6), fl.y - 8 * fl.sc - rnd() * 5, (rnd() - 0.5) * 5, -1.5 - rnd() * 2.4, 2.4 + rnd() * 1.8, 0);
        } else {
          const lc = anclas.luciernagas;
          spore(lc.centro[0] + (rnd() * 2 - 1) * lc.radio, lc.centro[1] + (rnd() * 2 - 1) * lc.radio * 0.45, 0, -1.2, 1.6, 1);
        }
      }
      leafT -= dt;
      if (leafT <= 0) {
        leafT = 1.6 + rnd() * 3.2;
        fall(20 + rnd() * (W - 40), 10 + rnd() * 42, rnd() < 0.55 ? 1 : 0, rnd() < 0.22);
      }
      rippleT -= dt;
      if (rippleT <= 0) {
        rippleT = 1.3 + rnd() * 2.2;
        const wy = 132 + rnd() * 78;
        const wx = waterX(wy, rnd() * 1.2 - 0.6);
        ring(wx, wy, 3 + rnd() * 3, 1.2 + rnd() * 0.6, false);
      }
    }

    // oleada de pétalos cada varios minutos
    waveTimer -= dt;
    if (waveTimer <= 0) {
      waveTimer = 150 + rnd() * 80;
      for (let i = 0; i < 9; i++) {
        const x = 20 + rnd() * (W - 40);
        fall(x, -4 - rnd() * 26, rnd() < 0.6 ? 1 : 2, rnd() < 0.35);
      }
    }

    // ráfaga: hojas viajeras
    if (wind > 1.18 && rnd() < dt * (wind - 1) * 9) {
      fall(rnd() < 0.5 ? -4 : W + 4, 30 + rnd() * 110, rnd() < 0.5 ? 0 : 1, false);
    }
  }

  /* ---------- dibujo de fauna y flora ---------- */
  function drawFern(ctx, f, t, snap, state, wind, alpha) {
    const n = 4;
    ctx.globalAlpha = alpha;
    for (let j = 0; j < n; j++) {
      const dir = j === 0 ? -1 : j === 1 ? 1 : j === 2 ? -0.62 : 0.62;
      const len = Math.max(4, Math.round(f.len * f.sc * (j < 2 ? 1 : 0.72)));
      const sway = Math.sin(t * 1.15 + f.ph + j * 0.7) * (1.2 + (wind - 1) * 2.2) +
        Math.sin(t * 2.3 + f.ph * 1.4 + j) * (0.35 + (wind - 1) * 0.8);
      for (let k = 0; k <= len; k++) {
        const u = k / len;
        const px = Math.round(f.x + dir * (u * len * 0.86 + sway * u * u * 0.55));
        const py = Math.round(f.y - Math.sin(u * 2.06) * len * 0.8);
        const cStem = u < 0.5 ? '#1f4d37' : '#2b6444';
        ctx.fillStyle = tone(cStem, state, snap);
        ctx.fillRect(px, py, 1, 1);
        if (k > 0 && k % 2 === 0) {
          const leafLen = Math.max(1, Math.round((1 - u * 0.55) * (len * 0.28)));
          ctx.fillStyle = tone(u < 0.55 ? '#2f6a46' : u < 0.85 ? '#3f8454' : '#6aa85e', state, snap);
          for (let q = 1; q <= leafLen; q++) {
            const ox = dir > 0 ? q : -q;
            ctx.fillRect(px + ox, py - (q > 1 ? 1 : 0), 1, 1);
            ctx.fillRect(px - ox, py - (q > 1 ? 1 : 0), 1, 1);
          }
        }
      }
      const tx = Math.round(f.x + dir * (len * 0.86 + sway * 0.55));
      const ty = Math.round(f.y - Math.sin(2.06) * len * 0.8);
      ctx.fillStyle = tone('#7ab868', state, snap);
      ctx.fillRect(tx, ty, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function drawFlower(ctx, fl, t, snap, state) {
    const o = fl.open;
    const sc = fl.sc;
    const baseX = Math.round(fl.x);
    const baseY = Math.round(fl.y);
    // T-10: richer flower sway with finer phase
    const hx = stillFrame
      ? Math.round(fl.x + fl.sway * 2.4)
      : Math.round(fl.x + fl.sway * 3.1 + Math.sin(t * 1.55 + fl.ph) * 0.55);
    const hy = stillFrame
      ? Math.round(fl.y - 8 * sc)
      : Math.round(fl.y - 8 * sc + Math.sin(t * 1.12 + fl.ph) * 0.38);
    // tallo curvo
    ctx.fillStyle = tone('#2f6a44', state, snap);
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      ctx.fillRect(Math.round(lerp(baseX, hx, u * u)), Math.round(lerp(baseY, hy, u)), 1, 1);
    }
    // hojas basales
    ctx.fillStyle = tone('#3d7f4f', state, snap);
    ctx.fillRect(baseX - 3, baseY - 1, 3, 1);
    ctx.fillRect(baseX + 1, baseY - 1, 3, 1);
    ctx.fillStyle = tone('#58905c', state, snap);
    ctx.fillRect(baseX - 4, baseY - 2, 1, 1);
    ctx.fillRect(baseX + 4, baseY - 2, 1, 1);

    if (fl.kind === 0) {
      // anturio: espata acorazonada roja + espádice amarillo
      if (o < 0.2) {
        ctx.fillStyle = tone('#8e4046', state, snap);
        ctx.fillRect(hx - 1, hy - 2, 2, 4);
        ctx.fillStyle = tone('#3f7a4a', state, snap);
        ctx.fillRect(hx - 1, hy + 1, 2, 2);
        ctx.fillStyle = tone('#b06a5e', state, snap);
        ctx.fillRect(hx - 1, hy - 2, 1, 1);
        return;
      }
      const hw = 1.6 + o * 3.4 * sc;
      for (let dy = -3; dy <= 3; dy++) {
        let half;
        if (dy === -3) half = hw * 0.55;
        else if (dy === -2) half = hw;
        else if (dy === -1) half = hw * 0.96;
        else if (dy === 0) half = hw * 0.78;
        else if (dy === 1) half = hw * 0.52;
        else if (dy === 2) half = hw * 0.3;
        else half = 0.14;
        const wpx = Math.max(1, Math.round(half * 2));
        const x0 = hx - Math.floor(wpx / 2);
        ctx.fillStyle = tone(dy <= -1 ? '#b65a4e' : '#8f4046', state, snap);
        ctx.fillRect(x0, hy + dy, wpx, 1);
        if (o > 0.55 && wpx > 2) {
          ctx.fillStyle = tone('#cc7a66', state, snap);
          ctx.fillRect(x0 + 1, hy + dy, Math.max(1, Math.round(wpx * 0.3)), 1);
        }
      }
      const spLen = Math.round(3 + o * 4 * sc);
      ctx.fillStyle = tone('#d9c578', state, snap);
      ctx.fillRect(hx, hy - 1 - spLen + 2, 1, spLen);
      ctx.fillStyle = tone('#ece0b4', state, snap);
      ctx.fillRect(hx, hy - 1 - spLen + 2, 1, 1);
    } else if (fl.kind === 1) {
      // heliconia: brácteas colgantes naranja/amarillo
      const n = Math.max(2, Math.round(2 + o * 4));
      if (o < 0.2) {
        ctx.fillStyle = tone('#b89860', state, snap);
        ctx.fillRect(hx - 1, hy - 2, 2, 4);
        ctx.fillStyle = tone('#6f543c', state, snap);
        ctx.fillRect(hx - 1, hy + 1, 2, 1);
        return;
      }
      for (let k = 0; k < n; k++) {
        const side = k % 2 === 0 ? 1 : -1;
        const bx = hx + side * (2 + (k >> 1));
        const by = hy - 1 + k * 2;
        ctx.fillStyle = tone(k % 3 === 0 ? '#cfb268' : k % 3 === 1 ? '#bd7a58' : '#a65a50', state, snap);
        ctx.fillRect(bx - 1, by, 3, 2);
        ctx.fillStyle = tone('#e4d2a0', state, snap);
        ctx.fillRect(bx - 1, by, 1, 1);
        ctx.fillStyle = tone('#644238', state, snap);
        ctx.fillRect(bx + side, by + 1, 1, 1);
      }
      ctx.fillStyle = tone('#3f7a4a', state, snap);
      ctx.fillRect(hx - 1, hy - 2, 2, 2);
    } else {
      // orquídea: pétalos lila pálido y labelo magenta
      if (o < 0.22) {
        ctx.fillStyle = tone('#bac8a8', state, snap);
        ctx.fillRect(hx - 1, hy - 2, 2, 4);
        ctx.fillStyle = tone('#8eaa86', state, snap);
        ctx.fillRect(hx - 1, hy - 3, 1, 1);
        return;
      }
      const r = Math.max(2, Math.round(1.4 + o * 2.6 * sc));
      ctx.fillStyle = tone('#d9d4de', state, snap);
      ctx.fillRect(hx, hy - r, 1, r);
      ctx.fillRect(hx - r, hy, r, 1);
      ctx.fillRect(hx + 1, hy, r, 1);
      ctx.fillRect(hx, hy + 1, 1, r);
      ctx.fillStyle = tone('#b6acc8', state, snap);
      if (r >= 3) {
        ctx.fillRect(hx - 1, hy - r, 1, 1);
        ctx.fillRect(hx + 1, hy - r, 1, 1);
        ctx.fillRect(hx - r, hy - 1, 1, 1);
        ctx.fillRect(hx + r, hy - 1, 1, 1);
        ctx.fillRect(hx - 1, hy + r - 1, 1, 1);
        ctx.fillRect(hx + 1, hy + r - 1, 1, 1);
        ctx.fillRect(hx - 2, hy + 2, 1, 1);
        ctx.fillRect(hx + 2, hy + 2, 1, 1);
      }
      ctx.fillStyle = tone('#9a5c80', state, snap);
      ctx.fillRect(hx - 1, hy, 3, 2);
      ctx.fillStyle = tone('#dcc988', state, snap);
      ctx.fillRect(hx, hy, 1, 1);
    }
  }

  /* T-15: flor silvestre pequeña (3×3) del macizo de la ribera derecha */
  function drawWildflower(ctx, wf, t, snap, state, night) {
    const sway = stillFrame ? 0 : Math.sin(t * 1.25 + wf.ph) * 0.5;
    const x = Math.round(wf.x + sway);
    const y = Math.round(wf.y);
    const big = wf.sc > 1.0;
    // tallo
    ctx.fillStyle = tone('#3a6e46', state, snap);
    ctx.fillRect(x, y - 2, 1, big ? 3 : 2);
    // pétalos + centro (se apagan de noche como el resto de la flora)
    const dim = 1 - night * 0.5;
    ctx.globalAlpha = dim;
    // colores saturados para compensar la mezcla serena de tone()
    const col = wf.col === 0 ? '#e03424' : wf.col === 1 ? '#f08030' : '#f2e6c2';
    const hi = wf.col === 0 ? '#ff5c40' : wf.col === 1 ? '#ffa050' : '#fdf6e0';
    ctx.fillStyle = tone(col, state, snap);
    ctx.fillRect(x - 1, y - 3, 1, 1);
    ctx.fillRect(x + 1, y - 3, 1, 1);
    ctx.fillRect(x, y - 4, 1, 1);
    if (big) {
      ctx.fillRect(x - 2, y - 3, 1, 1);
      ctx.fillRect(x + 2, y - 3, 1, 1);
    }
    ctx.fillStyle = tone(hi, state, snap);
    ctx.fillRect(x - 1, y - 4, 1, 1);
    ctx.fillStyle = tone('#ffd24a', state, snap);
    ctx.fillRect(x, y - 3, 1, 1);
    ctx.globalAlpha = 1;
  }

  /* T-15 + jardín evolutivo: brote → capullo → flor plena con 5 colores */
  const PLANT_COLS = [
    ['#e03424', '#ff5c40'], // carmín
    ['#f08030', '#ffa454'], // ámbar
    ['#f2e6c2', '#fdf6e0'], // marfil
    ['#a87ee6', '#d2b4ff'], // lavanda
    ['#6cb8e8', '#a8dcff'], // celeste
  ];
  function drawPlanted(ctx, pf, t, snap, state, night) {
    const g = clamp01(pf.grow);
    if (g <= 0.02) return;
    const mat = pf.maturity == null ? 1 : clamp01(pf.maturity);
    const sway = stillFrame ? 0 : Math.sin(t * 1.25 + pf.ph) * (0.45 + 0.2 * mat);
    const x = Math.round(pf.x + sway);
    const y = Math.round(pf.y);
    const h = Math.max(1, Math.round(2 + (2 + Math.round(mat * 2)) * Math.min(1, g * 1.6)));
    ctx.fillStyle = tone('#3a6e46', state, snap);
    ctx.fillRect(x, y - h, 1, h);
    if (mat >= 0.8 && h >= 4) {
      ctx.fillStyle = tone('#4e8b56', state, snap);
      ctx.fillRect(x + (pf.col % 2 === 0 ? 1 : -1), y - 2, 1, 1);
    }
    if (g < 0.45) return; // aún brotando: solo tallo
    const dim = 1 - night * 0.5;
    ctx.globalAlpha = dim;
    const palC = PLANT_COLS[Math.abs(pf.col | 0) % PLANT_COLS.length];
    const col = palC[0];
    const hi = palC[1];
    const fy = y - h - 1;
    if (mat < 0.35) {
      // Etapa 1: capullo cerrado (2 px)
      ctx.fillStyle = tone(col, state, snap);
      ctx.fillRect(x, fy, 1, 1);
      ctx.fillStyle = tone(hi, state, snap);
      ctx.fillRect(x, fy - 1, 1, 1);
      ctx.globalAlpha = 1;
      return;
    }
    // Etapas 2 y 3: flor abierta (en plena madurez suma brillo extra)
    ctx.fillStyle = tone(col, state, snap);
    ctx.fillRect(x - 1, fy, 1, 1);
    ctx.fillRect(x + 1, fy, 1, 1);
    ctx.fillRect(x, fy - 1, 1, 1);
    ctx.fillRect(x, fy + 1, 1, 1);
    ctx.fillStyle = tone(hi, state, snap);
    ctx.fillRect(x - 1, fy - 1, 1, 1);
    if (mat >= 0.8) {
      ctx.fillRect(x + 1, fy - 1, 1, 1);
    }
    ctx.fillStyle = tone('#ffd24a', state, snap);
    ctx.fillRect(x, fy, 1, 1);
    ctx.globalAlpha = 1;
  }

  function drawShroomCluster(ctx, sh, t, snap, state, night) {
    const isStar = sh.kind === 2;
    const bob = Math.round(Math.sin(t * 1.7 + sh.ph) * 0.35);
    for (let k = 0; k < sh.offs.length; k++) {
      const off = sh.offs[k];
      const sz = off[2];
      const x = Math.round(sh.x + off[0]);
      const y = Math.round(sh.y + off[1] + bob - (sh.puff > 0.4 && k === 0 ? 1 : 0));
      const stemH = Math.max(1, Math.round(3 * sz));
      const cw = Math.max(3, Math.round(5 * sz)) | 1;
      // halo tramado de seta luminosa / estrella
      if (sh.kind === 1 && night > 0.25) {
        const pulse = night * (0.18 + 0.07 * Math.sin(t * 2.2 + sh.ph));
        for (let dy = -6; dy <= 2; dy++) {
          for (let dx = -5; dx <= 5; dx++) {
            const d = Math.sqrt(dx * dx + dy * dy * 1.3);
            if (d > 5.2) continue;
            if (bay(x + dx, y - stemH + dy) > pulse * (1 - d / 5.6)) continue;
            ctx.fillStyle = tone('#568e84', state, snap);
            ctx.fillRect(x + dx, y - stemH + dy, 1, 1);
          }
        }
      } else if (isStar) {
        const pulse = 0.2 + 0.1 * Math.sin(t * 2.6 + sh.ph) + sh.puff * 0.18;
        for (let dy = -7; dy <= 2; dy++) {
          for (let dx = -6; dx <= 6; dx++) {
            const d = Math.sqrt(dx * dx + dy * dy * 1.15);
            if (d > 5.6) continue;
            if (bay(x + dx, y - stemH + dy) > pulse * (1 - d / 6)) continue;
            ctx.fillStyle = tone(d < 2.4 ? '#f2e2a4' : '#b99c58', state, snap);
            ctx.fillRect(x + dx, y - stemH + dy, 1, 1);
          }
        }
      }
      ctx.fillStyle = tone(sh.kind === 1 ? '#a6bab2' : isStar ? '#d8c896' : '#d6cbb4', state, snap);
      ctx.fillRect(x, y - stemH, 1, stemH);
      // sombrero
      const cy = y - stemH;
      ctx.fillStyle = tone(sh.kind === 1 ? '#558e88' : isStar ? '#c79c4c' : '#a85a48', state, snap);
      ctx.fillRect(x - ((cw >> 1) - 1), cy - 2, cw - 2, 1);
      ctx.fillRect(x - (cw >> 1), cy - 1, cw, 1);
      ctx.fillStyle = tone(sh.kind === 1 ? '#9ac4b8' : isStar ? '#f0dc98' : '#c47e66', state, snap);
      ctx.fillRect(x - 1, cy - 2, 2, 1);
      if ((sh.kind === 0 || isStar) && sz > 0.85) {
        ctx.fillStyle = tone(isStar ? '#fff3c2' : '#e4dac4', state, snap);
        ctx.fillRect(x - 2, cy - 1, 1, 1);
        ctx.fillRect(x + 2, cy - 1, 1, 1);
      }
    }
    if (isStar) {
      ctx.fillStyle = tone('#fff6cc', state, snap);
      for (let q = 0; q < 4; q++) {
        const a = t * 0.9 + q * (TAU / 4);
        const px = Math.round(sh.x + Math.cos(a) * 7);
        const py = Math.round(sh.y - 5 + Math.sin(a) * 3.4);
        if (bay(px & 255, py & 255) < 0.5 + 0.3 * Math.sin(t * 3 + q)) ctx.fillRect(px, py, 1, 1);
      }
    }
    if (sh.puff > 0.05) {
      ctx.globalAlpha = Math.min(1, sh.puff) * 0.62;
      ctx.fillStyle = tone('#dcd6c2', state, snap);
      const pr = Math.round((1 - sh.puff) * 6);
      for (let q = 0; q < 8; q++) {
        const a = (q / 8) * TAU;
        const px = Math.round(sh.x + Math.cos(a) * (pr + 2));
        const py = Math.round(sh.y - 5 + Math.sin(a) * (pr * 0.5 + 1));
        if (bay(px, py) < 0.7) ctx.fillRect(px, py, 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawSnail(ctx, t, snap, state) {
    const a = 0.4 + 0.6 * (snap.weights.lluvia + snap.weights.remanso * 0.6 + snap.weights.brisa * 0.25);
    if (a <= 0.05) return;
    ctx.globalAlpha = Math.min(1, a);
    const sx = Math.round(snail.x);
    const sy = Math.round(snail.y);
    // hoja grande de la ribera, mecida por el aire
    const leafShift = stillFrame ? 0 : Math.round(Math.sin(t * 0.85) * 0.9);
    ctx.fillStyle = tone('#35744a', state, snap);
    for (let k = -8; k <= 8; k++) {
      const h = Math.round(2.7 * Math.sqrt(Math.max(0, 1 - (k / 8.6) * (k / 8.6))));
      ctx.fillRect(sx + k + leafShift, sy - h + 1, 1, Math.max(1, h * 2 - 1));
    }
    ctx.fillStyle = tone('#559458', state, snap);
    ctx.fillRect(sx - 7 + leafShift, sy, 15, 1);
    ctx.fillRect(sx - 4 + leafShift, sy - 1, 8, 1);
    ctx.fillStyle = tone('#2b6040', state, snap);
    ctx.fillRect(sx + 7 + leafShift, sy - 1, 2, 1);
    ctx.fillStyle = tone('#6caa60', state, snap);
    ctx.fillRect(sx - 6 + leafShift, sy - 2, 4, 1);
    // cuerpo (se retrae)
    const hb = clamp01(1 - snail.hide);
    if (hb > 0.03) {
      ctx.globalAlpha = Math.min(1, a) * hb;
      const crawl = stillFrame
        ? Math.round(Math.sin(t * 2.1) * 0.6)
        : Math.round(Math.sin(t * 2.6) * 0.8);
      ctx.fillStyle = tone('#c8b996', state, snap);
      ctx.fillRect(sx - 5 + crawl, sy - 3, 6, 1);
      if (stillFrame) {
        // pose de referencia en still: antenas fijas y sin onda en el pie
        ctx.fillRect(sx - 7 + crawl, sy - 2, 2, 1);
        ctx.fillRect(sx - 6 + crawl, sy - 4, 1, 1);
        ctx.fillRect(sx - 7 + crawl, sy - 6, 1, 2);
        ctx.fillRect(sx - 5 + crawl, sy - 6, 1, 2);
        ctx.fillStyle = tone('#8e7a54', state, snap);
        ctx.fillRect(sx - 7 + crawl, sy - 7, 1, 1);
        ctx.fillRect(sx - 5 + crawl, sy - 7, 1, 1);
      } else {
        const wave = Math.sin(t * 4.2) > 0 ? 1 : 0;
        ctx.fillRect(sx - 7 + crawl, sy - 2, 2 + wave, 1);
        ctx.fillRect(sx - 6 + crawl, sy - 4, 1, 1);
        ctx.fillRect(sx - 4 + crawl, sy - 2, 3, 1);
        // tentáculos: antenas que ondulan y se recogen al esconderse
        const tl = Math.max(0, Math.round(2 * (1 - clamp01(snail.hide * 1.3))));
        if (tl > 0) {
          ctx.fillRect(sx - 7 + crawl, sy - 5, 1, 1);
          ctx.fillRect(sx - 5 + crawl, sy - 5, 1, 1);
          if (tl > 1) {
            const w1 = Math.round(Math.sin(t * 2.4) * 1.2);
            const w2 = Math.round(Math.sin(t * 2.4 + 1.7) * 1.2);
            ctx.fillRect(sx - 7 + crawl + w1, sy - 6, 1, 1);
            ctx.fillRect(sx - 5 + crawl + w2, sy - 6, 1, 1);
            ctx.fillStyle = tone('#8e7a54', state, snap);
            ctx.fillRect(sx - 7 + crawl + w1, sy - 7, 1, 1);
            ctx.fillRect(sx - 5 + crawl + w2, sy - 7, 1, 1);
          }
        }
      }
      ctx.globalAlpha = Math.min(1, a);
    }
    // concha
    const bx = sx - 1;
    // T-10: slightly slower snail trail for richer motion
const by = sy - 6 + Math.round(snail.hide * 1.2 + (stillFrame ? 0 : Math.sin(t * 1.7) * 0.4));
    ctx.fillStyle = tone('#a47a4c', state, snap);
    ctx.fillRect(bx, by - 2, 3, 1);
    ctx.fillRect(bx - 1, by - 1, 5, 3);
    ctx.fillRect(bx, by + 2, 3, 1);
    ctx.fillStyle = tone('#cfb27c', state, snap);
    ctx.fillRect(bx, by - 1, 2, 1);
    ctx.fillRect(bx - 1, by, 1, 1);
    ctx.fillStyle = tone('#6b4426', state, snap);
    ctx.fillRect(bx + 1, by, 2, 1);
    ctx.fillRect(bx + 2, by + 1, 1, 1);
    ctx.globalAlpha = 1;
  }

  function drawFrog(ctx, x, y, stretch, t, snap, state) {
    // T-10: richer frog breathing and blink
    const hop = stretch > 0.05;
    // breath cycle ~4.2s (slower, calmer)
    const breathPhase = (t * 0.15) % (Math.PI * 4.2);
    const breath = Math.max(0, Math.cos(breathPhase) * 0.6);
    // gulp for when mouth is open during hop
    const gulp = hop ? 0 : Math.max(0, Math.sin(t * 3.3 + 0.8));
    // blink: natural bat ~3.6s, brief but with a wider window
    const blink = !hop && Math.sin(t * 1.85 + 0.6) > 0.97;
    const legs = hop ? 0 : Math.sin(t * 2.8) > 0.55 ? 1 : 0;
    // cuerpo (respira: se ensancha un píxel al inspirar)
    ctx.fillStyle = tone('#5e9050', state, snap);
    ctx.fillRect(x - 3, y - 3, 6, 3);
    ctx.fillRect(x - 2, y - 4, 4, 1);
    if (breath > 0.55) {
      ctx.fillRect(x - 4, y - 2, 1, 1);
      ctx.fillRect(x + 3, y - 2, 1, 1);
    }
    // ojos saltones (parpadean)
    ctx.fillRect(x - 4, y - 5, 2, 2);
    ctx.fillRect(x + 2, y - 5, 2, 2);
    if (blink) {
      ctx.fillStyle = tone('#3a6640', state, snap);
      ctx.fillRect(x - 4, y - 5, 2, 1);
      ctx.fillRect(x + 2, y - 5, 2, 1);
    } else {
      ctx.fillStyle = tone('#d9e2bc', state, snap);
      ctx.fillRect(x - 4, y - 5, 1, 1);
      ctx.fillRect(x + 3, y - 5, 1, 1);
      ctx.fillStyle = tone('#141c14', state, snap);
      ctx.fillRect(x - 3, y - 5, 1, 1);
      ctx.fillRect(x + 2, y - 5, 1, 1);
    }
    // lomo y manchas
    ctx.fillStyle = tone('#40744a', state, snap);
    ctx.fillRect(x - 1, y - 4, 2, 1);
    ctx.fillRect(x - 2, y - 3, 1, 1);
    ctx.fillRect(x + 2, y - 3, 1, 1);
    // vientre y saco gular que late
    ctx.fillStyle = tone('#c4cfa6', state, snap);
    ctx.fillRect(x - 2, y - 1, 4, 1);
    if (gulp > 0.5) {
      ctx.fillStyle = tone('#d9e2bc', state, snap);
      ctx.fillRect(x - 1, y - 1, 2, 1);
      if (gulp > 0.82) ctx.fillRect(x, y - 2, 1, 1);
    }
    // patas
    ctx.fillStyle = tone('#4c7f52', state, snap);
    if (hop) {
      ctx.fillRect(x - 6, y - 1, 2, 1);
      ctx.fillRect(x + 4, y - 1, 2, 1);
      ctx.fillRect(x - 5, y, 1, 1);
      ctx.fillRect(x + 4, y, 1, 1);
    } else {
      ctx.fillRect(x - 4, y - 1, 1, 2);
      ctx.fillRect(x + 3, y - 1, 1, 2);
      ctx.fillRect(x - 5 - legs, y + 1, 2, 1);
      ctx.fillRect(x + 3 + legs, y + 1, 2, 1);
    }
  }

  function drawFox(ctx, x, y, dir, ft, state, snap) {
    const col = (c) => tone(c, state, snap);
    const cyc = ft % 3.2;
    const sniff = ft > 0.05 && cyc < 0.7;
    const stride = Math.sin(ft * 9);
    const step = sniff ? 0 : stride > 0 ? 1 : -1;
    const bob = sniff ? 0 : Math.sin(ft * 18) > 0 ? -1 : 0;
    const tw = Math.round(Math.sin(ft * 5.2) * 1.3);
    const tailLift = sniff ? 0 : stride > 0 ? -1 : 0;
    const R = (dx, yy, w, h, c) => {
      const px = dir > 0 ? x + dx : x - dx - w + 1;
      ctx.fillStyle = col(c);
      ctx.fillRect(px, yy + bob, w, h);
    };
    // cola con punta blanca: se mece al trotar
    R(-9 + tw, y - 7 + tailLift, 2, 2, '#e8dcc8');
    R(-8 + tw, y - 6 + tailLift, 2, 2, '#a86244');
    R(-6 + (tw >> 1), y - 5, 2, 2, '#b46c46');
    // patas: trote alterno; en la pausa quedan plantadas
    if (sniff) {
      R(-4, y, 1, 3, '#3a241c');
      R(-2, y, 1, 3, '#3a241c');
      R(1, y, 1, 3, '#3a241c');
      R(3, y, 1, 3, '#3a241c');
    } else {
      R(-4 - step, y, 1, 3, '#3a241c');
      R(-2 + step, y, 1, 3, '#3a241c');
      R(1 - step, y, 1, 3, '#3a241c');
      R(3 + step, y, 1, 3, '#3a241c');
    }
    // cuerpo
    R(-5, y - 4, 10, 4, '#b46c46');
    R(-4, y - 5, 7, 1, '#a86244');
    R(-3, y - 1, 5, 1, '#e2cfb0');
    // cabeza: baja a olisquear en la pausa
    const hdip = sniff ? 1 + (Math.sin(ft * 13) > 0 ? 1 : 0) : 0;
    const hy = y + bob + hdip;
    const RH = (dx, yy, w, h, c) => {
      const px = dir > 0 ? x + dx : x - dx - w + 1;
      ctx.fillStyle = col(c);
      ctx.fillRect(px, hy + yy, w, h);
    };
    RH(4, -7, 4, 4, '#b46c46');
    // orejas (una se inclina al olfatear)
    RH(4, -9, 1, 2, '#8a5438');
    if (sniff && Math.sin(ft * 15) > 0.2) RH(7, -8, 1, 1, '#8a5438');
    else RH(7, -9, 1, 2, '#8a5438');
    RH(4, -8, 1, 1, '#3a241c');
    RH(8, -5, 2, 2, '#c07c56');
    RH(9, -5, 1, 1, '#221814');
    RH(6, -4, 2, 1, '#e8dcc8');
    RH(6, -6, 1, 1, '#221814');
    // olfateo: motas tenues frente al hocico
    if (sniff) {
      const nx = dir > 0 ? x + 11 : x - 12;
      ctx.fillStyle = col('#d9c7b2');
      ctx.fillRect(nx, hy - 4, 1, 1);
      if (Math.sin(ft * 14) > 0) {
        ctx.fillRect(nx + dir, hy - 5, 1, 1);
        ctx.fillRect(nx + dir * 2, hy - 4, 1, 1);
      }
    }
  }

  function draw(ctx, t, snap, state) {
    if (!geo || !state) return;
    if (snap.speed === 0) t = 4.2;
    toneCache.clear();
    const night = snap.night;
    const rainAmt = snap.rain;
    const fog = snap.fog;
    const wind = snap.wind;
    const W8 = snap.weights;

    // ---- respiración del bosque: vaivén tenue de luz ----
    const br = Math.sin(t * 0.34) * 0.6 + Math.sin(t * 0.17 + 1.3) * 0.4;
    if (br > 0.05) {
      ctx.globalAlpha = br * 0.055;
      ctx.drawImage(breathLight, 0, 0);
      ctx.globalAlpha = 1;
    } else if (br < -0.05) {
      ctx.globalAlpha = -br * 0.065;
      ctx.drawImage(breathDark, 0, 0);
      ctx.globalAlpha = 1;
    }

    // ---- niebla: velo tramado + jirones que derivan ----
    if (fog > 0.02) {
      ctx.globalAlpha = Math.min(1, fog) * 0.38;
      ctx.drawImage(fogVeil, 0, 0);
      ctx.globalAlpha = Math.min(1, fog) * 0.3;
      ctx.fillStyle = tone('#b4c8c4', state, snap);
      const drift = t * (2 + wind * 2.4);
      const span = W + 90;
      for (const w of wisps) {
        let x = (w.x + drift * w.sp) % span;
        if (x < 0) x += span;
        x -= 70;
        const y = w.y + Math.round(Math.sin(t * 0.3 + w.ph) * 1.5);
        const x0 = Math.round(x);
        // jirones tramados: se deshacen en la bruma sin leerse como rayas
        for (let k = 0; k < w.len; k++) {
          const px = x0 + k;
          if (px < 0 || px >= W) continue;
          if (bay(px, y) > 0.34) continue;
          ctx.fillRect(px, y, 1, 1);
        }
        if (w.len > 30) {
          const half = Math.round(w.len * 0.5);
          for (let k = 0; k < half; k++) {
            const px = x0 + 8 + k;
            if (px < 0 || px >= W) continue;
            if (bay(px, y + 1) > 0.24) continue;
            ctx.fillRect(px, y + 1, 1, 1);
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    // ---- hoja con caracol ----
    drawSnail(ctx, t, snap, state);

    // ---- helechos de las riberas (más en lluvia) ----
    const fernAmt = W8.lluvia * 1.05 + W8.remanso * 0.5 + W8.brisa * 0.22;
    for (let i = 0; i < ferns.length; i++) {
      const a = clamp01(fernAmt * ferns.length - i);
      if (a <= 0.03) continue;
      drawFern(ctx, ferns[i], t, snap, state, wind, a);
    }

    // ---- flores ----
    for (const fl of flowers) drawFlower(ctx, fl, t, snap, state);
    // T-15: macizo de flores silvestres de la ribera derecha
    for (const wf of wildflowers) drawWildflower(ctx, wf, t, snap, state, night);
    // T-15: flores plantadas con clic (persistentes)
    for (const pf of planted) drawPlanted(ctx, pf, t, snap, state, night);

    // ---- setas ----
    const shroomAmt = W8.lluvia * 1.05 + W8.remanso * 0.42 + W8.brisa * 0.45;
    for (let si = 0; si < shrooms.length; si++) {
      const a = clamp01(shroomAmt * shrooms.length - si);
      if (a <= 0.03) continue;
      ctx.globalAlpha = a;
      drawShroomCluster(ctx, shrooms[si], t, snap, state, night);
      ctx.globalAlpha = 1;
    }

    // ---- destellos que corren por la superficie del arroyo ----
    for (let i = 0; i < 7; i++) {
      const ga = 0.16 + 0.14 * Math.sin(t * 0.85 + i * 1.7);
      if (ga <= 0.04) continue;
      const gy = 132 + ((i * 13 + 7) % 68);
      const gx = Math.round(waterX(gy, Math.sin(t * 0.52 + i * 2.3) * 0.62));
      if (!inWater(gx, gy)) continue;
      ctx.globalAlpha = ga;
      ctx.fillStyle = tone(i % 2 ? '#9ec8c4' : '#c8e2da', state, snap);
      ctx.fillRect(gx, gy, 1, 1);
      if (Math.sin(t * 1.15 + i * 1.3) > 0.25) ctx.fillRect(gx + 1, gy, 1, 1);
      if (Math.sin(t * 0.7 + i) > 0.72) ctx.fillRect(gx - 1, gy + 1, 1, 1);
    }
    ctx.globalAlpha = 1;

    // ---- peces bajo la superficie: estela, cola que bate y burbujas ----
    const fishA = 0.42 + 0.35 * (W8.lluvia + W8.remanso) + 0.15 * W8.brisa;
    // estela de nado (posiciones pasadas que se desvanecen)
    for (const f of fish) {
      for (const q of f.tr) {
        if (q.age >= 1) continue;
        const qx = Math.round(q.x);
        const qy = Math.round(q.y + Math.sin(t * 4 + q.x * 0.4) * 0.6);
        if (!inWater(qx, qy)) continue;
        ctx.globalAlpha = Math.min(0.85, fishA) * (1 - q.age) * 0.48;
        ctx.fillStyle = tone('#9ec4bc', state, snap);
        ctx.fillRect(qx, qy, 1, 1);
        if (q.age < 0.5) ctx.fillRect(qx - f.s, qy, 1, 1);
      }
    }
    ctx.globalAlpha = Math.min(0.85, fishA);
    for (const f of fish) {
      const x = Math.round(f.x);
      const s = f.s;
      const dart = f.dart > 0;
      const bob = Math.round(Math.sin(t * (dart ? 8 : 2.8) + f.ph) * (dart ? 0.9 : 0.5));
      const y = Math.round(f.y) + bob;
      const wag = Math.round(Math.sin(t * (dart ? 26 : 9) + f.ph) * (dart ? 1.7 : 0.9));
      const tx = (s > 0 ? x - 4 : x + 2);
      ctx.fillStyle = tone('#144248', state, snap);
      ctx.fillRect(Math.min(x - 2, tx), y - 1, 4, 2);
      ctx.fillRect(tx, y - 1 + wag, 2, 2);
      if (dart) ctx.fillRect(tx - s, y - 1 + wag * 2, 1, 2);
      ctx.fillStyle = tone('#458288', state, snap);
      ctx.fillRect(x - 2, y - 1, 3, 1);
      if (wag !== 0) ctx.fillRect(s > 0 ? x - 3 : x + 1, y, 1, 1);
      ctx.fillStyle = tone('#bfd2c8', state, snap);
      ctx.fillRect(x + (s > 0 ? 1 : -2), y - 1, 1, 1);
      // burbujas que suben del hocico cuando escapa
      if (dart) {
        const bu = fract(t * 1.3 + f.ph * 0.31);
        const hx = x + (s > 0 ? 3 : -3);
        ctx.fillStyle = tone('#dcece2', state, snap);
        ctx.fillRect(hx + s * (1 + Math.round(bu * 2)), y - 2 - Math.round(bu * 4), 1, 1);
        if (bu > 0.35) ctx.fillRect(hx + s * (2 + Math.round(bu * 2)), y - 1 - Math.round(bu * 3), 1, 1);
      }
    }
    ctx.globalAlpha = 1;

    // ---- ondas de lluvia / cursor ----
    for (const r of rings) {
      if (!r.on) continue;
      const p = r.age / r.life;
      const fade = (1 - p) * (1 - p);
      const rad = 1.5 + p * r.max;
      const radY = Math.max(0.7, rad * 0.42);
      const n = Math.max(10, Math.round(rad * 7));
      ctx.fillStyle = tone(r.warm ? '#e6daa8' : '#c4d8ce', state, snap);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * TAU;
        const wob = Math.sin(t * 1.9 + j * 0.8) * 0.35;
        const px = Math.round(r.x + Math.cos(a) * rad + wob);
        const py = Math.round(r.y + Math.sin(a) * radY + Math.sin(t * 2.4 + j * 0.9) * 0.35);
        if (px < 0 || px >= W || py < 0 || py >= H) continue;
        if (!inWater(px, py)) continue;
        if (bay(px, py) > fade * 0.95) continue;
        ctx.fillRect(px, py, 1, 1);
      }
    }

    // ---- rana ----
    const frogA = clamp01(W8.lluvia * 1.15 + W8.remanso * 0.6 + W8.brisa * 0.25 - 0.08);
    if (frogA > 0.03) {
      ctx.globalAlpha = frogA;
      let frx = frog.x;
      let fry = frog.y;
      let stretch = 0;
      if (frog.jumping) {
        const u = clamp01(frog.j);
        frx = lerp(frog.sx, frog.tx, u);
        fry = lerp(frog.sy, frog.ty, u) - Math.sin(u * Math.PI) * 26;
        stretch = Math.sin(u * Math.PI);
      } else if (geo.onLand(frx, fry + 2, 2)) {
        // nenúfar/hoja donde descansa
        const px = Math.round(frx);
        const py = Math.round(fry) + 2;
        ctx.fillStyle = tone('#3f8050', state, snap);
        ctx.fillRect(px - 6, py, 11, 2);
        ctx.fillRect(px - 4, py - 1, 7, 1);
        ctx.fillStyle = tone('#6b9e6a', state, snap);
        ctx.fillRect(px - 4, py - 1, 4, 1);
        ctx.fillRect(px - 6, py, 3, 1);
        ctx.fillStyle = tone('#2a5c3e', state, snap);
        ctx.fillRect(px + 5, py, 2, 1);
      }
      drawFrog(ctx, Math.round(frx), Math.round(fry), stretch, t, snap, state);
      ctx.globalAlpha = 1;
    }

    // ---- zorro al atardecer ----
    if (fox.active) {
      const fa = clamp01(fox.t / 1.1) * clamp01((8.5 - fox.t) / 1.1);
      if (fa > 0.02) {
        ctx.globalAlpha = fa;
        drawFox(ctx, Math.round(fox.x), 138, fox.dir, fox.t, state, snap);
        ctx.globalAlpha = 1;
      }
    }

    // ---- colibrí: aleteo veloz, cernido y brillo de garganta ----
    if (hum.active) {
      const hx = Math.round(hum.x);
      // T-10: hummingbird richer wing beat with secondary flutter
const hover = hum.t < 2.4 ? 0 : Math.round(Math.sin(t * 7.5) * 0.9);
      const hy = Math.round(hum.y) + hover;
      const bd = hum.tx >= hx ? 1 : -1;
      // primary wing beat + secondary flutter for realism
      const wingPhase = Math.sin(t * 46) + Math.sin(t * 46 * 2.3) * 0.25;
      const wingUp = wingPhase > 0.15;
      const wingMid = Math.abs(wingPhase) <= 0.15;
      // alas borrosas
      ctx.fillStyle = tone('#b4ccc6', state, snap);
      if (wingUp) {
        ctx.fillRect(hx - 3, hy - 4, 3, 1);
        ctx.fillRect(hx + 1, hy - 4, 3, 1);
        ctx.fillRect(hx - 2, hy - 3, 2, 1);
        ctx.fillRect(hx + 1, hy - 3, 2, 1);
        ctx.fillStyle = tone('#e2eae4', state, snap);
        ctx.fillRect(hx - 1, hy - 4, 1, 1);
        ctx.fillRect(hx + 1, hy - 4, 1, 1);
        if (Math.sin(t * 46 + 1.1) > 0.6) {
          ctx.fillStyle = tone('#d8ece6', state, snap);
          ctx.fillRect(hx - 4, hy - 3, 1, 1);
          ctx.fillRect(hx + 4, hy - 3, 1, 1);
        }
      } else if (wingMid) {
        ctx.fillRect(hx - 5, hy - 2, 3, 1);
        ctx.fillRect(hx + 3, hy - 2, 3, 1);
        ctx.fillRect(hx - 4, hy - 1, 2, 1);
        ctx.fillRect(hx + 3, hy - 1, 2, 1);
        ctx.fillRect(hx - 3, hy - 3, 2, 1);
        ctx.fillRect(hx + 2, hy - 3, 2, 1);
      } else {
        ctx.fillRect(hx - 4, hy - 1, 3, 1);
        ctx.fillRect(hx + 2, hy - 1, 3, 1);
        ctx.fillRect(hx - 3, hy, 2, 1);
        ctx.fillRect(hx + 2, hy, 2, 1);
        ctx.fillRect(hx - 4, hy + 1, 1, 1);
        ctx.fillRect(hx + 4, hy + 1, 1, 1);
      }
      // cola que se abre y cierra al cernirse
      const tail = Math.round(Math.sin(t * 6.3 + 0.6) * 0.8);
      ctx.fillStyle = tone('#1e4a3c', state, snap);
      ctx.fillRect(bd > 0 ? hx - 4 : hx + 2, hy + 1 + tail, 3, 1);
      ctx.fillRect(bd > 0 ? hx - 5 : hx + 3, hy + 2 + tail, 2, 1);
      // cuerpo esmeralda (late con el aleteo)
      const irid = Math.sin(t * 5.1) > 0;
      ctx.fillStyle = tone('#488a68', state, snap);
      ctx.fillRect(hx - 1, hy, 3, 2);
      ctx.fillStyle = tone(irid ? '#94c4a6' : '#7fb294', state, snap);
      ctx.fillRect(hx - 1, hy, 2, 1);
      // garganta + cabeza
      const hdx = hx + bd;
      ctx.fillStyle = tone('#356658', state, snap);
      ctx.fillRect(hdx, hy - 1, 2, 1);
      ctx.fillStyle = tone(irid ? '#d07a84' : '#b25c66', state, snap);
      ctx.fillRect(hdx, hy, 1, 1);
      // pico largo
      ctx.fillStyle = tone('#1a2a26', state, snap);
      ctx.fillRect(bd > 0 ? hx + 2 : hx - 4, hy - 1, 3, 1);
    }

    // ---- dos luciérnagas (noche) / dos escarabajos en una hoja (día) ----
    const ffA = clamp01((night - 0.2) / 0.3);
    const mfx = (flies[0].x + flies[1].x) / 2;
    const mfy = (flies[0].y + flies[1].y) / 2;
    const leafA = clamp01(W8.lluvia + W8.remanso + W8.brisa + W8.seca * 0.7 + 0.25);
    const lc = anclas.luciernagas;
    const leafX = Math.round(lc.centro[0]);
    const leafY = Math.round(lc.centro[1]) + 5 + (Math.sin(t * 0.9) > 0.55 ? -1 : 0);
    const leafShift = Math.sin(t * 0.8) > 0.5 ? 1 : 0;
    // hoja mecida por el aire
    ctx.globalAlpha = leafA;
    ctx.fillStyle = tone('#37744a', state, snap);
    for (let k = -6; k <= 6; k++) {
      const h = Math.round(2.2 * Math.sqrt(Math.max(0, 1 - (k / 6.4) * (k / 6.4))));
      ctx.fillRect(leafX + k + leafShift, leafY - h + 1, 1, Math.max(1, h * 2 - 1));
    }
    ctx.fillStyle = tone('#59985c', state, snap);
    ctx.fillRect(leafX - 5 + leafShift, leafY, 8, 1);
    ctx.fillStyle = tone('#2b6040', state, snap);
    ctx.fillRect(leafX + 6 + leafShift, leafY, 2, 1);
    ctx.globalAlpha = 1;
    if (1 - ffA > 0.03) {
      // escarabajos: élitros oscuros con brillo, pasean sobre la hoja
      ctx.globalAlpha = 1 - ffA;
      for (let i = 0; i < 2; i++) {
        const bx = Math.round(leafX - 1 + (i === 0 ? -4 : 4) + leafShift + Math.sin(t * 0.8 + i * 2.1) * 1.8);
        const by = leafY - 1 + (i === 0 ? 0 : -1);
        ctx.fillStyle = tone('#122a32', state, snap);
        ctx.fillRect(bx - 1, by, 3, 2);
        ctx.fillStyle = tone('#4a8a92', state, snap);
        ctx.fillRect(bx - 1, by, 2, 1);
        ctx.fillStyle = tone('#122a32', state, snap);
        ctx.fillRect(bx - 2, by + 1, 1, 1);
        ctx.fillStyle = tone('#b8e4da', state, snap);
        ctx.fillRect(bx, by, 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    if (ffA > 0.03) {
      const dance = flyState.dance;
      for (let i = 0; i < flies.length; i++) {
        const f = flies[i];
        const x = Math.round(f.x);
        const y = Math.round(f.y);
        const pulse = clamp01(0.55 + 0.45 * Math.sin(t * 2.3 + i * 1.9) + react * 0.3);
        // estela de danza: chispas que quedan atrás al girar
        if (dance > 0.05) {
          const ta = t * 4.2 + i * 2.4;
          ctx.globalAlpha = clamp01(ffA * dance * 0.5 * (0.5 + 0.5 * Math.sin(t * 9 + i)));
          ctx.fillStyle = tone('#e8d68e', state, snap);
          ctx.fillRect(Math.round(x - Math.cos(ta) * 5), Math.round(y + 1 + Math.sin(ta) * 3), 1, 1);
          ctx.fillRect(Math.round(x - Math.cos(ta + 1.1) * 8), Math.round(y + 2 + Math.sin(ta + 1.1) * 4), 1, 1);
        }
        ctx.globalAlpha = clamp01(ffA * (0.24 + 0.46 * pulse + dance * 0.08));
        ctx.drawImage(halo, x - 5, y - 5);
        ctx.globalAlpha = ffA;
        // cuerpo: ala oscura; la luz es una cruz 3×3 de centro cálido y
        // puntas ámbar apagadas que palpitan con la danza
        ctx.fillStyle = tone('#4a5c34', state, snap);
        ctx.fillRect(x - 1, y + 1, 1, 1);
        ctx.fillStyle = pulse > 0.72 ? '#d9b96c' : '#b89650';
        ctx.fillRect(x - 1, y, 1, 1);
        ctx.fillRect(x + 1, y, 1, 1);
        ctx.fillRect(x, y - 1, 1, 1);
        ctx.fillRect(x, y + 1, 1, 1);
        ctx.fillStyle = pulse > 0.72 ? '#f7f0bd' : '#efe6ae';
        ctx.fillRect(x, y, 1, 1);
      }
      ctx.globalAlpha = 1;
    }

    // ---- morpho azul ----
    if (morpho.vis > 0.03) {
      ctx.globalAlpha = morpho.vis;
      const mx = Math.round(morpho.x);
      const my = Math.round(morpho.y) + (morpho.mode === 'rest'
        ? Math.round(Math.sin(t * 2.2 + morpho.ph) * 0.4)
        : Math.round(Math.sin(t * 8 + morpho.ph) * 0.8));
      if (morpho.mode === 'rest') {
        // alas plegadas que se abanican suavemente para asolearse
        // T-10: smoother morpho wing abanico with slightly slower period
const fan = 0.5 + 0.5 * Math.sin(t * 4.4 + morpho.ph);
        const ws = fan > 0.86 ? 2 : fan > 0.52 ? 1 : 0;
        ctx.fillStyle = tone('#2c4062', state, snap);
        ctx.fillRect(mx, my - 3, 1, 5);
        if (ws > 0) {
          ctx.fillRect(mx - ws, my - 2, ws, 3);
          ctx.fillRect(mx + 1, my - 2, ws, 3);
        }
        ctx.fillStyle = tone('#5c90c8', state, snap);
        ctx.fillRect(mx, my - 2, 1, 3);
        if (ws > 0) {
          ctx.fillRect(mx - ws, my - 2, 1, 2);
          ctx.fillRect(mx + ws, my - 2, 1, 2);
        }
        ctx.fillStyle = tone('#a4c8dc', state, snap);
        ctx.fillRect(mx - 1, my - 1, 1, 1);
        ctx.fillRect(mx + 1, my - 1, 1, 1);
      } else {
        const fl = Math.sin(t * 30 + morpho.ph);
        const span = fl > 0.15 ? 4 : fl < -0.15 ? 3 : 1;
        ctx.fillStyle = tone('#2c4062', state, snap);
        ctx.fillRect(mx - span - 1, my - 2, span + 1, 4);
        ctx.fillRect(mx + 1, my - 2, span + 1, 4);
        ctx.fillStyle = tone('#5c90c8', state, snap);
        ctx.fillRect(mx - span, my - 2, span, 3);
        ctx.fillRect(mx + 1, my - 2, span, 3);
        ctx.fillStyle = tone('#a8c8d8', state, snap);
        ctx.fillRect(mx - span, my - 2, Math.max(1, span - 1), 1);
        ctx.fillRect(mx + 1, my - 2, Math.max(1, span - 1), 1);
        if (span > 1) {
          ctx.fillRect(mx - span - 1, my - 1, 1, 2);
          ctx.fillRect(mx + span + 1, my - 1, 1, 2);
        }
        ctx.fillStyle = tone('#101c22', state, snap);
        ctx.fillRect(mx, my - 1, 1, 3);
      }
      ctx.globalAlpha = 1;
    }

    // ---- esporas / polen / destellos de danza ----
    for (const p of spores) {
      if (!p.on) continue;
      const u = p.age / p.life;
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      if (p.kind !== 3 && bay(x & 255, y & 255) < u * 0.85) continue;
      if (p.kind === 3) {
        ctx.globalAlpha = (1 - u) * 0.42;
        ctx.drawImage(halo, x - 5, y - 5);
        ctx.globalAlpha = 1;
        // chispa en cruz 3×3: centro cálido, puntas ámbar que se apagan
        if (u < 0.6) {
          ctx.fillStyle = '#c9a55e';
          ctx.fillRect(x - 1, y, 1, 1);
          ctx.fillRect(x + 1, y, 1, 1);
          ctx.fillRect(x, y - 1, 1, 1);
          ctx.fillRect(x, y + 1, 1, 1);
        }
        ctx.fillStyle = '#f6f0c0';
        ctx.fillRect(x, y, 1, 1);
      } else if (p.kind === 2) {
        // destello de estrella: cruz 3×3 con puntas oscuras al nacer, luego
        // se recoge en una mota cálida
        if (u < 0.45) {
          ctx.fillStyle = tone('#a89a70', state, snap);
          ctx.fillRect(x - 1, y, 1, 1);
          ctx.fillRect(x + 1, y, 1, 1);
          ctx.fillRect(x, y - 1, 1, 1);
          ctx.fillRect(x, y + 1, 1, 1);
        }
        ctx.fillStyle = tone(u > 0.5 ? '#d6ca9c' : '#efe6bc', state, snap);
        ctx.fillRect(x, y, 1, 1);
      } else {
        const tw = Math.sin(t * 3.1 + p.ph);
        const bx = Math.round(p.x + Math.sin(t * 1.7 + p.ph) * 0.5);
        const by = Math.round(p.y + tw * 0.4);
        ctx.fillStyle = tone(p.kind === 1 ? (tw > 0 ? '#f0e4bc' : '#ddd0ae') : tw > 0 ? '#ece6d2' : '#ddd6c2', state, snap);
        ctx.fillRect(bx, by, 1, 1);
        if (p.kind === 1 && tw > 0.45) {
          ctx.globalAlpha = 0.28;
          ctx.drawImage(halo, bx - 5, by - 5);
          ctx.globalAlpha = 1;
        }
      }
    }

    // ---- hojas y pétalos ----
    for (const f of fallers) {
      if (!f.on) continue;
      const x = Math.round(f.x + Math.sin(t * 2.2 + f.ph) * 0.7);
      const y = Math.round(f.y);
      if (x < -3 || x > W + 3 || y < -3 || y > H + 3) continue;
      const spin = Math.sin(f.rot + f.age * 7 + t * 1.3 + f.ph * 0.4);
      const cA = f.kind === 1 ? '#dcb6bc' : f.kind === 2 ? '#e6e0ce' : '#b4a06c';
      const cB = f.kind === 1 ? '#bc8492' : f.kind === 2 ? '#c2bca8' : '#7e8054';
      ctx.fillStyle = tone(spin > 0 ? cA : cB, state, snap);
      const w = f.big ? 3 : 2;
      if (Math.abs(spin) < 0.42) {
        ctx.fillRect(x, y, 1, w);
      } else {
        ctx.fillRect(x, y, w, 1);
        if (f.big) ctx.fillRect(x + (spin > 0 ? 0 : w - 1), y - 1, 1, 1);
      }
    }

    // ---- estrella fugaz ----
    if (shoot.active) {
      const u = clamp01((t - shoot.t0) / shoot.dur);
      const hx = lerp(shoot.x0, shoot.x1, u);
      const hy = lerp(shoot.y0, shoot.y1, u);
      const dx = shoot.x1 - shoot.x0;
      const dy = shoot.y1 - shoot.y0;
      const dl = Math.hypot(dx, dy) || 1;
      const ux = dx / dl;
      const uy = dy / dl;
      const fade = Math.min(1, u * 5 + 0.2) * Math.min(1, (1 - u) * 6 + 0.15);
      for (let k = 0; k < 15; k++) {
        const px = Math.round(hx - ux * k * 1.5);
        const py = Math.round(hy - uy * k * 1.5);
        if (px < 0 || px >= W || py < 0 || py >= H) continue;
        if (!skymask[py * W + px]) continue;
        if (bay(px & 255, py & 255) > fade * (1 - k / 16) * 1.15) continue;
        ctx.fillStyle = k < 3 ? '#eae8d8' : k < 8 ? '#d8cca6' : '#b2c2d2';
        ctx.fillRect(px, py, 1, 1);
      }
    }

    // ---- lluvia ----
    if (rainAmt > 0.01) {
      const rn = Math.floor(clamp01(rainAmt) * RAIN_N);
      const slant = (0.16 + 0.14 * wind) * (rainAmt > 0.55 ? 1.25 : 1);
      ctx.fillStyle = tone(night > 0.5 ? '#8098b8' : '#c6dae2', state, snap);
      ctx.globalAlpha = 0.3 + 0.26 * Math.min(1, rainAmt);
      const sx = Math.max(1, Math.round(slant));
      for (let i = 0; i < rn; i++) {
        const d = rain[i];
        const x = Math.round(d.x);
        const y = Math.round(d.y);
        if (y < -4 || y > H) continue;
        ctx.fillRect(x, y, 1, d.len);
        if (d.len > 1) {
          ctx.fillRect(x - sx, y + d.len, 1, 1);
          if (d.len > 2) ctx.fillRect(x - sx * 2, y + d.len + 1, 1, 1);
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  R.vida = {
    init,
    update,
    draw,
    pointerMove,
    pointerLeave,
    pointerDown,
    inWater,
    state: () => ({
      frog,
      fox,
      flies,
      flyState,
      morpho,
      hum,
      snail,
      flowers: flowers.map((f) => ({ x: f.x, y: f.y, open: f.open, target: f.target, sc: f.sc })),
      shrooms: shrooms.map((sh) => ({ x: sh.x, y: sh.y, puff: sh.puff })),
      fish: fish.map((f) => ({ x: f.x, y: f.y, dart: f.dart })),
      ringsOn: rings.filter((r) => r.on).length,
      sporesOn: spores.filter((p) => p.on).length,
      fallersOn: fallers.filter((f) => f.on).length,
      ptr: { x: ptr.x, y: ptr.y, inside: ptr.inside, down: ptr.down },
      // T-15 + jardín evolutivo: estrella a pedido y flores plantadas
      shoot: { active: shoot.active, x0: shoot.x0, y0: shoot.y0, x1: shoot.x1, y1: shoot.y1 },
      planted: planted.map((p) => ({ x: p.x, y: p.y, col: p.col, grow: p.grow, maturity: p.maturity == null ? 1 : p.maturity })),
    }),
  };
})();
