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

function recCtx() {
  return makeCtx({ __id: 'main' });
}

function renderLog(t, still, env) {
  const ctx = recCtx();
  R.bosque.render(ctx, t, still, env);
  return { ctx, calls: ctx.calls };
}

const ENV_CLEAR = { night: 0, rain: 0, fog: 0, wind: 0.3, motes: 0.55 };
const ANCLA_KEYS = [
  'lienzo',
  'arroyo',
  'claro',
  'setas',
  'piedra',
  'tronco',
  'pradera',
  'puente',
  'ciervo',
  'luciernagas',
  'rana',
  'caracol',
];

let R;
let B;

beforeAll(() => {
  const sandbox = loadScripts(['bosque-base.js']);
  R = sandbox.window.REGALO;
  B = R.bosque;
});

describe('escena · bosque-base (R.bosque)', () => {
  it('expone la escena 384×216 en modo referencia con toda la API de geometría y luz', () => {
    expect(B.ref).toBe(true);
    expect(B.W).toBe(384);
    expect(B.H).toBe(216);
    expect(B.bg.width).toBe(384);
    expect(B.bg.height).toBe(216);
    expect(B.Y_FAR).toBe(120);
    for (const fn of ['inWater', 'streamAt', 'onLand', 'lightAt', 'sunPatchAt', 'dappleAt', 'gapLight', 'render']) {
      expect(typeof B[fn], fn).toBe('function');
    }
    expect(B.SCX.length).toBe(216);
    expect(B.SHW.length).toBe(216);
    expect(B.gy.length).toBe(384);
    expect(Array.isArray(B.shafts)).toBe(true);
    expect(B.shafts.length).toBeGreaterThan(0);
  });

  it('inWater acierta en los puntos de control del arroyo y respeta el borde superior', () => {
    expect(B.inWater(174, 185)).toBe(true);
    expect(B.inWater(174, 200)).toBe(true);
    expect(B.inWater(207, 140)).toBe(true);
    expect(B.inWater(120, 170)).toBe(false);
    expect(B.inWater(250, 170)).toBe(false);
    expect(B.inWater(174, 119)).toBe(false);
    expect(B.inWater(174, 216)).toBe(false);
  });

  it('streamAt interpola los nudos del cauce y describe una curva continua', () => {
    expect(B.streamAt(100)).toEqual({ cx: 205, hw: 0 });
    expect(B.streamAt(118)).toEqual({ cx: 205, hw: 0 });
    expect(B.streamAt(146)).toEqual({ cx: 207, hw: 17 });
    expect(B.streamAt(170)).toEqual({ cx: 200, hw: 30 });
    expect(B.streamAt(216)).toEqual({ cx: 174, hw: 62 });
    expect(B.streamAt(400)).toEqual({ cx: 174, hw: 62 });

    let prevHw = -1;
    let prevCx = 205;
    let cxRising = true;
    for (let y = 120; y <= 216; y++) {
      const s = B.streamAt(y);
      expect(s.hw).toBeGreaterThanOrEqual(prevHw);
      if (y <= 146) {
        if (s.cx < prevCx - 1e-9) cxRising = false;
      } else if (y > 154) {
        expect(s.cx).toBeLessThanOrEqual(prevCx + 1e-9);
      }
      prevHw = s.hw;
      prevCx = s.cx;
    }
    expect(cxRising).toBe(true);
    expect(B.streamAt(133).cx).toBeGreaterThan(205);
    expect(B.streamAt(133).cx).toBeLessThan(208);
  });

  it('onLand es coherente con la superficie del suelo, el margen y el cauce', () => {
    expect(B.onLand(174, 185)).toBe(false);
    expect(B.onLand(120, 170)).toBe(true);
    expect(B.onLand(250, 170)).toBe(true);
    expect(B.onLand(86, 152)).toBe(true);

    // el margen por defecto (2 px) ensancha la orilla del cauce
    expect(B.onLand(230, 185)).toBe(false);
    expect(B.onLand(237, 210)).toBe(false);
    expect(B.onLand(237, 210, 0)).toBe(true);

    // por encima de la línea del suelo no hay tierra transitable
    const g = B.gy[100];
    expect(B.onLand(100, g - 2)).toBe(false);
    expect(B.onLand(100, g + 12)).toBe(true);

    // todo punto en el agua está fuera de tierra incluso sin margen
    for (const [x, y] of [
      [174, 185],
      [174, 200],
      [207, 140],
      [190, 165],
      [150, 195],
    ]) {
      if (B.inWater(x, y)) expect(B.onLand(x, y, 0)).toBe(false);
    }
  });

  it('gapLight, sunPatchAt, dappleAt y lightAt responden a los focos del claro', () => {
    expect(B.gapLight(285, 20)).toBeGreaterThan(0.99);
    expect(B.gapLight(262, 92)).toBeGreaterThan(0.2);
    expect(B.gapLight(0, 200)).toBeLessThan(0.001);

    expect(B.sunPatchAt(197, 161)).toBeGreaterThan(0.5);
    expect(B.sunPatchAt(268, 142)).toBeGreaterThan(0.4);
    expect(B.sunPatchAt(350, 205)).toBe(0);

    expect(B.dappleAt(286, 152)).toBeGreaterThan(0.5);
    expect(B.dappleAt(92, 136)).toBeGreaterThan(0.3);
    expect(B.dappleAt(226, 126)).toBeGreaterThan(0.3);

    expect(B.lightAt(285, 20)).toBe(1);
    expect(B.lightAt(197, 161)).toBeGreaterThan(0.5);
    expect(B.lightAt(20, 205)).toBeLessThan(0.1);
  });
});

