import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(SITE, 'regalo', 'portal.js'), 'utf8');
const HTML = fs.readFileSync(path.join(SITE, 'regalo', 'index.html'), 'utf8');
const CSS = fs.readFileSync(path.join(SITE, 'regalo', 'regalo.css'), 'utf8');
const REGALO_JS = fs.readFileSync(path.join(SITE, 'regalo', 'regalo.js'), 'utf8');

function node() {
  const listeners = new Map();
  const classes = new Set();
  return {
    hidden: false,
    disabled: false,
    ownerDocument: null,
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
    },
    addEventListener(type, fn) { listeners.set(type, fn); },
    removeEventListener(type) { listeners.delete(type); },
    dispatch(type, event = {}) { const fn = listeners.get(type); if (fn) fn(event); },
    querySelector() { return this.child || null; },
    focus() { if (this.ownerDocument) this.ownerDocument.activeElement = this; },
  };
}

function boot({ reduced = false, intro = true, night = false } = {}) {
  const start = node();
  const cerrar = node();
  const introRoot = node();
  const cielo = node();
  introRoot.child = start;
  cielo.child = cerrar;
  const root = node();
  const docListeners = new Map();
  const timers = new Map();
  let nextTimer = 1;
  const doc = {
    activeElement: start,
    getElementById(id) { return id === 'inicio' ? introRoot : id === 'cielo-apartado' ? cielo : null; },
    addEventListener(type, fn) { docListeners.set(type, fn); },
    removeEventListener(type) { docListeners.delete(type); },
    defaultView: { requestAnimationFrame(fn) { fn(); } },
  };
  root.ownerDocument = doc;
  for (const n of [start, cerrar, introRoot, cielo]) n.ownerDocument = doc;
  const sandbox = {
    window: {},
    document: doc,
    setTimeout(fn, ms) { const id = nextTimer++; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
  };
  sandbox.window.REGALO = {};
  vm.runInNewContext(SRC, sandbox, { filename: 'portal.js' });
  let started = 0;
  const api = sandbox.window.REGALO.portal.init({
    root,
    intro,
    reduced,
    isNight: () => night,
    onStart: () => { started++; },
  });
  return {
    api, start, cerrar, introRoot, cielo, doc, docListeners, timers,
    fire(ms) {
      for (const [id, timer] of [...timers]) {
        if (timer.ms === ms) { timers.delete(id); timer.fn(); }
      }
    },
    started: () => started,
  };
}

describe('portal.js · portada del farol y cielo nocturno (T-21)', () => {
  it('abre el bosque por el farol y adapta el destello a la noche', () => {
    const p = boot({ night: true });
    p.start.dispatch('click', { preventDefault() {} });
    expect(p.introRoot.classList.contains('inicio--noche')).toBe(true);
    expect(p.introRoot.classList.contains('inicio--abriendo')).toBe(true);
    expect(p.introRoot.hidden).toBe(false);
    expect(p.start.disabled).toBe(true);
    p.fire(1080);
    expect(p.introRoot.hidden).toBe(true);
    expect(p.started()).toBe(1);
  });

  it('abre el cielo con foco, y Escape lo cierra con retorno de foco', () => {
    const p = boot({ intro: false });
    expect(p.api.openCielo()).toBe(true);
    expect(p.cielo.hidden).toBe(false);
    expect(p.cerrar.ownerDocument.activeElement).toBe(p.cerrar);
    expect(p.docListeners.has('keydown')).toBe(true);
    let tabPrevented = false;
    p.docListeners.get('keydown')({ key: 'Tab', preventDefault() { tabPrevented = true; } });
    expect(tabPrevented).toBe(true);
    expect(p.doc.activeElement).toBe(p.cerrar);
    p.docListeners.get('keydown')({ key: 'Escape', preventDefault() {} });
    expect(p.cielo.classList.contains('cielo-apartado--abierto')).toBe(false);
    expect(p.cielo.hidden).toBe(false);
    p.fire(740);
    expect(p.cielo.hidden).toBe(true);
    expect(p.doc.activeElement).toBe(p.start);
    expect(p.api.openCielo()).toBe(true);
  });

  it('respeta reduced motion sin retener las aperturas y cierres', () => {
    const p = boot({ reduced: true, intro: true });
    p.start.dispatch('click', { preventDefault() {} });
    expect(p.introRoot.hidden).toBe(true);
    expect(p.started()).toBe(1);
    expect(p.api.openCielo()).toBe(true);
    expect(p.cielo.classList.contains('cielo-apartado--abierto')).toBe(true);
    expect(p.api.closeCielo()).toBe(true);
    expect(p.cielo.hidden).toBe(true);
  });

  it('usa ambas imágenes locales y no altera el modo de día pleno', () => {
    expect(HTML).toContain('src="portada.jpg"');
    expect(HTML).toContain('src="cielo-apartado.jpg"');
    expect(HTML).toContain('aria-label="Entrar al bosque"');
    expect(CSS).toContain('@media (prefers-reduced-motion: reduce)');
    expect(CSS).toContain('.inicio--noche .inicio__destello');
    expect(CSS).toMatch(/\.inicio__abrir\s*\{[^}]*width:\s*clamp\(118px/);
    expect(CSS).toMatch(/\.inicio__abrir\s*\{[^}]*cursor:\s*none;/);
    expect(CSS).toMatch(/\.cielo-apartado__cerrar\s*\{[^}]*cursor:\s*none;/);
    expect(CSS).toMatch(/\.mota\s*\{[^}]*z-index:\s*110;/);
    expect(REGALO_JS).toMatch(/if \(!running\) drawMota\(\);/);
    expect(/https?:\/\//.test(SRC + HTML + CSS)).toBe(false);
  });
});
