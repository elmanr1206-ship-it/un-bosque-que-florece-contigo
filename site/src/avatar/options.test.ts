import { describe, expect, it } from 'vitest';

import {
  ACCESSORIES,
  DEFAULT_AVATAR,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFITS,
  SKIN_TONES,
  describeAvatar,
  isValidAvatar,
  randomAvatar,
  sanitizeAvatar,
} from './options';

describe('avatar de Mariana', () => {
  it('tiene opciones variadas con ids únicos', () => {
    expect(HAIR_STYLES.length).toBeGreaterThanOrEqual(4);
    expect(HAIR_COLORS.length).toBeGreaterThanOrEqual(4);
    expect(SKIN_TONES.length).toBeGreaterThanOrEqual(3);
    expect(OUTFITS.length).toBeGreaterThanOrEqual(4);
    expect(ACCESSORIES.length).toBeGreaterThanOrEqual(2);
    for (const list of [HAIR_STYLES, HAIR_COLORS, SKIN_TONES, OUTFITS, ACCESSORIES]) {
      const ids = list.map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('el avatar por defecto es válido y describe a Mariana', () => {
    expect(isValidAvatar(DEFAULT_AVATAR)).toBe(true);
    const text = describeAvatar(DEFAULT_AVATAR);
    expect(text).toContain('Mariana');
  });

  it('sanea datos corruptos sin romper la experiencia', () => {
    expect(sanitizeAvatar(null)).toEqual(DEFAULT_AVATAR);
    expect(sanitizeAvatar('hola')).toEqual(DEFAULT_AVATAR);
    const partial = sanitizeAvatar({ hair: 'bob', skin: 'inventada', outfit: 'mar' });
    expect(partial.hair).toBe('bob');
    expect(partial.skin).toBe(DEFAULT_AVATAR.skin);
    expect(partial.outfit).toBe('mar');
  });

  it('elige un avatar al azar reproducible y válido', () => {
    const rng = () => 0.42;
    const a = randomAvatar(rng);
    const b = randomAvatar(rng);
    expect(a).toEqual(b);
    expect(isValidAvatar(a)).toBe(true);
  });
});
