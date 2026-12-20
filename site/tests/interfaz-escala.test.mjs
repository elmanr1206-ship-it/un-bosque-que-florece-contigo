import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGALO_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'regalo.js'), 'utf8');

// Carga solo la definición del módulo (documento "cargando": no arranca el bucle)
function cargarEscala() {
  const sandbox = {
    location: { search: '' },
    document: { readyState: 'loading', addEventListener() {} },
    URLSearchParams,
    Uint32Array,
    Uint8ClampedArray,
    isFinite,
    Math,
    Number,
    String,
    Object,
    Array,
  };
  sandbox.window = sandbox;
  sandbox.SOLAZ = {};
  vm.createContext(sandbox);
  vm.runInContext(REGALO_SRC, sandbox, { filename: 'regalo.js' });
  return sandbox.REGALO.escala;
}

const pix = (...v) => Uint32Array.from(v);

describe('Escala fina a pantalla completa (Scale2x/EPX)', () => {
  it('solo se activa con escala grande (fit >= 4.5) y fuera de retrato', () => {
    const escala = cargarEscala();
    expect(escala.umbral).toBe(4.5);
    expect(escala.activa(5, false)).toBe(true); // 1920×1080
    expect(escala.activa(4.5, false)).toBe(true); // umbral exacto
    expect(escala.activa(4.49, false)).toBe(false);
    expect(escala.activa(3.75, false)).toBe(false); // ventana 1440×810
    expect(escala.activa(5, true)).toBe(false); // retrato siempre nítido
    expect(escala.activa(6, true)).toBe(false);
  });

  it('escala2x duplica dimensiones y conserva las zonas planas', () => {
    const escala = cargarEscala();
    const src = pix(7, 7, 7, 7);
    const dst = new Uint32Array(4 * 4);
    escala.escala2x(src, 2, 2, dst);
    expect([...dst]).toEqual(new Array(16).fill(7));

    const uno = new Uint32Array(4);
    escala.escala2x(pix(42), 1, 1, uno);
    expect([...uno]).toEqual([42, 42, 42, 42]);
  });

  it('escala2x aplica las reglas EPX en el orden correcto (E0/E1/E2/E3)', () => {
    const escala = cargarEscala();
    // Vecinos del centro P=5: arriba=1, izquierda=1, derecha=2, abajo=2
    const src = pix(
      9, 1, 9,
      1, 5, 2,
      9, 2, 9
    );
    const dst = new Uint32Array(6 * 6);
    escala.escala2x(src, 3, 3, dst);
    // Bloque 2×2 del centro en la salida (filas 2-3, columnas 2-3)
    expect(dst[2 * 6 + 2]).toBe(1); // E0: esquina sup-izq toma el color de arriba/izquierda
    expect(dst[2 * 6 + 3]).toBe(5); // E1 sin regla: conserva P
    expect(dst[3 * 6 + 2]).toBe(5); // E2 sin regla: conserva P
    expect(dst[3 * 6 + 3]).toBe(2); // E3: esquina inf-der toma el color de derecha/abajo
  });

  it('escala2x afina una diagonal sin inventar colores y respeta los bordes', () => {
    const escala = cargarEscala();
    // 2×2: cada celda debe ocupar su cuadrante 2×2 en la salida (bordes replicados)
    const src = pix(1, 2, 3, 4);
    const dst = new Uint32Array(4 * 4);
    escala.escala2x(src, 2, 2, dst);
    const expected = [
      1, 1, 2, 2,
      1, 1, 2, 2,
      3, 3, 4, 4,
      3, 3, 4, 4,
    ];
    expect([...dst]).toEqual(expected);

    // Una diagonal P=1 sobre fondo 0: Scale2x redondea el escalón con los
    // colores existentes (0/1) y duplica el tamaño de la rejilla.
    const diag = pix(
      1, 0, 0,
      0, 1, 0,
      0, 0, 1
    );
    const out = new Uint32Array(6 * 6);
    escala.escala2x(diag, 3, 3, out);
    expect(new Set(out).size).toBe(2);
    expect([...out].every((v) => v === 0 || v === 1)).toBe(true);
    // El píxel central P=1 se expande en al menos 3 de sus 4 subpíxeles
    const centro = [out[2 * 6 + 2], out[2 * 6 + 3], out[3 * 6 + 2], out[3 * 6 + 3]];
    expect(centro.filter((v) => v === 1).length).toBeGreaterThanOrEqual(3);
  });
});
