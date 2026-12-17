/**
 * La pulsera de SOLAZ: cinco conchas recogidas, un hilo y un dije.
 * Funciones puras para que la escena solo dibuje y guarde.
 */

import { getShell } from '../shells/data';

export const BRACELET_SIZE = 5;

export interface ThreadOption {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly shade: string;
}

export interface CharmOption {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly accent: string;
}

export interface BraceletDraft {
  readonly shells: readonly string[];
  readonly thread: string;
  readonly charm: string;
}

export interface Bracelet {
  readonly shells: readonly string[];
  readonly thread: string;
  readonly charm: string;
}

export const THREADS: readonly ThreadOption[] = [
  { id: 'coral', label: 'Coral', color: '#f08a72', shade: '#b8534e' },
  { id: 'honey', label: 'Miel', color: '#e8b45c', shade: '#a86f2e' },
  { id: 'mar', label: 'Mar', color: '#5cb8c4', shade: '#2c7484' },
  { id: 'menta', label: 'Menta', color: '#8fd4a8', shade: '#4c8f6c' },
  { id: 'arena', label: 'Arena', color: '#ecd9b4', shade: '#b09a70' },
];

export const CHARMS: readonly CharmOption[] = [
  { id: 'sol', label: 'Sol', color: '#ffd166', accent: '#f08a3c' },
  { id: 'luna', label: 'Luna', color: '#e8e2f4', accent: '#9a8cc4' },
  { id: 'ola', label: 'Ola', color: '#7cc8d4', accent: '#3a7e94' },
  { id: 'estrella', label: 'Estrella', color: '#ffe9a8', accent: '#d98a4a' },
];

export function getThread(id: string): ThreadOption | undefined {
  return THREADS.find((thread) => thread.id === id);
}

export function getCharm(id: string): CharmOption | undefined {
  return CHARMS.find((charm) => charm.id === id);
}

export function defaultDraft(): BraceletDraft {
  return {
    shells: [],
    thread: THREADS[0]?.id ?? 'coral',
    charm: CHARMS[0]?.id ?? 'sol',
  };
}

export interface ToggleResult {
  readonly shells: readonly string[];
  readonly changed: 'added' | 'removed' | 'invalid' | 'full';
}

export function toggleShell(
  shells: readonly string[],
  id: string,
  available: readonly string[],
): ToggleResult {
  if (shells.includes(id)) {
    return { shells: shells.filter((shell) => shell !== id), changed: 'removed' };
  }
  if (!available.includes(id) || !getShell(id)) {
    return { shells, changed: 'invalid' };
  }
  if (shells.length >= BRACELET_SIZE) {
    return { shells, changed: 'full' };
  }
  return { shells: [...shells, id], changed: 'added' };
}

export function canKnot(draft: BraceletDraft): boolean {
  if (draft.shells.length !== BRACELET_SIZE) return false;
  if (new Set(draft.shells).size !== BRACELET_SIZE) return false;
  if (!draft.shells.every((id) => Boolean(getShell(id)))) return false;
  return Boolean(getThread(draft.thread) && getCharm(draft.charm));
}

export function createBracelet(
  shells: readonly string[],
  thread: string,
  charm: string,
): Bracelet | null {
  if (!canKnot({ shells, thread, charm })) return null;
  return { shells: [...shells], thread, charm };
}

export function isValidBracelet(bracelet: unknown, allowed: readonly string[]): boolean {
  if (!bracelet || typeof bracelet !== 'object') return false;
  const value = bracelet as Record<string, unknown>;
  if (!Array.isArray(value.shells) || value.shells.length !== BRACELET_SIZE) return false;
  if (typeof value.thread !== 'string' || typeof value.charm !== 'string') return false;
  if (!getThread(value.thread) || !getCharm(value.charm)) return false;
  const shells = value.shells as unknown[];
  if (!shells.every((id): id is string => typeof id === 'string')) return false;
  if (new Set(shells).size !== BRACELET_SIZE) return false;
  const allowedSet = new Set(allowed);
  return shells.every((id) => Boolean(getShell(id)) && allowedSet.has(id));
}
