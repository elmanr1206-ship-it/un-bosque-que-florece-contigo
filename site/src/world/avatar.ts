/**
 * Mariana en pixel-art: un sprite pequeño que se dibuja igual en el editor
 * de avatar y dentro de las escenas (lago, Taganga, atardecer, cierre).
 */

import type { AvatarConfig } from '../avatar/options';
import { getThread, type Bracelet } from '../bracelet/logic';
import {
  ACCESSORIES,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFITS,
  SKIN_TONES,
} from '../avatar/options';

export interface AvatarDrawOptions {
  /** 1 = tamaño base (unos 12×22 píxeles de escena). */
  scale?: number;
  /** Sentada de lado, mirando al agua. */
  sitting?: boolean;
  /** De espaldas (mirando el horizonte). */
  back?: boolean;
  /** Silueta plana de un solo color (atardecer). */
  silhouette?: string;
  /** Dibuja la pulsera en la muñeca. */
  bracelet?: Bracelet | null;
  /** Brillo cálido alrededor (pulsera / hora dorada). */
  glow?: boolean;
  /** Desplazamiento horizontal de la cabeza (para inclinarse). */
  lean?: number;
}

function colorOf<T extends { readonly id: string; readonly color: string }>(
  list: readonly T[],
  id: string,
  fallback = '#000000',
): string {
  return list.find((item) => item.id === id)?.color ?? fallback;
}

