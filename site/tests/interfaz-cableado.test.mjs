import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO = path.join(SITE, 'regalo');
const HTML = fs.readFileSync(path.join(REGALO, 'index.html'), 'utf8');
const CSS = fs.readFileSync(path.join(REGALO, 'regalo.css'), 'utf8');

describe('Cableado de regalo (interfaz)', () => {
  it('index.html carga los scripts en el orden esperado', () => {
    const srcs = [...HTML.matchAll(/<script\s+[^>]*src="([^"]+)"[^>]*><\/script>/g)].map((m) => m[1]);
    expect(srcs).toEqual([
      '../propuestas/engine.js',
      'bosque-base.js',
      'paletas.js',
      'mundo.js',
      'vida-anclas.js',
      'vida.js',
      'brujula.js',
      'isla.js',
      'ambiente.js',
      'camino-letras.js',
      'camino-estado.js',
      'camino-arte.js',
      'camino-carta.js',
      'camino-escena.js',
      'regalo.js',
    ]);
    // T-19: los módulos del camino se cargan tras vida/brújula/isla/ambiente y antes del bucle
    for (const f of ['camino-letras.js', 'camino-estado.js', 'camino-arte.js', 'camino-carta.js', 'camino-escena.js']) {
      expect(srcs.indexOf(f)).toBeGreaterThan(srcs.indexOf('ambiente.js'));
      expect(srcs.indexOf(f)).toBeLessThan(srcs.indexOf('regalo.js'));
    }
    // vida-anclas.js debe ir antes de vida.js (REQ-02)
    expect(srcs.indexOf('vida-anclas.js')).toBeLessThan(srcs.indexOf('vida.js'));
    expect(srcs.indexOf('bosque-base.js')).toBeLessThan(srcs.indexOf('paletas.js'));
    expect(srcs.indexOf('engine.js')).toBeLessThan(srcs.indexOf('bosque-base.js'));
    // T-15: el ambiente sonoro se cablea antes del bucle principal
    expect(srcs.indexOf('ambiente.js')).toBeLessThan(srcs.indexOf('regalo.js'));
  });

  it('index.html no tiene texto visible en el cuerpo y declara viewport', () => {
    expect(HTML).toMatch(/<html\s+lang="es">/);
    expect(HTML).toMatch(/<meta\s+name="viewport"[^>]*width=device-width/);
    const body = /<body>([\s\S]*)<\/body>/.exec(HTML);
    expect(body).toBeTruthy();
    const visibleText = body[1]
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<[^>]+>/g, '')
      .trim();
    expect(visibleText).toBe('');
    expect(HTML).toMatch(/<link\s+rel="stylesheet"\s+href="regalo\.css"/);
  });

  it('regalo.css anula el outline nativo y mantiene el foco como horquillas de canvas', () => {
    expect(CSS).toMatch(/\.isla__btn:focus-visible[\s\S]*?\.isla__range:focus-visible\s*\{[^}]*outline:\s*none;/);
    const outlines = [...CSS.matchAll(/outline\s*:\s*([^;]+);/g)].map((m) => m[1].trim());
    expect(outlines.length).toBeGreaterThan(0);
    expect(outlines.every((v) => v === 'none')).toBe(true);
    expect(CSS).toMatch(/\.isla__sr-only\s*\{/);
    expect(CSS).toMatch(/\.isla__btn\[hidden\],\s*\.isla__range\[hidden\]\s*\{[^}]*display:\s*none\s*!important;/);
  });

  it('regalo.css evita scroll/desbordes y respeta reduced-motion en el velo', () => {
    expect(CSS).toMatch(/html,\s*body\s*\{[^}]*overflow:\s*hidden;/);
    expect(CSS).toMatch(/\.regalo\s*\{[^}]*overflow:\s*hidden;/);
    expect(CSS).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*\.velo\s*\{[^}]*transition-duration:/);
    expect(CSS).toMatch(/\.isla\s*\{[^}]*pointer-events:\s*none;/);
    expect(CSS).toMatch(/\.isla__hit\s*\{[^}]*pointer-events:\s*auto;/);
  });

  it('T-19: estilos accesibles de la carta (velo, papel cálido, tinta azul, sin scroll, reduced-motion) y sin texto en el HTML', () => {
    // la carta se crea en DOM al abrir, no en el HTML en reposo
    expect(HTML).not.toMatch(/id="carta"/);
    for (const sel of ['.carta', '.carta__velo', '.carta__papel', '.carta__titulo', '.carta__parrafo', '.carta__cerrar', '.carta__sello', '.carta__sr-only']) {
      expect(CSS).toContain(sel);
    }
    expect(CSS).toMatch(/\.carta\s*\{[^}]*position:\s*fixed;[^}]*inset:\s*0;[^}]*z-index:\s*90;/);
    expect(CSS).toMatch(/\.carta\[hidden\]\s*\{[^}]*display:\s*none\s*!important;/);
    expect(CSS).toMatch(/\.carta__papel\s*\{[^}]*overflow:\s*hidden;/);
    expect(CSS).toMatch(/\.carta__papel\s*\{[^}]*max-height:/);
    // tinta azul sobre papel cálido
    expect(CSS).toMatch(/\.carta__papel\s*\{[^}]*color:\s*#[0-9a-f]{3,8};/i);
    expect(CSS).toMatch(/\.carta__titulo\s*\{[^}]*color:\s*#(?:1|2|3)[0-9a-f]{2,}/i);
    expect(CSS).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\.carta/);
    // cualquier outline del CSS sigue siendo none
    const outlines = [...CSS.matchAll(/outline\s*:\s*([^;]+);/g)].map((m) => m[1].trim());
    expect(outlines.every((v) => v === 'none')).toBe(true);
  });
});
