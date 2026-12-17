/**
 * El atardecer de Taganga en tres vistas: mirador, playa y malecón.
 * En la playa, sostener la mirada hace que las dos orillas —el lago y el
 * mar— se encuentren en un solo punto de luz sobre el sol; del encuentro
 * baja un hilo hasta la pulsera de Mariana. Sin cartas ni personajes extra:
 * solo ella, el atardecer y la luz.
 */

import type { AvatarConfig } from '../avatar/options';
import type { Bracelet } from '../bracelet/logic';
import { bayerAt, hash2, valueNoise } from '../scenes/lakePaint';
import { seededRandom } from '../scenes/palette';
import { drawMariana, drawMarianaSilhouette, avatarColors } from './avatar';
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

export type SunsetView = 'mirador' | 'playa' | 'malecon';

const SKY_TOP: readonly RGB[] = [
  '#1b1538',
  '#2f1f52',
  '#52286a',
  '#83356e',
  '#bd4868',
  '#e96e58',
  '#ff9c58',
  '#ffc96e',
  '#ffe09a',
].map(hexToRgb);

const SEA: readonly RGB[] = [
  '#3a2a5c',
  '#5a3568',
  '#8a456e',
  '#c25c6c',
  '#ec8062',
  '#ffb06a',
  '#ffd68c',
].map(hexToRgb);

const SAND: readonly RGB[] = [
  '#6a3a56',
  '#8d4a5a',
  '#b5615e',
  '#d98062',
  '#f0a36a',
  '#ffc684',
].map(hexToRgb);

const HILL: readonly RGB[] = [
  '#1a1228',
  '#271a34',
  '#382440',
  '#4a2e4a',
].map(hexToRgb);

const SILHOUETTE = '#1a1024';
const RIM = '#ffcf86';
const SUN_CORE = '#fff0c4';
const SUN_MID = '#ffd27a';
const SUN_EDGE = '#ff9d5c';

interface ViewLayout {
  readonly horizonY: number;
  readonly sunX: number;
  readonly sunY: number;
  readonly sunR: number;
}

function viewLayout(view: SunsetView, W: number, H: number): ViewLayout {
  const horizonY = Math.round(H * (view === 'mirador' ? 0.46 : view === 'playa' ? 0.56 : 0.5));
  if (view === 'mirador') {
    return {
      horizonY,
      sunX: Math.round(W * 0.62),
      sunY: Math.round(H * 0.4),
      sunR: Math.max(5, Math.round(H * 0.085)),
    };
  }
  if (view === 'playa') {
    return {
      horizonY,
      sunX: Math.round(W * 0.55),
      sunY: Math.round(H * 0.5),
      sunR: Math.max(7, Math.round(H * 0.13)),
    };
  }
  return {
    horizonY,
    sunX: Math.round(W * 0.73),
    sunY: Math.round(H * 0.44),
    sunR: Math.max(5, Math.round(H * 0.09)),
  };
}

function skyPixel(ny: number, horizonNy: number, b: number): RGB {
  const t = Math.pow(clamp01(ny / Math.max(0.01, horizonNy)), 1.15);
  return rampColor(SKY_TOP, t, b, 0.9);
}

