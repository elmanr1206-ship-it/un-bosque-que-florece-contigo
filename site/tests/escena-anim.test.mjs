import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO = path.join(SITE, 'regalo');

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
      calls.push(['fillRect', x, y, w, h, ctx.fillStyle, ctx.globalAlpha, ctx.globalCompositeOperation]);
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

function loadBosque() {
  const sandbox = {
    window: {},
    document: makeDocument(),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    console,
  };
  const context = vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(REGALO, 'bosque-base.js'), 'utf8');
  new vm.Script(code, { filename: 'bosque-base.js' }).runInContext(context);
  return sandbox.window.REGALO;
}

function renderCalls(R, t, still, env) {
  const ctx = makeCtx({ __id: 'main' });
  R.bosque.render(ctx, t, still, env);
  return ctx.calls;
}

const ENV = { night: 0, rain: 0, fog: 0, wind: 0.3, motes: 0 };
const ZONES = {
  pajaros: { x0: 240, x1: 322, y0: 0, y1: 112 },
  ciervo: { x0: 140, x1: 174, y0: 100, y1: 124 },
  ardilla: { x0: 72, x1: 90, y0: 121, y1: 139 },
};

function fillsIn(calls, z) {
  return calls
    .filter((c) => c[0] === 'fillRect' && c[1] >= z.x0 && c[1] <= z.x1 && c[2] >= z.y0 && c[2] <= z.y1)
    .map((c) => c.slice(1).join(','));
}

let R;

beforeAll(() => {
  R = loadBosque();
});

describe('escena · animación determinista de fauna', () => {
  it('mueve pájaros, ciervo y ardilla entre t=10 y t=10.6', () => {
    const a = renderCalls(R, 10, false, ENV);
    const b = renderCalls(R, 10.6, false, ENV);
    for (const [name, z] of Object.entries(ZONES)) {
      const fa = fillsIn(a, z);
      const fb = fillsIn(b, z);
      expect(fa.length, `${name} sin dibujo en t=10`).toBeGreaterThan(0);
      expect(fa, `${name} no cambia entre t=10 y t=10.6`).not.toEqual(fb);
    }
  });

  it('still congela por completo la animación para cualquier t', () => {
    const s1 = renderCalls(R, 1, true, ENV);
    const s2 = renderCalls(R, 99, true, ENV);
    expect(s1).toEqual(s2);
    // en still la fauna terrestre queda en su pose base (sin overlays)
    expect(fillsIn(s1, ZONES.ciervo)).toEqual([]);
    expect(fillsIn(s1, ZONES.ardilla)).toEqual([]);
  });

  it('la animación no usa Math.random', () => {
    for (const file of ['bosque-base.js', 'paletas.js']) {
      const src = fs.readFileSync(path.join(REGALO, file), 'utf8');
      expect(src, file).not.toMatch(/Math\.random\s*\(/);
    }
  });
});
