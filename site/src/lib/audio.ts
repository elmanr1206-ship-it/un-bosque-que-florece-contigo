/**
 * Audio: elemento <audio> + Web Audio API para reactividad.
 *
 * El elemento reproduce el MP3; el AnalyserNode solo lee la señal para mover
 * las escenas. Si Web Audio falla (navegador raro), el audio sigue sonando y
 * las escenas simplemente no reciben nivel (0).
 */

export interface AudioOptions {
  src: string;
  volume: number;
  loop: boolean;
  onError?: (error: unknown) => void;
}

export class AudioEngine {
  readonly element: HTMLAudioElement;

  level = 0;
  bands: readonly number[] = [0, 0, 0, 0];
  ready = false;
  muted = false;

  private readonly targetVolume: number;
  private readonly onError?: (error: unknown) => void;
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gain: GainNode | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private smoothed = 0;
  private started = false;

  constructor(options: AudioOptions) {
    this.targetVolume = options.volume;
    this.onError = options.onError;

    const el = new Audio();
    el.src = options.src;
    el.loop = options.loop;
    el.preload = 'auto';
    el.crossOrigin = 'anonymous';
    el.volume = 0;
    this.element = el;
  }

  /** Debe llamarse dentro de un gesto del usuario (clic / tecla). */
  async unlockAndPlay(): Promise<void> {
    if (this.started) {
      await this.context?.resume().catch(() => undefined);
      await this.element.play().catch((error) => this.onError?.(error));
      this.fadeTo(this.targetVolume, 1.2);
      return;
    }
    this.started = true;

    // Pedimos la reproducción de inmediato, todavía dentro del gesto del
    // usuario: así los navegadores no la bloquean.
    const playPromise = this.element.play().catch((error) => {
      this.onError?.(error);
    });

    try {
      const AudioContextCtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (AudioContextCtor) {
        const context = new AudioContextCtor();
        const source = context.createMediaElementSource(this.element);
        const analyser = context.createAnalyser();
        const gain = context.createGain();

        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.82;
        gain.gain.value = 0;

        source.connect(analyser);
        analyser.connect(gain);
        gain.connect(context.destination);

        this.context = context;
        this.analyser = analyser;
        this.gain = gain;
        this.timeData = new Uint8Array(analyser.fftSize);
        this.freqData = new Uint8Array(analyser.frequencyBinCount);
        this.element.volume = 1;

        await context.resume().catch(() => undefined);
      } else {
        this.element.volume = 0;
      }
    } catch (error) {
      // Sin Web Audio: reproducimos igual, con volumen directo.
      this.onError?.(error);
      this.analyser = null;
      this.timeData = null;
      this.freqData = null;
      this.element.volume = 0;
    }

    await playPromise;
    this.ready = true;
    this.fadeTo(this.targetVolume, 3.4);
  }

  /** Sube o baja el volumen de forma suave. */
  fadeTo(volume: number, seconds = 1.2): void {
    const clamped = Math.max(0, Math.min(1, volume));
    const now = this.context?.currentTime ?? 0;

    if (this.gain && this.context) {
      const param = this.gain.gain;
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(this.muted ? 0 : clamped, now + seconds);
    } else {
      this.element.volume = this.muted ? 0 : clamped;
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.element.muted = this.muted;
    if (this.gain && this.context) {
      const now = this.context.currentTime;
      this.gain.gain.cancelScheduledValues(now);
      this.gain.gain.setTargetAtTime(this.muted ? 0 : this.targetVolume, now, 0.08);
    } else {
      this.element.volume = this.muted ? 0 : this.targetVolume;
    }
    return this.muted;
  }

  /** Llamado cada frame desde el bucle principal. */
  tick(): void {
    const analyser = this.analyser;
    const timeData = this.timeData;
    const freqData = this.freqData;

    if (!analyser || !timeData || !freqData) {
      this.level = 0;
      return;
    }

    analyser.getByteTimeDomainData(timeData);
    let sum = 0;
    for (let i = 0; i < timeData.length; i += 1) {
      const value = ((timeData[i] ?? 128) - 128) / 128;
      sum += value * value;
    }
    const rms = Math.sqrt(sum / timeData.length);
    const target = Math.min(1, rms * 5.2);
    this.smoothed += (target - this.smoothed) * 0.18;
    this.level = this.smoothed;

    analyser.getByteFrequencyData(freqData);
    const ranges: Array<[number, number]> = [
      [1, 12],
      [12, 48],
      [48, 140],
      [140, 300],
    ];
    this.bands = ranges.map(([from, to]) => {
      let total = 0;
      const start = Math.min(from, freqData.length - 1);
      const end = Math.min(to, freqData.length);
      for (let i = start; i < end; i += 1) total += freqData[i] ?? 0;
      const average = total / Math.max(1, end - start) / 255;
      return Math.min(1, Math.pow(average, 0.8) * 1.5);
    });
  }

  get currentTime(): number {
    return this.element.currentTime;
  }

  get duration(): number {
    return Number.isFinite(this.element.duration) ? this.element.duration : 0;
  }

  async dispose(): Promise<void> {
    this.element.pause();
    this.element.removeAttribute('src');
    this.element.load();
    await this.context?.close().catch(() => undefined);
    this.context = null;
    this.analyser = null;
    this.gain = null;
  }
}
