/**
 * El lago de noche: casita azul palafítica, puente de madera con luces,
 * muelle, fuente y un árbol grande en la ribera del campus, con los cerros
 * al fondo y el reflejo de la luna sobre el agua. Todo pixel-art procedural.
 */

import { bayerAt, hash2, valueNoise } from '../scenes/lakePaint';
import { seededRandom } from '../scenes/palette';
import { LAKE_SPOT_IDS, type LakeSpotId } from '../story/state';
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

const SKY = ['#030712', '#061023', '#0b1932', '#122948', '#1b3a5e', '#284f72', '#3a6480'].map(hexToRgb);
const WATER = ['#040c17', '#071624', '#0a2032', '#0d2c43', '#113b56', '#174d69', '#20617b'].map(hexToRgb);
const HILLS = ['#081221', '#0d1c31', '#14283f', '#1c3550'].map(hexToRgb);
const MOON_COL = '#fff2cc';
const MOON_MID = '#f4d79c';
const MOON_EDGE = '#d9b377';
const WARM = ['#ffd27a', '#ffb85c', '#ffe6ae', '#ff9d58'] as const;

interface NightLayout {
  readonly narrow: boolean;
  readonly horizonY: number;
  readonly waterTopY: number;
  readonly moonX: number;
  readonly moonY: number;
  readonly moonR: number;
  readonly houseX: number;
  readonly houseBaseY: number;
  readonly houseW: number;
  readonly houseH: number;
  readonly bridgeX0: number;
  readonly bridgeX1: number;
  readonly bridgeY: number;
  readonly bankLeftX: number;
  readonly bankTopY: number;
  readonly fountainX: number;
  readonly fountainBaseY: number;
  readonly treeX: number;
  readonly treeBaseY: number;
  readonly treeH: number;
  readonly dockX: number;
  readonly dockY: number;
  /** Posición normalizada (0..1) de cada destello para la capa DOM. */
  readonly hotspots: Readonly<Record<LakeSpotId, { x: number; y: number }>>;
}

function createLayout(W: number, H: number): NightLayout {
  const narrow = W / H < 0.92;
  if (narrow) {
    const horizonY = Math.round(H * 0.3);
    const houseW = Math.round(Math.max(26, W * 0.24));
    const houseH = Math.round(houseW * 0.72);
    const houseX = Math.round(W * 0.26);
    const houseBaseY = Math.round(H * 0.49);
    const bridgeX0 = houseX + Math.round(houseW * 0.42);
    const bridgeX1 = Math.round(W * 0.6);
    const bridgeY = Math.round(H * 0.505);
    const bankLeftX = Math.round(W * 0.55);
    const bankTopY = Math.round(H * 0.535);
    const fountainX = Math.round(W * 0.74);
    const fountainBaseY = Math.round(H * 0.585);
    const treeX = Math.round(W * 0.87);
    const treeBaseY = Math.round(H * 0.55);
    const treeH = Math.round(H * 0.2);
    const dockX = Math.round(W * 0.3);
    const dockY = Math.round(H * 0.72);
    return {
      narrow: true,
      horizonY,
      waterTopY: horizonY,
      moonX: Math.round(W * 0.76),
      moonY: Math.round(H * 0.095),
      moonR: Math.max(4, Math.round(W * 0.045)),
      houseX,
      houseBaseY,
      houseW,
      houseH,
      bridgeX0,
      bridgeX1,
      bridgeY,
      bankLeftX,
      bankTopY,
      fountainX,
      fountainBaseY,
      treeX,
      treeBaseY,
      treeH,
      dockX,
      dockY,
      hotspots: {
        casita: { x: houseX / W, y: (houseBaseY - houseH * 0.55) / H },
        puente: { x: (bridgeX0 + bridgeX1) / 2 / W, y: (bridgeY - H * 0.03) / H },
        fuente: { x: fountainX / W, y: (fountainBaseY - H * 0.075) / H },
        arbol: { x: treeX / W, y: (treeBaseY - treeH * 0.6) / H },
      },
    };
  }

  const horizonY = Math.round(H * 0.4);
  const houseW = Math.round(Math.max(26, Math.min(70, W * 0.14)));
  const houseH = Math.round(houseW * 0.64);
  const houseX = Math.round(W * 0.19);
  const houseBaseY = Math.round(H * 0.565);
  const bridgeX0 = houseX + Math.round(houseW * 0.45);
  const bridgeX1 = Math.round(W * 0.47);
  const bridgeY = Math.round(H * 0.595);
  const bankLeftX = Math.round(W * 0.435);
  const bankTopY = Math.round(H * 0.665);
  const fountainX = Math.round(W * 0.635);
  const fountainBaseY = Math.round(H * 0.648);
  const treeX = Math.round(W * 0.86);
  const treeBaseY = Math.round(H * 0.665);
  const treeH = Math.round(H * 0.32);
  const dockX = Math.round(W * 0.49);
  const dockY = Math.round(H * 0.7);
  return {
    narrow: false,
    horizonY,
    waterTopY: horizonY,
    moonX: Math.round(W * 0.79),
    moonY: Math.round(H * 0.15),
    moonR: Math.max(5, Math.round(W * 0.032)),
    houseX,
    houseBaseY,
    houseW,
    houseH,
    bridgeX0,
    bridgeX1,
    bridgeY,
    bankLeftX,
    bankTopY,
    fountainX,
    fountainBaseY,
    treeX,
    treeBaseY,
    treeH,
    dockX,
    dockY,
    hotspots: {
      casita: { x: houseX / W, y: (houseBaseY - houseH * 0.6) / H },
      puente: { x: (bridgeX0 + bridgeX1) / 2 / W, y: (bridgeY - H * 0.045) / H },
      fuente: { x: fountainX / W, y: (fountainBaseY - H * 0.085) / H },
      arbol: { x: treeX / W, y: (treeBaseY - treeH * 0.55) / H },
    },
  };
}

