import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(SITE, 'regalo', 'portal.js'), 'utf8');
const HTML = fs.readFileSync(path.join(SITE, 'regalo', 'index.html'), 'utf8');
const CSS = fs.readFileSync(path.join(SITE, 'regalo', 'regalo.css'), 'utf8');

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

function boot({ reduced = false } = {}) {
  const prevFocus = node();
  const cerrar = node();
  const cielo = node();
  cielo.child = cerrar;
  const root = node();
  const docListeners = new Map();
  const timers = new Map();
  let nextTimer = 1;
  const doc = {
    activeElement: prevFocus,
    getElementById(id) { return id === 'cielo-apartado' ? cielo : null; },
    addEventListener(type, fn) { docListeners.set(type, fn); },
    removeEventListener(type) { docListeners.delete(type); },
    defaultView: { requestAnimationFrame(fn) { fn(); } },
  };
  root.ownerDocument = doc;
  for (const n of [prevFocus, cerrar, cielo]) n.ownerDocument = doc;
  const sandbox = {
    window: {},
    document: doc,
    setTimeout(fn, ms) { const id = nextTimer++; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
  };
  sandbox.window.REGALO = {};
  vm.runInNewContext(SRC, sandbox, { filename: 'portal.js' });
  const api = sandbox.window.REGALO.portal.init({
    root,
    reduced,
  });
  return {
    api, prevFocus, cerrar, cielo, doc, docListeners, timers,
    fire(ms) {
      for (const [id, timer] of [...timers]) {
        if (timer.ms === ms) { timers.delete(id); timer.fn(); }
      }
    },
  };
}

describe('portal.js · visor del cielo nocturno sin portada inicial', () => {
  it('abre el cielo con foco, atrapa Tab y Escape lo cierra devolviendo el foco', () => {
    const p = boot();
    expect(p.api.state().cielo).toBe(false);
    expect(p.api.openCielo()).toBe(true);
    expect(p.api.state().cielo).toBe(true);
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
    expect(p.doc.activeElement).toBe(p.prevFocus);
    expect(p.api.openCielo()).toBe(true);
  });

  it('respeta reduced motion sin retener la apertura ni el cierre', () => {
    const p = boot({ reduced: true });
    expect(p.api.openCielo()).toBe(true);
    expect(p.cielo.classList.contains('cielo-apartado--abierto')).toBe(true);
    expect(p.api.closeCielo()).toBe(true);
    expect(p.cielo.hidden).toBe(true);
  });

  it('usa cielo-apartado.jpg local, lienzo animado y ya no incluye la portada del farol', () => {
    expect(HTML).toContain('src="cielo-apartado.jpg"');
    expect(HTML).toContain('class="cielo-apartado__lienzo"');
    expect(HTML).not.toContain('portada.jpg');
    expect(HTML).not.toContain('id="inicio"');
    expect(CSS).toContain('@media (prefers-reduced-motion: reduce)');
    expect(CSS).toMatch(/\.cielo-apartado__cerrar\s*\{[^}]*cursor:\s*none;/);
    expect(CSS).toMatch(/\.mota\s*\{[^}]*z-index:\s*110;/);
    expect(/https?:\/\//.test(SRC + HTML + CSS)).toBe(false);
  });

  it('despierta Géminis y Piscis hasta el puente MAR y lanza lluvia de deseos con 3 clics', () => {
    const p = boot();
    p.api.openCielo();
    // Pasar el cursor sobre todos los nodos de Géminis y Piscis (escala 384×216)
    for (const [x, y] of [...p.api.nodos.geminis, ...p.api.nodos.piscis]) {
      p.cielo.dispatch('pointermove', { clientX: x, clientY: y });
    }
    expect(p.api.state().geminisDespiertas).toBe(p.api.nodos.geminis.length);
    expect(p.api.state().piscisDespiertas).toBe(p.api.nodos.piscis.length);
    expect(p.api.state().puenteMar).toBe(true);

    // 3 clics seguidos en < 1.4 s desatan lluvia de deseos
    p.cielo.dispatch('click', { clientX: 80, clientY: 60, timeStamp: 1000 });
    p.cielo.dispatch('click', { clientX: 90, clientY: 65, timeStamp: 1300 });
    p.cielo.dispatch('click', { clientX: 100, clientY: 70, timeStamp: 1600 });
    expect(p.api.state().lluviasDeseos).toBe(1);
  });
});
