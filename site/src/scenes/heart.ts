import { clamp01, easeOutCubic, smoothstep } from '../lib/math';
import type { SceneContext } from './base';
import { PixelScene } from './pixel';

/**
 * El corazón: una matriz densa de glifos de color, inspirada en el concepto
 * `11-heart-matrix` de ascii-lab-public (MIT), pero dibujada desde cero para
 * SOLAZ con Canvas 2D. Sin texto legible ni contadores: solo un corazón lleno
 * de luz que late, con brillo, lluvia tenue de caracteres y destellos.
 */

const HEART_GLYPHS = 'MW#@%&8B0QHKXVN*+=~:;'.split('');
const RAIN_GLYPHS = '01#%&@MW*/+=<>~'.split('');

interface HeartCell {
  /** Coordenadas normalizadas del corazón (-1.25..1.25, -1.1..1.25). */
  x: number;
  y: number;
  /** Profundidad interior 0..1 (borde → centro). */
  depth: number;
  /** Semilla individual para variar color y pulso. */
  seed: number;
  glyph: string;
  /** Tinte 0..1: desplaza la paleta por celda. */
  hue: number;
}

interface RainColumn {
  x: number;
  speed: number;
  phase: number;
  length: number;
  glyphs: string[];
  tone: number;
}

interface Spark {
  angle: number;
  radius: number;
  speed: number;
  phase: number;
  size: number;
  tone: number;
}

function heartField(x: number, y: number): number {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function generateCells(): HeartCell[] {
  const cells: HeartCell[] = [];
  const cols = 64;
  const rows = 62;
  const minX = -1.28;
  const maxX = 1.28;
  const minY = -1.12;
  const maxY = 1.22;
  const stepX = (maxX - minX) / (cols - 1);
  const stepY = (maxY - minY) / (rows - 1);

  let index = 0;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      index += 1;
      // Un pequeño desorden vertical da textura de matriz viva, no de rejilla.
      const jitterX = (hash(index * 1.7) - 0.5) * stepX * 0.34;
      const jitterY = (hash(index * 2.3 + 5) - 0.5) * stepY * 0.34;
      const x = minX + col * stepX + jitterX;
      const y = minY + row * stepY + jitterY;
      const f = heartField(x, y);
      if (f > 0) continue;

      const depth = clamp01(-f * 1.9);
      const seed = hash(index * 3.1 + 9);
      const hue = clamp01(
        (x * 0.32 + 0.5) * 0.62 + (y * 0.2 + 0.5) * 0.28 + (seed - 0.5) * 0.2,
      );
      const glyphRoll = hash(index * 4.9 + 1.3) + depth * 0.35;
      const glyph =
        HEART_GLYPHS[Math.floor(glyphRoll * HEART_GLYPHS.length) % HEART_GLYPHS.length] ?? '#';
      cells.push({ x, y, depth, seed, glyph, hue });
    }
  }
  return cells;
}

function generateRain(): RainColumn[] {
  const columns: RainColumn[] = [];
  const count = 46;
  for (let i = 0; i < count; i += 1) {
    const length = 4 + Math.floor(hash(i * 5.3 + 2) * 9);
    const glyphs: string[] = [];
    for (let j = 0; j < length; j += 1) {
      glyphs.push(RAIN_GLYPHS[Math.floor(hash(i * 11.1 + j * 7.7) * RAIN_GLYPHS.length)] ?? '0');
    }
    columns.push({
      x: (i + 0.5) / count,
      speed: 0.045 + hash(i * 2.9 + 1.2) * 0.085,
      phase: hash(i * 8.3 + 4.1),
      length,
      glyphs,
      tone: hash(i * 6.1 + 0.4),
    });
  }
  return columns;
}

