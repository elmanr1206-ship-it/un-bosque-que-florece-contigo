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
  const CLIP_T = 110; // umbral de peso (0..255) para dibujar estrellas/nubes/arcoíris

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
    let dh = p0[0] + (p1[0] - p0[0]) * f;
    let sm = p0[1] + (p1[1] - p0[1]) * f;
    const lm = p0[2] + (p1[2] - p0[2]) * f;
    const Lb = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    // no quemar los claros: el impulso de luz actúa sobre los medios tonos y
    // deja intacta la gradación interior de los haces y de la bruma
    const hiSafe = 1 - 0.9 * smoothstep(0.42, 0.88, Lb);
    const lmEff = lm > 1 ? 1 + (lm - 1) * hiSafe : lm;
    toHsl(r, g, b);
    /* r9 · follaje bajo luz cálida: un verde no debe virar a cian eléctrico
       cuando la clave empuja el tono hacia el frío; se lleva a oliva templado.
       Y de noche los azules medios no se saturan de más (Purkinje). */
    if (dh < -40 && _h > 55 && _h < 175 && _s > 0.08) {
      const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
      if (chroma > 0.11 && _l < 0.86) {
        dh = 32;
        sm = Math.min(sm, 0.94);
      }
    }
    const nt = P.night != null ? P.night : 0;
    if (nt > 0.2 && _h > 182 && _h < 262 && _s > 0.12) {
      dh *= 1 - 0.86 * nt;
    }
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
    /* r10 · día nostálgico: mate de película vieja (color lavado, negros
       levantados y luces sin estallido). Sólo con luz diurna plena. */
    const sf = P.soft || 0;
    if (sf > 0.001) {
      const Lm = rr * 0.299 + rg * 0.587 + rb * 0.114;
      const ds = 1 - 0.12 * sf;
      rr = (Lm + (rr - Lm) * ds) * (1 - 0.055 * sf) + 7 * sf;
      rg = (Lm + (rg - Lm) * ds) * (1 - 0.055 * sf) + 7 * sf;
      rb = (Lm + (rb - Lm) * ds) * (1 - 0.055 * sf) + 7 * sf;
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
    [8.6, ['#7799b4', '#b3c6bc', '#e2d8ba'], [0, 0.94, 0.97], [0, 0.92, 0.97], [3, 0.9, 0.97], '#f0dfc0', 0.42],
    [12.0, ['#88aec4', '#c1d0c2', '#eadabc'], [-2, 0.96, 0.98], [-2, 0.93, 0.98], [-1, 0.9, 0.96], '#f2e2c2', 0.34],
    [15.5, ['#93b1bb', '#d2cdae', '#ecd7b2'], [0, 0.94, 0.96], [0, 0.92, 0.96], [1, 0.9, 0.95], '#efd8ae', 0.38],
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
    const hh = ((hour % 24) + 24) % 24;
    let Kc = K.cool;
    let Kn = K.neutral;
    let Kw = K.warm;
    let Kls = K.lightStr;
    if (refArt) {
      // La pintura de referencia ya trae su propia luz de mediodía: en horas
      // centrales despejadas se conserva casi intacta y sólo la tarde, la
      // noche, la época y el clima la gradúan de verdad.
      const calm = smoothstep(7.2, 9.0, hh) * (1 - smoothstep(15.6, 17.2, hh));
      const keep = 1 - 0.84 * calm;
      const toward = (c) => [c[0] * keep, 1 + (c[1] - 1) * keep, 1 + (c[2] - 1) * keep];
      Kc = toward(K.cool);
      Kn = toward(K.neutral);
      Kw = toward(K.warm);
      Kls = K.lightStr * (1 - 0.74 * calm);
    }
    const comb = (base, e, c) => [
      base[0] + e[0] + c[0],
      base[1] * e[1] * c[1],
      base[2] * e[2] * c[2],
    ];
    const cool = comb(Kc, E.cool, C.cool);
    const neutral = comb(Kn, E.neutral, C.neutral);
    const warm = comb(Kw, E.warm, C.warm);
    const skySat = E.skySat * C.skySat;
    const skyLm = E.skyLm * C.skyLm;
    const sky = K.sky.map((c) => adjust(c, 0, skySat, skyLm));
    let tint = K.light;
    if (E.tintAmt > 0) tint = mixHex(tint, E.tint, E.tintAmt);
    if (C.tintAmt > 0) tint = mixHex(tint, C.tint, C.tintAmt);
    const lightStr = clamp(Kls + E.light + C.light, 0, 1);
    const soft = refArt ? 0 : smoothstep(7.2, 9.0, hh) * (1 - smoothstep(15.6, 17.2, hh));
    return { cool, neutral, warm, sky, tint, lightStr, tintRgb: hexToRgb(tint), night: nightAt(hour), soft };
  }

    /* ---------- estado ---------- */
  let baseR = null;
  let baseG = null;
  let baseB = null;
  let skyMask = null; // región del claro (flood-fill)
  let skyW = null; // peso 0..255 del cielo sobre la pintura base
  let skyClip = null; // máscara dura (0/1) para estrellas/nubes/arcoíris
  /* r10 · cielo del claro: nueve tonos calibrados de cenit a horizonte
     (sin sol ni halo visibles; la luz vive sólo en la rampa). Todo se tramará
     con Bayer. */
  const SKY_BANDS = ['#7fa6c2', '#96b8c9', '#aec6c6', '#c2d0c0', '#d2d4b8', '#dfd3ac', '#e7d2a6', '#ead5ab', '#ecdcb9'];
  /* r10 · nubes: rampas de cinco tonos (panza → cresta) para despejado,
     lluvia y niebla; de noche la nube toma su propia luz fría con cresta
     malva, sin pasar por el tinte del bosque. */
  const CLOUD_RAMPS = {
    clear: {
      day: ['#93a69a', '#b0bfae', '#cccdb8', '#dfdbc2', '#ece4cc'],
      night: [[77, 85, 120], [95, 104, 138], [117, 127, 160], [144, 150, 176], [178, 168, 186]],
    },
    rain: {
      day: ['#76858f', '#8d9ba7', '#a6b3bd', '#c0cad0', '#dbe1e1'],
      night: [[52, 59, 84], [68, 76, 101], [88, 97, 120], [111, 118, 140], [140, 144, 160]],
    },
    fog: {
      day: ['#b4c0c0', '#c9d2cf', '#dde2dc', '#ebece6', '#f5f5ec'],
      night: [[58, 65, 86], [72, 80, 104], [91, 99, 121], [113, 120, 139], [138, 143, 157]],
    },
  };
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
  let refArt = false; // base pintada de la referencia (sin repintar el cielo)

  function init(bgCanvas, built) {
    refArt = !!(built && built.ref);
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
    const X0 = refArt ? 250 : 230;
    const X1 = refArt ? 316 : 342;
    const TH = refArt ? 0.62 : 0.54;
    const YMAX = refArt ? 108 : MASK_YMAX;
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
      if (y < YMAX - 1) {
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
    for (let y = 0; y < YMAX + 2 && y < H; y++) {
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
    if (!refArt) {
    /* Cielo del claro (r10): se repinta la abertura con la rampa dithered de
       nueve tonos, sin disco ni halo solar: el sol no se ve, la luz queda
       sólo en el degradado (azul arriba, crema en el horizonte). Las ramas y
       la silueta del dosel permanecen porque sólo se pinta donde skyW > 0,
       con peso suave en los bordes. */
    const bands = SKY_BANDS.map(hexToRgb);
    const nB = bands.length - 1;
    for (let y = 0; y < 116; y++) {
      const f = clamp01(y / 102) * nB;
      const bi = Math.floor(f);
      const frac = f - bi;
      for (let x = X0; x <= X1 + 4 && x < W; x++) {
        const i = y * W + x;
        const sw = skyW[i];
        if (!sw) continue;
        let rr;
        let rg;
        let rb;
        if (bi >= nB) {
          rr = bands[nB][0];
          rg = bands[nB][1];
          rb = bands[nB][2];
        } else {
          const c = bay(x, y) < frac ? bands[bi + 1] : bands[bi];
          rr = c[0];
          rg = c[1];
          rb = c[2];
        }
        const k = smoothstep(0, 0.92, sw / 255);
        baseR[i] = Math.round(clampByte(baseR[i] * (1 - k) + rr * k));
        baseG[i] = Math.round(clampByte(baseG[i] * (1 - k) + rg * k));
        baseB[i] = Math.round(clampByte(baseB[i] * (1 - k) + rb * k));
      }
    }

    /* Calma de la pintura (r9): las motas claras de 1×1 (líquenes sueltos,
       puntas de hierba, destellos aislados en el mantillo) se comprimen
       hacia su entorno sin borrar su dibujo. Se aplica a todo lo que no es
       cielo (skyW < 60), agua incluida, con radio 3. En entornos oscuros
       (troncos, penumbra, blurL < 0.3) la compresión es casi total porque
       allí un punto pálido de 1×1 no es un detalle sino ruido; sobre
       pradera, flores o agua se conserva el 42 % para no apagar el dibujo. */
    {
      const R0 = 3;
      const L0 = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        L0[i] = (baseR[i] * 0.299 + baseG[i] * 0.587 + baseB[i] * 0.114) / 255;
      }
      const blurL = blurField(L0, R0);
      for (let i = 0; i < N; i++) {
        if (skyW[i] >= 60) continue;
        const L = L0[i];
        const d = L - blurL[i];
        if (d <= 0.045) continue;
        const w = smoothstep(0.045, 0.16, d);
        if (w <= 0.001) continue;
        const darkK = 1 - smoothstep(0.1, 0.3, blurL[i]);
        const target = blurL[i] + d * (0.42 - 0.34 * darkK);
        const k = 1 + (target / Math.max(L, 1e-4) - 1) * w;
        baseR[i] = Math.round(clampByte(baseR[i] * k));
        baseG[i] = Math.round(clampByte(baseG[i] * k));
        baseB[i] = Math.round(clampByte(baseB[i] * k));
      }
    }
    } // fin de la preparación propia de la pintura antigua (no para la referencia)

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
    /* nubes r10: cúmulos de varios lóbulos (corona, hombros y base plana)
       que cruzan el claro despacio. `x` es la posición deseada en t = 4.2
       (el cuadro fijo); la fase se calcula para que la deriva los tome desde
       ahí. El ciclo mide 300 px entre x = 110 y 410: al cruzar los bordes la
       nube queda siempre fuera del claro (x 244..316), así el salto no se ve.
       Primero los bancos lejanos (sólo salen con lluvia), la banda baja, los
       cúmulos de reserva y el grupo protagonista de cuatro. */
    const cr = rng(0xc10d5);
    const SPAN = 300;
    const LEFT = 110;
    const T0 = 4.2;
    const makeCloud = (x, y, w, h, crown, baseRow, opts) => {
      const lobes = [];
      const nb = baseRow || Math.max(3, Math.round(w / (h * 0.95)));
      for (let i = 0; i < nb; i++) {
        const u = nb === 1 ? 0 : i / (nb - 1) - 0.5;
        const lr = h * (0.34 + cr() * 0.05);
        const lx = u * w * 0.58;
        const ly = h * (0.05 + Math.abs(u) * 0.1) + (cr() - 0.5) * h * 0.04;
        lobes.push([lx, ly, lr]);
      }
      for (let i = 0; i < crown; i++) {
        const u = crown === 1 ? 0 : i / (crown - 1) - 0.5;
        const peak = Math.max(0, 1 - Math.abs(u) * 1.05);
        const lr = h * (0.31 + cr() * 0.07) * (0.83 + 0.32 * peak);
        const lx = u * w * 0.52 + (cr() - 0.5) * w * 0.07;
        const ly = -h * (0.05 + 0.3 * peak) + (cr() - 0.5) * h * 0.05;
        lobes.push([lx, ly, lr]);
      }
      let xMax = 0;
      let yTop = 0;
      for (let i = 0; i < lobes.length; i++) {
        const L = lobes[i];
        xMax = Math.max(xMax, Math.abs(L[0]) + L[2]);
        yTop = Math.min(yTop, L[1] - L[2]);
      }
      const baseY = h * 0.33;
      const sp = (opts && opts.sp) || 1.8;
      const p0 = ((((x - LEFT) / SPAN - (T0 * sp) / SPAN) % 1) + 1) % 1;
      return Object.assign(
        {
          y,
          lobes,
          rx: Math.ceil(xMax + 2),
          ry: Math.ceil(Math.max(baseY, -yTop) + 2),
          yTop,
          baseY,
          sp,
          p0,
          ph: cr() * Math.PI * 2,
        },
        opts || {}
      );
    };
    clouds = [
      makeCloud(286, 26, 94, 42, 3, 5, { bank: true, a: 0.96, sp: 2.3, dim: 0.06 }),
      makeCloud(298, 53, 80, 25, 2, 4, { bank: true, a: 0.9, sp: 3.0, dim: 0.1 }),
      makeCloud(286, 72, 98, 16, 0, 8, { a: 0.58, sp: 1.6, dim: 0.14 }),
      makeCloud(360, 24, 40, 22, 3, 3, { a: 0.88, sp: 1.9, dim: 0.16 }),
      makeCloud(266, 14, 48, 14, 0, 5, { a: 0.95, sp: 1.8, dim: 0.04 }),
      makeCloud(178, 34, 44, 26, 3, 4, { a: 0.93, sp: 1.85, dim: 0.08 }),
      makeCloud(294, 42, 64, 36, 3, 4, { a: 1, sp: 1.8, dim: 0 }),
      makeCloud(262, 54, 34, 16, 2, 4, { a: 0.88, sp: 1.75, dim: 0.22 }),
    ];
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
    const coreC = hexToRgb(mixHex(mixHex(P.tint, P.sky[1], 0.34), '#f3e6cc', 0.34));
    const hazeC = hexToRgb(mixHex(mixHex(P.sky[1], P.tint, 0.34), '#e9e4d6', 0.22));
    const bloomC = hexToRgb(mixHex(P.tint, '#f3e4c8', 0.46));
    const poolC = hexToRgb(mixHex(P.tint, '#eed9a8', 0.42));
    const shaftC = hexToRgb(
      mixHex(mixHex(P.tint, P.sky[2], 0.12 + 0.3 * night), night > 0.5 ? '#e8f0ff' : '#f2e4c4', 0.52)
    );
    /* r9 · agua: tres tonos de reflejo derivados del cielo del momento
       (sombra azul grisácea, turquesa de transición, celeste de cresta) y
       un tono crema cálido que sólo se posa donde el haz toca el cauce. */
    const wLowC = hexToRgb(mixHex(P.sky[0], '#16323f', 0.55 + 0.12 * night));
    const wMidC = hexToRgb(mixHex(P.sky[0], '#5aa39c', 0.5));
    const wHiC = hexToRgb(mixHex(P.sky[0], '#cfe2d8', 0.62));
    const cremaC = hexToRgb(mixHex(mixHex(P.sky[2], P.tint, 0.5), '#e5d2a0', 0.45));

    /* r9 · perspectiva atmosférica del bosque izquierdo en tres planos:
       lejanía (masas medias hacia el claro) lavada hacia la bruma fría;
       plano medio con un velo leve; primer plano oscuro más profundo y
       saturado. Agua, cielo y pradera abierta quedan fuera. */
    if (skyW && fWater) {
      const hazeA = hexToRgb(mixHex(P.sky[1], '#cfe2e0', 0.34 + 0.12 * day));
      const [har, hag, hab] = hazeA;
      for (let y = 20; y < H; y++) {
        const ry = smoothstep(20, 58, y) * (1 - smoothstep(128, 176, y));
        const nearRow = smoothstep(26, 70, y);
        const row = y * W;
        for (let x = 0; x < 238; x++) {
          const i = row + x;
          if (fWater[i] > 0.08 || skyW[i] > 40) continue;
          const o = i * 4;
          const r0 = d[o];
          const g0 = d[o + 1];
          const b0 = d[o + 2];
          const L = (r0 * 0.299 + g0 * 0.587 + b0 * 0.114) / 255;
          const band = ry * (1 - smoothstep(190, 238, x));
          if (band > 0.01) {
            const far = smoothstep(0.22, 0.36, L) * (1 - smoothstep(0.6, 0.82, L));
            const farW = far * band * (refArt ? 0.05 + 0.06 * night : 0.3 + 0.1 * day);
            if (farW > 0.004) {
              d[o] = clampByte(r0 + (har - r0) * farW);
              d[o + 1] = clampByte(g0 + (hag - g0) * farW);
              d[o + 2] = clampByte(b0 + (hab - b0) * farW);
              continue;
            }
            const mid = smoothstep(0.11, 0.19, L) * (1 - smoothstep(0.24, 0.34, L));
            const midW = mid * band * (refArt ? 0.03 : 0.12);
            if (midW > 0.004) {
              d[o] = clampByte(r0 + (har - r0) * midW);
              d[o + 1] = clampByte(g0 + (hag - g0) * midW);
              d[o + 2] = clampByte(b0 + (hab - b0) * midW);
              continue;
            }
          }
          const near = (1 - smoothstep(0.06, 0.17, L)) * nearRow * (refArt ? 0.22 : 1);
          if (near > 0.01) {
            const l255 = L * 255;
            const k = 1 - 0.11 * near;
            d[o] = clampByte((l255 + (r0 - l255) * 1.08) * k);
            d[o + 1] = clampByte((l255 + (g0 - l255) * 1.08) * k);
            d[o + 2] = clampByte((l255 + (b0 - l255) * 1.08) * k);
          }
        }
      }
    }

    /* 0) dispersión en el aire a lo largo de los haces: la luz volumétrica
       sigue las vetas pintadas y se posa sobre troncos, bruma y follaje. */
    if (shafts && shafts.length && !refArt) {
      const [sr0, sg0, sb0] = shaftC;
      const shK = (0.03 + 0.052 * day) * (1 - 0.5 * storm) * (1 - 0.22 * fogAmt);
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
            // el agua recibe su luz por franjas (overlay 4): aquí sólo un resto
            const wAt = fWater && fWater[i] > 0.22 ? 0.35 : 1;
            const q = ditherStep(clamp01(p * shK * wAt), x, y, 16);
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
       pintura antes de tapar el sol. */
    if (skyW) {
      const [cr, cg, cb] = coreC;
      const [hr, hg, hb] = hazeC;
      const skyRefK = refArt ? 0.05 + 0.32 * night : 1;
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
            const core = rad * vein * fan * vfade * s * (0.09 + 0.055 * day) * skyRefK;
            const wCore = ditherStep(core, x, y, 22);
            if (wCore > 0) {
              d[o] = clampByte(d[o] + (cr - d[o]) * wCore);
              d[o + 1] = clampByte(d[o + 1] + (cg - d[o + 1]) * wCore);
              d[o + 2] = clampByte(d[o + 2] + (cb - d[o + 2]) * wCore);
            }
          }
          const hz = smoothstep(26, 80, y) * (1 - smoothstep(92, 112, y));
          if (hz > 0.012) {
            const wHz = ditherStep(hz * s * vfade * (0.04 + 0.025 * (1 - day)) * skyRefK, x, y, 16);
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
        const e = L - 0.66;
        // el cielo ya tiene su propio resplandor tramado: no se duplica aquí
        if (e > 0 && !(skyW && skyW[i] > 50)) hl[i] = e * e;
      }
      const b5 = blurField(hl, 5);
      const b13 = blurField(hl, 13);
      const b27 = blurField(hl, 27);
      const [br, bgc, bb] = bloomC;
      const gain = (0.24 + 0.10 * day) * (1 - 0.3 * storm) * (refArt ? 0.18 + 0.25 * night : 1);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          const bl = (b5[i] * 0.42 + b13[i] * 0.37 + b27[i] * 0.21) * 2.7;
          if (bl < 0.012) continue;
          // el agua ya lleva su reflejo por franjas: menos halación tramada
          const wAt = fWater && fWater[i] > 0.22 ? 0.3 : 1;
          const wB = ditherStep(clamp01(bl) * gain * wAt, x, y, 20);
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
          // el agua ya no recibe crema aquí: su reflejo va por franjas (r9)
          if (fWater[i] > 0.22) continue;
          const wP = p * (0.17 * day * sunK + 0.03) * (refArt ? 0.18 : 1);
          const w = ditherStep(clamp01(wP), x, y, 16);
          if (w <= 0) continue;
          const o = i * 4;
          d[o] = clampByte(d[o] + (pr - d[o]) * w);
          d[o + 1] = clampByte(d[o + 1] + (pg - d[o + 1]) * w);
          d[o + 2] = clampByte(d[o + 2] + (pb - d[o + 2]) * w);
        }
      }
    }

    /* 4) reflejo del cielo sobre el agua (r9): el cauce ya trae sus franjas
       horizontales pintadas; aquí se tiñe el agua por bandas anchas y se
       posan cintas de reflejo alargadas en x (sin trama por píxel), con
       tres tonos (sombra, turquesa, celeste) y crema sólo bajo el haz. */
    if (fWater && wCX && wHW) {
      const [lr, lg, lb] = wLowC;
      const [mr, mg, mb] = wMidC;
      const [hr, hg, hb] = wHiC;
      const [cr, cg, cb] = cremaC;
      const refWaterK = refArt ? 0.3 + 0.34 * night : 1;
      for (let y = 108; y < H; y++) {
        const row = y * W;
        const cxw = wCX[y];
        const hwW = wHW[y];
        if (!(hwW > 1)) continue;
        const colY = smoothstep(112, 126, y) * (1 - smoothstep(176, 200, y));
        if (colY <= 0.002) continue;
        const fres = 0.55 + 0.45 * (1 - smoothstep(116, 188, y));
        const dayK = 0.32 + 0.68 * day;
        const stepY = y * 0.88;
        for (let x = 0; x < W; x++) {
          const i = row + x;
          const wtr = fWater[i];
          if (wtr < 0.06) continue;
          const u = (x - cxw) / Math.max(1, hwW);
          const au = u < 0 ? -u : u;
          if (au > 1.02) continue;
          const col = 1 - 0.5 * au * au;
          const o = i * 4;
          // 4a · tinte de fondo: el agua toma la temperatura del cielo
          const shW = 0.2 * colY * fres * col * (0.7 + 0.3 * wtr) * refWaterK;
          d[o] = clampByte(d[o] + (lr - d[o]) * shW);
          d[o + 1] = clampByte(d[o + 1] + (lg - d[o + 1]) * shW);
          d[o + 2] = clampByte(d[o + 2] + (lb - d[o + 2]) * shW);
          // oleaje: franjas horizontales de ~7 px que ondulan despacio en x
          const ph = stepY + 1.5 * vnoise(x * 0.032 + 2.4, y * 0.09 + 1.7);
          const crest = 0.5 + 0.5 * Math.sin(ph);
          // tramos: ruido estirado en x (~10 px de largo, ~2 px de alto)
          const seg = vnoise(x * 0.09 + 5.1, y * 0.44 + 3.3);
          const amp = smoothstep(0.3, 0.58, vnoise(x * 0.05 + 8.2, y * 0.16 + 6.4));
          // 4b · cinta turquesa en los senos altos de la ola
          const r1 = smoothstep(0.56, 0.82, crest) * amp * colY * fres * col * dayK;
          if (r1 > 0.004) {
            const a = r1 * 0.34 * refWaterK;
            d[o] = clampByte(d[o] + (mr - d[o]) * a);
            d[o + 1] = clampByte(d[o + 1] + (mg - d[o + 1]) * a);
            d[o + 2] = clampByte(d[o + 2] + (mb - d[o + 2]) * a);
          }
          // 4c · celeste en las crestas, cortadas en tramos por seg
          const r2 = smoothstep(0.82, 0.97, crest) * smoothstep(0.4, 0.68, seg) * colY * fres * col * dayK;
          if (r2 > 0.004) {
            const a = r2 * 0.26 * refWaterK;
            d[o] = clampByte(d[o] + (hr - d[o]) * a);
            d[o + 1] = clampByte(d[o + 1] + (hg - d[o + 1]) * a);
            d[o + 2] = clampByte(d[o + 2] + (hb - d[o + 2]) * a);
          }
          // 4d · crema cálida sólo donde el haz del sol alcanza el cauce
          const beam = clamp01(fPool[i] * 1.45);
          if (beam > 0.04) {
            const crc = 0.5 + 0.5 * Math.sin(y * 1.06 + 0.38 + 1.6 * vnoise(x * 0.04 + 7.3, y * 0.12 + 4.1));
            const brk = smoothstep(0.38, 0.62, vnoise(x * 0.1 + 1.8, y * 0.46 + 6.1));
            const r3 = smoothstep(0.52, 0.84, crc) * brk * beam * colY * fres * col * (0.14 + 0.86 * day);
            if (r3 > 0.004) {
              const a = r3 * 0.28 * refWaterK;
              d[o] = clampByte(d[o] + (cr - d[o]) * a);
              d[o + 1] = clampByte(d[o + 1] + (cg - d[o + 1]) * a);
              d[o + 2] = clampByte(d[o + 2] + (cb - d[o + 2]) * a);
            }
          }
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
      night: lerp(A.night || 0, B.night || 0, q),
      soft: lerp(A.soft || 0, B.soft || 0, q),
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
      night: P ? P.night : lerp(a.night || 0, b.night || 0, q),
      soft: P ? P.soft : lerp(a.soft || 0, b.soft || 0, q),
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
     La luz ya vive en la pintura base (rampa dithered del cielo, sin sol ni
     halo). Encima, esta capa pone la vida del cielo: estrellas pares, nubes
     de cúmulos con luz cenital y panza en sombra (crema de día, malva de
     noche, gris con lluvia o niebla) y el arcoíris tenue de remanso con
     llovizna. Todo se recorta con skyClip. */
  function drawSky(ctx, state, snap, t) {
    if (!state) return;
    const M = state.map || ((c) => c);
    const night = snap.night;
    const rain = snap.rain || 0;
    const fog = snap.fog || 0;
    const clip = skyClip;
    const inSky = (x, y) => {
      if (x < 0 || x >= W || y < 0 || y >= H) return false;
      return !clip || clip[y * W + x] === 1;
    };

    /* r9: de noche estrellas y nubes llevan luz propia. El mapa de paleta
       (M) las oscurecía o viraba a lavanda por debajo del cielo; se mezcla
       desde ese color mapeado para conservar el crepúsculo. */
    const nk = smoothstep(0.55, 0.95, night);
    const mixCss = (a, b, t) =>
      'rgb(' +
      Math.round(lerp(a[0], b[0], t)) + ',' +
      Math.round(lerp(a[1], b[1], t)) + ',' +
      Math.round(lerp(a[2], b[2], t)) + ')';
    const skyNight = (hex, r, g, b) => mixCss(hexToRgb(M(hex)), [r, g, b], nk);

    // estrellas: pares tenues, de un píxel, sin cruces ni halos
    if (night > 0.14) {
      const a0 = clamp01((night - 0.14) / 0.5);
      const starDim = skyNight('#b8c6e6', 190, 202, 220);
      const starBig = skyNight('#e6eeff', 245, 247, 252);
      for (let i = 0; i < stars.length; i++) {
        if (i % 2) continue;
        const s = stars[i];
        const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
        const a = a0 * (0.22 + 0.5 * tw) * (1 - 0.55 * rain) * (1 - 0.5 * fog);
        if (bay(s.x, s.y) > a) continue;
        if (!inSky(s.x, s.y)) continue;
        ctx.fillStyle = s.big ? starBig : starDim;
        ctx.fillRect(s.x, s.y, 1, 1);
      }
    }

    // nubes r10: cúmulos de cuerpo tramado en el borde, luz cenital y panza
    // en sombra, en rampa de cinco tonos según clima y hora. Ya no hay sol ni
    // luna visibles; ellas eran el astro y el disco que aquí se dibujaban.
    // Con la pintura de referencia (refArt) la apertura ya trae su propio
    // cielo pintado: no se le superponen nubes procedurales.
    if (clouds.length && !refArt) {
      const rainK = clamp01((rain - 0.12) / 0.4);
      const fogK = clamp01((fog - 0.15) / 0.5);
      const ramp = rainK > 0.5 ? CLOUD_RAMPS.rain : fogK > 0.4 ? CLOUD_RAMPS.fog : CLOUD_RAMPS.clear;
      const cols = ramp.day.map((hex, i) => skyNight(hex, ramp.night[i][0], ramp.night[i][1], ramp.night[i][2]));
      const nT = cols.length - 1;
      const bankAmt = clamp01(rainK * 1.1 + fogK * 0.3);
      const softW = 1 - 0.3 * fogK;
      const CYCLE = 300;
      const LEFT = 110;
      for (let ci = 0; ci < clouds.length; ci++) {
        const c = clouds[ci];
        let a = c.a;
        if (c.bank) {
          a *= bankAmt;
          if (a < 0.04) continue;
        } else {
          a *= softW;
        }
        const ph = (((c.p0 + (t * c.sp) / CYCLE) % 1) + 1) % 1;
        const cx = LEFT + ph * CYCLE;
        if (cx - c.rx > 316 || cx + c.rx < 244) continue; // fuera del claro
        const cy = c.y + Math.round(Math.sin(t * 0.07 + c.ph) * 0.7);
        const lobes = c.lobes;
        const nL = lobes.length;
        const yspan = Math.max(1, c.baseY - c.yTop);
        ctx.globalAlpha = a;
        for (let dy = -c.ry; dy <= c.baseY; dy++) {
          const y = cy + dy;
          if (y < 0 || y >= H) continue;
          const flat = dy > c.baseY - 2 ? clamp01((c.baseY + 1.4 - dy) / 3.4) : 1;
          for (let dx = -c.rx; dx <= c.rx; dx++) {
            const x = Math.round(cx + dx);
            if (!inSky(x, y)) continue;
            let f = 0;
            let gx = 0;
            let gy = 0;
            for (let k = 0; k < nL; k++) {
              const L = lobes[k];
              const ex = dx - L[0];
              const ey = dy - L[1];
              const r2 = L[2] * L[2];
              const q2 = (ex * ex + ey * ey) / r2;
              if (q2 >= 1) continue;
              const kq = 1 - q2;
              f += kq;
              gx -= (2 * ex) / r2;
              gy -= (2 * ey) / r2;
            }
            f *= flat;
            if (f <= 0) continue;
            const b = bay(x, y);
            if (f + (b - 0.5) * 0.24 < 0.35) continue;
            const gl = Math.sqrt(gx * gx + gy * gy) || 1;
            const nx = -gx / gl;
            const ny = -gy / gl;
            const ndl = clamp01(0.5 + 0.5 * (-nx * 0.28 - ny * 0.96));
            const topness = clamp01((dy - c.yTop) / yspan);
            const lit = clamp01(0.52 * ndl + 0.48 * (1 - topness) - c.dim);
            const idx = Math.max(0, Math.min(nT, Math.round(lit * nT + (b - 0.5))));
            ctx.fillStyle = cols[idx];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      ctx.globalAlpha = 1;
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
          if (!inSky(x, y)) continue;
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
    nightAt,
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
