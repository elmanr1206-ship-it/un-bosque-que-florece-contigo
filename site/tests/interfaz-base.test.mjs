import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(SITE, 'regalo', 'base-nueva.js'), 'utf8');

function fakeBg() {
  const rec = { w: 0, h: 0, put: 0, data: null };
  const bg = {
    getContext() {
      return {
        createImageData(w, h) {
          rec.w = w;
          rec.h = h;
          rec.data = new Uint8ClampedArray(w * h * 4);
          return { width: w, height: h, data: rec.data };
        },
        putImageData() {
          rec.put++;
        },
      };
    },
  };
  return { bg, rec };
}

function boot(withBosque) {
  const sandbox = { atob, Uint8Array, Uint8ClampedArray, Math, Object, Array, Number };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  let rec = null;
  if (withBosque) {
    const f = fakeBg();
    rec = f.rec;
    sandbox.REGALO = { bosque: { bg: f.bg } };
  } else {
    sandbox.REGALO = {};
  }
  const context = vm.createContext(sandbox);
  vm.runInContext(SRC, context, { filename: 'base-nueva.js' });
  return { R: sandbox.REGALO, rec };
}

describe('base-nueva.js · pintura de la referencia nueva (T-20)', () => {
  it('es inerte sin bosque y pinta 384×216 cuando existe R.bosque.bg', () => {
    expect(() => boot(false)).not.toThrow();
    const { R, rec } = boot(true);
    expect(R.bosque.baseNueva).toBe(true);
    expect(rec.w).toBe(384);
    expect(rec.h).toBe(216);
    expect(rec.put).toBe(1);
    expect(rec.data.length).toBe(384 * 216 * 4);
    // todos los píxeles opacos y con color (no es un lienzo vacío)
    let alpha = 0;
    let color = 0;
    for (let i = 0; i < rec.data.length; i += 4) {
      if (rec.data[i + 3] === 255) alpha++;
      if (rec.data[i] || rec.data[i + 1] || rec.data[i + 2]) color++;
    }
    expect(alpha).toBe(384 * 216);
    expect(color).toBeGreaterThan(380 * 210);
  });

  it('empotra la paleta y los índices completos, sin Math.random ni red', () => {
    expect(/Math\.random\s*\(/.test(SRC)).toBe(false);
    expect(/console\.log\s*\(/.test(SRC)).toBe(false);
    expect(/https?:\/\//.test(SRC)).toBe(false);
    const pal = /const PAL_B64 = '([^']+)'/.exec(SRC);
    const idx = /const IDX_B64 = '([^']+)'/.exec(SRC);
    expect(pal).toBeTruthy();
    expect(idx).toBeTruthy();
    expect(pal[1].length).toBe(1024); // 256 tonos × 3
    expect(idx[1].length).toBe(110592); // 384×216 índices
    expect(SRC).toContain('const W = 384;');
    expect(SRC).toContain('const H = 216;');
  });
});