function paintBackdrop(
  view: SunsetView,
  W: number,
  H: number,
  layout: ViewLayout,
): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen(W, H);
  const img = ctx.createImageData(W, H);
  const data = img.data;
  const horizon = layout.horizonY;
  const narrow = W / H < 0.92;
  const rng = seededRandom(view === 'mirador' ? 0x51a1 : view === 'playa' ? 0xbeac : 0x3a7a);

  // Perfil de cerros lejanos en el horizonte.
  const ridge = new Int16Array(W);
  for (let x = 0; x < W; x += 1) {
    const nx = x / W;
    if (view === 'mirador') {
      const base = valueNoise(nx * 6.5 + 2.2, 1.3) * 0.05 + 0.015;
      ridge[x] = Math.round(horizon - base * H);
    } else if (view === 'playa') {
      const left = Math.pow(Math.max(0, 1 - nx / 0.34), 0.9) * (0.16 + valueNoise(nx * 8 + 1, 2) * 0.07);
      const right = Math.pow(Math.max(0, (nx - 0.72) / 0.28), 0.9) * (0.2 + valueNoise(nx * 7 + 4, 3) * 0.08);
      ridge[x] = Math.round(horizon - Math.max(left, right) * H);
    } else {
      const right = Math.pow(Math.max(0, (nx - 0.58) / 0.42), 0.78) * (0.24 + valueNoise(nx * 6 + 2, 2) * 0.09);
      const leftLow = Math.pow(Math.max(0, 1 - nx / 0.22), 1.1) * 0.06;
      ridge[x] = Math.round(horizon - Math.max(right, leftLow) * H);
    }
  }

  // Altura de la arena / primer plano.
  const shoreAt = (x: number): number => {
    const nx = x / W;
    if (view === 'mirador') {
      // El mirador está en lo alto: la bahía se ve abajo.
      const cove = Math.pow(Math.sin(clamp01((nx - 0.08) / 0.86) * Math.PI), 0.7);
      const back = horizon + (0.17 + 0.08 * (1 - cove)) * H;
      const fore = H * (0.78 - 0.16 * Math.exp(-Math.pow((nx - 0.18) / 0.32, 2)) + 0.05 * Math.sin(nx * 9 + 0.6));
      return Math.max(back, fore);
    }
    if (view === 'playa') {
      const wet = 0.74 - 0.035 * Math.sin(nx * Math.PI) + 0.02 * Math.sin(nx * 11 + 0.5);
      return H * wet;
    }
    return H * (0.84 - 0.06 * Math.exp(-Math.pow((nx - 0.68) / 0.36, 2)));
  };
  const shore = new Float32Array(W);
  for (let x = 0; x < W; x += 1) shore[x] = shoreAt(x);

  for (let y = 0; y < H; y += 1) {
    const ny = y / H;
    for (let x = 0; x < W; x += 1) {
      const nx = x / W;
      const b = bayerAt(x, y);
      let color: RGB;

      const r = ridge[x] ?? horizon;
      const edge = shore[x] ?? H;

      if (y < horizon && y >= r) {
        // Cerros lejanos con luz cálida en la cresta.
        const depth = clamp01((y - r) / Math.max(1, horizon - r));
        color = rampColor(HILL, 0.15 + depth * 0.6, b, 0.7);
        if (y - r < 1.2) color = mixRgb(color, hexToRgb('#d97a64'), 0.45);
      } else if (y < horizon) {
        color = skyPixel(ny, horizon / H, b);
        // Nubes largas teñidas de coral.
        const cloudBand = valueNoise(nx * 3.2 + 4.5, ny * 14 + 1.2);
        const cloudLine = Math.sin(ny * 42 + nx * 3.1) * 0.5 + 0.5;
        if (
          cloudBand > 0.62 &&
          ny > 0.14 &&
          ny < (horizon / H) * 0.78 &&
          cloudLine > 0.35
        ) {
          const warm = clamp01((ny - 0.1) / (horizon / H));
          color = mixRgb(color, hexToRgb('#ff8a6e'), 0.28 + warm * 0.34);
        }
      } else if (y < edge) {
        // Mar: reflejo cálido bajo el sol.
        const depth = clamp01((y - horizon) / Math.max(1, H * 0.34));
        const seaT = clamp01((y - horizon) / Math.max(1, edge - horizon));
        color = rampColor(SEA, Math.pow(seaT, 0.9) * 0.85 + depth * 0.1, b, 0.85);
        const sunPath =
          Math.exp(-Math.pow((x - layout.sunX) / (W * (0.07 + seaT * 0.12)), 2)) *
          Math.exp(-Math.pow(seaT / 0.75, 2));
        if (sunPath > 0.28) color = mixRgb(color, hexToRgb('#ffd88e'), clamp01(sunPath * 0.75));
        // Brillos horizontales de olas.
        const glint = Math.sin(y * 1.7 + valueNoise(nx * 18, y * 0.4) * 6 + nx * 9);
        if (glint > 0.88 && b > 0.4) color = mixRgb(color, hexToRgb('#ffe7b0'), 0.55);
      } else {
        if (view === 'playa') {
          // Arena molida y franja de espuma.
          const wetT = clamp01((y - edge) / (H * 0.14));
          color = rampColor(SAND, 0.55 + wetT * 0.42, b, 0.85);
          const grain = hash2(x * 3 + 1, y * 5 + 7);
          if (grain < 0.08) color = mixRgb(color, hexToRgb('#7a4658'), 0.35);
          else if (grain > 0.93) color = mixRgb(color, hexToRgb('#ffe1a8'), 0.45);
          const reflect =
            Math.exp(-Math.pow((x - layout.sunX) / (W * 0.16), 2)) * Math.exp(-wetT * 2.6);
          if (reflect > 0.2) color = mixRgb(color, hexToRgb('#ffd68c'), clamp01(reflect * 0.72));
          const foam = Math.abs(y - edge);
          if (foam < 1.4) color = mixRgb(hexToRgb('#fff1d2'), color, 0.18 + b * 0.2);
        } else if (view === 'mirador') {
          // Arena de la bahía vista desde arriba y matorral seco.
          const fromShore = y - edge;
          const sandT = clamp01((y - horizon) / Math.max(1, H - horizon));
          color = rampColor(SAND, 0.38 + sandT * 0.34 + Math.min(0.2, fromShore / Math.max(1, H * 0.2)), b, 0.85);
          const grain = hash2(x * 5 + 3, y * 3 + 1);
          if (grain < 0.1) color = mixRgb(color, hexToRgb('#6c3c50'), 0.4);
          if (fromShore < 1.6) color = mixRgb(hexToRgb('#fff1d2'), color, 0.2 + b * 0.2);
          // Matorrales oscuros en primer plano.
          const fore = H * (0.86 - 0.05 * Math.sin(nx * 13 + 1.1));
          if (y > fore) {
            color = rampColor(HILL, 0.5 + ((y - fore) / (H - fore)) * 0.4, b, 0.75);
            const bush = valueNoise(nx * 26 + 2, y * 0.12);
            if (bush > 0.58 && y < fore + H * 0.09) color = rampColor(HILL, 0.24, b, 0.6);
          }
        } else {
          // Malecón: agua hasta la orilla baja y madera al frente.
          const woodTop = H * 0.82;
          if (y < woodTop) {
            const seaT = clamp01((y - horizon) / Math.max(1, woodTop - horizon));
            color = rampColor(SEA, 0.3 + seaT * 0.55, b, 0.85);
            const sunPath =
              Math.exp(-Math.pow((x - layout.sunX) / (W * (0.06 + seaT * 0.12)), 2)) *
              Math.exp(-Math.pow((seaT - 0.4) / 0.5, 2));
            if (sunPath > 0.25) color = mixRgb(color, hexToRgb('#ffd88e'), clamp01(sunPath * 0.76));
            const glint = Math.sin(y * 1.9 + nx * 13 + valueNoise(nx * 15, y * 0.3) * 5);
            if (glint > 0.88) color = mixRgb(color, hexToRgb('#ffe7b0'), 0.5);
          } else {
            // Tablones del malecón en perspectiva.
            const row = Math.floor((y - woodTop) / Math.max(2, H * 0.022));
            const plankShade = row % 2 === 0 ? '#6b3c42' : '#59313c';
            color = rampColor([hexToRgb('#3a2232'), hexToRgb(plankShade), hexToRgb('#8a5048')], clamp01((y - woodTop) / (H - woodTop)) * 0.8, b, 0.8);
            const seam = (y - woodTop) % Math.max(2, H * 0.022);
            if (seam < 1) color = hexToRgb('#2c1826');
            const post = (x + Math.floor((y - woodTop) / Math.max(2, H * 0.022)) * 7) % 26;
            if (post === 0) color = mixRgb(color, hexToRgb('#2c1826'), 0.6);
          }
        }
      }

      // Resplandor del sol (halo) sobre cielo y mar.
      const dx = x - layout.sunX;
      const dy = y - layout.sunY;
      const dist = Math.hypot(dx, dy * 1.12);
      const halo = layout.sunR * 4.4;
      if (dist < halo) {
        const g = Math.pow(1 - dist / halo, 2.2) * 0.5;
        color = mixRgb(color, hexToRgb('#ffb46e'), Math.min(0.55, g * 0.62));
      }
      // Disco solar.
      if (y <= horizon && dist < layout.sunR) {
        const core = dist < layout.sunR * 0.62;
        color = core
          ? mixRgb(hexToRgb(SUN_CORE), hexToRgb(SUN_MID), clamp01(dist / layout.sunR))
          : mixRgb(hexToRgb(SUN_MID), hexToRgb(SUN_EDGE), clamp01((dist - layout.sunR * 0.62) / (layout.sunR * 0.38)));
        // Bandas horizontales mínimas para el look pixel.
        if (Math.round(y) % 3 === 0 && dist > layout.sunR * 0.35) {
          color = mixRgb(color, hexToRgb('#f08058'), 0.22);
        }
      }

      const i = (y * W + x) * 4;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Estrellas tenues arriba.
  const stars = Math.round((W * H) / 5200);
  for (let i = 0; i < stars; i += 1) {
    const sx = Math.round(rng() * W);
    const sy = Math.round(rng() * H * (layout.horizonY / H) * 0.38);
    const a = 0.3 + rng() * 0.5;
    ctx.fillStyle = `rgba(255, 240, 210, ${a.toFixed(2)})`;
    ctx.fillRect(sx, sy, 1, 1);
  }

  // Palmeras en silueta para playa y malecón.
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  };

  if (view === 'playa') {
    drawPalm(rect, Math.round(W * (narrow ? 0.1 : 0.1)), Math.round(H * 0.86), Math.round(H * 0.34), 1);
    drawPalm(rect, Math.round(W * (narrow ? 0.9 : 0.93)), Math.round(H * 0.84), Math.round(H * 0.28), -1);
  } else if (view === 'malecon') {
    drawPalm(rect, Math.round(W * 0.09), Math.round(H * 0.83), Math.round(H * 0.3), 1);
  } else if (view === 'mirador') {
    // Rocas del mirador.
    const rx = Math.round(W * 0.2);
    const ry = Math.round(H * 0.84);
    rect(rx - 14, ry, 34, 9, '#2a1c32');
    rect(rx - 10, ry - 4, 24, 5, '#35243c');
    rect(rx - 6, ry - 6, 14, 3, '#46304a');
    rect(rx + 6, ry - 5, 8, 2, RIM);
  }

  // Casitas bajas del malecón (silueta con ventanitas).
  if (view === 'malecon') {
    const houses = Math.round(W * 0.06);
    for (let i = 0; i < 4; i += 1) {
      const hx = houses + i * Math.round(W * 0.075);
      const hh = Math.round(H * (0.09 + (i % 2) * 0.03));
      const hy = Math.round(H * 0.82) - hh;
      rect(hx, hy, Math.round(W * 0.062), hh, '#2a1a30');
      rect(hx - 1, hy, Math.round(W * 0.066), 2, '#3b2538');
      if (i % 2 === 0) rect(hx + 3, hy + 5, 2, 2, '#ffd27a');
      else rect(hx + 5, hy + 6, 2, 2, '#ffb86a');
    }
  }

  return canvas;
}

