/**
 * Taganga: bahía en herradura de tarde, cerros secos, casas bajas de colores,
 * malecón de madera, arena gruesa y lanchas meciéndose. Mariana pasea por el
 * malecón. Tres rincones (malecón, playa, cerros) encienden pequeños detalles.
 */

import type { AvatarConfig } from '../avatar/options';
import { bayerAt, hash2, valueNoise } from '../scenes/lakePaint';
import { seededRandom } from '../scenes/palette';
import { TAGANGA_SPOT_IDS, type TagangaSpotId } from '../story/state';
import { drawMariana } from './avatar';
import {
  PixelScene,
  clamp01,
  createOffscreen,
  hexToRgb,
  mixRgb,
  rampColor,
  smoothstep,
  type RGB,
} from './surface';

const SKY = ['#2e6f90', '#4a95ae', '#74bcc6', '#a6d8d0', '#d8e8c8', '#ffe6b6', '#ffd28e'].map(hexToRgb);
const SEA = ['#0e5870', '#167486', '#24929a', '#4fb8ae', '#8ad8c6', '#c8ecd8'].map(hexToRgb);
const HILLS = ['#3c3a2b', '#5a5239', '#7b6c48', '#9d8657', '#bda06b'].map(hexToRgb);
const SAND_RAMP = ['#b98f60', '#d6ad78', '#ecd0a0', '#f8e4bc'].map(hexToRgb);
const CLOUD = '#fff1d6';
const CLOUD_SHADE = '#f4d3aa';

interface TagangaLayout {
  readonly narrow: boolean;
  readonly horizonY: number;
  readonly sunX: number;
  readonly sunY: number;
  readonly hotspots: Readonly<Record<TagangaSpotId, { x: number; y: number }>>;
  readonly boats: readonly { x: number; y: number; color: string; dark: string; size: number }[];
  readonly walkway: readonly { x: number; y: number }[];
  readonly mariana: { x: number; y: number };
  readonly houses: readonly { x: number; y: number; w: number; h: number; wall: string; roof: string; door: string }[];
  readonly palms: readonly { x: number; y: number; h: number; lean: number }[];
}

