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

  /* ---------- ruido y desenfoque de campos (para luz volumétrica) ---------- */
  function hash2(x, y) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi);
    const b = hash2(xi + 1, yi);
    const c = hash2(xi, yi + 1);
    const dd = hash2(xi + 1, yi + 1);
    return lerp(lerp(a, b, u), lerp(c, dd, u), v);
  }
  function fbm2(x, y, oct) {
    let s = 0;
    let a = 0.5;
    let f = 1;
    let n = 0;
    for (let i = 0; i < oct; i++) {
      s += a * vnoise(x * f, y * f);
      n += a;
      a *= 0.5;
      f *= 2.03;
    }
    return s / n;
  }
  const ditherStep = (v, x, y, steps) => {
    if (v <= 0.004) return 0;
    const q = Math.floor(Math.min(1, v) * steps + bay(x, y));
    return Math.max(0, Math.min(steps, q)) / steps;
  };
  /* desenfoque de caja separable (bordes repetidos) para campos W×H */
  function blurField(arr, r) {
    const t = new Float32Array(N);
    const o = new Float32Array(N);
    const inv = 1 / (2 * r + 1);
    for (let y = 0; y < H; y++) {
      const row = y * W;
      let s = 0;
      for (let k = -r; k <= r; k++) s += arr[row + clamp(k, 0, W - 1)];
      for (let x = 0; x < W; x++) {
        t[row + x] = s * inv;
        const xo = x - r < 0 ? 0 : x - r;
        const xi = x + r + 1 > W - 1 ? W - 1 : x + r + 1;
        s += arr[row + xi] - arr[row + xo];
      }
    }
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += t[clamp(k, 0, H - 1) * W + x];
      for (let y = 0; y < H; y++) {
        o[y * W + x] = s * inv;
        const yo = y - r < 0 ? 0 : y - r;
        const yi = y + r + 1 > H - 1 ? H - 1 : y + r + 1;
        s += t[yi * W + x] - t[yo * W + x];
      }
    }
    return o;
  }

  function nightAt(h) {
    if (h >= 20.5 || h < 4.5) return 1;
    if (h >= 18.5 && h < 20.5) return smooth(clamp((h - 18.5) / 2, 0, 1));
    if (h >= 4.5 && h < 6.5) return 1 - smooth(clamp((h - 4.5) / 2, 0, 1));
    return 0;
  }
  function clampByte(v) {
    return v < 0 ? 0 : v > 255 ? 255 : v;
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
    const Lb = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    // no quemar los claros: el impulso de luz actúa sobre los medios tonos y
    // deja intacta la gradación interior de los haces y de la bruma
    const hiSafe = 1 - 0.9 * smoothstep(0.42, 0.88, Lb);
    const lmEff = lm > 1 ? 1 + (lm - 1) * hiSafe : lm;
    toHsl(r, g, b);
    fromHsl(_h + dh, clamp01(_s * sm * 0.92), clamp01(_l * lmEff));
    let rr = _r;
    let rg = _g;
    let rb = _b;
    // tinte de luz en lo luminoso: haz, bruma, destellos, pétalos claros
    const ls = P.lightStr;
    if (ls > 0.01 && Lb > 0.36) {
      const hf = smoothstep(0.36, 0.82, Lb);
      if (hf > 0.002) {
        const k = hf * ls * 0.52;
        const gain = 0.86 + 0.12 * hf;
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
    [0.0, ['#040a1c', '#0a1633', '#1a2c58'], [42, 0.86, 0.58], [30, 0.78, 0.55], [-206, 0.5, 0.62], '#7f9cc8', 0.78],
    [4.4, ['#101a3a', '#2a2a58', '#5a4a74'], [32, 0.9, 0.66], [20, 0.86, 0.64], [-200, 0.56, 0.66], '#9aa8d0', 0.8],
    [5.8, ['#2a3762', '#8a6480', '#f2a484'], [16, 0.92, 0.84], [8, 0.96, 0.86], [-22, 1.0, 0.95], '#ffc8b0', 0.85],
    [6.9, ['#5a76a8', '#d09a9a', '#ffd0a0'], [6, 0.96, 0.96], [2, 1.0, 0.98], [-8, 0.98, 1.04], '#ffdcc0', 0.82],
    [8.6, ['#6fa2c4', '#bcd6cc', '#f4ecc8'], [-2, 1.0, 1.06], [-2, 1.0, 1.08], [0, 0.96, 1.08], '#fff0cc', 0.7],
    [12.0, ['#86c2dc', '#d4ead8', '#fff6d4'], [-4, 1.04, 1.12], [-4, 1.0, 1.14], [-5, 0.9, 1.08], '#fff4cc', 0.55],
    [15.5, ['#9cc8d4', '#e6e4b8', '#ffefc0'], [-2, 1.02, 1.08], [-2, 1.0, 1.1], [-2, 0.96, 1.08], '#ffe8b0', 0.62],
    [17.5, ['#6a6a98', '#d89078', '#ffbe78'], [6, 0.98, 0.96], [2, 1.02, 0.96], [-10, 1.04, 1.04], '#ffc888', 0.78],
    [18.6, ['#3c3f72', '#c86a58', '#ffb060'], [10, 0.95, 0.86], [4, 0.97, 0.84], [-12, 1.04, 1.0], '#ffb877', 0.8],
    [19.6, ['#1c2450', '#5a4268', '#b06a60'], [24, 0.9, 0.72], [12, 0.88, 0.7], [-24, 0.78, 0.8], '#b896a8', 0.72],
    [20.6, ['#060c20', '#0c1836', '#1a2a54'], [42, 0.88, 0.58], [30, 0.8, 0.55], [-206, 0.5, 0.62], '#8094c0', 0.76],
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
  /* campos de luz tomados de la geometría de la escena */
  let fGap = null; // luz difusa alrededor del claro
  let fPool = null; // charcos de sol y manchas de luz sobre el suelo (0..1)
  let fWater = null; // 0 tierra / 1 agua (borde suave)
  let wCX = null; // centro del cauce por fila
  let wHW = null; // media anchura del cauce por fila
  let shafts = null; // geometría de los haces de la escena
  let shaftDx = 0; // inclinación de los haces por fila

  function init(bgCanvas, built) {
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
    /* Campos de luz de la escena (geometría del arroyo): alimentan la
       atmósfera y el rebote de luz de cada estado horario. */
    fGap = new Float32Array(N);
    fPool = new Float32Array(N);
    fWater = new Float32Array(N);
    wCX = built && built.SCX ? built.SCX : null;
    wHW = built && built.SHW ? built.SHW : null;
    shafts = built && built.shafts ? built.shafts : null;
    shaftDx = built && built.beamDx != null ? built.beamDx : 0;
    if (built) {
      const gapAt = built.gapLight || function () { return 0; };
      const sunAt = built.sunPatchAt || function () { return 0; };
      const dapAt = built.dappleAt || function () { return 0; };
      const landAt = built.onLand || function () { return true; };
      for (let y = 0; y < H; y++) {
        const row = y * W;
        for (let x = 0; x < W; x++) {
          const i = row + x;
          if (y < 134) fGap[i] = gapAt(x, y);
          if (y > 104) {
            let wet = 0;
            if (wCX && wHW) {
              const dxw = Math.abs(x - wCX[y]);
              const hw = wHW[y];
              if (hw > 0.5 && dxw <= hw + 5) wet = clamp01((hw - dxw + 1) / Math.max(2, hw * 0.35 + 2));
            }
            fWater[i] = wet;
            if (wet > 0.2 || landAt(x, y, 1)) {
              const sp = sunAt(x, y);
              const dp = dapAt(x, y);
              const pool = Math.max(sp * 1.05, dp * 0.82);
              if (pool > 0.03) {
                const n = 0.72 + 0.5 * fbm2(x * 0.31 + 2.6, y * 0.37 + 5.3, 2);
                fPool[i] = clamp01(pool * n);
              }
            }
          }
        }
      }
    }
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
    /* El sol está pintado en la escena base (un disco compacto en el claro).
       Se borra una sola vez sobre la copia de trabajo: cada fila del disco se
       sustituye por la luz media de esa misma fila fuera del núcleo, con borde
       suave y grano. Así desaparece el astro sin tocar los haces, la bruma ni
       la textura del dosel. */
    const SUNX = 293;
    const SUNY = 8;
    const SRX = 38;
    const SRY = 30;
    for (let y = 0; y < 40; y++) {
      let mr = 0;
      let mg = 0;
      let mb = 0;
      let mn = 0;
      for (let x = 236; x <= 344; x++) {
        const i = y * W + x;
        if (!skyMask[i] || Math.abs(x - SUNX) < 30) continue;
        mr += baseR[i];
        mg += baseG[i];
        mb += baseB[i];
        mn++;
      }
      if (!mn) continue;
      mr /= mn;
      mg /= mn;
      mb /= mn;
      for (let x = 236; x <= 344; x++) {
        const i = y * W + x;
        if (!skyMask[i]) continue;
        const dx = (x - SUNX) / SRX;
        const dy = (y - SUNY) / SRY;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d >= 1) continue;
        const w = smoothstep(1, 0.26, d);
        const grain = ((x * 37 + y * 61) % 5) - 2;
        baseR[i] = Math.round(lerp(baseR[i], mr + grain, w));
        baseG[i] = Math.round(lerp(baseG[i], mg + grain, w));
        baseB[i] = Math.round(lerp(baseB[i], mb + grain, w));
      }
    }

    /* Rodilla de altas luces en el claro: el blanco reventado del fondo se
       comprime hacia un oro pálido. El sol deja de leerse como disco y los
       haces conservan su dibujo porque sólo se toca lo que ya estaba al límite. */
    const SKY_KNEE = 0.72;
    for (let y = 0; y < MASK_YMAX; y++) {
      const vfade = 1 - smoothstep(54, 100, y);
      if (vfade <= 0) continue;
      for (let x = X0; x <= X1; x++) {
        const i = y * W + x;
        const sw = skyW[i];
        if (!sw) continue;
        const L = lumAt(i);
        if (L <= SKY_KNEE) continue;
        const Lc = SKY_KNEE + (L - SKY_KNEE) * 0.42;
        const k = Lc / L;
        const w = (sw / 255) * vfade;
        baseR[i] = Math.round(baseR[i] * (1 + (k - 1) * w));
        baseG[i] = Math.round(baseG[i] * (1 + (k - 1) * w));
        baseB[i] = Math.round(baseB[i] * (1 + (k - 1) * w));
      }
    }

    /* Calma del mantillo: las motas claras de la pintura (flores mínimas,
       puntas de hierba) se comprimen hacia su entorno. La pradera sigue viva
       pero deja de parpadear como un cielo estrellado; el agua no se toca. */
    if (built && built.onLand) {
      const R0 = 3;
      const blurL = new Float32Array(N);
      const tmp = new Float32Array(N);
      for (let y = 0; y < H; y++) {
        const row = y * W;
        let sum = 0;
        for (let k = -R0; k <= R0; k++) sum += lumAt(row + Math.max(0, Math.min(W - 1, k)));
        for (let x = 0; x < W; x++) {
          tmp[row + x] = sum / (R0 * 2 + 1);
          const xo = Math.max(0, x - R0);
          const xi = Math.min(W - 1, x + R0 + 1);
          sum += lumAt(row + xi) - lumAt(row + xo);
        }
      }
      for (let x = 0; x < W; x++) {
        let sum = 0;
        for (let k = -R0; k <= R0; k++) sum += tmp[Math.max(0, Math.min(H - 1, k)) * W + x];
        for (let y = 0; y < H; y++) {
          blurL[y * W + x] = sum / (R0 * 2 + 1);
          const yo = Math.max(0, y - R0);
          const yi = Math.min(H - 1, y + R0 + 1);
          sum += tmp[yi * W + x] - tmp[yo * W + x];
        }
      }
      for (let y = 116; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (!built.onLand(x, y, 1)) continue;
          const i = y * W + x;
          const L = lumAt(i);
          const d = L - blurL[i];
          if (d <= 0.05) continue;
          const w = smoothstep(0.05, 0.22, d);
          const target = blurL[i] + d * 0.48;
          const k = 1 + (target / L - 1) * w;
          baseR[i] = Math.round(baseR[i] * k);
          baseG[i] = Math.round(baseG[i] * k);
          baseB[i] = Math.round(baseB[i] * k);
        }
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
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const cctx = canvas.getContext('2d');
    const img = cctx.createImageData(W, H);
    const d = img.data;
    for (let i = 0; i < N; i++) {
      // la pintura base se gradúa píxel a píxel: los haces, la bruma y el
      // claro del dosel siguen siendo los de la ronda 6, sólo cambia su luz
      gradeRGB(baseR[i], baseG[i], baseB[i], P);
      const o = i * 4;
      d[o] = gr < 0 ? 0 : gr > 255 ? 255 : gr;
      d[o + 1] = gg < 0 ? 0 : gg > 255 ? 255 : gg;
      d[o + 2] = gb < 0 ? 0 : gb > 255 ? 255 : gb;
      d[o + 3] = 255;
    }

    /* ---------- atmósfera y luz del estado ---------- */
    const hMod = ((hour % 24) + 24) % 24;
    const night = nightAt(hMod);
    const day = 1 - night;
    const storm = weather === 'aguacero' ? 1 : weather === 'llovizna' ? 0.4 : 0;
    const fogAmt = weather === 'niebla' ? 1 : 0;
    const coreC = hexToRgb(mixHex(mixHex(P.tint, P.sky[2], 0.16), '#fffdf4', 0.44));
    const hazeC = hexToRgb(mixHex(mixHex(P.sky[2], P.tint, 0.34), '#ffffff', 0.28));
    const bloomC = hexToRgb(mixHex(P.tint, '#ffffff', 0.5));
    const poolC = hexToRgb(mixHex(P.tint, '#fff1bd', 0.42));
    const sheenC = hexToRgb(mixHex(mixHex(P.sky[2], P.tint, 0.34), '#ffffff', 0.44));
    const shaftC = hexToRgb(
      mixHex(mixHex(P.tint, P.sky[2], 0.12 + 0.3 * night), night > 0.5 ? '#e8f0ff' : '#fff6dc', 0.52)
    );

    /* 0) dispersión en el aire a lo largo de los haces: la luz volumétrica
       sigue las vetas pintadas y se posa sobre troncos, bruma y follaje. */
    if (shafts && shafts.length) {
      const [sr0, sg0, sb0] = shaftC;
      const shK = (0.03 + 0.085 * day) * (1 - 0.5 * storm) * (1 - 0.22 * fogAmt);
      for (const b of shafts) {
        for (let y = Math.max(0, b.y0); y <= b.yEnd && y < H; y++) {
          const k = (y - b.y0) / (b.yEnd - b.y0);
          const cx = b.x0 + shaftDx * (y - b.y0);
          const hw = b.w + (y - b.y0) * b.grow;
          if (hw <= 0.2) continue;
          const xa = Math.max(0, Math.floor(cx - hw * 1.9) - 1);
          const xb = Math.min(W - 1, Math.ceil(cx + hw * 1.9) + 1);
          const life = Math.pow(1 - k, 0.74) * clamp((y - b.y0) / b.top + 0.35, 0, 1);
          for (let x = xa; x <= xb; x++) {
            const u0 = (x - cx) / hw;
            const au0 = Math.abs(u0);
            let p = 0;
            if (au0 < 1) {
              const streak = 0.5 + 0.74 * fbm2(u0 * 1.7 + b.seed * 2.3, y * 0.052 + b.seed * 1.9, 2);
              p += Math.pow(1 - au0 * au0, 1.25) * life * streak * b.amp;
            }
            // halo ancho y suave alrededor del haz
            const u1 = (x - cx) / (hw * 1.9);
            const au1 = Math.abs(u1);
            if (au1 < 1) p += Math.pow(1 - au1 * au1, 1.4) * life * 0.34;
            if (p < 0.03) continue;
            const i = y * W + x;
            const q = ditherStep(clamp01(p * shK), x, y, 16);
            if (q <= 0) continue;
            const o = i * 4;
            d[o] = clampByte(d[o] + (sr0 - d[o]) * q);
            d[o + 1] = clampByte(d[o + 1] + (sg0 - d[o + 1]) * q);
            d[o + 2] = clampByte(d[o + 2] + (sb0 - d[o + 2]) * q);
          }
        }
      }
    }

    /* 1) resplandor difuso tras el claro: ancho, rasgado por vetas de follaje
       y sin forma de disco; devuelve al claro la profundidad que tenía la
       pintura antes de borrar el astro. */
    if (skyW) {
      const [cr, cg, cb] = coreC;
      const [hr, hg, hb] = hazeC;
      for (let y = 0; y < 116; y++) {
        const vfade = 1 - smoothstep(54, 112, y);
        for (let x = 230; x <= 346; x++) {
          const i = y * W + x;
          const sw = skyW[i];
          if (!sw) continue;
          const s = sw / 255;
          const o = i * 4;
          const dxc = (x - 287) / 46;
          const dyc = (y - 24) / 44;
          const rad = Math.exp(-(dxc * dxc + dyc * dyc));
          if (rad > 0.012) {
            const vein = 0.52 + 0.72 * fbm2(x * 0.115 + 1.7, y * 0.045 + 3.3, 2);
            const fan = 0.72 + 0.28 * Math.sin((x - 287) * 0.19 + y * 0.05 + 1.2);
            const core = rad * vein * fan * vfade * s * (0.27 + 0.12 * day);
            const wCore = ditherStep(core, x, y, 22);
            if (wCore > 0) {
              d[o] = clampByte(d[o] + (cr - d[o]) * wCore);
              d[o + 1] = clampByte(d[o + 1] + (cg - d[o + 1]) * wCore);
              d[o + 2] = clampByte(d[o + 2] + (cb - d[o + 2]) * wCore);
            }
          }
          const hz = smoothstep(26, 80, y) * (1 - smoothstep(92, 112, y));
          if (hz > 0.012) {
            const wHz = ditherStep(hz * s * vfade * (0.11 + 0.05 * (1 - day)), x, y, 16);
            if (wHz > 0) {
              d[o] = clampByte(d[o] + (hr - d[o]) * wHz);
              d[o + 1] = clampByte(d[o + 1] + (hg - d[o + 1]) * wHz);
              d[o + 2] = clampByte(d[o + 2] + (hb - d[o + 2]) * wHz);
            }
          }
        }
      }
    }

    /* 2) halación: lo muy luminoso (claro, haces, destellos del agua) derrama
       luz teñida sobre lo que lo rodea; tres radios de dispersión tramados. */
    {
      const hl = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const o = i * 4;
        const L = (d[o] * 0.299 + d[o + 1] * 0.587 + d[o + 2] * 0.114) / 255;
        const e = L - 0.6;
        if (e > 0) hl[i] = e * e;
      }
      const b5 = blurField(hl, 5);
      const b13 = blurField(hl, 13);
      const b27 = blurField(hl, 27);
      const [br, bgc, bb] = bloomC;
      const gain = (0.46 + 0.16 * day) * (1 - 0.3 * storm);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          const bl = (b5[i] * 0.42 + b13[i] * 0.37 + b27[i] * 0.21) * 3.1;
          if (bl < 0.012) continue;
          const wB = ditherStep(clamp01(bl) * gain, x, y, 20);
          if (wB <= 0) continue;
          const o = i * 4;
          d[o] = clampByte(d[o] + (br - d[o]) * wB);
          d[o + 1] = clampByte(d[o + 1] + (bgc - d[o + 1]) * wB);
          d[o + 2] = clampByte(d[o + 2] + (bb - d[o + 2]) * wB);
        }
      }
    }

    /* 3) luz rebotada en los charcos de sol y el mantillo iluminado */
    if (fPool) {
      const [pr, pg, pb] = poolC;
      const sunK = 1 - 0.6 * storm - 0.42 * fogAmt;
      for (let y = 108; y < H; y++) {
        const row = y * W;
        for (let x = 0; x < W; x++) {
          const i = row + x;
          const p = fPool[i];
          if (p < 0.05) continue;
          const wet = fWater[i];
          const wP = p * (1 - 0.3 * wet) * (0.26 * day * sunK + 0.03);
          const w = ditherStep(clamp01(wP), x, y, 16);
          if (w <= 0) continue;
          const o = i * 4;
          d[o] = clampByte(d[o] + (pr - d[o]) * w);
          d[o + 1] = clampByte(d[o + 1] + (pg - d[o + 1]) * w);
          d[o + 2] = clampByte(d[o + 2] + (pb - d[o + 2]) * w);
        }
      }
    }

    /* 4) reflejo del claro y del cielo sobre el agua quieta: brillo rasante y
       una columna de luz que sigue el cauce */
    if (fWater && wCX && wHW) {
      const [sr, sg, sb] = sheenC;
      for (let y = 110; y < H; y++) {
        const row = y * W;
        const cxw = wCX[y] + 5;
        const hwW = wHW[y] * 0.55 + 5;
        const colY = smoothstep(114, 128, y) * (1 - smoothstep(168, 194, y));
        const fres = 0.45 + 0.55 * (1 - smoothstep(114, 186, y));
        for (let x = 0; x < W; x++) {
          const i = row + x;
          const wtr = fWater[i];
          if (wtr < 0.05) continue;
          const rip = 0.6 + 0.4 * vnoise(x * 0.33 + 4.1, y * 0.9 + 1.7);
          const dxw = (x - cxw) / hwW;
          const col = Math.exp(-(dxw * dxw)) * colY;
          const wSky = wtr * rip * (0.06 + 0.035 * day) * fres;
          const wCol = wtr * col * rip * (0.22 * day * (1 - 0.45 * storm) + 0.12 * (1 - day));
          const w = ditherStep(clamp01(wSky + wCol), x, y, 20);
          if (w <= 0) continue;
          const o = i * 4;
          d[o] = clampByte(d[o] + (sr - d[o]) * w);
          d[o + 1] = clampByte(d[o + 1] + (sg - d[o + 1]) * w);
          d[o + 2] = clampByte(d[o + 2] + (sb - d[o + 2]) * w);
        }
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

  /* ---------- atmósfera del claro ----------
     El sol y la luna no se dibujan: el claro es la propia pintura base
     graduada, con sus haces y su bruma. Aquí sólo queda la vida del cielo:
     unas estrellas tenues de noche y el arcoíris de remanso con llovizna. */
  function drawSky(ctx, state, snap, t) {
    if (!state) return;
    const M = state.map || ((c) => c);
    const night = snap.night;
    // estrellas: escasas, de un píxel, sin cruces ni halos
    if (night > 0.14) {
      const a0 = clamp01((night - 0.14) / 0.5);
      for (let i = 0; i < stars.length; i++) {
        if (i % 2) continue;
        const s = stars[i];
        const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
        const a = a0 * (0.22 + 0.5 * tw);
        if (bay(s.x, s.y) > a) continue;
        ctx.fillStyle = M(s.big ? '#e6eeff' : '#b8c6e6');
        ctx.fillRect(s.x, s.y, 1, 1);
      }
    }
    // arcoíris tenue de remanso con lluvia fina
    if (snap.rainbow > 0.02) {
      const cx = 281;
      const cy = 104;
      const cols = ['#e8a0b8', '#f2d8a0', '#a8d8b0'].map(M);
      for (let r = 0; r < 3; r++) {
        const rad = 40 + r * 3;
        for (let a = Math.PI * 1.04; a < Math.PI * 1.96; a += 0.016) {
          const x = Math.round(cx + Math.cos(a) * rad);
          const y = Math.round(cy + Math.sin(a) * rad);
          if (x < 0 || x >= W || y < 0 || y >= H) continue;
          if (!skyClip[y * W + x]) continue;
          if (bay(x, y) > snap.rainbow * 0.5) continue;
          ctx.fillStyle = cols[r];
          ctx.fillRect(x, y, 1, 1);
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
