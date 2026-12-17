import '../rose/fonts.css';

import { clamp01 } from '../lib/math';
import { resolveQrTarget } from '../lib/qr';
import { createQrCard, type QrCard } from '../lib/qrCard';
import { createRoseStage, type RoseStage } from '../rose/scene';
import {
  CARD_REVEAL_END,
  CARD_REVEAL_START,
  SHOW_DURATION,
  SONG_OFFSET,
} from '../rose/timeline';
import { CanvasScene, type SceneContext } from './base';

const LEGACY_POSTAL = { qrTarget: 'self', wordmark: 'SOLAZ' } as const;

export interface SunflowerSceneOptions {
  /** Se llama una sola vez al llegar a la postal final. */
  readonly onEnd?: () => void;
}

/**
 * Fase de la flor: la rosa de texto de `language-of-love` (MIT) con «te amo»
 * en 117 idiomas, que florece, gira y al final se atenúa detrás de la postal
 * con el QR.
 *
 * El nombre interno `SunflowerScene` se conserva por compatibilidad con el
 * flujo, aunque la escena ya no es un girasol. La escena se inicializa en
 * diferido (atlas de frases + QR); mientras tanto el canvas queda oscuro. El
 * reloj sigue a la canción cuando suena y, si no hay audio, cae a un reloj
 * propio.
 */
export class SunflowerScene extends CanvasScene {
  private readonly onEnd?: () => void;
  private stage: RoseStage | null = null;
  private card: QrCard | null = null;
  private ownTime = 0;
  private showTime = 0;
  private liveClock = 0;
  private ended = false;
  private endNotified = false;
  private disposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    context: SceneContext,
    options: SunflowerSceneOptions = {},
  ) {
    super(canvas, context, 2);
    this.onEnd = options.onEnd;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setClearColor(0x030305, 1);
    void this.load();
  }

  /** Tiempo actual del guion (0..SHOW_DURATION), para alinear el audio. */
  getShowTime(): number {
    return this.showTime;
  }

  private async load(): Promise<void> {
    try {
      const [stage, card] = await Promise.all([
        createRoseStage(this.renderer),
        createQrCard(
          resolveQrTarget(LEGACY_POSTAL.qrTarget, window.location.href),
          LEGACY_POSTAL.wordmark,
        ),
      ]);

      if (this.disposed) {
        stage.dispose();
        card.dispose();
        return;
      }

      stage.attachCard(card);
      this.stage = stage;
      this.card = card;
      this.stage.resize(this.width, this.height, this.dpr);
    } catch (error) {
      console.warn('[solaz] No se pudo montar la flor:', error);
    }
  }

  protected onResize(width: number, height: number): void {
    this.stage?.resize(width, height, this.dpr);
  }

  protected draw(delta: number, _time: number): void {
    this.liveClock += delta;

    let time = this.showTime;
    if (!this.ended) {
      this.ownTime = Math.min(SHOW_DURATION, this.ownTime + delta);
      time = this.ownTime;

      const clock = this.context.getSongClock?.();
      if (clock && clock.playing) {
        let songTime = clock.currentTime - SONG_OFFSET;
        if (clock.duration > 0 && songTime < -1) songTime += clock.duration;
        if (songTime >= 0) time = Math.min(SHOW_DURATION, songTime);
      }

      if (time >= SHOW_DURATION) {
        this.ended = true;
        time = SHOW_DURATION;
      }
      this.showTime = time;
    }

    const stage = this.stage;
    if (!stage) return;

    const reveal = clamp01((time - CARD_REVEAL_START) / (CARD_REVEAL_END - CARD_REVEAL_START));
    stage.render(time, this.liveClock, delta, reveal);

    if (this.ended && !this.endNotified) {
      this.endNotified = true;
      this.onEnd?.();
    }
  }

  override dispose(): void {
    this.disposed = true;
    this.stage?.dispose();
    this.stage = null;
    this.card?.dispose();
    this.card = null;
    super.dispose();
  }
}
