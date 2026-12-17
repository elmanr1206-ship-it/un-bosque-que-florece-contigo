/**
 * Cierre visual: las dos orillas (el lago de noche y Taganga al atardecer)
 * unidas por un mismo hilo de luz. Mariana está en el centro, con su pulsera.
 */

import type { AvatarConfig } from '../avatar/options';
import type { Bracelet } from '../bracelet/logic';
import { bayerAt, hash2, valueNoise } from '../scenes/lakePaint';
import { seededRandom } from '../scenes/palette';
import { drawMariana } from './avatar';
import {
  PixelScene,
  clamp01,
  createOffscreen,
  hexToRgb,
  mixRgb,
  rampColor,
  type RGB,
} from './surface';

const NIGHT_SKY: readonly RGB[] = [
  '#030712',
  '#071226',
  '#0d1f3c',
  '#152f54',
  '#1e446c',
  '#2a5c82',
].map(hexToRgb);

const DUSK_SKY: readonly RGB[] = [
  '#2a1b48',
  '#4a2860',
  '#7c3a6e',
  '#b84e68',
  '#e9785a',
  '#ffa95e',
  '#ffd180',
].map(hexToRgb);

const NIGHT_SEA: readonly RGB[] = [
  '#040c18',
  '#081a2c',
  '#0d2a40',
  '#143d58',
  '#1d5570',
].map(hexToRgb);

const DUSK_SEA: readonly RGB[] = [
  '#3a2856',
  '#5e3466',
  '#8c456c',
  '#c45c68',
  '#f08560',
  '#ffb870',
].map(hexToRgb);

