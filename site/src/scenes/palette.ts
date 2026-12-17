import { clamp, smoothstep } from '../lib/math';

export { clamp, smoothstep };

export type RGB = [number, number, number];

/** Generador pseudoaleatorio determinista (mulberry32) para escenas reproducibles. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export function rgb(rgbValue: RGB, alpha = 1): string {
  const r = Math.round(clamp(rgbValue[0], 0, 255));
  const g = Math.round(clamp(rgbValue[1], 0, 255));
  const b = Math.round(clamp(rgbValue[2], 0, 255));
  return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

/** Alias usado por el lago. */
export const rgbString = rgb;
