/**
 * Persistencia local de SOLAZ: historia, avatar y preferencias de la playlist.
 * Todo se sanea al leer para que datos viejos o corruptos no rompan nada.
 */

import {
  DEFAULT_AVATAR,
  sanitizeAvatar,
  type AvatarConfig,
} from '../avatar/options';
import { createBracelet, isValidBracelet } from '../bracelet/logic';
import {
  createDefaultPrefs,
  sanitizePrefs,
  type PlaylistPrefs,
  type PlaylistTrack,
} from '../lib/playlist';
import { getShell } from '../shells/data';
import {
  CHAPTER_ORDER,
  createStory,
  LAKE_SPOT_IDS,
  SUNSET_VIEW_IDS,
  type ChapterId,
  type LakeSpotId,
  type StoryState,
  type SunsetViewId,
  type TagangaSpotId,
} from './state';

export const STORAGE_KEYS = {
  story: 'solaz:story:v1',
  avatar: 'solaz:avatar:v1',
  playlist: 'solaz:playlist:v1',
} as const;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function readJson(store: KeyValueStore, key: string): unknown {
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJson(store: KeyValueStore, key: string, value: unknown): void {
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento (modo privado): la experiencia sigue en memoria.
  }
}

export function saveStory(store: KeyValueStore, story: StoryState): void {
  writeJson(store, STORAGE_KEYS.story, story);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function sanitizeStory(raw: unknown): StoryState {
  const base = createStory();
  const data = asRecord(raw);
  if (!data) return base;

  const done = { ...base.done };
  const rawDone = asRecord(data.done);
  if (rawDone) {
    for (const chapter of CHAPTER_ORDER) {
      if (rawDone[chapter] === true) done[chapter as ChapterId] = true;
    }
  }

  const shells: string[] = [];
  if (Array.isArray(data.shells)) {
    for (const id of data.shells) {
      if (typeof id !== 'string' || shells.includes(id)) continue;
      const shell = getShell(id);
      if (shell && shell.kind !== 'golden') shells.push(id);
    }
  }

  const lakeSpots: LakeSpotId[] = [];
  if (Array.isArray(data.lakeSpots)) {
    for (const id of data.lakeSpots) {
      if (typeof id !== 'string' || lakeSpots.includes(id as LakeSpotId)) continue;
      if ((LAKE_SPOT_IDS as readonly string[]).includes(id)) lakeSpots.push(id as LakeSpotId);
    }
  }

  const rawTaganga = asRecord(data.tagangaSpots);
  const tagangaSpots: Record<TagangaSpotId, boolean> = {
    malecon: rawTaganga?.malecon === true,
    playa: rawTaganga?.playa === true,
    cerros: rawTaganga?.cerros === true,
  };

  const golden = data.golden === true;

  let view: SunsetViewId | null = null;
  if (typeof data.view === 'string' && (SUNSET_VIEW_IDS as readonly string[]).includes(data.view)) {
    view = data.view as SunsetViewId;
  }

  let bracelet: StoryState['bracelet'] = null;
  const rawBracelet = asRecord(data.bracelet);
  if (rawBracelet) {
    const allowed = [...shells, ...(golden ? ['dorada'] : [])];
    if (
      isValidBracelet(rawBracelet, allowed) &&
      Array.isArray(rawBracelet.shells) &&
      typeof rawBracelet.thread === 'string' &&
      typeof rawBracelet.charm === 'string'
    ) {
      bracelet = createBracelet(
        rawBracelet.shells as string[],
        rawBracelet.thread,
        rawBracelet.charm,
      );
    }
  }

  return {
    version: 1,
    done,
    lakeSpots,
    lakeCalm: data.lakeCalm === true,
    tagangaSpots,
    shells,
    golden,
    bracelet,
    view,
    merged: data.merged === true,
  };
}

export function loadStory(store: KeyValueStore): StoryState {
  return sanitizeStory(readJson(store, STORAGE_KEYS.story));
}

export function saveAvatar(store: KeyValueStore, avatar: AvatarConfig): void {
  writeJson(store, STORAGE_KEYS.avatar, avatar);
}

export function loadAvatar(store: KeyValueStore): AvatarConfig {
  const raw = readJson(store, STORAGE_KEYS.avatar);
  if (!raw || typeof raw !== 'object') return DEFAULT_AVATAR;
  return sanitizeAvatar(raw);
}

export function savePlaylistPrefs(store: KeyValueStore, prefs: PlaylistPrefs): void {
  writeJson(store, STORAGE_KEYS.playlist, prefs);
}

export function loadPlaylistPrefs(
  store: KeyValueStore,
  tracks: readonly PlaylistTrack[],
): PlaylistPrefs {
  const raw = readJson(store, STORAGE_KEYS.playlist);
  if (!raw) return createDefaultPrefs(tracks);
  return sanitizePrefs(raw, tracks);
}

/** El almacenamiento real del navegador; si falla, cae a memoria. */
export function browserStore(): KeyValueStore {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const testKey = 'solaz:probe';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return window.localStorage;
    }
  } catch {
    // Bloqueado por el navegador: seguimos en memoria.
  }
  const memory = new Map<string, string>();
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => {
      memory.set(key, value);
    },
    removeItem: (key) => {
      memory.delete(key);
    },
  };
}
