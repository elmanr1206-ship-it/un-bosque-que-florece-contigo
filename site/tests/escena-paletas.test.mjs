import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO = path.join(SITE, 'regalo');
const HEX = /^#[0-9a-f]{6}$/;
const N_PIXELS = 384 * 216;

function makeCtx(canvas) {
  const calls = [];
  const ctx = {
    canvas,
    fillStyle: '#000',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    calls,
    createImageData(w, h) {
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData(img, dx, dy) {
      canvas._img = {
        width: img.width,
        height: img.height,
        data: new Uint8ClampedArray(img.data),
      };
      calls.push(['putImageData', dx, dy]);
    },
    getImageData(x, y, w, h) {
      if (canvas._img && w === canvas._img.width && h === canvas._img.height) {
        return { width: w, height: h, data: new Uint8ClampedArray(canvas._img.data) };
      }
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    drawImage(...args) {
      const a = args[0];
      calls.push(['drawImage', a === canvas ? 'self' : a && a.__id ? a.__id : typeof a, ...args.slice(1)]);
    },
    fillRect(x, y, w, h) {
      calls.push([
        'fillRect',
        x,
        y,
        w,
        h,
        ctx.fillStyle,
        ctx.globalAlpha,
        ctx.globalCompositeOperation,
      ]);
    },
  };
  return ctx;
}

function makeDocument() {
  let id = 0;
  return {
    createElement(tag) {
      if (tag !== 'canvas') throw new Error('unexpected element ' + tag);
      const canvas = { width: 0, height: 0, __id: 'c' + ++id, _img: null, _ctx: null };
      canvas.getContext = (type) => {
        if (type !== '2d') throw new Error('unexpected context ' + type);
        if (!canvas._ctx) canvas._ctx = makeCtx(canvas);
        return canvas._ctx;
      };
      return canvas;
    },
  };
}

function loadScripts(files) {
  const sandbox = {
    window: {},
    document: makeDocument(),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    console,
  };
  const context = vm.createContext(sandbox);
  for (const file of files) {
    const code = fs.readFileSync(path.join(REGALO, file), 'utf8');
    new vm.Script(code, { filename: file }).runInContext(context);
  }
  return sandbox;
}

function luma(state) {
  const d = state.canvas._img.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
  return sum / N_PIXELS;
}

function skyRectCtx() {
  return makeCtx({ __id: 'sky' });
}

let sandbox;
let P;
let B;
let day;
let night;

beforeAll(() => {
  sandbox = loadScripts(['bosque-base.js', 'paletas.js']);
  const R = sandbox.window.REGALO;
  P = R.paletas;
  B = R.bosque;
  P.init(B.bg, B);
  day = P.buildState(14, 'brisa', 'despejado');
  night = P.buildState(0, 'brisa', 'despejado');
});

describe('escena · paletas refArt (init y máscara de cielo)', () => {
  it('init con la base de referencia deja el módulo listo con dimensiones 384×216', () => {
    expect(P.isReady()).toBe(true);
    expect(P.W).toBe(384);
    expect(P.H).toBe(216);
    for (const fn of [
      'init',
      'buildState',
      'getState',
      'blendStates',
      'composite',
      'drawSky',
      'astroPos',
      'hourStep',
      'nightAt',
      'skyMask',
      'skyColorAt',
      'mixHex',
      'adjust',
      'paramsFor',
    ]) {
      expect(typeof P[fn], fn).toBe('function');
    }
  });

  it('skyMask en modo refArt acota la apertura pintada a x 250–316, y ≤ 108', () => {
    const mask = P.skyMask();
    expect(mask.length).toBe(N_PIXELS);
    let minX = Infinity;
    let maxX = -1;
    let minY = Infinity;
    let maxY = -1;
    let count = 0;
    for (let y = 0; y < 216; y++) {
      for (let x = 0; x < 384; x++) {
        const v = mask[y * 384 + x];
        if (v !== 0 && v !== 1) throw new Error(`valor de máscara inesperado ${v} en ${x},${y}`);
        if (!v) continue;
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    expect(minX).toBe(250);
    expect(maxX).toBe(316);
    expect(minY).toBe(0);
    expect(maxY).toBeLessThanOrEqual(108);
    expect(count).toBeGreaterThan(2000);
  });
});

describe('escena · paletas paramsFor y estados', () => {
  it('paramsFor gradúa el mediodía refArt, la noche y la tormenta', () => {
    const p14 = P.paramsFor(14, 'brisa', 'despejado');
    const p0 = P.paramsFor(0, 'brisa', 'despejado');
    const storm = P.paramsFor(14, 'lluvia', 'aguacero');

    expect(p14.night).toBe(0);
    expect(p14.soft).toBe(0);
    expect(p14.lightStr).toBeGreaterThan(0);
    expect(p14.lightStr).toBeLessThan(0.2);
    expect(p14.cool[1]).toBeGreaterThan(0.9);
    expect(p14.cool[1]).toBeLessThan(1.1);
    expect(p14.sky).toHaveLength(3);
    for (const hex of [p14.tint, ...p14.sky]) expect(hex).toMatch(HEX);
    expect(p14.tintRgb).toHaveLength(3);

    expect(p0.night).toBe(1);
    expect(p0.soft).toBe(0);
    expect(p0.lightStr).toBeGreaterThan(0.5);
    expect(p0.sky).not.toEqual(p14.sky);
    expect(p0.tint).not.toBe(p14.tint);

    expect(storm.soft).toBe(0);
    expect(storm.lightStr).toBeLessThan(p14.lightStr);
    expect(storm.tint).not.toBe(p14.tint);
    expect(storm.cool[0]).not.toBe(p14.cool[0]);

    expect(P.paramsFor(14, 'brisa', 'despejado')).toEqual(p14);
    expect(P.hourStep(14.7)).toBe(14);
    expect(P.hourStep(-0.5)).toBe(23);
    expect(P.hourStep(24)).toBe(0);
    expect(P.hourStep(23.9)).toBe(23);
  });

  it('buildState es determinista, devuelve 82944 píxeles y el día es más luminoso que la noche', () => {
    expect(day.key).toBe('14.00|brisa|despejado');
    expect(night.key).toBe('0.00|brisa|despejado');
    expect(day.pixels.length).toBe(N_PIXELS);
    expect(day.canvas._img.width).toBe(384);
    expect(day.canvas._img.height).toBe(216);

    const again = P.buildState(14, 'brisa', 'despejado');
    const a = Buffer.from(day.pixels.buffer, day.pixels.byteOffset, day.pixels.byteLength);
    const b = Buffer.from(again.pixels.buffer, again.pixels.byteOffset, again.pixels.byteLength);
    expect(Buffer.compare(a, b)).toBe(0);
    expect(Buffer.compare(Buffer.from(day.canvas._img.data), Buffer.from(again.canvas._img.data))).toBe(0);

    expect(luma(day)).toBeGreaterThan(luma(night) * 1.4);
    expect(P.buildState(14, 'lluvia', 'aguacero').key).toBe('14.00|lluvia|aguacero');
  });

  it('getState redondea la hora a medios y reutiliza la caché', () => {
    const s1 = P.getState(14.1, 'brisa', 'despejado');
    const s2 = P.getState(14.2, 'brisa', 'despejado');
    expect(s1.key).toBe('14.00|brisa|despejado');
    expect(s2).toBe(s1);
    const s3 = P.getState(14.3, 'brisa', 'despejado');
    expect(s3.key).toBe('14.50|brisa|despejado');
    expect(s3).not.toBe(s1);
  });

  it('skyColorAt devuelve colores hex coherentes con la hora y la altura del cielo', () => {
    for (const hex of [P.skyColorAt(day, 10), P.skyColorAt(day, 90), P.skyColorAt(night, 10)]) {
      expect(hex).toMatch(HEX);
    }
    expect(P.skyColorAt(day, 10)).not.toBe(P.skyColorAt(night, 10));
    expect(P.skyColorAt(day, 10)).not.toBe(P.skyColorAt(day, 90));
  });
});

describe('escena · paletas utilidades, mezcla y cielo', () => {
  it('mixHex y adjust interpolan y escalan la luz de forma exacta', () => {
    expect(P.mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(P.mixHex('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(P.mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(P.mixHex('#ff0000', '#0000ff', 0)).toBe('#ff0000');
    expect(P.mixHex('#ff0000', '#0000ff', 1)).toBe('#0000ff');

    expect(P.adjust('#808080', 0, 1, 1)).toBe('#808080');
    expect(P.adjust('#808080', 0, 1, 1.5)).toBe('#c0c0c0');
    expect(P.adjust('#808080', 0, 1, 0.5)).toBe('#404040');
  });

  it('astroPos recorre el cielo y marca día/noche', () => {
    const noon = P.astroPos(12);
    const dawn = P.astroPos(6);
    const midnight = P.astroPos(0);
    expect(noon.day).toBe(true);
    expect(noon.u).toBeCloseTo((12 - 5.5) / 13.5, 9);
    expect(midnight.day).toBe(false);
    for (const a of [noon, dawn, midnight]) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.x).toBeLessThanOrEqual(384);
      expect(a.y).toBeGreaterThanOrEqual(0);
      expect(a.y).toBeLessThanOrEqual(216);
      expect(a.u).toBeGreaterThanOrEqual(0);
      expect(a.u).toBeLessThanOrEqual(1);
    }
    expect(P.astroPos(19).day).toBe(false);
  });

  it('nightAt dibuja un crepúsculo y amanecer continuos entre día y noche', () => {
    expect(P.nightAt(14)).toBe(0);
    expect(P.nightAt(18.5)).toBe(0);
    expect(P.nightAt(19.5)).toBeCloseTo(0.5, 9);
    expect(P.nightAt(20.5)).toBe(1);
    expect(P.nightAt(3)).toBe(1);
    expect(P.nightAt(4.5)).toBe(1);
    expect(P.nightAt(5.5)).toBeCloseTo(0.5, 9);
    expect(P.nightAt(6.5)).toBe(0);
    // continua y monótona en todo el atardecer y el amanecer
    let prevDusk = 0;
    let prevDawn = 1;
    for (let i = 0; i <= 40; i++) {
      const h = 18.5 + (2 * i) / 40;
      const n = P.nightAt(h);
      expect(n).toBeGreaterThanOrEqual(prevDusk - 1e-12);
      expect(n).toBeLessThanOrEqual(1);
      prevDusk = n;
      const m = P.nightAt(4.5 + (2 * i) / 40);
      expect(m).toBeLessThanOrEqual(prevDawn + 1e-12);
      expect(m).toBeGreaterThanOrEqual(0);
      prevDawn = m;
    }
  });

  it('blendStates interpola hora y paleta sin mutar los estados originales', () => {
    const blend = P.blendStates(day, night, 0.5);
    expect(blend.key).toBe('14.00|brisa|despejado>0.00|brisa|despejado');
    expect(blend.hour).toBeCloseTo(7, 9);
    // el estado fundido también lleva su peso nocturno y de bruma
    expect(blend.night).toBeCloseTo(0.5, 9);
    expect(blend.soft).toBeCloseTo(day.params.soft * 0.5 + night.params.soft * 0.5, 9);
    expect(blend.canvas).toBeNull();
    expect(typeof blend.map).toBe('function');
    expect(blend.map('#aabbcc')).toMatch(HEX);
    expect(blend.map('#aabbcc')).not.toBe('#aabbcc');

    expect(P.blendStates(day, night, 0).hour).toBeCloseTo(14, 9);
    expect(P.blendStates(day, night, 1).hour).toBeCloseTo(0, 9);
    expect(P.blendStates(day, null, 0.5)).toBe(day);
    expect(day.key).toBe('14.00|brisa|despejado');
    expect(night.key).toBe('0.00|brisa|despejado');
  });

  it('composite dibuja directo en los extremos y tramita el cruce con Bayer en medio', () => {
    const c0 = makeCtx({ __id: 'c0' });
    P.composite(c0, day, night, 0);
    expect(c0.calls).toHaveLength(1);
    expect(c0.calls[0].slice(0, 2)).toEqual(['drawImage', day.canvas.__id]);

    const c1 = makeCtx({ __id: 'c1' });
    P.composite(c1, day, night, 1);
    expect(c1.calls).toHaveLength(1);
    expect(c1.calls[0].slice(0, 2)).toEqual(['drawImage', night.canvas.__id]);

    const mid = makeCtx({ __id: 'mid' });
    P.composite(mid, day, night, 0.5);
    expect(mid.calls.some((c) => c[0] === 'putImageData')).toBe(true);
    expect(mid.canvas._img.width).toBe(384);
    expect(mid.canvas._img.height).toBe(216);
    const out = new Uint32Array(mid.canvas._img.data.buffer);
    const A = new Uint32Array(day.pixels.buffer, day.pixels.byteOffset, N_PIXELS);
    const Bp = new Uint32Array(night.pixels.buffer, night.pixels.byteOffset, N_PIXELS);
    let fromDay = 0;
    let fromNight = 0;
    for (let i = 0; i < N_PIXELS; i++) {
      if (out[i] === A[i]) fromDay++;
      else if (out[i] === Bp[i]) fromNight++;
      else throw new Error(`píxel mezclado inesperado en ${i}`);
    }
    expect(fromDay).toBeGreaterThan(0);
    expect(fromNight).toBeGreaterThan(0);
    expect(fromDay + fromNight).toBe(N_PIXELS);
  });

  it('drawSky en refArt no pinta nada de día despejado y de noche siembra estrellas dentro del claro', () => {
    const mask = P.skyMask();
    const dayCtx = skyRectCtx();
    P.drawSky(dayCtx, day, { night: 0, rain: 0, fog: 0 }, 5);
    expect(dayCtx.calls).toHaveLength(0);

    const nightCtx = skyRectCtx();
    P.drawSky(nightCtx, night, { night: 1, rain: 0, fog: 0 }, 5);
    expect(nightCtx.calls.length).toBeGreaterThan(0);
    for (const call of nightCtx.calls) {
      expect(call[0]).toBe('fillRect');
      const [, x, y, w, h] = call;
      expect(w).toBe(1);
      expect(h).toBe(1);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(384);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(216);
      expect(mask[y * 384 + x]).toBe(1);
    }

    // determinista para el mismo t y cambia con el tiempo
    const n1 = skyRectCtx();
    P.drawSky(n1, night, { night: 1, rain: 0, fog: 0 }, 5);
    expect(n1.calls).toEqual(nightCtx.calls);
    const n2 = skyRectCtx();
    P.drawSky(n2, night, { night: 1, rain: 0, fog: 0 }, 17);
    expect(n2.calls).not.toEqual(nightCtx.calls);

    // state nulo es seguro
    const nullCtx = skyRectCtx();
    P.drawSky(nullCtx, null, { night: 0, rain: 0, fog: 0 }, 5);
    expect(nullCtx.calls).toHaveLength(0);
  });

  it('sin base refArt (init con built nulo) mantiene campos de luz y pinta nubes procedurales', () => {
    const sb2 = loadScripts(['paletas.js']);
    const P2 = sb2.window.REGALO.paletas;
    const bg = sb2.document.createElement('canvas');
    bg.width = 384;
    bg.height = 216;
    const bctx = bg.getContext('2d');
    const im = bctx.createImageData(384, 216);
    for (let y = 0; y < 216; y++) {
      for (let x = 0; x < 384; x++) {
        const i = (y * 384 + x) * 4;
        const v = y < 100 ? 200 : 30;
        im.data[i] = v;
        im.data[i + 1] = v;
        im.data[i + 2] = v;
        im.data[i + 3] = 255;
      }
    }
    bctx.putImageData(im, 0, 0);

    P2.init(bg, null);
    expect(P2.isReady()).toBe(true);
    const mask = P2.skyMask();
    expect(mask.reduce((a, b) => a + b, 0)).toBeGreaterThan(1000);
    const params = P2.paramsFor(14, 'brisa', 'despejado');
    expect(params.soft).toBeGreaterThan(0.9);
    expect(params.lightStr).toBeGreaterThan(0.2);

    const state = P2.buildState(14, 'brisa', 'despejado');
    expect(state.pixels.length).toBe(N_PIXELS);
    const skyCtx = skyRectCtx();
    P2.drawSky(skyCtx, state, { night: 0, rain: 0, fog: 0 }, 5);
    expect(skyCtx.calls.length).toBeGreaterThan(500);
  });
});
