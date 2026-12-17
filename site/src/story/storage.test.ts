import { describe, expect, it } from 'vitest';

import { DEFAULT_AVATAR } from '../avatar/options';
import {
  STORAGE_KEYS,
  loadAvatar,
  loadPlaylistPrefs,
  loadStory,
  saveAvatar,
  savePlaylistPrefs,
  saveStory,
  type KeyValueStore,
} from './storage';
import { addShell, createStory, markDone, setBracelet, setView } from './state';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

describe('persistencia local', () => {
  it('guarda y recupera la historia', () => {
    const store = memoryStore();
    let story = markDone(createStory(), 'cover');
    story = markDone(story, 'intro');
    story = addShell(story, 'venera');
    story = markDone(story, 'lake');
    story = setView(story, 'playa');
    story = setBracelet(story, {
      shells: ['venera', 'caracol', 'almeja', 'cono', 'oliva'],
      thread: 'honey',
      charm: 'luna',
    });
    saveStory(store, story);
    expect(loadStory(store)).toEqual(story);
  });

  it('si hay basura o datos viejos, vuelve a un estado seguro', () => {
    const store = memoryStore();
    expect(loadStory(store)).toEqual(createStory());

    store.setItem(STORAGE_KEYS.story, '{no es json');
    expect(loadStory(store)).toEqual(createStory());

    store.setItem(
      STORAGE_KEYS.story,
      JSON.stringify({
        version: 99,
        done: { cover: 'sí' },
        shells: ['venera', 'venera', 'fantasma'],
        lakeSpots: ['casita', 'inventado', 'casita'],
        view: 'volcano',
        bracelet: { shells: ['venera'], thread: 'coral', charm: 'sol' },
      }),
    );
    const safe = loadStory(store);
    expect(safe.version).toBe(1);
    expect(safe.done.cover).toBe(false);
    expect(safe.shells).toEqual(['venera']);
    expect(safe.lakeSpots).toEqual(['casita']);
    expect(safe.view).toBeNull();
    expect(safe.bracelet).toBeNull();
  });

  it('solo acepta pulseras con cinco conchas recogidas y valores válidos', () => {
    const store = memoryStore();
    const story = addShell(addShell(createStory(), 'venera'), 'caracol');
    store.setItem(
      STORAGE_KEYS.story,
      JSON.stringify({
        version: 1,
        done: {},
        shells: story.shells,
        bracelet: {
          shells: ['venera', 'caracol', 'almeja', 'cono', 'oliva'],
          thread: 'coral',
          charm: 'sol',
        },
      }),
    );
    expect(loadStory(store).bracelet).toBeNull();
  });

  it('guarda y recupera el avatar', () => {
    const store = memoryStore();
    expect(loadAvatar(store)).toEqual(DEFAULT_AVATAR);
    const avatar = { ...DEFAULT_AVATAR, hair: 'bob' as const };
    saveAvatar(store, avatar);
    expect(loadAvatar(store)).toEqual(avatar);
    store.setItem(STORAGE_KEYS.avatar, '{"hair":"cualquiera"}');
    expect(loadAvatar(store)).toEqual(DEFAULT_AVATAR);
  });

  it('guarda y recupera las preferencias de la playlist sin reproducir nada', () => {
    const store = memoryStore();
    const tracks = [
      { id: 'so-fine', title: 'So Fine', artist: 'Mint Condition', src: 'a.mp3', available: true, mood: 'night' as const },
    ];
    const fallback = loadPlaylistPrefs(store, tracks);
    expect(fallback).toEqual({ trackId: 'so-fine', volume: 0.55, muted: false, time: 0 });

    savePlaylistPrefs(store, { trackId: 'so-fine', volume: 0.8, muted: true, time: 42.5 });
    expect(loadPlaylistPrefs(store, tracks)).toEqual({
      trackId: 'so-fine',
      volume: 0.8,
      muted: true,
      time: 42.5,
    });

    store.setItem(STORAGE_KEYS.playlist, '{"trackId":"otra","volume":9,"time":-5}');
    const sanitized = loadPlaylistPrefs(store, tracks);
    expect(sanitized.trackId).toBe('so-fine');
    expect(sanitized.volume).toBe(1);
    expect(sanitized.time).toBe(0);
  });
});
