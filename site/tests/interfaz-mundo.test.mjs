import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO = path.join(SITE, 'regalo');
const SRC = Object.fromEntries(
  ['mundo-letras.js', 'mundo-nota.js', 'mundo-hd.js'].map((f) => [f, fs.readFileSync(path.join(REGALO, f), 'utf8')]),
);

/* ---------- DOM mínimo para la nota ---------- */
function makeDoc() {
  const doc = {
    listeners: {},
    activeElement: null,
    body: null,
    createElement(tag) {
      return makeElement(doc, tag);
    },
    addEventListener(type, fn) {
      (doc.listeners[type] || (doc.listeners[type] = [])).push(fn);
    },
    removeEventListener(type, fn) {
      doc.listeners[type] = (doc.listeners[type] || []).filter((f) => f !== fn);
    },
    fire(type, event) {
      for (const fn of [...(doc.listeners[type] || [])]) fn(event);
    },
  };
  doc.body = makeElement(doc, 'body');
  doc.activeElement = doc.body;
  return doc;
}

function makeElement(doc, tag) {
  const el = {
    ownerDocument: doc,
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    textContent: '',
    style: {},
    attrs: {},
    children: [],
    parentNode: null,
    listeners: {},
    classList: {
      add(name) {
        if (!el.className.split(/\s+/).includes(name)) el.className = (el.className + ' ' + name).trim();
      },
      remove(name) {
        el.className = el.className.split(/\s+/).filter((n) => n && n !== name).join(' ');
      },
      contains(name) {
        return el.className.split(/\s+/).includes(name);
      },
    },
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = el;
      el.children.push(child);
      return child;
    },
    removeChild(child) {
      el.children = el.children.filter((c) => c !== child);
      child.parentNode = null;
      return child;
    },
    remove() {
      if (el.parentNode) el.parentNode.removeChild(el);
    },
    setAttribute(name, value) {
      el.attrs[name] = String(value);
    },
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(el.attrs, name) ? el.attrs[name] : null;
    },
    addEventListener(type, fn) {
      (el.listeners[type] || (el.listeners[type] = [])).push(fn);
    },
    removeEventListener(type, fn) {
      el.listeners[type] = (el.listeners[type] || []).filter((f) => f !== fn);
    },
    focus() {
      doc.activeElement = el;
    },
    querySelectorAll() {
      return [];
    },
    closest() {
      return null;
    },
  };
  return el;
}

function boot(keys, extra = {}) {
  const sandbox = {
    console,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Date,
    RegExp,
    Error,
    Map,
    Set,
    isFinite,
    isNaN,
    parseInt,
    parseFloat,
    ...extra,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.REGALO = {};
  const context = vm.createContext(sandbox);
  for (const key of keys) vm.runInContext(SRC[key], context, { filename: key });
  return sandbox;
}

function findClass(el, name) {
  if (String(el.className || '').split(/\s+/).includes(name)) return el;
  for (const c of el.children || []) {
    const hit = findClass(c, name);
    if (hit) return hit;
  }
  return null;
}

function textOf(el) {
  const out = [];
  if (el.textContent) out.push(el.textContent);
  for (const c of el.children || []) out.push(textOf(c));
  return out.join(' ');
}

/* Contexto 2D mínimo que registra los colores y los degradados pintados. */
function makeCtx() {
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalCompositeOperation: 'source-over',
    lineCap: 'butt',
    fills: [],
    strokes: [],
    stops: [],
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    clip() {},
    ellipse() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    createRadialGradient() {
      return {
        addColorStop(_offset, color) {
          ctx.stops.push(String(color));
        },
      };
    },
    createLinearGradient() {
      return {
        addColorStop(_offset, color) {
          ctx.stops.push(String(color));
        },
      };
    },
    fillRect() {
      ctx.fills.push(String(ctx.fillStyle));
    },
    stroke() {
      ctx.strokes.push(String(ctx.strokeStyle));
    },
  };
  return ctx;
}

