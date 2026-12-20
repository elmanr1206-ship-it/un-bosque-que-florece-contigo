import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AMBIENTE_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'ambiente.js'), 'utf8');

/* Fake mínimo de WebAudio: registra ganancias y eventos de automatización
   para verificar que el paisaje sonoro sigue al estado del bosque. */
function makeAudioEnv() {
  const rec = { contexts: 0, resumes: 0, gains: [], params: [], started: [], buffers: [] };

  function param(v = 0) {
    const p = {
      value: v,
      events: [],
      connect(n) {
        return n;
      },
      setTargetAtTime(t, at, tc) {
        p.events.push({ type: 'target', t, at, tc });
        p.value = t;
      },
      setValueAtTime(t, at) {
        p.events.push({ type: 'value', t, at });
        p.value = t;
      },
      linearRampToValueAtTime(t, at) {
        p.events.push({ type: 'linear', t, at });
        p.value = t;
      },
      exponentialRampToValueAtTime(t, at) {
        p.events.push({ type: 'exp', t, at });
        p.value = t;
      },
    };
    rec.params.push(p);
    return p;
  }

  function node(extra = {}) {
    return Object.assign(
      {
        connect(n) {
          return n;
        },
        disconnect() {},
      },
      extra,
    );
  }

  class FakeAudioContext {
    constructor() {
      this.sampleRate = 8000;
      this.currentTime = 0;
      this.state = 'suspended';
      this.destination = node();
      rec.contexts++;
    }
    resume() {
      this.state = 'running';
      rec.resumes++;
      return Promise.resolve();
    }
    createGain() {
      const g = node({ gain: param(0) });
      rec.gains.push(g);
      return g;
    }
    createBiquadFilter() {
      return node({ type: 'lowpass', frequency: param(350), Q: param(1) });
    }
    createOscillator() {
      const o = node({ type: 'sine', frequency: param(440), detune: param(0) });
      o.start = () => rec.started.push(o);
      o.stop = () => {};
      return o;
    }
    createBuffer(_ch, len) {
      const b = {
        length: len,
        sampleRate: 8000,
        getChannelData: () => new Float32Array(len),
      };
      rec.buffers.push(b);
      return b;
    }
    createBufferSource() {
      const s = node({ buffer: null, loop: false });
      s.start = () => rec.started.push(s);
      s.stop = () => {};
      return s;
    }
  }

  return { FakeAudioContext, rec };
}

function bootAmbiente({ audio = true, volume = 0.6 } = {}) {
  const sandbox = { console, Math, JSON, isFinite, Number, Object, Array, Float32Array };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.REGALO = {
    isla: {
      current: {
        status: () => ({ volume }),
      },
    },
  };
  const env = audio ? makeAudioEnv() : null;
  if (env) sandbox.AudioContext = env.FakeAudioContext;
  const context = vm.createContext(sandbox);
  vm.runInContext(AMBIENTE_SRC, context, { filename: 'ambiente.js' });
  return { R: sandbox.REGALO, sandbox, rec: env ? env.rec : null };
}

const SNAP_DRY = { night: 0, rain: 0, fog: 0, wind: 1.6, swell: 0.5 };

