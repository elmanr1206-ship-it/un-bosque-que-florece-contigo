import { WINTER, type LakePalette, type RGB, seasonPalette } from './lakePalettes';
import { createLakeLayout, type LakeLayout } from './lakeLayout';

/**
 * Pasada de píxeles del fondo del lago: cielo, bruma, orilla lejana, agua,
 * reflejos, ribera y tronco. Devuelve un ImageData de baja resolución; encima
 * se pintan después el follaje, las enredaderas y los detalles de la orilla.
 */

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

export function bayerAt(x: number, y: number): number {
  return ((BAYER4[((y & 3) << 2) | (x & 3)] ?? 8) + 0.5) / 16;
}

export function hash2(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) % 100003) / 100003;
}

export function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstepLocal(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Elige un color de una rampa con dithering ordenado. */
function pick(ramp: readonly RGB[], t: number, b: number, spread = 1.0): RGB {
  const last = ramp.length - 1;
  if (last <= 0) return ramp[0] ?? [0, 0, 0];
  const value = clamp01(t) * last + (b - 0.5) * spread;
  const idx = Math.max(0, Math.min(last, Math.floor(value + 0.5)));
  return ramp[idx] ?? [0, 0, 0];
}

/**
 * Luz (0 sombra … 1 sol) de la hierba de la ribera. Se usa tanto en la pasada
 * de píxeles como en las briznas y flores superpuestas.
 */
export function grassLight(layout: LakeLayout, nx: number, ny: number): number {
  const { W, H } = layout;
  const yb = layout.bankTopAt(nx * W) / H;
  const span = Math.max(0.02, 1 - yb);
  const vy = (ny - yb) / span;
  const wobX = (valueNoise(nx * 9 + 1.7, ny * 12 + 4.2) - 0.5) * 0.2;
  const wobY = (valueNoise(nx * 12 + 7.1, ny * 10 + 2.8) - 0.5) * 0.22;
  const wob2 = (valueNoise(nx * 23 + 5.5, ny * 19 + 8.3) - 0.5) * 0.08;
  const px = nx + wobX + wob2;
  const py = ny + wobY - wob2 * 0.5;

  const blob = (cx: number, cy: number, rx: number, ry: number): number => {
    const dx = (px - cx) / rx;
    const dy = (py - cy) / ry;
    const d = Math.sqrt(dx * dx + dy * dy);
    return 1 - smoothstepLocal(0.55, 1.04, d);
  };

  const wide = layout.narrow ? 1.24 : 1;
  const trunkNx = layout.trunkX / W;
  const bankN = layout.bankY / H;
  let shadow = 0;
  // Sombra orgánica que sube desde el borde inferior, más baja en el centro.
  shadow = Math.max(shadow, blob(0.3, 1.14, 0.3 * wide, 0.34));
  shadow = Math.max(shadow, blob(0.55, 1.14, 0.24 * wide, 0.27));
  shadow = Math.max(shadow, blob(0.76, 1.06, 0.2 * wide, 0.2));
  // Sombra compacta prendida a la base del tronco.
  shadow = Math.max(shadow, blob(trunkNx - 0.005, bankN + 0.045, 0.13 * wide, 0.07));
  shadow = Math.max(shadow, blob(0.94, 1.08, 0.16 * wide, 0.24));

  // Mancha de sol suave en la hierba despejada.
  const sun = blob(layout.sunX / W + 0.02, 0.86, 0.17 * wide, 0.11);
  let light = clamp01(1 - shadow * 1.04 + sun * 0.24);
  // Labio iluminado de la orilla.
  const rim = 1 - smoothstepLocal(0, 0.06, vy);
  light = Math.max(light, rim * (0.95 - 0.3 * shadow));
  return clamp01(light);
}

interface TrunkRow {
  left: number;
  right: number;
}

/** Pasada principal de píxeles; no incluye follaje ni enredaderas. */
export function paintLakeBackdrop(W: number, H: number, season: number): ImageData {
  const pal: LakePalette = seasonPalette(season);
  const layout = createLakeLayout(W, H);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear el lienzo del lago.');
  const img = ctx.createImageData(W, H);
  const data = img.data;

  const horizon = layout.horizonY;
  const bankBase = layout.bankY;
  const spanWater = Math.max(1, bankBase - horizon);
  const sunNx = layout.sunX / W;
  const trunkBaseY = Math.round(bankBase + 0.055 * H);
  const trunkTopY = 0.06 * H;

  const bankTops = new Int16Array(W);
  const canopyEdges = new Float32Array(W);
  const frontTops = new Float32Array(W);
  const backTops = new Float32Array(W);
  for (let x = 0; x < W; x += 1) {
    bankTops[x] = layout.bankTopAt(x);
    const nx = x / W;
    const ragged =
      (valueNoise(nx * 17 + 3.1, 0.5) - 0.5) * 0.052 + (hash2(x, 91) - 0.5) * 0.014;
    canopyEdges[x] = (layout.canopyEdge(nx) + ragged) * H;
    // Bosque lejano: dos crestas continuas con copas irregulares.
    const crown =
      valueNoise(nx * 34 + 1.2, 3.4) * 0.007 + (hash2(x * 3, 17) - 0.5) * 0.005;
    frontTops[x] =
      (0.423 -
        0.008 * Math.exp(-Math.pow((nx - 0.36) / 0.16, 2)) -
        0.006 * Math.exp(-Math.pow((nx - 0.74) / 0.14, 2)) -
        0.004 * Math.sin(nx * 19 + 0.8) +
        crown) *
      H;
    backTops[x] =
      (0.412 +
        0.009 * Math.sin(nx * 13 + 0.4) +
        0.005 * Math.sin(nx * 41 + 2.1) +
        (valueNoise(nx * 22 + 8.5, 6.2) - 0.5) * 0.012) *
      H;
  }

  const canopyBaseRamp = pal.canopy.slice(0, 4);

  for (let y = 0; y < H; y += 1) {
    const ny = y / H;
    const rowN = hash2(7, y);

    let trunkRow: TrunkRow | null = null;
    if (y >= trunkTopY && y <= trunkBaseY) {
      const ty = (y - trunkTopY) / (trunkBaseY - trunkTopY);
      const cx = layout.trunkX + Math.sin(ty * 2.2) * 1.2;
      const flare = Math.exp(-Math.pow((trunkBaseY - y) / (0.13 * H), 2.2));
      const topFlare = Math.max(0, 0.22 - ty) / 0.22;
      const half = layout.trunkWidth * 0.5 * (0.56 + 0.62 * flare + 0.16 * topFlare);
      const rootLeft =
        layout.trunkWidth * 0.55 * Math.exp(-Math.pow((trunkBaseY - y + 1.5) / (0.055 * H), 2));
      const rootRight =
        layout.trunkWidth * 0.28 * Math.exp(-Math.pow((trunkBaseY - y + 1.5) / (0.05 * H), 2));
      trunkRow = { left: cx - half - rootLeft, right: cx + half + rootRight };
    }

    for (let x = 0; x < W; x += 1) {
      const nx = x / W;
      const b = bayerAt(x, y);
      let col: RGB = pal.water[3] ?? [0, 0, 0];
      const bankTop = bankTops[x] ?? bankBase;

      if (y < horizon) {
        const frontTop = frontTops[x] ?? horizon * 0.95;
        const backTop = backTops[x] ?? frontTop - 4;
        const distH = horizon - y;
        col = pick(pal.sky, y / horizon, b, 0.85);
        // Resplandor pálido sobre el horizonte, más intenso hacia el sol.
        const glow =
          Math.exp(-Math.pow((nx - sunNx) / 0.42, 2)) *
          Math.exp(-Math.pow(distH / (0.09 * H), 2));
        const g = Math.min(1, glow * 1.55);
        if (g > b) col = pal.mist[1] ?? col;
        else if (g * 0.85 > b) col = pal.mist[0] ?? col;

        // Cresta lejana, desvaída por la bruma.
        if (y >= backTop) {
          const bt = clamp01((y - backTop) / Math.max(1, horizon - backTop));
          const haze = 0.55 + 0.25 * Math.exp(-Math.pow((nx - sunNx) / 0.4, 2));
          if (bt * 0.55 + haze * 0.45 > b * 0.85) {
            col = pick(pal.farShore, 1.6 + bt * 0.9, b, 0.9);
          }
        }
        // Bosque cercano de la orilla opuesta, continuo y más oscuro.
        if (y >= frontTop) {
          const ft = clamp01((y - frontTop) / Math.max(1, horizon - frontTop));
          col = pick(pal.farShore, 0.15 + ft * 1.35, b, 0.9);
          // Base del bosque diluida en la bruma del agua.
          if (distH <= 4) {
            const hazeP = (1 - distH / 5) * (0.5 + 0.32 * g);
            if (hazeP > b) col = distH <= 1 ? (pal.mist[1] ?? col) : (pal.mist[0] ?? col);
          }
        }
        // Franja de bruma luminosa pegada al horizonte.
        if (distH <= 2) {
          const mg = (1 - distH / 3) * (0.55 + 0.5 * glow);
          if (mg > b) col = pal.mist[1] ?? col;
        }
      } else if (y < bankTop) {
        const t = clamp01((y - horizon) / spanWater);
        const wave =
          valueNoise(nx * 46 + 3.7, y * 1.45 + 2.2) - 0.5 +
          (hash2(x, y * 3 + 1) - 0.5) * 0.34;
        const baseT = clamp01(t + (rowN - 0.5) * 0.05 + wave * 0.06);
        col = pick(pal.water, baseT, b, 1.0);

        // Banda de reflejo del bosque lejano en la parte alta del agua.
        if (t < 0.2) {
          const fade = 1 - smoothstepLocal(0.03, 0.2, t);
          const streak = 0.55 + 0.45 * valueNoise(nx * 38 + 5.1, y * 2.6);
          const refl = fade * streak * (0.85 - 0.25 * Math.exp(-Math.pow((nx - sunNx) / 0.3, 2)));
          if (refl > b * 0.9) {
            col = pick(pal.water, 1.8 + t * 1.2, b, 0.5);
          }
        }
        // Línea de luz en el horizonte del agua.
        if (y - horizon < 2) {
          const glint = 0.45 + 0.5 * Math.exp(-Math.pow((nx - sunNx) / 0.34, 2));
          if (glint > b) col = pal.waterGlow[2] ?? col;
        }

        // Reflejo oscuro del dosel en los extremos del agua.
        if (t < 0.3) {
          const side = Math.max(
            Math.exp(-Math.pow(nx / 0.19, 2)),
            Math.exp(-Math.pow((1 - nx) / 0.23, 2)),
          );
          const refl = side * (1 - t / 0.3) * (0.72 + 0.4 * valueNoise(nx * 28, y * 2.1));
          if (refl * 0.95 > b) col = pick(pal.water, clamp01(0.16 + t * 0.55), b, 0.45);
        }

        // Reflejo del tronco, roto por ondas.
        const tdx = x - (layout.trunkX + Math.sin(y * 0.33) * 1.2);
        const rhalf = layout.trunkWidth * 0.42 * Math.max(0.18, 1 - t * 0.42);
        if (Math.abs(tdx) < rhalf && rowN > 0.12 && t < 0.97) {
          const edge = Math.abs(tdx) > rhalf - 1.4 && b > 0.45;
          if (!edge) col = pick(pal.water, clamp01(0.2 + t * 0.75), b, 0.42);
        }

        // Parche de sol: núcleo brillante con destellos dispersos y columna suave.
        const dxS = (x - layout.sunX) / Math.max(1, layout.sunRx);
        const dyS = (y - layout.sunY) / Math.max(1, layout.sunRy);
        const dS = Math.sqrt(dxS * dxS + dyS * dyS);
        const fine = hash2(x * 2.3 + 7, y * 1.9 + 3);
        const dash = hash2(Math.floor(x / 2) + 11, Math.floor(y / 2) * 3 + 5);
        if (dS < 1.15) {
          const core = Math.pow(1 - dS / 1.15, 1.15);
          const total = core * 1.55 + (dash - 0.5) * 0.28 + core * 0.4;
          if (total > b * 0.95) {
            const tone = total + (dash - 0.5) * 0.22;
            col =
              tone > 0.92
                ? (pal.waterGlow[0] ?? col)
                : tone > 0.58
                  ? (pal.waterGlow[1] ?? col)
                  : (pal.waterGlow[2] ?? col);
          }
        } else if (dS < 2.05) {
          // Destellos sueltos alrededor del núcleo, sin trama regular.
          const fall = 1 - (dS - 1.15) / 0.9;
          const glint = fine * 0.62 + dash * 0.38;
          if (glint > 1.02 - fall * 0.52 && dash > 0.35) {
            col = fall > 0.55 ? (pal.waterGlow[2] ?? col) : (pal.waterGlow[1] ?? col);
          }
        } else {
          // Reflejo tenue del sol más abajo, en trazos horizontales.
          const colX = Math.exp(
            -Math.pow((x - layout.sunX) / Math.max(2.5, layout.sunRx * 0.3), 2),
          );
          if (colX > 0.12 && t > 0.45) {
            const band = Math.max(0, 1 - Math.abs(t - 0.62) / 0.3);
            const glint = dash * 0.7 + Math.max(colX, band) * 0.45;
            if (glint > 0.98 - band * colX * 0.3) {
              col = pal.waterGlow[2] ?? col;
            }
          }
        }
      } else {
        // Ribera: hierba con sombras orgánicas y dithering.
        const light = grassLight(layout, nx, ny);
        const fine = valueNoise(nx * 58 + 3.3, ny * 52 + 1.1);
        const blade = valueNoise(nx * 130 + 1.9, ny * 34 + 6.4);
        const grain = hash2(x * 1.9, y * 1.4) - 0.5;
        const count = pal.grass.length;
        const gi =
          light * (count - 1) +
          (b - 0.5) * 1.3 +
          (fine - 0.5) * 1.05 +
          (blade - 0.5) * 0.75 +
          grain * 0.55 +
          0.3;
        const idx = Math.max(0, Math.min(count - 1, Math.floor(gi)));
        col = pal.grass[idx] ?? col;
      }

      // Masa oscura del dosel (el detalle de hojas se pinta encima).
      if (y < (canopyEdges[x] ?? 0)) {
        const mot = valueNoise(nx * 12 + 2.1, ny * 14 + 4.7);
        const fine = hash2(x * 0.9, y * 0.9);
        const tBase = clamp01(0.1 + mot * 0.5 + (b - 0.5) * 0.25 + (fine - 0.5) * 0.12);
        col = pick(canopyBaseRamp, tBase, b, 0.9);
      }

      // Tronco por delante de agua y ribera (el dosel lo cubre arriba).
      if (trunkRow !== null && y >= 0.07 * H && x >= trunkRow.left && x <= trunkRow.right) {
        const u = (x - trunkRow.left) / Math.max(1, trunkRow.right - trunkRow.left);
        const streak =
          valueNoise(u * 8 + 2.3, y * 0.11) * 0.5 +
          valueNoise(u * 21 + 1.1, y * 0.29 + 5.1) * 0.3;
        const fine = hash2(x * 1.3, y * 0.7);
        let tt =
          (1 - u) * 0.62 + streak * 0.34 - 0.14 + (b - 0.5) * 0.38 + (fine - 0.5) * 0.22;
        if (x - trunkRow.left < 2.1) tt += 0.34;
        if (streak < 0.34 && u > 0.25 && u < 0.8) tt -= 0.12;
        if (trunkRow.right - x < 1.2) tt -= 0.16;
        const snowy =
          season === WINTER &&
          x - trunkRow.left < 2.1 &&
          y > trunkBaseY - 0.085 * H &&
          y < trunkBaseY - 0.004 * H &&
          b > 0.28;
        if (snowy) col = pal.grass[6] ?? col;
        else col = pick(pal.trunk, tt, b, 0.85);
      }

      const offset = (y * W + x) * 4;
      data[offset] = col[0];
      data[offset + 1] = col[1];
      data[offset + 2] = col[2];
      data[offset + 3] = 255;
    }
  }

  return img;
}
