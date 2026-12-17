import { PixelScene } from './pixel';
import type { SceneContext } from './base';
import { SUMMER, type RGB, cssRgb, mixRgb, mixRamps, seasonPalette } from './lakePalettes';
import { createLakeLayout, type LakeLayout } from './lakeLayout';
import { bayerAt, paintLakeBackdrop } from './lakePaint';
import { paintLakeOverlay } from './lakeFoliage';
import { seededRandom } from './palette';

/**
 * El lago: escena pixel-art original de un claro junto al agua con un árbol
 * enorme, un columpio y un ciclo de cuatro estaciones. Todo el arte se genera
 * por procedimiento en este módulo y sus auxiliares; no usa arte de terceros.
 */

const HOLD = 2.6;
const TRANS = 1.0;
const PERIOD = HOLD + TRANS;

interface Sparkle {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  phase: number;
  drift: number;
  strength: number;
  tone: number;
}

interface Ripple {
  x0: number;
  y: number;
  w: number;
  range: number;
  speed: number;
  dir: number;
  alpha: number;
  phase: number;
  light: boolean;
}

interface Beam {
  top: number;
  topHalf: number;
  bot: number;
  botHalf: number;
  alpha: number;
  phase: number;
}

interface Mote {
  x: number;
  y: number;
  fall: number;
  sway: number;
  phase: number;
  freq: number;
  size: number;
  tone: number;
}

function makeBase(W: number, H: number, season: number): ImageData {
  const img = paintLakeBackdrop(W, H, season);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo preparar la base del lago.');
  ctx.putImageData(img, 0, 0);
  paintLakeOverlay(ctx, W, H, createLakeLayout(W, H), season, seasonPalette(season));
  return ctx.getImageData(0, 0, W, H);
}

function wrapMotion(value: number): number {
  const span = 1.16;
  const shifted = value + 0.08;
  return (((shifted % span) + span) % span) - 0.08;
}

function drawLine1px(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  lit: string,
  dim: string,
): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  let px = Number.NaN;
  let py = Number.NaN;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = Math.round(x0 + (x1 - x0) * t);
    const y = Math.round(y0 + (y1 - y0) * t);
    if (x === px && y === py) continue;
    px = x;
    py = y;
    ctx.fillStyle = i % 5 === 2 ? dim : lit;
    ctx.fillRect(x, y, 1, 1);
  }
}

function fillQuad(
  ctx: CanvasRenderingContext2D,
  quad: readonly [number, number][],
  fill: string,
): void {
  ctx.fillStyle = fill;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const [, y] of quad) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y += 1) {
    const xs: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const a = quad[i] ?? [0, 0];
      const b = quad[(i + 1) % 4] ?? [0, 0];
      const [x1, y1] = a;
      const [x2, y2] = b;
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        const t = (y - y1) / (y2 - y1);
        xs.push(x1 + (x2 - x1) * t);
      }
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    const xa = Math.round(xs[0] ?? 0);
    const xb = Math.round(xs[xs.length - 1] ?? 0);
    if (xb >= xa) ctx.fillRect(xa, y, xb - xa + 1, 1);
  }
}

export class LakeScene extends PixelScene {
  private readonly low: HTMLCanvasElement;
  private readonly lowCtx: CanvasRenderingContext2D;
  private W = 1;
  private H = 1;
  private scale = 4;
  private layout: LakeLayout = createLakeLayout(1, 1);
  private bases: ImageData[] = [];
  private frame: ImageData | null = null;
  private sparkles: Sparkle[] = [];
  private ripples: Ripple[] = [];
  private beams: Beam[] = [];
  private motes: Mote[][] = [[], [], [], []];

  constructor(canvas: HTMLCanvasElement, context: SceneContext) {
    super(canvas, context);
    this.low = document.createElement('canvas');
    const lowCtx = this.low.getContext('2d');
    if (!lowCtx) throw new Error('No se pudo inicializar el lago.');
    this.lowCtx = lowCtx;
  }

  protected onResize(_width: number, _height: number, dpr: number): void {
    const scale = Math.max(2, Math.round(3.6 * dpr));
    const W = Math.max(8, Math.ceil(this.canvas.width / scale));
    const H = Math.max(8, Math.ceil(this.canvas.height / scale));
    this.scale = scale;
    this.W = W;
    this.H = H;
    this.low.width = W;
    this.low.height = H;
    this.layout = createLakeLayout(W, H);
    this.frame = this.lowCtx.createImageData(W, H);
    this.bases = [0, 1, 2, 3].map((season) => makeBase(W, H, season));
    this.buildDynamics();
  }

