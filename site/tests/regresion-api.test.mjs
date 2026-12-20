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
    save() {
      log.transformOps.push('save');
    },
    restore() {
      log.transformOps.push('restore');
    },
    translate(x, y) {
      log.transformOps.push(['translate', x, y]);
      if (log.orden) log.orden.push('translate');
    },
    scale(x, y) {
      log.transformOps.push(['scale', x, y]);
      if (log.orden) log.orden.push('scale');
    },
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
    brujulaDown: [],
    paletasInit: 0,
    canvasContexts: [],
    drawImage: [],
    putImageData: [],
    transformOps: [],
    orden: [],
    caminoInit: [],
    caminoUpdate: [],
    caminoDraw: [],
    caminoDown: [],
    caminoMove: [],
    caminoUp: [],
    caminoCancel: 0,
    caminoLeave: 0,
    vidaDown: [],
    vidaMove: [],
    vidaLeave: 0,
  };
  let caminoDownResult = false;
  let caminoCam = { x: 192, y: 108, zoom: 1, activa: false };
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
      calls.orden.push('vida');
    },
    pointerMove(x, y) {
      calls.vidaMove.push([x, y]);
    },
    pointerLeave() {
      calls.vidaLeave++;
    },
    pointerDown(x, y) {
      calls.vidaDown.push([x, y]);
    },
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
    pointerDown(x, y, tipo) {
      calls.brujulaDown.push([x, y, tipo]);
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

  const camino = {
    init(opts) {
      calls.caminoInit.push(opts);
    },
    update(dt, dtReal, t, s, ptr) {
      calls.caminoUpdate.push({ dt, dtReal, t, snap: s, ptr: ptr ? { x: ptr.x, y: ptr.y, inside: ptr.inside, type: ptr.type } : null });
    },
    draw() {
      calls.caminoDraw.push(calls.vidaDraw);
    },
    pointerDown(x, y, tipo) {
      calls.caminoDown.push([x, y, tipo]);
      return caminoDownResult;
    },
    pointerMove(x, y) {
      calls.caminoMove.push([x, y]);
    },
    pointerUp(x, y) {
      calls.caminoUp.push([x, y]);
    },
    pointerCancel() {
      calls.caminoCancel++;
    },
    pointerLeave() {
      calls.caminoLeave++;
    },
    state() {
      return { etapa: 0 };
    },
    openLetter() {
      return false;
    },
    closeLetter() {
      return false;
    },
    camera() {
      return caminoCam;
    },
  };

  const bosque = {
    bg: {},
    render(fctx, t, still) {
      calls.render.push({ t, still });
      calls.orden.push('render');
      clock.now += 2;
    },
  };

  const ambiente = {
    start() {},
    update(dt, s) {
      calls.ambienteUpdate.push({ dt, snap: s });
    },
    sfx() {
      return false;
    },
    setDuck() {
      return 1;
    },
  };

  const windowListeners = {};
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
    addEventListener(type, fn) {
      (windowListeners[type] || (windowListeners[type] = [])).push(fn);
    },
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
    REGALO: { paletas, mundo, vida, brujula, isla, bosque, ambiente, camino },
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

  function fire(type, ev) {
    for (const fn of [...(windowListeners[type] || [])]) fn(ev);
  }

  function setCaminoDown(result) {
    caminoDownResult = result;
  }

  function setCaminoCam(cam) {
    caminoCam = cam;
  }

  return {
    sandbox,
    R: sandbox.REGALO,
    calls,
    clock,
    step,
    fire,
    rafQueue,
    cancelled,
    velo,
    screenCv,
    islaStatus,
    setCaminoDown,
    setCaminoCam,
  };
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

describe('regalo.js · T-19 El camino de los girasoles (cableado)', () => {
  const client = (lx, ly) => ({ cx: lx * 3.75, cy: ly * 3.75 });

  it('lee ?camino=<0..5> y ?carta=1 con valores por defecto seguros', () => {
    const def = bootRegalo(Q_STILL);
    expect(def.R.app.cfg.camino).toBe(0);
    expect(def.R.app.cfg.carta).toBe(false);

    const c3 = bootRegalo('?still=1&fade=0&camino=3&carta=1');
    expect(c3.R.app.cfg.camino).toBe(3);
    expect(c3.R.app.cfg.carta).toBe(true);

    const hi = bootRegalo('?still=1&fade=0&camino=9');
    expect(hi.R.app.cfg.camino).toBe(5);
    const lo = bootRegalo('?still=1&fade=0&camino=-4');
    expect(lo.R.app.cfg.camino).toBe(0);
    const bad = bootRegalo('?still=1&fade=0&camino=abc');
    expect(bad.R.app.cfg.camino).toBe(0);
    expect(bad.R.app.cfg.carta).toBe(false);
  });

  it('inicializa camino con cfg e isla, lo expone en app/info y lo alimenta en cada fotograma', () => {
    const { R, calls, step } = bootRegalo(Q_STILL);
    expect(calls.caminoInit.length).toBe(1);
    expect(calls.caminoInit[0].cfg).toBe(R.app.cfg);
    expect(calls.caminoInit[0].isla).toBe(R.app.isla);
    expect(R.app.camino).toBe(R.camino);
    expect(R.app.info().camino).toEqual({ x: 192, y: 108, zoom: 1, activa: false });

    for (const now of [1000, 1050, 1100]) step(now);
    expect(calls.caminoUpdate.length).toBe(3);
    expect(calls.caminoDraw.length).toBe(3);
    for (const u of calls.caminoUpdate) {
      expect(u.dt).toBe(0);
      expect(u.dtReal).toBeGreaterThan(0);
      expect(u.t).toBe(4.2);
      expect(u.snap).toHaveProperty('wind');
      expect(u.ptr).toHaveProperty('inside');
    }
    // se dibuja después de vida y antes que la brújula (que no se mueve con la cámara)
    expect(calls.caminoDraw).toEqual([1, 2, 3]);
    expect(calls.brujulaDraw).toBe(3);
    const iVida = calls.orden.lastIndexOf('vida');
    const iRender = calls.orden.lastIndexOf('render');
    expect(iVida).toBeGreaterThan(iRender);
  });

  it('en modo vivo el bucle pasa dt real a camino y la cámara activa envuelve la escena', () => {
    const { R, calls, step, setCaminoCam } = bootRegalo('?fade=0&hora=14&epoca=brisa&clima=despejado');
    step(1000);
    step(1050);
    expect(calls.caminoUpdate[1].dt).toBeGreaterThan(0);
    expect(calls.caminoUpdate[1].dt).toBeCloseTo(0.05, 5);
    expect(calls.caminoDraw.length).toBe(2);

    // en reposo no hay transformación de cámara
    expect(calls.transformOps).not.toContain('save');

    setCaminoCam({ x: 250, y: 140, zoom: 1.5, activa: true });
    expect(R.app.info().camino.activa).toBe(true);
    calls.transformOps.length = 0;
    step(1100);
    expect(calls.transformOps).toEqual([
      'save',
      ['translate', 192, 108],
      ['scale', 1.5, 1.5],
      ['translate', -250, -140],
      'restore',
    ]);
    expect(calls.caminoDraw.length).toBe(3);

    // al volver la cámara a reposo desaparece la transformación
    setCaminoCam({ x: 192, y: 108, zoom: 1, activa: false });
    calls.transformOps.length = 0;
    step(1150);
    expect(calls.transformOps).toEqual([]);
  });

  it('cede los gestos a camino sin quitar brújula ni vida; el sobre/ la carta consumen en exclusiva', () => {
    const { calls, step, fire, setCaminoDown } = bootRegalo('?still=1&fade=0&hora=14&epoca=brisa&clima=despejado');
    step(1000);
    const p = client(60, 90);
    const down = (extra = {}) => {
      let prevented = 0;
      fire('pointerdown', {
        clientX: p.cx,
        clientY: p.cy,
        pointerType: 'mouse',
        target: null,
        cancelable: true,
        preventDefault() {
          prevented++;
        },
        ...extra,
      });
      return prevented;
    };

    // gesto normal: camino lo recibe y la brújula/vida siguen recibiendo el clic
    setCaminoDown(true);
    expect(down()).toBe(0);
    expect(calls.caminoDown[0]).toEqual([60, 90, 'mouse']);
    expect(calls.brujulaDown[0]).toEqual([60, 90, 'mouse']);
    expect(calls.vidaDown[0]).toEqual([60, 90]);

    // mover y soltar también llegan a camino
    fire('pointermove', { clientX: client(72, 95).cx, clientY: client(72, 95).cy, pointerType: 'mouse' });
    expect(calls.caminoMove[calls.caminoMove.length - 1]).toEqual([72, 95]);
    expect(calls.vidaMove[calls.vidaMove.length - 1]).toEqual([72, 95]);
    fire('pointerup', { clientX: p.cx, clientY: p.cy, pointerType: 'mouse', target: null });
    expect(calls.caminoUp[calls.caminoUp.length - 1]).toEqual([60, 90]);

    // cancelar/abandonar el puntero se avisa a camino
    fire('pointercancel', {});
    expect(calls.caminoCancel).toBe(1);
    fire('blur', {});
    expect(calls.caminoLeave).toBeGreaterThanOrEqual(1);

    // si camino abre la carta (retorno 'carta'), se consume en exclusiva
    setCaminoDown('carta');
    const nDown = calls.brujulaDown.length;
    const nVida = calls.vidaDown.length;
    expect(down()).toBe(1);
    expect(calls.caminoDown[calls.caminoDown.length - 1]).toEqual([60, 90, 'mouse']);
    expect(calls.brujulaDown.length).toBe(nDown);
    expect(calls.vidaDown.length).toBe(nVida);
  });
});
