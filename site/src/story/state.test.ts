import { describe, expect, it } from 'vitest';

import {
  CHAPTER_ORDER,
  addLakeSpot,
  addShell,
  addTagangaSpot,
  canScrollTo,
  createStory,
  frontierIndex,
  markDone,
  resetStory,
  setBracelet,
  setGolden,
  setLakeCalm,
  setMerged,
  setView,
} from './state';

describe('progreso de la historia', () => {
  it('ordena los capítulos de la portada al cierre', () => {
    expect(CHAPTER_ORDER[0]).toBe('cover');
    expect(CHAPTER_ORDER[1]).toBe('intro');
    expect(CHAPTER_ORDER[CHAPTER_ORDER.length - 1]).toBe('closing');
    expect(CHAPTER_ORDER).toContain('lake');
    expect(CHAPTER_ORDER).toContain('coast');
    expect(CHAPTER_ORDER).toContain('taganga');
    expect(CHAPTER_ORDER).toContain('shells');
    expect(CHAPTER_ORDER).toContain('bracelet');
    expect(CHAPTER_ORDER).toContain('sunset');
  });

  it('al inicio solo se puede estar en la portada', () => {
    const story = createStory();
    expect(frontierIndex(story)).toBe(0);
    expect(canScrollTo(story, 0)).toBe(true);
    expect(canScrollTo(story, 1)).toBe(false);
  });

  it('avanza frontera solo cuando el capítulo actual está completo', () => {
    let story = markDone(createStory(), 'cover');
    expect(frontierIndex(story)).toBe(1);
    expect(canScrollTo(story, 1)).toBe(true);
    expect(canScrollTo(story, 2)).toBe(false);

    story = markDone(story, 'intro');
    story = markDone(story, 'avatar');
    expect(frontierIndex(story)).toBe(3);
    expect(canScrollTo(story, 3)).toBe(true);
    expect(canScrollTo(story, 4)).toBe(false);
  });

  it('al completar todo se puede llegar al cierre', () => {
    let story = createStory();
    for (const id of CHAPTER_ORDER.slice(0, -1)) story = markDone(story, id);
    const closingIndex = CHAPTER_ORDER.length - 1;
    expect(canScrollTo(story, closingIndex)).toBe(true);
    story = markDone(story, 'closing');
    expect(frontierIndex(story)).toBe(closingIndex);
  });

  it('registra interacciones sin mutar el estado', () => {
    const base = createStory();
    const withSpot = addLakeSpot(base, 'casita');
    expect(base.lakeSpots).toEqual([]);
    expect(withSpot.lakeSpots).toEqual(['casita']);
    expect(addLakeSpot(withSpot, 'casita')).toBe(withSpot);
    expect(setLakeCalm(base).lakeCalm).toBe(true);

    const t1 = addTagangaSpot(base, 'playa');
    expect(t1.tagangaSpots.playa).toBe(true);
    expect(t1.tagangaSpots.malecon).toBe(false);

    const s1 = addShell(base, 'venera');
    expect(s1.shells).toEqual(['venera']);
    expect(addShell(s1, 'venera')).toBe(s1);
    expect(setGolden(base).golden).toBe(true);

    const bracelet = {
      shells: ['venera', 'caracol', 'almeja', 'cono', 'oliva'],
      thread: 'coral',
      charm: 'sol',
    } as const;
    expect(setBracelet(base, bracelet).bracelet).toEqual(bracelet);
    expect(setView(base, 'mirador').view).toBe('mirador');
    expect(setMerged(base).merged).toBe(true);
  });

  it('reinicia el recorrido por completo', () => {
    let story = markDone(createStory(), 'cover');
    story = addShell(story, 'venera');
    story = setGolden(story);
    expect(resetStory()).toEqual(createStory());
  });
});