function makeLayout(W: number, H: number): TagangaLayout {
  const narrow = W / H < 0.92;
  const horizonY = Math.round(H * (narrow ? 0.4 : 0.43));
  const sunX = Math.round(W * (narrow ? 0.74 : 0.8));
  const sunY = Math.round(H * (narrow ? 0.16 : 0.2));

  const palette = narrow
    ? [
        ['#f4e4c8', '#c96a5a', '#5a3a2c'],
        ['#cfe6d8', '#e08a5c', '#3e5a4a'],
        ['#f2cfa8', '#3f7f9c', '#6b4a32'],
        ['#f7e8cf', '#b8534e', '#4a3a32'],
        ['#e9d9c4', '#4f9a94', '#3d3028'],
      ]
    : [
        ['#f4e4c8', '#c96a5a', '#5a3a2c'],
        ['#cfe6d8', '#e08a5c', '#3e5a4a'],
        ['#f2cfa8', '#3f7f9c', '#6b4a32'],
        ['#f7e8cf', '#b8534e', '#4a3a32'],
        ['#e9d9c4', '#4f9a94', '#3d3028'],
      ];
  const houseSpots = narrow
    ? [
        [0.05, 0.55, 0.17, 0.1],
        [0.24, 0.59, 0.15, 0.09],
        [0.06, 0.69, 0.18, 0.11],
        [0.25, 0.72, 0.16, 0.1],
        [0.1, 0.82, 0.19, 0.11],
      ]
    : [
        [0.055, 0.54, 0.075, 0.11],
        [0.145, 0.58, 0.07, 0.095],
        [0.035, 0.64, 0.085, 0.125],
        [0.13, 0.67, 0.075, 0.105],
        [0.205, 0.73, 0.085, 0.115],
        [0.065, 0.76, 0.09, 0.12],
      ];
  const houses = houseSpots.map((spot, i) => {
    const [nx, ny, nw, nh] = spot as [number, number, number, number];
    const col = palette[i % palette.length]!;
    return {
      x: Math.round(nx * W),
      y: Math.round(ny * H),
      w: Math.max(12, Math.round(nw * W)),
      h: Math.max(8, Math.round(nh * H)),
      wall: col[0]!,
      roof: col[1]!,
      door: col[2]!,
    };
  });

  const boats = (narrow
    ? [
        { x: 0.5, y: 0.51, color: '#e07a5f', dark: '#a84f3e', size: 1 },
        { x: 0.68, y: 0.56, color: '#5cb8c4', dark: '#2c7484', size: 0.85 },
        { x: 0.82, y: 0.5, color: '#ffd166', dark: '#c8872a', size: 0.9 },
        { x: 0.58, y: 0.64, color: '#f4e4c8', dark: '#b09a70', size: 1 },
        { x: 0.8, y: 0.64, color: '#e07a5f', dark: '#a84f3e', size: 0.75 },
        { x: 0.42, y: 0.6, color: '#8fd4a8', dark: '#4c8f6c', size: 0.8 },
      ]
    : [
        { x: 0.47, y: 0.54, color: '#e07a5f', dark: '#a84f3e', size: 1 },
        { x: 0.6, y: 0.6, color: '#5cb8c4', dark: '#2c7484', size: 0.9 },
        { x: 0.73, y: 0.52, color: '#ffd166', dark: '#c8872a', size: 1 },
        { x: 0.55, y: 0.71, color: '#f4e4c8', dark: '#b09a70', size: 1.05 },
        { x: 0.82, y: 0.66, color: '#e07a5f', dark: '#a84f3e', size: 0.8 },
        { x: 0.66, y: 0.78, color: '#8fd4a8', dark: '#4c8f6c', size: 0.85 },
      ]
  ).map((boat) => ({ ...boat }));

  const walkway = narrow
    ? [
        { x: 0.34, y: 0.74 },
        { x: 0.37, y: 0.78 },
        { x: 0.41, y: 0.83 },
        { x: 0.45, y: 0.89 },
      ]
    : [
        { x: 0.3, y: 0.7 },
        { x: 0.33, y: 0.75 },
        { x: 0.37, y: 0.8 },
        { x: 0.41, y: 0.86 },
        { x: 0.45, y: 0.93 },
      ];

  const palms = narrow
    ? [
        { x: 0.16, y: 0.68, h: 0.2, lean: -0.02 },
        { x: 0.74, y: 0.84, h: 0.24, lean: 0.03 },
      ]
    : [
        { x: 0.2, y: 0.58, h: 0.22, lean: -0.02 },
        { x: 0.035, y: 0.72, h: 0.25, lean: 0.015 },
        { x: 0.75, y: 0.83, h: 0.26, lean: 0.035 },
      ];

  return {
    narrow,
    horizonY,
    sunX,
    sunY,
    hotspots: {
      malecon: { x: narrow ? 0.27 : 0.28, y: narrow ? 0.75 : 0.76 },
      playa: { x: narrow ? 0.54 : 0.59, y: narrow ? 0.87 : 0.88 },
      cerros: { x: narrow ? 0.85 : 0.88, y: narrow ? 0.37 : 0.4 },
    },
    boats,
    walkway,
    mariana: {
      x: Math.round(W * (narrow ? 0.36 : 0.33)),
      y: Math.round(H * (narrow ? 0.8 : 0.8)),
    },
    houses,
    palms,
  };
}

function shoreEdges(layout: TagangaLayout, W: number, y: number): { left: number; right: number } {
  const t = clamp01((y - layout.horizonY) / Math.max(1, layout.horizonY * 1.4));
  if (layout.narrow) {
    return {
      left: W * (0.08 + 0.44 * Math.pow(t, 1.18)),
      right: W * (0.98 - 0.24 * Math.pow(t, 1.15)),
    };
  }
  return {
    left: W * (0.15 + 0.3 * Math.pow(t, 1.2)),
    right: W * (0.97 - 0.2 * Math.pow(t, 1.15)),
  };
}

function sandTopY(layout: TagangaLayout, W: number, H: number, x: number): number {
  const nx = x / Math.max(1, W);
  if (layout.narrow) {
    return H * (0.8 - 0.055 * Math.exp(-Math.pow((nx - 0.53) / 0.24, 2)) + Math.sin(nx * 14 + 1) * 0.007);
  }
  return H * (0.79 - 0.06 * Math.exp(-Math.pow((nx - 0.58) / 0.2, 2)) + Math.sin(nx * 13 + 1) * 0.006);
}

