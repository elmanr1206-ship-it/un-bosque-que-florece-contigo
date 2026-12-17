/**
 * Fondos pixel-art para los capítulos de panel (conchas y pulsera).
 * Son estáticos: se pintan una vez y se reescalan con el tamaño del lienzo
 * para no gastar batería detrás de las tarjetas.
 */

import { bayerAt, hash2, valueNoise } from '../scenes/lakePaint';
import {
  clamp01,
  hexToRgb,
  mixRgb,
  paintPixelBackground,
  rampColor,
  type RGB,
} from './surface';

export type PanelVariant = 'shells' | 'bracelet';

const SHELLS_SKY: readonly RGB[] = [
  '#1c1636',
  '#3a2350',
  '#6a3262',
  '#a84566',
  '#dd6a5e',
  '#f69a5e',
  '#ffc978',
].map(hexToRgb);

const SHELLS_SEA: readonly RGB[] = [
  '#14324c',
  '#1c4c66',
  '#2a6c80',
  '#499498',
  '#84c4b4',
  '#c8e6cf',
].map(hexToRgb);

const SHELLS_SAND: readonly RGB[] = [
  '#c6976c',
  '#dcae7e',
  '#eec696',
  '#f8dcb2',
].map(hexToRgb);

const BRACELET_SKY: readonly RGB[] = [
  '#171233',
  '#33204e',
  '#5f2e60',
  '#9a4066',
  '#d2605f',
  '#f3905c',
  '#ffc57a',
].map(hexToRgb);

const BRACELET_SEA: readonly RGB[] = [
  '#13283f',
  '#1b3d58',
  '#285a70',
  '#3f7d8a',
  '#6aa8a4',
  '#a6d0bc',
].map(hexToRgb);

function paintShells(W: number, H: number): HTMLCanvasElement {
  const horizon = Math.round(H * 0.46);
  const sunX = Math.round(W * 0.76);
  const sunY = Math.round(H * 0.36);
  const sunR = Math.max(4, Math.round(H * 0.075));
  const shoreY = Math.round(H * 0.66);

  return paintPixelBackground(W, H, (x, y, nx, ny) => {
    const b = bayerAt(x, y);
    let color: RGB;

    if (y < horizon) {
      const t = Math.pow(clamp01(ny / (horizon / H)), 1.15);
      color = rampColor(SHELLS_SKY, t, b, 0.85);
      const cloud = valueNoise(nx * 6 + 1.5, ny * 15 + 2);
      if (cloud > 0.62 && ny > 0.14 && ny < 0.4) {
        color = mixRgb(color, hexToRgb('#ffb07c'), 0.26);
      }
      const ds = Math.hypot(x - sunX, (y - sunY) * 1.1);
      if (ds < sunR * 3.8) {
        color = mixRgb(color, hexToRgb('#ffc07a'), Math.pow(1 - ds / (sunR * 3.8), 2.2) * 0.55);
      }
      if (ds < sunR) {
        color = ds < sunR * 0.58
          ? hexToRgb('#fff0c8')
          : mixRgb(hexToRgb('#ffd27a'), hexToRgb('#ff985c'), clamp01((ds - sunR * 0.58) / (sunR * 0.42)));
      }
    } else if (y < shoreY) {
      const seaT = clamp01((y - horizon) / Math.max(1, shoreY - horizon));
      color = rampColor(SHELLS_SEA, seaT, b, 0.85);
      const path =
        Math.exp(-Math.pow((x - sunX) / (W * (0.04 + seaT * 0.07)), 2)) *
        Math.exp(-Math.pow(seaT / 0.7, 2));
      if (path > 0.22) color = mixRgb(color, hexToRgb('#ffd68c'), clamp01(path * 0.8));
      const glint = Math.sin(y * 1.7 + nx * 15 + valueNoise(nx * 12, y * 0.3) * 4);
      if (glint > 0.92) color = mixRgb(color, hexToRgb('#fff0cc'), 0.4);
      // Espuma de la orilla.
      const foamLine = shoreY - 2 + Math.round(Math.sin(nx * 22) * 1.2);
      if (y >= foamLine && y < shoreY) color = mixRgb(color, hexToRgb('#f2f6ec'), 0.55);
    } else {
      const sandT = clamp01((y - shoreY) / Math.max(1, H - shoreY));
      color = rampColor(SHELLS_SAND, sandT, b, 0.75);
      if (y === shoreY || y === shoreY + 1) color = mixRgb(color, hexToRgb('#9c6e5a'), 0.45);
      const grain = hash2(x * 3 + 1, y * 5 + 2);
      if (grain > 0.93) color = mixRgb(color, hexToRgb('#fff2d4'), 0.4);
      else if (grain < 0.05) color = mixRgb(color, hexToRgb('#8a5e54'), 0.3);
    }

    // Viñeta suave para que las tarjetas respiren.
    const dx = nx - 0.5;
    const dy = ny - 0.5;
    const v = clamp01((dx * dx + dy * dy) * 0.9);
    return mixRgb(color, hexToRgb('#0b1020'), v * 0.34);
  });
}

