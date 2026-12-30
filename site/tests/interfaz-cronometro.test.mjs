import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CRONO_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'cronometro.js'), 'utf8');
const ISLA_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'isla.js'), 'utf8');

function makeTimerEnv({ saved = null } = {}) {
  let nowMs = 1_700_000_000_000;
  const intervals = new Map();
  let nextId = 1;
  let oscCreated = 0;

  const localMap = new Map();
  if (saved) localMap.set('regalo.cronometro.v1', JSON.stringify(saved));
  const localStorage = {
    getItem: (k) => (localMap.has(k) ? localMap.get(k) : null),
    setItem: (k, v) => localMap.set(k, String(v)),
    removeItem: (k) => localMap.delete(k),
  };

  class FakeAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = {};
    }
    createOscillator() {
      oscCreated++;
      return {
        type: 'sine',
        frequency: { setValueAtTime() {} },
        connect() {},
        start() {},
        stop() {},
      };
    }
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
    }
    resume() { return Promise.resolve(); }
    close() {}
  }

  const doc = {
    title: 'Un bosque que florece contigo',
    hidden: false,
    addEventListener() {},
  };

  class FakeDate {
    static now() { return nowMs; }
  }

  const sandbox = {
    console,
    Math,
    Map,
    Set,
    Promise,
    Date: FakeDate,
    JSON,
    isFinite,
    Number,
    String,
    Object,
    Array,
    localStorage,
    document: doc,
    AudioContext: FakeAudioContext,
    setInterval(fn) {
      const id = nextId++;
      intervals.set(id, fn);
      return id;
    },
    clearInterval(id) {
      intervals.delete(id);
    },
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(CRONO_SRC, ctx, { filename: 'cronometro.js' });

  return {
    tm: sandbox.REGALO.cronometro,
    doc,
    localMap,
    advance(sec) {
      nowMs += sec * 1000;
      for (const fn of [...intervals.values()]) fn();
    },
    oscCount: () => oscCreated,
  };
}

describe('Cronómetro de estudio y alarma (interfaz)', () => {
  it('inicia en 25:00 y permite sumar/restar de a 5 y 10 minutos, pausar y reiniciar', () => {
    const env = makeTimerEnv();
    const st0 = env.tm.init();
    expect(st0.formatted).toBe('25:00');
    expect(st0.running).toBe(false);

    env.tm.addMinutes(5);
    expect(env.tm.getState().formatted).toBe('30:00');
    env.tm.addMinutes(10);
    expect(env.tm.getState().formatted).toBe('40:00');
    env.tm.addMinutes(-5);
    expect(env.tm.getState().formatted).toBe('35:00');

    env.tm.start();
    expect(env.tm.getState().running).toBe(true);
    env.advance(60);
    expect(env.tm.getState().formatted).toBe('34:00');
    expect(env.doc.title).toContain('34:00');

    env.tm.pause();
    expect(env.tm.getState().running).toBe(false);
    env.advance(120);
    expect(env.tm.getState().formatted).toBe('34:00');

    env.tm.reset();
    expect(env.tm.getState().formatted).toBe('35:00');
  });

  it('al llegar a 00:00 dispara la alarma sonora con Web Audio y permite silenciarla', () => {
    const env = makeTimerEnv();
    env.tm.init();
    env.tm.setMinutes(1);
    env.tm.start();
    env.advance(61);

    const st = env.tm.getState();
    expect(st.running).toBe(false);
    expect(st.finished).toBe(true);
    expect(st.ringing).toBe(true);
    expect(st.formatted).toBe('0:00');
    expect(env.oscCount()).toBeGreaterThanOrEqual(4);
    expect(env.doc.title).toContain('¡Tiempo!');

    env.tm.stopAlarm();
    expect(env.tm.getState().ringing).toBe(false);
    expect(env.doc.title).toBe('Un bosque que florece contigo');
  });

  it('se integra con el modo estudio de isla.js y evita colapsar mientras suena la alarma', () => {
    const listeners = new Set();
    let tmSt = { total: 1500, remaining: 1500, running: false, finished: false, ringing: false, progress: 0, formatted: '25:00' };
    const actions = [];
    const fakeTimer = {
      init: () => tmSt,
      getState: () => tmSt,
      onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
      toggle: () => { actions.push('toggle'); tmSt = Object.assign({}, tmSt, { running: !tmSt.running }); for (const fn of listeners) fn(tmSt); },
      reset: () => { actions.push('reset'); },
      addMinutes: (m) => { actions.push('add:' + m); },
    };

    const makeEl = (tag) => {
      const el = {
        tagName: tag.toUpperCase(),
        style: {},
        dataset: {},
        children: [],
        hidden: false,
        disabled: false,
        value: '',
        textContent: '',
        _attrs: new Map(),
        _listeners: new Map(),
        classList: { toggle: () => {}, remove: () => {}, add: () => {}, contains: () => false },
        setAttribute: (k, v) => el._attrs.set(k, String(v)),
        getAttribute: (k) => (el._attrs.has(k) ? el._attrs.get(k) : null),
        addEventListener: (t, fn) => { if (!el._listeners.has(t)) el._listeners.set(t, []); el._listeners.get(t).push(fn); },
        fire: (t) => { for (const fn of el._listeners.get(t) || []) fn({ preventDefault() {}, stopPropagation() {}, target: el }); },
        appendChild: (c) => { el.children.push(c); return c; },
        contains: (n) => n === el || el.children.some((c) => c.contains(n)),
        matches: () => false,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 600, height: 156 }),
        getContext: () => ({
          imageSmoothingEnabled: false,
          clearRect() {}, fillRect() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, drawImage() {},
        }),
      };
      return el;
    };

    const doc = {
      body: makeEl('body'),
      documentElement: makeEl('html'),
      activeElement: null,
      hidden: false,
      fonts: { ready: { then: () => {} } },
      createElement: makeEl,
      addEventListener: () => {},
    };
    const sandbox = {
      console, Math, Map, Set, Promise, Date, JSON, isFinite, parseInt, parseFloat, Number, String, Object, Array,
      document: doc,
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      performance: { now: () => 1000 },
      setTimeout: (fn) => { fn(); return 0; },
      clearTimeout: () => {},
      matchMedia: () => ({ matches: false }),
      addEventListener: () => {},
      REGALO: { cronometro: fakeTimer },
    };
    sandbox.window = sandbox;
    const ctx = vm.createContext(sandbox);
    vm.runInContext(ISLA_SRC, ctx, { filename: 'isla.js' });

    const root = makeEl('div');
    const api = sandbox.REGALO.isla.init({ root, scale: 3, reduced: false });
    api.expand();
    for (let i = 0; i < 30; i++) api.tick(0.02, { night: 0, hour: 14 }, 1 + i * 0.02);

    const hit = root.children[1];
    const byCtl = (c) => hit.children.find((el) => el.dataset.ctl === c);
    byCtl('mode').fire('click');
    expect(api.status().mode).toBe('timer');

    byCtl('tmPlus5').fire('click');
    byCtl('tmPlus10').fire('click');
    byCtl('tmMinus5').fire('click');
    byCtl('tmPlay').fire('click');
    byCtl('tmReset').fire('click');
    expect(actions).toEqual(['add:5', 'add:10', 'add:-5', 'toggle', 'reset']);

    // Al sonar la alarma, la isla no se cierra
    tmSt = Object.assign({}, tmSt, { ringing: true, running: false, remaining: 0, formatted: '0:00' });
    for (const fn of listeners) fn(tmSt);
    api.collapse();
    expect(api.status().expanded).toBe(true);
  });
});
