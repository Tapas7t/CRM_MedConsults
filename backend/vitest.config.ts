import { defineConfig } from 'vitest/config';

const isAtlas =
  process.env.TEST_TARGET === 'atlas' ||
  process.argv.some((arg) => arg.includes('smoke.atlas'));

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    fileParallelism: true,
    testTimeout: 30000,
    hookTimeout: 30000,
    include: isAtlas ? ['tests/smoke.atlas.test.ts'] : ['tests/**/*.test.ts'],
    exclude: isAtlas ? [] : ['tests/smoke.atlas.test.ts', '**/node_modules/**', '**/dist/**'],
    globalSetup: ['./tests/globalSetup.ts'],
    setupFiles: ['./tests/setup.ts'],
  },
});