describe('escena · contrato de anclas (R.anclas)', () => {
  it('publica todas las secciones del contrato con sus funciones de geometría compartidas', () => {
    const A = R.anclas;
    expect(Object.keys(A).sort()).toEqual([...ANCLA_KEYS].sort());
    expect(A.lienzo).toEqual({ w: 384, h: 216 });
    expect(A.arroyo.yFar).toBe(120);
    expect(A.arroyo.inWater).toBe(B.inWater);
    expect(A.arroyo.onLand).toBe(B.onLand);
    expect(A.arroyo.streamAt).toBe(B.streamAt);
  });

  it('arroyo replica los nudos, boca, centro y poza sobre la geometría real', () => {
    const A = R.anclas;
    expect(A.arroyo.knots.length).toBe(15);
    for (const k of A.arroyo.knots) {
      const s = B.streamAt(k.y);
      expect(k.cx).toBeCloseTo(s.cx, 9);
      expect(k.hw).toBeCloseTo(s.hw, 9);
    }
    expect(A.arroyo.boca).toEqual({ x: 205, y: 124 });
    expect(A.arroyo.centro).toEqual({ x: 190, y: 170 });
    expect(A.arroyo.poza).toEqual({ x: 174, y: 204, rx: 62, ry: 12 });
    expect(B.inWater(A.arroyo.boca.x, A.arroyo.boca.y)).toBe(true);
    expect(B.inWater(A.arroyo.centro.x, A.arroyo.centro.y)).toBe(true);
    expect(B.inWater(A.arroyo.poza.x, A.arroyo.poza.y)).toBe(true);
    expect(B.SHW[210]).toBe(A.arroyo.poza.rx);
    expect(B.streamAt(216).hw).toBe(A.arroyo.poza.rx);
    expect(A.arroyo.poza.rx).toBeGreaterThan(B.streamAt(A.arroyo.poza.y).hw);
    for (const dx of [-A.arroyo.poza.rx + 2, A.arroyo.poza.rx - 2]) {
      expect(B.inWater(A.arroyo.poza.x + dx, 210)).toBe(true);
    }
  });

  it('claro describe la abertura, los haces y las manchas de luz', () => {
    const { claro } = R.anclas;
    expect(claro.centro).toEqual({ x: 285, y: 20 });
    expect(B.gapLight(claro.centro.x, claro.centro.y)).toBe(1);
    expect(claro.apertura).toEqual({ x0: 250, x1: 316, y0: 0, y1: 108 });
    expect(claro.lobulo).toEqual({ x: 262, y: 92, rx: 74, ry: 42 });
    expect(claro.beamDx).toBe(B.beamDx);
    expect(claro.haces).toEqual(B.shafts.map((b) => ({ x0: b.x0, y0: b.y0, yEnd: b.yEnd })));
    for (const m of claro.manchasSol) {
      expect(B.sunPatchAt(m.x, m.y)).toBeGreaterThan(0.4);
    }
    expect(B.sunPatchAt(claro.manchasSol[0].x, claro.manchasSol[0].y)).toBeGreaterThan(B.sunPatchAt(claro.manchasSol[1].x, claro.manchasSol[1].y));
    for (const m of claro.moteado) {
      expect(B.dappleAt(m.x, m.y)).toBeGreaterThan(0.3);
    }
  });

  it('setas, pradera, piedra, caracol y rana caen sobre tierra o agua válidas', () => {
    const A = R.anclas;
    expect(A.setas.rojas.length).toBe(2);
    for (const s of A.setas.rojas) {
      expect(s.kind).toBe(0);
      expect(s.n).toBe(3);
      expect(s.x).toBeGreaterThan(s.x0);
      expect(s.x).toBeLessThan(s.x1);
      expect(s.y).toBeGreaterThan(s.y0);
      expect(s.y).toBeLessThan(s.y1);
      expect(B.onLand(s.x, s.y)).toBe(true);
    }
    expect(A.setas.rojas.map((s) => [s.x, s.y])).toEqual([
      [54, 207],
      [321, 180],
    ]);
    expect(A.setas.riberas.length).toBe(5);
    expect(A.setas.riberas.map((s) => s.kind)).toEqual([1, 0, 1, 0, 1]);
    for (const s of A.setas.riberas) {
      expect(s.n).toBeGreaterThanOrEqual(2);
      expect(B.onLand(s.x, s.y)).toBe(true);
    }
    expect(A.setas.especial).toEqual({ x: 250, y: 178 });
    expect(B.onLand(250, 178)).toBe(true);
    expect(A.setas.repisas).toEqual([
      { x: 20, y0: 106, y1: 122, lado: 'izq' },
      { x: 350, y0: 120, y1: 140, lado: 'der' },
    ]);

    const reg = A.pradera.region;
    expect(reg).toEqual({ x0: 238, x1: 350, y0: 120, y1: 200 });
    expect(A.pradera.flores.length).toBe(7);
    for (const f of A.pradera.flores) {
      expect(f.x).toBeGreaterThanOrEqual(reg.x0);
      expect(f.x).toBeLessThanOrEqual(reg.x1);
      expect(f.y).toBeGreaterThanOrEqual(reg.y0);
      expect(f.y).toBeLessThanOrEqual(reg.y1);
      expect(B.onLand(f.x, f.y)).toBe(true);
    }

    expect(A.piedra).toEqual({ x: 72, y: 179, x0: 65, x1: 79, y0: 160, y1: 197 });
    expect(B.onLand(A.piedra.x, A.piedra.y)).toBe(true);
    expect(A.caracol).toEqual({ x: 86, y: 152 });
    expect(B.onLand(A.caracol.x, A.caracol.y)).toBe(true);

    expect(A.rana.x).toBe(147);
    expect(A.rana.y).toBe(197);
    expect(B.inWater(A.rana.x, A.rana.y)).toBe(true);
    expect(A.rana.orilla).toEqual({ x0: 125, x1: 220, y0: 185, y1: 205 });
    expect(A.rana.salto).toEqual({ x: 176, y: 186 });
    expect(B.inWater(A.rana.salto.x, A.rana.salto.y)).toBe(true);
    expect(A.rana.x).toBeGreaterThanOrEqual(A.rana.orilla.x0);
    expect(A.rana.x).toBeLessThanOrEqual(A.rana.orilla.x1);
    expect(A.rana.salto.y).toBeGreaterThanOrEqual(A.rana.orilla.y0);
    expect(A.rana.salto.y).toBeLessThanOrEqual(A.rana.orilla.y1);
  });

  it('tronco, puente, ciervo y luciérnagas delimitan sus cajas y anclas internas', () => {
    const A = R.anclas;
    expect(A.tronco).toEqual({
      x0: 28,
      x1: 112,
      y0: 122,
      y1: 148,
      alto: 131,
      ardilla: { x: 81, y: 126 },
    });
    expect(A.tronco.ardilla.x).toBeGreaterThan(A.tronco.x0);
    expect(A.tronco.ardilla.x).toBeLessThan(A.tronco.x1);
    expect(A.tronco.ardilla.y).toBeGreaterThanOrEqual(A.tronco.y0);
    expect(A.tronco.ardilla.y).toBeLessThanOrEqual(A.tronco.y1);
    expect(B.onLand(A.tronco.ardilla.x, A.tronco.ardilla.y)).toBe(true);

    expect(A.puente).toEqual({ x0: 186, x1: 228, y0: 106, y1: 126, centro: { x: 207, y: 115 } });
    for (const key of ['x', 'y']) {
      expect(A.puente.centro[key]).toBeGreaterThan(key === 'x' ? A.puente.x0 : A.puente.y0);
      expect(A.puente.centro[key]).toBeLessThan(key === 'x' ? A.puente.x1 : A.puente.y1);
    }

    expect(A.ciervo.x).toBe(157);
    expect(A.ciervo.y).toBe(112);
    expect(A.ciervo.hocico).toEqual({ x: 171, y: 119 });
    expect(A.ciervo.x0).toBeLessThan(A.ciervo.x);
    expect(A.ciervo.x).toBeLessThan(A.ciervo.x1);
    expect(A.ciervo.y0).toBeLessThan(A.ciervo.y);
    expect(A.ciervo.y).toBeLessThan(A.ciervo.y1);
    expect(A.ciervo.hocico.x).toBeGreaterThan(A.ciervo.x0);
    expect(A.ciervo.hocico.x).toBeLessThan(A.ciervo.x1);
    expect(A.ciervo.hocico.y).toBeGreaterThan(A.ciervo.y0);
    expect(A.ciervo.hocico.y).toBeLessThan(A.ciervo.y1);

    expect(A.luciernagas).toEqual({
      x: 262,
      y: 146,
      radio: 22,
      zona: { x0: 235, x1: 300, y0: 122, y1: 172 },
    });
    expect(A.luciernagas.x).toBeGreaterThan(A.luciernagas.zona.x0);
    expect(A.luciernagas.x).toBeLessThan(A.luciernagas.zona.x1);
    expect(A.luciernagas.y).toBeGreaterThan(A.luciernagas.zona.y0);
    expect(A.luciernagas.y).toBeLessThan(A.luciernagas.zona.y1);
  });
});

