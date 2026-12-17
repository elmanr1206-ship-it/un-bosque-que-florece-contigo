/**
 * Vista previa de la pulsera en pixel-art: un arco de hilo con cinco conchas
 * y un dije colgante, sobre un fondo de atardecer.
 */

import { getCharm, getThread, BRACELET_SIZE } from '../bracelet/logic';
import { bayerAt, valueNoise } from '../scenes/lakePaint';
import { getShell, type Shell } from '../shells/data';
import { drawShellSprite } from './shells';
import { clamp01, hexToRgb, mixRgb, rgb, type RGB } from './surface';

const LOW_W = 146;
const LOW_H = 84;

let lowCanvas: HTMLCanvasElement | null = null;
let lowCtx: CanvasRenderingContext2D | null = null;

function ensureLow(): CanvasRenderingContext2D | null {
  if (lowCanvas && lowCtx) return lowCtx;
  if (typeof document === 'undefined') return null;
  lowCanvas = document.createElement('canvas');
  lowCanvas.width = LOW_W;
  lowCanvas.height = LOW_H;
  lowCtx = lowCanvas.getContext('2d');
  if (lowCtx) lowCtx.imageSmoothingEnabled = false;
  return lowCtx;
}

const SKY: readonly RGB[] = ['#221a40', '#3d2458', '#6b3368', '#a34668', '#d76a60', '#f59a5e', '#ffc678'].map(hexToRgb);
const SEA: readonly RGB[] = ['#14324c', '#1d4a64', '#2a6a7e', '#4a9498', '#84c2b4'].map(hexToRgb);

