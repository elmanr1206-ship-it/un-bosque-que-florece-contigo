import { describe, expect, it } from 'vitest';

import { content } from './content';

const allStrings = JSON.stringify(content);
const lower = allStrings.toLowerCase();

describe('content', () => {
  it('arranca el 13 de septiembre de 2026', () => {
    expect(content.meta.startDate).toBe('2026-09-13');
    expect(content.meta.startDateLabel).toBe('13 · 09 · 2026');
  });

  it('presenta a Mariana y a Roberto', () => {
    expect(content.people.her).toBe('Mariana');
    expect(content.people.himFull).toBe('Roberto Rico');
  });

  it('usa "¿Aló?" como gancho de la intro', () => {
    expect(content.intro.title).toBe('¿Aló?');
    expect(content.intro.caller).toBe('ROBERTO RICO');
    expect(content.easterEgg.word).toBe('aló');
  });

  it('incluye la canción de la escena del lago', () => {
    expect(content.song.title).toBe('So Fine');
    expect(content.song.artist).toBe('Mint Condition');
    expect(content.song.src).toBe('audio/so-fine.mp3');
  });

  it('tiene una carta sustancial y una posdata', () => {
    expect(content.letter.greeting).toBe('Mariana,');
    expect(content.letter.body.length).toBeGreaterThanOrEqual(4);
    expect(content.letter.body.join(' ').length).toBeGreaterThan(600);
    expect(content.letter.ps.length).toBeGreaterThan(20);
    expect(content.letter.signature).toContain('Roberto');
  });

  it('mantiene el QR configurable y apuntando al mismo lugar', () => {
    expect(content.final.qrTarget).toBe('self');
    expect(content.final.showUrl).toBe(true);
  });

  it('no menciona la universidad ni el lugar exacto', () => {
    expect(lower).not.toContain('universidad');
    expect(lower).not.toContain('unimagdalena');
    expect(lower).not.toContain('magdalena');
  });

  it('incluye los créditos de licencias y la nota de música privada', () => {
    const credits = content.credits.lines.join(' ').toLowerCase();
    expect(credits).toContain('three.js');
    expect(credits).toContain('mit');
    expect(credits).toContain('ofl');
    expect(credits).toContain('sin fines comerciales');
  });
});
