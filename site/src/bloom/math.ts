/**
 * Utilidades del prototipo BLoom: azar reproducible, curvas y pistas.
 *
 * Nada de esto toca la experiencia principal; el prototipo vive aparte
 * hasta que la dirección esté aprobada.
 */

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const clamp01 = (value: number): number => clamp(value, 0, 1);

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (edge0: number, edge1: number, value: number): number => {
  const span = edge1 - edge0;
  const t = clamp01((value - edge0) / (span === 0 ? 1e-6 : span));
  return t * t * (3 - 2 * t);
};

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInCubic = (t: number): number => Math.pow(clamp01(t), 3);
export const easeInOutCubic = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOutExpo = (t: number): number => {
  const x = clamp01(t);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
};

/** Mulberry32: azar determinista para que cada captura sea comparable. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Interpola una pista de tiempo: [[segundo, valor], ...]. */
export function track(
  time: number,
  keys: ReadonlyArray<readonly [number, number]>,
): number {
  const first = keys[0];
  if (!first) return 0;
  if (time <= first[0]) return first[1];
  for (let i = 1; i < keys.length; i += 1) {
    const prev = keys[i - 1];
    const next = keys[i];
    if (!prev || !next) continue;
    if (time <= next[0]) {
      const span = next[0] - prev[0];
      const t = span <= 0 ? 1 : (time - prev[0]) / span;
      return mix(prev[1], next[1], smoothstep(0, 1, t));
    }
  }
  return keys[keys.length - 1]?.[1] ?? 0;
}

/** Pulso de negra para la canción (~61.5 BPM, medido sobre el MP3). */
export const BEAT_SECONDS = 60 / 61.5;

export function beatPulse(time: number): number {
  const phase = (time % BEAT_SECONDS) / BEAT_SECONDS;
  return Math.exp(-phase * 5.2) * smoothstep(0, 0.04, phase);
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return mix(current, target, 1 - Math.exp(-lambda * dt));
}

/** Corazón implícito clásico: (x² + y² − 1)³ − x²y³ ≤ 0. */
export function heartField(x: number, y: number): number {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y;
}

export function heartInside(x: number, y: number): boolean {
  return heartField(x, y) <= 0;
}

/**
 * Punto sobre el borde del corazón, por bisección radial. Sirve para que las
 * palabras del contorno dibujen la silueta con exactitud.
 */
export function heartEdge(directionX: number, directionY: number): { x: number; y: number } {
  const length = Math.hypot(directionX, directionY) || 1;
  const dx = directionX / length;
  const dy = directionY / length;
  let low = 0;
  let high = 1.45;
  for (let i = 0; i < 22; i += 1) {
    const mid = (low + high) / 2;
    if (heartInside(dx * mid, dy * mid)) low = mid;
    else high = mid;
  }
  const radius = (low + high) / 2;
  return { x: dx * radius, y: dy * radius };
}
