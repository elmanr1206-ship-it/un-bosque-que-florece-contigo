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
    speed: 1,
    weights: { seca: 0, brisa: 1, lluvia: 0, remanso: 0 },
    ...(over || {}),
  };
}

function boot() {
  const window = {
    SOLAZ: { bayer: (x, y) => (((x * 7 + y * 11) % 16) + 0.5) / 16 },
  };
  const document = { createElement: () => makeCanvas() };
  const sandbox = { window, document, console };
  window.REGALO = {
    paletas: {
      skyMask: () => new Uint8Array(384 * 216),
      mixHex: (c) => c,
    },
  };
  vm.createContext(sandbox);
  new vm.Script(ANCLAS_SRC, { filename: 'vida-anclas.js' }).runInContext(sandbox);
  new vm.Script(VIDA_SRC, { filename: 'vida.js' }).runInContext(sandbox);
  const R = window.REGALO;
  R.vida.init(makeBuilt());
  return R.vida;
}

function render(vida, t, s) {
  const ctx = makeRecCtx();
  vida.draw(ctx, t, s, vida.state());
  return ctx.calls;
}

function intersects(c, x0, y0, x1, y1) {
  return c[1] <= x1 && c[1] + c[3] - 1 >= x0 && c[2] <= y1 && c[2] + c[4] - 1 >= y0;
}

function region(calls, x0, y0, x1, y1) {
  return calls
    .filter((c) => c[0] === 'fillRect' && intersects(c, x0, y0, x1, y1))
    .map((c) => [c[1], c[2], c[3], c[4], c[5], Math.round(c[6] * 100)]);
}

function colorRegion(calls, colors, x0, y0, x1, y1) {
  const set = new Set(colors);
  return calls
    .filter((c) => c[0] === 'fillRect' && set.has(c[5]) && intersects(c, x0, y0, x1, y1))
    .map((c) => [c[1], c[2], c[3], c[4], c[5]]);
}

const FOX_COLORS = ['#b46c46', '#a86244', '#3a241c', '#e2cfb0', '#c07c56', '#8a5438', '#e8dcc8', '#221814', '#d9c7b2'];
const FROG_COLORS = ['#5e9050', '#d9e2bc', '#141c14', '#3a6640', '#40744a', '#c4cfa6', '#4c7f52'];
const SNAIL_COLORS = ['#c8b996', '#8e7a54', '#a47a4c', '#cfb27c', '#6b4426'];
const FISH_COLORS = ['#144248', '#458288', '#bfd2c8', '#9ec4bc', '#dcece2'];
const MORPHO_COLORS = ['#2c4062', '#5c90c8', '#a8c8d8', '#101c22', '#a4c8dc'];
const HUM_COLORS = ['#b4ccc6', '#e2eae4', '#d8ece6', '#1e4a3c', '#488a68', '#94c4a6', '#7fb294', '#356658', '#d07a84', '#b25c66', '#1a2a26'];
const FLY_COLORS = ['#d9b96c', '#b89650', '#f7f0bd', '#efe6ae', '#e8d68e'];
const FLOWER_COLORS = ['#b65a4e', '#8f4046', '#cc7a66', '#d9c578', '#ece0b4', '#2f6a44', '#3d7f4f', '#58905c'];
const STAR_COLORS = ['#c79c4c', '#f0dc98', '#d8c896', '#f2e2a4', '#b99c58', '#fff3c2', '#fff6cc'];
const FALLER_COLORS = ['#dcb6bc', '#bc8492', '#e6e0ce', '#c2bca8', '#b4a06c', '#7e8054'];
const FERN_COLORS = ['#1f4d37', '#2b6444', '#2f6a46', '#3f8454', '#6aa85e', '#7ab868'];
const GLINT_COLORS = ['#9ec8c4', '#c8e2da'];
const SPORE_COLORS = ['#ece6d2', '#ddd6c2', '#f0e4bc', '#ddd0ae'];
const RAIN_COLORS = ['#c6dae2', '#8098b8'];
const LEAF_COLORS = ['#35744a', '#559458', '#2b6040', '#6caa60'];

