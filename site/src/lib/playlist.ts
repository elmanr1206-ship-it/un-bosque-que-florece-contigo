/**
 * Playlist local: lógica pura de preferencias, orden y formato.
 * No toca el DOM ni reproduce nada; la isla se encarga de eso.
 */

export interface PlaylistTrack {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly src: string;
  readonly available: boolean;
  readonly mood: 'night' | 'dusk' | 'sea' | 'sun';
}

export interface PlaylistPrefs {
  readonly trackId: string;
  readonly volume: number;
  readonly muted: boolean;
  readonly time: number;
}

export const DEFAULT_VOLUME = 0.55;

/** Redondea el volumen a dos decimales y lo deja dentro de [0, 1]. */
export function clampVolume(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_VOLUME;
  const clamped = Math.min(1, Math.max(0, value));
  return Math.round(clamped * 100) / 100;
}

export function trackById(
  tracks: readonly PlaylistTrack[],
  id: string,
): PlaylistTrack | undefined {
  return tracks.find((track) => track.id === id);
}

export function createDefaultPrefs(tracks: readonly PlaylistTrack[]): PlaylistPrefs {
  const first = tracks.find((track) => track.available);
  return {
    trackId: first?.id ?? '',
    volume: DEFAULT_VOLUME,
    muted: false,
    time: 0,
  };
}

/**
 * Avanza (o retrocede) entre pistas disponibles, saltando las que aún no
 * tienen audio y dando la vuelta al llegar al final.
 */
export function nextTrackIndex(
  tracks: readonly PlaylistTrack[],
  currentIndex: number,
  step: number,
): number {
  let count = 0;
  for (const track of tracks) {
    if (track.available) count += 1;
  }
  if (count === 0) return -1;

  const length = tracks.length;
  const dir = step < 0 ? -1 : 1;
  let index = Number.isInteger(currentIndex) && currentIndex >= 0 ? currentIndex % length : 0;
  if (!tracks[index]?.available) {
    const firstAvailable = tracks.findIndex((track) => track.available);
    if (firstAvailable < 0) return -1;
    index = firstAvailable;
    if (step === 0) return index;
  }
  if (step === 0) return index;

  for (let tries = 0; tries < length; tries += 1) {
    index = (index + dir + length) % length;
    if (tracks[index]?.available) return index;
  }
  return -1;
}

export function sanitizePrefs(raw: unknown, tracks: readonly PlaylistTrack[]): PlaylistPrefs {
  const base = createDefaultPrefs(tracks);
  if (!raw || typeof raw !== 'object') return base;

  const data = raw as Record<string, unknown>;
  const candidate =
    typeof data.trackId === 'string' ? trackById(tracks, data.trackId) : undefined;
  const trackId = candidate?.available ? candidate.id : base.trackId;

  const volume =
    typeof data.volume === 'number' && Number.isFinite(data.volume)
      ? clampVolume(data.volume)
      : base.volume;

  const muted = data.muted === true;

  const time =
    typeof data.time === 'number' && Number.isFinite(data.time) && data.time > 0
      ? data.time
      : 0;

  return { trackId, volume, muted, time };
}

export function formatTime(seconds: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function progressFraction(current: number, duration: number): number {
  if (
    typeof current !== 'number' ||
    typeof duration !== 'number' ||
    !Number.isFinite(current) ||
    !Number.isFinite(duration) ||
    duration <= 0
  ) {
    return 0;
  }
  return Math.min(1, Math.max(0, current / duration));
}
