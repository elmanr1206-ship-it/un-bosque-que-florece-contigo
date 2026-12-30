import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO = path.join(SITE, 'regalo');
const HTML = fs.readFileSync(path.join(REGALO, 'index.html'), 'utf8');
const CSS = fs.readFileSync(path.join(REGALO, 'regalo.css'), 'utf8');

describe('Cableado de regalo (interfaz)', () => {
  it('index.html carga los scripts en el orden esperado y sin dependencia de SOLAZ', () => {
    const srcs = [...HTML.matchAll(/<script\s+[^>]*src="([^"]+)"[^>]*><\/script>/g)].map((m) => m[1]);
    expect(srcs).toEqual([
      'bosque-base.js',
      'base-nueva.js',
      'paletas.js',
      'mundo.js',
      'vida-anclas.js',
      'vida.js',
      'brujula.js',
      'spotify.js',
      'cronometro.js',
      'radio.js',
      'isla.js',
      'ambiente.js',
      'gato.js',
      'mensajes.js',
      'mundo-letras.js',
      'mundo-nota.js',
      'mundo-hd.js',
      'luz.js',
      'portal.js',
      'postal.js',
      'regalo.js',
    ]);
    // vida-anclas.js debe ir antes de vida.js
    expect(srcs.indexOf('vida-anclas.js')).toBeLessThan(srcs.indexOf('vida.js'));
    expect(srcs.indexOf('bosque-base.js')).toBeLessThan(srcs.indexOf('paletas.js'));
    // ambiente, luz, portal y postal se cablean antes del bucle principal
    expect(srcs.indexOf('ambiente.js')).toBeLessThan(srcs.indexOf('regalo.js'));
    expect(srcs.indexOf('luz.js')).toBeLessThan(srcs.indexOf('regalo.js'));
    expect(srcs.indexOf('portal.js')).toBeLessThan(srcs.indexOf('regalo.js'));
    expect(srcs.indexOf('postal.js')).toBeLessThan(srcs.indexOf('regalo.js'));
    expect(HTML).not.toContain('propuestas/engine.js');
  });

  it('index.html no tiene texto visible en reposo, declara viewport, favicon y precargas', () => {
    expect(HTML).toMatch(/<html\s+lang="es">/);
    expect(HTML).toMatch(/<meta\s+name="viewport"[^>]*width=device-width/);
    expect(HTML).toContain('href="./favicon.svg"');
    expect(HTML).toContain('rel="preload" as="image" href="fondo-nuevo.jpg"');
    expect(HTML).not.toContain('id="inicio"');
    expect(HTML).not.toContain('portada.jpg');
    const body = /<body>([\s\S]*)<\/body>/.exec(HTML);
    expect(body).toBeTruthy();
    const visibleText = body[1]
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<section\s+id="cielo-apartado"[\s\S]*?<\/section>/g, '')
      .replace(/<[^>]+>/g, '')
      .trim();
    expect(visibleText).toBe('');
    expect(HTML).toMatch(/<link\s+rel="stylesheet"\s+href="regalo\.css"/);
  });

  it('regalo.css anula el outline nativo en la isla y mantiene el foco accesible en el visor', () => {
    expect(CSS).toMatch(/\.isla__btn:focus-visible[\s\S]*?\.isla__range:focus-visible\s*\{[^}]*outline:\s*none;/);
    const outlines = [...CSS.matchAll(/outline\s*:\s*([^;]+);/g)].map((m) => m[1].trim());
    expect(outlines.length).toBeGreaterThan(0);
    expect(CSS).toMatch(/\.isla__btn:focus-visible[\s\S]*?outline:\s*none;/);
    expect(CSS).toContain('.cielo-apartado__cerrar:focus-visible');
    expect(CSS).not.toContain('.inicio__');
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

  it('la nota del claro tiene papel centrado, cierre accesible y sin scroll', () => {
    expect(CSS).toContain('.mundo-nota');
    expect(CSS).toMatch(/\.mundo-nota\[hidden\]\s*\{[^}]*display:\s*none\s*!important;/);
    expect(CSS).toMatch(/\.mundo-nota__velo\s*\{[^}]*display:\s*flex;/);
    expect(CSS).toMatch(/\.mundo-nota__papel\s*\{[^}]*overflow:\s*hidden;/);
    expect(CSS).toMatch(/\.mundo-nota__papel\s*\{[^}]*max-height:/);
    expect(CSS).toMatch(/\.mundo-nota__cerrar\s*\{[^}]*min-width:/);
    expect(CSS).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\.mundo-nota__papel/);
  });
});