function bankTopAt(layout: NightLayout, x: number): number | null {
  if (x < layout.bankLeftX) return null;
  const wobble = Math.round(Math.sin(x * 0.09) * 1.2);
  return layout.bankTopY + wobble;
}

function paintBackdrop(W: number, H: number, layout: NightLayout): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen(W, H);
  const image = ctx.createImageData(W, H);
  const data = image.data;

  const ridgeAt = (x: number): number => {
    const nx = x / W;
    const ridge =
      Math.exp(-Math.pow((nx - 0.14) / 0.16, 2)) * 0.11 +
      Math.exp(-Math.pow((nx - 0.5) / 0.22, 2)) * 0.055 +
      Math.exp(-Math.pow((nx - 0.94) / 0.13, 2)) * 0.12;
    const rough = (valueNoise(nx * 26 + 2.1, 4.4) - 0.5) * 0.014;
    return Math.round(layout.horizonY - (ridge + rough) * H);
  };
  const farForestY = (x: number): number => {
    const nx = x / W;
    const crown = valueNoise(nx * 46 + 5.3, 1.8) * 0.012 + (hash2(x * 7, 31) - 0.5) * 0.012;
    return Math.round(layout.horizonY - H * 0.03 - crown * H);
  };

  const moonDx = layout.moonX;
  const moonDy = layout.moonY;
  const halo = layout.moonR * 6.5;

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const b = bayerAt(x, y);
      let color: RGB;
      if (y < layout.horizonY) {
        const ny = y / Math.max(1, layout.horizonY - 1);
        const t = Math.pow(ny, 1.25);
        color = rampColor(SKY, t, b, 0.85);
        // Brillo cálido de la ciudad sobre el horizonte.
        const warm = smoothstep(0.72, 1, ny) * (0.16 + 0.1 * valueNoise(x * 0.03, 9.2));
        color = mixRgb(color, [56, 82, 112], warm);
        // Halo de luna.
        const d = Math.hypot(x - moonDx, y - moonDy);
        if (d < halo) {
          const g = Math.pow(1 - d / halo, 2.4) * 0.5;
          color = mixRgb(color, [126, 150, 184], g);
        }
        // Cerros lejanos.
        const ridgeY = ridgeAt(x);
        if (y >= ridgeY) {
          const k = clamp01((y - ridgeY) / Math.max(1, layout.horizonY - ridgeY));
          color = rampColor(HILLS, 0.15 + k * 0.7, b, 0.6);
          // Línea de luces del campus/hogares en la base de los cerros.
          if (y > layout.horizonY - 3 && hash2(x, 417) < 0.055 && ridgeY < layout.horizonY - 1) {
            const pick: RGB = hash2(x, 91) < 0.5 ? [255, 210, 122] : [255, 168, 92];
            color = pick;
          }
        } else if (y >= farForestY(x)) {
          const k = (y - farForestY(x)) / Math.max(1, layout.horizonY - farForestY(x));
          color = rampColor(HILLS, 0.4 + k * 0.5, b, 0.7);
          if (hash2(x * 3, 71) < 0.035) color = [255, 202, 118];
        }
      } else {
        const ny = (y - layout.horizonY) / Math.max(1, H - layout.horizonY);
        color = rampColor(WATER, Math.pow(ny, 0.82), b, 0.92);
        // Franja clara pegada a la orilla lejana.
        if (ny < 0.06) {
          const glint = (0.35 - ny * 4) * 0.5 + hash2(x, y * 5) * 0.18;
          color = mixRgb(color, [72, 116, 146], Math.max(0, glint));
        }
        // Reflejo cálido de las luces del fondo.
        const rn = (valueNoise(x * 0.045, y * 0.3 + 4) - 0.5) * 0.25;
        const band = Math.exp(-Math.pow((x - W * 0.5) / (W * 0.36), 2));
        if (ny < 0.28 && band > 0.2) {
          const lw = smoothstep(0, 1, 1 - ny / 0.28) * band * 0.38 + rn * 0.2;
          color = mixRgb(color, [255, 186, 108], clamp01(lw));
        }
        // Orilla / ribera del campus (derecha).
        const bt = bankTopAt(layout, x);
        if (bt !== null && y >= bt) {
          const depth = y - bt;
          const bankH = Math.max(4, Math.round(H * 0.055));
          if (depth < bankH) {
            const edge = depth === 0 ? 1 : 1 - depth / bankH;
            const base: RGB = depth < 2 ? [28, 56, 72] : [14, 28, 38];
            const lit: RGB = depth < 2 ? [56, 92, 96] : [22, 46, 44];
            color = mixRgb(base, lit, edge * 0.55 + (hash2(x, y) - 0.5) * 0.2);
            if (depth >= 3 && hash2(x * 5, y * 3) < 0.05) color = [30, 64, 54];
          } else {
            const nn = (y - layout.horizonY) / Math.max(1, H - layout.horizonY);
            color = rampColor(WATER, Math.pow(nn, 0.82), b, 0.92);
            color = mixRgb(color, [6, 16, 26], 0.25);
          }
        }
      }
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
  const blob = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color: string,
    seed: number,
  ): void => {
    ctx.fillStyle = color;
    const x0 = Math.round(cx - rx);
    const x1 = Math.round(cx + rx);
    for (let x = x0; x <= x1; x += 1) {
      const nx = (x - cx) / rx;
      const edge = Math.sqrt(Math.max(0, 1 - nx * nx));
      const jitter = (hash2(x + seed, seed * 3) - 0.5) * ry * 0.55;
      const half = Math.max(1, Math.round(ry * edge + jitter));
      ctx.fillRect(x, Math.round(cy - half), 1, half * 2);
    }
  };

  // Luna.
  drawMoon(ctx, layout);

  // Árbol grande: tronco, ramas y copa por capas.
  drawTree(ctx, layout, blob, rect);

  // Ribera: baranda baja, farolitos y edificios del campus.
  drawBankDetails(ctx, W, H, layout, rect);

  // Fuente: pileta de piedra.
  drawFountainBase(ctx, layout, rect);

  // Muelle de madera.
  drawDock(ctx, layout, rect);

  // Puente de madera.
  drawBridge(ctx, layout, rect);

  // Casita azul palafítica.
  drawHouse(ctx, layout, rect);

  // Primer plano: nenúfares y juncos en las esquinas inferiores.
  drawForeground(ctx, W, H, layout, blob, rect);

  // Veladura nocturna suave para unificar la paleta.
  ctx.fillStyle = 'rgba(5, 12, 26, 0.1)';
  ctx.fillRect(0, 0, W, H);

  return canvas;
}

