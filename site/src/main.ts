import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/departure-mono/400.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/pieces.css';

import type { AvatarConfig } from './avatar/options';
import { mountAvatarChapter } from './chapters/avatar';
import { mountBraceletChapter } from './chapters/bracelet';
import { mountClosingChapter } from './chapters/closing';
import { mountCoastChapter } from './chapters/coast';
import { mountCoverChapter } from './chapters/cover';
import { mountIntroChapter } from './chapters/intro';
import { mountLakeChapter } from './chapters/lake';
import { mountShellsChapter } from './chapters/shells';
import { mountSunsetChapter } from './chapters/sunset';
import { mountTagangaChapter } from './chapters/taganga';
import type { ChapterController, ChapterHost } from './chapters/types';
import { content } from './content';
import { byId, prefersReducedMotion } from './lib/dom';
import {
  CHAPTER_ORDER,
  canScrollTo,
  frontierIndex,
  markDone,
  resetStory,
  type ChapterId,
  type StoryState,
} from './story/state';
import {
  browserStore,
  loadAvatar,
  loadStory,
  saveAvatar,
  saveStory,
} from './story/storage';
import { el, setText } from './ui/el';
import { mountIsland } from './ui/island';

/* ------------------------------------------------------------------ */
/* Textos estáticos                                                    */
/* ------------------------------------------------------------------ */

const RAIL_LABELS: Readonly<Record<ChapterId, string>> = {
  cover: 'Portada',
  intro: 'Llamada',
  avatar: 'Mariana',
  lake: 'Lago',
  coast: 'Costa',
  taganga: 'Taganga',
  shells: 'Conchas',
  bracelet: 'Pulsera',
  sunset: 'Atardecer',
  closing: 'Cierre',
};

function fillStaticText(): void {
  document.title = `${content.meta.title} — ${content.meta.subtitle}`;

  setText(byId('cover-kicker'), `Para ${content.meta.her}`);
  setText(byId('cover-title'), content.meta.title);
  setText(byId('cover-subtitle'), content.meta.subtitle);
  setText(byId('enter-label'), content.intro.skip);

  setText(byId('intro-prompt'), content.intro.prompt);

  setText(byId('avatar-title'), content.avatar.title);
  setText(byId('avatar-hint'), content.avatar.hint);
  setText(byId('avatar-random'), content.avatar.random);
  setText(byId('avatar-done'), content.avatar.done);

  setText(byId('lake-title'), content.lake.title);
  setText(byId('lake-hint'), content.lake.hint);

  setText(byId('coast-title'), content.coast.title);
  setText(byId('coast-hint'), content.coast.hint);

  setText(byId('taganga-title'), content.taganga.title);
  setText(byId('taganga-hint'), content.taganga.hint);

  setText(byId('shells-title'), content.shells.title);
  setText(byId('shells-hint'), content.shells.hint);

  setText(byId('bracelet-title'), content.bracelet.title);
  setText(byId('bracelet-hint'), content.bracelet.hint);

  setText(byId('sunset-title'), content.sunset.title);

  for (const btn of document.querySelectorAll<HTMLElement>('.next-btn')) {
    setText(btn, content.ui.continue);
  }
  for (const btn of document.querySelectorAll<HTMLElement>('.chapter__next-label')) {
    setText(btn, content.ui.continue);
  }
}

/* ------------------------------------------------------------------ */
/* Motor de capítulos                                                  */
/* ------------------------------------------------------------------ */

const store = browserStore();
const reducedMotion = prefersReducedMotion();

let story: StoryState = loadStory(store);
let avatar: AvatarConfig = loadAvatar(store);
let activeIndex = -1;
let controllers!: Record<ChapterId, ChapterController>;
let railButtons: HTMLButtonElement[] = [];
let scrollTick = 0;

const sections: HTMLElement[] = CHAPTER_ORDER.map((id) => byId<HTMLElement>(`ch-${id}`));
const statusEl = byId('status');
const rail = byId('chapter-rail');

function announce(message: string): void {
  statusEl.textContent = '';
  window.setTimeout(() => {
    statusEl.textContent = message;
  }, 30);
}

function syncVisibility(): void {
  const frontier = frontierIndex(story);
  for (let i = 0; i < sections.length; i += 1) {
    const section = sections[i];
    if (!section) continue;
    section.hidden = i > frontier;
  }
}

function updateRail(): void {
  for (let i = 0; i < railButtons.length; i += 1) {
    const btn = railButtons[i];
    const id = CHAPTER_ORDER[i];
    if (!btn || !id) continue;
    const unlocked = canScrollTo(story, i);
    btn.disabled = !unlocked;
    btn.classList.toggle('is-done', story.done[id] === true);
    btn.classList.toggle('is-current', i === activeIndex);
    if (i === activeIndex) btn.setAttribute('aria-current', 'step');
    else btn.removeAttribute('aria-current');
  }
}

function commitStory(next: StoryState): void {
  if (next === story) return;
  story = next;
  saveStory(store, story);
  syncVisibility();
  updateRail();
}

function commitAvatar(next: AvatarConfig): void {
  avatar = next;
  saveAvatar(store, avatar);
}