describe('escena · render determinista', () => {
  it('dos llamadas con el mismo t producen exactamente las mismas operaciones de dibujo', () => {
    const a = renderLog(5.5, false, ENV_CLEAR);
    const b = renderLog(5.5, false, ENV_CLEAR);
    expect(a.calls.length).toBeGreaterThan(5);
    expect(a.calls).toEqual(b.calls);
    const t0 = a.calls[0];
    expect(t0[0]).toBe('drawImage');
    expect(t0[1]).toBe(B.bg.__id);
    expect(t0.slice(2)).toEqual([0, 0]);
  });

  it('distinto t mueve la animación y still congela el tiempo base', () => {
    const t1 = renderLog(5.5, false, ENV_CLEAR).calls;
    const t2 = renderLog(7.5, false, ENV_CLEAR).calls;
    expect(t1).not.toEqual(t2);

    const s1 = renderLog(1, true, ENV_CLEAR).calls;
    const s2 = renderLog(99, true, ENV_CLEAR).calls;
    expect(s1).toEqual(s2);
    expect(s1.length).toBeGreaterThan(5);
  });

  it('respeta env (bg:null omite el fondo) y termina con estado de composición limpio', () => {
    const { calls } = renderLog(5.5, false, { ...ENV_CLEAR, bg: null });
    expect(calls.some((c) => c[0] === 'drawImage' && c[1] === B.bg.__id)).toBe(false);

    const storm = renderLog(5.5, false, {
      night: 1,
      rain: 1,
      fog: 1,
      wind: 1,
      motes: 0.55,
      fireflies: 0.8,
    });
    expect(storm.ctx.globalAlpha).toBe(1);
    expect(storm.ctx.globalCompositeOperation).toBe('source-over');
    const drawImgs = (calls) => calls.filter((c) => c[0] === 'drawImage').length;
    expect(drawImgs(storm.calls)).toBeGreaterThan(drawImgs(renderLog(5.5, false, ENV_CLEAR).calls));
  });
});

describe('escena · fuentes deterministas', () => {
  it('bosque-base.js y paletas.js no usan Math.random', () => {
    for (const file of ['bosque-base.js', 'paletas.js']) {
      const src = fs.readFileSync(path.join(REGALO, file), 'utf8');
      expect(src, file).not.toMatch(/Math\.random\s*\(/);
    }
  });
});
