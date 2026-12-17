import * as THREE from 'three';

export interface SongClock {
  readonly currentTime: number;
  readonly duration: number;
  readonly playing: boolean;
}

export interface SceneContext {
  /** Nivel de audio 0..1, suavizado. */
  getAudioLevel(): number;
  /** Bandas graves/medias/altas 0..1 (opcional). */
  getBands?(): readonly number[];
  /** Reloj de la canción para escenas que se sincronizan al pulso. */
  getSongClock?(): SongClock;
  /** Movimiento reducido. */
  readonly reducedMotion?: boolean;
}

/** Interfaz común de todas las escenas (WebGL o Canvas 2D). */
export interface SceneLike {
  start(): void;
  stop(): void;
  dispose(): void;
  resize(): void;
}

/**
 * Base para escenas WebGL: renderer, tamaño, puntero suavizado y bucle.
 * Cada escena se crea la primera vez que se visita y luego se reutiliza.
 */
export abstract class CanvasScene implements SceneLike {
  protected readonly renderer: THREE.WebGLRenderer;
  protected readonly canvas: HTMLCanvasElement;
  protected readonly context: SceneContext;
  protected readonly timer = new THREE.Timer();
  protected readonly pointer = new THREE.Vector2();
  protected readonly smoothPointer = new THREE.Vector2();
  protected width = 1;
  protected height = 1;
  protected dpr = 1;
  protected elapsed = 0;
  protected running = false;

  private readonly maxDpr: number;
  private raf = 0;

  constructor(canvas: HTMLCanvasElement, context: SceneContext, maxDpr = 1.75) {
    this.canvas = canvas;
    this.context = context;
    this.maxDpr = maxDpr;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    window.addEventListener('pointermove', this.handlePointer, { passive: true });
    window.addEventListener('resize', this.handleResize, { passive: true });
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.timer.reset();
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  dispose(): void {
    this.stop();
    window.removeEventListener('pointermove', this.handlePointer);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }

  resize(): void {
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);

    this.width = width;
    this.height = height;
    this.dpr = dpr;

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.onResize(width, height);
  }

  protected onResize(_width: number, _height: number): void {
    // Las escenas ajustan cámara/uniformes aquí.
  }

  protected abstract draw(delta: number, time: number): void;

  /** Actualiza el puntero desde coordenadas de pantalla (también sirve para toques). */
  setPointer(clientX: number, clientY: number): void {
    this.pointer.set(
      (clientX / window.innerWidth) * 2 - 1,
      -((clientY / window.innerHeight) * 2 - 1),
    );
  }

  private readonly loop = (timestamp?: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);

    this.timer.update(timestamp);
    const delta = Math.min(this.timer.getDelta(), 0.05);
    this.elapsed += delta;
    const ease = 1 - Math.exp(-delta * 3.6);
    this.smoothPointer.lerp(this.pointer, ease);

    this.draw(delta, this.elapsed);
  };

  private readonly handlePointer = (event: PointerEvent): void => {
    this.setPointer(event.clientX, event.clientY);
  };

  private readonly handleResize = (): void => {
    this.resize();
  };
}
