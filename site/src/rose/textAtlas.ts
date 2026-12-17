import * as THREE from 'three';
import { LANGUAGES, type LanguageEntry } from './data/languages';

/**
 * Atlas de las 117 frases «te amo».
 *
 * Porte de `language-of-love` (MIT, ver LICENSE-files/language-of-love.txt).
 * Las fuentes Noto se autoalojan en `fonts/` mediante subconjuntos woff2 que
 * solo contienen los glifos de estas frases (ver scripts/fetch-fonts.py), así
 * que aquí no se pide nada a la red.
 */

export interface PhraseAtlasEntry {
  index: number;
  language: LanguageEntry;
  /** Límites UV normalizados en el atlas: [u0, v0, u1, v1] (origen V abajo). */
  uvRect: [number, number, number, number];
  /** Relación ancho/alto física del quad de la frase. */
  aspect: number;
}

export interface TextAtlasResult {
  texture: THREE.CanvasTexture;
  entries: PhraseAtlasEntry[];
  dispose: () => void;
}

async function ensureFontsLoaded(languages: LanguageEntry[]): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;

  const loadPromises: Promise<unknown>[] = [];
  const seen = new Set<string>();

  for (const lang of languages) {
    const primary = lang.fontFamily.split(',')[0]?.trim() ?? '"Noto Sans"';
    const key = `${primary}`;
    if (!seen.has(key)) {
      seen.add(key);
      loadPromises.push(
        document.fonts.load(`500 48px ${primary}`, lang.phrase).catch(() => undefined),
      );
    }
  }

  // Si alguna fuente fallara, el atlas sigue dibujando con la fuente del
  // sistema: preferimos una flor con fallback a una escena que nunca llega.
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, 7000));
  await Promise.race([
    Promise.allSettled(loadPromises).then(() => document.fonts.ready),
    timeout,
  ]);
}

export async function createLanguageTextAtlas(
  renderer: THREE.WebGLRenderer,
  preferredSize = 4096,
): Promise<TextAtlasResult> {
  await ensureFontsLoaded(LANGUAGES);

  const maxTex = renderer.capabilities.maxTextureSize || 4096;
  const atlasSize = Math.max(1024, Math.min(preferredSize, 4096, maxTex));
  const scale = atlasSize / 4096;

  const canvas = document.createElement('canvas');
  canvas.width = atlasSize;
  canvas.height = atlasSize;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    throw new Error('No se pudo inicializar el lienzo del atlas de idiomas.');
  }

  ctx.clearRect(0, 0, atlasSize, atlasSize);

  const fontSize = Math.round(78 * scale);
  const padX = Math.round(22 * scale);
  const padY = Math.round(26 * scale);
  const cellGap = Math.round(16 * scale);
  const rowHeight = Math.round(142 * scale);

  interface MeasuredItem {
    index: number;
    lang: LanguageEntry;
    cellWidth: number;
    cellHeight: number;
  }

  const measured: MeasuredItem[] = [];
  for (let i = 0; i < LANGUAGES.length; i++) {
    const lang = LANGUAGES[i];
    if (!lang) continue;
    ctx.font = `500 ${fontSize}px ${lang.fontFamily}`;
    const metrics = ctx.measureText(lang.phrase);
    const leftB = metrics.actualBoundingBoxLeft ?? 0;
    const rightB = metrics.actualBoundingBoxRight ?? metrics.width;
    const textWidth = Math.max(metrics.width, leftB + rightB);

    measured.push({
      index: i,
      lang,
      cellWidth: Math.ceil(textWidth + padX * 2),
      cellHeight: rowHeight,
    });
  }

  let cursorX = cellGap;
  let cursorY = cellGap;
  const entries: PhraseAtlasEntry[] = [];

  for (const item of measured) {
    if (cursorX + item.cellWidth + cellGap > atlasSize) {
      cursorX = cellGap;
      cursorY += rowHeight + cellGap;
    }
    if (cursorY + item.cellHeight + cellGap > atlasSize) {
      // El atlas está dimensionado para las 117 frases; si un navegador mide
      // de más, se corta en silencio en vez de romper la escena.
      break;
    }

    const x0 = cursorX;
    const y0 = cursorY;
    const w = item.cellWidth;
    const h = item.cellHeight;

    ctx.save();
    ctx.font = `500 ${fontSize}px ${item.lang.fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.direction = item.lang.rtl ? 'rtl' : 'ltr';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(item.lang.phrase, x0 + w * 0.5, y0 + h * 0.52);
    ctx.restore();

    const insetX = padX * 0.45;
    const insetY = padY * 0.35;
    const u0 = (x0 + insetX) / atlasSize;
    const u1 = (x0 + w - insetX) / atlasSize;
    const vTop = 1.0 - (y0 + insetY) / atlasSize;
    const vBottom = 1.0 - (y0 + h - insetY) / atlasSize;

    const effectiveW = w - insetX * 2;
    const effectiveH = h - insetY * 2;
    const aspect = Math.max(0.8, effectiveW / effectiveH);

    entries.push({
      index: item.index,
      language: item.lang,
      uvRect: [u0, vBottom, u1, vTop],
      aspect,
    });

    cursorX += w + cellGap;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = true;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;

  return {
    texture,
    entries,
    dispose: () => {
      texture.dispose();
    },
  };
}