function drawMoon(ctx: CanvasRenderingContext2D, layout: NightLayout): void {
  const r = layout.moonR;
  const cx = layout.moonX;
  const cy = layout.moonY;
  ctx.fillStyle = 'rgba(196, 214, 238, 0.12)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = MOON_EDGE;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = MOON_MID;
  ctx.beginPath();
  ctx.arc(cx - r * 0.12, cy - r * 0.12, r * 0.86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = MOON_COL;
  ctx.beginPath();
  ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  // Cráteres mínimos en píxeles.
  ctx.fillStyle = 'rgba(196, 166, 120, 0.5)';
  ctx.fillRect(Math.round(cx - r * 0.1), Math.round(cy + r * 0.25), Math.max(1, Math.round(r * 0.3)), Math.max(1, Math.round(r * 0.22)));
  ctx.fillRect(Math.round(cx + r * 0.28), Math.round(cy - r * 0.2), Math.max(1, Math.round(r * 0.2)), Math.max(1, Math.round(r * 0.2)));
}

function drawTree(
  _ctx: CanvasRenderingContext2D,
  layout: NightLayout,
  blob: (cx: number, cy: number, rx: number, ry: number, color: string, seed: number) => void,
  rect: (x: number, y: number, w: number, h: number, color: string) => void,
): void {
  const tx = layout.treeX;
  const base = layout.treeBaseY;
  const th = layout.treeH;
  const trunkW = Math.max(3, Math.round(layout.houseW * 0.1));
  // Tronco y raíces.
  rect(tx - trunkW / 2, base - th * 0.52, trunkW, th * 0.52, '#2b1d17');
  rect(tx - trunkW / 2, base - th * 0.52, Math.max(1, trunkW * 0.34), th * 0.52, '#463022');
  rect(tx - trunkW / 2 - 2, base - 2, trunkW + 4, 2, '#221713');
  rect(tx - trunkW * 0.2, base - th * 0.52, 1, th * 0.5, '#5c402c');
  // Ramas.
  const branch = (x0: number, y0: number, x1: number, y1: number, w: number): void => {
    const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y1)));
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      rect(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w, w, '#2b1d17');
    }
  };
  branch(tx, base - th * 0.42, tx - th * 0.26, base - th * 0.66, Math.max(1, trunkW * 0.42));
  branch(tx, base - th * 0.45, tx + th * 0.24, base - th * 0.7, Math.max(1, trunkW * 0.42));
  // Copa: masas oscuras, medias y luces frías.
  const cx = tx;
  const cy = base - th * 0.74;
  blob(cx - th * 0.2, cy + th * 0.05, th * 0.27, th * 0.2, '#0a2124', 11);
  blob(cx + th * 0.22, cy + th * 0.02, th * 0.26, th * 0.21, '#0a2124', 23);
  blob(cx, cy - th * 0.06, th * 0.34, th * 0.24, '#0d2b2c', 37);
  blob(cx - th * 0.1, cy + th * 0.02, th * 0.26, th * 0.2, '#123c37', 41);
  blob(cx + th * 0.12, cy - th * 0.03, th * 0.22, th * 0.17, '#175046', 53);
  blob(cx - th * 0.24, cy - th * 0.04, th * 0.15, th * 0.12, '#1d6352', 67);
  blob(cx + th * 0.04, cy - th * 0.14, th * 0.17, th * 0.11, '#226f58', 71);
  // Hojas sueltas / destellos de luz entre la copa.
  const rng = seededRandom(0x7ee);
  for (let i = 0; i < 16; i += 1) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng());
    const x = Math.round(cx + Math.cos(a) * th * 0.3 * d);
    const y = Math.round(cy + Math.sin(a) * th * 0.2 * d);
    rect(x, y, 1, 1, i % 3 === 0 ? '#3b8a6a' : '#245c52');
  }
}

