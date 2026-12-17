import { content } from '../content';
import {
  BRACELET_SIZE,
  CHARMS,
  THREADS,
  canKnot,
  createBracelet,
  defaultDraft,
  toggleShell,
  type BraceletDraft,
} from '../bracelet/logic';
import { byId } from '../lib/dom';
import { braceletChoices, type Shell } from '../shells/data';
import { setBracelet } from '../story/state';
import { el, setText } from '../ui/el';
import { drawBraceletPreview } from '../world/braceletView';
import { mountPanelBackdrop, type PanelBackdropHandle } from '../world/panelBackdrop';
import { createShellCanvas } from '../world/shells';
import type { ChapterController, ChapterHost } from './types';

/** 07 · Pulsera: cinco conchas, hilo y dije; se anuda y se queda puesta. */
export function mountBraceletChapter(host: ChapterHost): ChapterController {
  const bgCanvas = byId<HTMLCanvasElement>('bracelet-canvas');
  const preview = byId<HTMLCanvasElement>('bracelet-preview');
  const statusEl = byId('bracelet-status');
  const shellsLabel = byId('bracelet-shells-label');
  const shellsWrap = byId('bracelet-shells');
  const threadsLabel = byId('bracelet-threads-label');
  const threadsWrap = byId('bracelet-threads');
  const charmsLabel = byId('bracelet-charms-label');
  const charmsWrap = byId('bracelet-charms');
  const knotBtn = byId<HTMLButtonElement>('bracelet-knot');
  const nextBtn = byId<HTMLButtonElement>('bracelet-next');

  let backdrop: PanelBackdropHandle | null = null;
  let draft: BraceletDraft = defaultDraft();
  let knotted = false;
  let note = '';
  let active = false;
  let raf = 0;

  const threadButtons = new Map<string, HTMLButtonElement>();
  const charmButtons = new Map<string, HTMLButtonElement>();
  const shellButtons = new Map<string, HTMLButtonElement>();

  setText(shellsLabel, 'Conchas');
  setText(threadsLabel, content.bracelet.thread);
  setText(charmsLabel, content.bracelet.charm);
  setText(knotBtn, content.bracelet.cta);
  statusEl.setAttribute('aria-live', 'polite');

  const drawPreview = (time: number): void => {
    drawBraceletPreview(preview, draft.shells, draft.thread, draft.charm, {
      time,
      complete: knotted,
    });
  };

  const loop = (now: number): void => {
    if (!active) return;
    drawPreview(now / 1000);
    raf = requestAnimationFrame(loop);
  };

  const statusText = (): string => {
    if (note) return note;
    const count = `${draft.shells.length} / ${BRACELET_SIZE}`;
    return knotted ? `${count} · Pulsera anudada` : count;
  };

  const sync = (): void => {
    const choices = braceletChoices(host.story().shells, host.story().golden);
    const availableIds = choices.map((shell) => shell.id);

    // Conchas disponibles: si alguna ya no está, se quita del borrador.
    if (draft.shells.some((id) => !availableIds.includes(id))) {
      draft = { ...draft, shells: draft.shells.filter((id) => availableIds.includes(id)) };
    }

    shellsWrap.replaceChildren();
    shellButtons.clear();
    if (choices.length === 0) {
      shellsWrap.append(el('p', 'chip-empty', 'Aún no hay conchas para la pulsera.'));
    }
    for (const shell of choices) {
      const btn = el('button', 'shell-chip');
      btn.type = 'button';
      btn.dataset.shell = shell.id;
      btn.setAttribute('aria-label', shell.name);
      const orderIndex = draft.shells.indexOf(shell.id);
      const selected = orderIndex >= 0;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
      const art = el('span', 'shell-chip__art');
      art.append(createShellCanvas(shell, 3));
      const name = el('span', 'shell-chip__name', shell.name);
      const order = el('span', 'shell-chip__order');
      order.setAttribute('aria-hidden', 'true');
      if (selected) order.textContent = String(orderIndex + 1);
      btn.append(art, name, order);
      btn.addEventListener('click', () => onShellClick(shell, availableIds));
      shellButtons.set(shell.id, btn);
      shellsWrap.append(btn);
    }

    for (const [id, btn] of threadButtons) {
      const activeThread = draft.thread === id;
      btn.classList.toggle('is-selected', activeThread);
      btn.setAttribute('aria-pressed', String(activeThread));
    }
    for (const [id, btn] of charmButtons) {
      const activeCharm = draft.charm === id;
      btn.classList.toggle('is-selected', activeCharm);
      btn.setAttribute('aria-pressed', String(activeCharm));
    }

    knotBtn.disabled = !canKnot(draft);
    knotBtn.hidden = knotted;
    nextBtn.hidden = !knotted;
    setText(statusEl, statusText());

    if (host.reducedMotion) drawPreview(0);
    else if (active) drawPreview(performance.now() / 1000);
  };

  const unknotIfNeeded = (): void => {
    if (!knotted) return;
    knotted = false;
    host.commitStory(setBracelet(host.story(), null));
  };

  const onShellClick = (shell: Shell, availableIds: readonly string[]): void => {
    const result = toggleShell(draft.shells, shell.id, availableIds);
    if (result.changed === 'invalid') return;
    if (result.changed === 'full') {
      note = 'La pulsera lleva cinco conchas.';
      host.announce(note);
      sync();
      return;
    }
    note = '';
    draft = { ...draft, shells: result.shells };
    unknotIfNeeded();
    sync();
  };

  for (const thread of THREADS) {
    const btn = el('button', 'chip chip--thread');
    btn.type = 'button';
    btn.dataset.thread = thread.id;
    btn.setAttribute('aria-label', thread.label);
    btn.setAttribute('aria-pressed', 'false');
    btn.style.setProperty('--swatch', thread.color);
    btn.style.setProperty('--swatch-shade', thread.shade);
    const swatch = el('span', 'chip__swatch');
    swatch.setAttribute('aria-hidden', 'true');
    btn.append(swatch, el('span', 'chip__label', thread.label));
    btn.addEventListener('click', () => {
      if (draft.thread === thread.id) return;
      note = '';
      draft = { ...draft, thread: thread.id };
      unknotIfNeeded();
      sync();
    });
    threadButtons.set(thread.id, btn);
    threadsWrap.append(btn);
  }

  for (const charm of CHARMS) {
    const btn = el('button', 'chip chip--charm');
    btn.type = 'button';
    btn.dataset.charm = charm.id;
    btn.setAttribute('aria-label', charm.label);
    btn.setAttribute('aria-pressed', 'false');
    btn.style.setProperty('--swatch', charm.color);
    btn.style.setProperty('--swatch-shade', charm.accent);
    const swatch = el('span', 'chip__swatch chip__swatch--charm');
    swatch.setAttribute('aria-hidden', 'true');
    btn.append(swatch, el('span', 'chip__label', charm.label));
    btn.addEventListener('click', () => {
      if (draft.charm === charm.id) return;
      note = '';
      draft = { ...draft, charm: charm.id };
      unknotIfNeeded();
      sync();
    });
    charmButtons.set(charm.id, btn);
    charmsWrap.append(btn);
  }

  knotBtn.addEventListener('click', () => {
    const bracelet = createBracelet(draft.shells, draft.thread, draft.charm);
    if (!bracelet) return;
    host.commitStory(setBracelet(host.story(), bracelet));
    knotted = true;
    note = '';
    sync();
    host.announce('Pulsera anudada.');
  });

  nextBtn.addEventListener('click', () => host.complete('bracelet'));

  return {
    enter(): void {
      active = true;
      if (!backdrop) backdrop = mountPanelBackdrop(bgCanvas, 'bracelet');
      const current = host.story().bracelet;
      if (current) {
        draft = {
          shells: [...current.shells],
          thread: current.thread,
          charm: current.charm,
        };
        knotted = true;
      } else if (!knotted) {
        draft = defaultDraft();
      }
      note = '';
      sync();
      if (!host.reducedMotion) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      }
    },
    leave(): void {
      active = false;
      cancelAnimationFrame(raf);
    },
    reset(): void {
      draft = defaultDraft();
      knotted = false;
      note = '';
      sync();
    },
  };
}
