import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'regalo.js'), 'utf8');
const LUZ_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'luz.js'), 'utf8');
const W = 384;
const H = 216;

function makeCtx(log, conFiltro = false) {
  const ctx = {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000',
    clearRect() {},
    fillRect() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
    translate() {},
    scale() {},
    drawImage(src, dx, dy, dw, dh) {
      if (log) {
        log.drawImage.push({
          srcId: (src && src.id) || null,
          srcW: src && src.width,
          srcH: src && src.height,
          dx,
          dy,
          dw,
          dh,
          smoothing: !!this.imageSmoothingEnabled,
          quality: this.imageSmoothingQuality || null,
          alpha: this.globalAlpha,
          filter: typeof this.filter === 'string' && this.filter !== 'none' ? this.filter : null,
        });
      }
    },
    save() {
      if (!this._stack) this._stack = [];
      this._stack.push({
        alpha: this.globalAlpha,
        comp: this.globalCompositeOperation,
        fill: this.fillStyle,
        filter: this.filter,
      });
    },
    restore() {
      const s = this._stack && this._stack.pop();
      if (!s) return;
      this.globalAlpha = s.alpha;
      this.globalCompositeOperation = s.comp;
      this.fillStyle = s.fill;
      if (conFiltro) this.filter = s.filter;
    },
    getImageData(x, y, w, h) {
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData(img) {
      if (log) log.putImageData.push([img.width, img.height]);
    },
  };
  if (conFiltro) ctx.filter = 'none';
  return ctx;
}

function bootRegalo(query = '', { reduce = false, vw = 1440, vh = 810, conFondos = false, filtro = false } = {}) {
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
      return makeCtx(calls, filtro);
    },
  };
  const fondoImg = conFondos ? { id: 'fondo', complete: true, naturalWidth: 2688, naturalHeight: 1512, addEventListener() {} } : null;
  const fondoNocheImg = conFondos
    ? { id: 'fondo-noche', complete: true, naturalWidth: 2688, naturalHeight: 1512, addEventListener() {} }
    : null;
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
      if (id === 'fondo') return fondoImg;
      if (id === 'fondo-noche') return fondoNocheImg;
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
  const nightAtMock = (h) => {
    const sm = (v) => v * v * (3 - 2 * v);
    if (h >= 20.5 || h < 4.5) return 1;
    if (h >= 18.5) return sm(Math.min(1, Math.max(0, (h - 18.5) / 2)));
    if (h >= 4.5) return 1 - sm(Math.min(1, Math.max(0, (h - 4.5) / 2)));
    return 0;
  };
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
      if (opts.hour != null) {
        snap.hour = ((opts.hour % 24) + 24) % 24;
        snap.night = nightAtMock(snap.hour);
      }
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
    nightAt: nightAtMock,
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
  vm.runInContext(LUZ_SRC, context, { filename: 'luz.js' });
  vm.runInContext(REGALO_SRC, context, { filename: 'regalo.js' });

  function step(now) {
    clock.now = Math.max(clock.now, now);
    const pending = [...rafQueue.entries()];
    rafQueue.clear();
    for (const [, cb] of pending) cb(now);
  }

  return { sandbox, R: sandbox.REGALO, calls, clock, step, rafQueue, cancelled, velo, screenCv, islaStatus, snap };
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

  it('T-20: un salto de hora hace un crepúsculo suave de ida y vuelta (sin saltar en un fotograma)', () => {
    const { R, snap, step } = bootRegalo('?fade=0&hora=14&epoca=brisa&clima=despejado');
    let now = 1000;
    const avanzar = (ms) => {
      now += ms;
      step(now);
    };
    avanzar(50);
    avanzar(50);
    expect(R.app.state.nightVista).toBe(0);

    // la brújula salta de tarde a noche: la noche visible arranca desde 0
    snap.hour = 22;
    snap.night = 1;
    avanzar(50);
    const inicio = R.app.state.nightVista;
    const horaInicio = R.app.state.hourVista;
    expect(inicio).toBeGreaterThanOrEqual(0);
    expect(inicio).toBeLessThan(0.05);
    // la hora visible tampoco salta: acompaña el fundido
    expect(horaInicio).toBeLessThan(15);

    // monótona, con pasos acotados y a medio camino a los 3 s (no es un
    // fundido de un fotograma ni tiene mesetas)
    const muestras = [inicio];
    for (let i = 0; i < 60; i++) {
      avanzar(50);
      muestras.push(R.app.state.nightVista);
    }
    expect(muestras[59]).toBeGreaterThan(0.25);
    expect(muestras[59]).toBeLessThan(0.85);
    for (let i = 1; i < muestras.length; i++) {
      const paso = muestras[i] - muestras[i - 1];
      expect(paso).toBeGreaterThanOrEqual(-1e-9);
      expect(paso).toBeLessThan(0.02); // la curva nunca avanza a tirones
    }

    // a los 6 s exactos el fundido ya llegó a noche plena y hora destino,
    // sin cola posterior ni salto de asentamiento
    for (let i = 0; i < 59; i++) avanzar(50);
    expect(R.app.state.nightVista).toBe(1);
    expect(R.app.state.hourVista).toBeCloseTo(22, 6);
    avanzar(500);
    expect(R.app.state.nightVista).toBe(1);

    // regreso a tarde: también suave, sin caer a 0 en un fotograma
    snap.hour = 14;
    snap.night = 0;
    avanzar(50);
    expect(R.app.state.nightVista).toBeGreaterThan(0.9);
    for (let i = 0; i < 60; i++) avanzar(50);
    expect(R.app.state.nightVista).toBeGreaterThan(0.1);
    expect(R.app.state.nightVista).toBeLessThan(0.9);
    for (let i = 0; i < 60; i++) avanzar(50);
    expect(R.app.state.nightVista).toBe(0);
    expect(R.app.state.hourVista).toBeCloseTo(14, 6);
  });

  it('T-20: la foto nocturna se funde con opacity() y cae a globalAlpha si el lienzo no tiene filtros', () => {
    // con filtros de canvas (Chrome/Firefox/Safari 18+): la noche entra con opacity()
    const { R, calls, step } = bootRegalo('?still=1&fade=0&hora=19.5&epoca=brisa&clima=despejado', {
      conFondos: true,
      filtro: true,
    });
    step(1000);
    step(1050);
    expect(R.app.state.nightVista).toBeCloseTo(0.5, 3);
    const noche = calls.drawImage.filter((d) => d.srcId === 'fondo-noche');
    expect(noche.length).toBeGreaterThan(0);
    const fundido = noche.filter((d) => d.filter === 'opacity(0.5000)');
    expect(fundido.length).toBeGreaterThan(0);
    expect(fundido[fundido.length - 1].alpha).toBe(1);
    expect(calls.drawImage.filter((d) => d.srcId === 'fondo' && d.alpha === 1).length).toBeGreaterThan(0);

    // de noche plena la foto se dibuja directa, sin filtro ni alfa
    const plena = bootRegalo('?still=1&fade=0&hora=22.5&epoca=brisa&clima=despejado', {
      conFondos: true,
      filtro: true,
    });
    plena.step(1000);
    plena.step(1050);
    const directa = plena.calls.drawImage.filter((d) => d.srcId === 'fondo-noche');
    expect(directa.length).toBeGreaterThan(0);
    expect(directa.every((d) => d.filter === null && d.alpha === 1)).toBe(true);

    // sin filtros de canvas (Safari < 18): respaldo con globalAlpha
    const respaldo = bootRegalo('?still=1&fade=0&hora=19.5&epoca=brisa&clima=despejado', { conFondos: true });
    respaldo.step(1000);
    respaldo.step(1050);
    const nocheR = respaldo.calls.drawImage.filter((d) => d.srcId === 'fondo-noche');
    expect(nocheR.length).toBeGreaterThan(0);
    expect(nocheR.some((d) => Math.abs(d.alpha - 0.5) < 0.002 && d.filter === null)).toBe(true);
  });

  it('T-20: el crepúsculo natural sigue la curva continua del reloj (sin escalón de media hora)', () => {
    const { R, snap, step } = bootRegalo('?fade=0&hora=19.5&epoca=brisa&clima=despejado');
    let now = 1000;
    const avanzar = (ms) => {
      now += ms;
      step(now);
    };
    avanzar(50);
    expect(R.app.state.nightVista).toBeCloseTo(0.5, 1);
    // el reloj avanza despacio (0.1 h): la noche visible acompaña sin saltar
    snap.hour = 19.6;
    snap.night = 0.57475; // nightAt(19.6): smoothstep de (19.6-18.5)/2
    expect(snap.night).toBeGreaterThan(0.55);
    avanzar(50);
    expect(R.app.state.nightVista).toBeGreaterThan(0.5);
    expect(R.app.state.nightVista).toBeLessThan(0.6);
  });

  it('T-20: un salto que cruza medianoche rodea por el camino corto y la noche se desvanece sin golpe', () => {
    const { R, snap, step } = bootRegalo('?fade=0&hora=22&epoca=brisa&clima=despejado');
    let now = 1000;
    const avanzar = (ms) => {
      now += ms;
      step(now);
    };
    avanzar(50);
    avanzar(50);
    expect(R.app.state.nightVista).toBe(1);

    // 22 → 6.5 cruza la medianoche de forma natural (22 → 0 → 6.5)
    snap.hour = 6.5;
    snap.night = 0;
    avanzar(50);
    expect(R.app.state.nightVista).toBeGreaterThan(0.95);
    expect(R.app.state.hourVista).toBeGreaterThan(21.5);

    const horas = [R.app.state.hourVista];
    const noches = [R.app.state.nightVista];
    for (let i = 0; i < 60; i++) {
      avanzar(50);
      horas.push(R.app.state.hourVista);
      noches.push(R.app.state.nightVista);
    }
    // a mitad del fundido (3 s) la hora va por la madrugada, no por el día
    expect(horas[horas.length - 1]).toBeGreaterThan(1.5);
    expect(horas[horas.length - 1]).toBeLessThan(3.5);
    for (let i = 1; i < horas.length; i++) {
      let d = horas[i] - horas[i - 1];
      if (d < -12) d += 24;
      if (d > 12) d -= 24;
      expect(d).toBeGreaterThanOrEqual(-1e-6);
    }
    for (let i = 1; i < noches.length; i++) expect(noches[i]).toBeLessThanOrEqual(noches[i - 1] + 1e-9);

    for (let i = 0; i < 90; i++) avanzar(50);
    expect(R.app.state.hourVista).toBeCloseTo(6.5, 6);
    expect(R.app.state.nightVista).toBe(0);
  });

  it('T-20: cambiar de hora a mitad del fundido retoma desde lo visible sin saltos', () => {
    const { R, snap, step } = bootRegalo('?fade=0&hora=14&epoca=brisa&clima=despejado');
    let now = 1000;
    const avanzar = (ms) => {
      now += ms;
      step(now);
    };
    avanzar(50);
    avanzar(50);
    snap.hour = 22;
    snap.night = 1;
    for (let i = 0; i < 60; i++) avanzar(50);
    const nvMedio = R.app.state.nightVista;
    const hvMedia = R.app.state.hourVista;
    expect(nvMedio).toBeGreaterThan(0.25);
    expect(nvMedio).toBeLessThan(0.85);

    // el usuario pulsa de nuevo "tarde" a mitad del crepúsculo
    snap.hour = 14;
    snap.night = 0;
    avanzar(50);
    expect(R.app.state.nightVista).toBeGreaterThan(nvMedio - 0.12);
    expect(R.app.state.nightVista).toBeLessThanOrEqual(nvMedio + 0.02);
    expect(Math.abs(R.app.state.hourVista - hvMedia)).toBeLessThan(0.5);

    for (let i = 0; i < 140; i++) avanzar(50);
    expect(R.app.state.nightVista).toBe(0);
    expect(R.app.state.hourVista).toBeCloseTo(14, 6);
  });

  it('T-20: luz natural por hora tiñe amanecer/atardecer y deja intactos día pleno y noche plena', () => {
    const amanecer = bootRegalo('?still=1&fade=0&hora=6.5&epoca=brisa&clima=despejado', {
      conFondos: true,
      filtro: true,
    });
    amanecer.step(1000);
    amanecer.step(1050);
    const lAman = amanecer.R.app.state.luz;
    expect(lAman.amanecer).toBeGreaterThan(0.9);
    expect(lAman.atardecer).toBe(0);
    expect(lAman.crepusculo).toBe(0);
    const fondoAman = amanecer.calls.drawImage.filter((d) => d.srcId === 'fondo');
    expect(fondoAman.length).toBeGreaterThan(0);
    expect(fondoAman[fondoAman.length - 1].filter).toContain('brightness(');
    expect(amanecer.calls.drawImage.filter((d) => d.srcId === 'fondo-noche').length).toBe(0);

    // tarde 14.5: el día de referencia queda sin filtro ni capa de luz
    const tarde = bootRegalo('?still=1&fade=0&hora=14.5&epoca=brisa&clima=despejado', {
      conFondos: true,
      filtro: true,
    });
    tarde.step(1000);
    tarde.step(1050);
    expect(tarde.R.app.state.luz).toEqual({ amanecer: 0, atardecer: 0, crepusculo: 0, noche: 0 });
    const fondoTarde = tarde.calls.drawImage.filter((d) => d.srcId === 'fondo');
    expect(fondoTarde.length).toBeGreaterThan(0);
    expect(fondoTarde.every((d) => d.filter === null)).toBe(true);

    // atardecer 18.5: luz dorada, aún sin foto nocturna
    const atardecer = bootRegalo('?still=1&fade=0&hora=18.5&epoca=brisa&clima=despejado', {
      conFondos: true,
      filtro: true,
    });
    atardecer.step(1000);
    atardecer.step(1050);
    const lAtar = atardecer.R.app.state.luz;
    expect(lAtar.atardecer).toBeGreaterThan(0.9);
    expect(lAtar.amanecer).toBe(0);
    expect(lAtar.noche).toBe(0);
    const fondoAtar = atardecer.calls.drawImage.filter((d) => d.srcId === 'fondo');
    expect(fondoAtar.length).toBeGreaterThan(0);
    expect(fondoAtar[fondoAtar.length - 1].filter).toContain('sepia(');
    expect(atardecer.calls.drawImage.filter((d) => d.srcId === 'fondo-noche').length).toBe(0);

    // noche plena 22.5: solo la foto nocturna directa, sin filtros ni luz extra
    const noche = bootRegalo('?still=1&fade=0&hora=22.5&epoca=brisa&clima=despejado', {
      conFondos: true,
      filtro: true,
    });
    noche.step(1000);
    noche.step(1050);
    expect(noche.R.app.state.luz).toEqual({ amanecer: 0, atardecer: 0, crepusculo: 0, noche: 1 });
    const noches = noche.calls.drawImage.filter((d) => d.srcId === 'fondo-noche');
    expect(noches.length).toBeGreaterThan(0);
    expect(noches.every((d) => d.filter === null && d.alpha === 1)).toBe(true);
    expect(noche.calls.drawImage.filter((d) => d.srcId === 'fondo').length).toBe(0);
  });

  it('T-20: a media tarde del crepúsculo el filtro diurno no se mezcla con opacity() de la noche', () => {
    const { R, calls, step } = bootRegalo('?still=1&fade=0&hora=19.5&epoca=brisa&clima=despejado', {
      conFondos: true,
      filtro: true,
    });
    step(1000);
    step(1050);
    const l = R.app.state.luz;
    expect(l.crepusculo).toBeCloseTo(1, 3);
    expect(l.atardecer).toBeGreaterThan(0.5);
    expect(l.noche).toBeCloseTo(0.5, 3);
    const fondo = calls.drawImage.filter((d) => d.srcId === 'fondo');
    expect(fondo.length).toBeGreaterThan(0);
    expect(fondo[fondo.length - 1].filter).toContain('sepia(');
    const noche = calls.drawImage.filter((d) => d.srcId === 'fondo-noche');
    expect(noche.length).toBeGreaterThan(0);
    expect(noche[noche.length - 1].filter).toBe('opacity(0.5000)');
  });

  it('T-20: un salto de hora recorre atardecer y crepúsculo con luz continua, sin saltos', () => {
    const { R, snap, step } = bootRegalo('?fade=0&hora=14&epoca=brisa&clima=despejado', {
      conFondos: true,
      filtro: true,
    });
    let now = 1000;
    const avanzar = (ms) => {
      now += ms;
      step(now);
    };
    avanzar(50);
    avanzar(50);
    expect(R.app.state.luz.atardecer).toBe(0);

    snap.hour = 22;
    snap.night = 1;
    avanzar(50);
    let prev = R.app.state.luz;
    let maxAtar = 0;
    let maxCrep = 0;
    for (let i = 0; i < 120; i++) {
      avanzar(50);
      const l = R.app.state.luz;
      for (const k of ['amanecer', 'atardecer', 'crepusculo', 'noche']) {
        // en un salto de 8 h repartido en 6 s la campana del atardecer es la
        // que más cambia por fotograma (~0.12); nunca hay un salto de golpe
        expect(Math.abs(l[k] - prev[k])).toBeLessThan(0.13);
      }
      maxAtar = Math.max(maxAtar, l.atardecer);
      maxCrep = Math.max(maxCrep, l.crepusculo);
      prev = l;
    }
    // el salto atraviesa el atardecer y el crepúsculo antes de llegar a noche
    expect(maxAtar).toBeGreaterThan(0.5);
    expect(maxCrep).toBeGreaterThan(0.5);
    expect(R.app.state.luz).toEqual({ amanecer: 0, atardecer: 0, crepusculo: 0, noche: 1 });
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