function generateSparks(): Spark[] {
  const sparks: Spark[] = [];
  for (let i = 0; i < 64; i += 1) {
    sparks.push({
      angle: hash(i * 2.1 + 0.7) * Math.PI * 2,
      radius: 1.05 + hash(i * 4.3 + 1.1) * 0.55,
      speed: (hash(i * 6.7 + 2.2) - 0.5) * 0.7,
      phase: hash(i * 9.1 + 3.3) * Math.PI * 2,
      size: 1 + hash(i * 3.7 + 0.5) * 2.2,
      tone: hash(i * 5.9 + 6.4),
    });
  }
  return sparks;
}

const HEART_PALETTE: Array<[number, [number, number, number]]> = [
  [0.0, [122, 92, 255]], // violeta
  [0.18, [201, 92, 255]], // orquídea
  [0.36, [255, 62, 154]], // magenta
  [0.56, [255, 105, 160]], // rosa intenso
  [0.74, [255, 132, 92]], // coral
  [0.88, [255, 196, 92]], // dorado
  [1.0, [255, 232, 208]], // núcleo cálido
];

function paletteColor(t: number, out: [number, number, number]): void {
  const k = clamp01(t);
  for (let i = 0; i < HEART_PALETTE.length - 1; i += 1) {
    const a = HEART_PALETTE[i]!;
    const b = HEART_PALETTE[i + 1]!;
    if (k >= a[0] && k <= b[0]) {
      const local = (k - a[0]) / Math.max(0.0001, b[0] - a[0]);
      out[0] = a[1][0] + (b[1][0] - a[1][0]) * local;
      out[1] = a[1][1] + (b[1][1] - a[1][1]) * local;
      out[2] = a[1][2] + (b[1][2] - a[1][2]) * local;
      return;
    }
  }
  const last = HEART_PALETTE[HEART_PALETTE.length - 1]![1];
  out[0] = last[0];
  out[1] = last[1];
  out[2] = last[2];
}

const rgba = (r: number, g: number, b: number, a: number): string =>
  `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${clamp01(a).toFixed(3)})`;

export class HeartScene extends PixelScene {
  private readonly cells = generateCells();
  private readonly rain = generateRain();
  private readonly sparks = generateSparks();
  private readonly glow = document.createElement('canvas');
  private readonly glowCtx: CanvasRenderingContext2D;
  private glowWidth = 120;
  private glowHeight = 75;
  private readonly tmp: [number, number, number] = [0, 0, 0];

  constructor(canvas: HTMLCanvasElement, context: SceneContext) {
    super(canvas, context, window, 2);
    const glowCtx = this.glow.getContext('2d');
    if (!glowCtx) throw new Error('No se pudo crear el brillo del corazón.');
    this.glowCtx = glowCtx;
  }

  protected onResize(width: number, height: number, _dpr: number): void {
    this.glowWidth = 132;
    this.glowHeight = Math.max(40, Math.round((this.glowWidth * height) / Math.max(1, width)));
    this.glow.width = this.glowWidth;
    this.glow.height = this.glowHeight;
  }

