import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ISLA_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'isla.js'), 'utf8');
const SNAP_DAY = { night: 0, hour: 14 };
/* Hash del fotograma en reposo de isla.js en master b23997b (t=1.0, dt=0.016,
   snap de día). El rediseño solo puede añadir cosas con expAlpha>0: si este
   hash cambia, el HUD en reposo cambió y hay que justificarlo. */
const REST_HASH_MASTER = '74e6d638b3f45514c6c18324e378b21d3bbb2d5a13708f8cf950384393dd5e18';

function makeHudEnv({ reduced = false, coarse = false, prefs = null } = {}) {
  const shared = {
    clockNow: 0,
    audioCreated: 0,
    audioPlayCalls: 0,
    audioPauseCalls: 0,
    audios: [],
    texts: [],
    canvases: [],
    winListeners: new Map(),
    docListeners: new Map(),
  };

  function addListener(map, type, fn, capture) {
    if (!map.has(type)) map.set(type, []);
    map.get(type).push({ fn, capture: !!capture });
  }
  function fireOn(map, type, evt) {
    const list = map.get(type) || [];
    for (const { fn } of list) fn(evt);
  }

  function makeCtx(canvas) {
    return {
      fillStyle: '#000000',
      strokeStyle: '#000000',
      globalAlpha: 1,
      font: '',
      textBaseline: 'alphabetic',
      imageSmoothingEnabled: true,
      _ops: [],
      _stack: [],
      _rec(op, args) {
        if (canvas.__main) {
          this._ops.push({ op, args, fill: this.fillStyle, alpha: Math.round(this.globalAlpha * 1000) / 1000 });
        }
      },
      save() {
        this._stack.push({ alpha: this.globalAlpha, fill: this.fillStyle });
        this._rec('save', []);
      },
      restore() {
        const s = this._stack.pop();
        if (s) {
          this.globalAlpha = s.alpha;
          this.fillStyle = s.fill;
        }
        this._rec('restore', []);
      },
      clearRect(...a) {
        this._rec('clearRect', a);
      },
      fillRect(...a) {
        this._rec('fillRect', a);
      },
      beginPath() {
        this._rec('beginPath', []);
      },
      rect(...a) {
        this._rec('rect', a);
      },
      clip() {
        this._rec('clip', []);
      },
      drawImage(img, ...a) {
        this._rec('drawImage', [img && img.__id ? img.__id : 'img', ...a]);
      },
      fillText(text, x, y) {
        shared.texts.push({ text: String(text), x, y, font: this.font });
        this._rec('fillText', [String(text), x, y]);
      },
      measureText(text) {
        return { width: Math.max(1, String(text).length * 6) };
      },
      getImageData(x, y, w, h) {
        return { data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w, height: h };
      },
      putImageData() {
        this._rec('putImageData', []);
      },
    };
  }

  let doc;
  function makeEl(tag, opts = {}) {
    const el = {
      tagName: tag.toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      _attrs: new Map(),
      _listeners: new Map(),
      _classes: new Set(),
      className: '',
      hidden: false,
      disabled: false,
      value: '',
      textContent: '',
      type: '',
      tabIndex: 0,
      width: 0,
      height: 0,
      _matchesFocusVisible: true,
      _matchesHover: false,
      _id: 'el-' + Math.random().toString(36).slice(2, 8),
      classList: {
        add(c) {
          el._classes.add(c);
          el.className = [...el._classes].join(' ');
        },
        remove(c) {
          el._classes.delete(c);
          el.className = [...el._classes].join(' ');
        },
        toggle(c, force) {
          const on = force === undefined ? !el._classes.has(c) : !!force;
          if (on) el._classes.add(c);
          else el._classes.delete(c);
          el.className = [...el._classes].join(' ');
          return on;
        },
        contains(c) {
          return el._classes.has(c);
        },
      },
      setAttribute(k, v) {
        el._attrs.set(k, String(v));
        if (k === 'class') el.className = String(v);
      },
      getAttribute(k) {
        return el._attrs.has(k) ? el._attrs.get(k) : null;
      },
      removeAttribute(k) {
        el._attrs.delete(k);
      },
      addEventListener(type, fn, capture) {
        addListener(el._listeners, type, fn, capture);
      },
      removeEventListener() {},
      fire(type, evtExtra = {}) {
        const evt = Object.assign(
          {
            type,
            target: el,
            currentTarget: el,
            preventDefault() {},
            stopPropagation() {},
            clientX: 0,
            clientY: 0,
            pointerType: 'mouse',
          },
          evtExtra
        );
        fireOn(el._listeners, type, evt);
        return evt;
      },
      appendChild(child) {
        el.children.push(child);
        child.parentNode = el;
        return child;
      },
      contains(node) {
        if (node === el) return true;
        return el.children.some((c) => c.contains(node));
      },
      focus() {
        doc.activeElement = el;
        el.fire('focus');
      },
      blur() {
        if (doc.activeElement === el) doc.activeElement = doc.body;
        el.fire('blur');
      },
      matches(sel) {
        if (String(sel).includes(':focus-visible')) return !!el._matchesFocusVisible;
        if (String(sel) === ':hover') return !!el._matchesHover;
        return false;
      },
      getBoundingClientRect() {
        const w = parseFloat(el.style.width) || el.width || 600;
        const h = parseFloat(el.style.height) || el.height || 156;
        return { left: 0, top: 0, width: w, height: h, right: w, bottom: h };
      },
    };
    if (tag === 'canvas') {
      el.__id = 'canvas-' + (shared.canvases.length + 1);
      el.__main = shared.canvases.length === 0;
      const ctx = makeCtx(el);
      el._ctx = ctx;
      el.getContext = () => ctx;
      shared.canvases.push(el);
    }
    if (opts.tag === 'button') el.type = 'button';
    return el;
  }

  const body = makeEl('body');
  const documentElement = makeEl('html');
  doc = {
    body,
    documentElement,
    activeElement: body,
    hidden: false,
    fonts: { ready: { then(cb) { cb(); return this; } } },
    createElement(tag) {
      return makeEl(tag);
    },
    addEventListener(type, fn, capture) {
      addListener(shared.docListeners, type, fn, capture);
    },
    removeEventListener() {},
  };

  class FakeAudio {
    constructor() {
      shared.audioCreated++;
      shared.audios.push(this);
      this._listeners = new Map();
      this.volume = 1;
      this.currentTime = 0;
      this.duration = 180;
      this.src = '';
      this.preload = '';
      this.loop = false;
      this.paused = true;
    }
    addEventListener(type, fn) {
      addListener(this._listeners, type, fn, false);
    }
    fire(type, evt = {}) {
      fireOn(this._listeners, type, evt);
    }
    play() {
      this.paused = false;
      shared.audioPlayCalls++;
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
      shared.audioPauseCalls++;
    }
  }

  const storage = new Map();
  if (prefs) storage.set('regalo.isla.v1', JSON.stringify(prefs));
  const localStorage = {
    getItem(k) {
      return storage.has(k) ? storage.get(k) : null;
    },
    setItem(k, v) {
      storage.set(k, String(v));
    },
    removeItem(k) {
      storage.delete(k);
    },
  };

  const sandbox = {
    console,
    Math,
    Map,
    Set,
    Promise,
    Uint8ClampedArray,
    Date,
    JSON,
    isFinite,
    parseInt,
    parseFloat,
    Number,
    String,
    Object,
    Array,
    document: doc,
    localStorage,
    performance: { now: () => shared.clockNow },
    setTimeout(fn) {
      fn();
      return 0;
    },
    clearTimeout() {},
    Audio: FakeAudio,
    matchMedia(sel) {
      return { matches: !!coarse && String(sel).includes('coarse') };
    },
    addEventListener(type, fn, capture) {
      addListener(shared.winListeners, type, fn, capture);
    },
    removeEventListener() {},
    requestAnimationFrame() {
      return 0;
    },
    cancelAnimationFrame() {},
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;

  const context = vm.createContext(sandbox);
  const root = makeEl('div');
  vm.runInContext(ISLA_SRC, context, { filename: 'isla.js' });

  const R = sandbox.REGALO;
  const api = R.isla.init({ root, scale: 3, reduced });
  const canvas = shared.canvases[0];
  const hit = root.children[1];
  const els = {
    api,
    root,
    canvas,
    ctx: canvas._ctx,
    hit,
    btnPlay: hit.children[0],
    rngSeek: hit.children[1],
    rngVol: hit.children[2],
    srStatus: root.children[2],
  };

  function record(fn) {
    const ctx = els.ctx;
    ctx._ops = [];
    const textsBefore = shared.texts.length;
    fn();
    return {
      ops: ctx._ops.map((o) => ({ op: o.op, args: Array.from(o.args), fill: o.fill, alpha: o.alpha })),
      texts: shared.texts.slice(textsBefore),
    };
  }
  function hashOps(ops) {
    return crypto.createHash('sha256').update(JSON.stringify(ops)).digest('hex');
  }
  function fireWin(type, evt = {}) {
    fireOn(shared.winListeners, type, Object.assign({ type, preventDefault() {}, stopPropagation() {} }, evt));
  }

  return { ...els, sandbox, shared, doc, record, hashOps, fireWin, storage, setNow(v) { shared.clockNow = v; } };
}

function settleExpanded(env, frames = 40) {
  env.api.expand();
  let t = 2;
  for (let i = 0; i < frames; i++) {
    env.record(() => env.api.tick(0.016, SNAP_DAY, t));
    t += 0.016;
  }
  return t;
}

describe('HUD · isla de música (interfaz)', () => {
  it('en reposo no crea audio y no dibuja ninguna palabra', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    expect(env.shared.audioCreated).toBe(0);
    const st = env.api.status();
    expect(st.expanded).toBe(false);
    expect(st.titleVisible).toBe(false);
    expect(st.hasAudio).toBe(false);
    const fr = env.record(() => env.api.tick(0.016, SNAP_DAY, 1));
    expect(fr.texts).toEqual([]);
    expect(fr.ops.some((o) => o.op === 'drawImage')).toBe(false);
    expect(env.shared.texts).toEqual([]);
    expect(env.btnPlay.hidden).toBe(false);
    expect(env.rngSeek.hidden).toBe(true);
    expect(env.rngVol.hidden).toBe(true);
    expect(env.hit.classList.contains('is-open')).toBe(false);
    expect(env.srStatus.textContent).toBe('');
  });

  it('el fotograma en reposo es idéntico al de master b23997b', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    const fr = env.record(() => env.api.tick(0.016, SNAP_DAY, 1));
    expect(fr.ops.length).toBe(318);
    expect(env.hashOps(fr.ops)).toBe(REST_HASH_MASTER);
  });

  it('carga de audio perezosa: solo se crea al pulsar play', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    env.api.tick(0.016, SNAP_DAY, 1);
    expect(env.shared.audioCreated).toBe(0);
    env.api.expand();
    for (let i = 0; i < 30; i++) env.record(() => env.api.tick(0.016, SNAP_DAY, 2 + i * 0.016));
    expect(env.shared.audioCreated).toBe(0);
    env.btnPlay.fire('click');
    expect(env.shared.audioCreated).toBe(1);
    expect(env.shared.audioPlayCalls).toBe(1);
    expect(env.api.status().playing).toBe(true);
    expect(env.btnPlay.getAttribute('aria-label')).toBe('Pausar «So Fine» de Mint Condition');
    expect(env.btnPlay.getAttribute('aria-disabled')).toBe('false');
  });

  it('expandido muestra «So Fine · Mint Condition», controles y geometría sin desbordes', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    const t = settleExpanded(env);
    env.api.expand();
    const st = env.api.status();
    expect(st.expanded).toBe(true);
    expect(st.titleVisible).toBe(true);
    expect(st.label).toBe('So Fine · Mint Condition');
    const fr = env.record(() => env.api.tick(0, SNAP_DAY, t));
    expect(fr.texts).toEqual([]);
    expect(fr.ops.some((o) => o.op === 'drawImage')).toBe(true);
    expect(env.hit.classList.contains('is-open')).toBe(true);
    expect(env.rngSeek.hidden).toBe(false);
    expect(env.rngVol.hidden).toBe(false);
    expect(env.btnPlay.getAttribute('aria-label')).toBe('Reproducir «So Fine» de Mint Condition');
    expect(env.rngSeek.getAttribute('aria-label')).toBe('Progreso de la canción');
    expect(env.rngVol.getAttribute('aria-label')).toBe('Volumen');
    // Caja del hit y controles en px CSS (escala 3): dentro del lienzo 600×156.
    expect(env.hit.style).toMatchObject({ left: '9px', top: '9px', width: '576px', height: '132px' });
    const box = (el) => ({
      x: parseFloat(el.style.left),
      y: parseFloat(el.style.top),
      w: parseFloat(el.style.width),
      h: parseFloat(el.style.height),
    });
    const play = box(env.btnPlay);
    const seek = box(env.rngSeek);
    const vol = box(env.rngVol);
    expect(play).toEqual({ x: 24, y: 72, w: 48, h: 48 });
    expect(seek).toEqual({ x: 93, y: 72, w: 312, h: 48 });
    expect(vol).toEqual({ x: 411, y: 72, w: 147, h: 48 });
    for (const b of [play, seek, vol]) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(576);
      expect(b.y + b.h).toBeLessThanOrEqual(132);
    }
    expect(play.x + play.w).toBeLessThanOrEqual(seek.x);
    expect(seek.x + seek.w).toBeLessThanOrEqual(vol.x);
  });

  it('la transición abre y cierra sin fotogramas vacíos ni doble exposición', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    env.api.tick(0.016, SNAP_DAY, 1);
    const isRest = (fr) => fr.ops.some((o) => o.op === 'fillRect' && o.args[0] === 113 && o.args[1] === 23 && o.args[2] === 3 && o.args[3] === 9);
    const isExp = (fr) => fr.ops.some((o) => o.op === 'drawImage') || fr.ops.some((o) => o.op === 'fillRect' && o.args[0] === 172 && o.args[3] === 10);
    env.api.expand();
    let t = 2;
    const frames = [];
    for (let i = 0; i < 40; i++) {
      const fr = env.record(() => env.api.tick(0.016, SNAP_DAY, t));
      t += 0.016;
      frames.push(fr);
    }
    for (const fr of frames) {
      const r = isRest(fr);
      const e = isExp(fr);
      expect(r || e).toBe(true);
      expect(r && e).toBe(false);
    }
    expect(isRest(frames[0])).toBe(true);
    expect(isExp(frames[0])).toBe(false);
    expect(isExp(frames[frames.length - 1])).toBe(true);
    expect(new Set(frames.map((fr) => env.hashOps(fr.ops))).size).toBeGreaterThan(3);

    // cerrar: vuelve al reposo exacto (sin texto ni título)
    env.api.collapse();
    const closing = [];
    for (let i = 0; i < 40; i++) {
      const fr = env.record(() => env.api.tick(0.016, SNAP_DAY, 10 + i * 0.016));
      closing.push(fr);
    }
    for (const fr of closing) {
      const r = isRest(fr);
      const e = isExp(fr);
      expect(r || e).toBe(true);
      expect(r && e).toBe(false);
    }
    const st = env.api.status();
    expect(st.expanded).toBe(false);
    expect(st.titleVisible).toBe(false);
    expect(isRest(closing[closing.length - 1])).toBe(true);
    expect(closing[closing.length - 1].texts).toEqual([]);
  });

  it('foco de teclado: horquillas solo con :focus-visible, nunca con foco de puntero', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    const t = settleExpanded(env);
    env.btnPlay._matchesFocusVisible = true;
    env.btnPlay.focus();
    const frPlay = env.record(() => env.api.tick(0, SNAP_DAY, t));
    const brackets = frPlay.ops.filter((o) => o.op === 'fillRect' && o.fill === '#ffcf73');
    // FOCUS.play = {x:10, y:27, w:19, h:17}: esquinas superior izquierda y
    // superior derecha (26 = x + w - 3; 28 = x + w - 1).
    expect(brackets.some((o) => o.args[0] === 10 && o.args[1] === 27)).toBe(true);
    expect(brackets.some((o) => o.args[0] === 26 && o.args[1] === 27)).toBe(true);
    expect(brackets.some((o) => o.args[0] === 28 && o.args[1] === 27)).toBe(true);
    expect(brackets.some((o) => o.args[0] === 10 && o.args[1] === 43)).toBe(true);
    expect(brackets.some((o) => o.args[0] === 26 && o.args[1] === 43)).toBe(true);

    env.btnPlay.blur();
    env.rngSeek._matchesFocusVisible = false;
    env.rngSeek.focus();
    const frPointer = env.record(() => env.api.tick(0, SNAP_DAY, t));
    const pointerBrackets = frPointer.ops.filter((o) => o.op === 'fillRect' && o.fill === '#ffcf73' && o.args[0] === 33 && o.args[1] === 28);
    expect(pointerBrackets).toEqual([]);

    env.rngSeek._matchesFocusVisible = true;
    env.rngSeek.fire('focus');
    const frSeek = env.record(() => env.api.tick(0, SNAP_DAY, t));
    expect(frSeek.ops.filter((o) => o.op === 'fillRect' && o.fill === '#ffcf73' && o.args[0] === 33 && o.args[1] === 28).length).toBeGreaterThan(0);
  });

  it('prefers-reduced-motion: sin giro, ecualizador ni pulso animados aunque reproduzca', () => {
    const env = makeHudEnv({ reduced: true });
    env.setNow(1000);
    env.api.expand();
    const first = env.record(() => env.api.tick(0, SNAP_DAY, 2));
    expect(first.ops.some((o) => o.op === 'drawImage')).toBe(true);
    env.btnPlay.fire('click');
    for (let i = 0; i < 5; i++) env.record(() => env.api.tick(0.1, SNAP_DAY, 2 + i * 0.1));
    expect(env.api.status().playing).toBe(true);
    env.api.expand();
    const a = env.record(() => env.api.tick(0, SNAP_DAY, 10));
    env.api.expand();
    const b = env.record(() => env.api.tick(0, SNAP_DAY, 30));
    expect(env.hashOps(b.ops)).toBe(env.hashOps(a.ops));
    // cerrar en reduced es inmediato, sin fotogramas intermedios
    env.api.collapse();
    const closed = env.record(() => env.api.tick(0, SNAP_DAY, 31));
    expect(closed.ops.some((o) => o.op === 'drawImage')).toBe(false);
    expect(env.api.status().expanded).toBe(false);
  });

  it('volumen y progreso actualizan estado, aria-valuetext y localStorage', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    const t = settleExpanded(env);
    env.btnPlay.fire('click');
    env.record(() => env.api.tick(0.016, SNAP_DAY, t));
    env.rngVol.value = '0.3';
    env.rngVol.fire('input');
    expect(env.api.status().volume).toBeCloseTo(0.3, 5);
    env.record(() => env.api.tick(0.016, SNAP_DAY, t + 0.1));
    expect(env.rngVol.getAttribute('aria-valuetext')).toBe('30 %');
    let saved = JSON.parse(env.storage.get('regalo.isla.v1'));
    expect(saved.volume).toBeCloseTo(0.3, 2);
    env.rngSeek.value = '500';
    env.rngSeek.fire('input');
    env.rngSeek.fire('change');
    expect(env.api.status().currentTime).toBeCloseTo(90, 5);
    env.record(() => env.api.tick(0.016, SNAP_DAY, t + 0.2));
    saved = JSON.parse(env.storage.get('regalo.isla.v1'));
    expect(saved.time).toBeCloseTo(90, 1);
    expect(env.rngSeek.getAttribute('aria-valuetext')).toBe('1:30 de 3:00');
    expect(env.shared.audios[0].currentTime).toBeCloseTo(90, 5);
  });

  it('restaura volumen y posición guardados y los aplica al cargar audio', () => {
    const env = makeHudEnv({ prefs: { volume: 0.35, time: 12.5, trackId: 'so-fine' } });
    env.setNow(1000);
    expect(env.api.status().volume).toBeCloseTo(0.35, 5);
    expect(env.rngVol.value).toBe('0.35');
    env.api.expand();
    env.btnPlay.fire('click');
    const audio = env.shared.audios[0];
    audio.fire('loadedmetadata');
    expect(audio.currentTime).toBeCloseTo(12.5, 5);
    expect(env.api.status().currentTime).toBeCloseTo(12.5, 5);
  });

  it('pausa tras reproducir y reanudación con la etiqueta correcta', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    settleExpanded(env);
    env.btnPlay.fire('click');
    let t = 3;
    for (let i = 0; i < 25; i++) env.record(() => env.api.tick(0.02, SNAP_DAY, t + i * 0.02));
    expect(env.api.status().fade).toBeGreaterThan(0.1);
    env.api.expand();
    env.btnPlay.fire('click');
    expect(env.api.status().playing).toBe(false);
    expect(env.btnPlay.getAttribute('aria-label')).toBe('Reproducir «So Fine» de Mint Condition');
    const pausepCallsBefore = env.shared.audioPauseCalls;
    for (let i = 0; i < 40; i++) env.record(() => env.api.tick(0.02, SNAP_DAY, 4 + i * 0.02));
    expect(env.shared.audioPauseCalls).toBeGreaterThan(pausepCallsBefore);
    expect(env.api.status().fade).toBe(0);
  });

  it('audio roto (404): degrada sin lanzar, desactiva controles y avisa', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    const t = settleExpanded(env);
    env.btnPlay.fire('click');
    const audio = env.shared.audios[0];
    audio.fire('error');
    const st = env.api.status();
    expect(st.broken).toBe(true);
    expect(st.playing).toBe(false);
    expect(env.btnPlay.getAttribute('aria-label')).toBe('Audio no disponible: «So Fine» de Mint Condition');
    expect(env.btnPlay.getAttribute('aria-disabled')).toBe('true');
    expect(env.rngSeek.disabled).toBe(true);
    expect(env.hit.classList.contains('has-error')).toBe(true);
    expect(env.srStatus.textContent).toMatch(/Audio no disponible/);
    const fr = env.record(() => env.api.tick(0.016, SNAP_DAY, t + 0.1));
    expect(fr.ops.length).toBeGreaterThan(0);
    env.btnPlay.fire('click');
    expect(env.api.status().playing).toBe(false);
  });

  it('puntero: hover-expand y arrastre bloquean el cierre automático', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    env.api.tick(0.016, SNAP_DAY, 1);
    env.hit.fire('pointerenter', { pointerType: 'mouse' });
    expect(env.api.status().expanded).toBe(true);
    env.hit.fire('pointerleave');
    env.rngVol.fire('pointerdown');
    let t = 2;
    for (let i = 0; i < 5; i++) {
      env.record(() => env.api.tick(1.0, SNAP_DAY, t));
      t += 1;
    }
    // con drag activo, el recolapso por inactividad no se dispara
    expect(env.api.status().expanded).toBe(true);
    env.fireWin('pointerup');
    for (let i = 0; i < 5; i++) {
      env.record(() => env.api.tick(1.0, SNAP_DAY, t + i));
      t += 1;
    }
    expect(env.api.status().expanded).toBe(false);
  });

  it('destroy pausa el audio y persiste las preferencias', () => {
    const env = makeHudEnv();
    env.setNow(1000);
    settleExpanded(env);
    env.btnPlay.fire('click');
    env.rngVol.value = '0.4';
    env.rngVol.fire('input');
    env.api.destroy();
    expect(env.shared.audioPauseCalls).toBeGreaterThanOrEqual(1);
    const saved = JSON.parse(env.storage.get('regalo.isla.v1'));
    expect(saved.volume).toBeCloseTo(0.4, 2);
  });
});