function shadeOf<T extends { readonly id: string; readonly shade?: string }>(
  list: readonly T[],
  id: string,
  fallback = '#000000',
): string {
  return list.find((item) => item.id === id)?.shade ?? fallback;
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

export function avatarColors(avatar: AvatarConfig): {
  hair: string;
  hairShade: string;
  skin: string;
  skinShade: string;
  blush: string;
  outfit: string;
  outfitAccent: string;
  outfitShade: string;
  accessory: string;
} {
  const skin = SKIN_TONES.find((tone) => tone.id === avatar.skin) ?? SKIN_TONES[0]!;
  const outfit = OUTFITS.find((item) => item.id === avatar.outfit) ?? OUTFITS[0]!;
  return {
    hair: colorOf(HAIR_COLORS, avatar.hairColor, '#4a2f2a'),
    hairShade: shadeOf(HAIR_COLORS, avatar.hairColor, '#2e1c1c'),
    skin: skin.color,
    skinShade: skin.shade,
    blush: skin.blush,
    outfit: outfit.color,
    outfitAccent: outfit.accent,
    outfitShade: outfit.shade,
    accessory: colorOf(ACCESSORIES, avatar.accessory, '#ffd166'),
  };
}

/**
 * Dibuja a Mariana con los pies en (baseX, baseY). Sin opciones de pose
 * ocupa unos 11 px de ancho y 22 px de alto. `scale` multiplica cada píxel.
 */
export function drawMariana(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  avatar: AvatarConfig,
  options: AvatarDrawOptions = {},
): void {
  const s = Math.max(0.5, options.scale ?? 1);
  const c = avatarColors(avatar);
  const silhouette = options.silhouette;
  const C = (color: string): string => silhouette ?? color;
  const x = Math.round(baseX / s) * s;
  const y = Math.round(baseY / s) * s;
  const lean = (options.lean ?? 0) * s;

  const r = (dx: number, dy: number, w: number, h: number, color: string): void => {
    px(ctx, x + dx * s, y + dy * s, w * s, h * s, color);
  };

  const sitting = Boolean(options.sitting);
  const back = Boolean(options.back);
  const bodyShift = sitting ? 2 : 0;
  const headY = -20 + bodyShift;
  const bodyTop = -11 + bodyShift;
  const feetY = sitting ? 0 : -2;

  // Sombra en el suelo.
  if (!silhouette) {
    ctx.fillStyle = 'rgba(4, 10, 18, 0.35)';
    ctx.fillRect(Math.round(x - 5 * s), Math.round(y + 1 * s), Math.round(11 * s), Math.max(1, Math.round(2 * s)));
  }

  // Pelo largo por detrás (para ondas, suelto y trenzas).
  const hairBack = (): void => {
    const style = avatar.hair;
    if (style === 'ondas') {
      r(-5, headY + 1, 11, 13, C(c.hairShade));
      r(-6, headY + 9, 2, 5, C(c.hairShade));
      r(5, headY + 8, 2, 6, C(c.hairShade));
    } else if (style === 'suelto') {
      r(-5, headY + 1, 11, 16, C(c.hairShade));
      r(-5, headY + 15, 4, 3, C(c.hairShade));
      r(2, headY + 15, 4, 3, C(c.hairShade));
    } else if (style === 'trenzas') {
      r(-5, headY + 2, 11, 6, C(c.hairShade));
      for (let i = 0; i < 8; i += 1) {
        r(-6 + (i % 2), headY + 8 + i, 2, 1, C(i % 2 === 0 ? c.hair : c.hairShade));
        r(5 - (i % 2), headY + 8 + i, 2, 1, C(i % 2 === 0 ? c.hair : c.hairShade));
      }
    } else if (style === 'bob') {
      r(-5, headY + 2, 11, 8, C(c.hairShade));
    } else if (style === 'coleta') {
      r(-5, headY + 1, 11, 7, C(c.hairShade));
    }
  };
  if (!back) hairBack();

  // Piernas / pies.
  if (sitting) {
    r(-4, feetY - 2, 3, 2, C(c.skinShade));
    r(2, feetY - 2, 3, 2, C(c.skinShade));
    r(-5, feetY - 1, 4, 1, C(c.outfitShade));
    r(2, feetY - 1, 4, 1, C(c.outfitShade));
  } else {
    r(-3, -3, 2, 2, C(c.skinShade));
    r(1, -3, 2, 2, C(c.skinShade));
    r(-4, -1, 3, 1, C(c.outfitShade));
    r(1, -1, 3, 1, C(c.outfitShade));
  }

  // Vestido / ropa.
  r(-3, bodyTop, 6, 2, C(c.outfit));
  r(-4, bodyTop + 2, 8, 5, C(c.outfit));
  if (!sitting) {
    r(-5, bodyTop + 7, 10, 4, C(c.outfit));
    r(-5, bodyTop + 10, 10, 1, C(c.outfitAccent));
  } else {
    r(-4, bodyTop + 7, 9, 3, C(c.outfit));
  }
  // Sombra lateral y cuello.
  r(3, bodyTop + 2, 1, 6, C(c.outfitShade));
  r(-1, bodyTop - 1, 2, 1, C(c.skinShade));
  // Detalle del escote / cintura.
  r(-1, bodyTop + 2, 2, 1, C(c.outfitAccent));
  r(-3, bodyTop + 8, 6, 1, C(c.outfitAccent));

  // Brazos.
  if (back) {
    r(-5, bodyTop + 1, 2, 6, C(c.outfit));
    r(3, bodyTop + 1, 2, 6, C(c.outfit));
    r(-5, bodyTop + 6, 2, 2, C(c.skin));
    r(3, bodyTop + 6, 2, 2, C(c.skin));
  } else if (sitting) {
    r(-5, bodyTop + 1, 2, 5, C(c.outfit));
    r(3, bodyTop + 1, 2, 5, C(c.outfit));
    r(-5, bodyTop + 5, 2, 2, C(c.skin));
    r(3, bodyTop + 5, 2, 2, C(c.skin));
  } else {
    r(-5, bodyTop + 1, 2, 6, C(c.outfit));
    r(3, bodyTop + 1, 2, 6, C(c.outfit));
    r(-5, bodyTop + 6, 2, 2, C(c.skin));
    r(3, bodyTop + 6, 2, 2, C(c.skin));
  }

  // Pulsera en la muñeca derecha.
  if (options.bracelet) {
    const thread = getThread(options.bracelet.thread);
    const threadColor = thread?.color ?? '#f08a72';
    const charmColor = options.bracelet.charm === 'luna' ? '#e8e2f4' : '#ffd166';
    if (options.glow) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.28)';
      ctx.fillRect(Math.round(x + 2 * s), Math.round(y + (bodyTop + 5) * s), Math.round(5 * s), Math.round(5 * s));
    }
    r(4, bodyTop + 6, 2, 1, silhouette ?? threadColor);
    r(4, bodyTop + 7, 1, 1, silhouette ?? charmColor);
    if (options.glow && !silhouette) {
      r(5, bodyTop + 8, 1, 1, '#fff4c8');
    }
  }

  // Cabeza.
  const hx = lean;
  r(hx - 4, headY + 1, 8, 7, C(c.skin));
  r(hx - 4, headY + 6, 8, 1, C(c.skinShade));
  r(hx + 2, headY + 2, 2, 5, C(c.skinShade));
  if (!back) {
    // Rasgos mínimos: ojos, rubor y boca.
    if (!silhouette) {
      r(hx - 2, headY + 4, 1, 1, '#2a1a22');
      r(hx + 1, headY + 4, 1, 1, '#2a1a22');
      r(hx - 3, headY + 5, 1, 1, c.blush);
      r(hx + 2, headY + 5, 1, 1, c.blush);
      r(hx - 1, headY + 6, 2, 1, '#a24c52');
    }
  }

  // Pelo delantero según estilo.
  const style = avatar.hair;
  const hair = C(c.hair);
  const hairShade = C(c.hairShade);

  if (style === 'ondas') {
    r(hx - 5, headY, 10, 3, hair);
    r(hx - 5, headY + 2, 2, 7, hair);
    r(hx + 3, headY + 2, 2, 7, hair);
    r(hx - 4, headY + 1, 3, 1, hairShade);
    r(hx - 4, headY + 3, 1, 3, hairShade);
    r(hx + 4, headY + 4, 1, 4, hairShade);
    r(hx - 2, headY + 2, 2, 1, hair);
    if (!silhouette) {
      r(hx - 3, headY + 3, 2, 1, hair);
      r(hx + 1, headY + 3, 2, 1, hair);
    }
  } else if (style === 'bob') {
    r(hx - 5, headY, 10, 4, hair);
    r(hx - 5, headY + 2, 2, 5, hair);
    r(hx + 3, headY + 2, 2, 5, hair);
    r(hx - 5, headY + 7, 10, 1, hairShade);
    r(hx - 4, headY + 1, 5, 1, hairShade);
    // Flequillo recto.
    r(hx - 3, headY + 3, 7, 1, hair);
  } else if (style === 'suelto') {
    r(hx - 4, headY, 8, 3, hair);
    r(hx - 5, headY + 2, 2, 10, hair);
    r(hx + 3, headY + 2, 2, 10, hair);
    r(hx - 4, headY + 1, 2, 2, hairShade);
    r(hx + 3, headY + 5, 1, 6, hairShade);
  } else if (style === 'coleta') {
    r(hx - 4, headY, 8, 3, hair);
    r(hx - 5, headY + 2, 2, 4, hair);
    r(hx + 3, headY + 2, 2, 3, hair);
    // Coleta alta cayendo a un lado.
    r(hx + 4, headY + 1, 2, 2, hairShade);
    r(hx + 5, headY + 3, 2, 6, hair);
    r(hx + 6, headY + 8, 1, 3, hairShade);
    r(hx - 3, headY + 1, 4, 1, hairShade);
  } else {
    // Trenzas: casquete y dos trenzas ya dibujadas atrás.
    r(hx - 4, headY, 8, 3, hair);
    r(hx - 5, headY + 2, 2, 3, hair);
    r(hx + 3, headY + 2, 2, 3, hair);
    r(hx - 4, headY + 1, 3, 1, hairShade);
  }

  // Accesorio en el pelo.
  if (!silhouette && !back) {
    const accent = c.accessory;
    const ax = hx + (style === 'coleta' ? -4 : 3);
    const ay = headY;
    if (avatar.accessory === 'sol') {
      r(ax, ay, 1, 1, accent);
      r(ax - 1, ay + 1, 3, 1, accent);
      r(ax, ay + 2, 1, 1, accent);
      r(ax, ay + 1, 1, 1, '#fff4c8');
    } else if (avatar.accessory === 'luna') {
      r(ax, ay, 2, 1, accent);
      r(ax - 1, ay + 1, 1, 1, accent);
      r(ax - 1, ay + 2, 1, 1, accent);
      r(ax, ay + 3, 2, 1, accent);
      r(ax + 1, ay + 1, 1, 2, '#8a7ab8');
    } else if (avatar.accessory === 'concha') {
      r(ax - 1, ay + 1, 3, 2, accent);
      r(ax, ay, 1, 1, '#f4e4c8');
      r(ax, ay + 2, 1, 1, '#c47a66');
    } else {
      r(ax - 1, ay, 1, 3, accent);
      r(ax + 1, ay + 1, 1, 2, accent);
      r(ax, ay + 1, 1, 1, '#ffd166');
    }
  }
}