  protected draw(_delta: number, time: number): void {
    const ctx = this.ctx;
    const width = this.width;
    const height = this.height;
    const dpr = this.dpr;
    const reduced = this.context.reducedMotion ?? false;
    const audio = this.context.getAudioLevel();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    /* Fondo: casi negro con un aura magenta/cian muy viva. */
    ctx.fillStyle = '#040208';
    ctx.fillRect(0, 0, width, height);

    const cx = width * 0.5 + this.smoothPointer.x * (reduced ? 0 : 10);
    const cy = height * 0.5 - this.smoothPointer.y * (reduced ? 0 : 8);
    const fit = Math.min(width * 0.86, height * 0.72);
    const heartSize = fit / 2.42;
    const targetSize = fit / 2.05;

    // Aura de fondo (dos halos que laten con el corazón).
    const beatPhase = (time * 1.15) % 1;
    const lub = Math.exp(-beatPhase * 10);
    const dub = Math.exp(-Math.abs(beatPhase - 0.24) * 19) * 0.42;
    const beat = Math.min(1.5, (lub + dub) * (0.62 + audio * 0.95));

    const auraRadius = Math.max(width, height) * 0.62;
    const auraPink = ctx.createRadialGradient(cx, cy, 0, cx, cy, auraRadius);
    auraPink.addColorStop(0, rgba(255, 52, 140, 0.32 + beat * 0.12));
    auraPink.addColorStop(0.36, rgba(160, 40, 190, 0.16 + beat * 0.05));
    auraPink.addColorStop(0.7, rgba(40, 120, 180, 0.05));
    auraPink.addColorStop(1, 'rgba(4, 2, 8, 0)');
    ctx.fillStyle = auraPink;
    ctx.fillRect(0, 0, width, height);

    /* Lluvia tenue de caracteres (fondo de matriz). */
    const rainFont = Math.max(8, Math.min(13, Math.min(width, height) / 58));
    ctx.font = `500 ${rainFont.toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let c = 0; c < this.rain.length; c += 1) {
      const column = this.rain[c]!;
      const x = column.x * width;
      const fall = reduced ? column.phase : (column.phase + time * column.speed) % 1;
      const startY = fall * (height + rainFont * 12) - rainFont * 12;
      const tint =
        column.tone < 0.5
          ? [255, 92, 170]
          : column.tone < 0.8
            ? [92, 226, 255]
            : [255, 206, 120];
      for (let j = 0; j < column.length; j += 1) {
        const y = startY - j * rainFont * 1.35;
        if (y < -rainFont || y > height + rainFont) continue;
        const fade = (1 - j / column.length) * 0.34;
        ctx.fillStyle = rgba(tint[0]!, tint[1]!, tint[2]!, fade);
        const glyph = column.glyphs[j] ?? '0';
        ctx.fillText(glyph, x + Math.sin(time * 0.7 + c) * 2, y);
      }
    }

    /* Corazón: entrada suave, latido y paralaje. */
    const intro = reduced ? 1 : easeOutCubic(clamp01(time / 1.15));
    const scale = heartSize * (0.86 + 0.14 * intro) * (1 + beat * 0.045);
    const rotate = reduced ? 0 : Math.sin(time * 0.3) * 0.018 + this.smoothPointer.x * 0.03;
    const cosR = Math.cos(rotate);
    const sinR = Math.sin(rotate);

    // Centro visual del corazón (la ecuación va de -1 a +1.15 en y).
    const centerY = cy - 0.04 * scale;

    const cellCss = (this.cells.length > 0 ? targetSize / 30 : 1) * (0.95 + 0.08 * intro);
    const fontSize = Math.max(5.5, cellCss * 1.24);
    const glowCtx = this.glowCtx;
    const gw = this.glowWidth;
    const gh = this.glowHeight;
    glowCtx.setTransform(1, 0, 0, 1, 0, 0);
    glowCtx.globalCompositeOperation = 'source-over';
    glowCtx.clearRect(0, 0, gw, gh);
    glowCtx.globalCompositeOperation = 'lighter';
    const glowSx = gw / width;
    const glowSy = gh / height;

    ctx.font = `700 ${fontSize.toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalCompositeOperation = 'lighter';

    const sweep = reduced ? 0.5 : time * 1.25;
    const baseAlpha = intro;

    for (let i = 0; i < this.cells.length; i += 1) {
      const cell = this.cells[i]!;
      const ripple = reduced ? 0 : Math.sin(time * 2.2 + cell.seed * 14) * 0.035;
      const s = scale * (1 + ripple);
      const rx = cell.x * cosR - cell.y * sinR;
      const ry = cell.x * sinR + cell.y * cosR;
      const px = cx + rx * s;
      const py = centerY - (ry - 0.06) * s;

      // Color: paleta cálida/rosa por posición + barrido cian que recorre el corazón.
      const wave =
        Math.sin(cell.x * 2.4 - cell.y * 1.6 - sweep * 2.1 + cell.seed * 0.8) * 0.5 + 0.5;
      const sheen = smoothstep(0.72, 0.98, wave);
      const border = 1 - smoothstep(0.02, 0.4, cell.depth);
      const paletteT = clamp01(cell.hue * 0.84 + cell.depth * 0.24 + beat * 0.06);
      paletteColor(paletteT, this.tmp);
      let r = this.tmp[0];
      let g = this.tmp[1];
      let b = this.tmp[2];

      // El barrido aporta cian/blanco brillante.
      r = r + (120 - r) * sheen * 0.62;
      g = g + (238 - g) * sheen * 0.62;
      b = b + (255 - b) * sheen * 0.62;

      // El borde arde en magenta neón; el interior respira con el beat.
      r += border * 48 + beat * 18;
      g += border * 10 + beat * 5;
      b += border * 54 + beat * 14;

      const twinkle = 0.72 + 0.28 * Math.sin(time * 2.8 + cell.seed * 21);
      const alpha = clamp01(
        baseAlpha * (0.36 + 0.52 * cell.depth + border * 0.6) * twinkle * (0.92 + beat * 0.14),
      );

      ctx.fillStyle = rgba(r, g, b, alpha);
      ctx.fillText(cell.glyph, px, py);

      // Punto para el halo (canvas de baja resolución).
      const gx = px * glowSx;
      const gy = py * glowSy;
      const gs = Math.max(1.2, (fontSize * Math.max(glowSx, glowSy) * 0.9));
      glowCtx.fillStyle = rgba(r, g, b, alpha * 0.5);
      glowCtx.fillRect(gx - gs * 0.5, gy - gs * 0.5, gs, gs);
    }

    ctx.globalCompositeOperation = 'source-over';

    /* Halo difuso del corazón (se compone con luz aditiva). */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 0.62 + beat * 0.12;
    ctx.drawImage(this.glow, 0, 0, width, height);
    ctx.restore();

    /* Destellos que orbitan el corazón. */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sparkSize = Math.max(1, Math.min(width, height) / 420);
    for (let i = 0; i < this.sparks.length; i += 1) {
      const spark = this.sparks[i]!;
      const angle = spark.angle + (reduced ? 0 : time * spark.speed * 0.4);
      const radius = spark.radius * scale + beat * 14;
      const sx = cx + Math.cos(angle) * radius * 1.05;
      const sy = centerY + Math.sin(angle) * radius * 0.96;
      if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;
      const blink = 0.5 + 0.5 * Math.sin(time * 3 + spark.phase);
      if (blink < 0.15) continue;
      const size = spark.size * sparkSize * (0.8 + blink * 0.9) * (1 + beat * 0.3);
      const hue = spark.tone;
      const sr = hue < 0.34 ? 255 : hue < 0.67 ? 120 : 255;
      const sg = hue < 0.34 ? 118 : hue < 0.67 ? 236 : 214;
      const sb = hue < 0.34 ? 182 : hue < 0.67 ? 255 : 132;
      const sparkAlpha = (0.35 + 0.55 * blink) * intro;
      ctx.fillStyle = rgba(sr, sg, sb, sparkAlpha);
      ctx.beginPath();
      ctx.arc(sx, sy, size * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(sr, sg, sb, sparkAlpha * 0.5);
      ctx.lineWidth = Math.max(0.6, size * 0.18);
      const ray = size * 1.6;
      ctx.beginPath();
      ctx.moveTo(sx - ray, sy);
      ctx.lineTo(sx + ray, sy);
      ctx.moveTo(sx, sy - ray);
      ctx.lineTo(sx, sy + ray);
      ctx.stroke();
    }
    ctx.restore();

    // Aparición suave al entrar al capítulo.
    if (!reduced && time < 0.9) {
      const fade = 1 - smoothstep(0, 0.9, time);
      ctx.fillStyle = `rgba(4, 2, 8, ${(fade * 0.85).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }
}
