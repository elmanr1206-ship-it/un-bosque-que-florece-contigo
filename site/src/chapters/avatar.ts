import {
  ACCESSORIES,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFITS,
  SKIN_TONES,
  describeAvatar,
  randomAvatar,
  type AvatarConfig,
} from '../avatar/options';
import { byId } from '../lib/dom';
import { el, setText } from '../ui/el';
import { drawAvatarPreview } from '../world/avatar';
import type { ChapterController, ChapterHost } from './types';

type GroupKey = 'hair' | 'hairColor' | 'skin' | 'outfit' | 'accessory';

interface OptionItem {
  readonly id: string;
  readonly label: string;
  readonly color?: string;
  readonly shade?: string;
  readonly accent?: string;
}

/** 02 · Mariana: pelo, colores, ropa y detalle; vista previa en pixel-art. */
export function mountAvatarChapter(host: ChapterHost): ChapterController {
  const canvas = byId<HTMLCanvasElement>('avatar-canvas');
  const controls = byId('avatar-controls');
  const nameEl = byId('avatar-preview-name');
  const randomBtn = byId<HTMLButtonElement>('avatar-random');
  const doneBtn = byId<HTMLButtonElement>('avatar-done');

  const buttons: HTMLButtonElement[] = [];

  const choose = (key: GroupKey, value: string): void => {
    const current = host.avatar();
    if (current[key] === value) return;
    const next = { ...current, [key]: value } as AvatarConfig;
    host.commitAvatar(next);
    render(true);
  };

  const makeButton = (key: GroupKey, item: OptionItem, variant: string): HTMLButtonElement => {
    const btn = el('button', `opt opt--${variant}`);
    btn.type = 'button';
    btn.dataset.key = key;
    btn.dataset.value = item.id;
    if (item.color) btn.style.setProperty('--swatch', item.color);
    if (item.shade) btn.style.setProperty('--swatch-shade', item.shade);
    if (item.accent) btn.style.setProperty('--swatch-accent', item.accent);
    if (variant === 'chip') {
      btn.append(el('span', 'opt__label', item.label));
      btn.setAttribute('aria-label', item.label);
    } else if (variant === 'dot') {
      btn.append(el('span', 'opt__dot'), el('span', 'opt__label', item.label));
      btn.setAttribute('aria-label', item.label);
    } else {
      btn.append(el('span', 'opt__swatch'));
      btn.setAttribute('aria-label', item.label);
      btn.title = item.label;
    }
    btn.addEventListener('click', () => choose(key, item.id));
    buttons.push(btn);
    return btn;
  };

  const addGroup = <T extends OptionItem>(
    label: string,
    key: GroupKey,
    items: readonly T[],
    variant: string,
    rowClass: string,
  ): void => {
    const group = el('div', 'option-group');
    const heading = el('p', 'option-group__label', label);
    heading.id = `avatar-group-${key}`;
    const row = el('div', `option-row ${rowClass}`);
    row.setAttribute('role', 'group');
    row.setAttribute('aria-labelledby', heading.id);
    for (const item of items) {
      row.append(makeButton(key, item, variant));
    }
    group.append(heading, row);
    controls.append(group);
  };

  addGroup('Pelo', 'hair', HAIR_STYLES, 'chip', 'option-row--wrap');
  addGroup('Color de pelo', 'hairColor', HAIR_COLORS, 'swatch', 'option-row--wrap');
  addGroup('Piel', 'skin', SKIN_TONES, 'swatch', 'option-row--wrap');
  addGroup('Ropa', 'outfit', OUTFITS, 'swatch swatch--outfit', 'option-row--wrap');
  addGroup('Detalle', 'accessory', ACCESSORIES, 'dot', 'option-row--wrap');

  const render = (announce: boolean): void => {
    const avatar = host.avatar();
    for (const btn of buttons) {
      const key = btn.dataset.key as GroupKey | undefined;
      const value = btn.dataset.value;
      const active = Boolean(key && value && avatar[key] === value);
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('is-active', active);
    }
    drawAvatarPreview(canvas, avatar, { wrist: host.story().bracelet });
    const description = describeAvatar(avatar);
    setText(nameEl, description);
    nameEl.setAttribute('aria-live', 'polite');
    if (announce) host.announce(description);
  };

  randomBtn.addEventListener('click', () => {
    host.commitAvatar(randomAvatar(Math.random));
    render(true);
  });

  doneBtn.addEventListener('click', () => {
    host.complete('avatar');
  });

  return {
    enter(): void {
      render(false);
    },
    leave(): void {},
  };
}
