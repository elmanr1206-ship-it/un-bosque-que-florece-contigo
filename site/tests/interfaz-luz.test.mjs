import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(SITE, 'regalo', 'luz.js'), 'utf8');
const HTML = fs.readFileSync(path.join(SITE, 'regalo', 'index.html'), 'utf8');
const REGALO_JS = fs.readFileSync(path.join(SITE, 'regalo', 'regalo.js'), 'utf8');

function boot() {
  const sandbox = { Math, Number, Object, Array, String, isFinite };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.REGALO = {};
  const context = vm.createContext(sandbox);
  vm.runInContext(SRC, context, { filename: 'luz.js' });
  return sandbox.REGALO.luz;
}

function nightAt(h) {
  const sm = (v) => v * v * (3 - 2 * v);
  if (h >= 20.5 || h < 4.5) return 1;
  if (h >= 18.5) return sm(Math.min(1, Math.max(0, (h - 18.5) / 2)));
  if (h >= 4.5) return 1 - sm(Math.min(1, Math.max(0, (h - 4.5) / 2)));
  return 0;
}

function fakeCtx() {
  const ops = [];
  const stack = [];
  const grad = (tipo, args) => {
    const op = { tipo, args, stops: [] };
    ops.push(op);
    return {
      addColorStop(t, color) {
        op.stops.push([t, color]);
      },
    };
  };
  const ctx = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000',
    createLinearGradient(x0, y0, x1, y1) {
      return grad('linear', [x0, y0, x1, y1]);
    },
    createRadialGradient(x0, y0, r0, x1, y1, r1) {
      return grad('radial', [x0, y0, r0, x1, y1, r1]);
    },
    save() {
      stack.push({
        alpha: this.globalAlpha,
        comp: this.globalCompositeOperation,
        fill: this.fillStyle,
      });
      ops.push({ tipo: 'save' });
    },
    restore() {
      const s = stack.pop();
      if (s) {
        this.globalAlpha = s.alpha;
        this.globalCompositeOperation = s.comp;
        this.fillStyle = s.fill;
      }
      ops.push({ tipo: 'restore' });
    },
    translate(x, y) {
      ops.push({ tipo: 'translate', x, y });
    },
    scale(x, y) {
      ops.push({ tipo: 'scale', x, y });
    },
    fillRect(x, y, w, h) {
      ops.push({
        tipo: 'fillRect',
        x,
        y,
        w,
        h,
        comp: this.globalCompositeOperation,
        alpha: this.globalAlpha,
        fill: this.fillStyle,
      });
    },
  };
  return { ctx, ops, stack };
}