function paintBackdrop(W: number, H: number, isleYFrac: number): HTMLCanvasElement {
  const { canvas, ctx } = createOffscreen(W, H);
  const img = ctx.createImageData(W, H);
  const data = img.data;
  const horizon = Math.round(H * 0.6);
  const sunX = Math.round(W * 0.82);
  const sunY = Math.round(H * 0.5);
  const sunR = Math.max(5, Math.round(H * 0.075));
  const moonX = Math.round(W * 0.16);
  const moonY = Math.round(H * 0.2);
  const moonR = Math.max(3, Math.round(H * 0.035));

  const ridgeAt = (x: number): number => {
    const nx = x / W;
    const left = Math.pow(Math.max(0, 1 - nx / 0.34), 1.15) * (0.1 + valueNoise(nx * 9 + 1, 2) * 0.05);
    const right = Math.pow(Math.max(0, (nx - 0.68) / 0.32), 0.9) * (0.17 + valueNoise(nx * 7 + 4, 3) * 0.08);
    return horizon - Math.round(Math.max(left, right) * H);
  };

  for (let y = 0; y < H; y += 1) {
    const ny = y / H;
    for (let x = 0; x < W; x += 1) {
      const nx = x / W;
      const b = bayerAt(x, y);
      const blend = clamp01((nx - 0.22) / 0.56 + (b - 0.5) * 0.12);
      let color: RGB;

      const ridge = ridgeAt(x);
      if (y < horizon && y >= ridge) {
        const leftHill = nx < 0.5;
        const depth = clamp01((y - ridge) / Math.max(1, horizon - ridge));
        const ramp = leftHill
          ? ([hexToRgb('#0a1526'), hexToRgb('#122238'), hexToRgb('#1a3048')] as const)
          : ([hexToRgb('#3a2244'), hexToRgb('#55304e'), hexToRgb('#753a56')] as const);
        color = rampColor(ramp, depth * 0.9, b, 0.8);
        // Lucecitas del campus a la izquierda; ventanitas a la derecha.
        if (y > horizon - 4 && hash2(x, 517) < 0.045) {
          color = leftHill ? hexToRgb('#ffd27a') : hexToRgb('#ffe0a0');
        }
      } else if (y < horizon) {
        const skyT = Math.pow(clamp01(ny / (horizon / H)), 1.15);
        const left = rampColor(NIGHT_SKY, skyT, b, 0.85);
        const right = rampColor(DUSK_SKY, skyT, b, 0.85);
        color = mixRgb(left, right, blend);
        // Nubes cálidas a la derecha.
        if (nx > 0.5) {
          const cloud = valueNoise(nx * 5 + 2, ny * 18 + 1);
          if (cloud > 0.64 && ny > 0.2 && ny < horizon / H * 0.82) {
            color = mixRgb(color, hexToRgb('#ff9a70'), (1 - Math.abs(ny - 0.36) * 1.6) * 0.32);
          }
        }
      } else {
        const seaT = clamp01((y - horizon) / Math.max(1, H - horizon));
        const left = rampColor(NIGHT_SEA, seaT * 0.9, b, 0.8);
        const right = rampColor(DUSK_SEA, seaT * 0.85, b, 0.85);
        color = mixRgb(left, right, blend);
        // Reflejo del sol a la derecha.
        const sunPath =
          Math.exp(-Math.pow((x - sunX) / (W * (0.05 + seaT * 0.08)), 2)) *
          Math.exp(-Math.pow(seaT / 0.55, 2));
        if (sunPath > 0.25 && nx > 0.55) color = mixRgb(color, hexToRgb('#ffd68c'), clamp01(sunPath * 0.72));
        // Reflejo de la luna a la izquierda.
        const moonPath =
          Math.exp(-Math.pow((x - moonX) / (W * (0.03 + seaT * 0.05)), 2)) *
          Math.exp(-Math.pow(seaT / 0.5, 2));
        if (moonPath > 0.25 && nx < 0.4) color = mixRgb(color, hexToRgb('#cfe0f0'), clamp01(moonPath * 0.5));
        const glint = Math.sin(y * 1.8 + nx * 17 + valueNoise(nx * 14, y * 0.3) * 5);
        if (glint > 0.9) color = mixRgb(color, hexToRgb('#ffe7b0'), 0.35);
      }

      // Halo y disco del sol.
      const ds = Math.hypot(x - sunX, (y - sunY) * 1.1);
      if (ds < sunR * 4.2) {
        const g = Math.pow(1 - ds / (sunR * 4.2), 2.3) * 0.5;
        color = mixRgb(color, hexToRgb('#ffb46e'), g);
      }
      if (y <= horizon && ds < sunR) {
        color = ds < sunR * 0.6 ? hexToRgb('#fff0c4') : mixRgb(hexToRgb('#ffd27a'), hexToRgb('#ff9d5c'), clamp01((ds - sunR * 0.6) / (sunR * 0.4)));
      }
      // Luna.
      const dm = Math.hypot(x - moonX, y - moonY);
      if (dm < moonR * 3) {
        const g = Math.pow(1 - dm / (moonR * 3), 2.2) * 0.25;
        color = mixRgb(color, hexToRgb('#bcd4ee'), g);
      }
      if (dm < moonR) {
        color = dm < moonR * 0.62 ? hexToRgb('#fff4d8') : hexToRgb('#f0d9ac');
      }

      const i = (y * W + x) * 4;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Estrellas en la mitad nocturna.
  const rng = seededRandom(0x501a2);
  const starCount = Math.round((W * H) / 2400);
  for (let i = 0; i < starCount; i += 1) {
    const sx = Math.round(rng() * W * 0.56);
    const sy = Math.round(rng() * horizon * 0.82);
    const a = 0.25 + rng() * 0.55;
    ctx.fillStyle = `rgba(244, 238, 220, ${a.toFixed(2)})`;
    ctx.fillRect(sx, sy, 1, 1);
  }

  // Orilla izquierda: árbol grande y casita azul mínima.
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  };
  const shoreY = Math.round(H * 0.72);
  // Ribera izquierda.
  rect(0, shoreY, W * 0.24, H - shoreY, '#0b1a2a');
  rect(W * 0.16, shoreY + 3, W * 0.1, H - shoreY, '#102436');
  // Árbol.
  const tx = Math.round(W * 0.09);
  rect(tx, shoreY - H * 0.17, Math.max(2, W * 0.008), H * 0.17, '#13202c');
  const blob = (cx: number, cy: number, rx: number, ry: number, c: string): void => {
    for (let yy = -ry; yy <= ry; yy += 1) {
      for (let xx = -rx; xx <= rx; xx += 1) {
        if ((xx * xx) / (rx * rx) + (yy * yy) / (ry * ry) <= 1.02) {
          rect(cx + xx, cy + yy, 1, 1, c);
        }
      }
    }
  };
  blob(tx, shoreY - H * 0.22, Math.round(W * 0.065), Math.round(H * 0.085), '#153a34');
  blob(tx - 4, shoreY - H * 0.24, Math.round(W * 0.04), Math.round(H * 0.06), '#1d4e42');
  blob(tx + 5, shoreY - H * 0.2, Math.round(W * 0.035), Math.round(H * 0.05), '#0f2a2a');
  // Casita azul.
  const hx = Math.round(W * 0.155);
  const hy = shoreY - Math.round(H * 0.045);
  rect(hx, hy, Math.round(W * 0.05), Math.round(H * 0.045), '#2a6a86');
  rect(hx - 1, hy - 2, Math.round(W * 0.05) + 2, 2, '#1a4c66');
  rect(hx + 2, hy + 3, 2, 2, '#ffe0a0');

  // Orilla derecha: cerros secos y casitas bajas.
  const rShore = Math.round(H * 0.74);
  for (let x = Math.round(W * 0.76); x < W; x += 1) {
    const nx = (x - W * 0.76) / (W * 0.24);
    const top = rShore - Math.round(H * (0.02 + 0.055 * nx) + valueNoise(nx * 12 + 2, 1.4) * H * 0.02);
    rect(x, top, 1, H - top, '#3a2438');
    if ((x + 1) % 9 === 0) rect(x, top + 2, 2, 2, '#ffd27a');
  }
  rect(W * 0.8, rShore - 2, W * 0.05, Math.round(H * 0.03), '#5a3042');
  rect(W * 0.8 - 1, rShore - 4, W * 0.05 + 2, 2, '#2f1a2c');
  rect(W * 0.86, rShore - 1, W * 0.045, Math.round(H * 0.03), '#4a2a3e');
  rect(W * 0.86 - 1, rShore - 3, W * 0.045 + 2, 2, '#261528');
  rect(W * 0.81, rShore, 2, 2, '#ffe0a0');
  rect(W * 0.875, rShore + 1, 2, 2, '#ffd27a');

  // Islote central de arena.
  const cx = Math.round(W * 0.5);
  const isleY = Math.round(H * isleYFrac);
  const isleW = Math.round(W * 0.16);
  if (isleYFrac < 0.8) {
    // Banco de arena corto para vertical: flota sobre el mar y deja limpio el texto.
    const isleH = Math.round(H * 0.12);
    for (let yy = isleY; yy < isleY + isleH && yy < H; yy += 1) {
      const k = (yy - isleY) / Math.max(1, isleH);
      const shape =
        k < 0.35 ? 0.36 + (k / 0.35) * 0.64 : Math.cos(((k - 0.35) / 0.65) * (Math.PI / 2));
      const half = Math.max(1, Math.round(isleW * shape));
      const color = k < 0.18 ? '#e5b27a' : k < 0.55 ? '#b47a62' : '#6b4550';
      rect(cx - half, yy, half * 2, 1, color);
    }
  } else {
    for (let yy = isleY; yy < H; yy += 1) {
      const k = (yy - isleY) / Math.max(1, H - isleY);
      const half = Math.round(isleW * (0.32 + k * 0.68));
      rect(cx - half, yy, half * 2, 1, yy === isleY ? '#e5b27a' : k < 0.35 ? '#b47a62' : '#6b4550');
    }
  }
  rect(cx - Math.round(isleW * 0.26), isleY - 1, Math.round(isleW * 0.52), 2, '#ffd18e');

  return canvas;
}

export class ClosingScene extends PixelScene {
  private bg: HTMLCanvasElement | null = null;
  private avatar: AvatarConfig | null = null;
  private bracelet: Bracelet | null = null;

  /** En vertical con Mariana, el islote sube para no chocar con el título. */
  private isleYFrac(): number {
    const narrow = this.W / this.H < 0.92;
    return narrow && this.avatar ? 0.66 : 0.83;
  }

  setAvatar(avatar: AvatarConfig | null): void {
    const before = this.W > 1 ? this.isleYFrac() : 0;
    this.avatar = avatar;
    if (this.W > 1 && this.isleYFrac() !== before) {
      this.bg = paintBackdrop(this.W, this.H, this.isleYFrac());
    }
    this.refresh();
  }

  setBracelet(bracelet: Bracelet | null): void {
    this.bracelet = bracelet;
    this.refresh();
  }

  protected override onResize(): void {
    this.bg = paintBackdrop(this.W, this.H, this.isleYFrac());
  }

  protected draw(time: number): void {
    if (!this.bg) this.onResize();
    const ctx = this.ctx;
    const { W, H } = this;
    const bg = this.bg;
    if (!bg) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg, 0, 0);

    const t = time;
    const rect = (x: number, y: number, w: number, h: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    };

    // Hilo de luz ondulante entre las dos orillas.
    const ribbonY = H * 0.715;
    const dots = Math.round(W * 0.86);
    for (let i = 0; i < dots; i += 1) {
      const nx = i / Math.max(1, dots - 1);
      const x = W * 0.07 + nx * W * 0.86;
      const wave = Math.sin(nx * Math.PI * 3.2 + t * 1.1) * H * 0.018;
      const y = ribbonY + wave + Math.sin(nx * 12 - t * 0.7) * 1.2;
      const head = Math.pow(0.5 + 0.5 * Math.sin(nx * Math.PI * 5 - t * 1.8), 3);
      const side = nx < 0.5 ? 0.72 : 0.8;
      const a = 0.3 + head * 0.55;
      ctx.globalAlpha = a * side;
      rect(x, y, 2, 1, head > 0.55 ? '#fff2c4' : '#ffc978');
      if (head > 0.7) rect(x, y - 2, 1, 5, '#ffe2a0');
      if (head > 0.85) rect(x - 1, y - 1, 3, 3, '#fff6dc');
    }
    ctx.globalAlpha = 1;

    // Chispas que suben del hilo.
    for (let i = 0; i < 14; i += 1) {
      const baseX = 0.12 + hash2(i * 7 + 2, 5) * 0.76;
      const phase = (t * 0.22 + hash2(i * 3, 11)) % 1;
      const x = Math.round(baseX * W + Math.sin(t * 0.7 + i) * 4);
      const y = Math.round(ribbonY - phase * H * 0.2);
      const a = (1 - phase) * 0.7;
      if (a < 0.12) continue;
      ctx.globalAlpha = a;
      rect(x, y, phase > 0.5 ? 1 : 2, phase > 0.5 ? 1 : 2, i % 3 === 0 ? '#ffe6ac' : '#ffb890');
    }
    ctx.globalAlpha = 1;

    // Brillos del agua a ambos lados.
    for (let i = 0; i < 18; i += 1) {
      const leftSide = i % 2 === 0;
      const nx = leftSide ? 0.04 + hash2(i * 5 + 1, 3) * 0.32 : 0.64 + hash2(i * 5 + 1, 3) * 0.34;
      const ny = 0.62 + hash2(i * 3 + 2, 9) * 0.28;
      const a = 0.2 + 0.3 * Math.max(0, Math.sin(t * 0.9 + i * 1.6));
      if (a < 0.24) continue;
      ctx.globalAlpha = a;
      const x = Math.round(nx * W + Math.sin(t * 0.5 + i) * 2);
      rect(x, Math.round(ny * H), i % 3 === 0 ? 4 : 2, 1, leftSide ? '#9fc4de' : '#ffd28a');
    }
    ctx.globalAlpha = 1;

    // Mariana en el islote, con su pulsera.
    const avatar = this.avatar;
    const narrow = W / H < 0.92;
    const scale = Math.max(1.4, H / (narrow ? 95 : 120));
    const baseX = Math.round(W * 0.5);
    const baseY = Math.round(H * (narrow && avatar ? 0.69 : 0.86));
    // Resplandor de la pulsera / hora dorada.
    const glowA = 0.12 + 0.05 * Math.sin(t * 1.8);
    ctx.globalAlpha = glowA;
    const gr = ctx.createRadialGradient(baseX, baseY - 10 * scale, 2, baseX, baseY - 10 * scale, 16 * scale);
    gr.addColorStop(0, 'rgba(255, 226, 160, 0.9)');
    gr.addColorStop(1, 'rgba(255, 190, 120, 0)');
    ctx.fillStyle = gr;
    ctx.fillRect(baseX - 18 * scale, baseY - 28 * scale, 36 * scale, 32 * scale);
    ctx.globalAlpha = 1;

    if (avatar) {
      drawMariana(ctx, baseX, baseY, avatar, {
        scale,
        bracelet: this.bracelet,
        glow: Boolean(this.bracelet),
      });
    }

    // Pulsera: punto de luz parpadeante en la muñeca.
    if (this.bracelet) {
      const tw = 0.5 + 0.5 * Math.sin(t * 2.3);
      rect(baseX + 2.2 * scale, baseY - 9 * scale, Math.max(1, scale * 0.7), Math.max(1, scale * 0.7), '#ffe8b0');
      ctx.globalAlpha = 0.35 * tw;
      rect(baseX + 1 * scale, baseY - 10 * scale, 3 * scale, 3 * scale, '#ffd88e');
      ctx.globalAlpha = 1;
    }

    // Dos orillas simbólicas: dos destellos que laten a la vez.
    const beat = 0.55 + 0.45 * Math.sin(t * 1.6);
    for (const sx of [0.1, 0.9]) {
      const x = Math.round(W * sx);
      const y = Math.round(H * 0.7 + Math.sin(t * 1.2 + sx * 9) * 2);
      ctx.globalAlpha = 0.45 + beat * 0.4;
      rect(x - 1, y, 3, 1, '#fff0c8');
      rect(x, y - 1, 1, 3, '#fff0c8');
      ctx.globalAlpha = 1;
    }

    // Viñeta final.
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.52, Math.min(W, H) * 0.36, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
    vig.addColorStop(0, 'rgba(6, 8, 20, 0)');
    vig.addColorStop(1, 'rgba(6, 8, 20, 0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }
}