/** Silueta estilizada de Mariana para el beso al atardecer. */
export function drawMarianaSilhouette(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  avatar: AvatarConfig,
  color: string,
  options: { scale?: number; lean?: number; bracelet?: Bracelet | null; sitting?: boolean; hairColor?: string } = {},
): void {
  const s = Math.max(0.5, options.scale ?? 1);
  const lean = options.lean ?? 0;
  const r = (dx: number, dy: number, w: number, h: number, c = color): void => {
    px(
      ctx,
      baseX + (dx + lean) * s,
      baseY + dy * s,
      w * s,
      h * s,
      c,
    );
  };
  const bodyTop = options.sitting ? -9 : -11;
  // Sombra alargada.
  ctx.fillStyle = 'rgba(30, 12, 30, 0.22)';
  ctx.fillRect(Math.round(baseX - 6 * s + lean * s), Math.round(baseY + 1 * s), Math.round(20 * s), Math.max(1, Math.round(2 * s)));
  // Cuerpo / vestido.
  r(-3, bodyTop, 6, 3);
  r(-4, bodyTop + 3, 8, 5);
  if (options.sitting) {
    r(-4, bodyTop + 8, 10, 3);
  } else {
    r(-5, bodyTop + 8, 10, 3);
    r(-4, -3, 2, 2);
    r(2, -3, 2, 2);
  }
  // Brazo extendido hacia el otro.
  r(2, bodyTop + 2, 4, 1);
  r(5, bodyTop + 1, 2, 2);
  // Pulsera como punto de luz.
  if (options.bracelet) {
    const thread = getThread(options.bracelet.thread);
    r(4, bodyTop + 2, 1, 2, thread?.color ?? '#f08a72');
  }
  // Cuello y cabeza inclinada.
  r(-1, bodyTop - 1, 2, 1);
  r(-4, bodyTop - 8, 8, 7);
  // Pelo según estilo.
  const style = avatar.hair;
  const hairTone = options.hairColor;
  if (style === 'ondas' || style === 'suelto') {
    r(-5, bodyTop - 9, 9, 3, hairTone);
    r(-5, bodyTop - 7, 2, 9, hairTone);
    if (style === 'suelto') r(-5, bodyTop - 2, 4, 3, hairTone);
    r(3, bodyTop - 5, 1, 7, hairTone);
  } else if (style === 'bob') {
    r(-5, bodyTop - 9, 10, 4, hairTone);
    r(-5, bodyTop - 6, 2, 4, hairTone);
    r(3, bodyTop - 6, 2, 4, hairTone);
  } else if (style === 'coleta') {
    r(-4, bodyTop - 9, 8, 3, hairTone);
    r(3, bodyTop - 8, 3, 2, hairTone);
    r(5, bodyTop - 6, 2, 5, hairTone);
  } else {
    r(-4, bodyTop - 9, 8, 3, hairTone);
    for (let i = 0; i < 5; i += 1) r(5 + (i % 2), bodyTop - 6 + i, 2, 1, hairTone);
  }
  // Mejilla / frente iluminada por el sol.
  r(-1, bodyTop - 5, 2, 2, 'rgba(255, 190, 120, 0.35)');
}

