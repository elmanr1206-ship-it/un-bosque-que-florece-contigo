import { content } from '../content';
import { mountIntro, type IntroView } from '../intro';
import { byId } from '../lib/dom';
import { setText } from '../ui/el';
import type { ChapterController, ChapterHost } from './types';

/** 01 · La llamada que se contesta sola: intro y salto al avatar. */
export function mountIntroChapter(host: ChapterHost): ChapterController {
  const canvas = byId<HTMLCanvasElement>('intro-canvas');
  const skip = byId<HTMLButtonElement>('intro-skip');
  const skipLabel = byId('intro-skip-label');

  let view: IntroView | null = null;
  let timer = 0;

  const stopTimer = (): void => {
    window.clearTimeout(timer);
    timer = 0;
  };

  const finish = (): void => {
    stopTimer();
    view?.destroy();
    view = null;
    host.complete('intro');
  };

  skip.addEventListener('click', finish);

  return {
    enter(): void {
      const done = host.story().done.intro;
      setText(skipLabel, content.ui.continue);
      skip.setAttribute('aria-label', done ? `${content.ui.continue} al avatar` : `Saltar la llamada y ${content.ui.continue.toLowerCase()} al avatar`);
      view?.destroy();
      view = mountIntro(canvas, host.reducedMotion);
      stopTimer();
      if (!done) {
        timer = window.setTimeout(finish, content.intro.autoAnswerMs);
      }
    },
    leave(): void {
      stopTimer();
      view?.destroy();
      view = null;
    },
  };
}
