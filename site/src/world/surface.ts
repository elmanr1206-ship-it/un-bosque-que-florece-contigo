/**
 * Superficie pixel-art de baja resolución.
 *
 * Todas las escenas nuevas dibujan en un lienzo pequeño (unos cientos de
 * píxeles de ancho) y lo amplían sin interpolación. Así cada trazo es un
 * píxel nítido y el fondo se puede precalcular una sola vez por tamaño.
 */

export interface SceneOptions {
  readonly reducedMotion?: boolean;
}

export type RGB = readonly [number, number, number];

export function hexToRgb(hex: string): RGB {
  const value = hex.replace('#', '');
  const full =
    value.length === 3
      ? value
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : value;
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

export function rgb(color: RGB, alpha = 1): string {
  if (alpha >= 1) return `rgb(${color[0]},${color[1]},${color[2]})`;
  return `rgba(${color[0]},${color[1]},${color[2]},${alpha.toFixed(3)})`;
}

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
}

export function createOffscreen(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear el lienzo de la escena.');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

/** Pinta un fondo pixel a pixel con una función que devuelve color RGB o null. */
export function paintPixelBackground(
  width: number,
  height: number,
  pixel: (x: number, y: number, nx: number, ny: number) => RGB | null,
): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen(width, height);
  const image = ctx.createImageData(width, height);
  const data = image.data;
  for (let y = 0; y < height; y += 1) {
    const ny = y / Math.max(1, height - 1);
    for (let x = 0; x < width; x += 1) {
      const nx = x / Math.max(1, width - 1);
      const color = pixel(x, y, nx, ny);
      if (!color) continue;
      const i = (y * width + x) * 4;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const span = edge1 - edge0;
  const t = clamp01((value - edge0) / (span === 0 ? 1e-6 : span));
  return t * t * (3 - 2 * t);
}

/** Elige un índice de una rampa con dithering ordenado (0..1). */
export function rampIndex(t: number, dither: number, length: number, spread = 0.9): number {
  if (length <= 1) return 0;
  const last = length - 1;
  const value = clamp01(t) * last + (dither - 0.5) * spread;
  return Math.max(0, Math.min(last, Math.floor(value + 0.5)));
}

export function rampColor(
  ramp: readonly RGB[],
  t: number,
  dither: number,
  spread = 0.9,
): RGB {
  const idx = rampIndex(t, dither, ramp.length, spread);
  return ramp[idx] ?? ramp[0] ?? [0, 0, 0];
}

export abstract class PixelScene {
  protected readonly canvas: HTMLCanvasElement;
  protected readonly out: CanvasRenderingContext2D;
  protected readonly reducedMotion: boolean;

  protected low: HTMLCanvasElement = makeCanvas(1, 1);
  protected ctx: CanvasRenderingContext2D = this.low.getContext('2d')!;
  protected W = 1;
  protected H = 1;
  protected cssW = 1;
  protected cssH = 1;
  protected dpr = 1;
  protected elapsed = 0;
  protected running = false;

  private raf = 0;
  private lastTime = 0;
  private ro: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, options: SceneOptions = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(options.reducedMotion);
    const out = canvas.getContext('2d', { alpha: false });
    if (!out) throw new Error('No se pudo inicializar el lienzo 2D.');
    this.out = out;

    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(canvas);
    }
    window.addEventListener('resize', this.handleResize, { passive: true });
  }

  start(): void {
    if (this.running && !this.reducedMotion) return;
    this.resize();
    if (this.reducedMotion) {
      this.running = true;
      this.elapsed = 1.4;
      this.drawFrame(this.elapsed);
      return;
    }
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy(): void {
    this.stop();
    this.ro?.disconnect();
    window.removeEventListener('resize', this.handleResize);
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || this.canvas.clientWidth || window.innerWidth);
    const cssH = Math.max(1, rect.height || this.canvas.clientHeight || window.innerHeight);
    const pxSize = cssW < 700 ? 2.35 : cssW < 1000 ? 3 : 3.6;
    const W = Math.max(140, Math.min(440, Math.round(cssW / pxSize)));
    const H = Math.max(110, Math.round((W * cssH) / cssW));

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.max(1, Math.ceil((cssW * dpr) / W));
    const backW = W * scale;
    const backH = H * scale;

    const changed = W !== this.W || H !== this.H || this.canvas.width !== backW || this.canvas.height !== backH;
    this.cssW = cssW;
    this.cssH = cssH;
    this.dpr = dpr;
    if (this.canvas.width !== backW || this.canvas.height !== backH) {
      this.canvas.width = backW;
      this.canvas.height = backH;
    }
    if (changed || this.low.width !== W || this.low.height !== H) {
      const was = { W: this.W, H: this.H };
      this.W = W;
      this.H = H;
      const fresh = createOffscreen(W, H);
      this.low = fresh.canvas;
      this.ctx = fresh.ctx;
      this.onResize(was.W, was.H);
    }
    this.out.imageSmoothingEnabled = false;

    if (this.reducedMotion || !this.running) {
      // En reposo basta con un fotograma determinista para que el canvas
      // nunca quede en blanco (por ejemplo, al cambiar de capítulo).
      this.drawFrame(this.elapsed);
    }
  }

  /** Redibuja un fotograma aunque la animación esté detenida. */
  refresh(): void {
    if (this.W <= 1) this.resize();
    this.drawFrame(this.elapsed);
  }

  protected onResize(_oldW: number, _oldH: number): void {
    // Las escenas recalculan su fondo cacheado aquí.
  }

  protected abstract draw(_time: number): void;

  protected drawFrame(time: number): void {
    if (this.W <= 1) return;
    this.ctx.save();
    this.ctx.globalAlpha = 1;
    this.ctx.globalCompositeOperation = 'source-over';
    this.draw(time);
    this.ctx.restore();

    this.out.imageSmoothingEnabled = false;
    this.out.drawImage(this.low, 0, 0, this.W, this.H, 0, 0, this.canvas.width, this.canvas.height);
  }

  /** Normaliza coordenadas de puntero respecto al CSS del lienzo. */
  protected normFromEvent(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / Math.max(1, rect.width),
      y: (event.clientY - rect.top) / Math.max(1, rect.height),
    };
  }

  private readonly loop = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const delta = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += delta;
    this.drawFrame(this.elapsed);
  };

  private readonly handleResize = (): void => {
    this.resize();
  };
}
