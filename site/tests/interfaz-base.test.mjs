import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(SITE, 'regalo', 'base-nueva.js'), 'utf8');
const HTML = fs.readFileSync(path.join(SITE, 'regalo', 'index.html'), 'utf8');
const CSS = fs.readFileSync(path.join(SITE, 'regalo', 'regalo.css'), 'utf8');
const REGALO_JS = fs.readFileSync(path.join(SITE, 'regalo', 'regalo.js'), 'utf8');
const FONDO = path.join(SITE, 'regalo', 'fondo-nuevo.jpg');
const FONDO_NOCHE = path.join(SITE, 'regalo', 'fondo-noche.jpg');

function jpegSize(buf) {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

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

  it('T-20 HD: las fotos se componen como capas de imagen bajo el canvas vivo', () => {
    expect(HTML).toMatch(/<img\s+id="fondo"[^>]*src="fondo-nuevo\.jpg"/);
    expect(CSS).toMatch(/\.fondo\s*\{[^}]*position:\s*fixed;/);
    expect(CSS).toContain('will-change: opacity');
    expect(REGALO_JS).toContain("getElementById('fondo')");
    expect(REGALO_JS).toContain('fondoListo');
    expect(REGALO_JS).toContain('img.style.width');
    expect(REGALO_JS).not.toContain('drawImage(fondoImg');
    expect(fs.existsSync(FONDO)).toBe(true);
    const buf = fs.readFileSync(FONDO);
    expect(buf.length).toBeGreaterThan(500 * 1024);
    expect(jpegSize(buf)).toEqual({ w: 2688, h: 1512 });
  });

  it('T-20 noche: la referencia nocturna es otra capa base y se funde con night', () => {
    expect(HTML).toMatch(/<img\s+id="fondo-noche"[^>]*src="fondo-noche\.jpg"/);
    expect(REGALO_JS).toContain("getElementById('fondo-noche')");
    expect(REGALO_JS).toContain('fondoNocheListo');
    expect(REGALO_JS).toContain('fondoNocheImg.style.opacity');
    expect(REGALO_JS).not.toContain('drawImage(fondoNocheImg');
    expect(REGALO_JS).toContain('nocheFoto');
    expect(fs.existsSync(FONDO_NOCHE)).toBe(true);
    const buf = fs.readFileSync(FONDO_NOCHE);
    expect(buf.length).toBeGreaterThan(500 * 1024);
    expect(jpegSize(buf)).toEqual({ w: 2688, h: 1512 });
    // la noche real sustituye al tinte: la foto nocturna no se pinta encima
    // del dosel con un polígono de cielo artificial
    const MUNDO = fs.readFileSync(path.join(SITE, 'regalo', 'mundo-hd.js'), 'utf8');
    expect(MUNDO).not.toContain("globalCompositeOperation = 'multiply'");
    expect(MUNDO).toContain('fotoNoche');
  });
});