describe('luz.js · amanecer → día → atardecer → noche (T-20)', () => {
  it('expone pesos, filtroDia y aplicar; sin Math.random, console.log ni red', () => {
    const luz = boot();
    expect(luz).toBeTruthy();
    for (const fn of ['pesos', 'filtroDia', 'aplicar']) {
      expect(typeof luz[fn]).toBe('function');
    }
    expect(/Math\.random\s*\(/.test(SRC)).toBe(false);
    expect(/console\.log\s*\(/.test(SRC)).toBe(false);
    expect(/https?:\/\//.test(SRC)).toBe(false);
  });

  it('los pesos son continuos, valen 0 en día pleno y noche plena, y crepúsculo = 4·n·(1−n)', () => {
    const luz = boot();
    const claves = ['amanecer', 'atardecer', 'crepusculo', 'noche'];
    for (const h of [0, 3, 4, 5.5, 6.5, 8, 10, 12, 14.5, 15.5, 17, 18.5, 19.5, 20.5, 22.5, 23.9]) {
      const p = luz.pesos(h, nightAt(h));
      for (const k of claves) {
        expect(p[k]).toBeGreaterThanOrEqual(0);
        expect(p[k]).toBeLessThanOrEqual(1);
      }
      expect(p.crepusculo).toBeCloseTo(4 * p.noche * (1 - p.noche), 10);
      expect(p.noche).toBeCloseTo(nightAt(h), 10);
    }

    // día en su máximo esplendor (incluida la tarde de referencia): sin luz extra
    for (const h of [9, 10, 11, 12, 13, 14, 14.5, 15, 15.2]) {
      expect(luz.pesos(h, 0)).toEqual({ amanecer: 0, atardecer: 0, crepusculo: 0, noche: 0 });
    }
    // noche plena: solo noche
    expect(luz.pesos(22.5, 1)).toEqual({ amanecer: 0, atardecer: 0, crepusculo: 0, noche: 1 });
    expect(luz.pesos(0, 1)).toEqual({ amanecer: 0, atardecer: 0, crepusculo: 0, noche: 1 });
    // extremos con velocidad nula (sin saltos en los bordes)
    for (const h of [4, 8.8, 15.2, 20.5]) {
      const p = luz.pesos(h, 0);
      expect(p.amanecer).toBe(0);
      expect(p.atardecer).toBe(0);
    }
    // amanecer y atardecer son fases distintas y reconocibles
    const aman = luz.pesos(6.5, 0);
    const atar = luz.pesos(18.5, 0);
    expect(aman.amanecer).toBeGreaterThan(0.9);
    expect(aman.atardecer).toBe(0);
    expect(atar.atardecer).toBeGreaterThan(0.9);
    expect(atar.amanecer).toBe(0);
    expect(luz.pesos(19.5, 0.5).crepusculo).toBeCloseTo(1, 10);

    // continuidad a lo largo de las 24 h con el reloj natural: ningún salto
    let prev = null;
    const dt = 0.01;
    for (let i = 0; i <= 2400; i++) {
      const h = (i * dt) % 24;
      const p = luz.pesos(h, nightAt(h));
      if (prev) {
        for (const k of claves) expect(Math.abs(p[k] - prev[k])).toBeLessThan(0.04);
      }
      prev = p;
    }
  });

  it('filtroDia respeta el día pleno y distingue amanecer de atardecer', () => {
    const luz = boot();
    expect(luz.filtroDia(null)).toBe('');
    expect(luz.filtroDia(luz.pesos(12, 0))).toBe('');
    expect(luz.filtroDia(luz.pesos(14.5, 0))).toBe('');
    expect(luz.filtroDia(luz.pesos(22.5, 1))).toBe('');
    const amanecer = luz.filtroDia(luz.pesos(6.5, 0));
    const atardecer = luz.filtroDia(luz.pesos(18.5, 0));
    expect(amanecer).toContain('brightness(');
    expect(amanecer).toContain('saturate(');
    expect(amanecer).toContain('contrast(');
    expect(atardecer).toContain('brightness(');
    expect(atardecer).toContain('sepia(');
    expect(atardecer).toContain('hue-rotate(-');
    expect(amanecer).toContain('hue-rotate(');
    expect(amanecer).not.toBe(atardecer);
    // a media tarde el sol aún no se tiñe
    expect(luz.filtroDia(luz.pesos(15.25, 0))).toBe('');
  });

  it('aplicar pinta capas suaves de amanecer, atardecer y crepúsculo y no toca día ni noche plena', () => {
    const luz = boot();
    const W = 1440;
    const H = 810;

    for (const [h, n] of [[12, 0], [14.5, 0], [22.5, 1], [2, 1]]) {
      const f = fakeCtx();
      luz.aplicar(f.ctx, luz.pesos(h, n), { w: W, h: H });
      expect(f.ops.length).toBe(0);
    }

    const aman = fakeCtx();
    luz.aplicar(aman.ctx, luz.pesos(6.5, 0), { w: W, h: H });
    const atar = fakeCtx();
    luz.aplicar(atar.ctx, luz.pesos(18.5, 0), { w: W, h: H });
    const crep = fakeCtx();
    luz.aplicar(crep.ctx, luz.pesos(19.5, 0.5), { w: W, h: H });
    const mezcla = fakeCtx();
    luz.aplicar(mezcla.ctx, luz.pesos(18.5, 0.5), { w: W, h: H });

    for (const f of [aman, atar, crep]) {
      expect(f.ops.some((o) => o.tipo === 'linear' && o.stops.length > 1)).toBe(true);
      expect(f.ops.some((o) => o.tipo === 'radial' && o.stops.length > 1)).toBe(true);
      const rellenos = f.ops.filter((o) => o.tipo === 'fillRect');
      expect(rellenos.length).toBeGreaterThan(1);
      expect(rellenos.some((o) => o.comp === 'screen')).toBe(true);
      expect(rellenos.some((o) => o.comp === 'multiply')).toBe(true);
      for (const r of rellenos) {
        expect(r.alpha).toBeGreaterThan(0);
        expect(r.alpha).toBeLessThanOrEqual(1);
      }
      // el contexto queda restaurado tras pintar
      expect(f.stack.length).toBe(0);
      expect(f.ctx.globalAlpha).toBe(1);
      expect(f.ctx.globalCompositeOperation).toBe('source-over');
      expect(f.ctx.fillStyle).toBe('#000');
    }
    // las tres fases tienen luz distinta
    const firma = (f) =>
      JSON.stringify(
        f.ops
          .filter((o) => o.tipo === 'fillRect')
          .map((o) => ({ comp: o.comp, alpha: Number(o.alpha.toFixed(3)), stops: o.fill.stops })),
      );
    expect(firma(aman)).not.toBe(firma(atar));
    expect(firma(crep)).not.toBe(firma(atar));
    expect(firma(crep)).not.toBe(firma(aman));
    const screenSolo = atar.ops.filter((o) => o.tipo === 'fillRect' && o.comp === 'screen').reduce((s, o) => s + o.alpha, 0);
    const screenMezcla = mezcla.ops.filter((o) => o.tipo === 'fillRect' && o.comp === 'screen').reduce((s, o) => s + o.alpha, 0);
    expect(screenMezcla).toBeLessThan(screenSolo + 0.22);
    // La gradación conserva ambiente, pero limita la capa aditiva para que
    // el bosque no quede lavado cuando el salto horario cruza la fase máxima.
    for (const f of [aman, atar, crep]) {
      const rellenos = f.ops.filter((o) => o.tipo === 'fillRect');
      expect(Math.max(...rellenos.map((o) => o.alpha))).toBeLessThanOrEqual(0.2);
    }
    // todas las fases, incluso el solape, se resuelven en dos capas
    const capasAman = aman.ops.filter((o) => o.tipo === 'fillRect').length;
    const capasCrep = crep.ops.filter((o) => o.tipo === 'fillRect').length;
    expect(capasAman).toBe(2);
    expect(capasCrep).toBe(2);
    expect(mezcla.ops.filter((o) => o.tipo === 'fillRect')).toHaveLength(2);
  });

  it('aplicar es seguro en contextos sin gradientes (respaldo de tests/Safari antiguo)', () => {
    const luz = boot();
    const ctx = {
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      fillStyle: '#000',
      save() {},
      restore() {},
      fillRect() {},
    };
    expect(() => luz.aplicar(ctx, luz.pesos(6.5, 0), { w: 100, h: 50 })).not.toThrow();
    expect(() => luz.aplicar(ctx, luz.pesos(18.5, 0), { w: 100, h: 50 })).not.toThrow();
    expect(() => luz.aplicar(null, luz.pesos(18.5, 0), { w: 100, h: 50 })).not.toThrow();
    expect(() => luz.aplicar(ctx, null, { w: 100, h: 50 })).not.toThrow();
  });

  it('se cablea en index.html antes de regalo.js y el bucle la consume', () => {
    expect(HTML).toMatch(/<script\s+src="luz\.js"><\/script>/);
    expect(HTML.indexOf('src="luz.js"')).toBeGreaterThan(-1);
    expect(HTML.indexOf('src="luz.js"')).toBeLessThan(HTML.indexOf('src="regalo.js"'));
    expect(REGALO_JS).toContain('R.luz');
    expect(REGALO_JS).not.toContain('sctx.filter');
    expect(REGALO_JS).toContain('luzVista');
  });
});