function drawHouse(
  _ctx: CanvasRenderingContext2D,
  layout: NightLayout,
  rect: (x: number, y: number, w: number, h: number, color: string) => void,
): void {
  const w = layout.houseW;
  const h = layout.houseH;
  const left = Math.round(layout.houseX - w / 2);
  const bottom = layout.houseBaseY;
  const top = bottom - h;
  // Pilotes sobre el agua.
  const legW = Math.max(1, Math.round(w * 0.06));
  for (const k of [0.08, 0.36, 0.64, 0.92]) {
    rect(left + w * k, bottom, legW, Math.round(h * 0.52), '#1b2a36');
    rect(left + w * k, bottom, Math.max(1, legW - 1), Math.round(h * 0.52), '#2c4250');
  }
  // Plataforma.
  rect(left - 3, bottom - 2, w + 6, 3, '#22323f');
  rect(left - 3, bottom - 2, w + 6, 1, '#3d5867');
  // Cuerpo azul.
  rect(left, top, w, h, '#1e4a66');
  rect(left, top, w, 2, '#2f6f8a');
  rect(left, top, 2, h, '#2d6c88');
  rect(left + w - 2, top, 2, h, '#16374e');
  // Tablas horizontales.
  for (let y = top + 4; y < bottom - 2; y += 4) {
    rect(left + 1, y, w - 2, 1, '#173c55');
  }
  // Techo a dos aguas con alero.
  const roofH = Math.round(h * 0.36);
  const roof = (row: number): void => {
    const t = row / roofH;
    const inset = Math.round((1 - t) * w * 0.42);
    const x0 = left - 5 + inset;
    const x1 = left + w + 5 - inset;
    rect(x0, top - roofH + row, x1 - x0, 1, row > roofH - 3 ? '#254b60' : '#1a3a50');
    if (row === 2 || row === roofH - 2) rect(x0, top - roofH + row, x1 - x0, 1, '#356a80');
  };
  for (let row = 0; row < roofH; row += 1) roof(row);
  rect(left - 6, top - 1, w + 12, 2, '#122b3d');
  // Ventana iluminada y puerta.
  const winW = Math.max(4, Math.round(w * 0.2));
  const winH = Math.max(4, Math.round(h * 0.3));
  const winX = left + Math.round(w * 0.16);
  const winY = top + Math.round(h * 0.22);
  rect(winX - 1, winY - 1, winW + 2, winH + 2, '#0f2838');
  rect(winX, winY, winW, winH, '#ffcf7a');
  rect(winX, winY, winW, Math.max(1, Math.floor(winH / 2)), '#ffe3a6');
  rect(winX + Math.floor(winW / 2), winY, 1, winH, '#8a5a32');
  rect(winX, winY + Math.floor(winH / 2), winW, 1, '#8a5a32');
  const doorW = Math.max(3, Math.round(w * 0.16));
  const doorH = Math.max(5, Math.round(h * 0.42));
  const doorX = left + Math.round(w * 0.6);
  rect(doorX, bottom - doorH, doorW, doorH, '#2b1d17');
  rect(doorX + 1, bottom - doorH + 1, Math.max(1, doorW - 2), doorH - 1, '#433026');
  rect(doorX + doorW - 2, bottom - Math.round(doorH * 0.5), 1, 1, '#ffd27a');
  // Farolito junto a la puerta.
  rect(doorX - 3, top + Math.round(h * 0.34), 1, 2, '#ffd27a');
  // Escalera al muelle.
  rect(left + w * 0.52, bottom, 2, Math.round(h * 0.16), '#5a4030');
}

function drawBridge(
  _ctx: CanvasRenderingContext2D,
  layout: NightLayout,
  rect: (x: number, y: number, w: number, h: number, color: string) => void,
): void {
  const x0 = layout.bridgeX0;
  const x1 = layout.bridgeX1;
  const y = layout.bridgeY;
  const span = x1 - x0;
  // Arco suave del tablero.
  for (let x = x0; x <= x1; x += 1) {
    const t = (x - x0) / Math.max(1, span);
    const arch = Math.round(Math.sin(t * Math.PI) * 3);
    const yy = y - arch;
    rect(x, yy, 1, 2, '#5d4331');
    rect(x, yy, 1, 1, '#8a6546');
    rect(x, yy + 3, 1, 1, '#33261d');
  }
  // Postes y baranda.
  const posts = Math.max(3, Math.round(span / 14));
  for (let i = 0; i <= posts; i += 1) {
    const t = i / posts;
    const px = x0 + span * t;
    const arch = Math.round(Math.sin(t * Math.PI) * 3);
    rect(px, y - arch - 5, 1, 6, '#4a3426');
    rect(px, y - arch - 6, 1, 1, '#ffd27a');
  }
  for (let x = x0; x <= x1; x += 1) {
    const t = (x - x0) / Math.max(1, span);
    const arch = Math.round(Math.sin(t * Math.PI) * 3);
    if (x % 3 !== 0) rect(x, y - arch - 3, 1, 1, '#8a6546');
  }
}

