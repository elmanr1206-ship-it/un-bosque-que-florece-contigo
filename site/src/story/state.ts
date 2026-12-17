/**
 * Estado narrativo de SOLAZ: capítulos completados, destellos del lago,
 * rincones de Taganga, conchas, pulsera y atardecer. Todo inmutable.
 */

import type { Bracelet } from '../bracelet/logic';
import { getShell } from '../shells/data';

export const CHAPTER_ORDER = [
  'cover',
  'intro',
  'avatar',
  'lake',
  'coast',
  'taganga',
  'shells',
  'bracelet',
  'sunset',
  'closing',
] as const;

export type ChapterId = (typeof CHAPTER_ORDER)[number];

export const LAKE_SPOT_IDS = ['casita', 'puente', 'fuente', 'arbol'] as const;
export type LakeSpotId = (typeof LAKE_SPOT_IDS)[number];

export const TAGANGA_SPOT_IDS = ['malecon', 'playa', 'cerros'] as const;
export type TagangaSpotId = (typeof TAGANGA_SPOT_IDS)[number];

export const SUNSET_VIEW_IDS = ['mirador', 'playa', 'malecon'] as const;
export type SunsetViewId = (typeof SUNSET_VIEW_IDS)[number];

export interface StoryState {
  readonly version: 1;
  readonly done: Readonly<Record<ChapterId, boolean>>;
  readonly lakeSpots: readonly LakeSpotId[];
  readonly lakeCalm: boolean;
  readonly tagangaSpots: Readonly<Record<TagangaSpotId, boolean>>;
  readonly shells: readonly string[];
  readonly golden: boolean;
  readonly bracelet: Bracelet | null;
  readonly view: SunsetViewId | null;
  readonly merged: boolean;
}

function emptyDone(): Record<ChapterId, boolean> {
  return {
    cover: false,
    intro: false,
    avatar: false,
    lake: false,
    coast: false,
    taganga: false,
    shells: false,
    bracelet: false,
    sunset: false,
    closing: false,
  };
}

export function createStory(): StoryState {
  return {
    version: 1,
    done: emptyDone(),
    lakeSpots: [],
    lakeCalm: false,
    tagangaSpots: { malecon: false, playa: false, cerros: false },
    shells: [],
    golden: false,
    bracelet: null,
    view: null,
    merged: false,
  };
}

export function resetStory(): StoryState {
  return createStory();
}

export function markDone(story: StoryState, chapter: ChapterId): StoryState {
  if (!(chapter in story.done) || story.done[chapter]) return story;
  return {
    ...story,
    done: { ...story.done, [chapter]: true },
  };
}

export function frontierIndex(story: StoryState): number {
  const index = CHAPTER_ORDER.findIndex((chapter) => !story.done[chapter]);
  return index === -1 ? CHAPTER_ORDER.length - 1 : index;
}

export function canScrollTo(story: StoryState, index: number): boolean {
  if (!Number.isInteger(index) || index < 0 || index >= CHAPTER_ORDER.length) return false;
  return index <= frontierIndex(story);
}

export function addLakeSpot(story: StoryState, spot: LakeSpotId): StoryState {
  if (!LAKE_SPOT_IDS.includes(spot) || story.lakeSpots.includes(spot)) return story;
  return { ...story, lakeSpots: [...story.lakeSpots, spot] };
}

export function setLakeCalm(story: StoryState): StoryState {
  if (story.lakeCalm) return story;
  return { ...story, lakeCalm: true };
}

export function addTagangaSpot(story: StoryState, spot: TagangaSpotId): StoryState {
  if (!TAGANGA_SPOT_IDS.includes(spot) || story.tagangaSpots[spot]) return story;
  return {
    ...story,
    tagangaSpots: { ...story.tagangaSpots, [spot]: true },
  };
}

export function addShell(story: StoryState, id: string): StoryState {
  const shell = getShell(id);
  if (!shell || shell.kind === 'golden' || story.shells.includes(id)) return story;
  return { ...story, shells: [...story.shells, id] };
}

export function setGolden(story: StoryState): StoryState {
  if (story.golden) return story;
  return { ...story, golden: true };
}

/**
 * Anuda la pulsera. Si alguna de sus conchas aún no estaba en la historia,
 * se añade también para que el estado guardado sea coherente.
 */
export function setBracelet(story: StoryState, bracelet: Bracelet | null): StoryState {
  if (!bracelet) {
    return story.bracelet === null ? story : { ...story, bracelet: null };
  }
  const merged = new Set(story.shells);
  for (const id of bracelet.shells) {
    const shell = getShell(id);
    if (shell && shell.kind !== 'golden') merged.add(id);
  }
  const shells = Array.from(merged);
  const golden = bracelet.shells.includes('dorada') ? true : story.golden;
  return { ...story, shells, golden, bracelet };
}

export function setView(story: StoryState, view: SunsetViewId | null): StoryState {
  if (!view) return story.view === null ? story : { ...story, view: null };
  if (!SUNSET_VIEW_IDS.includes(view)) return story;
  if (story.view === view) return story;
  return { ...story, view };
}

export function setMerged(story: StoryState): StoryState {
  if (story.merged) return story;
  return { ...story, merged: true };
}
