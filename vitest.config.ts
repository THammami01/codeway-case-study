import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.ts'],
    fileParallelism: false,
    restoreMocks: true,
    unstubGlobals: true,
  },
});
