import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(SITE, 'regalo', 'brujula.js'), 'utf8');
const snap = { dayPart: 'noche', epoch: 'seca', weather: 'despejado' };

function cargar() {
  const sandbox = { window: null, Math, Object, Array, Uint32Array };
  sandbox.window = sandbox;
  sandbox.REGALO = {};
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox, { filename: 'brujula.js' });
  return sandbox.REGALO.brujula;
}

// Simula el puntero durante `seg` segundos con pasos de 50 ms como el bucle real.
function avanzar(b, seg, x, y, inside = true, dt = 0.05) {
  const pasos = Math.ceil(seg / dt);
  for (let i = 0; i < pasos; i++) b.update(dt, i * dt, snap, x, y, inside);
}

const centro = (it) => [it.x + 5, it.y + 5];
const buscar = (b, key) => b.state().items.find((it) => it.key === key);

describe('Brújula (interfaz): selección repetida y visibilidad', () => {
  it('permite elegir los 13 estados seguidos sin salir de la esquina', () => {
    const b = cargar();
    const elegidos = [];
    b.init({ onPick: (it) => elegidos.push(it.key) });

    // acercarse a la zona caliente (arriba a la derecha, fuera del panel)
    avanzar(b, 0.5, 315, 20);
    expect(b.state().want).toBe(true);
    expect(b.state().alpha).toBeGreaterThan(0.95);

    const todos = b.state().items;
    expect(todos.length).toBe(13);
    for (const it of todos) {
      const [x, y] = centro(it);
      // pausa realista entre elecciones (0,4 s): el panel debe seguir visible
      avanzar(b, 0.4, x, y);
      expect(b.state().want).toBe(true);
      expect(b.state().hover).toBe(it.key);
      const r = b.pointerDown(x, y, 'mouse');
      expect(r.consumed).toBe(true);
      expect(r.item && r.item.key).toBe(it.key);
      expect(r.item && r.item.kind).toBe(it.kind);
      expect(r.item && r.item.value).toBe(it.value);
      elegidos.push(r.item.key);
      // tras elegir, sigue visible aunque pase un rato antes del siguiente clic
      avanzar(b, 0.5, x, y);
      expect(b.state().want).toBe(true);
      expect(b.state().alpha).toBeGreaterThan(0.95);
    }
    expect(elegidos).toEqual(todos.map((it) => it.key));
  });

  it('se desvanece al salir de la esquina y vuelve a abrirse al regresar', () => {
    const b = cargar();
    b.init();
    avanzar(b, 0.5, 315, 20);
    const it = buscar(b, 'tarde');
    const [x, y] = centro(it);
    avanzar(b, 0.2, x, y);
    expect(b.pointerDown(x, y, 'mouse').item.key).toBe('tarde');

    // alejarse: el panel se oculta y no consume clics
    avanzar(b, 0.1, 100, 150);
    avanzar(b, 1.2, 100, 150);
    expect(b.state().want).toBe(false);
    expect(b.state().alpha).toBe(0);
    expect(b.pointerDown(x, y, 'mouse').consumed).toBe(false);

    // volver a la esquina: reaparece y vuelve a aceptar elecciones
    avanzar(b, 0.5, 315, 20);
    expect(b.state().want).toBe(true);
    expect(b.state().alpha).toBeGreaterThan(0.95);
    avanzar(b, 0.2, x, y);
    expect(b.pointerDown(x, y, 'mouse').item.key).toBe('tarde');
  });

  it('se oculta por inactividad y reaparece al moverse dentro de la esquina', () => {
    const b = cargar();
    b.init();
    avanzar(b, 0.5, 315, 20);
    const it = buscar(b, 'lluvia');
    const [x, y] = centro(it);
    avanzar(b, 0.2, x, y);
    expect(b.pointerDown(x, y, 'mouse').item.key).toBe('lluvia');

    // inactividad > IDLE_HIDE (4,2 s): se desvanece
    avanzar(b, 4.6, x, y);
    expect(b.state().want).toBe(false);
    expect(b.state().alpha).toBe(0);
    expect(b.pointerDown(x, y, 'mouse').consumed).toBe(false);

    // moverse de nuevo dentro de la esquina lo reabre
    avanzar(b, 0.5, 315, 20);
    expect(b.state().want).toBe(true);
    expect(b.state().alpha).toBeGreaterThan(0.95);
    const otro = buscar(b, 'aguacero');
    const [ox, oy] = centro(otro);
    avanzar(b, 0.2, ox, oy);
    expect(b.pointerDown(ox, oy, 'mouse').item.key).toBe('aguacero');
  });

  it('en táctil deja elegir varias celdas seguidas y cierra al tocar fuera del panel', () => {
    const b = cargar();
    b.init();

    // primer toque en la zona caliente: solo abre
    const abre = b.pointerDown(315, 20, 'touch');
    expect(abre).toEqual({ consumed: true, item: null });
    expect(b.state().want).toBe(true);

    // tras el pointerup táctil el dedo sale del lienzo, pero el panel sigue visible
    avanzar(b, 0.3, -999, -999, false);
    expect(b.state().want).toBe(true);

    const primera = buscar(b, 'amanecer');
    const [x1, y1] = centro(primera);
    avanzar(b, 0.2, x1, y1);
    expect(b.pointerDown(x1, y1, 'touch').item.key).toBe('amanecer');
    avanzar(b, 0.4, -999, -999, false);
    expect(b.state().want).toBe(true);
    expect(b.state().alpha).toBeGreaterThan(0.9);

    const segunda = buscar(b, 'rafaga');
    const [x2, y2] = centro(segunda);
    avanzar(b, 0.2, x2, y2);
    expect(b.pointerDown(x2, y2, 'touch').item.key).toBe('rafaga');
    avanzar(b, 0.4, -999, -999, false);
    expect(b.state().want).toBe(true);

    // tocar la esquina fuera del panel cierra la brújula
    const cierra = b.pointerDown(315, 20, 'touch');
    expect(cierra).toEqual({ consumed: true, item: null });
    avanzar(b, 0.8, -999, -999, false);
    expect(b.state().want).toBe(false);
    expect(b.state().alpha).toBe(0);
  });

  it('expone la acción de postal en la celda libre sin alterar los 13 estados', () => {
    const b = cargar();
    b.init();
    avanzar(b, 0.5, 315, 20);
    const p = b.state().postal;
    expect(p.key).toBe('postal');
    expect(b.state().items.length).toBe(13);
    avanzar(b, 0.2, p.x + 5, p.y + 5);
    expect(b.state().hover).toBe('postal');
    const r = b.pointerDown(p.x + 5, p.y + 5, 'mouse');
    expect(r.consumed).toBe(true);
    expect(r.item.kind).toBe('action');
    expect(r.item.key).toBe('postal');
  });
});
