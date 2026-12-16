import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // La cobertura se mide sobre la lógica pura (fechas, QR y contenido).
    // Las escenas WebGL, el audio y el DOM se validan con Playwright, porque
    // necesitan un navegador real.
    coverage: {
      provider: 'v8',
      include: ['src/content.ts', 'src/lib/days.ts', 'src/lib/qr.ts'],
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
