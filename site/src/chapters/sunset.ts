import { content } from '../content';
import { byId } from '../lib/dom';
import {
  SUNSET_VIEW_IDS,
  setMerged,
  setView,
  type SunsetViewId,
} from '../story/state';
import { el, setText } from '../ui/el';
import { mountHold, type HoldControl } from '../ui/hold';
import { SunsetScene, type SunsetView } from '../world/sunset';
import type { ChapterController, ChapterHost } from './types';

const KISS_DONE = 'Las dos orillas se encontraron.';

/** 08 · Atardecer: tres vistas; en la playa, sostener la mirada completa el beso. */
export function mountSunsetChapter(host: ChapterHost): ChapterController {
  const canvas = byId<HTMLCanvasElement>('sunset-canvas');
  const viewsWrap = byId('sunset-views');
  const lineEl = byId('sunset-line');
  const countEl = byId('sunset-count');
  const kissCard = byId('sunset-kiss');
  const holdBtn = byId<HTMLButtonElement>('sunset-hold');
  const holdFill = byId('sunset-hold-fill');
  const holdLabel = byId('sunset-hold-label');
  const doneEl = byId('sunset-kiss-done');
  const nextBtn = byId<HTMLButtonElement>('sunset-next');

  const viewTexts = new Map(content.sunset.views.map((view) => [view.id, view]));
  const tabs = new Map<SunsetViewId, HTMLButtonElement>();
  const visited = new Set<SunsetViewId>();

  let scene: SunsetScene | null = null;
  let hold: HoldControl | null = null;
  let currentView: SunsetViewId = 'mirador';

  setText(holdLabel, content.sunset.hold);
  setText(doneEl, KISS_DONE);

  const sync = (): void => {
    if (!scene) return;
    const story = host.story();
    const merged = story.merged;
    const isPlaya = currentView === 'playa';

    scene.setAvatar(host.avatar());
    scene.setBracelet(story.bracelet);

    for (const [id, tab] of tabs) {
      const selected = id === currentView;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      tab.classList.toggle('is-active', selected);
      tab.classList.toggle('is-visited', visited.has(id));
    }

    const text = viewTexts.get(currentView);
    setText(lineEl, text?.line ?? '');
    setText(countEl, `${visited.size} / ${SUNSET_VIEW_IDS.length}`);

    kissCard.hidden = !isPlaya;
    doneEl.hidden = !merged;
    holdBtn.hidden = merged;
    nextBtn.hidden = !merged;

    if (merged) {
      scene.setKiss(1);
    } else if (!isPlaya) {
      scene.setKiss(0);
    }
  };

  const selectView = (view: SunsetView, announce: boolean): void => {
    if (!(SUNSET_VIEW_IDS as readonly string[]).includes(view)) return;
    currentView = view;
    visited.add(view);
    scene?.setView(view);
    if (!host.story().merged && view !== 'playa') {
      scene?.setKiss(0);
      hold?.reset();
    }
    host.commitStory(setView(host.story(), view));
    sync();
    if (announce) {
      const text = viewTexts.get(view);
      if (text) host.announce(`${text.label}: ${text.line}`);
    }
  };

  const tabList = content.sunset.views
    .map((view) => view.id as SunsetViewId)
    .filter((id) => SUNSET_VIEW_IDS.includes(id));

  for (const id of tabList) {
    const view = viewTexts.get(id);
    if (!view) continue;
    const tab = el('button', 'sunset-tab');
    tab.type = 'button';
    tab.id = `sunset-tab-${id}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', 'false');
    tab.setAttribute('aria-controls', 'sunset-canvas');
    tab.dataset.view = id;
    tab.tabIndex = -1;
    tab.append(el('span', 'sunset-tab__dot'), el('span', 'sunset-tab__label', view.label));
    tab.addEventListener('click', () => selectView(id, true));
    tabs.set(id, tab);
    viewsWrap.append(tab);
  }

  viewsWrap.addEventListener('keydown', (event) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key) || tabList.length === 0) return;
    event.preventDefault();
    const currentIndex = Math.max(0, tabList.indexOf(currentView));
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabList.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabList.length) % tabList.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = tabList.length - 1;
    const nextId = tabList[nextIndex];
    if (!nextId) return;
    selectView(nextId, true);
    tabs.get(nextId)?.focus();
  });

  const ensureHold = (): void => {
    if (hold) return;
    hold = mountHold({
      button: holdBtn,
      fill: holdFill,
      durationMs: content.sunset.holdMs,
      onProgress: (progress) => {
        if (host.story().merged) return;
        if (currentView === 'playa') scene?.setKiss(progress);
      },
      onComplete: () => {
        if (host.story().merged) return;
        host.commitStory(setMerged(host.story()));
        scene?.setKiss(1);
        sync();
        host.announce(KISS_DONE);
      },
    });
  };

  nextBtn.addEventListener('click', () => host.complete('sunset'));

  return {
    enter(): void {
      if (!scene) {
        scene = new SunsetScene(canvas, { reducedMotion: host.reducedMotion });
      }
      ensureHold();
      const story = host.story();
      currentView = story.view ?? 'mirador';
      visited.add(currentView);
      scene.setView(currentView);
      scene.setKiss(story.merged ? 1 : 0);
      if (!story.merged) hold?.reset();
      scene.start();
      sync();
    },
    leave(): void {
      scene?.stop();
    },
    reset(): void {
      currentView = 'mirador';
      visited.clear();
      visited.add('mirador');
      hold?.reset();
      if (scene) {
        scene.setView('mirador');
        scene.setKiss(0);
      }
      sync();
    },
  };
}
