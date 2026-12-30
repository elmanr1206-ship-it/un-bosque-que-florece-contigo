import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.mjs'],
    coverage: {
      provider: 'v8',
      include: ['regalo/**/*.js'],
      exclude: ['regalo/bosque-base.js', 'regalo/base-nueva.js'],
      reporter: ['text', 'html'],
    },
  },
});
