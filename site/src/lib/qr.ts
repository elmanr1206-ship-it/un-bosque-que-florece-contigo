import QRCode from 'qrcode';

/**
 * Genera el QR como SVG (nítido a cualquier tamaño, sin canvas).
 * Nivel H (30 % de corrección) para que el girasol del centro no lo rompa.
 */
export async function renderQrSvg(target: string): Promise<string> {
  if (!target.trim()) throw new Error('El destino del QR está vacío.');

  const svg = await QRCode.toString(target, {
    type: 'svg',
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 512,
    color: {
      dark: '#0d1526',
      light: '#f6efe2',
    },
  });

  // qrcode emite width/height fijos; los quitamos para que el CSS mande.
  return svg
    .replace(/\s(width|height)="[^"]*"/g, '')
    .replace('<svg', '<svg class="qr-svg" role="img" aria-label="Código QR"');
}

/**
 * 'self' → URL actual sin hash (para que el QR apunte al mismo sitio).
 * Cualquier otra cosa se devuelve tal cual.
 */
export function resolveQrTarget(target: string, currentUrl: string): string {
  const trimmed = target.trim();
  if (trimmed !== 'self') return trimmed;
  try {
    const url = new URL(currentUrl);
    url.hash = '';
    return url.toString();
  } catch {
    return currentUrl.split('#')[0] ?? currentUrl;
  }
}

/** Texto corto para mostrar debajo del QR. */
export function prettyUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    return `${parsed.host}${path}`.replace(/\/$/, '');
  } catch {
    return url;
  }
}
