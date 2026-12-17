/**
 * Paletas de temporada para el lago pixel-art.
 *
 * Cada temporada define rampas de color (oscuras → claras) para cielo,
 * agua, dosel, tronco, orilla y detalles. El renderizador pinta una base
 * por temporada y las funde con dithering ordenado al cambiar de estación.
 */

export type RGB = readonly [number, number, number];

export interface LakePalette {
  readonly sky: readonly RGB[];
  readonly mist: readonly RGB[];
  readonly farShore: readonly RGB[];
  readonly water: readonly RGB[];
  readonly waterGlow: readonly RGB[];
  readonly canopy: readonly RGB[];
  readonly trunk: readonly RGB[];
  readonly grass: readonly RGB[];
  readonly vine: readonly RGB[];
  readonly ray: RGB;
  readonly rope: readonly RGB[];
  readonly seat: readonly RGB[];
  readonly motes: readonly RGB[];
  readonly flower: readonly RGB[];
}

function hex(value: string): RGB {
  const n = Number.parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function ramp(...values: string[]): readonly RGB[] {
  return values.map(hex);
}

export const SUMMER = 0;
export const AUTUMN = 1;
export const WINTER = 2;
export const SPRING = 3;
export const SEASON_COUNT = 4;

const PALETTES: readonly LakePalette[] = [
  // Verano: verde chartreuse y agua teal luminosa.
  {
    sky: ramp('#e6f3d6', '#d9edd0', '#cbe6c8', '#bcdcc0'),
    mist: ramp('#cfe9cc', '#f0fae6'),
    farShore: ramp('#12332e', '#1f4a41', '#38685a', '#6b9a86'),
    water: ramp('#b6ecd8', '#68cdbf', '#31aeaa', '#1a949d', '#0f7c8b', '#0a6375', '#074e61'),
    waterGlow: ramp('#f4fff8', '#c9f8ea', '#8ee6d8'),
    canopy: ramp('#04130a', '#081f0e', '#0f3317', '#18491d', '#286b22', '#44932c', '#78c23a', '#c4f05c'),
    trunk: ramp('#0b0604', '#160d08', '#24150b', '#361f0f', '#513318', '#755026'),
    grass: ramp('#071b0b', '#0d2d12', '#164417', '#235d1a', '#3a7f20', '#64a72b', '#9cd03c', '#d6f562'),
    vine: ramp('#2c6a24', '#5ca632', '#a4e04c'),
    ray: [232, 250, 196],
    rope: ramp('#dcc88e', '#b39a60', '#77623c'),
    seat: ramp('#b27c3f', '#86572b', '#4f3118'),
    motes: ramp('#fff6b4', '#f6ffd4', '#e8ffa0'),
    flower: ramp('#fffbe6', '#ffe27a', '#ffffff'),
  },
  // Otoño: dosel naranja incandescente, agua más verdosa y orilla dorada.
  {
    sky: ramp('#f6e7c8', '#f0d8ae', '#e7c699', '#ddb78d'),
    mist: ramp('#e6cfaa', '#fbeccb'),
    farShore: ramp('#2a332c', '#444b3b', '#6b6a4f', '#9c926c'),
    water: ramp('#cfe5c4', '#77c2aa', '#3aa59c', '#1c8b8f', '#106f7c', '#0b5968', '#084657'),
    waterGlow: ramp('#fff6da', '#ffe4ad', '#f2c984'),
    canopy: ramp('#1c0704', '#360d06', '#5a1507', '#822109', '#ad360e', '#d85a14', '#fa8a24', '#ffce5e'),
    trunk: ramp('#110907', '#20110b', '#321d12', '#4a2c16', '#6c421e', '#94602c'),
    grass: ramp('#1f1a0b', '#332a10', '#4d3d16', '#6c561d', '#8f7428', '#b49434', '#d8b847', '#f2d968'),
    vine: ramp('#8c2f0c', '#c45616', '#f48f2c'),
    ray: [255, 234, 184],
    rope: ramp('#e2c892', '#b5935c', '#78603a'),
    seat: ramp('#b27c3f', '#86572b', '#4f3118'),
    motes: ramp('#ff9a2e', '#e05516', '#ffd166'),
    flower: ramp('#ffd166', '#e05516', '#ff9a2e'),
  },
  // Invierno: azul gélido, nieve en el dosel y la orilla.
  {
    sky: ramp('#eef5fa', '#dfecf5', '#cde0ed', '#bcd5e6'),
    mist: ramp('#d2e3f0', '#f3fafe'),
    farShore: ramp('#1d2f3e', '#33495c', '#566f86', '#8aa6bb'),
    water: ramp('#cdeaf4', '#82cbe0', '#4aabc9', '#2d8bb2', '#1e7199', '#155980', '#0f4668'),
    waterGlow: ramp('#ffffff', '#e3f6ff', '#b0e4f5'),
    canopy: ramp('#0c1622', '#162534', '#243b4f', '#36566c', '#52748c', '#7c9fb4', '#b6d2e2', '#f4faff'),
    trunk: ramp('#0a0c12', '#141922', '#202936', '#313e4e', '#495a6f', '#667b92'),
    grass: ramp('#35485a', '#4d667d', '#6e899f', '#97b3c8', '#bed5e4', '#ddebf4', '#f4fafe', '#ffffff'),
    vine: ramp('#3f5265', '#6f879b', '#bdd2e2'),
    ray: [214, 238, 255],
    rope: ramp('#dbe6ee', '#a9bac8', '#718394'),
    seat: ramp('#8a6a4a', '#6a4e36', '#44301f'),
    motes: ramp('#ffffff', '#d8ecf7', '#c2e2f4'),
    flower: ramp('#ffffff', '#d8ecf7', '#ffffff'),
  },
  // Primavera: verde fresco, reflejos menta y flores rosas.
  {
    sky: ramp('#eff6dc', '#e3f1d2', '#d6eccb', '#c9e6c6'),
    mist: ramp('#d7edd0', '#f4fbe0'),
    farShore: ramp('#173c34', '#28584c', '#427a68', '#78a992'),
    water: ramp('#bfeedb', '#70d3c3', '#38b6b2', '#1f9ca4', '#127f8e', '#0c6779', '#085164'),
    waterGlow: ramp('#f4fff6', '#cbf9e4', '#90e9d4'),
    canopy: ramp('#05200f', '#0a3317', '#124c1e', '#1f6f25', '#38982f', '#62bc3e', '#9cde54', '#d8f67e'),
    trunk: ramp('#0b0604', '#160d08', '#24150b', '#361f0f', '#513318', '#755026'),
    grass: ramp('#0a2512', '#123c1a', '#1e5920', '#337b25', '#559f2d', '#86c33c', '#b9e455', '#e6f688'),
    vine: ramp('#2c6a24', '#5ca632', '#a4e04c'),
    ray: [240, 252, 206],
    rope: ramp('#dcc88e', '#b39a60', '#77623c'),
    seat: ramp('#b27c3f', '#86572b', '#4f3118'),
    motes: ramp('#ffd6e2', '#fff0f5', '#ffffff'),
    flower: ramp('#ffd6e2', '#ffffff', '#ffe27a'),
  },
];

export function seasonPalette(season: number): LakePalette {
  return PALETTES[((season % SEASON_COUNT) + SEASON_COUNT) % SEASON_COUNT] ?? PALETTES[0]!;
}

export function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

export function cssRgb(color: RGB, alpha = 1): string {
  if (alpha >= 1) return `rgb(${color[0]},${color[1]},${color[2]})`;
  return `rgba(${color[0]},${color[1]},${color[2]},${alpha.toFixed(3)})`;
}

export function mixRamps(
  a: readonly RGB[],
  b: readonly RGB[],
  t: number,
): readonly RGB[] {
  const length = Math.max(a.length, b.length);
  const out: RGB[] = [];
  for (let i = 0; i < length; i += 1) {
    const ca = a[Math.min(i, a.length - 1)] ?? [128, 128, 128];
    const cb = b[Math.min(i, b.length - 1)] ?? [128, 128, 128];
    out.push(mixRgb(ca, cb, t));
  }
  return out;
}
