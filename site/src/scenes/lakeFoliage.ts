import { SPRING, WINTER, type LakePalette, cssRgb } from './lakePalettes';
import type { LakeLayout } from './lakeLayout';
import { grassLight } from './lakePaint';
import { seededRandom } from './palette';

/**
 * Detalle orgánico del lago pintado sobre la pasada de píxeles: racimos de
 * hojas del dosel, flecos colgantes, enredaderas, briznas de hierba, flores.
 * Todo se dibuja con rectángulos enteros para conservar el grano de píxel.
 */

type Ctx = CanvasRenderingContext2D;

function clampInt(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : Math.round(value);
}

function disc(ctx: Ctx, cx: number, cy: number, r: number, fill: string): void {
  const rad = Math.max(0.6, r);
  const ri = Math.ceil(rad);
  const cxi = Math.round(cx);
  const cyi = Math.round(cy);
  const r2 = (rad + 0.3) * (rad + 0.3);
  ctx.fillStyle = fill;
  for (let dy = -ri; dy <= ri; dy += 1) {
    const span = Math.sqrt(Math.max(0, r2 - dy * dy));
    const x0 = Math.round(cxi - span);
    const x1 = Math.round(cxi + span);
    if (x1 >= x0) ctx.fillRect(x0, cyi + dy, x1 - x0 + 1, 1);
  }
}

interface ClusterStyle {
  readonly canopy: readonly string[];
  readonly flower: readonly string[];
  readonly season: number;
}

function drawCluster(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  rng: () => number,
  bias: number,
  style: ClusterStyle,
): void {
  const ramp = style.canopy;
  const n = ramp.length;
  const winter = style.season === WINTER;
  const b = Math.max(0, Math.min(1, bias));
  const floor = winter ? 1 : 0;
  const baseIdx = clampInt(
    floor + Math.pow(b, 1.28) * 3.35 + rng() * 0.8,
    floor,
    Math.max(floor, n - 2),
  );
  disc(ctx, cx, cy, r, ramp[baseIdx] ?? ramp[0] ?? '#000');

  // Lóbulos que abomban el racimo hacia la luz (arriba-izquierda).
  const lobes = 4 + Math.floor(rng() * 4);
  for (let i = 0; i < lobes; i += 1) {
    const ang = rng() * Math.PI * 2;
    const dist = r * (0.38 + rng() * 0.44);
    const lr = r * (0.26 + rng() * 0.28);
    const lit = Math.max(0, Math.cos(ang + 2.2));
    const li = clampInt(baseIdx + 0.4 + lit * 1.35 + rng() * 0.5, baseIdx, n - 2);
    disc(
      ctx,
      cx + Math.cos(ang) * dist,
      cy + Math.sin(ang) * dist,
      lr,
      ramp[li] ?? ramp[n - 1] ?? '#000',
    );
  }

  // Huecos oscuros en la cara inferior derecha para dar profundidad.
  const hollows = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < hollows; i += 1) {
    const ang = 0.1 + rng() * 1.9;
    const dist = r * (0.4 + rng() * 0.36);
    const darkIdx = Math.max(0, baseIdx - 1 - Math.floor(rng() * 1.5));
    disc(
      ctx,
      cx + Math.cos(ang) * dist * 1.05,
      cy + Math.sin(ang) * dist * 0.92,
      r * (0.18 + rng() * 0.2),
      ramp[darkIdx] ?? ramp[0] ?? '#000',
    );
  }

  // Hojitas sueltas: motas y guiones de 1–2 px en varias tintas.
  const dabs = Math.round(r * 1.35) + 5;
  for (let i = 0; i < dabs; i += 1) {
    const ang = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * r * 1.02;
    const sx = Math.round(cx + Math.cos(ang) * dist);
    const sy = Math.round(cy + Math.sin(ang) * dist * 0.88);
    const facing = Math.max(0, Math.cos(ang + 2.2));
    const tone = rng();
    let idx: number;
    if (tone < 0.22) {
      idx = Math.max(floor, baseIdx - 1);
    } else if (tone < 0.62) {
      idx = clampInt(baseIdx + 0.6 + facing * 0.8, baseIdx, n - 2);
    } else {
      idx = clampInt(baseIdx + 1.4 + facing * 1.8 + (winter ? 1.1 : 0), baseIdx + 1, n - 1);
    }
    ctx.fillStyle = ramp[idx] ?? ramp[n - 1] ?? '#000';
    const wide = rng() < 0.45 ? 2 : 1;
    ctx.fillRect(sx, sy, wide, 1);
    if (rng() < 0.16) ctx.fillRect(sx, sy - 1, 1, 1);
  }

  // Flores de primavera salpicadas en el follaje.
  if (style.season === SPRING) {
    const blossoms = Math.round(r * 0.18);
    for (let i = 0; i < blossoms; i += 1) {
      const ang = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng()) * r * 0.9;
      const sx = Math.round(cx + Math.cos(ang) * dist);
      const sy = Math.round(cy + Math.sin(ang) * dist);
      ctx.fillStyle = style.flower[Math.floor(rng() * style.flower.length)] ?? '#fff';
      ctx.fillRect(sx, sy, rng() < 0.4 ? 2 : 1, 1);
    }
  }
}

