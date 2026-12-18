import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO = path.join(SITE, 'regalo');

function makeCtx(canvas) {
  const calls = [];
  return {
    canvas,
    fillStyle: '#000',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    calls,
    createImageData(w, h) {
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData(img, dx, dy) {
      canvas._img = { width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) };
      calls.push(['putImageData', dx, dy]);
    },
    getImageData(x, y, w, h) {
      if (canvas._img && w === canvas._img.width && h === canvas._img.height) {
        return { width: w, height: h, data: new Uint8ClampedArray(canvas._img.data) };
      }
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    drawImage() {},
    fillRect() {},
  };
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

let sandbox;
let M;
let P;

beforeAll(() => {
  sandbox = loadScripts(['paletas.js', 'mundo.js']);
  M = sandbox.window.REGALO.mundo;
  P = sandbox.window.REGALO.paletas;
});

function boot(opts) {
  M.init(opts);
  M.update(0);
  return M.snapshot();
}

const DAY = { hour: 14, epoch: 'brisa', weather: 'despejado', bias: 'neutro', still: true };

describe('escena · mundo (reloj, épocas, clima y temperatura)', () => {
  it('expone la API y las tablas de épocas y climas', () => {
    expect(M.EPOCHS).toEqual(['seca', 'brisa', 'lluvia', 'remanso']);
    expect(M.WEATHERS).toEqual(['despejado', 'llovizna', 'aguacero', 'niebla', 'rafaga']);
    expect(M.DEFAULT_WEATHER).toEqual({
      seca: 'despejado',
      brisa: 'despejado',
      lluvia: 'llovizna',
      remanso: 'despejado',
    });
    for (const fn of ['init', 'update', 'snapshot', 'setHour', 'setEpoch', 'setWeather', 'pin', 'setHover', 'setBias', 'current', 'epochForMonth']) {
      expect(typeof M[fn], fn).toBe('function');
    }
  });

  it('epochForMonth reparte las épocas a lo largo del año', () => {
    const expected = ['seca', 'seca', 'seca', 'lluvia', 'lluvia', 'brisa', 'brisa', 'brisa', 'lluvia', 'lluvia', 'lluvia', 'seca'];
    for (let m = 0; m < 12; m++) {
      expect(M.epochForMonth(m), `mes ${m}`).toBe(expected[m]);
    }
  });

  it('init fija hora, época, clima y sesgo; el clima por defecto depende de la época', () => {
    const s = boot(DAY);
    expect(s.hour).toBe(14);
    expect(s.epoch).toBe('brisa');
    expect(s.weather).toBe('despejado');
    expect(s.bias).toBe('neutro');
    expect(s.speed).toBe(1);
    expect(s.dayPart).toBe('tarde');
    expect(s.night).toBe(0);
    expect(s.rain).toBe(0);
    expect(s.fog).toBe(0);
    expect(s.wind).toBe(1);
    expect(M.current().hour).toBe(14);

    expect(boot({ hour: 14, epoch: 'lluvia', still: true }).weather).toBe('llovizna');
    expect(boot({ hour: 14, epoch: 'remanso', still: true }).weather).toBe('despejado');
    expect(boot({ hour: 14, epoch: 'seca', bias: 'nino', still: true }).bias).toBe('nino');
    expect(boot({ hour: 14, bias: 'desconocido', still: true }).bias).toBe('neutro');
  });

  it('temperatureAt refleja día, noche, lluvia y niebla', () => {
    const clearDay = boot(DAY);
    expect(clearDay.temperature).toBe(24);

    const clearNight = boot({ ...DAY, hour: 0 });
    expect(clearNight.night).toBe(1);
    expect(clearNight.temperature).toBe(19);

    M.init({ ...DAY, hour: 14, weather: 'aguacero' });
    M.update(10);
    const rain = M.snapshot();
    expect(rain.weather).toBe('aguacero');
    expect(rain.rain).toBeCloseTo(1, 5);
    expect(rain.temperature).toBe(21);
    expect(rain.temperature).toBeLessThan(clearDay.temperature);

    M.init({ ...DAY, hour: 14, weather: 'niebla' });
    M.update(10);
    const fog = M.snapshot();
    expect(fog.weather).toBe('niebla');
    expect(fog.fog).toBeCloseTo(1, 5);
    expect(fog.rain).toBe(0);
    expect(fog.wind).toBeLessThan(1);
    expect(fog.temperature).toBe(23);
    expect(fog.temperature).toBeLessThan(clearDay.temperature);
    expect(fog.temperature).toBeGreaterThan(rain.temperature);
  });

  it('setHour envuelve la hora y rechaza valores no finitos', () => {
    boot({ ...DAY, hour: 14 });
    M.setHour(15);
    expect(M.snapshot().hour).toBe(15);
    M.setHour(-1);
    expect(M.snapshot().hour).toBe(23);
    M.setHour(24);
    expect(M.snapshot().hour).toBe(0);
    M.setHour(25.5);
    expect(M.snapshot().hour).toBeCloseTo(1.5, 9);
    M.setHour(NaN);
    M.setHour(Infinity);
    expect(M.snapshot().hour).toBeCloseTo(1.5, 9);
  });

  it('setEpoch y setWeather validan y reinician el estado asociado', () => {
    boot(DAY);
    M.setEpoch('lluvia');
    let s = M.snapshot();
    expect(s.epoch).toBe('lluvia');
    expect(s.weather).toBe('llovizna');
    expect(s.epochT).toBe(0);
    expect(M.current().weights).toEqual({ seca: 0, brisa: 0, lluvia: 1, remanso: 0 });

    M.setEpoch('inventada');
    s = M.snapshot();
    expect(s.epoch).toBe('lluvia');

    M.setWeather('rafaga');
    s = M.snapshot();
    expect(s.weather).toBe('rafaga');
    expect(s.weatherT).toBe(0);

    M.setWeather('inventado');
    expect(M.snapshot().weather).toBe('rafaga');
  });

  it('still y pin congelan la hora; sin ellos update(dt) avanza según daySeconds', () => {
    M.init({ hour: 14, epoch: 'brisa', weather: 'despejado', bias: 'neutro', still: true });
    M.update(45);
    expect(M.snapshot().hour).toBe(14);

    M.init({ hour: 14, epoch: 'brisa', weather: 'despejado', bias: 'neutro' });
    M.pin(true);
    M.update(45);
    expect(M.snapshot().hour).toBe(14);
    M.pin(false);
    M.update(45);
    expect(M.snapshot().hour).toBeCloseTo(16.4, 9);

    // dayMinutes personalizado: 1 min = 60 s por día
    M.init({ hour: 0, epoch: 'brisa', weather: 'despejado', bias: 'neutro', dayMinutes: 1 });
    M.update(2.5);
    expect(M.snapshot().hour).toBeCloseTo(1, 9);
  });

  it('reduced reduce la velocidad a 0 y hover acelera el reloj con o sin reduced', () => {
    M.init({ hour: 14, epoch: 'brisa', weather: 'despejado', bias: 'neutro', reduced: true });
    M.update(45);
    let s = M.snapshot();
    expect(s.speed).toBe(0);
    expect(s.hour).toBe(14);

    M.setHover(true);
    s = M.snapshot();
    expect(s.speed).toBe(4);
    M.update(45);
    expect(M.snapshot().hour).toBeCloseTo(23.6, 9);

    M.pin(true);
    expect(M.snapshot().speed).toBe(0);

    M.init({ hour: 14, epoch: 'brisa', weather: 'despejado', bias: 'neutro' });
    M.setHover(true);
    expect(M.snapshot().speed).toBe(8);
    M.update(45);
    expect(M.snapshot().hour).toBeCloseTo(9.2, 9);
  });

  it('el sesgo cambia la duración de época y setBias solo acepta valores conocidos', () => {
    expect(boot({ ...DAY, epoch: 'seca', bias: 'nino' }).epochDur).toBe(660);
    expect(boot({ ...DAY, epoch: 'seca', bias: 'nina' }).epochDur).toBe(300);
    expect(boot({ ...DAY, epoch: 'seca', bias: 'neutro' }).epochDur).toBe(450);

    boot(DAY);
    M.setBias('nina');
    expect(M.snapshot().bias).toBe('nina');
    M.setBias('otro');
    expect(M.snapshot().bias).toBe('nina');
    expect(M.snapshot().epochDur).toBe(420);
  });

  it('snapshot expone astro, hourStep, dayPart y night coherentes con paletas', () => {
    for (const [hour, part] of [
      [6, 'amanecer'],
      [12, 'tarde'],
      [19, 'atardecer'],
      [23, 'noche'],
    ]) {
      const s = boot({ ...DAY, hour });
      expect(s.dayPart, `hora ${hour}`).toBe(part);
      expect(s.hourStep).toBe(Math.floor(hour));
      expect(s.hourStep).toBe(P.hourStep(hour));
      expect(s.astro).toEqual(P.astroPos(hour));
    }
    expect(boot({ ...DAY, hour: 23 }).night).toBe(1);
    expect(boot({ ...DAY, hour: 12 }).night).toBe(0);
    expect(boot({ ...DAY, hour: 19.5 }).night).toBeCloseTo(0.5, 9);
  });

  it('el arcoíris solo surge en remanso con llovizna de día', () => {
    M.init({ hour: 10, epoch: 'remanso', weather: 'llovizna', still: true });
    M.update(10);
    const s = M.snapshot();
    expect(s.rain).toBeCloseTo(0.34, 5);
    expect(s.rainbow).toBeGreaterThan(0.5);
    expect(s.rainbow).toBeLessThan(0.8);
    expect(s.temperature).toBe(22);

    M.init({ hour: 10, epoch: 'remanso', weather: 'despejado', still: true });
    M.update(10);
    expect(M.snapshot().rainbow).toBe(0);

    M.init({ hour: 22, epoch: 'remanso', weather: 'llovizna', still: true });
    M.update(10);
    expect(M.snapshot().rainbow).toBe(0);
  });

  it('la aleatoriedad de mundo.js queda acotada a rand y pickWeather', () => {
    const src = fs.readFileSync(path.join(REGALO, 'mundo.js'), 'utf8');
    const hits = src.match(/Math\.random\s*\(/g) || [];
    expect(hits.length).toBe(2);
    expect(src).toMatch(/function rand\(a, b\) \{\s*return a \+ Math\.random\(\) \* \(b - a\);/);
    expect(src).toMatch(/function pickWeather\(\) \{[\s\S]*?Math\.random\(\)[\s\S]*?\n  \}/);
  });
});