  private buildDynamics(): void {
    const { W, H, layout } = this;
    const rng = seededRandom(0x1a4e + W * 53 + H * 29);

    // Destellos del parche de sol y de la columna de reflejo.
    const sparkles: Sparkle[] = [];
    const patchCount = Math.round(46 + W * 0.28);
    for (let i = 0; i < patchCount; i += 1) {
      const angle = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng());
      const x = layout.sunX + Math.cos(angle) * layout.sunRx * rad * 0.94;
      const y = layout.sunY + Math.sin(angle) * layout.sunRy * rad * 0.9;
      if (y < layout.horizonY + 2 || y > layout.bankY - 2) continue;
      sparkles.push({
        x: Math.round(x),
        y: Math.round(y),
        w: 1 + Math.floor(rng() * 3),
        h: 1,
        speed: 1.6 + rng() * 2.8,
        phase: rng() * Math.PI * 2,
        drift: 1.5 + rng() * 2.5,
        strength: 0.6 + rng() * 0.4,
        tone: rng() < 0.55 ? 0 : rng() < 0.7 ? 1 : 2,
      });
    }
    const columnCount = Math.round(10 + W * 0.06);
    for (let i = 0; i < columnCount; i += 1) {
      const y = layout.horizonY + 3 + rng() * (layout.bankY - layout.horizonY - 8);
      const spread = layout.sunRx * (0.28 + 0.25 * rng());
      const x = layout.sunX + (rng() - 0.5) * 2 * spread;
      sparkles.push({
        x: Math.round(x),
        y: Math.round(y),
        w: 2 + Math.floor(rng() * 4),
        h: 1,
        speed: 1.1 + rng() * 2,
        phase: rng() * Math.PI * 2,
        drift: 2 + rng() * 3,
        strength: 0.4 + rng() * 0.35,
        tone: rng() < 0.4 ? 0 : 1,
      });
    }
    const ambientCount = Math.round(10 + W * 0.07);
    const xLimit = Math.round(layout.trunkX - layout.trunkWidth * 1.1);
    for (let i = 0; i < ambientCount; i += 1) {
      const y = layout.horizonY + 4 + rng() * (layout.bankY - layout.horizonY - 8);
      const x = 3 + rng() * Math.max(4, xLimit - 6);
      sparkles.push({
        x: Math.round(x),
        y: Math.round(y),
        w: 2 + Math.floor(rng() * 4),
        h: 1,
        speed: 0.9 + rng() * 1.4,
        phase: rng() * Math.PI * 2,
        drift: 2 + rng() * 3,
        strength: 0.28 + rng() * 0.25,
        tone: 1 + Math.floor(rng() * 2),
      });
    }
    this.sparkles = sparkles;

    // Ondas horizontales que derivan despacio.
    const ripples: Ripple[] = [];
    const rippleCount = Math.round(9 + W * 0.1);
    for (let i = 0; i < rippleCount; i += 1) {
      const w = 5 + Math.floor(rng() * 11);
      const range = Math.max(w + 4, xLimit - 6);
      ripples.push({
        x0: Math.round(rng() * range),
        y: Math.round(layout.horizonY + 5 + rng() * (layout.bankY - layout.horizonY - 12)),
        w,
        range,
        speed: 1.6 + rng() * 3.4,
        dir: rng() < 0.5 ? -1 : 1,
        alpha: 0.14 + rng() * 0.2,
        phase: rng() * Math.PI * 2,
        light: rng() < 0.68,
      });
    }
    this.ripples = ripples;

    // Haces de luz que cruzan el claro.
    this.beams = [
      { top: 0.33, topHalf: 0.02, bot: 0.23, botHalf: 0.075, alpha: 0.085, phase: 0.2 },
      { top: 0.45, topHalf: 0.024, bot: 0.53, botHalf: 0.09, alpha: 0.06, phase: 1.9 },
      { top: 0.56, topHalf: 0.016, bot: 0.44, botHalf: 0.06, alpha: 0.05, phase: 3.4 },
      { top: 0.17, topHalf: 0.018, bot: 0.11, botHalf: 0.07, alpha: 0.05, phase: 4.6 },
    ];

