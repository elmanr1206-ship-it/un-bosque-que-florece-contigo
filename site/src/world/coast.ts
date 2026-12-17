/**
 * Hilo de luz: un mapa pixel-art de la costa entre el lago y Taganga.
 * Al deslizar, un hilo dorado recorre el camino y va encendiendo el campus,
 * el centro, el puerto y la bahía. Sin bus, sin prisa: solo el trazo de luz.
 */

import { bayerAt, hash2, valueNoise } from '../scenes/lakePaint';
import { seededRandom } from '../scenes/palette';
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

const SEA = ['#06131f', '#0a2032', '#0e3046', '#13445c', '#1b5c72', '#2a7d8c'].map(hexToRgb);
const LAND = ['#10231f', '#162e27', '#1e3c2e', '#2a4d36', '#3a5f3c'].map(hexToRgb);

type Point = readonly [number, number];

interface CoastLayout {
  readonly narrow: boolean;
  readonly samples: readonly Point[];
  readonly cum: readonly number[];
  readonly length: number;
  readonly waypointFractions: readonly number[];
  readonly waypointPoints: readonly Point[];
  readonly startPoint: Point;
  readonly endPoint: Point;
}

/** Puntos de control: inicio (lago), 4 waypoints y llegada (bahía). */
function controlPoints(narrow: boolean): readonly Point[] {
  return narrow
    ? [
        [0.16, 0.87],
        [0.32, 0.73],
        [0.55, 0.6],
        [0.42, 0.44],
        [0.68, 0.27],
        [0.74, 0.14],
      ]
    : [
        [0.055, 0.78],
        [0.22, 0.67],
        [0.42, 0.61],
        [0.62, 0.53],
        [0.84, 0.4],
        [0.94, 0.33],
      ];
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function buildLayout(W: number, H: number): CoastLayout {
  const narrow = W / H < 0.92;
  const ctrl = controlPoints(narrow);
  const n = ctrl.length;
  const stepsPer = 24;
  const raw: Point[] = [];
  for (let seg = 0; seg < n - 1; seg += 1) {
    const p0 = ctrl[Math.max(0, seg - 1)]!;
    const p1 = ctrl[seg]!;
    const p2 = ctrl[seg + 1]!;
    const p3 = ctrl[Math.min(n - 1, seg + 2)]!;
    for (let s = 0; s < stepsPer; s += 1) {
      const t = s / stepsPer;
      const nx = catmull(p0[0], p1[0], p2[0], p3[0], t);
      const ny = catmull(p0[1], p1[1], p2[1], p3[1], t);
      raw.push([nx * W, ny * H]);
    }
  }
  const last = ctrl[n - 1]!;
  raw.push([last[0] * W, last[1] * H]);

  const cum: number[] = [0];
  for (let i = 1; i < raw.length; i += 1) {
    const a = raw[i - 1]!;
    const b = raw[i]!;
    cum.push((cum[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[cum.length - 1] ?? 1;
  const fractions = cum.map((c) => c / length);
  // Fracciones de los 4 waypoints (índices 1..4 del control).
  const waypointFractions: number[] = [];
  for (let wp = 1; wp <= 4; wp += 1) {
    // El tramo `wp-1` tiene `stepsPer` muestras; el waypoint es su inicio.
    const idx = (wp - 1) * stepsPer;
    waypointFractions.push(fractions[Math.min(fractions.length - 1, idx)] ?? 0);
  }
  return {
    narrow,
    samples: raw,
    cum,
    length,
    waypointFractions,
    waypointPoints: raw.map((p) => p),
    startPoint: raw[0] ?? [0, 0],
    endPoint: raw[raw.length - 1] ?? [0, 0],
  };
}

function seaEdgePx(narrow: boolean, W: number, H: number, x: number, y: number): boolean {
  const nx = x / W;
  const ny = y / H;
  if (narrow) {
    const edge = 0.08 + 0.56 * (1 - ny) + Math.sin(ny * 22 + 1.2) * 0.025 + (valueNoise(nx * 9, ny * 12) - 0.5) * 0.06;
    // Bahía indentada cerca de la llegada (arriba).
    const bay = Math.exp(-Math.pow((ny - 0.2) / 0.1, 2)) * 0.16 * Math.exp(-Math.pow((nx - 0.62) / 0.2, 2));
    return nx < edge + bay * 0.32;
  }
  const edge = 0.7 - 0.44 * nx + Math.sin(nx * 20 + 0.7) * 0.02 + (valueNoise(nx * 11, ny * 9) - 0.5) * 0.045;
  const bay = Math.exp(-Math.pow((nx - 0.86) / 0.1, 2)) * 0.12;
  return ny < edge - bay;
}

function paintMap(W: number, H: number, layout: CoastLayout): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen(W, H);
  const image = ctx.createImageData(W, H);
  const data = image.data;
  const { narrow } = layout;

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const b = bayerAt(x, y);
      const nx = x / W;
      const ny = y / H;
      const sea = seaEdgePx(narrow, W, H, x, y);
      let color: RGB;
      if (sea) {
        const depth = narrow ? 1 - nx : 1 - ny;
        const t = Math.pow(clamp01(depth * 1.15), 0.9);
        color = rampColor(SEA, t, b, 0.85);
        // Líneas de oleaje tenues.
        const wave = valueNoise(nx * 18 + 2, ny * 38 + 4) - 0.5;
        if (wave > 0.28 && hash2(x * 3, y * 7) > 0.35) {
          color = mixRgb(color, [76, 142, 156], 0.35);
        }
        // Costa: franja turquesa clara.
        if (!seaEdgePx(narrow, W, H, x + (narrow ? 2 : 0), y + (narrow ? 0 : 2))) {
          color = mixRgb(color, [108, 196, 190], 0.6);
        }
      } else {
        const inland = narrow ? nx : 1 - ny;
        const t = clamp01(inland * 0.95 + (1 - Math.min(1, ny * 1.2)) * 0.08);
        color = rampColor(LAND, t, b, 0.85);
        // Relieve: colinas suaves con ruido y contornos topográficos.
        const hgt = valueNoise(nx * 7 + 3, ny * 8 + 1.4) * 0.7 + valueNoise(nx * 17, ny * 19) * 0.3;
        color = mixRgb(color, hgt > 0.55 ? [52, 88, 58] : [12, 28, 24], Math.abs(hgt - 0.5) * 0.7);
        const contour = Math.abs((hgt * 9) % 1 - 0.5);
        if (contour < 0.045) color = mixRgb(color, [96, 138, 88], 0.35);
        // Puntitos de mapa.
        if ((x + y * 2) % 13 === 0 && (y + x) % 11 === 0) color = mixRgb(color, [120, 156, 128], 0.3);
      }
      // Viñeta de mapa.
      const edge = Math.max(
        Math.abs(nx - 0.5) * 2,
        Math.abs(ny - 0.5) * 2,
      );
      color = mixRgb(color, [4, 9, 16], smoothstep(0.72, 1.08, edge) * 0.65);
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
  const px = (p: Point): [number, number] => [Math.round(p[0]), Math.round(p[1])];
  const blob = (cx: number, cy: number, rx: number, ry: number, color: string, seed: number): void => {
    ctx.fillStyle = color;
    for (let x = Math.round(cx - rx); x <= Math.round(cx + rx); x += 1) {
      const k = Math.sqrt(Math.max(0, 1 - Math.pow((x - cx) / rx, 2)));
      const jitter = (hash2(x + seed, seed * 2) - 0.5) * ry * 0.5;
      const half = Math.max(1, Math.round(ry * k + jitter));
      ctx.fillRect(x, Math.round(cy - half), 1, half * 2);
    }
  };

  const [sx, sy] = px(layout.startPoint);
  const [ex, ey] = px(layout.endPoint);
  const wps = layout.waypointFractions.map((_, i) => px(layout.samples[(i * 24) % layout.samples.length] ?? [0, 0]));
  void wps;
  const wpPts = [1, 2, 3, 4].map((wp) => px(layout.samples[(wp - 1) * 24] ?? layout.startPoint));

  const scale = Math.max(0.7, Math.min(1.2, W / 360));
  const s = (v: number): number => Math.max(1, Math.round(v * scale));

  /* Lago de origen */
  blob(sx, sy, s(20), s(11), '#0d3b52', sx);
  blob(sx, sy, s(17), s(9), '#17607a', sx + 1);
  blob(sx - s(2), sy - s(1), s(11), s(6), '#2b8ca0', sx + 3);
  // Casita mínima y reflejo.
  rect(sx - s(4), sy - s(3), s(6), s(4), '#1d4a66');
  rect(sx - s(5), sy - s(4), s(8), s(1), '#356a80');
  rect(sx - s(2), sy - s(2), s(1), s(2), '#ffd27a');
  blob(sx - s(3), sy + s(5), s(6), s(2), '#ffd27a', 4);
  // Juncos y sauces alrededor.
  blob(sx - s(19), sy - s(4), s(8), s(8), '#143a2c', 12);
  blob(sx + s(16), sy + s(4), s(9), s(7), '#112f27', 16);
  blob(sx - s(14), sy + s(7), s(8), s(6), '#173e2e', 21);
  // Cerros del fondo del lago.
  blob(sx - s(26), sy - s(14), s(14), s(8), '#1a3128', 9);
  blob(sx - s(8), sy - s(17), s(16), s(9), '#22402f', 13);

  /* Campus (waypoint 0) */
  const [c1x, c1y] = wpPts[0]!;
  blob(c1x - s(2), c1y + s(2), s(15), s(8), '#16352b', 31);
  for (let i = 0; i < 5; i += 1) {
    const bx = c1x - s(11) + i * s(5);
    const bh = s(4 + ((i * 3) % 4));
    rect(bx, c1y - bh + s(2), s(4), bh, '#2b4850');
    rect(bx, c1y - bh + s(2), s(4), 1, '#4c7280');
    rect(bx + s(1), c1y - bh + s(4), s(1), s(1), i % 2 === 0 ? '#ffd27a' : '#ffb85c');
  }
  // Arbolitos.
  blob(c1x + s(14), c1y + s(4), s(5), s(5), '#1f4a36', 41);
  blob(c1x - s(18), c1y - s(2), s(4), s(4), '#255640', 43);

  /* Centro (waypoint 1) */
  const [c2x, c2y] = wpPts[1]!;
  rect(c2x - s(13), c2y - s(6), s(26), s(14), '#1a2a2e');
  for (let gy = 0; gy < 4; gy += 1) {
    for (let gx = 0; gx < 8; gx += 1) {
      const bx = c2x - s(12) + gx * s(3);
      const by = c2y - s(5) + gy * s(3);
      const h = hash2(gx * 7 + 1, gy * 13 + 2);
      rect(bx, by, s(2), s(2), h > 0.6 ? '#34505a' : h > 0.3 ? '#243e48' : '#182c34');
      if (h > 0.78) rect(bx, by, s(1), s(1), '#ffd27a');
    }
  }
  // Un parque y una torre mínima.
  rect(c2x + s(2), c2y - s(10), s(3), s(6), '#3a5a64');
  rect(c2x + s(3), c2y - s(12), s(1), s(2), '#ffd27a');
  blob(c2x - s(16), c2y - s(2), s(4), s(4), '#1f4a36', 47);

  /* Puerto (waypoint 2) */
  const [c3x, c3y] = wpPts[2]!;
  // Muelles que entran al mar (hacia arriba en horizontal, a la izquierda en vertical).
  const pierDir = narrow ? [-1, 0] : [0, -1];
  for (let p = 0; p < 3; p += 1) {
    const off = (p - 1) * s(5);
    for (let k = 0; k < s(14); k += 1) {
      const pxp = c3x + (narrow ? off * 1.3 : off) + pierDir[0]! * k;
      const pyp = c3y + (narrow ? off * 0.6 : off * 0.6) + pierDir[1]! * k;
      rect(pxp, pyp, 1, 1, k % 4 === 0 ? '#b08a5e' : '#6b4c37');
    }
    for (let k = 2; k < s(12); k += s(4)) {
      const pxp = c3x + (narrow ? off * 1.3 : off) + pierDir[0]! * k;
      const pyp = c3y + (narrow ? off * 0.6 : off * 0.6) + pierDir[1]! * k;
      rect(pxp - (narrow ? 1 : 0), pyp - (narrow ? 0 : 1), 2, 2, '#3a2a20');
      rect(pxp, pyp, 1, 1, p % 2 === 0 ? '#ffd27a' : '#ffb85c');
    }
    // Barquito al lado.
    const bx = c3x + (narrow ? off * 1.3 - s(5) : off + s(5));
    const by = c3y + (narrow ? off * 0.6 - s(2) : off * 0.6 - s(6));
    rect(bx, by, s(4), s(2), p % 2 === 0 ? '#e07a5f' : '#5cb8c4');
    rect(bx + s(1), by - s(1), s(2), s(1), '#f4e4c8');
    if (!narrow) rect(bx + s(1), by - s(3), 1, s(2), '#ffd27a');
    else rect(bx - s(2), by + s(1), s(2), 1, '#ffd27a');
  }
  // Grúa mínima.
  rect(c3x + s(10), c3y - s(12), s(2), s(15), '#3a5a64');
  rect(c3x + s(2), c3y - s(13), s(9), s(1), '#4c7280');
  rect(c3x + s(3), c3y - s(12), 1, s(4), '#4c7280');

  /* Bahía de Taganga (waypoint 3) y llegada */
  const [c4x, c4y] = wpPts[3]!;
  // Herradura de arena.
  const bayCx = (c4x + ex) / 2;
  const bayCy = (c4y + ey) / 2;
  blob(bayCx, bayCy + s(6), s(20), s(12), '#2b6f78', 51);
  blob(bayCx, bayCy + s(8), s(17), s(9), '#3f9a9a', 53);
  blob(bayCx, bayCy + s(11), s(14), s(5), '#f0d6a4', 57);
  blob(bayCx - s(2), bayCy + s(10), s(11), s(3), '#ffe6b8', 59);
  // Cerros secos alrededor de la bahía.
  blob(bayCx - s(21), bayCy - s(2), s(13), s(11), '#4a4a32', 61);
  blob(bayCx + s(20), bayCy + s(2), s(12), s(11), '#56523a', 63);
  blob(bayCx - s(18), bayCy - s(5), s(9), s(6), '#6a6244', 65);
  blob(bayCx + s(18), bayCy - s(1), s(8), s(6), '#746a48', 67);
  // Casitas blancas junto a la arena.
  for (let i = 0; i < 7; i += 1) {
    const hx = bayCx - s(15) + i * s(5);
    const hy = bayCy + s(11) + (i % 2) * s(2);
    rect(hx, hy, s(3), s(2), i % 3 === 0 ? '#f4e4c8' : '#e8d8bc');
    rect(hx, hy, s(3), 1, '#c47a66');
    if (i % 2 === 0) rect(hx + 1, hy + 1, 1, 1, '#ffd27a');
  }
  // Lanchas de colores.
  const boatCols = ['#e07a5f', '#5cb8c4', '#ffd166', '#f4e4c8'];
  for (let i = 0; i < 6; i += 1) {
    const bx = bayCx - s(13) + i * s(5);
    const by = bayCy + s(5) + (i % 2) * s(2);
    rect(bx, by, s(2), 1, boatCols[i % boatCols.length]!);
  }
  // Punto de llegada (Taganga).
  blob(ex, ey, s(6), s(5), '#ffd27a', 71);
  blob(ex, ey, s(3), s(3), '#ffe9b8', 73);
  // Cactus mínimos en los cerros.
  rect(bayCx - s(22), bayCy - s(10), 1, s(5), '#2c3a26');
  rect(bayCx - s(23), bayCy - s(8), 1, 1, '#2c3a26');
  rect(bayCx + s(21), bayCy - s(8), 1, s(5), '#2c3a26');
  rect(bayCx + s(22), bayCy - s(6), 1, 1, '#2c3a26');

  /* Rosa de los vientos / brújula decorativa */
  const cx = narrow ? Math.round(W * 0.86) : Math.round(W * 0.1);
  const cy = narrow ? Math.round(H * 0.1) : Math.round(H * 0.18);
  const cr = s(9);
  rect(cx - 1, cy - cr, 3, cr * 2, 'rgba(190, 222, 226, 0.35)');
  rect(cx - cr, cy - 1, cr * 2, 3, 'rgba(190, 222, 226, 0.35)');
  rect(cx - 1, cy - cr, 3, 3, '#ffd27a');
  rect(cx - 1, cy - 1, 3, 3, '#fff4cf');
  rect(cx - 2, cy - cr - 2, 5, 2, 'rgba(255, 210, 122, 0.5)');

  /* Puntitos de ruta apagada entre waypoints */
  for (let i = 0; i < layout.samples.length; i += 5) {
    const p = layout.samples[i]!;
    rect(p[0], p[1], 1, 1, 'rgba(214, 236, 238, 0.35)');
  }

  /* Estrellas de mar / detalles del mar */
  const rng = seededRandom(0xc0a57);
  for (let i = 0; i < 28; i += 1) {
    const x = Math.round(rng() * W);
    const y = Math.round(rng() * H);
    if (!seaEdgePx(narrow, W, H, x, y)) continue;
    if (!seaEdgePx(narrow, W, H, x + (narrow ? 4 : 0), y + (narrow ? 0 : 4))) continue;
    const len = s(3 + Math.floor(rng() * 4));
    rect(x, y, narrow ? 1 : len, narrow ? len : 1, 'rgba(140, 200, 206, 0.45)');
  }

  return canvas;
}

export class CoastScene extends PixelScene {
  private bg: HTMLCanvasElement | null = null;
  private layoutCache: CoastLayout | null = null;
  private progress = 0;

  private get layout(): CoastLayout {
    if (!this.layoutCache) this.layoutCache = buildLayout(this.W, this.H);
    return this.layoutCache;
  }

  setProgress(value: number): void {
    const next = clamp01(value);
    if (Math.abs(next - this.progress) < 0.0005) return;
    this.progress = next;
    this.refresh();
  }

  get waypointFractions(): readonly number[] {
    if (this.W <= 1) this.resize();
    return this.layout.waypointFractions;
  }

  protected override onResize(): void {
    this.layoutCache = buildLayout(this.W, this.H);
    this.bg = paintMap(this.W, this.H, this.layoutCache);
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

    /* Oleaje animado */
    for (let i = 0; i < 26; i += 1) {
      const nx = hash2(i * 5 + 1, 9);
      const ny = hash2(i * 3 + 7, 21) * 0.55;
      const x = Math.round(nx * W + Math.sin(t * 0.5 + i) * 3);
      const y = Math.round(ny * H + (layout.narrow ? 0 : 2));
      if (!seaEdgePx(layout.narrow, W, H, x, y)) continue;
      const alpha = 0.25 + 0.25 * Math.sin(t * 0.9 + i * 1.7);
      ctx.globalAlpha = Math.max(0.08, alpha);
      rect(x, y, layout.narrow ? 1 : 4, layout.narrow ? 4 : 1, '#9fdce0');
    }
    ctx.globalAlpha = 1;

    /* Lucecitas parpadeantes en campus, centro y bahía */
    const wpPts = [1, 2, 3, 4].map((wp) => {
      const idx = Math.min(layout.samples.length - 1, (wp - 1) * 24);
      return layout.samples[idx] ?? layout.startPoint;
    });
    const lightSeeds: Array<[number, number, number]> = [];
    for (let i = 0; i < 10; i += 1) {
      const base = wpPts[i % 3] ?? layout.startPoint;
      lightSeeds.push([
        base[0] + (hash2(i * 7, 3) - 0.5) * W * 0.11,
        base[1] + (hash2(i * 11, 5) - 0.5) * H * 0.09,
        i,
      ]);
    }
    for (const [lx, ly, i] of lightSeeds) {
      const p = 0.5 + 0.5 * Math.sin(t * (1.1 + (i % 3) * 0.4) + i * 1.9);
      ctx.globalAlpha = 0.35 + p * 0.55;
      rect(lx, ly, 1, 1, i % 2 === 0 ? '#ffe6ae' : '#ffb85c');
    }
    ctx.globalAlpha = 1;

    /* Hilo de luz: recorrido encendido hasta el progreso actual */
    const total = layout.samples.length;
    const limit = this.progress * layout.length;
    let head: Point = layout.startPoint;
    let lastDrawn: [number, number] | null = null;

    for (let i = 0; i < total; i += 1) {
      const dist = layout.cum[i] ?? 0;
      if (dist > limit) break;
      const p = layout.samples[i]!;
      const x = Math.round(p[0]);
      const y = Math.round(p[1]);
      head = p;
      if (lastDrawn && lastDrawn[0] === x && lastDrawn[1] === y) continue;
      lastDrawn = [x, y];
      // Halo.
      ctx.globalAlpha = 0.14;
      rect(x - 2, y - 2, 5, 5, '#ffcf7a');
      ctx.globalAlpha = 0.32;
      rect(x - 1, y - 1, 3, 3, '#ffd27a');
      ctx.globalAlpha = 0.95;
      rect(x, y, 1, 1, '#fff1cc');
    }
    ctx.globalAlpha = 1;

    // Chispas que viajan por el hilo.
    if (this.progress > 0.02) {
      for (let k = 0; k < 4; k += 1) {
        const frac = ((t * 0.12 + k * 0.23) % 1) * this.progress;
        const dist = frac * layout.length;
        const p = sampleAt(layout, dist);
        const x = Math.round(p[0]);
        const y = Math.round(p[1]);
        ctx.globalAlpha = 0.55;
        rect(x - 1, y - 1, 3, 3, '#ffe6ae');
        ctx.globalAlpha = 1;
        rect(x, y, 1, 1, '#fffbe8');
      }
    }

    /* Cabeza del hilo */
    const hx = Math.round(head[0]);
    const hy = Math.round(head[1]);
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    ctx.globalAlpha = 0.16 + pulse * 0.16;
    ctx.fillStyle = '#ffe2a0';
    ctx.fillRect(hx - 5, hy - 5, 11, 11);
    ctx.globalAlpha = 1;
    rect(hx - 2, hy, 5, 1, '#fff1cc');
    rect(hx, hy - 2, 1, 5, '#fff1cc');
    rect(hx - 1, hy - 1, 3, 3, '#ffd27a');
    rect(hx, hy, 1, 1, '#fffbe8');

    /* Nodos de los waypoints: apagados antes de llegar, encendidos al pasar */
    const wpPx = [0, 1, 2, 3].map((i) => {
      const idx = Math.min(layout.samples.length - 1, i * 24);
      return layout.samples[idx] ?? layout.startPoint;
    });
    for (let i = 0; i < wpPx.length; i += 1) {
      const p = wpPx[i]!;
      const x = Math.round(p[0]);
      const y = Math.round(p[1]);
      const wpFrac = layout.waypointFractions[i] ?? 0;
      const lit = this.progress >= wpFrac - 0.002 && this.progress > 0.001;
      const p2 = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.4);
      if (!lit) {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = 'rgba(214, 236, 238, 0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - 3.5, y - 3.5, 7, 7);
        ctx.globalAlpha = 1;
        rect(x, y, 1, 1, 'rgba(214, 236, 238, 0.75)');
      } else {
        ctx.globalAlpha = 0.2 + p2 * 0.16;
        ctx.fillStyle = '#ffd27a';
        ctx.fillRect(x - 6, y - 6, 13, 13);
        ctx.globalAlpha = 1;
        rect(x - 3, y - 3, 7, 1, '#ffe6ae');
        rect(x - 3, y + 3, 7, 1, '#ffe6ae');
        rect(x - 3, y - 3, 1, 7, '#ffe6ae');
        rect(x + 3, y - 3, 1, 7, '#ffe6ae');
        rect(x - 1, y - 1, 3, 3, '#fff1cc');
        rect(x, y, 1, 1, '#ffffff');
      }
    }

    /* Borde de mapa: marco de puntitos */
    ctx.globalAlpha = 0.5;
    for (let x = 4; x < W - 4; x += 6) {
      rect(x, 4, 1, 1, 'rgba(190, 222, 226, 0.5)');
      rect(x, H - 5, 1, 1, 'rgba(190, 222, 226, 0.5)');
    }
    for (let y = 4; y < H - 4; y += 6) {
      rect(4, y, 1, 1, 'rgba(190, 222, 226, 0.5)');
      rect(W - 5, y, 1, 1, 'rgba(190, 222, 226, 0.5)');
    }
    ctx.globalAlpha = 1;
  }
}

function sampleAt(layout: CoastLayout, dist: number): Point {
  const samples = layout.samples;
  const cum = layout.cum;
  if (samples.length === 0) return [0, 0];
  if (dist <= 0) return samples[0]!;
  if (dist >= layout.length) return samples[samples.length - 1]!;
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if ((cum[mid] ?? 0) <= dist) lo = mid;
    else hi = mid;
  }
  const a = samples[lo]!;
  const b = samples[hi] ?? a;
  const ca = cum[lo] ?? 0;
  const cb = cum[hi] ?? ca + 1;
  const tt = (dist - ca) / Math.max(0.0001, cb - ca);
  return [a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt];
}
