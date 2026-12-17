/**
 * Sprites de conchas: se pintan en canvas de baja resolución y se escalan
 * con image-rendering: pixelated, tanto dentro de las escenas como en el
 * frasco de la interfaz.
 */

import type { Shell } from '../shells/data';

export function drawShellSprite(
  ctx: CanvasRenderingContext2D,
  shell: Shell,
  x: number,
  y: number,
  options: { scale?: number; silhouette?: string; alpha?: number } = {},
): void {
  const s = options.scale ?? 1;
  const prevAlpha = ctx.globalAlpha;
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
  const rows = shell.sprite;
  for (let row = 0; row < rows.length; row += 1) {
    const line = rows[row] ?? '';
    for (let col = 0; col < line.length; col += 1) {
      const ch = line[col] ?? '.';
      if (ch === '.' || ch === ' ') continue;
      const color = options.silhouette ?? shell.palette[ch] ?? '#ffffff';
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x + col * s), Math.round(y + row * s), Math.max(1, Math.ceil(s)), Math.max(1, Math.ceil(s)));
    }
  }
  ctx.globalAlpha = prevAlpha;
}

/** Crea un canvas DOM con el sprite nítido. */
export function createShellCanvas(
  shell: Shell | null,
  pixelSize = 4,
  options: { silhouette?: string; label?: string } = {},
): HTMLCanvasElement {
  const cols = shell?.sprite[0]?.length ?? 7;
  const rows = shell?.sprite.length ?? 7;
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  canvas.className = 'shell-pixel';
  canvas.style.width = `${cols * pixelSize}px`;
  canvas.style.height = `${rows * pixelSize}px`;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  if (shell) {
    drawShellSprite(ctx, shell, 0, 0, { scale: 1, silhouette: options.silhouette });
  } else if (options.silhouette) {
    // Silueta genérica de concha para huecos vacíos.
    const silhouette = [
      '..###..',
      '.#...#.',
      '#.....#',
      '.#...#.',
      '..###..',
    ];
    ctx.fillStyle = options.silhouette;
    for (let r = 0; r < silhouette.length; r += 1) {
      const line = silhouette[r] ?? '';
      for (let c = 0; c < line.length; c += 1) {
        if (line[c] === '#') ctx.fillRect(c, r + 1, 1, 1);
      }
    }
  }
  return canvas;
}