    const unit = Math.min(H, W * 1.55);
    const makeMotes = (
      count: number,
      yMin: number,
      yMax: number,
      fallMin: number,
      fallMax: number,
      swayPx: number,
      sizeUp: number,
    ): Mote[] => {
      const list: Mote[] = [];
      for (let i = 0; i < count; i += 1) {
        list.push({
          x: rng(),
          y: yMin + rng() * (yMax - yMin),
          fall: fallMin + rng() * (fallMax - fallMin),
          sway: (0.35 + rng() * swayPx) * (unit / 220),
          phase: rng() * Math.PI * 2,
          freq: 0.5 + rng() * 1.1,
          size: rng() < sizeUp ? 2 : 1,
          tone: Math.floor(rng() * 3),
        });
      }
      return list;
    };

    this.motes = [
      makeMotes(Math.round(8 + W * 0.11), 0.22, 0.95, 0.012, 0.034, 14, 0.42),
      makeMotes(Math.round(6 + W * 0.085), 0.08, 0.95, 0.032, 0.075, 20, 0.3),
      makeMotes(Math.round(14 + W * 0.22), 0.02, 0.95, 0.03, 0.072, 13, 0.22),
      makeMotes(Math.round(6 + W * 0.1), 0.1, 0.95, 0.022, 0.05, 20, 0.35),
    ];
  }

  protected draw(_delta: number, time: number): void {
    const frame = this.frame;
    if (!frame || this.bases.length < 4) return;
    const { W, H, layout } = this;
    const reduced = this.context.reducedMotion ?? false;
    const t = reduced ? 0 : time;

    // Posición en el ciclo de estaciones y fundido ordenado entre bases.
    const cyclePos = (t / PERIOD) % 4;
    const from = Math.floor(cyclePos) % 4;
    const frac = cyclePos - Math.floor(cyclePos);
    let to = from;
    let blend = 0;
    if (frac > HOLD) {
      to = (from + 1) % 4;
      blend = (frac - HOLD) / TRANS;
    }

    const out = frame.data;
    const a = this.bases[from]?.data;
    const bData = this.bases[to]?.data;
    if (!a || !bData) return;
    if (to === from || blend <= 0.001) {
      out.set(a);
    } else {
      const sweep = 0.12;
      for (let y = 0; y < H; y += 1) {
        const rowBase = y * W * 4;
        for (let x = 0; x < W; x += 1) {
          const threshold = bayerAt(x, y) * (1 - sweep) + (x / W) * sweep;
          const si = rowBase + x * 4;
          if (blend > threshold) {
            out[si] = bData[si] ?? 0;
            out[si + 1] = bData[si + 1] ?? 0;
            out[si + 2] = bData[si + 2] ?? 0;
            out[si + 3] = 255;
          } else {
            out[si] = a[si] ?? 0;
            out[si + 1] = a[si + 1] ?? 0;
            out[si + 2] = a[si + 2] ?? 0;
            out[si + 3] = 255;
          }
        }
      }
    }

    const ctx = this.lowCtx;
    ctx.putImageData(frame, 0, 0);

    const palA = seasonPalette(from);
    const palB = seasonPalette(to);
    const k = to === from ? 0 : blend;
    const water = mixRamps(palA.water, palB.water, k);
    const waterGlow = mixRamps(palA.waterGlow, palB.waterGlow, k);
    const rope = mixRamps(palA.rope, palB.rope, k);
    const seat = mixRamps(palA.seat, palB.seat, k);
    const motes = mixRamps(palA.motes, palB.motes, k);
    const ray = mixRgb(palA.ray, palB.ray, k);
    const audio = this.context.getAudioLevel();

    const weights = [0, 0, 0, 0];
    if (to === from) weights[from] = 1;
    else {
      weights[from] = 1 - blend;
      weights[to] = blend;
    }

    /* Haces de luz (detrás de destellos y columpio). */
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rayYStart = Math.round(layout.horizonY * 0.46);
    const rayYEnd = Math.round(layout.bankY + H * 0.12);
    for (const beam of this.beams) {
      const sway = reduced ? 0 : Math.sin(t * 0.24 + beam.phase) * 0.012;
      const pulse = 0.82 + 0.18 * Math.sin(t * 0.37 + beam.phase * 1.4);
      for (let y = rayYStart; y < rayYEnd; y += 2) {
        const v = (y - rayYStart) / (rayYEnd - rayYStart);
        const fade = Math.pow(1 - v, 0.8);
        const alpha = beam.alpha * pulse * (0.3 + 0.7 * fade) * (1 + audio * 0.12);
        if (alpha < 0.008) continue;
        const cx = (beam.top + (beam.bot - beam.top) * v + sway * v) * W;
        const half = (beam.topHalf + (beam.botHalf - beam.topHalf) * v) * W;
        ctx.globalAlpha = Math.min(0.25, alpha);
        ctx.fillStyle = cssRgb(ray);
        ctx.fillRect(Math.round(cx - half), y, Math.max(1, Math.round(half * 2)), 2);
      }
    }
    ctx.restore();

    /* Ondas y destellos del agua. */
    const lightTint = mixRgb(water[1] ?? [120, 220, 210], waterGlow[1] ?? [200, 250, 240], 0.4);
    const darkTint = water[4] ?? [20, 110, 130];
    ctx.save();
    for (const ripple of this.ripples) {
      const shift = reduced ? 0 : t * ripple.speed * ripple.dir;
      const x = ((((ripple.x0 + shift) % ripple.range) + ripple.range) % ripple.range) + 2;
      const breathe = 0.72 + 0.28 * Math.sin(t * 0.8 + ripple.phase);
      ctx.globalAlpha = ripple.alpha * breathe;
      ctx.fillStyle = cssRgb(ripple.light ? lightTint : darkTint);
      ctx.fillRect(Math.round(x), ripple.y, ripple.w, 1);
    }
    ctx.globalAlpha = 1;

    for (const sp of this.sparkles) {
      const wave = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * sp.speed + sp.phase);
      const shimmer = Math.pow(Math.max(0, wave), 2.3);
      if (shimmer < 0.03) continue;
      const alpha = Math.min(1, shimmer * sp.strength * (1 + audio * 0.18));
      const dx = reduced ? 0 : Math.sin(t * 0.6 + sp.phase) * sp.drift;
      const dy = reduced ? 0 : Math.round(Math.sin(t * 0.9 + sp.phase) * 0.6);
      const color =
        sp.tone === 0
          ? (waterGlow[0] ?? [255, 255, 255])
          : sp.tone === 1
            ? (waterGlow[1] ?? [210, 250, 245])
            : (waterGlow[2] ?? [150, 230, 225]);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = cssRgb(color);
      ctx.fillRect(Math.round(sp.x + dx), Math.round(sp.y + dy), sp.w, sp.h);
    }
    ctx.restore();

    /* Columpio: cuerdas y tablón con vaivén pendular. */
    this.drawSwing(ctx, reduced ? 0 : time, rope, seat);

    /* Motas de estación. */
    ctx.save();
    for (let s = 0; s < 4; s += 1) {
      const weight = weights[s] ?? 0;
      if (weight <= 0.02) continue;
      const list = this.motes[s] ?? [];
      for (const m of list) {
        const color = motes[m.tone % motes.length] ?? [255, 255, 255];
        if (s === 0) {
          // Luciérnagas y polen luminoso: ascienden y titilan.
          const yN = wrapMotion(m.y - t * m.fall);
          const xN =
            m.x + Math.sin(t * m.freq * 0.5 + m.phase) * (m.sway / W) + Math.sin(t * 0.21 + m.phase) * 0.012;
          const blink = 0.3 + 0.7 * Math.max(0, Math.sin(t * m.freq * 1.15 + m.phase));
          const alpha = weight * blink * (0.72 + audio * 0.35) * (reduced ? 0.7 : 1);
          if (alpha < 0.05) continue;
          const px = Math.round(xN * W);
          const py = Math.round(yN * H);
          ctx.globalAlpha = Math.min(1, alpha * 0.22);
          ctx.fillStyle = cssRgb(color);
          ctx.fillRect(px - 1, py - 1, m.size + 2, m.size + 2);
          ctx.globalAlpha = Math.min(1, alpha);
          ctx.fillRect(px, py, m.size, m.size);
        } else if (s === 1) {
          // Hojas de otoño girando al caer.
          const yN = wrapMotion(m.y + t * m.fall);
          const xN = m.x + Math.sin(t * m.freq * 1.7 + m.phase) * (m.sway / W);
          const flutter = Math.sin(t * m.freq * 2.6 + m.phase) > 0;
          ctx.globalAlpha = Math.min(1, weight * 0.92);
          ctx.fillStyle = cssRgb(color);
          ctx.fillRect(Math.round(xN * W), Math.round(yN * H), m.size + 1, flutter ? 1 : 2);
        } else if (s === 2) {
          // Copos de nieve lentos.
          const yN = wrapMotion(m.y + t * m.fall);
          const xN = m.x + Math.sin(t * m.freq + m.phase) * (m.sway / W);
          const alpha = weight * (0.62 + 0.32 * Math.sin(t * 1.1 + m.phase));
          if (alpha < 0.05) continue;
          ctx.globalAlpha = Math.min(0.96, alpha);
          ctx.fillStyle = cssRgb(color);
          ctx.fillRect(Math.round(xN * W), Math.round(yN * H), m.size, m.size);
          if (m.tone === 2 && !reduced) {
            ctx.globalAlpha = Math.min(0.4, alpha * 0.5);
            ctx.fillRect(Math.round(xN * W) + 1, Math.round(yN * H) - 1, 1, 1);
          }
        } else {
          // Pétalos de primavera.
          const yN = wrapMotion(m.y + t * m.fall);
          const xN = m.x + Math.sin(t * m.freq * 1.5 + m.phase) * (m.sway / W);
          const open = Math.sin(t * m.freq * 2.1 + m.phase) > 0;
          ctx.globalAlpha = Math.min(1, weight * 0.88);
          ctx.fillStyle = cssRgb(color);
          ctx.fillRect(Math.round(xN * W), Math.round(yN * H), open ? 2 : 1, open ? 1 : 2);
        }
      }
    }
    ctx.restore();

    // Aparición suave al entrar al capítulo.
    const reveal = reduced ? 1 : Math.min(1, Math.max(0, (time - 0.05) / 0.85));
    if (reveal < 1) {
      ctx.fillStyle = `rgba(0,0,0,${(1 - reveal).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    const screen = this.ctx;
    screen.globalAlpha = 1;
    screen.globalCompositeOperation = 'source-over';
    screen.imageSmoothingEnabled = false;
    screen.drawImage(this.low, 0, 0, W, H, 0, 0, W * this.scale, H * this.scale);
  }

  private drawSwing(
    ctx: CanvasRenderingContext2D,
    time: number,
    rope: readonly RGB[],
    seat: readonly RGB[],
  ): void {
    const L = this.layout;
    const angle = 0.052 * Math.sin(time * 1.05) + 0.016 * Math.sin(time * 2.25 + 0.8);
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const len = L.swingSeatY - L.swingAnchorY;
    const topSpread = L.swingSeatW * 0.3;
    const bottomSpread = L.swingSeatW * 0.36;
    const ax = L.swingX;
    const ay = L.swingAnchorY;
    const midX = ax + sinA * len;
    const midY = ay + cosA * len;
    const dirX = cosA;
    const dirY = -sinA;

    const topLx = ax - topSpread;
    const topRx = ax + topSpread;
    const botLx = midX - dirX * bottomSpread;
    const botLy = midY - dirY * bottomSpread;
    const botRx = midX + dirX * bottomSpread;
    const botRy = midY + dirY * bottomSpread;

    const lit = cssRgb(rope[0] ?? [220, 200, 140]);
    const dim = cssRgb(rope[1] ?? [170, 150, 100]);
    drawLine1px(ctx, topLx, ay, botLx, botLy, lit, dim);
    drawLine1px(ctx, topRx, ay, botRx, botRy, lit, dim);

    // Tablón: quad con grosor, cara superior iluminada y canto en sombra.
    const half = L.swingSeatW * 0.5;
    const thick = Math.max(2, Math.round(L.H * 0.014));
    const halfT = thick * 0.5;
    const pX = dirX;
    const pY = dirY;
    const dX = sinA;
    const dY = cosA;
    const corner = (along: number, across: number): [number, number] => [
      midX + pX * along + dX * across,
      midY + pY * along + dY * across,
    ];
    const body: [number, number][] = [
      corner(-half, -halfT),
      corner(half, -halfT),
      corner(half, halfT),
      corner(-half, halfT),
    ];
    fillQuad(ctx, body, cssRgb(seat[1] ?? [130, 90, 50]));
    const top: [number, number][] = [
      corner(-half, -halfT),
      corner(half, -halfT),
      corner(half, -halfT * 0.2),
      corner(-half, -halfT * 0.2),
    ];
    fillQuad(ctx, top, cssRgb(seat[0] ?? [180, 130, 70]));
    const bottom: [number, number][] = [
      corner(-half, halfT * 0.35),
      corner(half, halfT * 0.35),
      corner(half, halfT),
      corner(-half, halfT),
    ];
    fillQuad(ctx, bottom, cssRgb(seat[2] ?? [80, 55, 30]));

    // Nudos donde las cuerdas abrazan el tablón.
    ctx.fillStyle = lit;
    ctx.fillRect(Math.round(botLx) - 1, Math.round(botLy) - 1, 2, 2);
    ctx.fillRect(Math.round(botRx) - 1, Math.round(botRy) - 1, 2, 2);
  }
}

export { SUMMER };