function drawDock(
  _ctx: CanvasRenderingContext2D,
  layout: NightLayout,
  rect: (x: number, y: number, w: number, h: number, color: string) => void,
): void {
  const w = Math.max(14, Math.round(layout.houseW * 0.62));
  const x = layout.dockX;
  const y = layout.dockY;
  for (let i = 0; i < w; i += 3) {
    rect(x + i, y, 2, 2, '#6b4c37');
    rect(x + i, y, 2, 1, '#9a7150');
  }
  for (const k of [0.06, 0.5, 0.94]) {
    const px = x + w * k;
    rect(px, y - 4, 1, 10, '#3a2a20');
    rect(px, y - 5, 1, 1, '#ffd27a');
  }
  // Bote pequeño atado al muelle.
  const bx = x + Math.round(w * 0.2);
  const by = y + 7;
  rect(bx, by, Math.round(w * 0.45), 2, '#3a7f9c');
  rect(bx + 1, by - 1, Math.round(w * 0.45) - 2, 1, '#5ca8b8');
  rect(bx + 2, by - 2, Math.round(w * 0.3), 1, '#28445c');
}

function drawFountainBase(
  _ctx: CanvasRenderingContext2D,
  layout: NightLayout,
  rect: (x: number, y: number, w: number, h: number, color: string) => void,
): void {
  const fx = layout.fountainX;
  const fy = layout.fountainBaseY;
  const r = Math.max(6, Math.round(layout.houseW * 0.24));
  // Pileta ovalada.
  for (let row = -Math.round(r * 0.34); row <= Math.round(r * 0.34); row += 1) {
    const half = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow(row / (r * 0.42), 2))) * r);
    rect(fx - half, fy + row, half * 2, 1, row < 0 ? '#6e8298' : '#3e5068');
    if (row === -Math.round(r * 0.34)) rect(fx - half + 1, fy + row, half * 2 - 2, 1, '#9db2c4');
  }
  // Agua interior.
  const water = (): void => {
    rect(fx - r + 2, fy - Math.round(r * 0.12), (r - 2) * 2, Math.max(2, Math.round(r * 0.24)), '#2a7f9c');
    rect(fx - r + 3, fy - Math.round(r * 0.2), (r - 3) * 2, Math.max(1, Math.round(r * 0.16)), '#5cb8c4');
  };
  water();
  // Columna central.
  rect(fx - 1, fy - Math.round(r * 0.62), 3, Math.round(r * 0.44), '#8798a8');
  rect(fx - 2, fy - Math.round(r * 0.66), 5, 2, '#b6c5d0');
  rect(fx - 2, fy - Math.round(r * 0.44), 5, 1, '#5a6b80');
}

function drawBankDetails(
  _ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  layout: NightLayout,
  rect: (x: number, y: number, w: number, h: number, color: string) => void,
): void {
  void H;
  const left = layout.bankLeftX;
  // Edificios bajos del campus al fondo de la ribera.
  const buildings: Array<[number, number, number, number]> = [
    [0.5, 0.035, 0.028, 0.062],
    [0.535, 0.045, 0.022, 0.075],
    [0.69, 0.025, 0.034, 0.052],
    [0.735, 0.04, 0.03, 0.07],
    [0.775, 0.03, 0.022, 0.05],
  ];
  for (const [nx, nw, nh, drop] of buildings) {
    const x = Math.round(W * nx);
    const w = Math.round(W * nw);
    const h = Math.round(H * nh);
    const top = Math.round(layout.bankTopY - H * drop);
    if (x + w > W) continue;
    rect(x, top, w, h, '#0d1b2b');
    rect(x, top, w, 1, '#1e3350');
    rect(x + w - 1, top, 1, h, '#081320');
    // Techo inclinado mínimo.
    rect(x - 1, top - 1, w + 2, 1, '#122740');
    // Ventanas (algunas se iluminan en draw()).
    for (let wy = top + 3; wy < top + h - 2; wy += 4) {
      for (let wx = x + 2; wx < x + w - 2; wx += 4) {
        rect(wx, wy, 1, 2, '#1a2c40');
      }
    }
  }
  // Baranda de la ribera.
  const startX = Math.max(left, Math.round(W * 0.48));
  for (let x = startX; x < W - 4; x += 1) {
    const bt = bankTopAt(layout, x);
    if (bt === null) continue;
    if (x % 5 === 0) {
      rect(x, bt - 4, 1, 4, '#263c4a');
      rect(x, bt - 5, 1, 1, '#42606c');
    } else {
      rect(x, bt - 3, 1, 1, '#314c5a');
    }
  }
  // Farolitos del paseo.
  for (const k of [0.52, 0.585, 0.71, 0.9]) {
    const lx = Math.round(W * k);
    const bt = bankTopAt(layout, lx);
    if (bt === null) continue;
    rect(lx, bt - 11, 1, 11, '#1c2e3a');
    rect(lx - 1, bt - 13, 3, 3, '#ffd27a');
    rect(lx, bt - 12, 1, 1, '#fff4cf');
  }
}