/** Dibuja una vista previa grande en el editor de avatar. */
export function drawAvatarPreview(
  canvas: HTMLCanvasElement,
  avatar: AvatarConfig,
  options: { wrist?: Bracelet | null } = {},
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);

  // Fondo pixel: playa al atardecer con sol bajo.
  const img = ctx.createImageData(W, H);
  const data = img.data;
  const palette = ['#2a1f4a', '#4a2f62', '#8a4a72', '#cf6a68', '#f09a5c', '#ffd27a', '#2a7988', '#1c586c', '#123f54'];
  const colors = palette.map((hex) => {
    const n = Number.parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
  });
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const nx = x / W;
      const ny = y / H;
      let color = colors[0]!;
      if (ny < 0.56) {
        const band = Math.min(4, Math.floor(ny * 8.5 + ((x + y) % 2) * 0.35));
        color = colors[band] ?? colors[0]!;
        // Sol a la derecha.
        const dx = nx - 0.72;
        const dy = (ny - 0.42) * 1.7;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 0.14) color = colors[5]!;
        else if (d < 0.17) color = colors[4]!;
      } else {
        const t = (ny - 0.56) / 0.44;
        color = colors[Math.min(8, 6 + Math.floor(t * 3 + ((x + y) % 2) * 0.4))] ?? colors[8]!;
        // Destellos del sol sobre el agua.
        const shimmer = Math.sin(ny * 34 + x * 0.7) > 0.86 && Math.abs(nx - 0.72) < 0.22 - t * 0.12;
        if (shimmer) color = colors[4]!;
      }
      const i = (y * W + x) * 4;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Arena.
  ctx.fillStyle = 'rgba(12, 28, 38, 0.65)';
  ctx.fillRect(0, Math.round(H * 0.86), W, Math.round(H * 0.14));
  // Mariana grande, centrada.
  const scale = Math.max(2, Math.floor(Math.min(W / 22, H / 34)));
  drawMariana(ctx, Math.round(W / 2), Math.round(H * 0.88), avatar, {
    scale,
    bracelet: options.wrist ?? null,
    glow: Boolean(options.wrist),
  });

  // Brillo de pulsera si existe.
  if (options.wrist) {
    ctx.fillStyle = 'rgba(255, 224, 150, 0.10)';
    ctx.fillRect(Math.round(W / 2 + 2 * scale), Math.round(H * 0.88 - 8 * scale), Math.round(8 * scale), Math.round(7 * scale));
  }
}

export function hairStylesCount(): number {
  return HAIR_STYLES.length;
}
