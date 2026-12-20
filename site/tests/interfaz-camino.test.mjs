import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO = path.join(SITE, 'regalo');
const FILES = ['camino-letras.js', 'camino-estado.js', 'camino-arte.js', 'camino-carta.js', 'camino-escena.js'];
const SRC = Object.fromEntries(
  FILES.map((f) => [f, fs.readFileSync(path.join(REGALO, f), 'utf8')]),
);
const QA_CAMINO = path.join(SITE, 'scripts', 'qa', 'qa-camino.cjs');

/* ---------- DOM mínimo (sin jsdom): suficiente para la carta ---------- */
function makeDoc() {
  const doc = {
    listeners: {},
    activeElement: null,
    body: null,
    createElement(tag) {
      const el = makeElement(doc, tag);
      return el;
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
    focused: 0,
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
      el.focused++;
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

function boot(keys = FILES, extra = {}) {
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
    Float32Array,
    Uint32Array,
    Uint8Array,
    setTimeout() {
      return 1;
    },
    clearTimeout() {},
    ...extra,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.REGALO = sandbox.REGALO || {};
  const context = vm.createContext(sandbox);
  for (const key of keys) {
    vm.runInContext(SRC[key], context, { filename: key });
  }
  return sandbox;
}

function ctxSpy() {
  const ops = [];
  const ctx = new Proxy(
    {
      canvas: { width: 384, height: 216 },
      globalAlpha: 1,
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      font: '6px monospace',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      imageSmoothingEnabled: false,
      save() {
        ops.push(['save']);
      },
      restore() {
        ops.push(['restore']);
      },
      fillRect(x, y, w, h) {
        ops.push(['fillRect', x, y, w, h, this.fillStyle, this.globalAlpha]);
      },
      strokeRect(x, y, w, h) {
        ops.push(['strokeRect', x, y, w, h]);
      },
      fillText(text, x, y) {
        ops.push(['fillText', text, x, y]);
      },
      beginPath() {
        ops.push(['beginPath']);
      },
      arc(x, y, r, a, b) {
        ops.push(['arc', x, y, r, a, b]);
      },
      stroke() {
        ops.push(['stroke']);
      },
      fill() {
        ops.push(['fill']);
      },
      translate() {},
      scale() {},
      drawImage() {},
    },
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        return () => {};
      },
      set(target, prop, value) {
        target[prop] = value;
        return true;
      },
    },
  );
  return { ctx, ops };
}

const cfg = (extra = {}) => ({ camino: 0, carta: false, still: false, reduced: false, ...extra });

describe('camino-letras.js · textos provisionales', () => {
  it('declara cinco pistas en el orden de las estaciones, con título y verso', () => {
    const R = boot(['camino-letras.js']).REGALO;
    expect(R.caminoLetras).toBeTruthy();
    const pistas = R.caminoLetras.pistas;
    expect(Array.isArray(pistas)).toBe(true);
    expect(pistas.map((p) => p.id)).toEqual(['setas', 'arroyo', 'ardilla', 'ciervo', 'jardin']);
    for (const p of pistas) {
      expect(p.titulo.length).toBeGreaterThan(2);
      expect(p.verso.length).toBeGreaterThan(8);
    }
    const carta = R.caminoLetras.carta;
    expect(carta.titulo.length).toBeGreaterThan(2);
    expect(carta.saludo).toMatch(/Mariana/);
    expect(Array.isArray(carta.parrafos)).toBe(true);
    expect(carta.parrafos.length).toBeGreaterThanOrEqual(2);
    expect(carta.firma.length).toBeGreaterThan(1);
    // sin fechas ni horas: el regalo no depende de un día concreto
    const texto = JSON.stringify(R.caminoLetras);
    expect(texto).not.toMatch(/\b20\d{2}\b|\b\d{1,2}\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i);
  });

  it('no usa Math.random ni texto en inglés visible', () => {
    expect(/Math\.random\s*\(/.test(SRC['camino-letras.js'])).toBe(false);
    const R = boot(['camino-letras.js']).REGALO;
    const texto = JSON.stringify(R.caminoLetras);
    expect(texto).not.toMatch(/\b(the|and|with|love|dear|from)\b/i);
  });
});

describe('camino-estado.js · máquina de las cinco pistas', () => {
  it('expone las estaciones en orden y un estado inicial sin texto ni cámara', () => {
    const R = boot(['camino-letras.js', 'camino-estado.js']).REGALO;
    const E = R.caminoEstado;
    expect(E.ESTACIONES.map((e) => e.id)).toEqual(['setas', 'arroyo', 'ardilla', 'ciervo', 'jardin']);
    for (const e of E.ESTACIONES) {
      expect(typeof e.x).toBe('number');
      expect(typeof e.y).toBe('number');
      expect(e.radio).toBeGreaterThan(10);
      expect(e.hold).toBeGreaterThan(0);
      expect(e.momento).toBeGreaterThan(1);
      expect(e.flor).toHaveProperty('x');
      expect(e.flor).toHaveProperty('y');
    }
    const st = E.create();
    const s = E.stateOf(st);
    expect(s.etapa).toBe(0);
    expect(s.progreso).toBe(0);
    expect(s.momento).toBeNull();
    expect(s.fase).toBe(0);
    expect(s.carta).toBe(false);
    expect(s.gesto).toBeNull();
    expect(s.pista).toBeNull();
    expect(s.girasoles).toHaveLength(5);
    expect(s.girasoles.every((g) => !g.visible)).toBe(true);
    expect(s.morpho.visible).toBe(false);
    expect(s.sobre.visible).toBe(false);
    expect(E.cameraOf(st)).toEqual({ x: 192, y: 108, zoom: 1, activa: false });
  });

  it('sostener la primera pista completa setas, abre su momento y hace crecer un girasol', () => {
    const R = boot(['camino-letras.js', 'camino-estado.js']).REGALO;
    const E = R.caminoEstado;
    const st = E.create();
    const setas = E.ESTACIONES[0];
    const down = E.pointerDown(st, setas.x, setas.y, 'mouse');
    expect(down.consumed).toBe(true);
    expect(E.stateOf(st).gesto).toMatchObject({ activo: true, estacion: 'setas' });
    for (let i = 0; i < 90; i++) E.update(st, 0.02, i * 0.02);
    const s = E.stateOf(st);
    expect(s.etapa).toBe(1);
    expect(s.momento).toBe('setas');
    expect(s.pista.id).toBe('setas');
    expect(s.girasoles[0].visible).toBe(true);
    expect(s.girasoles[0].grow).toBeGreaterThan(0);
    expect(s.girasoles.filter((g) => g.visible)).toHaveLength(1);
    expect(s.gesto).toBeNull();
    // el momento termina y el verso desaparece; el girasol queda
    for (let i = 0; i < 220; i++) E.update(st, 0.02, 2 + i * 0.02);
    const after = E.stateOf(st);
    expect(after.momento).toBeNull();
    expect(after.pista).toBeNull();
    expect(after.etapa).toBe(1);
    expect(after.girasoles[0].grow).toBe(1);
  });

  it('el clic/toque es alternativa al gesto sostenido', () => {
    const R = boot(['camino-letras.js', 'camino-estado.js']).REGALO;
    const E = R.caminoEstado;
    const st = E.create();
    const setas = E.ESTACIONES[0];
    E.pointerDown(st, setas.x, setas.y, 'touch');
    const up = E.pointerUp(st, setas.x, setas.y);
    expect(up.completada).toBe(true);
    expect(E.stateOf(st).etapa).toBe(1);
    expect(E.stateOf(st).momento).toBe('setas');
  });

  it('el arroyo se completa arrastrando por el agua; una pulsación lejos no altera el orden', () => {
    const R = boot(['camino-letras.js', 'camino-estado.js']).REGALO;
    const E = R.caminoEstado;
    const st = E.create();
    const arroyo = E.ESTACIONES[1];
    expect(E.pointerDown(st, arroyo.x, arroyo.y, 'mouse').consumed).toBe(false);
    expect(E.stateOf(st).etapa).toBe(0);
    const setas = E.ESTACIONES[0];
    E.pointerDown(st, setas.x, setas.y, 'mouse');
    E.pointerUp(st, setas.x, setas.y);
    // durante el momento no se encadenan pistas
    expect(E.pointerDown(st, arroyo.x, arroyo.y, 'mouse').consumed).toBe(false);
    for (let i = 0; i < 200; i++) E.update(st, 0.02, i * 0.02);
    E.pointerDown(st, arroyo.x, arroyo.y, 'mouse');
    E.pointerMove(st, arroyo.x + 38, arroyo.y - 4);
    const s = E.stateOf(st);
    expect(s.etapa).toBe(2);
    expect(s.momento).toBe('arroyo');
    expect(s.gesto).toBeNull();
  });

  it('presets ?camino=0..5 son deterministas y el 5 deja el jardín y el sobre listos', () => {
    const R = boot(['camino-letras.js', 'camino-estado.js']).REGALO;
    const E = R.caminoEstado;
    for (let n = 0; n <= 5; n++) {
      const st = E.create({ etapa: n });
      const s = E.stateOf(st);
      expect(s.etapa).toBe(n);
      expect(s.girasoles.filter((g) => g.visible)).toHaveLength(n);
      expect(s.girasoles.every((g) => !g.visible || g.grow === 1)).toBe(true);
    }
    const final = E.stateOf(E.create({ etapa: 5 }));
    expect(final.final).toBe(true);
    expect(final.sobre.visible).toBe(true);
    expect(final.morpho.visible).toBe(true);
    expect(final.morpho.modo).toBe('posado');
    expect(E.cameraOf(E.create({ etapa: 5 })).activa).toBe(true);
    // misma entrada, mismo estado (sin Math.random)
    const a = JSON.stringify(E.stateOf(E.create({ etapa: 3 })));
    const b = JSON.stringify(E.stateOf(E.create({ etapa: 3 })));
    expect(a).toBe(b);
  });

  it('la quinta pista cierra el camino, posa el morpho en el sobre y permite abrir/cerrar la carta', () => {
    const R = boot(['camino-letras.js', 'camino-estado.js']).REGALO;
    const E = R.caminoEstado;
    const st = E.create({ etapa: 4 });
    const jardin = E.ESTACIONES[4];
    E.pointerDown(st, jardin.x, jardin.y, 'mouse');
    for (let i = 0; i < 100; i++) E.update(st, 0.02, i * 0.02);
    expect(E.stateOf(st).etapa).toBe(5);
    expect(E.stateOf(st).momento).toBe('jardin');
    for (let i = 0; i < 420; i++) E.update(st, 0.02, 2 + i * 0.02);
    const s = E.stateOf(st);
    expect(s.momento).toBeNull();
    expect(s.final).toBe(true);
    expect(s.sobre.visible).toBe(true);
    expect(s.morpho.modo).toBe('posado');
    expect(s.girasoles.every((g) => g.visible && g.grow === 1)).toBe(true);
    expect(E.openLetter(st)).toBe(true);
    expect(E.stateOf(st).carta).toBe(true);
    expect(E.cameraOf(st).activa).toBe(true);
    expect(E.closeLetter(st)).toBe(true);
    expect(E.stateOf(st).carta).toBe(false);
  });

  it('no usa Math.random y tolera update con dt 0 (still)', () => {
    expect(/Math\.random\s*\(/.test(SRC['camino-estado.js'])).toBe(false);
    const R = boot(['camino-letras.js', 'camino-estado.js']).REGALO;
    const E = R.caminoEstado;
    const st = E.create({ etapa: 2, still: true });
    const before = JSON.stringify(E.stateOf(st));
    for (let i = 0; i < 30; i++) E.update(st, 0, 4.2);
    const after = JSON.stringify(E.stateOf(st));
    expect(after).toBe(before);
  });
});

describe('camino-arte.js · sprites pixel-art deterministas', () => {
  it('expone los helpers y no usa Math.random', () => {
    const R = boot(['camino-arte.js']).REGALO;
    expect(R.caminoArte).toBeTruthy();
    for (const fn of [
      'dibujarGirasol',
      'dibujarMorpho',
      'dibujarSobre',
      'dibujarNomeolvides',
      'dibujarPetalo',
      'dibujarSemilla',
      'dibujarArdilla',
      'dibujarAnillo',
      'dibujarRayo',
    ]) {
      expect(typeof R.caminoArte[fn]).toBe('function');
    }
    expect(/Math\.random\s*\(/.test(SRC['camino-arte.js'])).toBe(false);
  });

  it('dibuja girasol creciente, morpho, sobre, nomeolvides y espíritus sin lanzar errores', () => {
    const R = boot(['camino-arte.js']).REGALO;
    const A = R.caminoArte;
    const { ctx } = ctxSpy();
    expect(() => A.dibujarGirasol(ctx, 268, 168, 1, 4.2, { noche: 0, viento: 1 })).not.toThrow();
    expect(() => A.dibujarMorpho(ctx, 120, 80, 4.2, { modo: 'vuelo', visible: true })).not.toThrow();
    expect(() => A.dibujarSobre(ctx, 318, 190, 4.2, { abierto: false })).not.toThrow();
    expect(() => A.dibujarNomeolvides(ctx, 318, 190, 26, 4.2, { abierto: 1 })).not.toThrow();
    expect(() => A.dibujarPetalo(ctx, 100, 100, 4.2, 0)).not.toThrow();
    expect(() => A.dibujarSemilla(ctx, 100, 100, 4.2)).not.toThrow();
    expect(() => A.dibujarArdilla(ctx, 81, 124, 4.2, 1)).not.toThrow();
    expect(() => A.dibujarAnillo(ctx, 250, 176, 26, 0.5, 4.2)).not.toThrow();
    expect(() => A.dibujarRayo(ctx, 250, 60, 290, 170, 0.6)).not.toThrow();
  });

  it('es determinista y responde al crecimiento y a la apertura del sobre', () => {
    const R = boot(['camino-arte.js']).REGALO;
    const A = R.caminoArte;
    const shot = (fn) => {
      const { ctx, ops } = ctxSpy();
      fn(ctx);
      return JSON.stringify(ops);
    };
    expect(shot((c) => A.dibujarGirasol(c, 268, 168, 1, 4.2, { noche: 0, viento: 1 }))).toBe(
      shot((c) => A.dibujarGirasol(c, 268, 168, 1, 4.2, { noche: 0, viento: 1 })),
    );
    expect(shot((c) => A.dibujarGirasol(c, 268, 168, 0.35, 4.2, { noche: 0 }))).not.toBe(
      shot((c) => A.dibujarGirasol(c, 268, 168, 1, 4.2, { noche: 0 })),
    );
    expect(shot((c) => A.dibujarGirasol(c, 268, 168, 0, 4.2, { noche: 0 }))).toBe('[]');
    expect(shot((c) => A.dibujarSobre(c, 318, 190, 4.2, { abierto: true }))).not.toBe(
      shot((c) => A.dibujarSobre(c, 318, 190, 4.2, { abierto: false })),
    );
    expect(shot((c) => A.dibujarMorpho(c, 120, 80, 4.2, { modo: 'vuelo' }))).not.toBe(
      shot((c) => A.dibujarMorpho(c, 120, 80, 4.2, { modo: 'posado' })),
    );
  });
});

describe('camino-carta.js · capa DOM accesible', () => {
  it('construye un diálogo con papel cálido, tinta azul, cierre y textos de la carta', () => {
    const doc = makeDoc();
    const root = makeElement(doc, 'main');
    const R = boot(['camino-letras.js', 'camino-carta.js'], { document: doc }).REGALO;
    const api = R.caminoCarta.init({ root, reduced: false, onClose: () => {} });
    expect(root.children.length).toBe(1);
    api.open({ letras: R.caminoLetras });
    const section = root.children[0];
    expect(section.hidden).toBe(false);
    expect(section.getAttribute('role')).toBe('dialog');
    expect(section.getAttribute('aria-modal')).toBe('true');
    expect(section.getAttribute('aria-labelledby')).toBe('carta-titulo');
    const texto = JSON.stringify(collectText(section));
    expect(texto).toContain(R.caminoLetras.carta.titulo);
    expect(texto).toContain(R.caminoLetras.carta.saludo);
    expect(texto).toContain(R.caminoLetras.carta.firma);
    for (const p of R.caminoLetras.carta.parrafos) expect(texto).toContain(p.slice(0, 12));
    const closeBtn = findClass(section, 'carta__cerrar');
    expect(closeBtn).toBeTruthy();
    expect(doc.activeElement).toBe(closeBtn);
    expect(api.isOpen()).toBe(true);
  });

  it('Escape cierra, devuelve el foco y avisa al llamante; reduced-motion se marca en la raíz', () => {
    const doc = makeDoc();
    const root = makeElement(doc, 'main');
    let closed = 0;
    const R = boot(['camino-letras.js', 'camino-carta.js'], { document: doc }).REGALO;
    const api = R.caminoCarta.init({ root, reduced: true, onClose: () => closed++ });
    const prev = makeElement(doc, 'canvas');
    doc.activeElement = prev;
    api.open({ letras: R.caminoLetras });
    expect(api.isOpen()).toBe(true);
    let prevented = 0;
    doc.fire('keydown', {
      key: 'Escape',
      preventDefault() {
        prevented++;
      },
    });
    expect(prevented).toBe(1);
    expect(api.isOpen()).toBe(false);
    expect(closed).toBe(1);
    expect(root.children[0].hidden).toBe(true);
    expect(doc.activeElement).toBe(prev);
    expect(findClass(root.children[0], 'carta__velo')).toBeTruthy();
    expect(root.children[0].className).toMatch(/carta--reduced/);
    // reabrir y cerrar con el botón
    api.open({ letras: R.caminoLetras });
    const closeBtn = findClass(root.children[0], 'carta__cerrar');
    for (const fn of [...(closeBtn.listeners.click || [])]) fn({ preventDefault() {} });
    expect(api.isOpen()).toBe(false);
    expect(closed).toBe(2);
    api.destroy();
    expect(root.children.length).toBe(0);
  });

  it('anuncia en una región aria-live sin innerHTML, sin Math.random y sin tocar el texto en reposo', () => {
    expect(/innerHTML\s*=/.test(SRC['camino-carta.js'])).toBe(false);
    expect(/Math\.random\s*\(/.test(SRC['camino-carta.js'])).toBe(false);
    const doc = makeDoc();
    const root = makeElement(doc, 'main');
    const R = boot(['camino-letras.js', 'camino-carta.js'], { document: doc }).REGALO;
    const api = R.caminoCarta.init({ root, reduced: false, onClose: () => {} });
    const section = root.children[0];
    expect(section.hidden).toBe(true);
    expect(findClass(section, 'carta__parrafo')).toBeFalsy();
    api.open({ letras: R.caminoLetras });
    api.anunciar('Primera pista: setas del claro.');
    const live = findAttr(section, 'aria-live', 'polite');
    expect(live).toBeTruthy();
    expect(live.textContent).toContain('Primera pista');
    api.close();
  });
});

function collectText(el) {
  const out = [];
  if (el.textContent) out.push(el.textContent);
  for (const c of el.children || []) out.push(...collectText(c));
  return out;
}
function findClass(el, name) {
  if (String(el.className || '').split(/\s+/).includes(name)) return el;
  for (const c of el.children || []) {
    const hit = findClass(c, name);
    if (hit) return hit;
  }
  return null;
}
function findAttr(el, attr, value) {
  if (el.getAttribute && el.getAttribute(attr) === value) return el;
  for (const c of el.children || []) {
    const hit = findAttr(c, attr, value);
    if (hit) return hit;
  }
  return null;
}

describe('camino-escena.js · REGALO.camino (estado, cámara y carta)', () => {
  function bootEscena(extraCfg = {}) {
    const doc = makeDoc();
    const root = makeElement(doc, 'main');
    root.id = 'regalo';
    doc.getElementById = (id) => (id === 'regalo' ? root : null);
    const duked = [];
    const sandbox = boot(FILES, { document: doc });
    sandbox.REGALO.ambiente = { setDuck: (c, t) => duked.push([c, t]) };
    const R = sandbox.REGALO;
    // recargar escena ya con ambiente/documento
    const context = vm.createContext(sandbox);
    vm.runInContext(SRC['camino-escena.js'], context, { filename: 'camino-escena.js' });
    R.camino.init({ cfg: cfg(extraCfg), isla: null });
    return { R, doc, root, duked };
  }

  it('en etapa 0 no dibuja nada ni activa la cámara: T-18 intacta', () => {
    const { R } = bootEscena({ camino: 0 });
    const { ctx, ops } = ctxSpy();
    R.camino.draw(ctx, 4.2, { night: 0, wind: 1, rain: 0, fog: 0 }, {});
    expect(ops).toEqual([]);
    expect(R.camino.camera()).toEqual({ x: 192, y: 108, zoom: 1, activa: false });
    const s = R.camino.state();
    for (const k of ['etapa', 'progreso', 'momento', 'fase', 'carta', 'gesto', 'girasoles', 'morpho', 'sobre', 'pista']) {
      expect(s).toHaveProperty(k);
    }
    expect(s.etapa).toBe(0);
    expect(s.pista).toBeNull();
    // pulsar fuera de la primera estación no consume ni cambia estado
    expect(R.camino.pointerDown(5, 5, 'mouse')).toBe(false);
    expect(R.camino.state().etapa).toBe(0);
  });

  it('el gesto de la primera pista avanza, muestra el verso solo durante el momento y dibuja el girasol', () => {
    const { R } = bootEscena({ camino: 0 });
    const setas = R.caminoEstado.ESTACIONES[0];
    expect(R.camino.pointerDown(setas.x, setas.y, 'mouse')).toBe(true);
    expect(R.camino.pointerUp(setas.x, setas.y)).toBeTruthy();
    const s1 = R.camino.state();
    expect(s1.etapa).toBe(1);
    expect(s1.momento).toBe('setas');
    expect(s1.pista.id).toBe('setas');
    const { ctx, ops } = ctxSpy();
    R.camino.draw(ctx, 4.2, { night: 0, wind: 1, rain: 0, fog: 0 }, {});
    expect(ops.length).toBeGreaterThan(0);
    expect(ops.some((o) => o[0] === 'fillText')).toBe(true);
    expect(R.camino.camera().activa).toBe(true);
    // avanzar hasta cerrar el momento
    for (let i = 0; i < 220; i++) {
      R.camino.update(0.02, 0.02, 4.2 + i * 0.02, { night: 0, wind: 1, rain: 0, fog: 0 }, { x: -99, y: -99 });
    }
    const s2 = R.camino.state();
    expect(s2.momento).toBeNull();
    expect(s2.pista).toBeNull();
    expect(s2.etapa).toBe(1);
    // fuera del momento no hay texto en la escena
    const { ctx: c2, ops: o2 } = ctxSpy();
    R.camino.draw(c2, 5.2, { night: 0, wind: 1, rain: 0, fog: 0 }, {});
    expect(o2.some((o) => o[0] === 'fillText')).toBe(false);
  });

  it('en etapa 5 el sobre azul espera en el jardín, la cámara empuja y el clic/toque abre la carta', () => {
    const { R, duked, doc, root } = bootEscena({ camino: 5 });
    const s = R.camino.state();
    expect(s.final).toBe(true);
    expect(s.sobre.visible).toBe(true);
    const cam = R.camino.camera();
    expect(cam.activa).toBe(true);
    expect(cam.zoom).toBeGreaterThan(1);
    const { ctx, ops } = ctxSpy();
    R.camino.draw(ctx, 4.2, { night: 0, wind: 1, rain: 0, fog: 0 }, {});
    expect(ops.length).toBeGreaterThan(0);
    // el sobre se abre con clic/toque
    expect(R.camino.pointerDown(318, 190, 'touch')).toBe('carta');
    expect(R.camino.state().carta).toBe(true);
    expect(root.children[0].hidden).toBe(false);
    expect(duked.length).toBeGreaterThan(0);
    expect(duked[duked.length - 1][0]).toBeLessThan(1);
    expect(doc.activeElement).toBe(findClass(root.children[0], 'carta__cerrar'));
    // mientras la carta está abierta el bosque no recibe gestos
    expect(R.camino.pointerDown(100, 100, 'mouse')).toBe(false);
    R.camino.update(0.02, 0.02, 4.3, { night: 0, wind: 1, rain: 0, fog: 0 }, { x: 100, y: 100 });
    // Escape cierra y devuelve el ambiente a su nivel
    doc.fire('keydown', { key: 'Escape', preventDefault() {} });
    expect(R.camino.state().carta).toBe(false);
    expect(duked[duked.length - 1][0]).toBe(1);
    expect(R.camino.camera().activa).toBe(true);
  });

  it('?carta=1 abre la carta al arrancar en el estado preseteado', () => {
    const { R, root } = bootEscena({ camino: 5, carta: true });
    expect(R.camino.state().carta).toBe(true);
    expect(root.children[0].hidden).toBe(false);
    expect(R.camino.camera().zoom).toBeGreaterThan(1);
    expect(R.camino.closeLetter()).toBe(true);
    expect(root.children[0].hidden).toBe(true);
    expect(R.camino.state().carta).toBe(false);
  });

  it('sin Math.random, sin innerHTML y con el contrato completo de API', () => {
    for (const f of ['camino-escena.js', 'camino-carta.js']) {
      expect(/Math\.random\s*\(/.test(SRC[f])).toBe(false);
      expect(/innerHTML\s*=/.test(SRC[f])).toBe(false);
    }
    const { R } = bootEscena({ camino: 0 });
    for (const fn of [
      'init',
      'update',
      'draw',
      'pointerDown',
      'pointerMove',
      'pointerUp',
      'pointerCancel',
      'pointerLeave',
      'state',
      'openLetter',
      'closeLetter',
      'camera',
    ]) {
      expect(typeof R.camino[fn]).toBe('function');
    }
    R.camino.pointerLeave();
    R.camino.pointerCancel();
    expect(() => R.camino.draw(ctxSpy().ctx, 0, {}, {})).not.toThrow();
  });
});

describe('scripts/qa/qa-camino.cjs · arnés QA de T-19', () => {
  const qa = fs.readFileSync(QA_CAMINO, 'utf8');

  it('existe y cubre las 5 pistas, gestos, carta, reduced, móvil, still y perf', () => {
    expect(qa).toMatch(/puppeteer/i);
    for (const token of [
      'camino=',
      'carta=1',
      'setas',
      'arroyo',
      'ardilla',
      'ciervo',
      'jardin',
      'carta',
      'reduced',
      'still',
      'perf',
      '1440',
      '810',
      '390',
      '844',
      '768',
      '1024',
    ]) {
      expect(qa).toContain(token);
    }
    expect(qa).toMatch(/--out/);
    // si algo falla, el arnés termina con código distinto de 0
    expect(qa).toMatch(/process\.exitCode\s*=\s*1|process\.exit\(1\)/);
    // sin console.log (informa por stdout con process.stdout.write)
    expect(qa).not.toMatch(/console\.log\s*\(/);
  });
});
