/* SOLAZ · propuestas — motor de pixel-art procedural (Canvas 2D, 384×216) */
(function () {
  'use strict';
  const S = (window.SOLAZ = window.SOLAZ || {});
  S.W = 384;
  S.H = 216;

  /* ---------- basic math / color ---------- */
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bayer = (S.bayer = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16);
  S.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  S.lerp = (a, b, t) => a + (b - a) * t;
  S.smooth = (t) => t * t * (3 - 2 * t);
  S.fract = (v) => v - Math.floor(v);
  S.TAU = Math.PI * 2;

  S.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  S.hex = function (h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  S.rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  S.mixRgb = (a, b, t) => [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
  S.mix = (a, b, t) => S.mixRgb(S.hex(a), S.hex(b), t);

  S.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  S.ctx2d = function (c) {
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return ctx;
  };

  /* ---------- 1D fractal noise (deterministic) ---------- */
  S.fbm1 = function (W, seed, octaves, gain) {
    octaves = octaves || 5;
    gain = gain || 0.5;
    const rnd = S.rng(seed);
    const out = new Float32Array(W);
    let amp = 1;
    let norm = 0;
    let cells = 3;
    for (let o = 0; o < octaves; o++) {
      const pts = new Float32Array(cells + 2);
      for (let i = 0; i < pts.length; i++) pts[i] = rnd();
      for (let x = 0; x < W; x++) {
        const u = (x / (W - 1)) * cells;
        const i = Math.floor(u);
        const f = S.smooth(u - i);
        out[x] += (pts[i] * (1 - f) + pts[i + 1] * f) * amp;
      }
      norm += amp;
      amp *= gain;
      cells *= 2;
      if (cells > W) break;
    }
    for (let x = 0; x < W; x++) out[x] /= norm;
    return out;
  };

  /* 2D value noise */
  const perm = new Uint8Array(512);
  {
    const r = S.rng(1337);
    for (let i = 0; i < 256; i++) perm[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = perm[i];
      perm[i] = perm[j];
      perm[j] = t;
    }
    for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  }
  S.noise2 = function (x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = S.smooth(xf);
    const v = S.smooth(yf);
    const X = xi & 255;
    const Y = yi & 255;
    const a = perm[perm[X] + Y] / 255;
    const b = perm[perm[X + 1] + Y] / 255;
    const c = perm[perm[X] + Y + 1] / 255;
    const d = perm[perm[X + 1] + Y + 1] / 255;
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  };
  S.fbm2 = function (x, y, oct) {
    let s = 0;
    let a = 0.5;
    let f = 1;
    let n = 0;
    for (let i = 0; i < (oct || 4); i++) {
      s += a * S.noise2(x * f, y * f);
      n += a;
      a *= 0.5;
      f *= 2;
    }
    return s / n;
  };

  /* ---------- dithered sky (per-pixel palette ramp) ---------- */
  S.paintSky = function (img, opts) {
    const W = opts.W;
    const H = opts.H;
    const ramp = opts.ramp.map(S.hex);
    const y0 = opts.y0 == null ? 0 : opts.y0;
    const y1 = opts.y1 == null ? H : opts.y1;
    const curve = opts.curve || 1;
    const mod = opts.mod || null;
    const data = img.data;
    const n = ramp.length - 1;
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
      let t = (y - y0) / Math.max(1, y1 - y0 - 1);
      t = Math.pow(S.clamp(t, 0, 1), curve);
      for (let x = 0; x < W; x++) {
        let tt = t;
        if (mod) tt = mod(x, y, t);
        const v = S.clamp(tt, 0, 1) * n;
        const lo = Math.floor(v);
        const hi = Math.min(n, lo + 1);
        const c = bayer(x, y) < v - lo ? ramp[hi] : ramp[lo];
        const o = (y * W + x) * 4;
        data[o] = c[0];
        data[o + 1] = c[1];
        data[o + 2] = c[2];
        data[o + 3] = 255;
      }
    }
  };

  /* dithered fill of a rectangle region between two palette entries (ramp along y) */
  S.fillRampRect = function (ctx, x0, y0, w, h, rampHex) {
    const ramp = rampHex.map(S.hex);
    const n = ramp.length - 1;
    for (let y = 0; y < h; y++) {
      const v = (y / Math.max(1, h - 1)) * n;
      const lo = Math.floor(v);
      const hi = Math.min(n, lo + 1);
      for (let x = 0; x < w; x++) {
        const c = bayer(x0 + x, y0 + y) < v - lo ? ramp[hi] : ramp[lo];
        ctx.fillStyle = S.rgb(c);
        ctx.fillRect(x0 + x, y0 + y, 1, 1);
      }
    }
  };

  /* dotted radial halo (static) */
  S.drawHalo = function (ctx, cx, cy, rInner, rOuter, color, density, xray) {
    const c = S.hex(color);
    const rnd = xray ? null : S.rng(xray || 1);
    for (let y = -rOuter; y <= rOuter; y++) {
      for (let x = -rOuter; x <= rOuter; x++) {
        const d = Math.sqrt(x * x + y * y);
        if (d < rInner || d > rOuter) continue;
        const f = 1 - (d - rInner) / (rOuter - rInner);
        if (bayer(cx + x, cy + y) < f * density) {
          ctx.fillStyle = S.rgb(c);
          ctx.fillRect(cx + x, cy + y, 1, 1);
        }
      }
    }
  };

  /* ---------- pixel circle / ellipse ---------- */
  S.disc = function (ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    const R = Math.floor(r);
    for (let y = -R; y <= R; y++) {
      const half = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
      if (half >= 0) ctx.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2 + 1, 1);
    }
  };
  S.ellipse = function (ctx, cx, cy, rx, ry, color, dither) {
    const c = S.hex(color);
    for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
      for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
        const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
        if (d > 1) continue;
        if (dither && d > 1 - dither && bayer(cx + x, cy + y) > 0.5) continue;
        ctx.fillStyle = S.rgb(c);
        ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
      }
    }
  };
  S.line = function (ctx, x0, y0, x1, y1, color) {
    ctx.fillStyle = color;
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (let guard = 0; guard < 2000; guard++) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
  };

  /* ---------- ridges / mountains ---------- */
  S.ridgeLine = function (W, seed, opts) {
    const o = opts || {};
    const base = o.baseY;
    const amp = o.amp;
    const f = S.fbm1(W, seed, o.octaves || 6, o.gain || 0.52);
    const out = new Int16Array(W);
    const tilt = o.tilt || 0;
    for (let x = 0; x < W; x++) {
      const n = f[x];
      const shaped = o.shape ? o.shape(x / (W - 1), n) : n;
      out[x] = Math.round(base - amp * shaped + tilt * (x / (W - 1) - 0.5));
    }
    return out;
  };

  /* fill below ridge with dithered vertical ramp */
  S.fillRidge = function (ctx, ridge, opts) {
    const W = ridge.length;
    const ramp = opts.ramp.map(S.hex);
    const n = ramp.length - 1;
    const yBottom = opts.yBottom == null ? S.H : opts.yBottom;
    const depth = opts.depth || 60;
    const yTopMin = opts.yTopMin == null ? 0 : opts.yTopMin;
    for (let x = 0; x < W; x++) {
      const top = Math.max(yTopMin, ridge[x]);
      for (let y = top; y < yBottom; y++) {
        const t = S.clamp((y - top) / depth, 0, 1);
        const v = t * n;
        const lo = Math.floor(v);
        const hi = Math.min(n, lo + 1);
        const c = bayer(x, y) < v - lo ? ramp[hi] : ramp[lo];
        ctx.fillStyle = S.rgb(c);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  };

  /* rim light along ridge: light from 'left' or 'right' */
  S.rimLight = function (ctx, ridge, opts) {
    const W = ridge.length;
    const color = opts.color;
    const side = opts.side || 'right';
    const thick = opts.thick || 1;
    const minSlope = opts.minSlope == null ? 0.25 : opts.minSlope;
    const density = opts.density == null ? 1 : opts.density;
    const yMax = opts.yMax == null ? S.H : opts.yMax;
    const yMin = opts.yMin == null ? 0 : opts.yMin;
    ctx.fillStyle = color;
    for (let x = 1; x < W - 1; x++) {
      const slope = (ridge[x + 1] - ridge[x - 1]) / 2;
      const lit = side === 'left' ? slope < -minSlope : slope > minSlope;
      if (!lit) continue;
      if (density < 1 && bayer(x, ridge[x]) > density) continue;
      const top = ridge[x];
      if (top < yMin || top > yMax) continue;
      for (let k = 0; k < thick; k++) {
        if (bayer(x, top + k) < 0.86 || thick === 1) ctx.fillRect(x, top + k, 1, 1);
      }
    }
  };

  /* ---------- reflection in water ---------- */
  S.reflect = function (srcCanvas, opts) {
    const W = srcCanvas.width;
    const H = srcCanvas.height;
    const horizon = opts.horizon;
    const height = Math.min(opts.height || H - horizon, H - horizon);
    const tint = S.hex(opts.tint || '#081326');
    const tintAmt = opts.tintAmt == null ? 0.35 : opts.tintAmt;
    const compress = opts.compress || 1;
    const wobble = opts.wobble == null ? 1.2 : opts.wobble;
    const band = opts.band || 0;
    const out = S.canvas(W, H);
    const octx = out.getContext('2d');
    const sdata = srcCanvas.getContext('2d').getImageData(0, 0, W, H).data;
    const img = octx.createImageData(W, H);
    const d = img.data;
    for (let y = horizon; y < horizon + height; y++) {
      const dy = y - horizon;
      const k = dy / Math.max(1, height - 1);
      const sy = Math.max(0, Math.min(H - 1, Math.round(horizon - 1 - dy * compress)));
      for (let x = 0; x < W; x++) {
        const wob =
          Math.sin(dy * 0.55) * wobble * (0.25 + 0.75 * k) +
          Math.sin(dy * 0.21 + x * 0.055) * wobble * 0.55;
        const sx = Math.max(0, Math.min(W - 1, Math.round(x + wob)));
        const so = (sy * W + sx) * 4;
        const o = (y * W + x) * 4;
        let m = tintAmt + k * 0.16;
        if (band && dy % band === band - 1) m += 0.13;
        // sparse dark ripple lines
        if (bayer(x, y) < 0.06 + k * 0.04) m += 0.12;
        m = S.clamp(m, 0, 0.9);
        d[o] = Math.round(sdata[so] * (1 - m) + tint[0] * m);
        d[o + 1] = Math.round(sdata[so + 1] * (1 - m) + tint[1] * m);
        d[o + 2] = Math.round(sdata[so + 2] * (1 - m) + tint[2] * m);
        d[o + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return out;
  };

  /* ---------- metaball cloud sprite ---------- */
  S.makeCloud = function (opts) {
    const w = opts.w;
    const h = opts.h;
    const blobs = opts.blobs;
    const cols = opts.colors.map(S.hex);
    // order: [shadow, mid, light, highlight]
    const light = opts.light || [0, 1];
    const ll = Math.hypot(light[0], light[1]) || 1;
    const lx = light[0] / ll;
    const ly = light[1] / ll;
    const thr = opts.threshold == null ? 0.32 : opts.threshold;
    const soft = opts.soft == null ? 0.28 : opts.soft;
    const edgeDither = opts.edgeDither == null ? 0.55 : opts.edgeDither;
    const shift = opts.shift == null ? 2.4 : opts.shift;
    const fn = (x, y) => {
      let d = 0;
      for (let i = 0; i < blobs.length; i++) {
        const b = blobs[i];
        const dx = (x - b.x) / b.rx;
        const dy = (y - b.y) / b.ry;
        const q = 1 - (dx * dx + dy * dy);
        if (q > 0) d += q * (b.a == null ? 1 : b.a);
      }
      return d;
    };
    const c = S.canvas(w, h);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dens = fn(x, y);
        if (dens <= thr - 0.06) continue;
        const o = (y * w + x) * 4;
        if (dens < thr + 0.04) {
          // dithered edge for a soft pixel contour
          const p = S.clamp((dens - (thr - 0.06)) / 0.1, 0, 1);
          if (bayer(x, y) > p * edgeDither + 0.05) continue;
        }
        const dLight = fn(x + lx * shift, y + ly * shift);
        let ci;
        const edge = dLight - thr;
        if (edge < soft * 0.38) ci = 3; // highlight
        else if (edge < soft * 0.85) ci = 2; // light
        else {
          // interior: deeper density gets darker; dithered transition mid -> shadow
          const deep = S.clamp((dens - thr - 0.15) / 0.55, 0, 1);
          const v = deep * 0.8;
          ci = bayer(x, y) < v ? 0 : 1;
          // optional bottom-lit brightening
          if (opts.underglow) {
            const u = S.clamp(opts.underglow(x, y, w, h), 0, 1);
            if (bayer(x + 1, y + 2) < u) ci = 3;
            else if (bayer(x + 2, y + 1) < u * 0.9) ci = 2;
          }
        }
        if (opts.topShade) {
          const ts = S.clamp(opts.topShade(x, y, w, h, dens), 0, 1);
          if (bayer(x, y + 1) < ts && ci > 1) ci = 1;
        }
        const col = ci === 0 && opts.colors.length < 4 ? cols[0] : cols[Math.min(ci, cols.length - 1)];
        d[o] = col[0];
        d[o + 1] = col[1];
        d[o + 2] = col[2];
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  };

  /* ---------- stars ---------- */
  S.makeStars = function (W, opts) {
    const c = S.canvas(W, S.H);
    const ctx = S.ctx2d(c);
    const rnd = S.rng(opts.seed || 7);
    const colors = (opts.colors || ['#ffffff', '#cfe0ff', '#9fb7e8']).map(S.hex);
    const count = opts.count || 160;
    const yMax = opts.yMax;
    const twinkle = [];
    const densityFn = opts.densityFn || (() => 1);
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 12) {
      guard++;
      const x = Math.floor(rnd() * W);
      const y = Math.floor(rnd() * yMax);
      if (rnd() > densityFn(x, y)) continue;
      placed++;
      const col = colors[Math.floor(rnd() * rnd() * colors.length)];
      const big = rnd() < (opts.bigRatio == null ? 0.06 : opts.bigRatio);
      ctx.fillStyle = S.rgb(col);
      ctx.fillRect(x, y, 1, 1);
      if (big) {
        const dim = S.rgb(S.mixRgb(col, [0, 0, 0], 0.25));
        ctx.fillStyle = dim;
        if (x > 1) ctx.fillRect(x - 1, y, 1, 1);
        if (x < W - 2) ctx.fillRect(x + 1, y, 1, 1);
        if (y > 1) ctx.fillRect(x, y - 1, 1, 1);
        if (y < yMax - 1) ctx.fillRect(x, y + 1, 1, 1);
        twinkle.push({ x, y, phase: rnd() * S.TAU, speed: 1.2 + rnd() * 2.4, col: S.rgb(col) });
      }
    }
    return { canvas: c, twinkle: twinkle };
  };

  /* ---------- pixel map stamp ---------- */
  S.stamp = function (ctx, x, y, rows, palette, flipX) {
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === ' ' || ch === '.') continue;
        const col = palette[ch];
        if (!col) continue;
        const cx = flipX ? row.length - 1 - c : c;
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(x + cx), Math.round(y + r), 1, 1);
      }
    }
  };

  /* ---------- shoreline wave curve helper ---------- */
  S.waveOffset = function (x, seed, t, opts) {
    const o = opts || {};
    const n = S.fbm1(96, seed, 3, 0.5);
    const u = ((x / (o.wavelength || 70) + (o.phase || 0)) % 96 + 96) % 96;
    const i = Math.floor(u);
    const f = u - i;
    const v = n[i % 96] * (1 - f) + n[(i + 1) % 96] * f;
    return (v - 0.5) * 2 * (o.amp || 4) + Math.sin(x * 0.06 + t * 0.9 + (o.phase || 0)) * (o.ripple || 1);
  };

  /* ---------- responsive cover canvas helper (for the app) ---------- */
  S.SceneRunner = function (scene, displayCanvas) {
    const buffer = S.canvas(S.W, S.H);
    const bctx = S.ctx2d(buffer);
    const dctx = S.ctx2d(displayCanvas);
    const built = scene.build();
    let raf = 0;
    let running = false;
    let start = 0;
    let still = false;
    let fps = 24;
    let last = 0;
    const frame = (now) => {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (!still && now - last < 1000 / fps - 1) return;
      last = now;
      if (!start) start = now;
      const t = still ? 4.2 : (now - start) / 1000;
      bctx.clearRect(0, 0, S.W, S.H);
      bctx.imageSmoothingEnabled = false;
      built.render(bctx, t, still);
      dctx.imageSmoothingEnabled = false;
      dctx.clearRect(0, 0, displayCanvas.width, displayCanvas.height);
      dctx.drawImage(buffer, 0, 0, displayCanvas.width, displayCanvas.height);
    };
    return {
      start() {
        if (running) return;
        running = true;
        start = 0;
        last = 0;
        raf = requestAnimationFrame(frame);
      },
      stop() {
        running = false;
        cancelAnimationFrame(raf);
      },
      destroy() {
        running = false;
        cancelAnimationFrame(raf);
        if (built.destroy) built.destroy();
      },
      get still() {
        return still;
      },
      setStill(v) {
        still = !!v;
        start = 0;
        last = 0;
      },
      setFps(v) {
        fps = v;
      },
      get t() {
        return start ? (performance.now() - start) / 1000 : 0;
      },
    };
  };
})();