describe('ambiente.js · paisaje sonoro sintetizado (T-15)', () => {
  it('expone REGALO.ambiente y no usa Math.random', () => {
    const { R } = bootAmbiente();
    expect(R.ambiente).toBeTruthy();
    for (const fn of ['init', 'start', 'update']) {
      expect(typeof R.ambiente[fn]).toBe('function');
    }
    expect('active' in R.ambiente).toBe(true);
    expect(/Math\.random\s*\(/.test(AMBIENTE_SRC)).toBe(false);
  });

  it('sin WebAudio no rompe: start/update son no-ops y active=false', () => {
    const { R } = bootAmbiente({ audio: false });
    expect(() => R.ambiente.start()).not.toThrow();
    expect(() => R.ambiente.update(0.1, SNAP_DRY)).not.toThrow();
    expect(R.ambiente.active).toBe(false);
  });

  it('antes del primer gesto no crea contexto ni suena', () => {
    const { R, rec } = bootAmbiente();
    R.ambiente.update(0.1, SNAP_DRY);
    expect(rec.contexts).toBe(0);
    expect(R.ambiente.active).toBe(false);
  });

  it('start() crea el contexto una vez, reanuda y activa el paisaje', () => {
    const { R, rec } = bootAmbiente();
    R.ambiente.start();
    R.ambiente.start();
    expect(rec.contexts).toBe(1);
    expect(rec.resumes).toBe(1);
    expect(R.ambiente.active).toBe(true);
    // viento, agua, lluvia, ráfaga y sus LFO arrancan sus fuentes en bucle
    expect(rec.started.length).toBe(7); // 4 fuentes de ruido + 3 LFO
  });

  it('update() sigue el volumen de la isla y el estado del bosque', () => {
    const { R, rec } = bootAmbiente({ volume: 0.6 });
    R.ambiente.start();
    // orden de creación: maestro, viento, LFO viento, agua, LFO agua, agua2,
    // lluvia, llovizna, ráfaga, LFO ráfaga
    expect(rec.gains.length).toBe(10);
    const [masterGain, windGain, , waterGain, , water2Gain, rainGain, drizzleGain, gustGain] = rec.gains;
    R.ambiente.update(0.1, SNAP_DRY);
    // maestro: 0.5 × volumen de la isla
    expect(masterGain.gain.value).toBeCloseTo(0.3, 6);
    // viento: 0.025 + 0.11 × clamp01((1.6 − 0.6) / 1.6)
    expect(windGain.gain.value).toBeCloseTo(0.025 + 0.11 * 0.625, 6);
    // agua: 0.04 + 0.02 × swell
    expect(waterGain.gain.value).toBeCloseTo(0.05, 6);
    // sin lluvia, la capa de lluvia y la de llovizna quedan a cero
    expect(rainGain.gain.value).toBeCloseTo(0, 6);
    expect(drizzleGain.gain.value).toBeCloseTo(0, 6);
    expect(water2Gain.gain.value).toBeGreaterThan(0);
    expect(gustGain.gain.value).toBeGreaterThan(0);
    // y con lluvia sube la capa de lluvia; la llovizna tiene su propia capa
    R.ambiente.update(0.1, { ...SNAP_DRY, rain: 0.8, wind: 0.6 });
    expect(rainGain.gain.value).toBeCloseTo(0.104, 6);
    expect(windGain.gain.value).toBeCloseTo(0.025, 6);
    R.ambiente.update(0.1, { ...SNAP_DRY, rain: 0.2, wind: 0.6 });
    expect(rainGain.gain.value).toBeCloseTo(0.026, 6);
    expect(drizzleGain.gain.value).toBeGreaterThan(0.01);
    // con lluvia fuerte la llovizna cede protagonismo
    R.ambiente.update(0.1, { ...SNAP_DRY, rain: 0.9, wind: 0.6 });
    expect(drizzleGain.gain.value).toBeLessThan(0.01);
  });

  it('T-19: setDuck atenúa el ambiente y lo restaura; sin WebAudio es no-op', () => {
    const { R, rec } = bootAmbiente({ volume: 0.6 });
    const off = bootAmbiente({ audio: false });
    expect(off.R.ambiente.setDuck(0.2, 0.4)).toBe(1);
    expect(() => off.R.ambiente.sfx('flor')).not.toThrow();
    expect(off.R.ambiente.sfx('flor')).toBe(false);
    R.ambiente.start();
    const masterGain = rec.gains[0];
    R.ambiente.update(0.1, SNAP_DRY);
    expect(masterGain.gain.value).toBeCloseTo(0.3, 6);
    expect(R.ambiente.setDuck(0.2, 0.25)).toBeCloseTo(0.2, 6);
    R.ambiente.update(0.1, SNAP_DRY);
    expect(masterGain.gain.value).toBeCloseTo(0.3 * 0.2, 6);
    // la última automatización del maestro lleva el tiempo indicado
    const last = masterGain.gain.events[masterGain.gain.events.length - 1];
    expect(last.type).toBe('target');
    expect(last.tc).toBeCloseTo(0.25, 6);
    R.ambiente.setDuck(1, 0.8);
    R.ambiente.update(0.1, SNAP_DRY);
    expect(masterGain.gain.value).toBeCloseTo(0.3, 6);
  });

  it('T-19: sfx sintetiza esporas, agua, semilla, aleteo, flor y sobre sin errores', () => {
    const { R, rec } = bootAmbiente();
    R.ambiente.start();
    const beforeParams = rec.params.length;
    const beforeStarted = rec.started.length;
    for (const name of ['esporas', 'agua', 'semilla', 'aleteo', 'flor', 'sobre']) {
      expect(R.ambiente.sfx(name, 0.8)).toBe(true);
    }
    expect(R.ambiente.sfx('desconocido')).toBe(false);
    expect(rec.params.length).toBeGreaterThan(beforeParams);
    expect(rec.started.length).toBeGreaterThan(beforeStarted);
  });

  it('de noche y sin lluvia/niebla programa grillos sin lanzar errores', () => {
    const { R, rec } = bootAmbiente();
    R.ambiente.start();
    const before = rec.params.length;
    expect(() => R.ambiente.update(1.0, { ...SNAP_DRY, night: 1, wind: 0.6 })).not.toThrow();
    // el grillo crea osciladores con su envolvente
    expect(rec.params.length).toBeGreaterThan(before);
  });
});
