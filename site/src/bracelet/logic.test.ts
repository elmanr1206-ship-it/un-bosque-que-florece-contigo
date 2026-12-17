import { describe, expect, it } from 'vitest';

import {
  BRACELET_SIZE,
  CHARMS,
  THREADS,
  canKnot,
  createBracelet,
  defaultDraft,
  isValidBracelet,
  toggleShell,
} from './logic';

const available = ['venera', 'caracol', 'almeja', 'cono', 'oliva', 'corazon'];

describe('pulsera de conchas', () => {
  it('ofrece hilos y dijes con ids únicos', () => {
    expect(BRACELET_SIZE).toBe(5);
    expect(THREADS.length).toBeGreaterThanOrEqual(4);
    expect(CHARMS.length).toBeGreaterThanOrEqual(3);
    expect(new Set(THREADS.map((thread) => thread.id)).size).toBe(THREADS.length);
    expect(new Set(CHARMS.map((charm) => charm.id)).size).toBe(CHARMS.length);
    expect(defaultDraft().shells).toEqual([]);
  });

  it('añade y quita conchas en orden, sin mutar', () => {
    const empty = defaultDraft();
    const one = toggleShell(empty.shells, 'venera', available);
    expect(one.changed).toBe('added');
    expect(one.shells).toEqual(['venera']);
    expect(empty.shells).toEqual([]);

    const again = toggleShell(one.shells, 'venera', available);
    expect(again.changed).toBe('removed');
    expect(again.shells).toEqual([]);

    const two = toggleShell(one.shells, 'caracol', available);
    expect(two.shells).toEqual(['venera', 'caracol']);
  });

  it('no acepta conchas no recogidas ni más de cinco', () => {
    expect(toggleShell([], 'dorada', available).changed).toBe('invalid');
    expect(toggleShell(['venera'], 'venera2', available).changed).toBe('invalid');

    let shells: readonly string[] = [];
    for (const id of available) {
      shells = toggleShell(shells, id, available).shells;
    }
    expect(shells).toHaveLength(5);

    const overflow = toggleShell(shells, 'corazon', available);
    expect(overflow.changed).toBe('full');
    expect(overflow.shells).toEqual(shells);
  });

  it('anuda solo con cinco conchas, hilo y dije válidos', () => {
    const five = available.slice(0, 5);
    const thread = THREADS[0]?.id ?? 'coral';
    const charm = CHARMS[0]?.id ?? 'sol';
    expect(canKnot({ shells: five.slice(0, 4), thread, charm })).toBe(false);
    expect(canKnot({ shells: five, thread, charm })).toBe(true);

    const bracelet = createBracelet(five, thread, charm);
    expect(bracelet).not.toBeNull();
    expect(isValidBracelet(bracelet, [...available, 'corazon'])).toBe(true);
    expect(isValidBracelet(bracelet, available.slice(0, 4))).toBe(false);
    expect(createBracelet(['venera', 'venera', 'caracol', 'almeja', 'cono'], thread, charm)).toBeNull();
    expect(createBracelet(five, 'neon', charm)).toBeNull();
  });
});
