import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO = path.join(SITE, 'regalo');
const SRC = fs.readFileSync(path.join(REGALO, 'vida-anclas.js'), 'utf8');

function load(rootFactory) {
  const window = {};
  if (rootFactory) rootFactory(window);
  const sandbox = { window, document: { createElement: () => ({ getContext: () => ({}) }) }, console };
  vm.createContext(sandbox);
  new vm.Script(SRC, { filename: 'vida-anclas.js' }).runInContext(sandbox);
  return window.REGALO.vidaAnclas;
}

function rootWithRoot() {
  return {
    REGALO: {
      /* raíz vacía: el resolver debe caer al fallback embebido */
    },
  };
}

describe('vida · anclas (vida-anclas.js)', () => {
  it('expone REGALO.vidaAnclas.resolve y acepta un REGALO vacío (fallback)', () => {
    const VA = load(() => {
      // window.REGALO lo crea el propio script
    });
    expect(VA).toBeTruthy();
    expect(typeof VA.resolve).toBe('function');
    const anclas = VA.resolve({ REGALO: {} });
    expect(anclas.lienzo).toEqual({ w: 384, h: 216 });
    expect(anclas.arroyo.yFar).toBe(120);
    expect(anclas.arroyo.knots.length).toBe(15);
    expect(typeof anclas.arroyo.inWater).toBe('function');
    expect(typeof anclas.arroyo.streamAt).toBe('function');
  });

  it('fallback: setas rojas, riberas y especial/estrella kind 2 en (250,178)', () => {
    const VA = load(rootWithRoot);
    const A = VA.resolve({ REGALO: {} });
    expect(A.setas.rojas.map((s) => [s.x, s.y, s.n, s.kind])).toEqual([
      [54, 207, 3, 0],
      [321, 180, 3, 0],
    ]);
    expect(A.setas.riberas.map((s) => [s.x, s.y, s.n, s.kind])).toEqual([
      [60, 134, 3, 1],
      [100, 164, 2, 0],
      [236, 146, 2, 1],
      [292, 192, 4, 0],
      [152, 132, 2, 1],
    ]);
    expect(A.setas.especial).toEqual({ x: 250, y: 178, kind: 2 });
    expect(A.setas.especial.kind).toBe(2);
  });

  it('fallback: flores, rana, luciérnagas, caracol y puntos de escena', () => {
    const VA = load(rootWithRoot);
    const A = VA.resolve({ REGALO: {} });
    expect(A.flores.map((f) => [f.x, f.y, f.kind])).toEqual([
      [252, 162, 0],
      [276, 158, 1],
      [294, 150, 0],
      [330, 138, 2],
      [348, 128, 0],
      [246, 186, 2],
      [282, 190, 1],
    ]);
    expect(A.rana).toEqual({
      x: 147,
      y: 197,
      salto: [176, 186],
      orilla: { x0: 125, x1: 220, y0: 185, y1: 205 },
    });
    expect(A.luciernagas).toEqual({
      centro: [262, 146],
      radio: 22,
      zona: [235, 122, 300, 172],
      iniciales: [
        [278, 142],
        [246, 142],
      ],
    });
    expect(A.piedra).toEqual([72, 179]);
    expect(A.tronco.ardilla).toEqual([81, 126]);
    expect(A.ardilla).toEqual([81, 126]);
    expect(A.puente).toEqual([207, 115]);
    expect(A.ciervo).toEqual([157, 112]);
    expect(A.caracol).toEqual([86, 152]);
  });

  it('fallback: inWater respeta las sondas QA y yFar=120', () => {
    const VA = load(rootWithRoot);
    const { inWater, streamAt } = VA.resolve({ REGALO: {} }).arroyo;
    expect(inWater(174, 185)).toBe(true);
    expect(inWater(174, 200)).toBe(true);
    expect(inWater(207, 140)).toBe(true);
    expect(inWater(120, 170)).toBe(false);
    expect(inWater(250, 170)).toBe(false);
    expect(inWater(205, 119)).toBe(false);
    expect(inWater(205, 120)).toBe(false);
    expect(streamAt(118)).toEqual({ cx: 205, hw: 0 });
    expect(streamAt(146)).toEqual({ cx: 207, hw: 17 });
    expect(streamAt(170)).toEqual({ cx: 200, hw: 30 });
    expect(streamAt(216)).toEqual({ cx: 174, hw: 62 });
  });

  it('precedencia: R.bosque aporta geometría cuando falta R.anclas', () => {
    let calls = 0;
    const customStream = (y) => ({ cx: 100 + y, hw: 40 });
    const customWater = (x, y) => {
      calls++;
      return x === 42 && y === 99;
    };
    let root;
    const VA = load((win) => {
      root = win.REGALO = {
        bosque: {
          Y_FAR: 120,
          SCX: new Float32Array(216),
          SHW: new Float32Array(216),
          gy: new Int16Array(384),
          streamAt: customStream,
          inWater: customWater,
          onLand: () => true,
        },
      };
    });
    const A = VA.resolve({ REGALO: root });
    expect(A.arroyo.streamAt).toBe(customStream);
    expect(A.arroyo.inWater).toBe(customWater);
    expect(A.arroyo.inWater(42, 99)).toBe(true);
    expect(calls).toBe(1);
    // las anclas con nombre siguen siendo las del contrato §4
    expect(A.setas.especial).toEqual({ x: 250, y: 178, kind: 2 });
    expect(A.rana.x).toBe(147);
    expect(A.flores.length).toBe(7);
  });

  it('precedencia: R.anclas gana sobre R.bosque y normaliza sus formas', () => {
    const VA = load(() => {});
    const anclas = {
      lienzo: { w: 384, h: 216 },
      arroyo: {
        yFar: 120,
        knots: [{ y: 118, cx: 10, hw: 0 }],
        streamAt: () => ({ cx: 10, hw: 2 }),
        inWater: () => true,
        onLand: () => true,
      },
      setas: {
        rojas: [{ x: 11, y: 22, n: 3, kind: 0 }],
        riberas: [{ x: 33, y: 44, n: 2, kind: 1 }],
        especial: { x: 55, y: 66, kind: 2 },
        repisas: [],
      },
      pradera: {
        region: { x0: 238, x1: 350, y0: 120, y1: 200 },
        flores: [{ x: 77, y: 88, kind: 1 }],
      },
      piedra: { x: 72, y: 179 },
      tronco: { x0: 28, x1: 112, y0: 122, y1: 148, alto: 131, ardilla: { x: 81, y: 126 } },
      puente: { x0: 186, x1: 228, y0: 106, y1: 126, centro: { x: 207, y: 115 } },
      ciervo: { x: 157, y: 112, x0: 144, x1: 175, y0: 96, y1: 124, hocico: { x: 171, y: 119 } },
      luciernagas: { x: 262, y: 146, radio: 22, zona: { x0: 235, x1: 300, y0: 122, y1: 172 } },
      rana: { x: 147, y: 197, orilla: { x0: 125, x1: 220, y0: 185, y1: 205 }, salto: { x: 176, y: 186 } },
      caracol: { x: 86, y: 152 },
    };
    const R = { anclas, bosque: { inWater: () => false, Y_FAR: 999 } };
    const A = VA.resolve(R);
    expect(A.arroyo.inWater).toBe(anclas.arroyo.inWater);
    expect(A.setas.rojas).toEqual([{ x: 11, y: 22, n: 3, kind: 0 }]);
    expect(A.setas.especial).toEqual({ x: 55, y: 66, kind: 2 });
    expect(A.flores).toEqual([{ x: 77, y: 88, kind: 1 }]);
    expect(A.rana.salto).toEqual([176, 186]);
    expect(A.rana.orilla).toEqual({ x0: 125, x1: 220, y0: 185, y1: 205 });
    expect(A.luciernagas).toEqual({
      centro: [262, 146],
      radio: 22,
      zona: [235, 122, 300, 172],
      iniciales: [
        [278, 142],
        [246, 142],
      ],
    });
    expect(A.piedra).toEqual([72, 179]);
    expect(A.tronco.ardilla).toEqual([81, 126]);
    expect(A.puente).toEqual([207, 115]);
    expect(A.ciervo).toEqual([157, 112]);
    expect(A.caracol).toEqual([86, 152]);
  });

  it('clona/normaliza sin mutar las anclas originales y usar built como fallback de geometría', () => {
    const VA = load(() => {});
    const built = {
      SCX: new Float32Array(216).fill(205),
      SHW: new Float32Array(216).fill(0),
      gy: new Int16Array(384).fill(114),
      onLand: () => true,
    };
    const A = VA.resolve({}, built);
    expect(typeof A.arroyo.inWater).toBe('function');
    expect(A.arroyo.onLand).toBe(built.onLand);
    expect(A.arroyo.inWater(205, 150)).toBe(false);
    expect(A.arroyo.inWater(205, 100)).toBe(false);
  });

  it('vida-anclas.js no usa Math.random ni console.log', () => {
    expect(SRC).not.toMatch(/Math\.random\s*\(/);
    expect(SRC).not.toMatch(/console\.log\s*\(/);
  });
});
