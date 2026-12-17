/* Un bosque que florece contigo · paletas, cielo y estados de luz.
   Parte de la pintura aprobada de `arroyo.js` (ronda 6) y la gradúa de forma
   continua por familia de temperatura (frío / neutro / cálido) según la hora,
   la época y el clima; lo luminoso (haz, bruma, destellos, pétalos claros)
   recibe el tinte de la luz del momento. El claro del dosel se abre al cielo
   con un peso suave por píxel (trama ordenada) que se funde con la bruma del
   horizonte, sin cortes rectos. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const W = 384;
  const H = 216;
  const N = W * H;
  const SKY_H = 74; // alto del degradado de cielo (cenit → horizonte)
  const MASK_YMAX = 124; // el claro puede bajar hasta la bruma
  const CLIP_T = 110; // umbral de peso (0..255) para dibujar astro/estrellas/nubes

  /* ---------- básicos ---------- */
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bay(x, y) {
    return (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
  }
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
  function smoothstep(a, b, x) {
    x = clamp01((x - a) / (b - a));
    return x * x * (3 - 2 * x);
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
  function hexToRgb(h) {
    h = h.charAt(0) === '#' ? h.slice(1) : h;
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }
  function rgbToHex(r, g, b) {
    const f = (v) => {
      const n = Math.max(0, Math.min(255, Math.round(v)));
      return (n < 16 ? '0' : '') + n.toString(16);
    };
    return '#' + f(r) + f(g) + f(b);
  }
  function mixHex(a, b, t) {
    const A = hexToRgb(a);
    const B = hexToRgb(b);
    return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
  }

  /* ---------- HSL escalar (sin reservas por píxel) ---------- */
  let _h = 0;
  let _s = 0;
  let _l = 0;
  let _r = 0;
  let _g = 0;
  let _b = 0;
  function toHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
    const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
    const l = (mx + mn) / 2;
    let hh = 0;
    let ss = 0;
    if (mx !== mn) {
      const d = mx - mn;
      ss = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) hh = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) hh = (b - r) / d + 2;
      else hh = (r - g) / d + 4;
      hh *= 60;
    }
    _h = hh;
    _s = ss;
    _l = l;
  }
  function chan(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }
  function fromHsl(hh, ss, ll) {
    if (ss <= 0.0001) {
      _r = _g = _b = ll * 255;
      return;
    }
    hh = (((hh % 360) + 360) % 360) / 360;
    const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss;
    const p = 2 * ll - q;
    _r = chan(p, q, hh + 1 / 3) * 255;
    _g = chan(p, q, hh) * 255;
    _b = chan(p, q, hh - 1 / 3) * 255;
  }
  function adjust(hex, dh, sm, lm) {
    const c = hexToRgb(hex);
    toHsl(c[0], c[1], c[2]);
    fromHsl(_h + dh, clamp01(_s * sm), clamp01(_l * lm));
    return rgbToHex(_r, _g, _b);
  }

  /* ---------- gradación de un píxel (resultado en gr/gg/gb) ---------- */
  let gr = 0;
  let gg = 0;
  let gb = 0;
  function gradeRGB(r, g, b, P) {
    // parámetros por familia de temperatura, mezcla continua en los bordes
    const w = (r - b) / 255;
    let p0;
    let p1;
    let f;
    if (w <= -0.06) {
      p0 = P.cool;
      p1 = p0;
      f = 0;
    } else if (w < 0) {
      p0 = P.cool;
      p1 = P.neutral;
      f = (w + 0.06) / 0.06;
    } else if (w < 0.06) {
      p0 = P.neutral;
      p1 = P.warm;
      f = w / 0.06;
    } else {
      p0 = P.warm;
      p1 = p0;
      f = 0;
    }
    const dh = p0[0] + (p1[0] - p0[0]) * f;
    const sm = p0[1] + (p1[1] - p0[1]) * f;
    const lm = p0[2] + (p1[2] - p0[2]) * f;
    toHsl(r, g, b);
    fromHsl(_h + dh, clamp01(_s * sm), clamp01(_l * lm));
    let rr = _r;
    let rg = _g;
    let rb = _b;
    // tinte de luz en lo luminoso: haz, bruma, destellos, pétalos claros
    const Lb = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    const ls = P.lightStr;
    if (ls > 0.01 && Lb > 0.4) {
      const hf = smoothstep(0.4, 0.78, Lb);
      if (hf > 0.002) {
        const k = hf * ls;
        const gain = 0.84 + 0.26 * hf;
        const tr = P.tintRgb;
        rr += (tr[0] * gain - rr) * k;
        rg += (tr[1] * gain - rg) * k;
        rb += (tr[2] * gain - rb) * k;
      }
    }
    gr = rr;
    gg = rg;
    gb = rb;
  }

  /* ---------- anclas de hora ----------
     [hora, [cenit, medio, horizonte], frío, neutro, cálido, tinte de luz, fuerza] */
  const KEYS = [
    [0.0, ['#040a1c', '#0a1633', '#1a2c58'], [42, 0.86, 0.58], [30, 0.78, 0.55], [10, 0.85, 0.56], '#6a82bc', 0.82],
    [4.4, ['#101a3a', '#2a2a58', '#5a4a74'], [32, 0.9, 0.66], [20, 0.86, 0.64], [4, 0.95, 0.66], '#8f88b8', 0.82],
    [5.8, ['#2a3762', '#8a6480', '#f2a484'], [16, 0.92, 0.84], [8, 0.96, 0.86], [6, 1.06, 0.96], '#ffc4b0', 0.95],
    [6.9, ['#5a76a8', '#d09a9a', '#ffd0a0'], [6, 0.96, 0.96], [2, 1.0, 0.98], [4, 1.08, 1.04], '#ffd8b8', 0.9],
    [8.6, ['#6fa2c4', '#bcd6cc', '#f4ecc8'], [-2, 1.0, 1.06], [-2, 1.0, 1.08], [0, 0.96, 1.08], '#fff0cc', 0.7],
    [12.0, ['#86c2dc', '#d4ead8', '#fff6d4'], [-4, 1.04, 1.12], [-4, 1.0, 1.14], [-5, 0.9, 1.08], '#fff4cc', 0.55],
    [15.5, ['#9cc8d4', '#e6e4b8', '#ffefc0'], [-2, 1.02, 1.08], [-2, 1.0, 1.1], [-2, 0.96, 1.08], '#ffe8b0', 0.62],
    [17.5, ['#6a6a98', '#d89078', '#ffbe78'], [6, 0.98, 0.96], [2, 1.02, 0.96], [-8, 1.15, 1.06], '#ffc480', 0.86],
    [18.6, ['#3c3f72', '#c86a58', '#ffb060'], [10, 0.95, 0.86], [4, 0.97, 0.84], [-10, 1.24, 1.03], '#ffab5e', 0.9],
    [19.6, ['#1c2450', '#5a4268', '#b06a60'], [24, 0.9, 0.72], [12, 0.88, 0.7], [0, 1.02, 0.76], '#b48a98', 0.8],
    [20.6, ['#060c20', '#0c1836', '#1a2a54'], [42, 0.88, 0.58], [30, 0.8, 0.55], [10, 0.85, 0.56], '#6a82bc', 0.82],
  ];

  /* ---------- épocas y clima ---------- */
  const EPOCH = {
    seca: { cool: [-2, 0.94, 1.03], neutral: [0, 0.96, 1.04], warm: [5, 1.1, 1.04], skyLm: 1.03, skySat: 1.06, light: 0.05, tint: '#ffd890', tintAmt: 0.2 },
    brisa: { cool: [0, 1.0, 1.0], neutral: [0, 1.0, 1.0], warm: [0, 1.0, 1.0], skyLm: 1.0, skySat: 1.0, light: 0.0, tint: '#ffffff', tintAmt: 0 },
    lluvia: { cool: [7, 1.1, 0.86], neutral: [2, 1.06, 0.88], warm: [-4, 0.9, 0.88], skyLm: 0.9, skySat: 1.08, light: -0.22, tint: '#b8c8d0', tintAmt: 0.34 },
    remanso: { cool: [-3, 1.08, 1.05], neutral: [-2, 1.06, 1.07], warm: [2, 1.08, 1.07], skyLm: 1.05, skySat: 1.02, light: 0.05, tint: '#fff0c0', tintAmt: 0.2 },
  };
  const CLIMA = {
    despejado: { cool: [0, 1.0, 1.0], neutral: [0, 1.0, 1.0], warm: [0, 1.0, 1.0], skyLm: 1.0, skySat: 1.0, light: 0.0, tint: '#ffffff', tintAmt: 0 },
    llovizna: { cool: [3, 1.04, 0.95], neutral: [2, 1.02, 0.95], warm: [-1, 0.94, 0.96], skyLm: 0.91, skySat: 1.02, light: -0.14, tint: '#b8c4cc', tintAmt: 0.35 },
    aguacero: { cool: [6, 1.06, 0.84], neutral: [4, 1.02, 0.84], warm: [0, 0.86, 0.86], skyLm: 0.78, skySat: 1.05, light: -0.34, tint: '#8f9eac', tintAmt: 0.55 },
    niebla: { cool: [2, 0.7, 1.0], neutral: [0, 0.66, 1.02], warm: [-2, 0.72, 1.02], skyLm: 1.02, skySat: 0.55, light: -0.02, tint: '#c8d4d2', tintAmt: 0.55 },
    rafaga: { cool: [0, 1.03, 1.1], neutral: [0, 1.02, 1.01], warm: [1, 1.03, 0.99], skyLm: 1.02, skySat: 0.96, light: 0.02, tint: '#ffffff', tintAmt: 0 },
  };

  function keyAt(hour) {
    const h = ((hour % 24) + 24) % 24;
    let a = KEYS[0];
    let b = KEYS[1];
    if (h >= KEYS[KEYS.length - 1][0]) {
      a = KEYS[KEYS.length - 1];
      b = [24, KEYS[0][1], KEYS[0][2], KEYS[0][3], KEYS[0][4], KEYS[0][5], KEYS[0][6]];
    } else {
      for (let i = 0; i < KEYS.length - 1; i++) {
        if (h >= KEYS[i][0] && h <= KEYS[i + 1][0]) {
          a = KEYS[i];
          b = KEYS[i + 1];
          break;
        }
      }
    }
    const t = clamp01((h - a[0]) / (b[0] - a[0]));
    return {
      sky: [0, 1, 2].map((i) => mixHex(a[1][i], b[1][i], t)),
      cool: [0, 1, 2].map((i) => lerp(a[2][i], b[2][i], t)),
      neutral: [0, 1, 2].map((i) => lerp(a[3][i], b[3][i], t)),
      warm: [0, 1, 2].map((i) => lerp(a[4][i], b[4][i], t)),
      light: mixHex(a[5], b[5], t),
      lightStr: lerp(a[6], b[6], t),
    };
  }

  function paramsFor(hour, epoch, weather) {
    const K = keyAt(hour);
    const E = EPOCH[epoch] || EPOCH.brisa;
    const C = CLIMA[weather] || CLIMA.despejado;
    const comb = (base, e, c) => [
      base[0] + e[0] + c[0],
      base[1] * e[1] * c[1],
      base[2] * e[2] * c[2],
    ];
    const cool = comb(K.cool, E.cool, C.cool);
    const neutral = comb(K.neutral, E.neutral, C.neutral);
    const warm = comb(K.warm, E.warm, C.warm);
    const skySat = E.skySat * C.skySat;
    const skyLm = E.skyLm * C.skyLm;
    const sky = K.sky.map((c) => adjust(c, 0, skySat, skyLm));
    let tint = K.light;
    if (E.tintAmt > 0) tint = mixHex(tint, E.tint, E.tintAmt);
    if (C.tintAmt > 0) tint = mixHex(tint, C.tint, C.tintAmt);
    const lightStr = clamp(K.lightStr + E.light + C.light, 0, 1);
    return { cool, neutral, warm, sky, tint, lightStr, tintRgb: hexToRgb(tint) };
  }

  /* ---------- estado ---------- */
  let baseR = null;
  let baseG = null;
  let baseB = null;
  let skyMask = null; // región del claro (flood-fill)
  let skyW = null; // peso 0..255 del cielo sobre la pintura base
  let skyClip = null; // máscara dura (0/1) para astro/estrellas/nubes
  let stars = [];
  let clouds = [];
  let ready = false;

  function init(bgCanvas) {
    const bctx = bgCanvas.getContext('2d');
    const img = bctx.getImageData(0, 0, W, H);
    baseR = new Uint8Array(N);
    baseG = new Uint8Array(N);
    baseB = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      baseR[i] = img.data[i * 4];
      baseG[i] = img.data[i * 4 + 1];
      baseB[i] = img.data[i * 4 + 2];
    }
    const lumAt = (i) => (baseR[i] * 0.299 + baseG[i] * 0.587 + baseB[i] * 0.114) / 255;
    // región del claro: flood-fill desde el borde superior del dosel (sin corte
    // recto: sigue la luz hasta hundirse en la bruma)
    skyMask = new Uint8Array(N);
    const X0 = 230;
    const X1 = 342;
    const TH = 0.54;
    const stack = [];
    for (let y = 0; y < 5; y++) {
      for (let x = X0; x <= X1; x++) {
        const i = y * W + x;
        if (lumAt(i) > TH) {
          skyMask[i] = 1;
          stack.push(i);
        }
      }
    }
    while (stack.length) {
      const i = stack.pop();
      const x = i % W;
      const y = (i - x) / W;
      if (x > X0) {
        const j = i - 1;
        if (!skyMask[j] && lumAt(j) > TH) {
          skyMask[j] = 1;
          stack.push(j);
        }
      }
      if (x < X1) {
        const j = i + 1;
        if (!skyMask[j] && lumAt(j) > TH) {
          skyMask[j] = 1;
          stack.push(j);
        }
      }
      if (y > 0) {
        const j = i - W;
        if (!skyMask[j] && lumAt(j) > TH) {
          skyMask[j] = 1;
          stack.push(j);
        }
      }
      if (y < MASK_YMAX - 1) {
        const j = i + W;
        if (!skyMask[j] && lumAt(j) > TH) {
          skyMask[j] = 1;
          stack.push(j);
        }
      }
    }
    // peso del cielo: se abre donde la pintura es luminosa y se cierra
    // suavemente hacia el horizonte (la bruma queda como bruma teñida)
    skyW = new Uint8Array(N);
    skyClip = new Uint8Array(N);
    for (let y = 0; y < MASK_YMAX + 2 && y < H; y++) {
      const vfade = 1 - smoothstep(62, 104, y);
      for (let x = X0; x <= X1; x++) {
        const i = y * W + x;
        if (!skyMask[i]) continue;
        const open = smoothstep(0.46, 0.8, lumAt(i));
        const k = clamp01(open * vfade);
        const wv = Math.round(k * 255);
        skyW[i] = wv;
        if (wv >= CLIP_T) skyClip[i] = 1;
      }
    }
    // estrellas fijas dentro del cielo abierto
    const rnd = rng(0x5eed12);
    stars = [];
    let guard = 0;
    while (stars.length < 46 && guard++ < 8000) {
      const x = 238 + Math.floor(rnd() * 94);
      const y = 2 + Math.floor(rnd() * 62);
      const i = y * W + x;
      if (skyW[i] < 190) continue;
      stars.push({
        x,
        y,
        ph: rnd() * Math.PI * 2,
        sp: 0.5 + rnd() * 1.6,
        big: rnd() > 0.8,
      });
    }
    // nubes: bolsas de algodón tramadas que cruzan el claro
    const cr = rng(0xc10d5);
    clouds = [];
    for (let i = 0; i < 9; i++) {
      clouds.push({
        x: cr() * 140,
        y: 4 + Math.round(cr() * 50),
        w: 24 + Math.round(cr() * 34),
        h: 5 + Math.round(cr() * 8),
        sp: 0.55 + cr() * 0.7,
        ph: cr() * Math.PI * 2,
      });
    }
    ready = true;
  }

  /* ---------- construcción de un estado ---------- */
  function makeMap(P) {
    const cache = new Map();
    return function (hex) {
      if (cache.has(hex)) return cache.get(hex);
      const c = hexToRgb(hex);
      gradeRGB(c[0], c[1], c[2], P);
      const out = rgbToHex(gr, gg, gb);
      cache.set(hex, out);
      return out;
    };
  }

  function buildState(hour, epoch, weather) {
    const P = paramsFor(hour, epoch, weather);
    const bands = skyBandsFor(P.sky);
    const nb = bands.length;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const cctx = canvas.getContext('2d');
    const img = cctx.createImageData(W, H);
    const d = img.data;
    for (let y = 0; y < H; y++) {
      const row = y * W;
      for (let x = 0; x < W; x++) {
        const i = row + x;
        const o = i * 4;
        let r;
        let g;
        let b;
        gradeRGB(baseR[i], baseG[i], baseB[i], P);
        r = gr;
        g = gg;
        b = gb;
        const sw = skyW[i];
        if (sw > 0 && (sw === 255 || bay((x + 2) & 255, (y + 1) & 255) < sw / 255)) {
          const c = bands[skyIndex(y, x, nb)];
          r = c[0];
          g = c[1];
          b = c[2];
        }
        d[o] = r < 0 ? 0 : r > 255 ? 255 : r;
        d[o + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
        d[o + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
        d[o + 3] = 255;
      }
    }
    cctx.putImageData(img, 0, 0);
    const state = {
      key: hour.toFixed(2) + '|' + epoch + '|' + weather,
      hour,
      epoch,
      weather,
      canvas,
      image: img,
      pixels: new Uint32Array(img.data.buffer),
      cool: P.cool,
      neutral: P.neutral,
      warm: P.warm,
      sky: P.sky,
      params: P,
      map: null,
    };
    state.map = makeMap(P);
    return state;
  }

  function skyBandsFor(sky) {
    const z = sky[0];
    const m = sky[1];
    const h = sky[2];
    return [z, mixHex(z, m, 0.5), m, mixHex(m, h, 0.5), h].map(hexToRgb);
  }
  function skyIndex(y, x, n) {
    const v = clamp(y / SKY_H, 0, 1);
    const f = v * (n - 1);
    const i = Math.floor(f);
    const t = f - i;
    return bay(x, y) < t ? Math.min(n - 1, i + 1) : i;
  }

  /* ---------- mezcla de estados (transiciones) ---------- */
  function blendParams(A, B, q) {
    const mix3 = (a, b) => [lerp(a[0], b[0], q), lerp(a[1], b[1], q), lerp(a[2], b[2], q)];
    const tint = mixHex(A.tint, B.tint, q);
    return {
      cool: mix3(A.cool, B.cool),
      neutral: mix3(A.neutral, B.neutral),
      warm: mix3(A.warm, B.warm),
      sky: [0, 1, 2].map((i) => mixHex(A.sky[i], B.sky[i], q)),
      tint,
      tintRgb: hexToRgb(tint),
      lightStr: lerp(A.lightStr, B.lightStr, q),
    };
  }
  function blendStates(a, b, p) {
    if (!b) return a;
    const q = smooth(clamp01(p));
    const P = a.params && b.params ? blendParams(a.params, b.params, q) : null;
    const same = (x, y) => x.map((v, i) => lerp(v, y[i], q));
    const state = {
      key: a.key + '>' + b.key,
      hour: lerp(a.hour != null ? a.hour : 0, b.hour != null ? b.hour : 0, q),
      epoch: q < 0.5 ? a.epoch : b.epoch,
      weather: q < 0.5 ? a.weather : b.weather,
      canvas: null,
      image: null,
      pixels: null,
      cool: P ? P.cool : same(a.cool, b.cool),
      neutral: P ? P.neutral : same(a.neutral, b.neutral),
      warm: P ? P.warm : same(a.warm, b.warm),
      sky: [0, 1, 2].map((i) => mixHex(a.sky[i], b.sky[i], q)),
      params: P,
      map: null,
    };
    if (P) state.map = makeMap(P);
    else {
      const c = new Map();
      state.map = function (hex) {
        if (c.has(hex)) return c.get(hex);
        const out = mixHex(a.map(hex), b.map(hex), q);
        c.set(hex, out);
        return out;
      };
    }
    return state;
  }

  /* ---------- astro ---------- */
  function astroPos(hour) {
    const h = ((hour % 24) + 24) % 24;
    if (h >= 5.5 && h < 19) {
      const u = (h - 5.5) / 13.5;
      return {
        x: Math.round(281 + (u - 0.5) * 36),
        y: Math.round(62 - Math.sin(Math.PI * u) * 36),
        day: true,
        u,
      };
    }
    const u = ((h - 19 + 24) % 24) / 10.5;
    return {
      x: Math.round(281 + (u - 0.5) * 28),
      y: Math.round(60 - Math.sin(Math.PI * u) * 30),
      day: false,
      u,
    };
  }

  function skyColorAt(state, y) {
    const bands = skyBandsFor(state.sky);
    return rgbToHex.apply(null, bands[skyIndex(y, 0, bands.length)]);
  }

  /* ---------- cielo del claro: estrellas, arcoíris, astro, nubes ---------- */
  function drawSky(ctx, state, snap, t) {
    if (!state) return;
    const night = snap.night;
    // estrellas
    if (night > 0.03) {
      for (const s of stars) {
        const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
        const a = night * tw;
        if (bay(s.x, s.y) > a) continue;
        ctx.fillStyle = s.big ? '#f4f8ff' : '#cdd8f0';
        ctx.fillRect(s.x, s.y, 1, 1);
        if (s.big && a > 0.55) {
          ctx.fillStyle = '#9fb4dc';
          ctx.fillRect(s.x - 1, s.y, 1, 1);
          ctx.fillRect(s.x + 1, s.y, 1, 1);
          ctx.fillRect(s.x, s.y - 1, 1, 1);
          ctx.fillRect(s.x, s.y + 1, 1, 1);
        }
      }
    }
    // arcoíris tenue de remanso con lluvia fina
    if (snap.rainbow > 0.02) {
      const cx = 281;
      const cy = 104;
      const cols = ['#e8a0b8', '#f2d8a0', '#a8d8b0'];
      for (let r = 0; r < 3; r++) {
        const rad = 40 + r * 3;
        for (let a = Math.PI * 1.04; a < Math.PI * 1.96; a += 0.016) {
          const x = Math.round(cx + Math.cos(a) * rad);
          const y = Math.round(cy + Math.sin(a) * rad);
          if (x < 0 || x >= W || y < 0 || y >= H) continue;
          if (!skyClip[y * W + x]) continue;
          if (bay(x, y) > snap.rainbow * 0.55) continue;
          ctx.fillStyle = cols[r];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // astro
    const pos = astroPos(snap.hour);
    const day = pos.day;
    const sunLow = day ? clamp(1 - Math.abs(pos.u - 0.5) * 2, 0, 1) : 0;
    const core = day
      ? snap.hour > 17.6
        ? '#ffe0a8'
        : snap.hour < 6.6
          ? '#ffe8c8'
          : '#fffbe8'
      : '#eef6ff';
    const edge = day
      ? snap.hour > 17.6
        ? '#ff9a58'
        : snap.hour < 6.6
          ? '#ffc0a0'
          : '#ffd27a'
      : '#b8cfe8';
    const halo = day ? mixHex('#fff2c0', '#ffc080', snap.hour > 17.6 ? 0.6 : 0.15) : '#d8e8ff';
    const rad = day ? 2.7 : 2.4;
    const r2 = rad * rad;
    // halo tramado
    for (let dy = -7; dy <= 7; dy++) {
      for (let dx = -7; dx <= 7; dx++) {
        const x = pos.x + dx;
        const y = pos.y + dy;
        if (x < 0 || x >= W || y < 0 || y >= H) continue;
        if (!skyClip[y * W + x]) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2 + 2) continue;
        const dens = day
          ? d2 < 26
            ? 0.3 + sunLow * 0.2
            : 0.14
          : d2 < 26
            ? 0.2
            : 0.09;
        if (bay(x, y) > dens) continue;
        ctx.fillStyle = halo;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // disco
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const x = pos.x + dx;
        const y = pos.y + dy;
        if (x < 0 || x >= W || y < 0 || y >= H) continue;
        if (!skyClip[y * W + x]) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        ctx.fillStyle = d2 > r2 - 2 ? edge : core;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // nubes: cobertura según clima, siempre tramadas y dentro del claro
    {
      const wt = snap.weather;
      let cover =
        wt === 'aguacero' ? 0.98 : wt === 'llovizna' ? 0.8 : wt === 'niebla' ? 0.72 : wt === 'rafaga' ? 0.46 : 0.16;
      cover = Math.min(1, Math.max(cover, snap.rain * 0.85));
      const hi = night > 0.5 ? mixHex(state.sky[1], '#8ea6d8', 0.45) : mixHex(state.sky[1], '#ffffff', 0.42);
      const cLit = hi;
      const cMid = mixHex(state.sky[1], state.sky[0], 0.32);
      const cLow = mixHex(state.sky[0], state.sky[1], 0.55);
      const drift = t * (1.2 + snap.wind * 1.6);
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        const amount = clamp01(cover * clouds.length - i);
        if (amount <= 0.02) continue;
        const cx = 226 + ((((c.x + drift * c.sp) % 140) + 140 + 140) % 140) - 6;
        const cy = c.y + Math.round(Math.sin(t * 0.22 + c.ph) * 1.5);
        const hw = c.w / 2;
        const hh = c.h / 2;
        for (let dy = -Math.ceil(hh); dy <= Math.ceil(hh); dy++) {
          const yy = cy + dy;
          if (yy < 0 || yy >= SKY_H) continue;
          const v = dy / hh;
          // base plana: abajo se estrecha
          const squeeze = 1 - Math.max(0, v - 0.15) * 0.55;
          for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
            const xx = Math.round(cx + dx);
            if (xx < 0 || xx >= W) continue;
            if (!skyClip[yy * W + xx]) continue;
            const u = dx / (hw * squeeze);
            const d = u * u + (v < 0 ? v * v * 1.4 : v * v * 0.75);
            if (d > 1) continue;
            const dens = (1.05 - d * 0.85) * amount;
            if (bay(xx, yy) > dens) continue;
            ctx.fillStyle = v < -0.25 ? cLit : v < 0.35 ? cMid : cLow;
            ctx.fillRect(xx, yy, 1, 1);
          }
        }
      }
    }
  }

  /* ---------- caché y composición ---------- */
  const cache = new Map();
  const CACHE_MAX = 10;
  let scratch = null;
  let scratch32 = null;

  function getState(hour, epoch, weather) {
    const h = Math.round(hour * 2) / 2;
    const key = h.toFixed(2) + '|' + epoch + '|' + weather;
    if (cache.has(key)) {
      const st = cache.get(key);
      cache.delete(key);
      cache.set(key, st);
      return st;
    }
    const st = buildState(h, epoch, weather);
    cache.set(key, st);
    while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    return st;
  }

  function composite(ctx, a, b, p) {
    if (!b || p >= 1) {
      ctx.drawImage(b ? b.canvas : a.canvas, 0, 0);
      return;
    }
    if (p <= 0) {
      ctx.drawImage(a.canvas, 0, 0);
      return;
    }
    if (!scratch) {
      scratch = ctx.createImageData(W, H);
      scratch32 = new Uint32Array(scratch.data.buffer);
    }
    const A = a.pixels;
    const B = b.pixels;
    const q = smooth(clamp01(p));
    for (let y = 0; y < H; y++) {
      const row = y * W;
      for (let x = 0; x < W; x++) {
        const i = row + x;
        scratch32[i] = bay(x, y) < q ? B[i] : A[i];
      }
    }
    ctx.putImageData(scratch, 0, 0);
  }

  function hourStep(hour) {
    return ((Math.floor(hour) % 24) + 24) % 24;
  }

  R.paletas = {
    init,
    buildState,
    getState,
    blendStates,
    composite,
    drawSky,
    astroPos,
    hourStep,
    skyMask: () => skyClip,
    isReady: () => ready,
    skyColorAt,
    mixHex,
    adjust,
    paramsFor,
    W,
    H,
  };
})();
