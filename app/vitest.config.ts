// Vitest for the pure logic (the ages, the counting systems, the daily's puzzles and scoring, the build
// settings, the security headers). These modules have no Nuxt or browser dependencies, so they run in
// plain Node with the path aliases they use.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '#server': fileURLToPath(new URL('./server', import.meta.url)),
      '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
      '~': fileURLToPath(new URL('./app', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
});
