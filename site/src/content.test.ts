import { describe, expect, it } from 'vitest';

import { content } from './content';

function collectStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(collectStrings);
  }
  return [];
}

const texts = collectStrings(content);
const lower = texts.join(' ').toLowerCase();

describe('content — SOLAZ, dos orillas', () => {
  it('se llama SOLAZ y se despide del corazón, la rosa y la carta', () => {
    expect(content.meta.title).toBe('SOLAZ');
    expect(content.meta.subtitle).toBe('dos orillas');
    expect(lower).not.toContain('carta');
    expect(lower).not.toContain('rosa');
    expect(lower).not.toContain('117 idiomas');
    expect(lower).not.toContain('corazón');
    expect('letter' in content).toBe(false);
    expect('credits' in content).toBe(false);
  });

  it('nombra solo a Mariana; Roberto no es un personaje', () => {
    expect(content.meta.her).toBe('Mariana');
    expect(lower).not.toContain('roberto');
    expect('him' in content).toBe(false);
  });

  it('respeta lo que no va a aparecer', () => {
    expect(lower).not.toContain('pelícano');
    expect(lower).not.toContain('pelicano');
    expect(lower).not.toContain('fogata');
    expect(lower).not.toContain('tiquete');
    expect(lower).not.toContain('buenavista');
    expect(lower).not.toContain('confesión');
    expect(lower).not.toContain('confesion');
    expect(lower).not.toContain('bus');
    expect(lower).not.toContain('girasol');
  });

  it('la intro se contesta sola entre 4 y 10 segundos', () => {
    expect(content.intro.autoAnswerMs).toBeGreaterThanOrEqual(4000);
    expect(content.intro.autoAnswerMs).toBeLessThanOrEqual(10000);
  });

  it('el lago tiene cuatro destellos con nombre y una pausa para calmar el agua', () => {
    expect(content.lake.spots.map((spot) => spot.id)).toEqual([
      'casita',
      'puente',
      'fuente',
      'arbol',
    ]);
    for (const spot of content.lake.spots) {
      expect(spot.label.length).toBeGreaterThan(2);
    }
    expect(content.lake.holdMs).toBeGreaterThanOrEqual(900);
    expect(content.lake.holdMs).toBeLessThanOrEqual(4000);
  });

  it('la costa se traza con un hilo de luz entre el lago y Taganga', () => {
    expect(content.coast.startLabel.toLowerCase()).toContain('lago');
    expect(content.coast.endLabel.toLowerCase()).toContain('taganga');
    expect(content.coast.waypoints.length).toBeGreaterThanOrEqual(3);
    const ids = content.coast.waypoints.map((waypoint) => waypoint.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('Taganga tiene tres rincones: malecón, playa y cerros', () => {
    expect(content.taganga.spots.map((spot) => spot.id)).toEqual(['malecon', 'playa', 'cerros']);
  });

  it('las conchas son 12 para el frasco (9 comunes + 3 especiales) y 1 dorada opcional', () => {
    expect(content.shells.jarSize).toBe(12);
    expect(content.shells.common).toBe(9);
    expect(content.shells.special).toBe(3);
    expect(content.shells.goldenOptional).toBe(true);
  });

  it('la pulsera se arma con cinco conchas, hilo y dije', () => {
    expect(content.bracelet.size).toBe(5);
    expect(content.bracelet.threads).toBeGreaterThanOrEqual(4);
    expect(content.bracelet.charms).toBeGreaterThanOrEqual(3);
  });

  it('el atardecer ofrece tres vistas y se sostiene con calma', () => {
    expect(content.sunset.views.map((view) => view.id)).toEqual(['mirador', 'playa', 'malecon']);
    expect(content.sunset.holdMs).toBeGreaterThanOrEqual(1500);
    expect(content.sunset.holdMs).toBeLessThanOrEqual(6000);
  });

  it('la playlist es local, con soporte para varias pistas y sin autoplay', () => {
    expect(content.playlist.tracks.length).toBeGreaterThanOrEqual(1);
    const first = content.playlist.tracks[0];
    expect(first?.title).toBe('So Fine');
    expect(first?.artist).toBe('Mint Condition');
    expect(first?.src).toBe('audio/so-fine.mp3');
    expect(first?.available).toBe(true);
    expect(content.playlist.upcomingSlots).toBeGreaterThanOrEqual(1);
    expect('autoplay' in content.playlist).toBe(false);
    const ids = content.playlist.tracks.map((track) => track.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('deja reservado el espacio del QR futuro', () => {
    expect(content.qr.url).toBe('');
    expect(content.qr.pending.length).toBeGreaterThan(2);
    expect(content.qr.label.toLowerCase()).toContain('cápsula');
  });

  it('es casi todo visual: sin párrafos largos', () => {
    const longest = Math.max(...texts.map((text) => text.length));
    expect(longest).toBeLessThan(90);
    expect(texts.join(' ').length).toBeLessThan(1100);
  });
});