type RectFn = (x: number, y: number, w: number, h: number, c: string) => void;

function drawPalm(rect: RectFn, x: number, baseY: number, height: number, dir: number): void {
  const lean = Math.round(height * 0.16) * dir;
  const topX = x + lean;
  const topY = baseY - height;
  for (let s = 0; s <= height; s += 1) {
    const t = s / Math.max(1, height);
    const tx = x + lean * t * t;
    const ty = baseY - s;
    const w = s < height * 0.1 ? 3 : s < height * 0.5 ? 2 : 1;
    rect(tx, ty, w, 1, s % 4 === 0 ? '#241528' : '#1c1022');
  }
  const fronds = [
    [-1, -0.18],
    [-0.66, -0.62],
    [0.7, -0.56],
    [1, -0.1],
    [0.28, 0.4],
    [-0.36, 0.34],
  ];
  for (let f = 0; f < fronds.length; f += 1) {
    const dx = fronds[f]?.[0] ?? 0;
    const dy = fronds[f]?.[1] ?? 0;
    const len = height * (f % 2 === 0 ? 0.46 : 0.4);
    for (let s = 1; s <= len; s += 1) {
      const tt = s / len;
      const fx = topX + dx * len * tt;
      const fy = topY + dy * len * tt + tt * tt * len * 0.34;
      rect(fx, fy, 2, 1, f % 2 === 0 ? '#231428' : '#1a0f20');
      if (tt > 0.35 && s % 2 === 0) rect(fx + 1, fy + 1, 1, 1, '#1a0f20');
    }
  }
  rect(topX - 2, topY - 1, 5, 3, '#221326');
}

