import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO = path.join(SITE, 'regalo');
const BOSQUE_PATH = path.join(REGALO, 'bosque-base.js');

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
  const code = fs.readFileSync(BOSQUE_PATH, 'utf8');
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
  ciervo: { x0: 140, x1: 174, y0: 100, y1: 124 },
  ardilla: { x0: 72, x1: 90, y0: 121, y1: 139 },
};
const W = 384;
// antiguas cajas de las siluetas de pájaro horneadas en el arte base
const BIRD_BOXES = [
  { x0: 270, x1: 278, y0: 43, y1: 49 },
  { x0: 289, x1: 297, y0: 61, y1: 67 },
];

function fillsIn(calls, z) {
  return calls
    .filter((c) => c[0] === 'fillRect' && c[1] >= z.x0 && c[1] <= z.x1 && c[2] >= z.y0 && c[2] <= z.y1)
    .map((c) => c.slice(1).join(','));
}

function artFromSource() {
  const src = fs.readFileSync(BOSQUE_PATH, 'utf8');
  const grab = (name) => {
    const m = src.match(new RegExp("const " + name + " = '([^']+)';"));
    if (!m) throw new Error('literal ' + name + ' no encontrado');
    return m[1];
  };
  const palB64 = grab('PAL_B64');
  const idxB64 = grab('IDX_B64');
  return {
    src,
    palB64,
    idxB64,
    pal: Buffer.from(palB64, 'base64'),
    idx: Buffer.from(idxB64, 'base64'),
  };
}

let R;

beforeAll(() => {
  R = loadBosque();
});

describe('escena · animación determinista de fauna', () => {
  it.each(Object.entries(ZONES))('mueve %s entre t=10 y t=10.6', (name, z) => {
    const a = renderCalls(R, 10, false, ENV);
    const b = renderCalls(R, 10.6, false, ENV);
    const fa = fillsIn(a, z);
    const fb = fillsIn(b, z);
    expect(fa.length, `${name} sin dibujo en t=10`).toBeGreaterThan(0);
    expect(fa, `${name} no cambia entre t=10 y t=10.6`).not.toEqual(fb);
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

describe('escena · arte base sin pájaros', () => {
  it('conserva el tamaño del índice y la paleta embebidos', () => {
    const { idx, pal, idxB64, palB64 } = artFromSource();
    expect(idx.length).toBe(82944);
    expect(pal.length).toBe(768);
    expect(idxB64.length).toBe(110592);
    expect(palB64.length).toBe(1024);
  });

  it('no quedan píxeles de silueta de pájaro en el arte embebido', () => {
    const { idx, pal } = artFromSource();
    const isBird = (i) => pal[i * 3] + pal[i * 3 + 1] + pal[i * 3 + 2] < 520;
    const found = [];
    for (const box of BIRD_BOXES) {
      for (let y = box.y0; y <= box.y1; y++) {
        for (let x = box.x0; x <= box.x1; x++) {
          const i = idx[y * W + x];
          if (isBird(i)) found.push({ x, y, pal: i });
        }
      }
    }
    expect(found, `píxeles oscuros en las cajas de pájaros: ${JSON.stringify(found.slice(0, 8))}`).toEqual([]);
  });

  it('el código de bosque-base.js no conserva restos de pájaros', () => {
    const { src } = artFromSource();
    expect(src).not.toMatch(/BIRD|birdPose|eraseBakedBirds|isBirdC/i);
    expect(src).not.toMatch(/p[aá]jar/i);
  });
});
