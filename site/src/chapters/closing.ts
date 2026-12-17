import { content } from '../content';
import { byId } from '../lib/dom';
import { setText } from '../ui/el';
import { ClosingScene } from '../world/closing';
import type { ChapterController, ChapterHost } from './types';

/** 09 · Cierre visual: dos orillas, una misma luz y «Volver a ver». */
export function mountClosingChapter(host: ChapterHost): ChapterController {
  const canvas = byId<HTMLCanvasElement>('closing-canvas');
  const titleEl = byId('closing-title');
  const lineEl = byId('closing-line');
  const replayBtn = byId<HTMLButtonElement>('replay-btn');

  let scene: ClosingScene | null = null;
  let active = false;

  setText(titleEl, content.closing.title);
  setText(lineEl, content.closing.line);
  setText(replayBtn, content.ui.replay);

  const sync = (): void => {
    if (!scene) return;
    scene.setAvatar(host.avatar());
    scene.setBracelet(host.story().bracelet);
  };

  replayBtn.addEventListener('click', () => {
    if (!active) return;
    host.replay();
  });

  return {
    enter(): void {
      active = true;
      if (!scene) {
        scene = new ClosingScene(canvas, { reducedMotion: host.reducedMotion });
      }
      sync();
      scene.start();
    },
    leave(): void {
      active = false;
      scene?.stop();
    },
  };
}
