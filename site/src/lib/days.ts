/**
 * Contador de días.
 *
 * Se calcula por día calendario (no por horas) para que el número cambie a
 * medianoche y no a una hora arbitraria. Usamos UTC como denominador común:
 * así el cálculo no se rompe con horarios de verano ni con zonas raras.
 */

const MS_PER_DAY = 86_400_000;

/** Convierte una fecha local a su día calendario en UTC (medianoche). */
export function toUtcDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Parsea 'YYYY-MM-DD' como día calendario UTC. Lanza si el formato es inválido. */
export function parseIsoDay(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(`Fecha inválida: "${iso}". Usa el formato YYYY-MM-DD.`);
  const [, year, month, day] = match;
  const utc = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== Number(year) ||
    check.getUTCMonth() !== Number(month) - 1 ||
    check.getUTCDate() !== Number(day)
  ) {
    throw new Error(`Fecha inexistente: "${iso}".`);
  }
  return utc;
}

/** Días completos transcurridos desde `startIso` hasta `now`. Nunca negativo. */
export function daysSince(startIso: string, now: Date = new Date()): number {
  const start = parseIsoDay(startIso);
  const today = toUtcDay(now);
  return Math.max(0, Math.floor((today - start) / MS_PER_DAY));
}

/** Texto accesible: "1 día" / "93 días". */
export function formatDays(days: number): string {
  return `${days} ${days === 1 ? 'día' : 'días'}`;
}

/** Fecha larga en español, sin depender del locale del navegador. */
export function formatLongDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const months = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ];
  const monthName = months[(month ?? 1) - 1] ?? '';
  return `${day} de ${monthName} de ${year}`;
}
