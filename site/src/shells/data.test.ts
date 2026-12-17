import { describe, expect, it } from 'vitest';

import {
  JAR_CAPACITY,
  OBBY_JUMPS,
  REQUIRED_SHELL_COUNT,
  SHELLS,
  braceletChoices,
  canCollectShell,
  collectShell,
  getShell,
  isJarFull,
  isRequiredShell,
  jarCount,
  obbyComplete,
  obbyStepAfter,
  shellsByKind,
} from './data';

describe('conchas', () => {
  it('tiene 9 comunes, 3 especiales y 1 dorada, todas con id único y sprite propio', () => {
    expect(shellsByKind('common')).toHaveLength(9);
    expect(shellsByKind('special')).toHaveLength(3);
    expect(shellsByKind('golden')).toHaveLength(1);
    expect(SHELLS).toHaveLength(13);
    expect(new Set(SHELLS.map((shell) => shell.id)).size).toBe(13);

    for (const shell of SHELLS) {
      expect(shell.name.length).toBeGreaterThan(1);
      expect(shell.sprite.length).toBeGreaterThanOrEqual(5);
      const width = shell.sprite[0]?.length ?? 0;
      expect(width).toBeGreaterThanOrEqual(5);
      for (const row of shell.sprite) {
        expect(row.length).toBe(width);
      }
      // Cada carácter del sprite tiene color en la paleta (o es transparente).
      for (const row of shell.sprite) {
        for (const ch of row) {
          if (ch === '.' || ch === ' ') continue;
          expect(shell.palette[ch], `${shell.id} usa "${ch}"`).toBeTruthy();
        }
      }
    }
  });

  it('el frasco se llena con las 12 obligatorias y la dorada es opcional', () => {
    expect(JAR_CAPACITY).toBe(12);
    expect(REQUIRED_SHELL_COUNT).toBe(12);
    const required = SHELLS.filter((shell) => shell.kind !== 'golden').map((shell) => shell.id);
    expect(isJarFull(required.slice(0, 11))).toBe(false);
    expect(isJarFull(required)).toBe(true);
    expect(jarCount(required)).toBe(12);
    expect(jarCount([...required, 'dorada'])).toBe(12);
    expect(isRequiredShell('dorada')).toBe(false);
    expect(isRequiredShell(required[0] ?? '')).toBe(true);
    expect(getShell('no-existe')).toBeUndefined();
  });

  it('recoge sin mutar, sin duplicados y sin aceptar ids desconocidos', () => {
    const before: string[] = [];
    const next = collectShell(before, 'venera');
    expect(before).toEqual([]);
    expect(next).toEqual(['venera']);
    expect(collectShell(next, 'venera')).toEqual(['venera']);
    expect(collectShell(next, 'fantasma')).toEqual(['venera']);
    expect(canCollectShell(next, 'venera')).toBe(false);
    expect(canCollectShell(next, 'caracol')).toBe(true);
    expect(canCollectShell(next, 'fantasma')).toBe(false);
  });

  it('la pulsera solo puede usar conchas recogidas; la dorada entra si se ganó', () => {
    const ids = ['venera', 'caracol', 'almeja'];
    expect(braceletChoices(ids, false).map((shell) => shell.id)).toEqual(ids);
    expect(braceletChoices(ids, true).map((shell) => shell.id)).toEqual([...ids, 'dorada']);
  });

  it('el obby suave tiene 3 saltos y nunca castiga', () => {
    expect(OBBY_JUMPS).toBe(3);
    expect(obbyStepAfter(0)).toBe(1);
    expect(obbyStepAfter(1)).toBe(2);
    expect(obbyStepAfter(2)).toBe(3);
    expect(obbyStepAfter(3)).toBe(3);
    expect(obbyComplete(2)).toBe(false);
    expect(obbyComplete(3)).toBe(true);
  });
});
