/**
 * Avatar de Mariana: opciones, validación y azar reproducible.
 * Los ids son estables porque se guardan en localStorage.
 */

export interface HairStyleOption {
  readonly id: string;
  readonly label: string;
}

export interface ColorOption {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly shade: string;
}

export interface SkinOption {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly shade: string;
  readonly blush: string;
}

export interface OutfitOption {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly accent: string;
  readonly shade: string;
}

export interface AccessoryOption {
  readonly id: string;
  readonly label: string;
  readonly color: string;
}

export interface AvatarConfig {
  readonly hair: string;
  readonly hairColor: string;
  readonly skin: string;
  readonly outfit: string;
  readonly accessory: string;
}

export const HAIR_STYLES: readonly HairStyleOption[] = [
  { id: 'ondas', label: 'Ondas' },
  { id: 'bob', label: 'Bob' },
  { id: 'coleta', label: 'Coleta' },
  { id: 'suelto', label: 'Suelto' },
  { id: 'trenzas', label: 'Trenzas' },
];

export const HAIR_COLORS: readonly ColorOption[] = [
  { id: 'castano', label: 'Castaño', color: '#4a2f2a', shade: '#2e1c1c' },
  { id: 'negro', label: 'Negro', color: '#24202b', shade: '#14111a' },
  { id: 'caramelo', label: 'Caramelo', color: '#a0603a', shade: '#6e3c26' },
  { id: 'cobre', label: 'Cobre', color: '#c46a3e', shade: '#8a4226' },
  { id: 'arena', label: 'Arena', color: '#c9a26a', shade: '#8f6c42' },
];

export const SKIN_TONES: readonly SkinOption[] = [
  { id: 'canela', label: 'Canela', color: '#d99a6c', shade: '#b0724c', blush: '#e8786a' },
  { id: 'trigo', label: 'Trigo', color: '#e8b98e', shade: '#c28f66', blush: '#f08e7e' },
  { id: 'morena', label: 'Morena', color: '#9c6644', shade: '#74472e', blush: '#c96a5a' },
  { id: 'marfil', label: 'Marfil', color: '#f2d0b1', shade: '#cfa886', blush: '#f29a8a' },
];

export const OUTFITS: readonly OutfitOption[] = [
  { id: 'mar', label: 'Vestido mar', color: '#3f7f9c', accent: '#f4e4c8', shade: '#28546c' },
  { id: 'coral', label: 'Blusa coral', color: '#e07a5f', accent: '#ffe6c8', shade: '#a84f3e' },
  { id: 'lino', label: 'Lino', color: '#ead9b8', accent: '#b98a5a', shade: '#b8a07c' },
  { id: 'noche', label: 'Noche', color: '#3b4468', accent: '#ffd166', shade: '#252c4a' },
  { id: 'menta', label: 'Menta', color: '#7fc8a8', accent: '#f6efe2', shade: '#4e9074' },
];

export const ACCESSORIES: readonly AccessoryOption[] = [
  { id: 'sol', label: 'Sol', color: '#ffd166' },
  { id: 'luna', label: 'Luna', color: '#e8e2f4' },
  { id: 'concha', label: 'Concha', color: '#f2c4a0' },
  { id: 'flor', label: 'Flor', color: '#f08a8a' },
];

export const DEFAULT_AVATAR: AvatarConfig = {
  hair: 'ondas',
  hairColor: 'castano',
  skin: 'canela',
  outfit: 'mar',
  accessory: 'sol',
};

function hasId<T extends { readonly id: string }>(
  list: readonly T[],
  value: unknown,
): value is string {
  return typeof value === 'string' && list.some((item) => item.id === value);
}

export function isValidAvatar(value: unknown): value is AvatarConfig {
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  return (
    hasId(HAIR_STYLES, data.hair) &&
    hasId(HAIR_COLORS, data.hairColor) &&
    hasId(SKIN_TONES, data.skin) &&
    hasId(OUTFITS, data.outfit) &&
    hasId(ACCESSORIES, data.accessory)
  );
}

export function sanitizeAvatar(value: unknown): AvatarConfig {
  if (!value || typeof value !== 'object') return DEFAULT_AVATAR;
  const data = value as Record<string, unknown>;
  return {
    hair: hasId(HAIR_STYLES, data.hair) ? data.hair : DEFAULT_AVATAR.hair,
    hairColor: hasId(HAIR_COLORS, data.hairColor) ? data.hairColor : DEFAULT_AVATAR.hairColor,
    skin: hasId(SKIN_TONES, data.skin) ? data.skin : DEFAULT_AVATAR.skin,
    outfit: hasId(OUTFITS, data.outfit) ? data.outfit : DEFAULT_AVATAR.outfit,
    accessory: hasId(ACCESSORIES, data.accessory) ? data.accessory : DEFAULT_AVATAR.accessory,
  };
}

function pick<T>(list: readonly T[], rng: () => number): T {
  const raw = typeof rng === 'function' ? rng() : 0;
  const value = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  const index = Math.floor(value * list.length);
  return list[index] ?? list[0]!;
}

export function randomAvatar(rng: () => number): AvatarConfig {
  return {
    hair: pick(HAIR_STYLES, rng).id,
    hairColor: pick(HAIR_COLORS, rng).id,
    skin: pick(SKIN_TONES, rng).id,
    outfit: pick(OUTFITS, rng).id,
    accessory: pick(ACCESSORIES, rng).id,
  };
}

function labelOf<T extends { readonly id: string; readonly label: string }>(
  list: readonly T[],
  id: string,
): string {
  return list.find((item) => item.id === id)?.label ?? id;
}

export function describeAvatar(avatar: AvatarConfig): string {
  const hair = labelOf(HAIR_STYLES, avatar.hair);
  const hairColor = labelOf(HAIR_COLORS, avatar.hairColor);
  const skin = labelOf(SKIN_TONES, avatar.skin);
  const outfit = labelOf(OUTFITS, avatar.outfit);
  const accessory = labelOf(ACCESSORIES, avatar.accessory);
  return `Mariana, pelo ${hair.toLowerCase()} ${hairColor.toLowerCase()}, piel ${skin.toLowerCase()}, ${outfit.toLowerCase()} y detalle ${accessory.toLowerCase()}.`;
}