function drawForeground(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  layout: NightLayout,
  blob: (cx: number, cy: number, rx: number, ry: number, color: string, seed: number) => void,
  rect: (x: number, y: number, w: number, h: number, color: string) => void,
): void {
  // Juncos en la esquina inferior izquierda.
  const rng = seededRandom(0x51a);
  const reedCount = Math.round(W * 0.05) + 5;
  for (let i = 0; i < reedCount; i += 1) {
    const x = Math.round(rng() * W * 0.16);
    const h = Math.round(H * (0.07 + rng() * 0.11));
    const baseY = H + 2;
    const sway = Math.round((rng() - 0.5) * 5);
    for (let j = 0; j < h; j += 1) {
      const t = j / h;
      rect(x + Math.round(sway * t * t), baseY - j, 1, 1, j > h - 4 ? '#3b5a52' : j % 4 === 0 ? '#173b3a' : '#0f2c2c');
    }
  }
  // Nenúfares.
  const pads: Array<[number, number, number]> = [
    [0.06, 0.88, 7],
    [0.12, 0.93, 5],
    [0.28, 0.9, 6],
    [0.95, 0.92, 8],
    [0.9, 0.96, 5],
  ];
  for (const [nx, ny, r] of pads) {
    const px = Math.round(W * nx);
    const py = Math.round(H * ny);
    const rr = Math.max(3, Math.round((r * W) / 360));
    blob(px, py, rr, Math.max(1, Math.round(rr * 0.4)), '#0d2a2c', px + py);
    blob(px - 1, py - 1, Math.max(1, rr - 1), Math.max(1, Math.round(rr * 0.24)), '#18423c', px);
    if ((px + py) % 3 === 0) rect(px, py - 1, 1, 1, '#f4b8c0');
  }
  // Roca inferior derecha (marco).
  const rx = Math.round(W * 0.93);
  const ry = Math.round(H * 0.98);
  blob(rx, ry, Math.round(W * 0.07), Math.round(H * 0.045), '#0a1622', 5);
  blob(rx - 2, ry - 2, Math.round(W * 0.05), Math.round(H * 0.025), '#132638', 9);
  void layout;
  void ctx;
}

export class NightLakeScene extends PixelScene {
  private bg: HTMLCanvasElement | null = null;
  private layoutCache: NightLayout | null = null;
  private readonly found: Set<string> = new Set();
  private calm = false;

  private get layout(): NightLayout {
    if (!this.layoutCache) this.layoutCache = createLayout(this.W, this.H);
    return this.layoutCache;
  }

  setFound(spots: readonly string[]): void {
    const next = new Set(spots);
    if (next.size === this.found.size && [...next].every((s) => this.found.has(s))) return;
    this.found.clear();
    for (const id of next) this.found.add(id);
    this.refresh();
  }

  setCalm(calm: boolean): void {
    if (this.calm === calm) return;
    this.calm = calm;
    this.refresh();
  }

  /** Posiciones normalizadas para colocar los botones de destello encima. */
  getSpotPositions(): Readonly<Record<LakeSpotId, { x: number; y: number }>> {
    if (this.W <= 1) this.resize();
    return this.layout.hotspots;
  }

