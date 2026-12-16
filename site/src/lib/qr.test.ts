import { describe, expect, it } from 'vitest';

import { prettyUrl, renderQrSvg, resolveQrTarget } from './qr';

describe('resolveQrTarget', () => {
  it('usa la URL actual sin hash cuando el destino es "self"', () => {
    expect(
      resolveQrTarget('self', 'https://solaz.example/regalo/?utm=1#carta'),
    ).toBe('https://solaz.example/regalo/?utm=1');
  });

  it('devuelve una URL absoluta tal cual', () => {
    expect(resolveQrTarget(' https://example.com/x ', 'https://otro.com/')).toBe(
      'https://example.com/x',
    );
  });

  it('tolera URLs inválidas al resolver "self"', () => {
    expect(resolveQrTarget('self', 'no-es-una-url#fragmento')).toBe('no-es-una-url');
  });
});

describe('prettyUrl', () => {
  it('quita el protocolo y la barra final', () => {
    expect(prettyUrl('https://example.com/')).toBe('example.com');
    expect(prettyUrl('https://example.com/solaz/')).toBe('example.com/solaz');
  });

  it('conserva el puerto local', () => {
    expect(prettyUrl('http://localhost:4173/')).toBe('localhost:4173');
  });

  it('devuelve el texto original si no es una URL', () => {
    expect(prettyUrl('algo raro')).toBe('algo raro');
  });
});

describe('renderQrSvg', () => {
  it('genera un SVG con la clase y sin tamaño fijo', async () => {
    const svg = await renderQrSvg('https://solaz.example/');

    expect(svg).toContain('<svg');
    expect(svg).toContain('class="qr-svg"');
    expect(svg).toContain('role="img"');
    expect(svg).not.toMatch(/\swidth="/);
    expect(svg).not.toMatch(/\sheight="/);
  });

  it('rechaza un destino vacío', async () => {
    await expect(renderQrSvg('   ')).rejects.toThrow(/vacío/);
  });
});
