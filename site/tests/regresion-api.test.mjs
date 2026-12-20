import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'regalo.js'), 'utf8');
const W = 384;
const H = 216;

function makeCtx(log) {
  return {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000',
    clearRect() {},
    fillRect() {},
    drawImage(src, dx, dy, dw, dh) {
      if (log) {
        log.drawImage.push({
          srcW: src && src.width,
          srcH: src && src.height,
          dx,
          dy,
          dw,
          dh,
          smoothing: !!this.imageSmoothingEnabled,
          quality: this.imageSmoothingQuality || null,
        });
      }
    },
    save() {},
    restore() {},
    getImageData(x, y, w, h) {
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData(img) {
      if (log) log.putImageData.push([img.width, img.height]);
    },
  };
}

function bootRegalo(query = '', { reduce = false, vw = 1440, vh = 810 } = {}) {
  const clock = { now: 0 };
  const calls = {
    mundoInit: null,
    mundoUpdate: [],
    setHover: [],
    vidaInit: 0,
    vidaUpdate: [],
    vidaDraw: 0,
    render: [],
    islaInit: [],
    islaTick: [],
    islaScale: [],
    islaDestroyed: 0,
    ambienteUpdate: [],
    brujulaInit: 0,
    brujulaLayout: 0,
    brujulaUpdate: 0,
    brujulaDraw: 0,
    paletasInit: 0,
    canvasContexts: [],
    drawImage: [],
    putImageData: [],
  };
  let nextRaf = 1;
  const rafQueue = new Map();
  const cancelled = [];
  let nextTimer = 1;

  const screenCv = {
    width: W,
    height: H,
    style: {},
    getContext(type, opts) {
      calls.canvasContexts.push({ cv: screenCv, type, opts: opts || null });
      return makeCtx(calls);
    },
  };
  const motaCv = { width: 17, height: 17, style: {}, getContext: () => makeCtx(calls) };
  const velo = { style: {}, classList: { add() {} }, addEventListener() {} };
  const islaRoot = { style: {} };
  const docEl = { style: {}, addEventListener() {} };
  const body = { tagName: 'BODY' };

  const document = {
    readyState: 'complete',
    hidden: false,
    body,
    documentElement: docEl,
    getElementById(id) {
      if (id === 'bosque') return screenCv;
      if (id === 'mota') return motaCv;
      if (id === 'velo') return velo;
      if (id === 'isla') return islaRoot;
      return null;
    },
    createElement(tag) {
      if (tag === 'canvas') {
        const cv = {
          width: 0,
          height: 0,
          style: {},
          getContext(type, opts) {
            calls.canvasContexts.push({ cv, type, opts: opts || null });
            return makeCtx(calls);
          },
        };
        return cv;
      }
      return { style: {} };
    },
    addEventListener() {},
    removeEventListener() {},
  };

  let snapSpeed = 1;
  const snap = {
    hour: 14,
    dayPart: 'tarde',
    epoch: 'brisa',
    weather: 'despejado',
    bias: 'neutro',
    temperature: 24,
    night: 0,
    rain: 0,
    fog: 0,
    wind: 1,
    swell: 1,
    get speed() {
      return snapSpeed;
    },
    pinned: false,
    hover: false,
    epochT: 0,
    astro: { x: 300, y: 50 },
    weights: { lluvia: 0, remanso: 0, brisa: 1 },
  };

  const mundo = {
    EPOCHS: ['brisa', 'remanso', 'sequia', 'lluvia'],
    init(opts) {
      calls.mundoInit = opts;
      snapSpeed = opts.still ? 0 : 1;
    },
    snapshot() {
      return snap;
    },
    update(dt) {
      calls.mundoUpdate.push(dt);
    },
    setHover(v) {
      calls.setHover.push(v);
    },
  };

  const paletas = {
    init() {
      calls.paletasInit++;
    },
    getState(hour, epoch, weather) {
      return {
        key: 'k',
        hour,
        epoch,
        weather,
        cool: 0.1,
        neutral: 0.2,
        warm: 0.3,
        sky: 0,
        params: {},
        map: {},
      };
    },
    composite() {},
    blendStates(a) {
      return a;
    },
    drawSky() {},
  };

  const vida = {
    init() {
      calls.vidaInit++;
    },
    update(dt, t, s, lvl) {
      calls.vidaUpdate.push({ dt, t, speed: s.speed, lvl });
    },
    draw() {
      calls.vidaDraw++;
    },
    pointerMove() {},
    pointerLeave() {},
    pointerDown() {},
  };

  const brujula = {
    init() {
      calls.brujulaInit++;
    },
    layout() {
      calls.brujulaLayout++;
    },
    update() {
      calls.brujulaUpdate++;
    },
    draw() {
      calls.brujulaDraw++;
    },
    pointerDown() {
      return false;
    },
  };

  const islaStatus = { playing: false, expanded: false, label: 'So Fine · Mint Condition' };
  const isla = {
    init(opts) {
      calls.islaInit.push(opts);
      return {
        setScale(s) {
          calls.islaScale.push(s);
        },
        tick(dtReal, s, t) {
          calls.islaTick.push({ dtReal, t });
        },
        level: () => 0,
        react: () => 0,
        status: () => islaStatus,
        destroy() {
          calls.islaDestroyed++;
        },
      };
    },
  };

  const bosque = {
    bg: {},
    render(fctx, t, still) {
      calls.render.push({ t, still });
      clock.now += 2;
    },
  };

  const ambiente = {
    update(dt, s) {
      calls.ambienteUpdate.push({ dt, snap: s });
    },
  };

  const sandbox = {
    console,
    Math,
    JSON,
    Map,
    Set,
    Promise,
    Date,
    URLSearchParams,
    Uint8ClampedArray,
    Uint32Array,
    Float32Array,
    isFinite,
    parseInt,
    parseFloat,
    Number,
    String,
    Object,
    Array,
    document,
    location: { search: query },
    innerWidth: vw,
    innerHeight: vh,
    devicePixelRatio: 1,
    performance: { now: () => clock.now },
    matchMedia(sel) {
      return { matches: !!reduce && String(sel).includes('reduce') };
    },
    addEventListener() {},
    removeEventListener() {},
    setTimeout() {
      return nextTimer++;
    },
    clearTimeout() {},
    requestAnimationFrame(cb) {
      const id = nextRaf++;
      rafQueue.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id) {
      cancelled.push(id);
      rafQueue.delete(id);
    },
    REGALO: { paletas, mundo, vida, brujula, isla, bosque, ambiente },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.SOLAZ = { ctx2d: {} };

  const context = vm.createContext(sandbox);
  vm.runInContext(REGALO_SRC, context, { filename: 'regalo.js' });

  function step(now) {
    clock.now = Math.max(clock.now, now);
    const pending = [...rafQueue.entries()];
    rafQueue.clear();
    for (const [, cb] of pending) cb(now);
  }

  return { sandbox, R: sandbox.REGALO, calls, clock, step, rafQueue, cancelled, velo, screenCv, islaStatus };
}

const Q_STILL = '?still=1&fade=0&hora=14&epoca=brisa&clima=despejado';

describe('regalo.js · API y bucle (regresión)', () => {
  it('boot expone REGALO.app con state/info/perf/resetPerf/stop y los módulos', () => {
    const { R } = bootRegalo(Q_STILL);
    expect(R.app).toBeTruthy();
    expect(typeof R.app.info).toBe('function');
    expect(typeof R.app.perf).toBe('function');
    expect(typeof R.app.resetPerf).toBe('function');
    expect(typeof R.app.stop).toBe('function');
    expect(R.app.paletas).toBe(R.paletas);
    expect(R.app.mundo).toBe(R.mundo);
    expect(R.app.vida).toBe(R.vida);
    expect(R.app.brujula).toBe(R.brujula);
    expect(R.app.isla).toBeTruthy();
    expect(R.app.built).toBe(R.bosque);
    expect(R.paletas && R.mundo && R.vida && R.brujula && R.isla && R.bosque && R.app).toBeTruthy();
    const st = R.app.state;
    for (const key of [
      'hour',
      'dayPart',
      'epoch',
      'weather',
      'bias',
      'temperature',
      'night',
      'rain',
      'fog',
      'wind',
      'swell',
      'speed',
      'pinned',
      'hover',
      'elapsedEpoch',
      'transitioning',
      'transP',
      'transDur',
      'transKind',
      'targetKey',
      'activeKey',
      't',
    ]) {
      expect(st).toHaveProperty(key);
    }
    expect(st.hour).toBe(14);
    expect(st.epoch).toBe('brisa');
    expect(st.weather).toBe('despejado');
    expect(st.temperature).toBe(24);
    expect(st.transitioning).toBe(false);
    expect(st.activeKey).toBe('k');
    expect(R.app.cfg).toMatchObject({ still: true, fade: false, hour: 14, epoch: 'brisa', weather: 'despejado', reduced: false });
  });

  it('?still=1 congela el mundo: vida.update(0, 4.2), render still y state.speed=0', () => {
    const { R, calls, step } = bootRegalo(Q_STILL);
    for (const now of [1000, 1050, 1100]) step(now);
    expect(calls.mundoInit.still).toBe(true);
    expect(R.app.cfg.still).toBe(true);
    expect(R.app.state.speed).toBe(0);
    expect(R.app.state.pinned).toBe(false);
    expect(R.app.t).toBe(4.2);
    expect(calls.vidaUpdate.length).toBe(3);
    for (const u of calls.vidaUpdate) {
      expect(u.dt).toBe(0);
      expect(u.t).toBe(4.2);
    }
    expect(calls.render.length).toBe(3);
    for (const r of calls.render) {
      expect(r.still).toBe(true);
      expect(r.t).toBe(4.2);
    }
    // los 240 pasos de asentamiento del mundo usan dt=0.05; los fotogramas, dt=0
    const zeroUpdates = calls.mundoUpdate.filter((d) => d === 0).length;
    expect(zeroUpdates).toBe(3);
    expect(calls.mundoUpdate.length).toBe(240 + 3);
    expect(calls.islaTick.length).toBe(3);
    expect(calls.islaTick[0].dtReal).toBeGreaterThan(0);
  });

  it('el bucle alimenta el ambiente sonoro en cada fotograma (dtReal + snapshot)', () => {
    const { calls, step } = bootRegalo(Q_STILL);
    for (const now of [1000, 1050, 1100]) step(now);
    expect(calls.ambienteUpdate.length).toBe(3);
    for (const u of calls.ambienteUpdate) {
      // el sonido no se congela con ?still=1: usa tiempo real
      expect(u.dt).toBeGreaterThan(0);
      expect(u.snap).toHaveProperty('wind');
      expect(u.snap).toHaveProperty('rain');
      expect(u.snap).toHaveProperty('fog');
      expect(u.snap).toHaveProperty('night');
    }
  });

  it('sin still el tiempo avanza y el render recibe still=false', () => {
    const { R, calls, step } = bootRegalo('?fade=0&hora=14&epoca=brisa&clima=despejado');
    for (const now of [1000, 1050, 1100, 1150]) step(now);
    expect(R.app.cfg.still).toBe(false);
    expect(R.app.state.speed).toBe(1);
    expect(calls.vidaUpdate.length).toBe(4);
    for (const u of calls.vidaUpdate) {
      expect(u.dt).toBeGreaterThan(0);
      expect(u.t).toBeGreaterThan(0);
    }
    expect(calls.vidaUpdate[3].t).toBeGreaterThan(calls.vidaUpdate[0].t);
    expect(calls.render.every((r) => r.still === false)).toBe(true);
    const dtUpdates = calls.mundoUpdate.filter((d) => d > 0);
    expect(dtUpdates.length).toBe(4);
    expect(dtUpdates.every((d) => d <= 0.1)).toBe(true);
  });

  it('prefers-reduced-motion activa cfg.reduced y lo propaga a mundo e isla', () => {
    const { R, calls } = bootRegalo('?fade=0', { reduce: true });
    expect(R.app.cfg.reduced).toBe(true);
    expect(calls.mundoInit.reduced).toBe(true);
    expect(calls.islaInit.length).toBe(1);
    expect(calls.islaInit[0].reduced).toBe(true);
    expect(calls.islaInit[0].scale).toBe(2);
  });

  it('perf()/resetPerf()/stop() miden el dibujo y paran el bucle', () => {
    const { R, calls, step } = bootRegalo(Q_STILL);
    step(1000);
    step(1050);
    step(1100);
    let p = R.app.perf();
    expect(p.frames).toBe(3);
    expect(p.lastDrawMs).toBeCloseTo(2, 5);
    expect(p.avgDrawMs).toBeCloseTo(2, 5);
    R.app.resetPerf();
    expect(R.app.perf()).toEqual({ frames: 0, avgDrawMs: 0, lastDrawMs: 0 });
    step(1150);
    expect(R.app.perf().frames).toBe(1);
    R.app.stop();
    expect(calls.islaDestroyed).toBe(1);
    step(1200);
    step(1250);
    expect(R.app.perf().frames).toBe(1);
  });

  it('info() encaja el lienzo y limita la isla expandida al ancho visible', () => {
    const desktop = bootRegalo(Q_STILL);
    const inf = desktop.R.app.info();
    expect(inf.fit).toBeCloseTo(3.75, 5);
    expect(inf.artW).toBeCloseTo(1440, 5);
    expect(inf.artH).toBeCloseTo(810, 5);
    expect(inf.artL).toBe(0);
    expect(inf.artT).toBe(0);
    expect(inf.dpr).toBe(1);
    expect(inf.screenW).toBe(1440);
    expect(inf.screenH).toBe(810);
    expect(inf.islaScale).toBeCloseTo(2.7, 5);
    expect(inf.isla).toBe(desktop.islaStatus);
    // 390×844: la isla abierta (192 px lógicos) cabe con 12 px de aire por lado
    const phone = bootRegalo(Q_STILL, { vw: 390, vh: 844 });
    const pinf = phone.R.app.info();
    expect(pinf.artL).toBeLessThanOrEqual(0);
    expect(pinf.artT).toBe(0);
    expect(pinf.islaScale).toBeCloseTo((390 - 24) / 192, 5);
    expect(192 * pinf.islaScale).toBeLessThanOrEqual(390 - 24 + 1e-9);
    expect(pinf.screenW).toBeGreaterThanOrEqual(384);
    expect(pinf.escala).toBe('nitida');
  });

  it('activa la escala fina solo a pantalla completa y conserva ventana/retrato nítidos', () => {
    const full = bootRegalo(Q_STILL, { vw: 1920, vh: 1080 });
    const finf = full.R.app.info();
    expect(finf.fit).toBeCloseTo(5, 5);
    expect(finf.screenW).toBe(1920);
    expect(finf.screenH).toBe(1080);
    expect(finf.escala).toBe('fina');
    // Un fotograma completo con Scale2x×2 + remate suavizado no rompe el bucle
    full.step(1000);
    expect(full.R.app.perf().frames).toBe(1);
    expect(full.R.app.info().escala).toBe('fina');

    // Ventana 1440×810: nearest nítido de siempre
    const desk = bootRegalo(Q_STILL);
    expect(desk.R.app.info().escala).toBe('nitida');

    // Retrato alto: aunque fit > 4.5, conserva nearest nítido
    const tall = bootRegalo(Q_STILL, { vw: 500, vh: 1000 });
    expect(tall.R.app.info().fit).toBeGreaterThan(4.5);
    expect(tall.R.app.info().escala).toBe('nitida');
  });

  it('escala fina: lectura del fotograma en CPU, un solo Scale2x 768×432 y ampliación nítida ×2 antes del remate 1.25×', () => {
    const full = bootRegalo(Q_STILL, { vw: 1920, vh: 1080 });
    full.step(1000);
    expect(full.R.app.perf().frames).toBe(1);
    // El lienzo lógico 384×216 del fotograma se lee cada frame en CPU, igual que bgCanvas
    const logicos = full.calls.canvasContexts.filter(
      (c) => c.cv.width === W && c.cv.height === H && c.opts && c.opts.willReadFrequently === true,
    );
    expect(logicos.length).toBeGreaterThanOrEqual(2);
    // El único buffer intermedio con putImageData es 768×432 (una pasada Scale2x);
    // la ampliación a 1536×864 la hace un drawImage sin suavizado (vecino más cercano)
    expect(full.calls.putImageData).toContainEqual([768, 432]);
    expect(full.calls.putImageData.some(([w, h]) => w === 1536 && h === 864)).toBe(false);
    const nitida = full.calls.drawImage.filter(
      (d) => d.srcW === 768 && d.srcH === 432 && d.dw === 1536 && d.dh === 864,
    );
    expect(nitida.length).toBeGreaterThan(0);
    expect(nitida[nitida.length - 1].smoothing).toBe(false);
    // El remate final a pantalla parte de 1536×864 (1.25× a 1920×1080) con bilineal high:
    // así no se estira directamente 768×432 a 2.5× (que se veía borroso)
    const up = full.calls.drawImage.filter((d) => d.dw === 1920 && d.dh === 1080);
    expect(up.length).toBeGreaterThan(0);
    expect(up[up.length - 1].srcW).toBe(1536);
    expect(up[up.length - 1].srcH).toBe(864);
    expect(up[up.length - 1].smoothing).toBe(true);
    expect(up[up.length - 1].quality).toBe('high');
  });
});