export class SunsetScene extends PixelScene {
  private view: SunsetView = 'mirador';
  private avatar: AvatarConfig | null = null;
  private bracelet: Bracelet | null = null;
  private kiss = 0;
  private bg: HTMLCanvasElement | null = null;
  private bgView: SunsetView | null = null;
  private layoutCache: ViewLayout | null = null;

  setView(view: SunsetView): void {
    if (this.view === view) return;
    this.view = view;
    this.rebuild();
    this.refresh();
  }

  get currentView(): SunsetView {
    return this.view;
  }

  setAvatar(avatar: AvatarConfig): void {
    this.avatar = avatar;
    this.refresh();
  }

  setBracelet(bracelet: Bracelet | null): void {
    this.bracelet = bracelet;
    this.refresh();
  }

  /** 0 = separados; 1 = beso completo. */
  setKiss(progress: number): void {
    const next = clamp01(progress);
    if (Math.abs(next - this.kiss) < 0.001) return;
    this.kiss = next;
    this.refresh();
  }

  get kissProgress(): number {
    return this.kiss;
  }

  private rebuild(): void {
    if (this.W <= 1) return;
    this.layoutCache = viewLayout(this.view, this.W, this.H);
    this.bg = paintBackdrop(this.view, this.W, this.H, this.layoutCache);
    this.bgView = this.view;
  }

