import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO = path.join(SITE, 'regalo');
const VIDA_SRC = fs.readFileSync(path.join(REGALO, 'vida.js'), 'utf8');
const ANCLAS_SRC = fs.readFileSync(path.join(REGALO, 'vida-anclas.js'), 'utf8');

const KNOTS = [
  [118, 205, 0],
  [120, 205, 1],
  [124, 205, 6],
  [130, 206, 8],
  [138, 207, 11],
  [146, 207, 17],
  [154, 206, 22],
  [162, 203, 26],
  [170, 200, 30],
  [178, 194, 36],
  [186, 184, 45],
  [194, 175, 55],
  [202, 174, 61],
  [210, 174, 62],
  [216, 174, 62],
];

function streamAt(y) {
  if (y <= KNOTS[0][0]) return { cx: KNOTS[0][1], hw: KNOTS[0][2] };
  const last = KNOTS[KNOTS.length - 1];
  if (y >= last[0]) return { cx: last[1], hw: last[2] };
  for (let i = 0; i < KNOTS.length - 1; i++) {
    const a = KNOTS[i];
    const b = KNOTS[i + 1];
    if (y >= a[0] && y <= b[0]) {
      const t = (y - a[0]) / (b[0] - a[0]);
      return { cx: a[1] + (b[1] - a[1]) * t, hw: a[2] + (b[2] - a[2]) * t };
    }
  }
  return { cx: 174, hw: 62 };
}

function makeBuilt() {
  const SCX = new Float32Array(216);
  const SHW = new Float32Array(216);
  const gy = new Int16Array(384);
  for (let y = 0; y < 216; y++) {
    const s = streamAt(y);
    SCX[y] = s.cx;
    SHW[y] = s.hw;
  }
  gy.fill(114);
  const inWater = (x, y) => {
    if (y < 120 || y >= 216) return false;
    const yi = Math.round(y);
    return Math.abs(x - SCX[yi]) < SHW[yi] - 1;
  };
  const onLand = (x, y, m) => {
    const mm = m == null ? 2 : m;
    const xi = Math.min(383, Math.max(0, Math.round(x)));
    if (y < gy[xi] + 1 || y >= 216) return false;
    if (y >= 120) {
      const yi = Math.round(y);
      if (Math.abs(x - SCX[yi]) <= SHW[yi] + mm) return false;
    }
    return true;
  };
  return { SCX, SHW, gy, inWater, onLand, lightAt: () => 0.55 };
}

