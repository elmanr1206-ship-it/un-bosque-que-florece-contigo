import { describe, expect, it } from 'vitest';

import {
  clampVolume,
  createDefaultPrefs,
  formatTime,
  nextTrackIndex,
  progressFraction,
  sanitizePrefs,
  trackById,
  type PlaylistTrack,
} from './playlist';

const tracks: readonly PlaylistTrack[] = [
  { id: 'a', title: 'A', artist: 'Uno', src: 'a.mp3', available: true, mood: 'night' },
  { id: 'b', title: 'B', artist: 'Dos', src: 'b.mp3', available: true, mood: 'dusk' },
  { id: 'c', title: 'C', artist: 'Tres', src: 'c.mp3', available: true, mood: 'sea' },
];

describe('playlist', () => {
  it('arranca en la primera pista disponible, pausada y con volumen medio', () => {
    expect(createDefaultPrefs(tracks)).toEqual({
      trackId: 'a',
      volume: 0.55,
      muted: false,
      time: 0,
    });
  });

  it('recorre pistas solo entre las disponibles y da la vuelta', () => {
    expect(nextTrackIndex(tracks, 0, 1)).toBe(1);
    expect(nextTrackIndex(tracks, 2, 1)).toBe(0);
    expect(nextTrackIndex(tracks, 0, -1)).toBe(2);
    expect(nextTrackIndex([tracks[0]!], 0, 1)).toBe(0);
    expect(nextTrackIndex([], 0, 1)).toBe(-1);
    const withUpcoming = [...tracks, { ...tracks[0]!, id: 'd', src: '', available: false }];
    expect(nextTrackIndex(withUpcoming, 2, 1)).toBe(0);
  });

  it('sanea volumen, pista y tiempo', () => {
    expect(clampVolume(-1)).toBe(0);
    expect(clampVolume(2)).toBe(1);
    expect(clampVolume(Number.NaN)).toBe(0.55);
    expect(clampVolume(0.426)).toBe(0.43);

    const prefs = sanitizePrefs(
      { trackId: 'z', volume: 'alto', muted: 1, time: Number.NaN },
      tracks,
    );
    expect(prefs).toEqual({ trackId: 'a', volume: 0.55, muted: false, time: 0 });
    expect(sanitizePrefs({ trackId: 'b', volume: 0.3, muted: true, time: 12.345 }, tracks)).toEqual({
      trackId: 'b',
      volume: 0.3,
      muted: true,
      time: 12.345,
    });
    expect(trackById(tracks, 'b')?.title).toBe('B');
    expect(trackById(tracks, 'nope')).toBeUndefined();
  });

  it('formatea tiempos y progreso con elegancia', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(600)).toBe('10:00');
    expect(formatTime(Number.NaN)).toBe('0:00');
    expect(formatTime(-3)).toBe('0:00');
    expect(progressFraction(30, 120)).toBe(0.25);
    expect(progressFraction(30, 0)).toBe(0);
    expect(progressFraction(200, 120)).toBe(1);
  });
});