describe('vida · animación perceptible', () => {
  it('no depende de fuentes de azar no sembrado ni de relojes externos', () => {
    expect(VIDA_SRC).not.toMatch(/Math\.random\s*\(/);
    expect(VIDA_SRC).not.toMatch(/console\.log\s*\(/);
    expect(VIDA_SRC).not.toMatch(/Date\.now\s*\(|performance\.now\s*\(/);
  });

  it('zorro: espera al atardecer, se pausa a olisquear y luego trota', () => {
    const vida = boot();
    const dusk = snap({
      hour: 18.6,
      night: 0.45,
      wind: 1,
      weights: { seca: 0, brisa: 0, lluvia: 0, remanso: 0 },
    });
    expect(vida.state().fox.active).toBe(false);
    for (let i = 0; i < 53; i++) vida.update(0.5, (i + 1) * 0.5, dusk, 0);
    const fox = vida.state().fox;
    expect(fox.active).toBe(true);
    const x0 = fox.x;

    vida.update(0.2, 27.2, dusk, 0);
    vida.update(0.2, 27.4, dusk, 0);
    expect(fox.x).toBe(x0);
    expect(fox.t).toBeCloseTo(0.4, 5);
    const bx = Math.round(fox.x);
    const stillA = colorRegion(render(vida, 27.4, dusk), FOX_COLORS, bx - 16, 120, bx + 16, 146);
    vida.update(0.2, 27.6, dusk, 0);
    const stillB = colorRegion(render(vida, 27.6, dusk), FOX_COLORS, bx - 16, 120, bx + 16, 146);
    expect(stillA.length).toBeGreaterThan(0);
    expect(stillA).not.toEqual(stillB);

    for (let i = 0; i < 5; i++) vida.update(0.1, 27.7 + i * 0.1, dusk, 0);
    expect(fox.x).not.toBe(x0);
    const x1 = Math.round(fox.x);
    const trotA = colorRegion(render(vida, 28.2, dusk), FOX_COLORS, Math.min(bx, x1) - 16, 120, Math.max(bx, x1) + 16, 146);
    vida.update(0.2, 28.4, dusk, 0);
    const trotB = colorRegion(render(vida, 28.4, dusk), FOX_COLORS, Math.min(bx, x1) - 16, 120, Math.max(bx, x1) + 16, 146);
    expect(trotA).not.toEqual(trotB);
  });

  it('rana: respira, parpadea y late el saco gular entre dos instantes', () => {
    const vida = boot();
    const day = snap({ weights: { seca: 0, brisa: 1, lluvia: 0, remanso: 0 } });
    const a = colorRegion(render(vida, 0.51, day), FROG_COLORS, 138, 189, 158, 204);
    const b = colorRegion(render(vida, 1.0, day), FROG_COLORS, 138, 189, 158, 204);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
  });

  it('rana: el salto con lluvia se mueve en el aire y aterriza en el ancla', () => {
    const vida = boot();
    const rainy = snap({
      rain: 0.6,
      weights: { seca: 0, brisa: 0, lluvia: 1, remanso: 0 },
    });
    vida.update(0.016, 0.1, rainy, 0);
    vida.pointerDown(147, 197);
    const start = vida.state().frog;
    expect(start.jumping).toBe(true);
    vida.update(0.3, 0.4, rainy, 0);
    expect(start.j).toBeGreaterThan(0.2);
    expect(start.j).toBeLessThan(0.9);
    const airA = colorRegion(render(vida, 0.4, rainy), FROG_COLORS, 140, 158, 182, 200);
    vida.update(0.2, 0.6, rainy, 0);
    const airB = colorRegion(render(vida, 0.6, rainy), FROG_COLORS, 140, 158, 182, 200);
    expect(airA.length).toBeGreaterThan(0);
    expect(airA).not.toEqual(airB);
    vida.update(0.5, 1.1, rainy, 0);
    expect(start.jumping).toBe(false);
    expect(start.x).toBe(176);
    expect(start.y).toBe(186);
  });

  it('caracol: se desliza en reposo y sus antenas se mecen', () => {
    const vida = boot();
    const s = snap();
    const x0 = vida.state().snail.x;
    vida.update(0.5, 0.5, s, 0);
    vida.update(0.5, 4.7, s, 0);
    const x1 = vida.state().snail.x;
    expect(x1).not.toBe(x0);
    expect(Math.abs(x1 - 86)).toBeLessThan(2.6);

    const a = colorRegion(render(vida, 1.0, s), SNAIL_COLORS, 74, 140, 98, 158);
    const b = colorRegion(render(vida, 2.3, s), SNAIL_COLORS, 74, 140, 98, 158);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);

    const la = colorRegion(render(vida, 1.0, s), LEAF_COLORS, 74, 140, 100, 158);
    const lb = colorRegion(render(vida, 3.2, s), LEAF_COLORS, 74, 140, 100, 158);
    expect(la.length).toBeGreaterThan(0);
    expect(la).not.toEqual(lb);
  });

  it('peces: nadan, baten la cola, dejan estela y escapan al tocar el agua', () => {
    const vida = boot();
    const s = snap();
    const before = vida.state().fish.map((f) => [f.x, f.y]);
    for (let i = 0; i < 6; i++) vida.update(0.25, 0.25 + i * 0.25, s, 0);
    const after = vida.state().fish.map((f) => [f.x, f.y]);
    expect(after).not.toEqual(before);

    const fish = vida.state().fish;
    const x0 = Math.min(...fish.map((f) => f.x)) - 10;
    const x1 = Math.max(...fish.map((f) => f.x)) + 10;
    const a = colorRegion(render(vida, 2.0, s), FISH_COLORS, x0, 128, x1, 208);
    const b = colorRegion(render(vida, 2.2, s), FISH_COLORS, x0, 128, x1, 208);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);

    vida.pointerDown(174, 185);
    expect(vida.state().fish.some((f) => f.dart > 0)).toBe(true);
    vida.update(0.15, 2.4, s, 0);
    vida.update(0.15, 2.55, s, 0);
    const calls = render(vida, 2.55, s);
    expect(calls.some((c) => c[0] === 'fillRect' && c[5] === '#9ec4bc')).toBe(true);
    expect(calls.some((c) => c[0] === 'fillRect' && c[5] === '#dcece2')).toBe(true);
  });

  it('morpho: vuela y aletea o se abanica posado', () => {
    const vida = boot();
    const s = snap({ weights: { seca: 0, brisa: 1, lluvia: 0, remanso: 0 } });
    for (let i = 0; i < 100; i++) vida.update(0.1, (i + 1) * 0.1, s, 0);
    const m = vida.state().morpho;
    expect(m.vis).toBeGreaterThan(0.8);
    expect([m.x, m.y]).not.toEqual([100, 120]);

    const mx = Math.round(m.x);
    const my = Math.round(m.y);
    const rest = [1.0, 1.4, 1.8].map((tt) =>
      JSON.stringify(colorRegion(render(vida, tt, s), MORPHO_COLORS, mx - 10, my - 9, mx + 10, my + 9)),
    );
    expect(rest[0]).not.toBe('[]');
    expect(new Set(rest).size).toBeGreaterThan(1);

    vida.pointerMove(m.x, m.y);
    vida.update(0.1, 10.1, s, 0);
    const fly = vida.state().morpho;
    expect(fly.mode).toBe('fly');
    const fx = Math.round(fly.x);
    const fy = Math.round(fly.y);
    const flight = [10.2, 10.24, 10.28, 10.32].map((tt) =>
      JSON.stringify(colorRegion(render(vida, tt, s), MORPHO_COLORS, fx - 10, fy - 9, fx + 10, fy + 9)),
    );
    expect(flight[0]).not.toBe('[]');
    expect(new Set(flight).size).toBeGreaterThan(1);
  });

  it('colibrí: espera, vuela a la flor y aletea con brillo de garganta', () => {
    const vida = boot();
    const s = snap({ weights: { seca: 0, brisa: 0, lluvia: 0, remanso: 1 } });
    let t = 0;
    for (let i = 0; i < 100 && !vida.state().hum.active; i++) {
      t += 0.1;
      vida.update(0.1, t, s, 0);
    }
    const hum = vida.state().hum;
    expect(hum.active).toBe(true);
    const x0 = hum.x;
    for (let i = 0; i < 25; i++) {
      t += 0.1;
      vida.update(0.1, t, s, 0);
    }
    expect(hum.active).toBe(true);
    expect(hum.x).not.toBe(x0);
    const hx = Math.round(hum.x);
    const hy = Math.round(hum.y);
    const a = colorRegion(render(vida, t, s), HUM_COLORS, hx - 11, hy - 9, hx + 11, hy + 9);
    const b = colorRegion(render(vida, t + 0.07, s), HUM_COLORS, hx - 11, hy - 9, hx + 11, hy + 9);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
  });

  it('luciérnagas: orbitan, pulsan y bailan; la hoja y escarabajos siguen el ancla', () => {
    const vida = boot();
    const night = snap({
      night: 1,
      hour: 22,
      weights: { seca: 0, brisa: 0, lluvia: 0, remanso: 0.5 },
    });
    const before = vida.state().flies.map((f) => [f.x, f.y]);
    for (let i = 0; i < 6; i++) vida.update(0.2, 0.2 + i * 0.2, night, 0);
    const flies = vida.state().flies;
    expect(flies.map((f) => [f.x, f.y])).not.toEqual(before);
    const x0 = Math.min(...flies.map((f) => f.x)) - 12;
    const x1 = Math.max(...flies.map((f) => f.x)) + 12;
    const a = colorRegion(render(vida, 2.0, night), FLY_COLORS, x0, 128, x1, 166);
    const b = colorRegion(render(vida, 2.35, night), FLY_COLORS, x0, 128, x1, 166);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);

    const mx = (flies[0].x + flies[1].x) / 2;
    const my = (flies[0].y + flies[1].y) / 2;
    vida.pointerDown(mx, my);
    expect(vida.state().flyState.dance).toBe(1);
    const dance = render(vida, 2.4, night);
    expect(dance.some((c) => c[0] === 'fillRect' && c[5] === '#e8d68e')).toBe(true);
    const c = colorRegion(dance, FLY_COLORS, mx - 24, my - 20, mx + 24, my + 20);
    const d = colorRegion(render(vida, 2.7, night), FLY_COLORS, mx - 24, my - 20, mx + 24, my + 20);
    expect(c).not.toEqual(d);

    const day = boot();
    const daySnap = snap();
    const leaf = render(day, 1.0, daySnap);
    expect(
      leaf.some(
        (c) =>
          c[0] === 'fillRect' &&
          c[5] === '#37744a' &&
          c[1] >= 250 &&
          c[1] <= 272 &&
          c[2] >= 145 &&
          c[2] <= 153,
      ),
    ).toBe(true);
    expect(
      leaf.some(
        (c) =>
          c[0] === 'fillRect' &&
          c[5] === '#122a32' &&
          c[1] >= 248 &&
          c[1] <= 276 &&
          c[2] >= 140 &&
          c[2] <= 153,
      ),
    ).toBe(true);
  });

  it('luciérnagas: el cursor cercano las atrae con suavidad, sin realimentación ni danza accidental', () => {
    const vida = boot();
    const night = snap({
      night: 1,
      hour: 22,
      weights: { seca: 0, brisa: 0, lluvia: 0, remanso: 0.5 },
    });
    const dt = 1 / 24;
    let t = 0;
    const step = () => {
      t += dt;
      vida.update(dt, t, night, 0);
      return vida.state();
    };
    // asentar la órbita antes de medir
    for (let i = 0; i < 24; i++) step();
    let prev = vida.state().flies.map((f) => [f.x, f.y]);
    let maxSpeed = 0;
    const measure = () => {
      const st = vida.state();
      for (let i = 0; i < st.flies.length; i++) {
        const sp = Math.hypot(st.flies[i].x - prev[i][0], st.flies[i].y - prev[i][1]) / dt;
        if (sp > maxSpeed) maxSpeed = sp;
      }
      prev = st.flies.map((f) => [f.x, f.y]);
      return st;
    };
    // acercamiento pausado desde la derecha hasta el borde del enjambre
    let st = vida.state();
    for (let i = 1; i <= 30; i++) {
      const u = i / 30;
      vida.pointerMove(330 + (268 - 330) * u, 146);
      step();
      st = measure();
    }
    expect(maxSpeed).toBeLessThan(100);
    // mano temblorosa junto a las luciérnagas (sin rodearlas)
    for (let i = 0; i < 72; i++) {
      vida.pointerMove(270 + Math.sin(i * 1.7) * 4, 146 + Math.sin(i * 2.3) * 3);
      step();
      st = measure();
    }
    expect(maxSpeed).toBeLessThan(100);
    expect(st.flyState.dance).toBe(0);
    expect(typeof st.flyState.ox).toBe('number');
    expect(typeof st.flyState.oy).toBe('number');
    expect(typeof st.flyState.groove).toBe('number');
    expect(Math.abs(st.flyState.ox)).toBeLessThanOrEqual(12);
    expect(Math.abs(st.flyState.oy)).toBeLessThanOrEqual(12);
    expect(Math.hypot(st.flyState.ox, st.flyState.oy)).toBeGreaterThan(0.5);
    // al retirar el cursor, el centro vuelve a su ancla suavemente
    for (let i = 0; i < 60; i++) {
      vida.pointerMove(360, 146);
      step();
      st = measure();
    }
    expect(maxSpeed).toBeLessThan(100);
    expect(Math.hypot(st.flyState.ox, st.flyState.oy)).toBeLessThan(1.5);
  });

  it('luciérnagas: rodearlas despacio activa la danza calma (dance=1, giro suave)', () => {
    const vida = boot();
    const night = snap({
      night: 1,
      hour: 22,
      weights: { seca: 0, brisa: 0, lluvia: 0, remanso: 0.5 },
    });
    const dt = 1 / 24;
    let t = 0;
    for (let i = 0; i < 12; i++) {
      t += dt;
      vida.update(dt, t, night, 0);
    }
    let prev = vida.state().flies.map((f) => [f.x, f.y]);
    let maxDanceSpeed = 0;
    let sawDance = false;
    for (let i = 0; i < 96; i++) {
      const a = i * 0.16;
      vida.pointerMove(262 + Math.cos(a) * 38, 146 + Math.sin(a) * 32);
      t += dt;
      vida.update(dt, t, night, 0);
      const st = vida.state();
      if (st.flyState.dance > 0.5) {
        sawDance = true;
        for (let j = 0; j < st.flies.length; j++) {
          const sp = Math.hypot(st.flies[j].x - prev[j][0], st.flies[j].y - prev[j][1]) / dt;
          if (sp > maxDanceSpeed) maxDanceSpeed = sp;
        }
      }
      prev = st.flies.map((f) => [f.x, f.y]);
    }
    expect(sawDance).toBe(true);
    expect(vida.state().flyState.dance).toBeGreaterThan(0.5);
    expect(vida.state().flyState.groove).toBeGreaterThan(0.2);
    expect(vida.state().flyState.groove).toBeLessThanOrEqual(1);
    expect(maxDanceSpeed).toBeLessThan(100);
  });

  it('flores: abren de día, cierran de noche y se mecen', () => {
    const vida = boot();
    const day = snap();
    vida.update(1.2, 1.2, day, 0);
    const f1 = vida.state().flowers[0];
    expect(f1.open).toBeGreaterThan(0.35);
    const target1 = f1.target;
    const a = colorRegion(render(vida, 1.2, day), FLOWER_COLORS, 240, 145, 264, 169);
    vida.update(0.8, 2.0, day, 0);
    const f2 = vida.state().flowers[0];
    expect(f2.target).not.toBe(target1);
    expect(f2.open).toBeGreaterThan(0.35);
    const b = colorRegion(render(vida, 2.0, day), FLOWER_COLORS, 240, 145, 264, 169);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);

    const night = snap({
      night: 0.9,
      hour: 22,
      weights: { seca: 0, brisa: 1, lluvia: 0, remanso: 0 },
    });
    vida.update(2.5, 3.0, night, 0);
    expect(vida.state().flowers[0].open).toBeLessThan(0.12);
  });

  it('still: flores y caracol conservan la pose de referencia (REQ-07)', () => {
    const vida = boot();
    const day = snap();
    vida.update(0, 4.2, day, 0);
    const st = vida.state();
    expect(st.flowers.every((f) => f.open === 0 && f.target === 0)).toBe(true);

    const calls = render(vida, 4.2, day).filter((c) => c[0] === 'fillRect');
    const body = calls
      .filter((c) => c[5] === '#c8b996' && c[1] >= 74 && c[1] <= 90 && c[2] >= 144 && c[2] <= 152)
      .map((c) => [c[1], c[2], c[3], c[4], c[5]]);
    // pose de 5f6c20f: crawl=0 y antenas fijas de 2 px en sx-7 y sx-5
    expect(body).toContainEqual([81, 149, 6, 1, '#c8b996']);
    expect(body).toContainEqual([79, 146, 1, 2, '#c8b996']);
    expect(body).toContainEqual([81, 146, 1, 2, '#c8b996']);
    const leaf = calls
      .filter((c) => c[5] === '#559458' && c[1] >= 70 && c[1] <= 100 && c[2] >= 140 && c[2] <= 160)
      .map((c) => [c[1], c[2], c[3], c[4], c[5]]);
    expect(leaf).toContainEqual([79, 152, 15, 1, '#559458']);

    // en remanso el target vuelve al bloom de referencia, pero open no salta en still
    const rem = snap({ weights: { seca: 0, brisa: 0, lluvia: 0, remanso: 1 } });
    vida.update(0, 4.2, rem, 0);
    expect(vida.state().flowers[0].open).toBe(0);
    expect(vida.state().flowers[0].target).toBeCloseTo(0.85, 5);

    // reduced-motion (speed=0) comparte la pose still de referencia
    const red = boot();
    red.update(0.5, 10, snap({ speed: 0 }), 0);
    const redBody = render(red, 9, snap({ speed: 0 })).filter(
      (c) => c[0] === 'fillRect' && c[5] === '#c8b996' && c[1] >= 74 && c[1] <= 90 && c[2] >= 144 && c[2] <= 152,
    );
    expect(redBody.some((c) => c[1] === 81 && c[2] === 149 && c[3] === 6 && c[4] === 1)).toBe(true);
  });

  it('setas: la estrella pulsa, brilla y se mece', () => {
    const vida = boot();
    const s = snap({
      night: 1,
      hour: 22,
      weights: { seca: 0, brisa: 1, lluvia: 1, remanso: 1 },
    });
    const a = colorRegion(render(vida, 1.0, s), STAR_COLORS, 234, 162, 266, 181);
    const b = colorRegion(render(vida, 2.0, s), STAR_COLORS, 234, 162, 266, 181);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
  });

  it('helechos: se mecen con la brisa entre dos instantes', () => {
    const vida = boot();
    const s = snap({ wind: 1.6 });
    const a = colorRegion(render(vida, 1.0, s), FERN_COLORS, 20, 130, 125, 215);
    const b = colorRegion(render(vida, 1.8, s), FERN_COLORS, 20, 130, 125, 215);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
  });

  it('destellos del arroyo: corren por la superficie entre dos instantes', () => {
    const vida = boot();
    const s = snap();
    const a = colorRegion(render(vida, 1.0, s), GLINT_COLORS, 100, 120, 260, 210);
    const b = colorRegion(render(vida, 1.5, s), GLINT_COLORS, 100, 120, 260, 210);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
  });

  it('esporas: el polen titila y se mece al soltarse de una seta', () => {
    const vida = boot();
    const s = snap();
    vida.update(0.016, 0.1, s, 0);
    vida.pointerDown(100, 161);
    expect(vida.state().sporesOn).toBeGreaterThan(0);
    const a = colorRegion(render(vida, 0.1, s), SPORE_COLORS, 78, 138, 124, 180);
    const b = colorRegion(render(vida, 0.45, s), SPORE_COLORS, 78, 138, 124, 180);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
  });

  it('lluvia: las gotas cambian de posición al avanzar la simulación', () => {
    const vida = boot();
    const s = snap({
      rain: 0.6,
      weights: { seca: 0, brisa: 0, lluvia: 1, remanso: 0 },
    });
    vida.update(0.1, 0.1, s, 0);
    const a = colorRegion(render(vida, 0.1, s), RAIN_COLORS, 0, 0, 383, 215);
    vida.update(0.2, 0.3, s, 0);
    const b = colorRegion(render(vida, 0.3, s), RAIN_COLORS, 0, 0, 383, 215);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
  });

  it('ambiente: polen, hojas y ondas aparecen solos y las hojas se mecen', () => {
    const vida = boot();
    const s = snap();
    const st0 = vida.state();
    const before = { spores: st0.sporesOn, fallers: st0.fallersOn, rings: st0.ringsOn };
    vida.update(1.3, 1.3, s, 0);
    const st1 = vida.state();
    expect(st1.sporesOn).toBeGreaterThan(before.spores);
    expect(st1.fallersOn).toBeGreaterThan(before.fallers);
    expect(st1.ringsOn).toBeGreaterThan(before.rings);

    const f1 = colorRegion(render(vida, 1.3, s), FALLER_COLORS, 0, 0, 383, 215);
    vida.update(0.4, 1.7, s, 0);
    const f2 = colorRegion(render(vida, 1.7, s), FALLER_COLORS, 0, 0, 383, 215);
    expect(f1.length).toBeGreaterThan(0);
    expect(f1).not.toEqual(f2);
  });

  it('ondas del agua: se expanden tras tocar el arroyo', () => {
    const vida = boot();
    const s = snap();
    expect(vida.inWater(140, 195)).toBe(true);
    vida.pointerDown(140, 195);
    const a = colorRegion(render(vida, 0.2, s), ['#c4d8ce'], 122, 178, 158, 210);
    vida.update(0.3, 0.5, s, 0);
    const b = colorRegion(render(vida, 0.5, s), ['#c4d8ce'], 122, 178, 158, 210);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
  });

  it('niebla: los jirones derivan con el tiempo', () => {
    const vida = boot();
    const s = snap({
      fog: 1,
      weights: { seca: 0, brisa: 0, lluvia: 0, remanso: 0 },
    });
    const a = colorRegion(render(vida, 1.0, s), ['#b4c8c4'], 0, 90, 383, 170);
    const b = colorRegion(render(vida, 3.0, s), ['#b4c8c4'], 0, 90, 383, 170);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
  });

  it('determinismo de píxeles entre dos instancias y estabilidad de still', () => {
    const run = () => {
      const vida = boot();
      const s = snap({ night: 0.4, rain: 0.3, fog: 0.2, hour: 18.2 });
      vida.pointerMove(120, 170);
      for (let i = 0; i < 40; i++) {
        const t = i / 20;
        vida.update(1 / 20, t, s, 0.2);
        if (i === 10) vida.pointerDown(250, 178);
        if (i === 20) vida.pointerDown(174, 185);
      }
      return JSON.stringify({
        state: vida.state(),
        calls: render(vida, 2.0, s),
      });
    };
    expect(run()).toBe(run());

    const vida = boot();
    const s = snap();
    vida.update(0, 4.2, s, 0);
    vida.update(0, 4.2, s, 0);
    const st = JSON.stringify(vida.state());
    expect(st).toBe(JSON.stringify(vida.state()));
    const a = render(vida, 4.2, s);
    const b = render(vida, 4.2, s);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('reduced-motion (speed=0) congela estado y píxeles', () => {
    const vida = boot();
    const s = snap({ speed: 0 });
    vida.update(0.5, 10, s, 0);
    const st = JSON.stringify(vida.state());
    const a = render(vida, 5, s);
    vida.update(0.5, 12, s, 0);
    expect(JSON.stringify(vida.state())).toBe(st);
    const b = render(vida, 9, s);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('morpho se posa sobre el cursor quieto ≥3 s y las flores plantadas maduran con el tiempo', () => {
    const vida = boot();
    const s = snap({ weights: { seca: 0, brisa: 1, lluvia: 0, remanso: 0 } });
    // Plantar una flor en la pradera despejada
    vida.pointerDown(310, 160);
    expect(vida.state().planted.length).toBe(1);
    expect(vida.state().planted[0].maturity).toBe(0);

    // Mantener el cursor quieto en el claro durante ~9 s para atraer a la mariposa
    vida.pointerMove(140, 140);
    for (let i = 0; i < 95; i++) vida.update(0.1, (i + 1) * 0.1, s, 0);
    expect(vida.state().morpho.onCursor).toBe(true);
    expect(vida.state().morpho.mode).toBe('rest');
    expect(vida.state().planted[0].maturity).toBeGreaterThan(0.2);

    // Al mover el cursor, la mariposa despega
    vida.pointerMove(260, 150);
    vida.update(0.1, 10.0, s, 0);
    expect(vida.state().morpho.onCursor).toBe(false);
  });
});
