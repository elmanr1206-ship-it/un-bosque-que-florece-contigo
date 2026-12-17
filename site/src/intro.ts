import { bayerAt, hash2, valueNoise } from './scenes/lakePaint';
import { seededRandom } from './scenes/palette';

/**
 * Intro: una llamada que se contesta sola.
 *
 * Preludio pixel-art en la misma paleta que el lago: un sol bajo que respira
 * con un latido de dos tiempos y, a cada latido, ondas que se abren sobre el
 * agua oscura. Poco a poco el cielo pasa de la noche al alba. Sin texto.
 */

export interface IntroView {
  destroy(): void;
  /** Dibuja un fotograma determinista en el instante indicado. */
  snapshotAt(seconds: number): void;
}

const TAU = Math.PI * 2;
const BEAT = 2.6;
const DUB = 0.34;
const RING_LIFE = 3.4;
const PHASE = 0.9;
const QUANT = 10;

type RGB = readonly [number, number, number];

interface Star {
  x: number;
  y: number;
  mag: number;
  phase: number;
  speed: number;
  tone: number;
}

interface Sparkle {
  x: number;
  y: number;
  w: number;
  phase: number;
  speed: number;
  strength: number;
  tone: number;
  drift: number;
}

interface Mote {
  x: number;
  y: number;
  swing: number;
  bob: number;
  phase: number;
  freq: number;
  size: number;
}

const HONEY: RGB = [255, 184, 108];
const CORE: RGB = [255, 238, 200];
const BAND: RGB = [230, 138, 118];
const STAR_TONES = ['#f6efe2', '#c6d9f2', '#ffe0b0'] as const;
const SPARK_TONES = [
  [255, 244, 214],
  [255, 208, 140],
  [142, 222, 208],
] as const;

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

function quant(c: number, dither: number): number {
  let q = Math.round((c + dither * QUANT) / QUANT) * QUANT;
  if (q < 0) q = 0;
  if (q > 255) q = 255;
  return q;
}

