import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // La cobertura se mide sobre la lógica pura (contenido, estado, opciones,
    // conchas, pulsera, playlist, fechas y QR). Las escenas de canvas, el audio
    // y el DOM se validan en navegador con Puppeteer/Playwright.
    coverage: {
      provider: 'v8',
      include: [
        'src/content.ts',
        'src/lib/days.ts',
        'src/lib/qr.ts',
        'src/lib/playlist.ts',
        'src/avatar/options.ts',
        'src/bracelet/logic.ts',
        'src/shells/data.ts',
        'src/story/state.ts',
        'src/story/storage.ts',
      ],
      reporter: ['text', 'html'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
