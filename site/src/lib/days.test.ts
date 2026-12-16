import { describe, expect, it } from 'vitest';

import {
  daysSince,
  formatDays,
  formatLongDate,
  parseIsoDay,
  toUtcDay,
} from './days';

describe('parseIsoDay', () => {
  it('convierte una fecha ISO a medianoche UTC', () => {
    expect(parseIsoDay('2026-09-13')).toBe(Date.UTC(2026, 8, 13));
  });

  it('rechaza formatos inválidos', () => {
    expect(() => parseIsoDay('13/09/2026')).toThrow(/Fecha inválida/);
    expect(() => parseIsoDay('2026-9-13')).toThrow(/Fecha inválida/);
  });

  it('rechaza fechas que no existen', () => {
    expect(() => parseIsoDay('2026-02-30')).toThrow(/Fecha inexistente/);
    expect(() => parseIsoDay('2026-13-01')).toThrow(/Fecha inexistente/);
  });
});

describe('toUtcDay', () => {
  it('usa el día calendario local, no la hora', () => {
    expect(toUtcDay(new Date(2026, 11, 15, 23, 59))).toBe(Date.UTC(2026, 11, 15));
    expect(toUtcDay(new Date(2026, 11, 16, 0, 1))).toBe(Date.UTC(2026, 11, 16));
  });
});

describe('daysSince', () => {
  it('cuenta 93 días el 15 de diciembre de 2026', () => {
    expect(daysSince('2026-09-13', new Date(2026, 11, 15))).toBe(93);
  });

  it('muestra 0 el mismo día del inicio', () => {
    expect(daysSince('2026-09-13', new Date(2026, 8, 13, 18, 30))).toBe(0);
  });

  it('nunca devuelve números negativos', () => {
    expect(daysSince('2026-09-13', new Date(2026, 8, 12))).toBe(0);
  });

  it('no se desfasa por cambios de horario', () => {
    // Del 13 de septiembre al 13 de diciembre hay 91 días exactos.
    expect(daysSince('2026-09-13', new Date(2026, 11, 13))).toBe(91);
  });
});

describe('formatDays', () => {
  it('singular y plural', () => {
    expect(formatDays(1)).toBe('1 día');
    expect(formatDays(93)).toBe('93 días');
    expect(formatDays(0)).toBe('0 días');
  });
});

describe('formatLongDate', () => {
  it('escribe la fecha en español sin depender del locale', () => {
    expect(formatLongDate('2026-09-13')).toBe('13 de septiembre de 2026');
  });
});