  protected override onResize(): void {
    this.layoutCache = createLayout(this.W, this.H);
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
    const calmK = this.calm ? 1 : 0;
    const calmCur = calmK;

    const rect = (x: number, y: number, w: number, h: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    };

    /* Estrellas titilantes */
    const starCount = Math.round(W * 0.24);
    for (let i = 0; i < starCount; i += 1) {
      const sx = Math.floor(hash2(i * 13 + 1, 7) * W);
      const sy = Math.floor(hash2(i * 7 + 3, 17) * layout.horizonY * 0.86);
      if (Math.hypot(sx - layout.moonX, sy - layout.moonY) < layout.moonR * 3.2) continue;
      const h = hash2(i, 23);
      const tw = 0.45 + 0.55 * Math.sin(t * (0.7 + h * 1.6) + i * 1.9);
      if (tw < 0.32) continue;
      const alpha = 0.35 + tw * 0.6;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = h > 0.82 ? '#ffe2a8' : h > 0.6 ? '#bcd4f2' : '#f6efe2';
      ctx.fillRect(sx, sy, 1, 1);
      if (h > 0.93 && tw > 0.8) {
        ctx.fillRect(sx - 1, sy, 3, 1);
        ctx.fillRect(sx, sy - 1, 1, 3);
      }
    }
    ctx.globalAlpha = 1;

    /* Ventanas del campus encendidas */
    const buildings: Array<[number, number, number, number]> = [
      [0.5, 0.035, 0.028, 0.062],
      [0.535, 0.045, 0.022, 0.075],
      [0.69, 0.025, 0.034, 0.052],
      [0.735, 0.04, 0.03, 0.07],
      [0.775, 0.03, 0.022, 0.05],
    ];
    for (let bi = 0; bi < buildings.length; bi += 1) {
      const [nx, nw, nh, drop] = buildings[bi]!;
      const bx = Math.round(W * nx);
      const bw = Math.round(W * nw);
      const bh = Math.round(H * nh);
      const top = Math.round(layout.bankTopY - H * drop);
      if (bx + bw > W) continue;
      let wi = 0;
      for (let wy = top + 3; wy < top + bh - 2; wy += 4) {
        for (let wx = bx + 2; wx < bx + bw - 2; wx += 4) {
          wi += 1;
          const seed = bi * 53 + wi * 17;
          if (hash2(seed, 3) > 0.52) {
            const pulse = 0.78 + 0.22 * Math.sin(t * (0.4 + hash2(seed, 5) * 0.9) + seed);
            ctx.globalAlpha = pulse;
            rect(wx, wy, 1, 2, hash2(seed, 8) > 0.3 ? '#ffd27a' : '#ffb45c');
          }
        }
      }
    }
    ctx.globalAlpha = 1;

    /* Luces del puente */
    const span = layout.bridgeX1 - layout.bridgeX0;
    const posts = Math.max(3, Math.round(span / 14));
    for (let i = 0; i <= posts; i += 1) {
      const tt = i / posts;
      const px = layout.bridgeX0 + span * tt;
      const arch = Math.round(Math.sin(tt * Math.PI) * 3);
      const py = layout.bridgeY - arch - 6;
      const pulse = 0.72 + 0.28 * Math.sin(t * 1.4 + i * 1.3);
      ctx.globalAlpha = 0.22 * pulse;
      ctx.fillStyle = '#ffcf7a';
      ctx.fillRect(Math.round(px) - 2, py - 2, 5, 5);
      ctx.globalAlpha = pulse;
      rect(px, py, 1, 1, i % 2 === 0 ? '#ffe6ae' : '#ffb85c');
    }
    ctx.globalAlpha = 1;

    /* Ventana de la casita y guirnalda */
    const hx = layout.houseX;
    const hb = layout.houseBaseY;
    const hw = layout.houseW;
    const hh = layout.houseH;
    const flick = 0.86 + 0.14 * Math.sin(t * 1.9) * Math.sin(t * 0.7 + 1);
    ctx.globalAlpha = 0.16 * flick;
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(Math.round(hx - hw * 0.34) - 3, Math.round(hb - hh * 0.82) - 3, Math.round(hw * 0.2) + 6, Math.round(hh * 0.3) + 6);
    ctx.globalAlpha = 1;
    // Farolillos de la casita.
    for (let i = 0; i < 5; i += 1) {
      const lx = hx - hw * 0.42 + i * hw * 0.2;
      const ly = hb - hh * 1.02 + Math.round(Math.sin(i * 1.6) * 1.2);
      const p = 0.6 + 0.4 * Math.sin(t * 1.6 + i * 1.2);
      ctx.globalAlpha = p;
      rect(lx, ly, 1, 1, WARM[i % WARM.length]!);
    }
    ctx.globalAlpha = 1;

    /* Luces del árbol */
    const treeLights = 9;
    for (let i = 0; i < treeLights; i += 1) {
      const a = hash2(i * 7, 13) * Math.PI * 2;
      const d = 0.12 + hash2(i * 3, 29) * 0.24;
      const lx = layout.treeX + Math.cos(a) * layout.treeH * d;
      const ly = layout.treeBaseY - layout.treeH * (0.58 + Math.sin(a) * 0.24);
      const p = 0.5 + 0.5 * Math.sin(t * (0.8 + hash2(i, 5)) + i * 2.1);
      ctx.globalAlpha = 0.2 + p * 0.25;
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(Math.round(lx) - 1, Math.round(ly) - 1, 3, 3);
      ctx.globalAlpha = 0.6 + p * 0.4;
      rect(lx, ly, 1, 1, '#ffe9b8');
    }
    ctx.globalAlpha = 1;

    /* Fuente: agua y chorros */
    const fx = layout.fountainX;
    const fy = layout.fountainBaseY;
    const fr = Math.max(6, Math.round(layout.houseW * 0.24));
    const jetBase = fy - Math.round(fr * 0.64);
    const jetH = Math.round(fr * 1.05);
    for (let i = 0; i < 7; i += 1) {
      const phase = (t * 0.9 + i * 0.37) % 1;
      const off = (i - 3) * 2.1;
      const spread = off * (0.35 + phase * 0.9);
      const x = fx + spread + Math.round(Math.sin(t * 2.2 + i) * 1.2);
      const y = jetBase - Math.round(Math.sin(phase * Math.PI) * (jetH - Math.abs(i - 3) * 2));
      rect(x, y, 1, 1, phase < 0.55 ? '#d8f5fa' : '#8fd4e8');
    }
    rect(fx, jetBase - Math.round(jetH * 0.5), 1, Math.round(jetH * 0.5), '#b9ebf2');
    // Ondas en la pileta.
    for (let i = 0; i < 3; i += 1) {
      const w = Math.round((fr - 3) * 2 * (0.3 + 0.2 * i));
      const yy = fy - Math.round(fr * 0.14) + i * 2;
      const shift = Math.round(Math.sin(t * 1.6 + i) * 1.5);
      ctx.globalAlpha = 0.55 - i * 0.12;
      rect(fx - w / 2 + shift, yy, w, 1, '#b9ebf2');
    }
    ctx.globalAlpha = 1;

    /* Reflejo de la luna en el agua */
    const waterH = H - layout.horizonY;
    const moonColW = Math.max(5, Math.round(layout.moonR * 3.4));
    const shimmerAmt = calmCur ? 0.6 : 1;
    for (let row = 0; row < Math.round(waterH * 0.72); row += 1) {
      const ny = row / Math.max(1, waterH);
      const y = layout.horizonY + row;
      if (y >= H) break;
      const width = moonColW * (0.32 + ny * 1.55);
      const seg = 3 + Math.floor(hash2(row * 5, 11) * 6);
      const drift = Math.sin(t * (0.7 + calmCur * -0.3) + row * 0.55) * (1 + ny * 3.5) * shimmerAmt;
      const gap = Math.sin(t * 0.9 + row * 1.3) > (calmCur ? 0.55 : 0.2);
      if (!gap) continue;
      const alpha = (0.28 + (1 - ny) * 0.42) * (0.8 + 0.2 * Math.sin(t * 1.4 + row));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ny < 0.3 ? '#fff0c4' : '#f5d494';
      const cx = layout.moonX + Math.round(drift);
      const yy = y;
      for (let s = 0; s < seg; s += 1) {
        const sx = cx - Math.round(width / 2) + Math.round((s / Math.max(1, seg - 1)) * width);
        const dashW = 1 + Math.floor(hash2(s * 13 + row, 5) * 3);
        ctx.fillRect(sx, yy, dashW, 1);
      }
    }
    ctx.globalAlpha = 1;

    /* Reflejos cálidos: casita, puente, fuente, farolitos */
    const reflect = (cx: number, topY: number, maxW: number, color: string, seed: number): void => {
      const rows = Math.max(4, Math.round((H - topY) * 0.05));
      for (let r = 0; r < rows; r += 1) {
        const y = topY + r * 2 + 1;
        if (y >= H) break;
        const w = Math.max(2, Math.round(maxW * (1 - r / (rows + 2))));
        const shift = Math.round(Math.sin(t * (1 - calmCur * 0.5) + r * 0.9 + seed) * (1.2 + r * 0.25) * (calmCur ? 0.4 : 1));
        const gap = Math.sin(t * 1.1 + r * 1.7 + seed) > (calmCur ? 0.5 : 0.1);
        if (!gap) continue;
        ctx.globalAlpha = (0.34 - r * 0.035) * (0.7 + 0.3 * Math.sin(t + r + seed));
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(cx - w / 2 + shift), y, w, 1);
      }
      ctx.globalAlpha = 1;
    };
    reflect(hx + hw * 0.05, layout.houseBaseY + 3, hw * 0.38, '#ffd27a', 1.3);
    reflect((layout.bridgeX0 + layout.bridgeX1) / 2, layout.bridgeY + 5, span * 0.3, '#ffca7a', 2.7);
    reflect(fx, layout.fountainBaseY + 5, fr * 0.9, '#9fe0ea', 3.9);
    reflect(layout.treeX, layout.treeBaseY + 4, layout.treeH * 0.2, '#8fd4b0', 4.4);
    for (const k of [0.52, 0.585, 0.71, 0.9]) {
      const lx = Math.round(W * k);
      const bt = bankTopAt(layout, lx);
      if (bt === null) continue;
      reflect(lx, bt + 5, 5, '#ffd27a', k * 10);
    }