function paintBackdrop(ctx: CanvasRenderingContext2D): void {
  const horizon = Math.round(LOW_H * 0.58);
  const img = ctx.createImageData(LOW_W, LOW_H);
  const data = img.data;
  for (let y = 0; y < LOW_H; y += 1) {
    for (let x = 0; x < LOW_W; x += 1) {
      const b = bayerAt(x, y);
      const nx = x / LOW_W;
      const ny = y / LOW_H;
      let c: RGB;
      if (y < horizon) {
        const t = Math.pow(clamp01(y / horizon), 1.15);
        const sky = SKY[Math.max(0, Math.min(SKY.length - 1, Math.floor(t * (SKY.length - 1) + (b - 0.5) * 0.9 + 0.5)))] ?? SKY[0]!;
        c = sky;
        // Sol bajo a la derecha.
        const d = Math.hypot((nx - 0.76) * 1.7, (ny - 0.48) * 1.1);
        if (d < 0.11) c = hexToRgb('#fff0c4');
        else if (d < 0.16) c = mixRgb(c, hexToRgb('#ffb86a'), 0.55);
        // Nubecillas.
        const cloud = valueNoise(nx * 4.5 + 2, ny * 16 + 1);
        if (cloud > 0.66 && ny > 0.12 && ny < 0.44) c = mixRgb(c, hexToRgb('#ff9e78'), 0.28);
      } else {
        const t = clamp01((y - horizon) / (LOW_H - horizon));
        c = SEA[Math.max(0, Math.min(SEA.length - 1, Math.floor(t * 0.6 + b * 0.2 + 0.2)))] ?? SEA[0]!;
        if (Math.abs(nx - 0.76) < 0.16 - t * 0.05 && Math.sin(y * 2.2 + nx * 17) > 0.78) {
          c = mixRgb(c, hexToRgb('#ffd58c'), 0.6);
        }
      }
      const i = (y * LOW_W + x) * 4;
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function drawCharm(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  charmId: string,
): void {
  const charm = getCharm(charmId);
  const color = charm?.color ?? '#ffd166';
  const accent = charm?.accent ?? '#f08a3c';
  const px = (dx: number, dy: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(cx + dx), Math.round(cy + dy), w, h);
  };
  // Anilla.
  px(-1, -2, 3, 1, '#e8c680');
  if (charmId === 'luna') {
    px(-3, 0, 6, 5, color);
    px(-1, 1, 4, 3, accent);
    px(0, 1, 2, 3, '#2b2244');
    px(-3, 1, 1, 3, color);
    px(2, 1, 1, 1, color);
    px(2, 3, 1, 1, color);
  } else if (charmId === 'ola') {
    px(-4, 1, 8, 4, color);
    px(-4, 0, 3, 2, color);
    px(-1, 1, 2, 1, accent);
    px(2, 2, 2, 1, accent);
    px(-4, 4, 8, 1, '#2f6f86');
    px(-2, 3, 1, 1, '#e8fbff');
  } else if (charmId === 'estrella') {
    px(-1, -1, 3, 7, color);
    px(-3, 1, 7, 3, color);
    px(-2, 2, 5, 1, accent);
    px(0, 1, 1, 3, '#fff6dc');
  } else {
    // Sol.
    px(-2, 0, 5, 5, color);
    px(-1, 1, 3, 3, '#fff0b8');
    px(-4, 2, 1, 1, accent);
    px(4, 2, 1, 1, accent);
    px(0, -2, 1, 1, accent);
    px(0, 6, 1, 1, accent);
    px(-3, -1, 1, 1, accent);
    px(3, -1, 1, 1, accent);
    px(-3, 5, 1, 1, accent);
    px(3, 5, 1, 1, accent);
  }
}

export interface BraceletPreviewOptions {
  readonly time?: number;
  readonly complete?: boolean;
}

export function drawBraceletPreview(
  canvas: HTMLCanvasElement,
  shells: readonly string[],
  threadId: string,
  charmId: string,
  options: BraceletPreviewOptions = {},
): void {
  if (typeof document === 'undefined') return;
  canvas.width = LOW_W;
  canvas.height = LOW_H;
  canvas.style.aspectRatio = `${LOW_W} / ${LOW_H}`;
  const out = canvas.getContext('2d');
  if (!out) return;
  out.imageSmoothingEnabled = false;

  const ctx = ensureLow();
  if (!ctx) return;
  ctx.clearRect(0, 0, LOW_W, LOW_H);
  paintBackdrop(ctx);

  const thread = getThread(threadId);
  const color = thread?.color ?? '#f08a72';
  const shade = thread?.shade ?? '#b8534e';
  const t = options.time ?? 0;
  const complete = Boolean(options.complete);

  // Arco del hilo (semionda).
  const left = 20;
  const right = LOW_W - 20;
  const topY = 34;
  const sag = 26;
  const arcPoint = (u: number): { x: number; y: number } => {
    const x = left + (right - left) * u;
    const y = topY + Math.sin(u * Math.PI) * sag;
    return { x, y };
  };

  // Cuerda doble de píxeles.
  const steps = 78;
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const p = arcPoint(u);
    ctx.fillStyle = shade;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y - 1), 1, 1);
    if (i % 5 === 0) {
      ctx.fillStyle = complete ? '#ffe8b0' : '#f6e3c4';
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      ctx.fillStyle = shade;
      ctx.fillRect(Math.round(p.x), Math.round(p.y + 2), 1, 1);
    }
  }

  // Conchas a lo largo del arco.
  const count = BRACELET_SIZE;
  const slots = [0.14, 0.32, 0.5, 0.68, 0.86];
  for (let i = 0; i < count; i += 1) {
    const u = slots[i] ?? 0.5;
    const p = arcPoint(u);
    const shell: Shell | undefined = getShell(shells[i] ?? '');
    if (shell) {
      drawShellSprite(ctx, shell, Math.round(p.x - 3), Math.round(p.y - 3), { scale: 1 });
    } else {
      // Hueco vacío: silueta tenue.
      ctx.fillStyle = 'rgba(20, 14, 32, 0.55)';
      ctx.fillRect(Math.round(p.x - 3), Math.round(p.y - 2), 7, 5);
      ctx.fillRect(Math.round(p.x - 2), Math.round(p.y - 3), 5, 7);
      ctx.fillStyle = 'rgba(246, 227, 196, 0.35)';
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
  }

  // Dije colgando del centro.
  const mid = arcPoint(0.5);
  const sway = complete ? Math.round(Math.sin(t * 1.6) * 1) : 0;
  ctx.fillStyle = shade;
  ctx.fillRect(Math.round(mid.x), Math.round(mid.y + 2), 1, 5);
  drawCharm(ctx, Math.round(mid.x), Math.round(mid.y + 8 + sway), charmId);

  // Nudo izquierdo y derecho.
  for (const u of [0.04, 0.96]) {
    const p = arcPoint(clamp01(u));
    ctx.fillStyle = shade;
    ctx.fillRect(Math.round(p.x - 1), Math.round(p.y - 1), 3, 3);
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y - 1), 1, 1);
  }

  // Destellos si está completa.
  if (complete) {
    for (let i = 0; i < 6; i += 1) {
      const sx = 22 + ((i * 37 + Math.round(t * 4)) % (LOW_W - 44));
      const sy = 14 + ((i * 19) % 26);
      const a = 0.4 + 0.5 * Math.sin(t * 2.4 + i * 1.6);
      if (a < 0.25) continue;
      ctx.fillStyle = rgb([255, 238, 190], a);
      ctx.fillRect(sx, sy, 1, 1);
      if (i % 2 === 0) {
        ctx.fillRect(sx - 1, sy, 3, 1);
        ctx.fillRect(sx, sy - 1, 1, 3);
      }
    }
  }

  out.imageSmoothingEnabled = false;
  out.clearRect(0, 0, LOW_W, LOW_H);
  out.drawImage(ctx.canvas, 0, 0, LOW_W, LOW_H, 0, 0, canvas.width, canvas.height);
}
