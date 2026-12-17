/**
 * El obby suave de las conchas: tres saltos entre rocas de una cala de
 * Taganga, sin tiempo ni castigo. Al llegar a la última roca brilla la
 * concha dorada.
 */

import type { AvatarConfig } from '../avatar/options';
import { bayerAt, hash2, valueNoise } from '../scenes/lakePaint';
import { getShell } from '../shells/data';
import { drawMariana } from './avatar';
import { drawShellSprite } from './shells';
import {
  PixelScene,
  clamp01,
  createOffscreen,
  hexToRgb,
  mixRgb,
  rampColor,
  type RGB,
} from './surface';

const SKY: readonly RGB[] = [
  '#3a7f9c',
  '#5fa6b6',
  '#8ccac4',
  '#c2e0c8',
  '#f6e6b8',
  '#ffd894',
].map(hexToRgb);

const SEA: readonly RGB[] = [
  '#0d4c66',
  '#146a80',
  '#1f8a94',
  '#3fb0a8',
  '#7fd4c0',
  '#c4eedc',
].map(hexToRgb);

const ROCK = [
  hexToRgb('#2f2634'),
  hexToRgb('#473a4a'),
  hexToRgb('#665466'),
  hexToRgb('#8a7480'),
  hexToRgb('#b59ca0'),
];

const ROCK_X = [0.2, 0.41, 0.6, 0.8] as const;
const ROCK_Y = [0.83, 0.77, 0.71, 0.64] as const;

function paintBackdrop(W: number, H: number): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen(W, H);
  const img = ctx.createImageData(W, H);
  const data = img.data;
  const horizon = Math.round(H * 0.38);

  for (let y = 0; y < H; y += 1) {
    const ny = y / H;
    for (let x = 0; x < W; x += 1) {
      const nx = x / W;
      const b = bayerAt(x, y);
      let color: RGB;
      if (y < horizon) {
        const t = Math.pow(clamp01(ny / (horizon / H)), 1.1);
        color = rampColor(SKY, t, b, 0.85);
        // Cerros secos al fondo.
        const nxRidge = Math.pow(Math.max(0, (nx - 0.62) / 0.38), 0.8);
        const ridge = horizon - Math.round(H * (0.05 + nxRidge * 0.08 + valueNoise(nx * 9 + 2, 1.2) * 0.025));
        if (y >= ridge) color = rampColor([hexToRgb('#6b6350'), hexToRgb('#8a7c60'), hexToRgb('#ad9a72')], clamp01((y - ridge) / (horizon - ridge)) * 0.9, b, 0.7);
      } else {
        const seaT = clamp01((y - horizon) / Math.max(1, H - horizon));
        color = rampColor(SEA, Math.pow(seaT, 0.9), b, 0.85);
        const glint = Math.sin(y * 1.6 + nx * 15 + valueNoise(nx * 16, y * 0.3) * 4);
        if (glint > 0.9) color = mixRgb(color, hexToRgb('#eafaf0'), 0.45);
        // Sombra de la cala en primer plano.
        if (ny > 0.9) color = mixRgb(color, hexToRgb('#0b3648'), (ny - 0.9) * 4);
      }
      const i = (y * W + x) * 4;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Rocas: montones de píxeles con luz superior.
  for (let r = 0; r < ROCK_X.length; r += 1) {
    const cx = Math.round(ROCK_X[r]! * W);
    const cy = Math.round(ROCK_Y[r]! * H);
    const rx = Math.round(W * (r === 0 ? 0.11 : 0.075 - r * 0.004));
    const ry = Math.round(H * (r === 0 ? 0.055 : 0.05));
    for (let yy = -ry; yy <= ry; yy += 1) {
      for (let xx = -rx; xx <= rx; xx += 1) {
        const d = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry);
        if (d > 1) continue;
        const edgeNoise = hash2(xx * 3 + r * 17, yy * 5 + 3) * 0.12;
        if (d + edgeNoise > 1.03) continue;
        const shade = clamp01((yy + ry) / (2 * ry) * 0.7 + (xx / rx) * 0.15 + hash2(xx + 1, yy + 7) * 0.12);
        const col = rampColor(ROCK, shade, bayerAt(cx + xx, cy + yy), 0.75);
        ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
        ctx.fillRect(cx + xx, cy + yy, 1, 1);
      }
    }
    // Espuma en la base.
    ctx.fillStyle = 'rgba(228, 250, 240, 0.55)';
    for (let i = 0; i < 8; i += 1) {
      const fx = cx - rx + Math.round(hash2(i + r * 13, 3) * rx * 2);
      ctx.fillRect(fx, cy + ry + 1 + (i % 2), Math.max(2, Math.round(rx * 0.24)), 1);
    }
  }
  return canvas;
}

export class ObbyScene extends PixelScene {
  private bg: HTMLCanvasElement | null = null;
  private avatar: AvatarConfig | null = null;
  private step = 0;
  private from = 0;
  private to = 0;
  private jumpStart = -1;
  private jumpDuration = 0.52;
  private resolver: (() => void) | null = null;

  setAvatar(avatar: AvatarConfig): void {
    this.avatar = avatar;
    this.refresh();
  }

  reset(): void {
    this.setStep(0);
  }

  /** Coloca a Mariana en una roca concreta sin animar (al volver a la cala). */
  setStep(step: number): void {
    const clamped = Math.max(0, Math.min(ROCK_X.length - 1, Math.round(step)));
    this.step = clamped;
    this.from = clamped;
    this.to = clamped;
    this.jumpStart = -1;
    const pending = this.resolver;
    this.resolver = null;
    this.refresh();
    pending?.();
  }