function makeCanvas() {
  const canvas = { width: 0, height: 0, _img: null };
  canvas.getContext = () => ({
    createImageData(w, h) {
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData(img) {
      canvas._img = { width: img.width, height: img.height };
    },
  });
  return canvas;
}

function makeRecCtx() {
  const calls = [];
  const ctx = {
    fillStyle: '#000',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    calls,
    createImageData(w, h) {
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData() {},
    drawImage() {},
    fillRect(x, y, w, h) {
      calls.push(['fillRect', x, y, w, h, ctx.fillStyle, ctx.globalAlpha]);
    },
  };
  return ctx;
}

function snap(over) {
  return {
    night: 0,
    rain: 0,
    fog: 0,
    wind: 1,
    hour: 14,
    weights: { seca: 0, brisa: 1, lluvia: 0, remanso: 0 },
    ...(over || {}),
  };
}

function boot(opts) {
  const o = opts || {};
  const window = {
    SOLAZ: { bayer: (x, y) => (((x * 7 + y * 11) % 16) + 0.5) / 16 },
  };
  const document = { createElement: (tag) => makeCanvas(tag) };
  const sandbox = { window, document, console };
  window.REGALO = {
    paletas: {
      skyMask: () => new Uint8Array(384 * 216),
      mixHex: (c) => c,
    },
  };
  if (o.anclas) window.REGALO.anclas = o.anclas;
  if (o.bosque) window.REGALO.bosque = o.bosque;
  vm.createContext(sandbox);
  if (!o.skipAnclas) {
    new vm.Script(ANCLAS_SRC, { filename: 'vida-anclas.js' }).runInContext(sandbox);
  }
  new vm.Script(VIDA_SRC, { filename: 'vida.js' }).runInContext(sandbox);
  const R = window.REGALO;
  const built = makeBuilt();
  R.vida.init(built);
  return { R, vida: R.vida, built, sandbox };
}

const FLOWER_POS = [
  [252, 162],
  [276, 158],
  [294, 150],
  [330, 138],
  [348, 128],
  [246, 186],
  [282, 190],
];
const SHROOM_POS = [
  [54, 207],
  [321, 180],
  [60, 134],
  [100, 164],
  [236, 146],
  [292, 192],
  [152, 132],
  [250, 178],
];

describe('vida · anclas y estado', () => {
  it('no usa Math.random ni console.log en el código visible', () => {
    expect(VIDA_SRC).not.toMatch(/Math\.random\s*\(/);
    expect(VIDA_SRC).not.toMatch(/console\.log\s*\(/);
  });

  it('coloca flores, setas, caracol, rana y luciérnagas en las anclas de IA1', () => {
    const { vida } = boot();
    const st = vida.state();
    expect(st.flowers.map((f) => [f.x, f.y])).toEqual(FLOWER_POS);
    expect(st.shrooms.map((s) => [s.x, s.y])).toEqual(SHROOM_POS);
    expect(st.snail.x).toBe(86);
    expect(st.snail.y).toBe(152);
    expect(st.frog.x).toBe(147);
    expect(st.frog.y).toBe(197);
    // T-15: 6 luciérnagas (2 en las anclas + 4 con desfase determinista)
    expect(st.flies.map((f) => [f.x, f.y])).toEqual([
      [278, 142],
      [246, 142],
      [275, 145],
      [248, 141],
      [276, 144],
      [249, 140],
    ]);
  });

  it('state() expone la forma del contrato y referencias vivas', () => {
    const { vida } = boot();
    const a = vida.state();
    const b = vida.state();
    expect(Object.keys(a).sort()).toEqual(
      [
        'frog',
        'fox',
        'flies',
        'flyState',
        'morpho',
        'hum',
        'snail',
        'flowers',
        'shrooms',
        'fish',
        'ringsOn',
        'sporesOn',
        'fallersOn',
        'ptr',
        'shoot',
        'planted',
      ].sort(),
    );
    for (const key of ['frog', 'fox', 'flies', 'flyState', 'morpho', 'hum', 'snail']) {
      expect(a[key]).toBe(b[key]);
    }
    expect(a.flowers).not.toBe(b.flowers);
    expect(a.flowers).toEqual(b.flowers);
    expect(a.shrooms).toEqual(b.shrooms);
    expect(a.fish).toEqual(b.fish);
    expect(a.ptr).toEqual({ x: -99, y: -99, inside: false, down: 0 });
    for (const p of a.shrooms) {
      expect(Object.keys(p).sort()).toEqual(['puff', 'x', 'y']);
    }
    for (const f of a.flowers) {
      expect(Object.keys(f).sort()).toEqual(['open', 'sc', 'target', 'x', 'y']);
    }
    for (const f of a.fish) {
      expect(typeof f.x).toBe('number');
      expect(typeof f.y).toBe('number');
      expect(typeof f.dart).toBe('number');
    }
  });

  it('inWater coincide con las sondas QA y delega en R.anclas cuando existe', () => {
    const { vida } = boot();
    expect(vida.inWater(174, 185)).toBe(true);
    expect(vida.inWater(174, 200)).toBe(true);
    expect(vida.inWater(207, 140)).toBe(true);
    expect(vida.inWater(120, 170)).toBe(false);
    expect(vida.inWater(250, 170)).toBe(false);
    expect(vida.inWater(205, 119)).toBe(false);

    let calls = 0;
    const custom = {
      arroyo: {
        yFar: 120,
        knots: KNOTS.map((k) => ({ y: k[0], cx: k[1], hw: k[2] })),
        streamAt,
        inWater: (x, y) => {
          calls++;
          return x === 77 && y === 88;
        },
        onLand: () => true,
      },
    };
    const b2 = boot({ anclas: custom });
    expect(b2.vida.inWater(77, 88)).toBe(true);
    expect(b2.vida.inWater(174, 185)).toBe(false);
    expect(calls).toBeGreaterThanOrEqual(2);
  });

  it('funciona con fallback interno si vida-anclas.js no está cargado', () => {
    const { vida } = boot({ skipAnclas: true });
    const st = vida.state();
    expect(st.flowers.map((f) => [f.x, f.y])).toEqual(FLOWER_POS);
    expect(st.shrooms.map((s) => [s.x, s.y])).toEqual(SHROOM_POS);
    expect(vida.inWater(174, 185)).toBe(true);
    expect(vida.inWater(120, 170)).toBe(false);
  });
});

describe('vida · interacciones preservadas', () => {
  it('setas: pulsar la primera seta la infla y libera esporas', () => {
    const { vida } = boot();
    const before = vida.state().sporesOn;
    const sh = vida.state().shrooms[0];
    vida.pointerDown(sh.x, sh.y);
    const st = vida.state();
    expect(st.shrooms[0].puff).toBe(1);
    expect(st.sporesOn).toBeGreaterThan(before);
  });

  it('seta especial/estrella en (250,178): puff, esporas kind 2 doradas y anillo cálido', () => {
    const { vida } = boot();
    vida.pointerDown(250, 178);
    let st = vida.state();
    expect(st.shrooms[7].puff).toBe(1);
    expect(st.sporesOn).toBeGreaterThan(0);
    expect(st.ringsOn).toBeGreaterThan(0);

    vida.update(0.016, 1, snap(), 0);
    const ctx = makeRecCtx();
    vida.draw(ctx, 1.0, snap(), snap());
    const gold = ctx.calls.some(
      (c) => c[0] === 'fillRect' && (c[5] === '#efe6bc' || c[5] === '#d6ca9c'),
    );
    expect(gold).toBe(true);
  });

  it('agua: pulsar el arroyo crea ondas y hace huir a un pez', () => {
    const { vida } = boot();
    const before = vida.state().ringsOn;
    vida.pointerDown(174, 185);
    const st = vida.state();
    expect(st.ringsOn).toBeGreaterThan(before);
    expect(st.fish.some((f) => f.dart > 0)).toBe(true);
  });

  it('rana: solo salta con lluvia > 0.3 y aterriza en el salto anclado', () => {
    const { vida } = boot();
    const dry = snap();
    vida.update(0.016, 0.1, dry, 0);
    vida.pointerDown(147, 197);
    expect(vida.state().frog.jumping).toBe(false);

    const rainy = snap({ rain: 0.6, weights: { seca: 0, brisa: 0, lluvia: 1, remanso: 0 } });
    vida.update(0.016, 0.2, rainy, 0);
    vida.pointerDown(147, 197);
    expect(vida.state().frog.jumping).toBe(true);
    vida.update(0.9, 1.1, rainy, 0);
    const frog = vida.state().frog;
    expect(frog.jumping).toBe(false);
    expect(frog.x).toBe(176);
    expect(frog.y).toBe(186);
  });

  it('luciérnagas: pulsar una luciérnaga activa la danza (dance=1)', () => {
    const { vida } = boot();
    const fl = vida.state().flies[0];
    const before = vida.state().flyState.dance;
    vida.pointerDown(fl.x, fl.y);
    expect(before).toBe(0);
    expect(vida.state().flyState.dance).toBe(1);
  });
});

describe('vida · determinismo y still', () => {
  it('morpho y simulación son idénticos entre dos instancias con la misma semilla', () => {
    const run = () => {
      const { vida } = boot();
      vida.pointerMove(120, 170);
      const step = snap({ night: 1, rain: 0.9, fog: 0.4, wind: 1.6, hour: 18.5, weights: { seca: 0, brisa: 0, lluvia: 1, remanso: 0 } });
      for (let i = 0; i < 90; i++) {
        const t = i / 60;
        vida.update(1 / 60, t, step, 0.2);
        if (i === 10) vida.pointerDown(250, 178);
        if (i === 20) vida.pointerDown(174, 185);
        if (i === 30) vida.pointerDown(vida.state().shrooms[0].x, vida.state().shrooms[0].y);
      }
      const st = vida.state();
      return JSON.stringify({
        frog: st.frog,
        fox: st.fox,
        flies: st.flies,
        flyState: st.flyState,
        morpho: st.morpho,
        hum: st.hum,
        snail: st.snail,
        flowers: st.flowers,
        shrooms: st.shrooms,
        fish: st.fish,
        ringsOn: st.ringsOn,
        sporesOn: st.sporesOn,
        fallersOn: st.fallersOn,
      });
    };
    const a = run();
    const b = run();
    expect(JSON.parse(a).morpho.ph).toBe(JSON.parse(b).morpho.ph);
    expect(a).toBe(b);
  });

  it('still (dt=0, t=4.2) es estable y finito', () => {
    const { vida } = boot();
    const s = snap();
    vida.update(0, 4.2, s, 0);
    const first = JSON.stringify(vida.state());
    vida.update(0, 4.2, s, 0);
    expect(JSON.stringify(vida.state())).toBe(first);
    vida.draw(makeRecCtx(), 4.2, s, s);
    expect(first).not.toMatch(/NaN|Infinity/);
  });
});