export function mountIntro(canvas: HTMLCanvasElement, reducedMotion: boolean): IntroView {
  const screen = canvas.getContext('2d', { alpha: false });
  if (!screen) throw new Error('No se pudo inicializar la intro.');
  const out: CanvasRenderingContext2D = screen;

  const low = document.createElement('canvas');
  const ctx = low.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar la intro.');
  const paint: CanvasRenderingContext2D = ctx;

  let W = 1;
  let H = 1;
  let scale = 3;
  let horizon = 1;
  let sunX = 1;
  let baseSunR = 3;
  let frame: ImageData | null = null;
  let ridgeBack = new Int16Array(1);
  let ridgeFront = new Int16Array(1);
  let stars: Star[] = [];
  let sparkles: Sparkle[] = [];
  let motes: Mote[] = [];

  let raf = 0;
  let running = false;
  let startTime = 0;

  let skyRowR = new Float32Array(1);
  let skyRowG = new Float32Array(1);
  let skyRowB = new Float32Array(1);
  let waterRowR = new Float32Array(1);
  let waterRowG = new Float32Array(1);
  let waterRowB = new Float32Array(1);
  let glowX = new Float32Array(1);
  let bandX = new Float32Array(1);
  let glowY = new Float32Array(1);
  let bandY = new Float32Array(1);

  function layout(): void {
    const cssW = Math.max(1, canvas.clientWidth || window.innerWidth);
    const cssH = Math.max(1, canvas.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const backW = Math.max(1, Math.round(cssW * dpr));
    const backH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== backW || canvas.height !== backH) {
      canvas.width = backW;
      canvas.height = backH;
    }

    scale = Math.max(2, Math.round(2.7 * dpr));
    W = Math.max(8, Math.ceil(backW / scale));
    H = Math.max(8, Math.ceil(backH / scale));
    low.width = W;
    low.height = H;
    frame = paint.createImageData(W, H);

    horizon = Math.round(H * 0.605);
    sunX = Math.round(W * 0.5);
    baseSunR = Math.max(3.2, H * 0.058);

    ridgeBack = new Int16Array(W);
    ridgeFront = new Int16Array(W);
    for (let x = 0; x < W; x += 1) {
      const nx = x / W;
      const hills = valueNoise(nx * 7.5 + 1.3, 2.4);
      const hills2 = valueNoise(nx * 17.1 + 4.1, 5.9);
      const back = horizon - Math.round(2 + hills * 6.5 + hills2 * 3);
      const trees = Math.pow(
        Math.abs(Math.sin(nx * 46 + valueNoise(nx * 9.2, 7.2) * 5.5)),
        0.7,
      );
      const front = horizon - Math.round(1 + valueNoise(nx * 29.4 + 6.2, 1.4) * 2.6 + trees * 2.8);
      ridgeBack[x] = back;
      ridgeFront[x] = Math.max(front, back + 1);
    }

    const rng = seededRandom(0x50a2 + W * 17 + H * 31);

    const starCount = Math.round((W * H) / 1050);
    stars = [];
    for (let i = 0; i < starCount; i += 1) {
      stars.push({
        x: Math.floor(rng() * W),
        y: Math.floor(rng() * horizon * 0.96),
        mag: 0.32 + rng() * 0.68,
        phase: rng() * TAU,
        speed: 0.7 + rng() * 1.9,
        tone: Math.floor(rng() * 3),
      });
    }

    const sparkCount = Math.round(W * 0.14) + 22;
    sparkles = [];
    for (let i = 0; i < sparkCount; i += 1) {
      const nearSun = rng() < 0.62;
      const x = nearSun
        ? Math.round(sunX + (rng() - 0.5) * baseSunR * 7.5)
        : Math.round(rng() * W);
      const y = Math.round(horizon + 2 + rng() * Math.max(2, H - horizon - 4));
      sparkles.push({
        x,
        y,
        w: 1 + Math.floor(rng() * 3),
        phase: rng() * TAU,
        speed: 1.4 + rng() * 2.6,
        strength: 0.36 + rng() * 0.56,
        tone: Math.floor(rng() * 3),
        drift: 1.5 + rng() * 3,
      });
    }

    const moteCount = Math.max(8, Math.round(W / 20));
    motes = [];
    for (let i = 0; i < moteCount; i += 1) {
      motes.push({
        x: 0.08 + rng() * 0.84,
        y: horizon / H - 0.12 + rng() * 0.26,
        swing: (5 + rng() * 14) / Math.max(1, W),
        bob: 1.5 + rng() * 3,
        phase: rng() * TAU,
        freq: 0.5 + rng() * 1.1,
        size: rng() < 0.3 ? 2 : 1,
      });
    }

    if (skyRowR.length !== H) {
      skyRowR = new Float32Array(H);
      skyRowG = new Float32Array(H);
      skyRowB = new Float32Array(H);
      waterRowR = new Float32Array(H);
      waterRowG = new Float32Array(H);
      waterRowB = new Float32Array(H);
      glowY = new Float32Array(H);
      bandY = new Float32Array(H);
    }
    if (glowX.length !== W) {
      glowX = new Float32Array(W);
      bandX = new Float32Array(W);
    }
  }

  function render(time: number, reveal: number): void {
    const img = frame;
    if (!img) return;
    const t = time;
    const p = smoothstep(0.1, 7.2, t) * 0.95;

    // Latido de dos tiempos (lub-dub).
    const cyc = (((t + PHASE) % BEAT) + BEAT) % BEAT;
    const beat1 = Math.exp(-Math.pow((cyc - 0.02) / 0.15, 2));
    const beat2 = 0.62 * Math.exp(-Math.pow((cyc - DUB) / 0.13, 2));
    const beat = Math.min(1.15, beat1 + beat2);
    const beatMod = (0.86 + 0.22 * beat) * (0.68 + 0.46 * p);

    // Sol: asoma medio hundido en el horizonte y sube muy despacio.
    const sunR = Math.max(3, baseSunR * (1 + 0.07 * beat + 0.05 * p));
    const sunY = horizon - sunR * (0.48 + 0.55 * p);

    for (let x = 0; x < W; x += 1) {
      const dx = (x - sunX) / (sunR * 2.7);
      const bx = (x - sunX) / (W * 0.32);
      glowX[x] = Math.exp(-0.5 * dx * dx);
      bandX[x] = Math.exp(-0.5 * bx * bx);
    }
    for (let y = 0; y < H; y += 1) {
      const dy = (y - sunY) / (sunR * 2.5);
      const by = (y - horizon) / (H * 0.05);
      glowY[y] = Math.exp(-0.5 * dy * dy);
      bandY[y] = Math.exp(-0.5 * by * by);
    }

    const skyTop = mixRgb([3, 5, 13], [5, 10, 26], p);
    const skyBot = mixRgb([15, 36, 56], [42, 80, 102], p);
    for (let y = 0; y < horizon; y += 1) {
      const v = y / Math.max(1, horizon - 1);
      const m = Math.pow(v, 1.35) + 0.1 * Math.pow(v, 6);
      skyRowR[y] = mix(skyTop[0], skyBot[0], m);
      skyRowG[y] = mix(skyTop[1], skyBot[1], m);
      skyRowB[y] = mix(skyTop[2], skyBot[2], m);
    }

    const near = mixRgb([10, 28, 44], [20, 54, 70], p);
    const far = mixRgb([2, 5, 12], [3, 8, 16], p);
    for (let y = horizon; y < H; y += 1) {
      const d = (y - horizon) / Math.max(1, H - horizon - 1);
      const m = Math.pow(d, 0.8);
      waterRowR[y] = mix(near[0], far[0], m);
      waterRowG[y] = mix(near[1], far[1], m);
      waterRowB[y] = mix(near[2], far[2], m);
    }

    const backCol = mixRgb([7, 16, 28], [12, 29, 42], p);
    const frontCol = mixRgb([3, 7, 13], [4, 9, 17], p);
    const data = img.data;

    for (let y = 0; y < H; y += 1) {
      const inSky = y < horizon;
      const d = inSky ? 0 : (y - horizon) / Math.max(1, H - horizon - 1);
      const gy = glowY[y] ?? 0;
      const by = bandY[y] ?? 0;
      const rowR = inSky ? (skyRowR[y] ?? 0) : (waterRowR[y] ?? 0);
      const rowG = inSky ? (skyRowG[y] ?? 0) : (waterRowG[y] ?? 0);
      const rowB = inSky ? (skyRowB[y] ?? 0) : (waterRowB[y] ?? 0);
      const rowOffset = y * W * 4;

      for (let x = 0; x < W; x += 1) {
        let r = rowR;
        let g = rowG;
        let b = rowB;
        const gx = glowX[x] ?? 0;
        const bx = bandX[x] ?? 0;

        if (inSky) {
          const halo = gx * gy * beatMod;
          const band = bx * by * beatMod;
          r += HONEY[0] * halo * 0.95 + BAND[0] * band * 0.42;
          g += HONEY[1] * halo * 0.95 + BAND[1] * band * 0.42;
          b += HONEY[2] * halo * 0.95 + BAND[2] * band * 0.42;
          const core = halo * halo * 0.35;
          r += CORE[0] * core;
          g += CORE[1] * core;
          b += CORE[2] * core;

          // Disco solar.
          const sdx = x - sunX;
          const sdy = y - sunY;
          const dd = Math.sqrt(sdx * sdx + sdy * sdy) / sunR;
          if (dd < 1) {
            const k = Math.pow(dd, 2.2);
            r = mix(CORE[0] + 4, HONEY[0], k);
            g = mix(CORE[1] + 4, HONEY[1] - 6, k);
            b = mix(CORE[2] + 6, HONEY[2] - 4, k);
          }

          // Arboleda lejana en dos crestas.
          const back = ridgeBack[x] ?? horizon;
          if (y >= back) {
            r = backCol[0];
            g = backCol[1];
            b = backCol[2];
            const front = ridgeFront[x] ?? horizon;
            if (y >= front) {
              r = frontCol[0];
              g = frontCol[1];
              b = frontCol[2];
              if (y === front) {
                const rimK = gx * gx * (0.35 + 0.25 * p);
                if (rimK > 0.01) {
                  r += HONEY[0] * rimK * 0.42;
                  g += HONEY[1] * rimK * 0.42;
                  b += HONEY[2] * rimK * 0.3;
                }
              }
            }
          }
        } else {
          // Reflejo del sol roto en trazos horizontales.
          const wob = Math.sin(t * 1.1 + y * 0.62) * sunR * 0.22;
          const cxr = sunX + wob;
          const halfW = Math.max(
            1.2,
            sunR * (0.42 + 1.35 * d) * (0.8 + 0.25 * Math.sin(y * 1.9 - t * 1.8)),
          );
          const u = Math.abs(x - cxr) / halfW;
          if (u < 1) {
            const fall = (1 - u) * (1 - u);
            const shimmer =
              0.62 + 0.38 * Math.sin(y * 2.4 - t * 3.0 + Math.sin(x * 0.3 + t * 0.6) * 1.7);
            const refl =
              fall *
              (1 - d * 0.72) *
              (0.78 + 0.22 * beat) *
              (0.55 + 0.45 * shimmer) *
              (0.8 + 0.3 * p);
            r += HONEY[0] * refl * 0.85 + CORE[0] * refl * refl * 0.45;
            g += HONEY[1] * refl * 0.85 + CORE[1] * refl * refl * 0.45;
            b += HONEY[2] * refl * 0.85 + CORE[2] * refl * refl * 0.45;
          }
          // Filo de luz donde el agua toca el horizonte.
          if (y - horizon < 3) {
            const edge = (1 - (y - horizon) / 3) * (0.28 + 0.5 * bx);
            r += HONEY[0] * edge * 0.42;
            g += HONEY[1] * edge * 0.42;
            b += HONEY[2] * edge * 0.36;
          }
        }

        const dither = bayerAt(x, y) - 0.5;
        const i = rowOffset + x * 4;
        data[i] = quant(r, dither);
        data[i + 1] = quant(g, dither);
        data[i + 2] = quant(b, dither);
        data[i + 3] = 255;
      }
    }

    paint.putImageData(img, 0, 0);
    paint.save();

    // Estrellas.
    for (const s of stars) {
      const ridge = ridgeBack[s.x] ?? horizon;
      if (s.y >= ridge - 1) continue;
      const tw = 0.6 + 0.4 * Math.sin(t * s.speed + s.phase);
      const a = s.mag * tw * (1 - 0.58 * p);
      if (a < 0.06) continue;
      paint.globalAlpha = Math.min(0.95, a);
      paint.fillStyle = STAR_TONES[s.tone] ?? '#f6efe2';
      const sparkle = s.mag > 0.86 && tw > 0.74;
      paint.fillRect(s.x, s.y, sparkle ? 2 : 1, 1);
      if (s.mag > 0.92 && tw > 0.86) {
        paint.globalAlpha = Math.min(0.5, a * 0.45);
        paint.fillRect(s.x, s.y - 1, 1, 3);
        paint.fillRect(s.x - 1, s.y, 3, 1);
      }
    }

    // Destellos sobre el agua.
    for (const sp of sparkles) {
      const wave = 0.5 + 0.5 * Math.sin(t * sp.speed + sp.phase);
      const shimmer = Math.pow(Math.max(0, wave), 2.2);
      const a = shimmer * sp.strength * (0.7 + 0.32 * p);
      if (a < 0.04) continue;
      const dx = Math.round(Math.sin(t * 0.6 + sp.phase) * sp.drift);
      paint.globalAlpha = Math.min(1, a);
      const tone = SPARK_TONES[sp.tone] ?? SPARK_TONES[0];
      paint.fillStyle = `rgb(${tone[0]},${tone[1]},${tone[2]})`;
      paint.fillRect(sp.x + dx, sp.y, sp.w, 1);
    }

    // Ondas del latido, en perspectiva sobre el agua.
    const ages = [cyc, cyc - DUB, cyc + BEAT, cyc + BEAT - DUB];
    const maxRx = Math.min(W * (W < 220 ? 0.64 : 0.5), (H - horizon - 3) / 0.32);
    for (let ri = 0; ri < ages.length; ri += 1) {
      const age = ages[ri] ?? 9;
      if (age <= 0.05 || age >= RING_LIFE) continue;
      const u = age / RING_LIFE;
      const grow = 1 - Math.pow(1 - u, 2);
      const rx = maxRx * (0.06 + 0.94 * grow);
      const ry = rx * 0.32;
      const isDub = ri === 1 || ri === 3;
      const alpha = Math.pow(1 - u, 1.25) * (isDub ? 0.62 : 0.9) * (0.7 + 0.3 * p);
      if (alpha < 0.03) continue;
      const color = u < 0.3 ? '#fff0c8' : u < 0.62 ? '#ffc98a' : '#8fdccb';
      const steps = Math.max(16, Math.ceil(rx * 1.8));
      paint.globalAlpha = Math.min(0.95, alpha);
      paint.fillStyle = color;
      for (let i = 0; i <= steps; i += 1) {
        const a = (i / steps) * Math.PI;
        const dash = Math.sin(a * 5.5 + ri * 1.7 + age * 0.9);
        if (dash < -0.25) continue;
        if (hash2(i * 3 + ri * 97, Math.floor(age * 6) + ri) < 0.12) continue;
        const px = Math.round(sunX + Math.cos(a) * rx);
        const py = Math.round(horizon + 1 + Math.sin(a) * ry);
        if (px < 0 || px >= W || py <= horizon || py >= H) continue;
        paint.fillRect(px, py, 1, 1);
      }
    }

    // Luciérnagas y polen.
    for (const m of motes) {
      const blink = Math.max(0, Math.sin(t * m.freq + m.phase));
      const a = (0.25 + 0.75 * blink * blink) * (1 - 0.55 * p);
      if (a < 0.06) continue;
      const px = Math.round((m.x + Math.sin(t * 0.35 + m.phase * 1.7) * m.swing) * W);
      const py = Math.round(m.y * H + Math.sin(t * m.freq * 0.6 + m.phase) * m.bob);
      if (px < 1 || px >= W - 1 || py < 1 || py >= H - 1) continue;
      paint.globalAlpha = a * 0.28;
      paint.fillStyle = '#ffe2a0';
      paint.fillRect(px - 1, py - 1, 3, 3);
      paint.globalAlpha = a;
      paint.fillStyle = '#fff0c4';
      paint.fillRect(px, py, 1, m.size);
    }

    if (reveal < 1) {
      paint.globalAlpha = 1 - reveal;
      paint.fillStyle = '#000000';
      paint.fillRect(0, 0, W, H);
    }
    paint.restore();

    out.globalAlpha = 1;
    out.globalCompositeOperation = 'source-over';
    out.imageSmoothingEnabled = false;
    out.drawImage(low, 0, 0, W, H, 0, 0, W * scale, H * scale);
  }

  function loop(now: number): void {
    if (!running) return;
    const t = (now - startTime) / 1000;
    render(t, clamp01(t / 0.85));
    raf = requestAnimationFrame(loop);
  }

  layout();
  window.addEventListener('resize', layout, { passive: true });

  if (reducedMotion) {
    render(1.6, 1);
  } else {
    running = true;
    startTime = performance.now();
    raf = requestAnimationFrame(loop);
  }

  return {
    destroy(): void {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', layout);
    },
    snapshotAt(seconds: number): void {
      running = false;
      cancelAnimationFrame(raf);
      render(seconds, 1);
    },
  };
}
