import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GATO_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'gato.js'), 'utf8');
const RADIO_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'radio.js'), 'utf8');
const MSG_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'mensajes.js'), 'utf8');

describe('Gatito pixel-art, radio generativa y mensajes en vivo', () => {
  it('gato.js: acariciar al gatito lo pone feliz con corazones y estudiar lo acurruca', () => {
    const sandbox = {
      console, Math, Date,
      REGALO: { cronometro: { getState: () => ({ running: false }) } },
    };
    sandbox.window = sandbox;
    vm.runInContext(GATO_SRC, vm.createContext(sandbox), { filename: 'gato.js' });
    const g = sandbox.REGALO.gato;

    const s0 = g.state();
    expect(g.pointerDown(s0.x, s0.y - 4)).toBe(true);
    const s1 = g.state();
    expect(s1.state).toBe('happy');
    expect(s1.petCount).toBe(1);
    expect(s1.heartsActive).toBeGreaterThanOrEqual(2);

    // Al activar el cronómetro de estudio y pasar el tiempo feliz, se acurruca a dormir
    sandbox.REGALO.cronometro.getState = () => ({ running: true });
    for (let i = 0; i < 40; i++) g.update(0.1, i * 0.1, { night: 0 });
    expect(g.state().state).toBe('sleep');
  });

  it('radio.js: reproduce los 3 canales generativos y ajusta volumen/nivel', () => {
    let oscs = 0;
    class FakeAC {
      constructor() {
        this.state = 'running';
        this.currentTime = 0;
        this.sampleRate = 8000;
        this.destination = {};
      }
      createGain() {
        return { gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
      }
      createBiquadFilter() {
        return { type: 'lowpass', frequency: { value: 0 }, Q: { value: 0 }, connect() {} };
      }
      createOscillator() {
        oscs++;
        return { type: 'sine', frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} };
      }
      createBuffer(_ch, len) {
        return { getChannelData: () => new Float32Array(len) };
      }
      createBufferSource() {
        return { buffer: null, loop: false, connect() {}, start() {}, stop() {} };
      }
    }
    const sandbox = {
      console, Math, Float32Array, isFinite,
      AudioContext: FakeAC,
      setInterval: () => 1,
      clearInterval: () => {},
    };
    sandbox.window = sandbox;
    vm.runInContext(RADIO_SRC, vm.createContext(sandbox), { filename: 'radio.js' });
    const r = sandbox.REGALO.radio;

    expect(r.CHANNELS.map((c) => c.id)).toEqual(['lofi-bosque', 'lluvia-calma', 'caja-musica']);
    expect(r.play('lofi-bosque', 0.6)).toBe(true);
    expect(r.isPlaying()).toBe(true);
    expect(r.currentId()).toBe('lofi-bosque');
    expect(r.level()).toBeGreaterThan(0);
    expect(oscs).toBeGreaterThan(0);

    r.stop();
    expect(r.isPlaying()).toBe(false);
    expect(r.level()).toBe(0);
  });

  it('mensajes.js: notifica presencia vía GET /publish no-referrer una sola vez y omite red en still=1', async () => {
    const calls = [];
    const sess = new Map();
    const makeSandbox = () => {
      const sb = {
        console, Math, Date, JSON, URLSearchParams, encodeURIComponent,
        location: { search: '' },
        sessionStorage: {
          getItem: (k) => (sess.has(k) ? sess.get(k) : null),
          setItem: (k, v) => sess.set(k, String(v)),
        },
        localStorage: { getItem: () => null, setItem: () => {} },
        fetch: async (url, opts) => {
          calls.push({ url: String(url), mode: opts && opts.mode, ref: opts && opts.referrerPolicy });
          return { ok: true };
        },
      };
      sb.window = sb;
      vm.runInContext(MSG_SRC, vm.createContext(sb), { filename: 'mensajes.js' });
      return sb;
    };

    const sbStill = makeSandbox();
    sbStill.REGALO.mensajes.init({ still: true });
    expect(calls.length).toBe(0);

    const sbLive = makeSandbox();
    sbLive.REGALO.mensajes.init({ still: false });
    expect(calls.length).toBe(1);
    expect(calls[0].url).toContain('mar-bosque-84f2a9/publish?');
    expect(calls[0].ref).toBe('no-referrer');

    const ok = await sbLive.REGALO.mensajes.sendMessage('Te quiero bebe');
    expect(ok).toBe(true);
    expect(calls[1].url).toContain('mar-bosque-84f2a9/publish?');
    expect(calls[1].url).toContain('Te+quiero+bebe');
  });
});