function setActive(index: number): void {
  if (index === activeIndex) return;
  if (index < 0 || index >= CHAPTER_ORDER.length) return;
  if (!canScrollTo(story, index)) return;
  const prevId = CHAPTER_ORDER[activeIndex];
  if (prevId) controllers[prevId].leave();
  activeIndex = index;
  const nextId = CHAPTER_ORDER[index];
  if (nextId) controllers[nextId].enter();
  updateRail();
}

function syncActiveFromScroll(): void {
  const mid = window.scrollY + window.innerHeight / 2;
  let bestIndex = activeIndex >= 0 ? activeIndex : 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < sections.length; i += 1) {
    const section = sections[i];
    if (!section || section.hidden) continue;
    if (!canScrollTo(story, i)) continue;
    const rect = section.getBoundingClientRect();
    const center = rect.top + window.scrollY + rect.height / 2;
    const dist = Math.abs(center - mid);
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = i;
    }
  }
  setActive(bestIndex);
}

function onScroll(): void {
  if (scrollTick) return;
  scrollTick = requestAnimationFrame(() => {
    scrollTick = 0;
    syncActiveFromScroll();
  });
}

function goTo(index: number, smooth: boolean): void {
  if (!canScrollTo(story, index)) return;
  const section = sections[index];
  if (!section || section.hidden) return;
  const behavior: ScrollBehavior = smooth && !reducedMotion ? 'smooth' : 'auto';
  section.scrollIntoView({ behavior, block: 'start' });
  if (behavior === 'auto') syncActiveFromScroll();
}

function focusChapter(index: number): void {
  const section = sections[index];
  if (!section) return;
  const target =
    section.querySelector<HTMLElement>('.chapter__title, .cover__title, .closing__title') ??
    section;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

function complete(chapter: ChapterId): void {
  const index = CHAPTER_ORDER.indexOf(chapter);
  if (index < 0) return;
  if (!story.done[chapter]) {
    story = markDone(story, chapter);
    saveStory(store, story);
  }
  syncVisibility();
  updateRail();
  const nextIndex = Math.min(index + 1, CHAPTER_ORDER.length - 1);
  if (!canScrollTo(story, nextIndex)) return;
  goTo(nextIndex, true);
  if (nextIndex !== index) {
    focusChapter(nextIndex);
  }
}

function replay(): void {
  story = resetStory();
  saveStory(store, story);
  for (const id of CHAPTER_ORDER) {
    controllers[id].reset?.();
  }
  syncVisibility();
  updateRail();
  goTo(0, false);
  const enterBtn = byId<HTMLButtonElement>('enter-btn');
  enterBtn.focus({ preventScroll: true });
  announce(`${content.meta.title}: ${content.meta.subtitle}`);
}

const host: ChapterHost = {
  reducedMotion,
  story: () => story,
  commitStory,
  avatar: () => avatar,
  commitAvatar,
  announce,
  complete,
  replay,
};

/* ------------------------------------------------------------------ */
/* Riel de capítulos                                                   */
/* ------------------------------------------------------------------ */

function buildRail(): void {
  const list = el('ol', 'rail__list');
  railButtons = [];
  for (let i = 0; i < CHAPTER_ORDER.length; i += 1) {
    const id = CHAPTER_ORDER[i];
    if (!id) continue;
    const cell = el('li', 'rail__cell');
    const btn = el('button', 'rail__item');
    btn.type = 'button';
    btn.dataset.chapter = id;
    btn.setAttribute('aria-label', `Ir a ${RAIL_LABELS[id]}`);
    const num = el('span', 'rail__num', String(i).padStart(2, '0'));
    num.setAttribute('aria-hidden', 'true');
    const dot = el('span', 'rail__dot');
    dot.setAttribute('aria-hidden', 'true');
    const label = el('span', 'rail__label', RAIL_LABELS[id]);
    btn.append(num, dot, label);
    btn.addEventListener('click', () => {
      if (!canScrollTo(story, i)) return;
      goTo(i, true);
      announce(`${String(i).padStart(2, '0')} · ${RAIL_LABELS[id]}`);
    });
    railButtons.push(btn);
    cell.append(btn);
    list.append(cell);
  }
  rail.replaceChildren(list);
}

/* ------------------------------------------------------------------ */
/* Arranque                                                            */
/* ------------------------------------------------------------------ */

function boot(): void {
  fillStaticText();
  buildRail();

  controllers = {
    cover: mountCoverChapter(host),
    intro: mountIntroChapter(host),
    avatar: mountAvatarChapter(host),
    lake: mountLakeChapter(host),
    coast: mountCoastChapter(host),
    taganga: mountTagangaChapter(host),
    shells: mountShellsChapter(host),
    bracelet: mountBraceletChapter(host),
    sunset: mountSunsetChapter(host),
    closing: mountClosingChapter(host),
  };

  mountIsland(byId('island-root'), store);

  syncVisibility();
  updateRail();

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  const startIndex = Math.max(0, frontierIndex(story));
  goTo(startIndex, false);
  if (activeIndex < 0) syncActiveFromScroll();

  document.documentElement.classList.add('is-ready');

  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    (window as unknown as { __solaz?: unknown }).__solaz = {
      story: () => story,
      avatar: () => avatar,
      complete,
      goTo,
      replay,
      get active() {
        return activeIndex;
      },
    };
  }
}

boot();