function alfaDe(estilos, rgb) {
  const prefijo = 'rgba(' + rgb + ',';
  for (const estilo of estilos) {
    if (estilo.startsWith(prefijo)) return parseFloat(estilo.slice(prefijo.length));
  }
  return NaN;
}

describe('mundo-letras.js · borradores de la Fase 2', () => {
  it('tiene las tres notas, en español, sin fechas ni Math.random', () => {
    const R = boot(['mundo-letras.js']).REGALO;
    expect(R.mundoLetras).toBeTruthy();
    for (const clave of ['picnic', 'cofre', 'piedra', 'bote', 'botella']) {
      const n = R.mundoLetras[clave];
      expect(n).toBeTruthy();
      expect(n.titulo.length).toBeGreaterThan(3);
      expect(n.texto.length).toBeGreaterThan(40);
    }
    const todo = JSON.stringify(R.mundoLetras);
    expect(todo).toMatch(/Mariana|M \+ R|claro|bosque|taza|libro|cofre/i);
    expect(todo).not.toMatch(/\b(19|20)\d{2}\b/);
    expect(todo).not.toMatch(/\b(the|and|with|love|dear|from)\b/i);
    expect(/Math\.random\s*\(/.test(SRC['mundo-letras.js'])).toBe(false);
  });
});

describe('mundo-nota.js · nota de papel accesible', () => {
  it('abre con foco en Cerrar, cierra con Escape y devuelve el foco', () => {
    const doc = makeDoc();
    const root = makeElement(doc, 'main');
    const R = boot(['mundo-letras.js', 'mundo-nota.js'], { document: doc }).REGALO;
    let cerradas = 0;
    const api = R.mundoNota.init({ root, reduced: false, onClose: () => cerradas++ });
    expect(root.children.length).toBe(1);
    const section = root.children[0];
    expect(section.hidden).toBe(true);
    expect(section.getAttribute('role')).toBe('dialog');
    expect(section.getAttribute('aria-modal')).toBe('true');
    expect(section.getAttribute('aria-labelledby')).toBe('mundo-nota-titulo');

    const prev = makeElement(doc, 'canvas');
    doc.activeElement = prev;
    api.open({ letras: R.mundoLetras.picnic });
    expect(api.isOpen()).toBe(true);
    expect(section.hidden).toBe(false);
    expect(textOf(section)).toContain(R.mundoLetras.picnic.titulo);
    expect(textOf(section)).toContain(R.mundoLetras.picnic.texto.slice(0, 12));
    const btn = findClass(section, 'mundo-nota__cerrar');
    expect(btn).toBeTruthy();
    expect(doc.activeElement).toBe(btn);

    let prevenido = 0;
    doc.fire('keydown', {
      key: 'Escape',
      preventDefault() {
        prevenido++;
      },
    });
    expect(prevenido).toBe(1);
    expect(cerradas).toBe(1);
    expect(api.isOpen()).toBe(false);
    expect(section.hidden).toBe(true);
    expect(doc.activeElement).toBe(prev);
  });

  it('cierra al pulsar el velo o el botón y destroy retira la sección', () => {
    const doc = makeDoc();
    const root = makeElement(doc, 'main');
    const R = boot(['mundo-letras.js', 'mundo-nota.js'], { document: doc }).REGALO;
    let cerradas = 0;
    const api = R.mundoNota.init({ root, reduced: true, onClose: () => cerradas++ });
    const section = root.children[0];
    expect(section.className).toContain('mundo-nota--reduced');

    api.open({ letras: R.mundoLetras.cofre });
    const velo = findClass(section, 'mundo-nota__velo');
    for (const fn of [...(velo.listeners.click || [])]) fn({ target: velo });
    expect(cerradas).toBe(1);
    expect(api.isOpen()).toBe(false);

    api.open({ letras: R.mundoLetras.piedra });
    const btn = findClass(section, 'mundo-nota__cerrar');
    for (const fn of [...(btn.listeners.click || [])]) fn({ preventDefault() {} });
    expect(cerradas).toBe(2);
    expect(api.isOpen()).toBe(false);

    api.destroy();
    expect(root.children.length).toBe(0);
  });

  it('no usa innerHTML, Math.random ni deja texto en reposo', () => {
    expect(/innerHTML\s*=/.test(SRC['mundo-nota.js'])).toBe(false);
    expect(/Math\.random\s*\(/.test(SRC['mundo-nota.js'])).toBe(false);
    const doc = makeDoc();
    const root = makeElement(doc, 'main');
    const R = boot(['mundo-letras.js', 'mundo-nota.js'], { document: doc }).REGALO;
    R.mundoNota.init({ root, reduced: false, onClose: () => {} });
    expect(findClass(root.children[0], 'mundo-nota__texto')).toBeFalsy();
  });
});

describe('mundo-hd.js · secretos del claro', () => {
  it('expone API, es inerte sin imagen y no usa Math.random/console.log', () => {
    const R = boot(['mundo-hd.js']).REGALO;
    expect(R.mundoVivo).toBeTruthy();
    for (const fn of ['init', 'update', 'drawBase', 'drawAire', 'pointerDown', 'state', 'constelaciones']) {
      expect(typeof R.mundoVivo[fn]).toBe('function');
    }
    const api = R.mundoVivo.init({ root: null, fondo: null, reduced: false });
    expect(api).toBeTruthy();
    expect(api.pointerDown(10, 10, 'mouse')).toBe(false);
    expect(() => api.update(0.02, 4.2, { night: 0 }, { inside: false }, { still: true })).not.toThrow();
    expect(() => api.drawBase({}, 4.2, {}, null, 1440, 810)).not.toThrow();
    expect(() => api.drawAire({}, 4.2, {}, null, 1440, 810)).not.toThrow();
    expect(api.state()).toHaveProperty('hoverPiedra');
    expect(/Math\.random\s*\(/.test(SRC['mundo-hd.js'])).toBe(false);
    expect(/console\.log\s*\(/.test(SRC['mundo-hd.js'])).toBe(false);
  });

  it('dibuja Géminis y Piscis de noche y los enciende con el cursor', () => {
    const R = boot(['mundo-hd.js']).REGALO;
    const api = R.mundoVivo.init({ root: null, fondo: {}, reduced: false });
    const snap = { night: 1, rain: 0, fog: 0, wind: 1, epoch: 'brisa' };
    const fuera = { x: 20, y: 20, inside: true };
    const dentro = { x: 273, y: 30, inside: true };

    api.update(0.02, 4.2, snap, fuera, { still: true });
    const reposo = makeCtx();
    api.drawAire(reposo, 4.2, snap, null, 1440, 810);
    expect(alfaDe(reposo.strokes, '244, 231, 196')).toBeCloseTo(0.26, 3);
    expect(alfaDe(reposo.strokes, '198, 224, 255')).toBeCloseTo(0.26, 3);

    api.update(0.02, 4.2, snap, dentro, { still: true });
    const hover = makeCtx();
    api.drawAire(hover, 4.2, snap, null, 1440, 810);
    expect(alfaDe(hover.strokes, '244, 231, 196')).toBeCloseTo(0.62, 3);
    expect(alfaDe(hover.strokes, '198, 224, 255')).toBeCloseTo(0.62, 3);

    const diaSnap = { ...snap, night: 0 };
    api.update(0.02, 4.2, diaSnap, dentro, { still: true });
    const dia = makeCtx();
    api.drawAire(dia, 4.2, diaSnap, null, 1440, 810);
    expect(alfaDe(dia.strokes, '244, 231, 196')).toBeNaN();
    expect(alfaDe(dia.strokes, '198, 224, 255')).toBeNaN();
  });

  it('proyecta las constelaciones reales dentro de la abertura del cielo', () => {
    const R = boot(['mundo-hd.js']).REGALO;
    const c = R.mundoVivo.constelaciones();
    // topología real: 12 estrellas/11 líneas (Géminis) y 22/23 (Piscis)
    expect(c.geminis.length).toBe(12);
    expect(c.geminisAristas.length).toBe(11);
    expect(c.pisces.length).toBe(22);
    expect(c.piscesAristas.length).toBe(23);

    // el cielo es un polígono real (abertura del dosel), no una elipse
    expect(Array.isArray(c.cielo)).toBe(true);
    expect(c.cielo.length).toBeGreaterThanOrEqual(12);

    // punto-en-polígono: todos los astros caen dentro de la abertura, así
    // ninguno se dibuja encima del árbol
    const dentro = (p) => {
      const poly = c.cielo;
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0];
        const yi = poly[i][1];
        const xj = poly[j][0];
        const yj = poly[j][1];
        if (yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi) {
          inside = !inside;
        }
      }
      return inside;
    };
    for (const p of c.geminis) expect(dentro(p)).toBe(true);
    for (const p of c.pisces) expect(dentro(p)).toBe(true);

    // Géminis queda por encima de Piscis (dos figuras separadas en el cielo)
    const medioG = c.geminis.reduce((s, p) => s + p.y, 0) / c.geminis.length;
    const medioP = c.pisces.reduce((s, p) => s + p.y, 0) / c.pisces.length;
    expect(medioG).toBeLessThan(medioP - 10);

    // Cástor y Pólux: las dos más brillantes de Géminis, arriba y juntas
    const brillantes = c.geminis.filter((p) => p.s >= 1.1);
    expect(brillantes.length).toBe(2);
    for (const p of brillantes) expect(p.y).toBeLessThan(26);
    const d = Math.hypot(brillantes[0].x - brillantes[1].x, brillantes[0].y - brillantes[1].y);
    expect(d).toBeLessThan(9);

    // el nudo Alrescha (α Psc) es la estrella más a la izquierda de Piscis
    const masIzq = c.pisces.reduce((a, p) => (p.x < a.x ? p : a));
    expect(masIzq.x).toBeCloseTo(Math.min(...c.pisces.map((p) => p.x)), 6);
  });

  it('con la foto nocturna encima apaga el cielo procedural (sin doble dibujo)', () => {
    const R = boot(['mundo-hd.js']).REGALO;
    const api = R.mundoVivo.init({ root: null, fondo: {}, reduced: false });
    const snap = { night: 1, rain: 0, fog: 0, wind: 1, epoch: 'brisa' };
    api.update(0.02, 4.2, snap, { x: 20, y: 20, inside: true }, { still: true }, 1);
    expect(api.state().fotoNoche).toBe(1);
    const ctx = makeCtx();
    api.drawAire(ctx, 4.2, snap, null, 1440, 810);
    expect(alfaDe(ctx.strokes, '244, 231, 196')).toBeNaN();
    expect(alfaDe(ctx.strokes, '198, 224, 255')).toBeNaN();
    expect(ctx.fills.some((f) => f.startsWith('rgba(224, 236, 255,'))).toBe(false);

    // en el crepúsculo (foto a medias) el cielo procedural sigue acompañando
    api.update(0.02, 4.2, snap, { x: 20, y: 20, inside: true }, { still: true }, 0.5);
    const crep = makeCtx();
    api.drawAire(crep, 4.2, snap, null, 1440, 810);
    expect(alfaDe(crep.strokes, '244, 231, 196')).toBeCloseTo(0.13, 3);
    expect(alfaDe(crep.strokes, '198, 224, 255')).toBeCloseTo(0.13, 3);
  });

  it('el barquito y la botella abren su nota al tocarlos', () => {
    const doc = makeDoc();
    const root = makeElement(doc, 'main');
    const R = boot(['mundo-letras.js', 'mundo-nota.js', 'mundo-hd.js'], { document: doc }).REGALO;
    const api = R.mundoVivo.init({ root, fondo: {}, reduced: false });
    expect(R.mundoLetras.bote).toBeTruthy();
    expect(R.mundoLetras.botella).toBeTruthy();

    expect(api.pointerDown(161, 196, 'mouse')).toBe(true);
    expect(api.state().nota).toBe(true);
    const sec = findClass(root, 'mundo-nota');
    expect(textOf(sec)).toContain(R.mundoLetras.bote.titulo);
    let btn = findClass(root, 'mundo-nota__cerrar');
    for (const fn of [...(btn.listeners.click || [])]) fn({ preventDefault() {} });
    expect(api.state().nota).toBe(false);

    expect(api.pointerDown(203, 187, 'mouse')).toBe(true);
    expect(textOf(findClass(root, 'mundo-nota'))).toContain(R.mundoLetras.botella.titulo);
    btn = findClass(root, 'mundo-nota__cerrar');
    for (const fn of [...(btn.listeners.click || [])]) fn({ preventDefault() {} });

    expect(api.pointerDown(300, 60, 'mouse')).toBe(false);
  });

  it('el barquito y la botella solo emiten luz suave al hover (sin círculos ni cambios en still)', () => {
    const R = boot(['mundo-hd.js']).REGALO;
    const api = R.mundoVivo.init({ root: null, fondo: {}, reduced: false });
    const snap = { night: 0, rain: 0, fog: 0, wind: 1, epoch: 'brisa' };
    const tieneLuz = (ctx, rgb) => ctx.stops.some((s) => s.startsWith('rgba(' + rgb + ','));

    api.update(0.02, 4.2, snap, { x: 5, y: 5, inside: true }, { still: true });
    const reposo = makeCtx();
    api.drawAire(reposo, 4.2, snap, null, 1440, 810);
    expect(tieneLuz(reposo, '255, 231, 190')).toBe(false);
    expect(tieneLuz(reposo, '198, 232, 255')).toBe(false);

    api.update(0.02, 4.2, snap, { x: 161, y: 196, inside: true }, { still: true });
    expect(api.state().hoverBote).toBe(true);
    const cerca = makeCtx();
    api.drawAire(cerca, 4.2, snap, null, 1440, 810);
    expect(tieneLuz(cerca, '255, 231, 190')).toBe(true);
    // Sin círculos/contornos: no debe haber strokes del barquito
    expect(alfaDe(cerca.strokes, '255, 231, 190')).toBeNaN();

    api.update(0.02, 4.2, snap, { x: 203, y: 187, inside: true }, { still: true });
    expect(api.state().hoverBotella).toBe(true);
    const botella = makeCtx();
    api.drawAire(botella, 4.2, snap, null, 1440, 810);
    expect(tieneLuz(botella, '198, 232, 255')).toBe(true);
    expect(alfaDe(botella.strokes, '198, 232, 255')).toBeNaN();
  });

  it('el campo de girasoles no tiñe el still y se enciende con el cursor', () => {
    const R = boot(['mundo-hd.js']).REGALO;
    const api = R.mundoVivo.init({ root: null, fondo: {}, reduced: false });
    const snap = { night: 0, rain: 0, fog: 0, wind: 1, epoch: 'brisa' };
    const tieneCampo = (ctx) => ctx.stops.some((s) => s.startsWith('rgba(255, 214, 120,'));

    api.update(0.02, 4.2, snap, { x: 5, y: 5, inside: true }, { still: true });
    const quieto = makeCtx();
    api.drawAire(quieto, 4.2, snap, null, 1440, 810);
    expect(tieneCampo(quieto)).toBe(false);

    api.update(0.02, 4.2, snap, { x: 286, y: 118, inside: true }, { still: true });
    const cerca = makeCtx();
    api.drawAire(cerca, 4.2, snap, null, 1440, 810);
    expect(tieneCampo(cerca)).toBe(true);
  });

  it('el cofre y el picnic reaccionan al hover y la nota atrapa el foco con Tab', () => {
    const doc = makeDoc();
    const root = makeElement(doc, 'main');
    const R = boot(['mundo-letras.js', 'mundo-nota.js', 'mundo-hd.js'], { document: doc }).REGALO;
    const api = R.mundoVivo.init({ root, fondo: {}, reduced: false });
    const snap = { night: 0, rain: 0, fog: 0, wind: 1, epoch: 'brisa' };

    api.update(0.02, 4.2, snap, { x: 130, y: 156, inside: true }, { still: true });
    expect(api.state().hoverCofre).toBe(true);
    expect(api.state().hoverPicnic).toBe(false);

    api.update(0.02, 4.2, snap, { x: 84, y: 141, inside: true }, { still: true });
    expect(api.state().hoverPicnic).toBe(true);

    expect(api.pointerDown(130, 156, 'mouse')).toBe(true);
    expect(api.state().nota).toBe(true);
    const btn = findClass(root, 'mundo-nota__cerrar');
    let prevented = false;
    for (const fn of [...(doc.listeners.keydown || [])]) {
      fn({ key: 'Tab', preventDefault() { prevented = true; } });
    }
    expect(prevented).toBe(true);
    expect(doc.activeElement).toBe(btn);
  });

  it('dispara la música al abrir la 1.ª carta, revela «Mar» tras las 5 y abre el Arcón secreto', () => {
    const doc = makeDoc();
    const root = makeElement(doc, 'main');
    const R = boot(['mundo-letras.js', 'mundo-nota.js', 'mundo-hd.js'], { document: doc }).REGALO;
    let firstCount = 0;
    const api = R.mundoVivo.init({
      root,
      fondo: {},
      reduced: false,
      onFirstNote: () => { firstCount++; },
    });
    const cerrarNota = () => {
      const btn = findClass(root, 'mundo-nota__cerrar');
      for (const fn of [...(btn.listeners.click || [])]) fn({ preventDefault() {} });
    };

    // 1.ª carta (piedra) → suena la canción exactamente una vez
    expect(api.pointerDown(70, 179, 'mouse')).toBe(true);
    expect(firstCount).toBe(1);
    expect(api.state().llavePaso).toBe(1);
    cerrarNota();

    // Llave secreta del Arcón: piedra → farol → cofre
    expect(api.pointerDown(222.5, 111, 'mouse')).toBe(true);
    expect(api.state().llavePaso).toBe(2);
    expect(api.pointerDown(130, 156, 'mouse')).toBe(true);
    expect(api.state().arconSecretoVisto).toBe(true);
    expect(textOf(findClass(root, 'mundo-nota'))).toContain(R.mundoLetras.arconFuturo.titulo);
    expect(firstCount).toBe(1);
    cerrarNota();

    // Completar las 5 cartas base (cofre normal, picnic, bote, botella)
    for (const [x, y] of [[130, 156], [84, 141], [161, 196], [203, 187]]) {
      expect(api.pointerDown(x, y, 'mouse')).toBe(true);
      cerrarNota();
    }
    expect(api.state().todasLeidas).toBe(true);
    expect(api.state().celebracionMar).toBeGreaterThan(0);

    // Tocar la estrella dorada sobre la piedra abre la 6.ª carta «Mar»
    expect(api.pointerDown(70, 160, 'mouse')).toBe(true);
    expect(textOf(findClass(root, 'mundo-nota'))).toContain(R.mundoLetras.mar.titulo);
    cerrarNota();

    // Tocar agua cerca del barquito lo mece sin consumir el clic
    expect(api.pointerDown(185, 196, 'mouse')).toBe(false);
    expect(api.state().mecidoBote).toBeGreaterThan(0);

    // Lluvia seguida de despejado de día activa el arcoíris
    api.update(2.0, 10, { night: 0, rain: 0.9, fog: 0, wind: 1, epoch: 'lluvia' }, null, {});
    api.update(0.5, 12, { night: 0, rain: 0.05, fog: 0, wind: 1, epoch: 'brisa' }, null, {});
    expect(api.state().arcoiris).toBeGreaterThan(0);
  });
});