  get currentStep(): number {
    return this.step;
  }

  /** Avanza un salto. Devuelve false si ya está saltando o llegó al final. */
  jump(): Promise<boolean> {
    if (this.resolver || this.step >= ROCK_X.length - 1) return Promise.resolve(false);
    const target = this.step + 1;
    if (this.reducedMotion) {
      this.step = target;
      this.refresh();
      return Promise.resolve(true);
    }
    this.from = this.step;
    this.to = target;
    this.jumpStart = this.elapsed;
    if (!this.running) this.start();
    return new Promise<boolean>((resolve) => {
      this.resolver = () => resolve(true);
    });
  }

  protected override onResize(): void {
    this.bg = paintBackdrop(this.W, this.H);
  }

  protected draw(time: number): void {
    if (!this.bg) this.onResize();
    const ctx = this.ctx;
    const { W, H } = this;
    const bg = this.bg;
    if (!bg) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg, 0, 0);

    let jumpT = 0;
    if (this.jumpStart >= 0) {
      jumpT = clamp01((time - this.jumpStart) / this.jumpDuration);
      if (jumpT >= 1) {
        this.step = this.to;
        this.jumpStart = -1;
        const done = this.resolver;
        this.resolver = null;
        if (done) {
          // Resolver fuera del dibujo para no reentrar en refresh.
          queueMicrotask(done);
        }
      }
    }

    // Olas y espuma animadas.
    const rect = (x: number, y: number, w: number, h: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    };
    const t = time;
    for (let i = 0; i < 14; i += 1) {
      const nx = hash2(i * 7 + 1, 5);
      const ny = 0.44 + hash2(i * 3 + 2, 9) * 0.5;
      const a = 0.18 + 0.22 * Math.max(0, Math.sin(t * 1.1 + i * 1.4));
      ctx.globalAlpha = a;
      rect(nx * W + Math.sin(t * 0.6 + i) * 3, ny * H, i % 3 === 0 ? 5 : 3, 1, '#e8faf2');
    }
    ctx.globalAlpha = 1;

    // Concha dorada en la última roca.
    const gold = getShell('dorada');
    const lastX = Math.round(ROCK_X[ROCK_X.length - 1]! * W);
    const lastY = Math.round(ROCK_Y[ROCK_Y.length - 1]! * H) - Math.round(H * 0.03);
    const arrived = this.step >= ROCK_X.length - 1 || (this.resolver !== null && this.to === ROCK_X.length - 1 && jumpT > 0.8);
    const glow = arrived ? 0.75 + 0.25 * Math.sin(t * 2.6) : 0.22 + 0.1 * Math.sin(t * 1.7);
    ctx.globalAlpha = glow * 0.4;
    rect(lastX - 9, lastY - 12, 18, 20, '#ffe7a8');
    ctx.globalAlpha = 1;
    if (gold) {
      drawShellSprite(ctx, gold, lastX - 3, lastY - 6, {
        scale: 1,
        alpha: arrived ? 1 : 0.55,
        silhouette: arrived ? undefined : '#6a635e',
      });
    }
    if (arrived) {
      const a = 0.55 + 0.45 * Math.sin(t * 3.1);
      ctx.globalAlpha = a;
      rect(lastX - 6, lastY - 9 - Math.round(Math.sin(t * 2) * 1), 1, 3, '#fff6d6');
      rect(lastX - 7, lastY - 8 - Math.round(Math.sin(t * 2) * 1), 3, 1, '#fff6d6');
      rect(lastX + 5, lastY - 2, 1, 1, '#fff6d6');
      ctx.globalAlpha = 1;
    }

    // Mariana saltando entre rocas.
    const avatar = this.avatar;
    if (avatar) {
      let idxFrom = this.step;
      let idxTo = this.step;
      let tt = 0;
      if (this.jumpStart >= 0) {
        idxFrom = this.from;
        idxTo = this.to;
        tt = jumpT;
      } else if (this.resolver && !this.reducedMotion) {
        idxFrom = this.from;
        idxTo = this.to;
        tt = 0;
      }
      const ax = ROCK_X[idxFrom] ?? 0.2;
      const ay = ROCK_Y[idxFrom] ?? 0.83;
      const bx = ROCK_X[idxTo] ?? ax;
      const by = ROCK_Y[idxTo] ?? ay;
      const ease = tt * tt * (3 - 2 * tt);
      const nx = ax + (bx - ax) * ease;
      const baseInterp = ay + (by - ay) * ease;
      const arc = Math.sin(Math.PI * tt) * 0.11;
      const baseX = Math.round(nx * W);
      const baseY = Math.round((baseInterp - arc) * H) + (tt === 0 ? Math.round(Math.sin(t * 1.8) * 0.6) : 0);
      const scale = Math.max(1, Math.round(H / 150));
      // Sombras sobre la roca.
      if (tt < 0.02 || tt > 0.98) {
        ctx.fillStyle = 'rgba(20, 14, 28, 0.3)';
        ctx.fillRect(baseX - 4 * scale, baseY - 1, 9 * scale, 2);
      }
      drawMariana(ctx, baseX, baseY + Math.round(2 * scale), avatar, {
        scale,
        lean: Math.round((ease - 0.5) * 2),
      });
    }

    // Viñeta suave.
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    vig.addColorStop(0, 'rgba(8, 20, 28, 0)');
    vig.addColorStop(1, 'rgba(8, 20, 28, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }
}
