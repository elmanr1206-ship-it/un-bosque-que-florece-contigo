import { content } from '../content';
import { byId } from '../lib/dom';
import {
  JAR_CAPACITY,
  OBBY_JUMPS,
  SHELLS,
  getShell,
  isJarFull,
  jarCount,
  obbyComplete,
} from '../shells/data';
import { addShell, setGolden } from '../story/state';
import { el, setText } from '../ui/el';
import { ObbyScene } from '../world/obby';
import { mountPanelBackdrop, type PanelBackdropHandle } from '../world/panelBackdrop';
import { createShellCanvas } from '../world/shells';
import type { ChapterController, ChapterHost } from './types';

const REQUIRED_SHELLS = SHELLS.filter((shell) => shell.kind !== 'golden');
const GOLDEN_SHELL = getShell('dorada');

/** 06 · Conchas: llenar el frasco de 12 y, si se quiere, saltar por la dorada. */
export function mountShellsChapter(host: ChapterHost): ChapterController {
  const bgCanvas = byId<HTMLCanvasElement>('shells-canvas');
  const grid = byId('shell-grid');
  const jarBody = byId('jar-body');
  const jar = byId('jar');
  const jarLabel = byId('jar-label');
  const jarCountEl = byId('jar-count');
  const jarGolden = byId('jar-golden');
  const obbyCanvas = byId<HTMLCanvasElement>('obby-canvas');
  const obbyTitle = byId('obby-title');
  const obbyHint = byId('obby-hint');
  const obbyDots = byId('obby-dots');
  const obbyJump = byId<HTMLButtonElement>('obby-jump');
  const obbyGolden = byId<HTMLButtonElement>('obby-golden');
  const obbyGot = byId('obby-got');
  const nextBtn = byId<HTMLButtonElement>('shells-next');

  const cells = new Map<string, HTMLButtonElement>();
  const dotEls = Array.from(obbyDots.querySelectorAll('i'));

  let scene: ObbyScene | null = null;
  let backdrop: PanelBackdropHandle | null = null;
  let jumping = false;

  setText(jarLabel, 'Frasco');
  setText(obbyTitle, content.obby.title);
  setText(obbyHint, content.shells.goldenHint);
  setText(obbyJump, content.obby.jump);
  setText(obbyGolden, content.obby.take);
  setText(obbyGot, 'La concha dorada es tuya.');
  obbyJump.setAttribute('aria-label', `${content.obby.jump} a la siguiente roca`);

  for (const shell of REQUIRED_SHELLS) {
    const btn = el('button', 'shell-cell');
    btn.type = 'button';
    btn.dataset.shell = shell.id;
    if (shell.kind === 'special') btn.classList.add('shell-cell--special');
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', shell.name);
    const art = el('span', 'shell-cell__art');
    art.append(createShellCanvas(shell, 4));
    const mark = el('span', 'shell-cell__mark');
    mark.setAttribute('aria-hidden', 'true');
    const name = el('span', 'shell-cell__name', shell.name);
    const order = el('span', 'shell-cell__order');
    order.setAttribute('aria-hidden', 'true');
    btn.append(art, name, mark, order);
    btn.addEventListener('click', () => {
      const story = host.story();
      if (story.shells.includes(shell.id)) return;
      host.commitStory(addShell(story, shell.id));
      sync();
      host.announce(`${shell.name} en el frasco.`);
    });
    cells.set(shell.id, btn);
    grid.append(btn);
  }

  const syncObby = (): void => {
    const story = host.story();
    const step = scene?.currentStep ?? (story.golden ? OBBY_JUMPS : 0);
    const arrived = obbyComplete(step);
    const hasGolden = story.golden;
    for (let i = 0; i < dotEls.length; i += 1) {
      dotEls[i]?.classList.toggle('is-on', i < step);
    }
    obbyJump.hidden = arrived || hasGolden;
    obbyJump.disabled = jumping || arrived || hasGolden;
    obbyJump.classList.toggle('is-jumping', jumping);
    obbyGolden.hidden = !arrived || hasGolden;
    obbyGolden.disabled = jumping || !arrived || hasGolden;
    obbyGot.hidden = !hasGolden;
  };

  const sync = (): void => {
    const story = host.story();
    const collected = new Set(story.shells);

    // Grid: conchas recogidas.
    for (const [id, btn] of cells) {
      const isCollected = collected.has(id);
      btn.classList.toggle('is-collected', isCollected);
      btn.setAttribute('aria-pressed', String(isCollected));
      const order = Number(story.shells.indexOf(id)) + 1;
      const orderEl = btn.querySelector<HTMLElement>('.shell-cell__order');
      if (orderEl) orderEl.textContent = isCollected ? String(order) : '';
    }

    // Frasco: miniaturas en el orden en que se recogieron.
    jarBody.replaceChildren();
    for (const id of story.shells) {
      const shell = getShell(id);
      if (!shell || shell.kind === 'golden') continue;
      const mini = createShellCanvas(shell, 2);
      mini.classList.add('jar__shell');
      jarBody.append(mini);
    }
    const count = jarCount(story.shells);
    setText(jarCountEl, `${count} / ${JAR_CAPACITY}`);
    jar.dataset.count = String(count);
    jar.classList.toggle('is-full', isJarFull(story.shells));
    jar.classList.toggle('has-golden', story.golden);

    // Dorada: se guarda aparte, como un regalo extra.
    jarGolden.hidden = !story.golden;
    if (story.golden && GOLDEN_SHELL) {
      jarGolden.replaceChildren(
        createShellCanvas(GOLDEN_SHELL, 2),
        el('span', 'jar-golden__text', 'Concha dorada'),
      );
    } else {
      jarGolden.replaceChildren();
    }

    nextBtn.hidden = !isJarFull(story.shells);
    syncObby();
  };

  const jump = async (): Promise<void> => {
    if (!scene || jumping) return;
    if (obbyComplete(scene.currentStep)) return;
    jumping = true;
    syncObby();
    const ok = await scene.jump();
    jumping = false;
    syncObby();
    if (ok) {
      const step = scene.currentStep;
      if (obbyComplete(step)) host.announce('Llegaste a la última roca. Toma la concha dorada.');
      else host.announce(`Salto ${step} de ${OBBY_JUMPS}.`);
    }
  };

  obbyJump.addEventListener('click', () => {
    void jump();
  });

  obbyGolden.addEventListener('click', () => {
    if (!scene || !obbyComplete(scene.currentStep) || host.story().golden) return;
    host.commitStory(setGolden(host.story()));
    sync();
    host.announce('Concha dorada guardada.');
  });

  nextBtn.addEventListener('click', () => host.complete('shells'));

  return {
    enter(): void {
      if (!backdrop) backdrop = mountPanelBackdrop(bgCanvas, 'shells');
      if (!scene) {
        scene = new ObbyScene(obbyCanvas, { reducedMotion: host.reducedMotion });
      }
      scene.setAvatar(host.avatar());
      scene.start();
      const story = host.story();
      if (story.golden) {
        if (scene.currentStep !== OBBY_JUMPS) scene.setStep(OBBY_JUMPS);
      }
      sync();
    },
    leave(): void {
      scene?.stop();
    },
    reset(): void {
      jumping = false;
      scene?.setStep(0);
      sync();
    },
  };
}
