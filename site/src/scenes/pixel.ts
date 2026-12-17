import type { SceneContext, SceneLike } from './base';

/**
 * Base para escenas dibujadas con Canvas 2D (lago pixel-art y corazón matriz).
 * Comparte la interfaz de las escenas WebGL, pero sin renderer de Three.
 */
export abstract class PixelScene implements SceneLike {
  protected readonly canvas: HTMLCanvasElement;
  protected readonly ctx: CanvasRenderingContext2D;
  protected readonly context: SceneContext;
  protected width = 1;
  protected height = 1;
  protected dpr = 1;
  protected elapsed = 0;
  protected running = false;
  protected readonly pointer = { x: 0, y: 0 };
  protected readonly smoothPointer = { x: 0, y: 0 };

  private readonly maxDpr: number;
  private readonly target: Window;
  private raf = 0;
  private lastTime = 0;

  constructor(
    canvas: HTMLCanvasElement,
    context: SceneContext,
    target: Window = window,
    maxDpr = 1.75,
  ) {
    this.canvas = canvas;
    this.context = context;
    this.target = target;
    this.maxDpr = maxDpr;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('No se pudo inicializar el lienzo 2D.');
    }
    this.ctx = ctx;

    target.addEventListener('pointermove', this.handlePointer, { passive: true });
    target.addEventListener('resize', this.handleResize, { passive: true });
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  dispose(): void {
    this.stop();
    this.target.removeEventListener('pointermove', this.handlePointer);
    this.target.removeEventListener('resize', this.handleResize);
  }

  resize(): void {
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);

    this.width = width;
    this.height = height;
    this.dpr = dpr;

    const backingWidth = Math.max(1, Math.round(width * dpr));
    const backingHeight = Math.max(1, Math.round(height * dpr));
    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }

    this.onResize(width, height, dpr);
  }

  protected abstract onResize(width: number, height: number, dpr: number): void;
  protected abstract draw(delta: number, time: number): void;

  private readonly loop = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);

    const delta = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += delta;

    const ease = 1 - Math.exp(-delta * 3.6);
    this.smoothPointer.x += (this.pointer.x - this.smoothPointer.x) * ease;
    this.smoothPointer.y += (this.pointer.y - this.smoothPointer.y) * ease;

    this.draw(delta, this.elapsed);
  };

  private readonly handlePointer = (event: PointerEvent): void => {
    this.pointer.x = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointer.y = -((event.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
  };

  private readonly handleResize = (): void => {
    this.resize();
  };
}