    /* Destellos de los cuatro rincones */
    for (let i = 0; i < LAKE_SPOT_IDS.length; i += 1) {
      const id = LAKE_SPOT_IDS[i]!;
      const hs = layout.hotspots[id];
      const sx = Math.round(hs.x * W);
      const sy = Math.round(hs.y * H);
      const isFound = this.found.has(id);
      const pulse = 0.5 + 0.5 * Math.sin(t * (isFound ? 1.2 : 2.6) + i * 1.8);
      if (!isFound) {
        ctx.globalAlpha = 0.16 + pulse * 0.16;
        ctx.fillStyle = '#ffe3a0';
        ctx.fillRect(sx - 4, sy - 4, 9, 9);
        ctx.globalAlpha = 1;
        const arm = 2 + Math.round(pulse * 2);
        ctx.fillStyle = '#ffe9b8';
        ctx.fillRect(sx - arm, sy, arm * 2 + 1, 1);
        ctx.fillRect(sx, sy - arm, 1, arm * 2 + 1);
        ctx.fillRect(sx - 1, sy - 1, 3, 3);
        ctx.fillStyle = '#fff8e6';
        ctx.fillRect(sx, sy, 1, 1);
      } else {
        ctx.globalAlpha = 0.22 + pulse * 0.16;
        ctx.fillStyle = '#ffd27a';
        ctx.fillRect(sx - 3, sy - 3, 7, 7);
        ctx.globalAlpha = 0.75 + pulse * 0.25;
        ctx.fillStyle = '#ffe9b8';
        ctx.fillRect(sx - 1, sy - 1, 3, 3);
        ctx.fillStyle = '#fff8e6';
        ctx.fillRect(sx, sy, 1, 1);
      }
    }
    ctx.globalAlpha = 1;

    /* Luciérnagas cerca del árbol y la ribera */
    for (let i = 0; i < 12; i += 1) {
      const phase = hash2(i, 3) * Math.PI * 2;
      const baseX = layout.bankLeftX + hash2(i, 7) * (W - layout.bankLeftX);
      const baseY = layout.bankTopY - H * 0.02 - hash2(i, 11) * H * 0.12;
      const x = baseX + Math.sin(t * (0.4 + hash2(i, 13) * 0.5) + phase) * 7;
      const y = baseY + Math.cos(t * (0.5 + hash2(i, 17) * 0.4) + phase) * 4;
      const blink = Math.max(0, Math.sin(t * (1 + hash2(i, 19)) + phase));
      if (blink < 0.35) continue;
      ctx.globalAlpha = (blink - 0.35) * 1.2;
      rect(x, y, 1, 1, '#ffe9a8');
    }
    ctx.globalAlpha = 1;

    /* Calma: el agua se aquieta con una luz tenue horizontal */
    if (calmCur) {
      const glow = 0.06 + 0.025 * Math.sin(t * 0.8);
      ctx.globalAlpha = glow;
      ctx.fillStyle = '#ffe6b0';
      for (let y = layout.horizonY + 6; y < H; y += 6) {
        const w = Math.round(W * (0.32 + 0.25 * Math.sin((y - layout.horizonY) * 0.08)));
        ctx.fillRect(Math.round((W - w) / 2), y, w, 1);
      }
      ctx.globalAlpha = 1;
    }

    /* Viñeta oscura en los bordes para dar profundidad */
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    vig.addColorStop(0, 'rgba(3, 8, 18, 0)');
    vig.addColorStop(1, 'rgba(3, 8, 18, 0.5)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }
}