/** Sesgo de luz del dosel: claro arriba-izquierda, oscuro a la derecha y al fondo. */
function canopyBias(nx: number, depth: number): number {
  const leftGlow = Math.exp(-Math.pow((nx - 0.02) / 0.26, 2)) * 0.5;
  const topGlow = Math.pow(1 - depth, 2.0) * 0.3;
  const rightShade = Math.min(1, Math.max(0, (nx - 0.56) / 0.34)) * (0.12 + 0.18 * depth);
  const rim = Math.exp(-Math.pow((nx - 0.43) / 0.15, 2)) * Math.pow(depth, 2.5) * 0.24;
  const deep = Math.pow(Math.max(0, depth - 0.4), 1.5) * 0.16;
  return 0.34 + leftGlow + topGlow - rightShade + rim - deep;
}

interface Cluster {
  cx: number;
  cy: number;
  r: number;
  bias: number;
  seed: number;
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function paintLakeOverlay(
  ctx: Ctx,
  W: number,
  H: number,
  layout: LakeLayout,
  season: number,
  pal: LakePalette,
): void {
  const canopyCss = pal.canopy.map((c) => cssRgb(c));
  const vineCss = pal.vine.map((c) => cssRgb(c));
  const grassCss = pal.grass.map((c) => cssRgb(c));
  const flowerCss = pal.flower.map((c) => cssRgb(c));
  const style: ClusterStyle = { canopy: canopyCss, flower: flowerCss, season };
  const rng = seededRandom(0x5eed + W * 31 + H * 17);
  const unit = Math.min(H, W * 1.55);
  const winter = season === WINTER;

  /* ---------------------------------------------------------------- */
  /* Dosel: muchos racimos pequeños en capas                           */
  /* ---------------------------------------------------------------- */

  const back: Cluster[] = [];
  const front: Cluster[] = [];
  const attempts = Math.max(80, Math.round((W * H) / 155));
  for (let i = 0; i < attempts; i += 1) {
    const nx = rng();
    const edge = layout.canopyEdge(nx);
    const ny = rng() * edge * 1.04;
    const depth = ny / Math.max(0.01, edge);
    const roll = rng();
    const r = unit * (0.016 + rng() * 0.026) * (1.1 - depth * 0.2);
    if (winter && rng() < 0.38) continue;
    const cx = nx * W + (rng() - 0.5) * unit * 0.03;
    const cy = ny * H;
    const bias = Math.max(
      0,
      Math.min(1, canopyBias(nx, Math.min(1, depth)) + (rng() - 0.5) * 0.34 + (winter ? 0.24 : 0)),
    );
    const seed = Math.floor(rng() * 1e9);
    if (roll < 0.5) {
      back.push({
        cx,
        cy,
        r: r * 1.18,
        bias: Math.max(0, bias - 0.2),
        seed,
      });
    } else {
      front.push({
        cx,
        cy,
        r: r * (0.78 + rng() * 0.3),
        bias: Math.min(1, bias + 0.06),
        seed,
      });
    }
  }
  back.sort((a, b) => b.r - a.r);
  for (const c of back) {
    drawCluster(ctx, c.cx, c.cy, c.r, mulberry(c.seed), c.bias, style);
  }
  front.sort((a, b) => a.cy - b.cy);
  for (const c of front) {
    drawCluster(ctx, c.cx, c.cy, c.r, mulberry(c.seed), c.bias, style);
  }

  // Ráfagas de hojas encendidas por el sol: borde izquierdo y cresta superior.
  const bright: Cluster[] = [];
  const brightCount = Math.max(12, Math.round(W / (layout.narrow ? 7 : 10)));
  for (let i = 0; i < brightCount; i += 1) {
    const alongLeft = rng() < 0.62;
    const nx = alongLeft ? Math.pow(rng(), 1.7) * 0.34 : rng() * 0.5;
    const edge = layout.canopyEdge(nx);
    const ny = alongLeft
      ? Math.pow(rng(), 0.85) * edge * 0.98
      : Math.pow(rng(), 2.1) * edge * 0.55;
    const depth = ny / Math.max(0.01, edge);
    const r = unit * (0.016 + rng() * 0.02);
    const bias = Math.max(
      0.62,
      Math.min(1, 0.78 + (alongLeft ? 0.12 : 0.06) + (1 - depth) * 0.1 - nx * 0.2 + (rng() - 0.5) * 0.16),
    );
    bright.push({
      cx: nx * W + (rng() - 0.5) * unit * 0.03,
      cy: ny * H,
      r,
      bias,
      seed: Math.floor(rng() * 1e9),
    });
  }
  bright.sort((a, b) => a.cy - b.cy);
  for (const c of bright) {
    drawCluster(ctx, c.cx, c.cy, c.r, mulberry(c.seed), c.bias, style);
  }

  // Flecos de hojas colgando del borde inferior del dosel.
  const tufts = Math.max(14, Math.round(W / (layout.narrow ? 6.5 : 8)));
  for (let i = 0; i < tufts; i += 1) {
    const nx = (i + rng() * 0.95) / tufts;
    if (winter && rng() < 0.42) continue;
    if (nx > 0.78 && nx < 0.9) continue;
    const edge = layout.canopyEdge(nx);
    const r = unit * (0.011 + rng() * 0.018) * (winter ? 0.75 : 1);
    const cx = nx * W + (rng() - 0.5) * r * 2.4;
    const cy = edge * H - r * 0.1 + (rng() - 0.1) * r * 1.8;
    const bias = Math.max(
      0,
      Math.min(1, canopyBias(nx, 0.95) + 0.14 + (rng() - 0.5) * 0.3 + (winter ? 0.26 : 0)),
    );
    drawCluster(ctx, cx, cy, r, mulberry(0xabc + i * 977 + W), bias, style);
  }

  /* ---------------------------------------------------------------- */
  /* Enredaderas y ramas colgantes                                     */
  /* ---------------------------------------------------------------- */

  const vineCount = Math.max(12, Math.round(W / (layout.narrow ? 5.2 : 8)));
  for (let i = 0; i < vineCount; i += 1) {
    const roll = rng();
    let nx: number;
    if (roll < 0.74) nx = Math.pow(rng(), 1.5) * 0.5 + 0.005;
    else nx = 0.46 + rng() * 0.3;
    if (nx > 0.76) nx = 0.76;
    if (winter && rng() < 0.45) continue;

    const edgeH = layout.canopyEdge(nx) * H;
    const startY = edgeH - H * 0.018 + rng() * H * 0.026;
    const leftBias = nx < 0.26 ? 1.45 : nx < 0.46 ? 1.05 : 0.62;
    const seasonLen = winter ? 0.5 : season === 1 ? 0.86 : 1;
    const length = H * (0.045 + rng() * 0.17) * leftBias * seasonLen;
    const phase = rng() * Math.PI * 2;
    const amp = (0.5 + rng() * 1.5) * (layout.narrow ? 0.8 : 1);
    const drift = (rng() - 0.5) * 0.12;
    const x0 = nx * W;
    const leafStep = 3 + Math.floor(rng() * 4);
    let nextLeaf = 2 + Math.floor(rng() * leafStep);
    const dark = vineCss[0] ?? '#365';
    const mid = vineCss[1] ?? '#7a8';
    const hi = vineCss[2] ?? '#bd6';
    const topLight = (1 - nx) * 0.6 + 0.4;

    for (let d = 0; d < length; d += 1) {
      const y = Math.round(startY + d);
      if (y < 0 || y >= H) continue;
      const sway = Math.sin(d * 0.11 + phase) * amp + Math.sin(d * 0.031 + phase * 2) * amp * 0.6;
      const x = Math.round(x0 + sway + d * drift);
      if (x < 0 || x >= W) continue;
      const lit = d < length * 0.45 && topLight > 0.55;
      ctx.fillStyle = lit ? mid : d % 6 === 0 ? mid : dark;
      ctx.fillRect(x, y, 1, 1);
      if (d >= nextLeaf) {
        nextLeaf = d + leafStep + Math.floor(rng() * 3);
        const side = rng() < 0.5 ? -1 : 1;
        const bright = rng() < 0.4 + topLight * 0.15;
        ctx.fillStyle = bright ? hi : mid;
        // Hoja: par de píxeles horizontales inclinados hacia abajo.
        ctx.fillRect(x + side, y, 2, 1);
        if (side < 0) ctx.fillRect(x - 2, y + 1, 1, 1);
        else ctx.fillRect(x + 2, y + 1, 1, 1);
        if (rng() < 0.3) {
          ctx.fillStyle = mid;
          ctx.fillRect(x - side, y + 2, 1, 1);
        }
      }
    }

    const yEnd = Math.round(startY + length);
    const xEnd = Math.round(
      x0 +
        Math.sin(length * 0.11 + phase) * amp +
        Math.sin(length * 0.031 + phase * 2) * amp * 0.6 +
        length * drift,
    );
    if (xEnd >= 0 && xEnd < W && yEnd >= 0 && yEnd < H) {
      ctx.fillStyle = hi;
      ctx.fillRect(xEnd, yEnd, 1, 2);
      ctx.fillRect(xEnd + 1, yEnd + 1, 2, 1);
      if (rng() < 0.5) ctx.fillRect(xEnd - 1, yEnd + 1, 1, 1);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Ribera: fleco, briznas y flores                                   */
  /* ---------------------------------------------------------------- */

  const bankTop = (x: number): number => layout.bankTopAt(x);
  const nGrass = pal.grass.length;

  // Fleco luminoso en el borde del agua.
  for (let x = 0; x < W; x += 2) {
    const top = bankTop(x);
    if (rng() > 0.86) continue;
    const light = grassLight(layout, x / W, (top + 1) / H);
    const idx = clampInt(4 + light * 3.2 + (rng() - 0.5) * 1.4, 0, nGrass - 1);
    const h = 1 + Math.floor(rng() * 2);
    ctx.fillStyle = grassCss[idx] ?? grassCss[0] ?? '#000';
    ctx.fillRect(x, top - h + 1, 1, h);
  }

  // Briznas repartidas por la ribera.
  const blades = Math.round(W * 1.7);
  for (let i = 0; i < blades; i += 1) {
    const x = Math.floor(rng() * W);
    const top = bankTop(x);
    const y = top + 1 + Math.floor(Math.pow(rng(), 0.82) * Math.max(1, H - top - 2));
    const light = grassLight(layout, x / W, y / H);
    if (rng() > 0.26 + light * 0.9) continue;
    const idx = clampInt(
      light * (nGrass - 1) + (rng() - 0.5) * 1.7 + 0.35,
      0,
      nGrass - 1,
    );
    ctx.fillStyle = grassCss[idx] ?? grassCss[0] ?? '#000';
    const h = 1 + Math.floor(rng() * 3.4);
    const gy = Math.max(y - h + 1, top - (light > 0.4 ? 1 : 0));
    ctx.fillRect(x, gy, 1, Math.max(1, y - gy + 1));
  }

  // Motas de flores u hojas caídas.
  const flowerCount =
    season === SPRING
      ? Math.round(W * 0.14)
      : season === 0
        ? Math.round(W * 0.12)
        : season === 1
          ? Math.round(W * 0.14)
          : Math.round(W * 0.07);
  for (let i = 0; i < flowerCount; i += 1) {
    const x = Math.floor(rng() * W);
    const top = bankTop(x);
    const y = top + 2 + Math.floor(rng() * Math.max(1, H - top - 4));
    const light = grassLight(layout, x / W, y / H);
    if (light < 0.38) continue;
    if (season === WINTER) {
      ctx.fillStyle = grassCss[nGrass - 1] ?? '#fff';
      ctx.fillRect(x, y, 1, 1);
    } else if (season === 1) {
      ctx.fillStyle = flowerCss[Math.floor(rng() * flowerCss.length)] ?? '#f90';
      ctx.fillRect(x, y, rng() < 0.45 ? 2 : 1, 1);
    } else {
      const tone = flowerCss[Math.floor(rng() * flowerCss.length)] ?? '#fff';
      ctx.fillStyle = tone;
      ctx.fillRect(x, y, 1, 1);
      if (rng() < 0.45) {
        ctx.fillStyle =
          flowerCss[(Math.floor(rng() * flowerCss.length) + 1) % flowerCss.length] ?? '#fff';
        ctx.fillRect(x + 1, y, 1, 1);
        ctx.fillRect(x, y + 1, 1, 1);
      }
    }
  }
}