  protected override onResize(): void {
    this.rebuild();
  }

  protected draw(time: number): void {
    if (!this.bg || this.bgView !== this.view || !this.layoutCache) this.rebuild();
    const ctx = this.ctx;
    const { W, H } = this;
    const layout = this.layoutCache;
    const bg = this.bg;
    if (!bg || !layout) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg, 0, 0);

    const t = time;
    const rect = (x: number, y: number, w: number, h: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    };

    // Respiración del sol.
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.9);
    ctx.globalAlpha = 0.08 + pulse * 0.05;
    const glow = ctx.createRadialGradient(
      layout.sunX,
      layout.sunY,
      layout.sunR * 0.4,
      layout.sunX,
      layout.sunY,
      layout.sunR * 3.4,
    );
    glow.addColorStop(0, 'rgba(255, 214, 140, 0.9)');
    glow.addColorStop(1, 'rgba(255, 150, 100, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;

    // Brillos del agua.
    const seaTop = layout.horizonY;
    const seaBottom = this.view === 'playa' ? H * 0.74 : this.view === 'mirador' ? H * 0.64 : H * 0.82;
    for (let i = 0; i < 20; i += 1) {
      const nx = hash2(i * 5 + 3, 11);
      const ny = seaTop + hash2(i * 3 + 1, 17) * (seaBottom - seaTop);
      const x = Math.round(nx * W + Math.sin(t * 0.7 + i) * 2);
      const a = 0.22 + 0.32 * Math.max(0, Math.sin(t * 1.1 + i * 1.9));
      if (a < 0.25) continue;
      ctx.globalAlpha = a;
      rect(x, ny, i % 3 === 0 ? 5 : 3, 1, i % 4 === 0 ? '#ffe7b0' : '#ffc98a');
    }
    ctx.globalAlpha = 1;

    if (this.view === 'mirador') {
      this.drawMirador(ctx, W, H, layout, t, rect);
    } else if (this.view === 'playa') {
      this.drawPlaya(ctx, W, H, layout, t, rect);
    } else {
      this.drawMalecon(ctx, W, H, layout, t, rect);
    }

    // Aves lejanas.
    for (let i = 0; i < 3; i += 1) {
      const bx = ((hash2(i, 41) * W + t * (3 + i * 1.2)) % (W + 18)) - 9;
      const by = H * (0.15 + i * 0.05) + Math.sin(t * 0.8 + i) * 2;
      const flap = Math.sin(t * 5 + i * 2) > 0 ? 1 : 0;
      ctx.globalAlpha = 0.5;
      rect(bx - 2, by + flap, 2, 1, '#2a1834');
      rect(bx, by, 1, 1, '#2a1834');
      rect(bx + 1, by + flap, 2, 1, '#2a1834');
    }
    ctx.globalAlpha = 1;

    // Viñeta cálida.
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    vig.addColorStop(0, 'rgba(20, 10, 32, 0)');
    vig.addColorStop(1, 'rgba(20, 10, 32, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  private drawMirador(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    _layout: ViewLayout,
    t: number,
    rect: (x: number, y: number, w: number, h: number, color: string) => void,
  ): void {
    // Hierba seca en las esquinas inferiores.
    const rng = seededRandom(0x91a2);
    for (let i = 0; i < 26; i += 1) {
      const gx = Math.round(rng() * W);
      const gy = Math.round(H * (0.86 + rng() * 0.1));
      const gh = 2 + Math.round(rng() * 5);
      const sway = Math.round(Math.sin(t * 1.4 + i) * 0.8);
      rect(gx + sway, gy - gh, 1, gh, i % 3 === 0 ? '#7a5a3e' : '#5c3d34');
    }
    // Mariana sentada en la roca, mirando la bahía.
    const avatar = this.avatar;
    if (avatar) {
      const s = Math.max(1, Math.round(H / 150));
      const x = Math.round(W * 0.2);
      const y = Math.round(H * 0.845);
      // Resplandor de borde cálido.
      ctx.fillStyle = 'rgba(255, 190, 110, 0.10)';
      ctx.fillRect(x - 4 * s, y - 19 * s, 13 * s, 21 * s);
      drawMariana(ctx, x, y, avatar, { scale: s, sitting: true, bracelet: this.bracelet, glow: Boolean(this.bracelet) });
    }
  }

  private drawPlaya(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    layout: ViewLayout,
    t: number,
    rect: (x: number, y: number, w: number, h: number, color: string) => void,
  ): void {
    const p = smoothstep(0, 1, this.kiss);
    const narrow = W / H < 0.92;
    const s = Math.max(1.2, H / (narrow ? 145 : 140));
    const baseY = Math.round(H * (narrow ? 0.7 : 0.86));
    const baseX = Math.round(W * (narrow ? 0.17 : 0.27));
    const avatar = this.avatar;
    const hairTone = avatar ? avatarColors(avatar).hair : '#231428';
    const fallback = { hair: 'ondas', hairColor: 'castano', skin: 'canela', outfit: 'mar', accessory: 'sol' } as const;

    // Sombra larga hacia el frente.
    ctx.fillStyle = 'rgba(30, 12, 34, 0.28)';
    ctx.fillRect(baseX - Math.round(8 * s), baseY + Math.round(1 * s), Math.round(24 * s), Math.max(1, Math.round(2 * s)));

    // Mariana, sola frente al mar; la luz hace el resto.
    drawMarianaSilhouette(ctx, baseX, baseY, avatar ?? fallback, SILHOUETTE, {
      scale: s,
      sitting: true,
      hairColor: hairTone,
      bracelet: this.bracelet,
    });

    // Pulsera: punto de luz en la muñeca.
    const wristX = baseX + 5 * s;
    const wristY = baseY - 7 * s;
    if (this.bracelet) {
      const tw = 0.6 + 0.4 * Math.sin(t * 2.2);
      ctx.globalAlpha = 0.35 * tw;
      ctx.fillStyle = '#ffd88e';
      ctx.fillRect(Math.round(wristX - 3 * s), Math.round(wristY - 2 * s), Math.round(6 * s), Math.round(5 * s));
      ctx.globalAlpha = 1;
      rect(wristX, wristY, s, s, '#ffe8b0');
    }

    // Dos estelas de luz, una por cada orilla, surgen del horizonte y se
    // encuentran sobre el sol. Del encuentro baja un hilo hasta la pulsera.
    const meetX = layout.sunX;
    const meetY = Math.round(layout.sunY - layout.sunR * 0.55);
    const fromY = layout.horizonY + 2;
    const trail = (fromX: number, ctrlX: number, ctrlY: number, color: string): void => {
      const steps = Math.round(30 * p);
      for (let i = 1; i <= steps; i += 1) {
        const k = i / 30;
        const x = (1 - k) * (1 - k) * fromX + 2 * (1 - k) * k * ctrlX + k * k * meetX;
        const y = (1 - k) * (1 - k) * fromY + 2 * (1 - k) * k * ctrlY + k * k * meetY;
        const twinkle = 0.55 + 0.45 * Math.sin(t * 3 + i * 1.7);
        ctx.globalAlpha = 0.85 * twinkle * Math.min(1, p * 1.8);
        rect(x, y, 1, 1, color);
      }
      ctx.globalAlpha = 1;
    };
    trail(W * 0.14, W * 0.3, layout.sunY - H * 0.18, '#cfe0ff');
    trail(W * 0.88, W * 0.74, layout.sunY - H * 0.24, '#ffd88e');

    // Hilo del encuentro a la muñeca de Mariana.
    const threadP = smoothstep(0.1, 1, p);
    if (threadP > 0) {
      const ctrlX = meetX + (wristX - meetX) * 0.45;
      const ctrlY = meetY - H * 0.08;
      const steps = Math.round(34 * threadP);
      for (let i = 1; i <= steps; i += 1) {
        const k = i / 34;
        const x = (1 - k) * (1 - k) * meetX + 2 * (1 - k) * k * ctrlX + k * k * wristX;
        const y = (1 - k) * (1 - k) * meetY + 2 * (1 - k) * k * ctrlY + k * k * wristY;
        const a = 0.65 + 0.3 * Math.sin(t * 2.4 + i);
        ctx.globalAlpha = Math.max(0.25, a) * threadP;
        rect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? '#ffe6ac' : '#fff6d8');
      }
      ctx.globalAlpha = 1;
    }

    // El encuentro: un solo brillo sobre el sol.
    if (this.kiss >= 0.999) {
      const bloom = Math.min(1, (this.kiss - 0.999) * 4 + 1);
      ctx.globalAlpha = 0.3 * bloom;
      const g = ctx.createRadialGradient(meetX, meetY, 2, meetX, meetY, Math.round(W * 0.09));
      g.addColorStop(0, 'rgba(255, 235, 180, 0.95)');
      g.addColorStop(0.45, 'rgba(255, 180, 130, 0.35)');
      g.addColorStop(1, 'rgba(255, 150, 110, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(meetX - W * 0.12, meetY - W * 0.12, W * 0.24, W * 0.24);
      ctx.globalAlpha = 1;

      // Destellos en cruz de 3 px.
      const spark = (sx: number, sy: number, size: number, color: string, alpha: number): void => {
        ctx.globalAlpha = alpha;
        rect(sx - size, sy, size * 2 + 1, 1, color);
        rect(sx, sy - size, 1, size * 2 + 1, color);
        ctx.globalAlpha = 1;
      };
      spark(
        Math.round(meetX),
        Math.round(meetY - Math.sin(t * 1.6) * 2),
        2,
        '#fff3cf',
        0.72 + 0.28 * Math.sin(t * 2.4),
      );
      for (let i = 0; i < 7; i += 1) {
        const rise = ((t * 7 + i * 5) % 26) / 26;
        const sx = meetX + Math.round(Math.sin(i * 2.3 + t * 0.8) * (8 + i * 2));
        const sy = meetY - 8 - Math.round(rise * H * 0.14);
        const a = (1 - rise) * 0.7;
        if (a > 0.05) spark(sx, sy, i % 3 === 0 ? 1 : 0, i % 2 === 0 ? '#ffe6ac' : '#ffb4a0', a);
      }
      // El reflejo del encuentro sobre el agua.
      ctx.globalAlpha = 0.22;
      for (let i = 0; i < 4; i += 1) {
        const ry = layout.horizonY + 4 + i * 4;
        const rw = W * (0.08 - i * 0.012);
        rect(meetX - rw / 2 + Math.sin(t + i) * 2, ry, rw, 1, '#ffd88e');
      }
      ctx.globalAlpha = 1;
    } else if (this.kiss > 0.02) {
      // Mientras se acercan, una chispa tímida en el punto de encuentro.
      const a = 0.35 + 0.3 * Math.sin(t * 3.2);
      ctx.globalAlpha = a * this.kiss;
      rect(meetX, meetY - 1, 1, 1, '#ffe6ac');
      rect(meetX - 1, meetY - 2, 1, 1, '#ffe6ac');
      rect(meetX + 1, meetY - 2, 1, 1, '#ffe6ac');
      ctx.globalAlpha = 1;
    }

    // Olas mínimas llegando a la arena.
    for (let i = 0; i < 3; i += 1) {
      const lag = Math.sin(t * 0.7 + i * 1.4) * 3;
      const y = H * 0.735 + i * 3 + lag;
      ctx.globalAlpha = 0.22 - i * 0.05;
      rect(W * 0.12 + i * 7, y, W * (0.62 - i * 0.1), 1, '#ffe9c4');
    }
    ctx.globalAlpha = 1;
  }

  private drawMalecon(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    layout: ViewLayout,
    t: number,
    rect: (x: number, y: number, w: number, h: number, color: string) => void,
  ): void {
    const narrow = W / H < 0.92;

    // Lanchas meciéndose en la bahía.
    const boatDefs: Array<[number, number, number, string, string]> = narrow
      ? [
          [0.56, 0.68, 1, '#e07a5f', '#9c4a3c'],
          [0.8, 0.74, 0.85, '#5cb8c4', '#2c7484'],
        ]
      : [
          [0.52, 0.67, 1, '#e07a5f', '#9c4a3c'],
          [0.76, 0.72, 0.9, '#5cb8c4', '#2c7484'],
          [0.64, 0.76, 0.8, '#ffd166', '#b0842c'],
        ];
    for (let i = 0; i < boatDefs.length; i += 1) {
      const [nx, ny, size, color, dark] = boatDefs[i]!;
      const bw = Math.max(8, Math.round(W * 0.034 * size));
      const bh = Math.max(2, Math.round(H * 0.014 * size));
      const bx = Math.round(nx * W + Math.sin(t * 0.45 + i * 1.4) * 2);
      const by = Math.round(ny * H + Math.sin(t * 1.1 + i * 1.7) * 1.4);
      ctx.globalAlpha = 0.25;
      rect(bx - bw * 0.7, by + bh + 2, bw * 1.4, 1, dark);
      ctx.globalAlpha = 1;
      rect(bx - bw * 0.5, by - bh, bw, bh, color);
      rect(bx - bw * 0.64, by, bw * 1.28, Math.max(2, bh), dark);
      rect(bx - bw * 0.5, by - bh, bw, 1, '#fff3da');
      rect(bx - 1, by - bh - Math.max(2, Math.round(2.2 * size)), Math.round(bw * 0.32), Math.max(2, Math.round(2.2 * size)), '#f4e4c8');
      rect(bx + Math.round(bw * 0.3), by - bh - Math.round(6 * size), 1, Math.round(6 * size), '#3a2230');
      rect(bx + Math.round(bw * 0.3), by - bh - Math.round(6 * size), 2, 1, '#ffd166');
    }

    // Farolillos del malecón.
    const posts = [0.13, 0.34, 0.55, 0.76, 0.97];
    for (let i = 0; i < posts.length; i += 1) {
      const px = Math.round(posts[i]! * W);
      const py = Math.round(H * 0.78 - i * H * 0.008);
      rect(px, py, 2, Math.round(H * 0.1), '#2c1826');
      const flick = 0.6 + 0.4 * Math.sin(t * 1.7 + i * 1.3);
      ctx.globalAlpha = 0.16 + flick * 0.12;
      rect(px - 4, py - 4, 10, 9, '#ffd27a');
      ctx.globalAlpha = 1;
      rect(px - 1, py - 2, 4, 3, '#ffe7b0');
      rect(px, py + 1, 2, 3, '#2c1826');
    }

    // Mariana paseando por el malecón.
    const avatar = this.avatar;
    if (avatar) {
      const s = Math.max(1, Math.round(H / 145));
      const bob = Math.round(Math.sin(t * 1.8) * 0.5);
      const mx = Math.round(W * (narrow ? 0.42 : 0.38));
      const my = Math.round(H * 0.88) + bob;
      if (this.bracelet) {
        ctx.globalAlpha = 0.2 + 0.1 * Math.sin(t * 2.2);
        rect(mx - 3 * s, my - 13 * s, 11 * s, 14 * s, '#ffd88e');
        ctx.globalAlpha = 1;
      }
      drawMariana(ctx, mx, my, avatar, {
        scale: s,
        bracelet: this.bracelet,
        glow: Boolean(this.bracelet),
      });
      // Reflejo cálido del borde del sol.
      ctx.fillStyle = 'rgba(255, 190, 120, 0.10)';
      ctx.fillRect(mx + s, my - 18 * s, 3 * s, 18 * s);
    }

    // Resplandor del sol sobre el horizonte.
    ctx.globalAlpha = 0.1;
    rect(layout.sunX - W * 0.08, layout.horizonY - 2, W * 0.16, 3, '#ffe0a0');
    ctx.globalAlpha = 1;
  }
}