function leftRidge(layout: TagangaLayout, W: number, H: number, x: number): number {
  const nx = x / W;
  if (layout.narrow) {
    const h = Math.pow(Math.max(0, 1 - nx / 0.5), 0.85) * (0.27 + valueNoise(nx * 8 + 1.2, 2.4) * 0.08);
    return layout.horizonY - Math.round(h * H);
  }
  const h = Math.pow(Math.max(0, 1 - nx / 0.34), 0.82) * (0.21 + valueNoise(nx * 7 + 1.2, 2.4) * 0.07);
  return layout.horizonY - Math.round(h * H);
}

function rightRidge(layout: TagangaLayout, W: number, H: number, x: number): number {
  const nx = x / W;
  if (layout.narrow) {
    const d = Math.max(0, (nx - 0.66) / 0.34);
    const h = Math.pow(d, 0.7) * (0.23 + valueNoise(nx * 7 + 4.1, 5.2) * 0.07);
    return layout.horizonY - Math.round(h * H);
  }
  const d = Math.max(0, (nx - 0.64) / 0.36);
  const h = Math.pow(d, 0.72) * (0.22 + valueNoise(nx * 7 + 4.1, 5.2) * 0.07);
  return layout.horizonY - Math.round(h * H);
}

function paintBackdrop(W: number, H: number, layout: TagangaLayout): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen(W, H);
  const image = ctx.createImageData(W, H);
  const data = image.data;

  const leftRidges = new Int16Array(W);
  const rightRidges = new Int16Array(W);
  for (let x = 0; x < W; x += 1) {
    leftRidges[x] = leftRidge(layout, W, H, x);
    rightRidges[x] = rightRidge(layout, W, H, x);
  }

  for (let y = 0; y < H; y += 1) {
    const { left, right } = shoreEdges(layout, W, y);
    for (let x = 0; x < W; x += 1) {
      const b = bayerAt(x, y);
      const nx = x / W;
      let color: RGB;
      const lr = leftRidges[x] ?? layout.horizonY + 1;
      const rr = rightRidges[x] ?? layout.horizonY + 1;
      const onLeftHill = x < W * (layout.narrow ? 0.5 : 0.36) && y >= lr && (y < layout.horizonY || x < left);
      const onRightHill = x > W * (layout.narrow ? 0.66 : 0.64) && y >= rr && (y < layout.horizonY || x > right);

      if (y < layout.horizonY) {
        const ny = y / Math.max(1, layout.horizonY);
        color = rampColor(SKY, Math.pow(ny, 1.15), b, 0.85);
        // Resplandor cálido hacia el sol de la tarde.
        const sd = Math.hypot((x - layout.sunX) / (W * 0.42), (y - layout.sunY) / (H * 0.32));
        color = mixRgb(color, [255, 224, 164], Math.max(0, 1 - sd) * 0.42);
        // Nubes suaves con sombra inferior.
        const cloud = valueNoise(nx * 5.5 + 1.7, ny * 9 + 6.2) + valueNoise(nx * 13 + 3, ny * 15 + 2) * 0.35;
        const belt = smoothstep(0.1, 0.35, ny) * (1 - smoothstep(0.62, 0.95, ny));
        if (cloud * 0.7 + belt * 0.18 > 0.64) {
          color = mixRgb(color, hexToRgb(CLOUD), 0.82);
          if (valueNoise(nx * 5.5 + 1.7, ny * 9 + 7.2) > 0.68) color = mixRgb(color, hexToRgb(CLOUD_SHADE), 0.5);
        }
        // Cerros que suben por encima del horizonte.
        if (onLeftHill) {
          const k = clamp01((y - lr) / Math.max(1, layout.horizonY - lr + 2));
          color = rampColor(HILLS, 0.16 + k * 0.55, b, 0.8);
          if (hash2(x * 3, y * 5) > 0.965) color = mixRgb(color, [70, 86, 52], 0.5);
        } else if (onRightHill) {
          const k = clamp01((y - rr) / Math.max(1, layout.horizonY - rr + 2));
          color = rampColor(HILLS, 0.24 + k * 0.55, b, 0.8);
          if (hash2(x * 5, y * 3) > 0.96) color = mixRgb(color, [78, 92, 54], 0.5);
        } else if (y >= layout.horizonY - 2) {
          // Línea lejana de espuma / bruma.
          color = mixRgb(color, [210, 236, 228], 0.35);
        }
      } else {
        const t = clamp01((y - layout.horizonY) / Math.max(1, H - layout.horizonY));
        if (x < left && y < H) {
          // Tierra izquierda: cerro seco que baja hasta el pueblo.
          const k = 0.3 + t * 0.45 + (valueNoise(x * 0.06, y * 0.07) - 0.5) * 0.25;
          color = rampColor(HILLS, k, b, 0.85);
          // Manchas de matorral.
          if (valueNoise(x * 0.14 + 3, y * 0.12) > 0.64) color = mixRgb(color, [58, 84, 52], 0.42);
        } else if (x > right) {
          const k = 0.34 + t * 0.42 + (valueNoise(x * 0.05 + 4, y * 0.06) - 0.5) * 0.26;
          color = rampColor(HILLS, k, b, 0.85);
          if (valueNoise(x * 0.13 + 7, y * 0.11) > 0.66) color = mixRgb(color, [64, 88, 54], 0.4);
        } else if (y >= sandTopY(layout, W, H, x)) {
          // Arena gruesa con grano y borde húmedo.
          const st = sandTopY(layout, W, H, x);
          const depth = (y - st) / Math.max(1, H - st);
          const grain = (hash2(x * 7, y * 11) - 0.5) * 0.28;
          color = rampColor(SAND_RAMP, 0.12 + depth * 0.8 + grain * 0.2, b, 0.7);
          if (depth < 0.09) color = mixRgb(color, [168, 132, 96], 0.65);
          if (hash2(x * 13, y * 17) > 0.972) color = mixRgb(color, [124, 96, 70], 0.6);
          if (hash2(x * 5 + 3, y * 7) > 0.985) color = mixRgb(color, [255, 240, 210], 0.7);
        } else {
          // Mar: turquesa cerca de la orilla, más profundo al centro.
          const st = sandTopY(layout, W, H, x);
          const toSand = Math.max(0, (st - y) / Math.max(1, st - layout.horizonY));
          const depth = 1 - clamp01(toSand * 1.1 + (1 - t) * 0.25);
          color = rampColor(SEA, 0.14 + depth * 0.72, b, 0.85);
          const waves = valueNoise(nx * 24 + 2, y * 0.28 + 5) - 0.5;
          if (waves > 0.28) color = mixRgb(color, [196, 240, 230], 0.36);
          // Sombra de cerros en el agua.
          if (x > right - W * 0.08) color = mixRgb(color, [10, 54, 70], 0.4 * ((x - (right - W * 0.08)) / (W * 0.08)));
          if (x < left + W * 0.05) color = mixRgb(color, [10, 54, 70], 0.34 * (1 - (x - left) / (W * 0.05)));
          // Reflejo cálido bajo el sol.
          const colW = W * (layout.narrow ? 0.05 : 0.045) * (0.6 + t * 1.8);
          if (Math.abs(x - layout.sunX) < colW && hash2(x, y * 3) > 0.35) {
            color = mixRgb(color, [255, 208, 138], 0.36 * (1 - t * 0.5));
          }
          // Espuma en el borde de la arena.
          if (st - y < 2.2 && hash2(x * 3, y) > 0.25) color = mixRgb(color, [236, 248, 238], 0.78);
        }
      }
      // Viñeta cálida muy leve en bordes.
      const edge = Math.max(Math.abs(nx - 0.5) * 2, 0);
      color = mixRgb(color, [18, 26, 34], smoothstep(0.86, 1.05, edge) * 0.28);
      const i = (y * W + x) * 4;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  const rect = (x: number, y: number, w: number, h: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  };

  // Sol de la tarde con halo.
  const sr = Math.max(4, Math.round(W * 0.03));
  ctx.fillStyle = 'rgba(255, 236, 186, 0.16)';
  ctx.beginPath();
  ctx.arc(layout.sunX, layout.sunY, sr * 2.4, 0, Math.PI * 2);
  ctx.fill();
  rect(layout.sunX - sr, layout.sunY - sr, sr * 2, sr * 2, '#fff2cc');
  rect(layout.sunX - sr + 1, layout.sunY - sr + 1, sr * 2 - 2, sr * 2 - 2, '#ffe3a2');
  rect(layout.sunX - Math.round(sr * 0.5), layout.sunY - Math.round(sr * 0.5), sr, sr, '#fffbe8');

  // Nubecitas pixel arriba.
  const cloudSeeds: Array<[number, number, number]> = layout.narrow
    ? [
        [0.28, 0.11, 10],
        [0.68, 0.07, 8],
        [0.46, 0.2, 7],
      ]
    : [
        [0.2, 0.1, 13],
        [0.55, 0.07, 9],
        [0.38, 0.2, 8],
        [0.9, 0.14, 7],
      ];
  for (const [nx, ny, len] of cloudSeeds) {
    const cx = Math.round(nx * W);
    const cy = Math.round(ny * H);
    rect(cx - len, cy, len * 2, 2, 'rgba(255, 241, 214, 0.85)');
    rect(cx - Math.round(len * 0.6), cy - 2, Math.round(len * 1.1), 2, 'rgba(255, 241, 214, 0.9)');
    rect(cx - len + 1, cy + 2, len * 2 - 2, 1, 'rgba(244, 211, 170, 0.65)');
  }

  // Casas del pueblo.
  for (const house of layout.houses) {
    const { x, y, w, h } = house;
    // Sombra en el suelo.
    rect(x - 2, y + 1, w + 4, 2, 'rgba(40, 30, 24, 0.35)');
    // Pared con luz y sombra lateral.
    rect(x, y - h, w, h, house.wall);
    rect(x, y - h, w, Math.max(1, Math.round(h * 0.16)), '#fff3da');
    rect(x, y - h, Math.max(1, Math.round(w * 0.12)), h, '#fff3da');
    rect(x + w - Math.max(1, Math.round(w * 0.14)), y - h, Math.max(1, Math.round(w * 0.14)), h, 'rgba(92, 62, 46, 0.35)');
    // Techo a dos aguas o plana inclinada.
    rect(x - 2, y - h - 2, w + 4, 2, house.roof);
    rect(x, y - h - 4, w, 2, house.roof);
    rect(x + 1, y - h - 4, Math.max(1, w - 2), 1, 'rgba(255, 240, 214, 0.32)');
    // Puerta y ventanas.
    const doorW = Math.max(2, Math.round(w * 0.16));
    const doorH = Math.max(4, Math.round(h * 0.48));
    rect(x + Math.round(w * 0.22), y - doorH, doorW, doorH, house.door);
    rect(x + Math.round(w * 0.22) + 1, y - doorH + 1, Math.max(1, doorW - 2), 1, 'rgba(255, 214, 140, 0.5)');
    const winW = Math.max(2, Math.round(w * 0.14));
    const winH = Math.max(2, Math.round(h * 0.2));
    rect(x + Math.round(w * 0.62), y - Math.round(h * 0.72), winW, winH, '#3a2c26');
    rect(x + Math.round(w * 0.62) + 1, y - Math.round(h * 0.72) + 1, Math.max(1, winW - 2), Math.max(1, winH - 2), '#ffd27a');
    // Maceta o ropa tendida mínima.
    if ((x + w) % 3 === 0) {
      rect(x + Math.round(w * 0.62) - 1, y - Math.round(h * 0.5), 1, 2, '#4c8f6c');
    }
  }

  // Malecón de madera siguiendo la curva de la orilla.
  for (let i = 0; i < layout.walkway.length - 1; i += 1) {
    const a = layout.walkway[i]!;
    const b = layout.walkway[i + 1]!;
    const ax = a.x * W;
    const ay = a.y * H;
    const bx = b.x * W;
    const by = b.y * H;
    const steps = Math.max(4, Math.ceil(Math.hypot(bx - ax, by - ay)));
    for (let s = 0; s <= steps; s += 1) {
      const tt = s / steps;
      const px = ax + (bx - ax) * tt;
      const py = ay + (by - ay) * tt;
      const ww = Math.max(4, Math.round(W * 0.046));
      rect(px - ww / 2, py, ww, 2, s % 3 === 0 ? '#8a6546' : '#6b4a34');
      rect(px - ww / 2, py, ww, 1, s % 3 === 0 ? '#b08a5e' : '#8a6546');
      // Postes y baranda hacia el agua.
      if (s % 7 === 0) {
        rect(px + ww / 2 - 1, py - 4, 1, 5, '#4a3426');
        rect(px + ww / 2 - 1, py - 5, 1, 1, '#ffd27a');
        rect(px - ww / 2, py - 3, 1, 4, '#4a3426');
      }
    }
  }

  // Palmas: tronco curvado y hojas.
  for (const palm of layout.palms) {
    const baseX = palm.x * W;
    const baseY = palm.y * H;
    const h = palm.h * H;
    const lean = palm.lean * W;
    const segs = Math.max(6, Math.round(h));
    for (let i = 0; i < segs; i += 1) {
      const tt = i / segs;
      const px = baseX + lean * tt * tt + Math.sin(tt * 3) * 1.2;
      const py = baseY - h * tt;
      rect(px, py, 2, 1, i % 3 === 0 ? '#3a2a20' : '#5a4030');
      if (i % 2 === 0) rect(px + 1, py, 1, 1, '#7a5a3c');
    }
    const topX = baseX + lean;
    const topY = baseY - h;
    const fronds: Array<[number, number, number]> = [
      [-1, -0.15, 0.42],
      [1, -0.1, 0.44],
      [-0.85, 0.25, 0.36],
      [0.9, 0.28, 0.38],
      [-0.35, -0.5, 0.34],
      [0.3, -0.55, 0.36],
    ];
    for (let f = 0; f < fronds.length; f += 1) {
      const [dx, dy, len] = fronds[f]!;
      const reach = len * h * 0.95;
      const steps = Math.max(4, Math.round(reach));
      for (let s = 0; s <= steps; s += 1) {
        const tt = s / steps;
        const fx = topX + dx * reach * tt;
        const fy = topY + dy * reach * tt + Math.pow(tt, 2) * reach * 0.34;
        const sag = Math.round(Math.sin(tt * Math.PI) * 1.2);
        rect(fx, fy + sag, 2, 1, f % 2 === 0 ? '#2f6b45' : '#3f8552');
        if (tt > 0.3 && s % 2 === 0) rect(fx + 1, fy + sag + 1, 1, 1, '#275638');
      }
    }
    rect(topX - 1, topY - 1, 3, 2, '#6b4a2c');
  }

  // Rocas y detalles de los cerros (cactus mínimos).
  const rng = seededRandom(0x7a4a);
  for (let i = 0; i < 8; i += 1) {
    const onLeft = i % 2 === 0;
    const nx = onLeft ? 0.04 + rng() * 0.14 : 0.8 + rng() * 0.16;
    const ny = 0.3 + rng() * 0.22;
    const x = Math.round(nx * W);
    const y = Math.round(ny * H);
    const ch = Math.max(3, Math.round(H * 0.03 * (0.7 + rng() * 0.6)));
    rect(x, y - ch, 2, ch, '#31452a');
    rect(x - 1, y - Math.round(ch * 0.6), 1, 2, '#31452a');
    rect(x + 2, y - Math.round(ch * 0.75), 1, 2, '#3f5a34');
    rect(x, y - ch, 1, 1, '#557248');
  }

  // Matorrales en la arena / orilla.
  for (let i = 0; i < 10; i += 1) {
    const nx = 0.36 + rng() * 0.34;
    const ny = 0.82 + rng() * 0.12;
    const x = Math.round(nx * W);
    const y = Math.round(ny * H);
    rect(x, y, 2, 1, '#3e6a44');
    rect(x + 1, y - 1, 1, 1, '#4f8050');
  }

  return canvas;
}

export class TagangaScene extends PixelScene {
  private bg: HTMLCanvasElement | null = null;
  private layoutCache: TagangaLayout | null = null;
  private avatar: AvatarConfig | null = null;
  private visited: ReadonlySet<TagangaSpotId> = new Set();

  private get layout(): TagangaLayout {
    if (!this.layoutCache) this.layoutCache = makeLayout(this.W, this.H);
    return this.layoutCache;
  }

  setAvatar(avatar: AvatarConfig): void {
    this.avatar = avatar;
    this.refresh();
  }

  setVisited(spots: Readonly<Record<TagangaSpotId, boolean>>): void {
    const next = new Set<TagangaSpotId>();
    for (const id of TAGANGA_SPOT_IDS) if (spots[id]) next.add(id);
    if (next.size === this.visited.size && [...next].every((id) => this.visited.has(id))) return;
    this.visited = next;
    this.refresh();
  }

  getSpotPositions(): Readonly<Record<TagangaSpotId, { x: number; y: number }>> {
    if (this.W <= 1) this.resize();
    return this.layout.hotspots;
  }

  protected override onResize(): void {
    this.layoutCache = makeLayout(this.W, this.H);
    this.bg = paintBackdrop(this.W, this.H, this.layoutCache);
  }

  protected draw(time: number): void {
    if (!this.bg) this.onResize();
    const ctx = this.ctx;
    const { W, H } = this;
    const layout = this.layout;
    const bg = this.bg;
    if (!bg) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg, 0, 0);

    const t = time;
    const rect = (x: number, y: number, w: number, h: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    };

    /* Brillos sobre el agua */
    for (let i = 0; i < 18; i += 1) {
      const nx = 0.28 + hash2(i * 7 + 1, 3) * 0.62;
      const ny = 0.47 + hash2(i * 5 + 2, 9) * 0.28;
      const x = Math.round(nx * W);
      const y = Math.round(ny * H);
      const { left, right } = shoreEdges(layout, W, y);
      if (x < left || x > right || y > sandTopY(layout, W, H, x) - 2) continue;
      const pulse = 0.3 + 0.7 * Math.max(0, Math.sin(t * (0.8 + (i % 4) * 0.25) + i * 1.7));
      if (pulse < 0.3) continue;
      ctx.globalAlpha = pulse * 0.6;
      rect(x + Math.sin(t * 0.6 + i) * 2, y, i % 3 === 0 ? 4 : 2, 1, '#e6faf2');
    }
    ctx.globalAlpha = 1;

    /* Lanchas meciéndose */
    for (let i = 0; i < layout.boats.length; i += 1) {
      const boat = layout.boats[i]!;
      const scale = Math.max(0.75, W / 360) * boat.size;
      const bx = Math.round(boat.x * W + Math.sin(t * 0.45 + i * 1.3) * 2);
      const bob = Math.round(Math.sin(t * 1.25 + i * 1.7) * 1.2);
      const by = Math.round(boat.y * H + bob);
      const bw = Math.max(8, Math.round(11 * scale));
      const bh = Math.max(2, Math.round(2 * scale));
      // Sombra / reflejo.
      ctx.globalAlpha = 0.25;
      rect(bx - bw / 2 + 1, by + bh + 2, bw, 1, boat.dark);
      ctx.globalAlpha = 1;
      // Casco.
      rect(bx - Math.round(bw * 0.32), by - bh, Math.round(bw * 0.66), bh, boat.color);
      rect(bx - Math.round(bw * 0.42), by, Math.round(bw * 0.82), Math.max(2, bh), boat.dark);
      rect(bx - Math.round(bw * 0.38), by, Math.round(bw * 0.76), 1, boat.color);
      // Borda clara.
      rect(bx - Math.round(bw * 0.32), by - bh, Math.round(bw * 0.66), 1, '#fff3da');
      // Cabina y mástil.
      rect(bx - 1, by - bh - Math.max(2, Math.round(2.4 * scale)), Math.round(bw * 0.3), Math.max(2, Math.round(2.4 * scale)), '#f4e4c8');
      rect(bx + Math.round(bw * 0.22), by - bh - Math.round(7 * scale), 1, Math.round(7 * scale), '#4a3426');
      rect(bx + Math.round(bw * 0.22), by - bh - Math.round(7 * scale), 2, 1, '#ffd166');
      // Estela mínima.
      if (i % 2 === 0) {
        ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 1.2 + i);
        rect(bx - Math.round(bw * 0.55), by + 3, Math.round(bw * 0.2), 1, '#e6faf2');
        ctx.globalAlpha = 1;
      }
    }

    /* Farolitos del malecón encendidos */
    for (let i = 0; i < layout.walkway.length; i += 1) {
      const p = layout.walkway[i]!;
      const lx = p.x * W + W * 0.02;
      const ly = p.y * H - 6;
      const pulse = 0.55 + 0.45 * Math.sin(t * 1.5 + i * 1.4);
      ctx.globalAlpha = 0.16 + pulse * 0.14;
      rect(lx - 2, ly - 2, 5, 5, '#ffd27a');
      ctx.globalAlpha = 0.85 + pulse * 0.15;
      rect(lx, ly, 1, 1, '#fff4cf');
      ctx.globalAlpha = 1;
    }

    /* Mariana en el malecón */
    if (this.avatar) {
      const mx = layout.mariana.x;
      const my = layout.mariana.y + Math.round(Math.sin(t * 1.6) * 0.6);
      const scale = layout.narrow ? 0.9 : 1;
      drawMariana(ctx, mx, my, this.avatar, { scale });
    }

    /* Detalles que se encienden al visitar cada rincón */
    if (this.visited.has('malecon')) {
      // Papelitos de colores entre las casas.
      const cols = ['#e07a5f', '#ffd166', '#5cb8c4', '#f4e4c8', '#f08a8a'];
      for (let i = 0; i < 12; i += 1) {
        const tt = i / 11;
        const ax = W * (layout.narrow ? 0.06 : 0.05);
        const bx = W * (layout.narrow ? 0.44 : 0.31);
        const cx = ax + (bx - ax) * tt;
        const cy = H * (layout.narrow ? 0.44 : 0.46) + Math.sin(tt * Math.PI) * H * 0.04;
        const sway = Math.sin(t * 1.4 + i * 0.9) * 1;
        rect(cx, cy + sway, 2, 2, cols[i % cols.length]!);
      }
    }
    if (this.visited.has('playa')) {
      // Carpa de playa y estrella de mar.
      const ux = Math.round(W * (layout.narrow ? 0.68 : 0.7));
      const uy = Math.round(H * 0.83);
      rect(ux, uy - 12, 1, 12, '#5a4030');
      rect(ux - 7, uy - 14, 15, 2, '#e07a5f');
      rect(ux - 5, uy - 16, 11, 2, '#f08a72');
      rect(ux - 2, uy - 18, 5, 2, '#ffd166');
      rect(ux - 7, uy - 14, 15, 1, '#ffe6c8');
      // Estrella de mar pixel.
      const sx = Math.round(W * (layout.narrow ? 0.46 : 0.53));
      const sy = Math.round(H * 0.93);
      rect(sx - 1, sy - 2, 3, 5, '#f08a5c');
      rect(sx - 2, sy - 1, 5, 3, '#f08a5c');
      rect(sx, sy, 1, 1, '#ffd166');
    }
    if (this.visited.has('cerros')) {
      // Banderín en el mirador del cerro.
      const fx = Math.round(W * (layout.narrow ? 0.86 : 0.9));
      const fy = Math.round(H * (layout.narrow ? 0.26 : 0.28));
      rect(fx, fy - 12, 1, 14, '#4a3426');
      const wave = Math.round(Math.sin(t * 3) * 1);
      rect(fx + 1, fy - 12 + wave, 6, 3, '#ffd166');
      rect(fx + 1, fy - 9 + wave, 6, 1, '#e07a5f');
      rect(fx + 2, fy - 11 + wave, 2, 1, '#fff4c8');
    }

    /* Pajaritos lejanos */
    for (let i = 0; i < 3; i += 1) {
      const bx = ((hash2(i, 41) * W + t * (4 + i * 1.5)) % (W + 20)) - 10;
      const by = H * (0.18 + i * 0.06) + Math.sin(t * 0.9 + i) * 3;
      const flap = Math.sin(t * 6 + i * 2) > 0 ? 1 : 0;
      ctx.globalAlpha = 0.5;
      rect(bx - 2, by + flap, 2, 1, '#2a3a44');
      rect(bx, by, 1, 1, '#2a3a44');
      rect(bx + 1, by + flap, 2, 1, '#2a3a44');
    }
    ctx.globalAlpha = 1;

    /* Calidez de tarde muy suave */
    ctx.fillStyle = 'rgba(255, 176, 96, 0.05)';
    ctx.fillRect(0, 0, W, H);

    /* Viñeta */
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.max(W, H) * 0.74);
    vig.addColorStop(0, 'rgba(8, 16, 24, 0)');
    vig.addColorStop(1, 'rgba(8, 16, 24, 0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

  }
}
