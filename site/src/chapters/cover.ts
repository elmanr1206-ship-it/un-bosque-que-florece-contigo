import { byId } from '../lib/dom';
import { ClosingScene } from '../world/closing';
import type { ChapterController, ChapterHost } from './types';

/** 00 · Portada: las dos orillas y el botón de entrar. */
export function mountCoverChapter(host: ChapterHost): ChapterController {
  const canvas = byId<HTMLCanvasElement>('cover-canvas');
  const enterBtn = byId<HTMLButtonElement>('enter-btn');

  let scene: ClosingScene | null = null;

  enterBtn.addEventListener('click', () => {
    host.complete('cover');
  });

  return {
    enter(): void {
      if (!scene) {
        scene = new ClosingScene(canvas, { reducedMotion: host.reducedMotion });
      }
      scene.start();
    },
    leave(): void {
      scene?.stop();
    },
  };
}