function paintBracelet(W: number, H: number): HTMLCanvasElement {
  const horizon = Math.round(H * 0.58);
  const sunX = Math.round(W * 0.5);
  const sunY = Math.round(H * 0.5);
  const sunR = Math.max(5, Math.round(H * 0.085));

  return paintPixelBackground(W, H, (x, y, nx, ny) => {
    const b = bayerAt(x, y);
    let color: RGB;
    if (y < horizon) {
      const t = Math.pow(clamp01(ny / (horizon / H)), 1.12);
      color = rampColor(BRACELET_SKY, t, b, 0.85);
      // Estrellas tenues arriba.
      if (ny < 0.36 && hash2(x * 5 + 3, y * 7 + 1) > 0.994) {
        color = mixRgb(color, hexToRgb('#fff0d0'), 0.7);
      }
      const cloud = valueNoise(nx * 5 + 3, ny * 14 + 1);
      if (cloud > 0.64 && ny > 0.2 && ny < 0.48) {
        color = mixRgb(color, hexToRgb('#ff9f78'), 0.24);
      }
      const ds = Math.hypot(x - sunX, (y - sunY) * 1.05);
      if (ds < sunR * 4.6) {
        color = mixRgb(color, hexToRgb('#ffb46e'), Math.pow(1 - ds / (sunR * 4.6), 2.2) * 0.55);
      }
      if (ds < sunR) {
        color = ds < sunR * 0.6
          ? hexToRgb('#fff2cc')
          : mixRgb(hexToRgb('#ffd27a'), hexToRgb('#ff955c'), clamp01((ds - sunR * 0.6) / (sunR * 0.4)));
      }
    } else {
      const seaT = clamp01((y - horizon) / Math.max(1, H - horizon));
      color = rampColor(BRACELET_SEA, seaT * 0.95, b, 0.85);
      const path =
        Math.exp(-Math.pow((x - sunX) / (W * (0.05 + seaT * 0.09)), 2)) *
        Math.exp(-Math.pow(seaT / 0.62, 2));
      if (path > 0.22) color = mixRgb(color, hexToRgb('#ffd68c'), clamp01(path * 0.78));
      const glint = Math.sin(y * 1.8 + nx * 17 + valueNoise(nx * 14, y * 0.3) * 5);
      if (glint > 0.91) color = mixRgb(color, hexToRgb('#ffe9b8'), 0.4);
    }

    const dx = nx - 0.5;
    const dy = ny - 0.5;
    const v = clamp01((dx * dx + dy * dy) * 0.9);
    return mixRgb(color, hexToRgb('#0d0a1e'), v * 0.4);
  });
}

export interface PanelBackdropHandle {
  destroy(): void;
}

/** Pinta un fondo pixel-art estático que sigue el tamaño del canvas. */
export function mountPanelBackdrop(
  canvas: HTMLCanvasElement,
  variant: PanelVariant,
): PanelBackdropHandle {
  const out = canvas.getContext('2d', { alpha: false });
  let raf = 0;

  const paint = (): void => {
    raf = 0;
    if (!out) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || canvas.clientWidth || window.innerWidth);
    const cssH = Math.max(1, rect.height || canvas.clientHeight || window.innerHeight);
    const pxSize = cssW < 700 ? 2.6 : 3.6;
    const W = Math.max(120, Math.min(360, Math.round(cssW / pxSize)));
    const H = Math.max(90, Math.round((W * cssH) / cssW));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.max(1, Math.ceil((cssW * dpr) / W));
    const backW = W * scale;
    const backH = Math.round(H * scale);
    if (canvas.width !== backW || canvas.height !== backH) {
      canvas.width = backW;
      canvas.height = backH;
    }
    const low = variant === 'shells' ? paintShells(W, H) : paintBracelet(W, H);
    out.imageSmoothingEnabled = false;
    out.drawImage(low, 0, 0, W, H, 0, 0, backW, backH);
  };

  const schedule = (): void => {
    if (raf) return;
    raf = requestAnimationFrame(paint);
  };

  paint();
  window.addEventListener('resize', schedule, { passive: true });
  return {
    destroy(): void {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', schedule);
    },
  };
}
