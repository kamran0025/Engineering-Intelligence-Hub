import { defineConfig } from 'vitest/config';

/** e2e tests: the real app against the test database (DATABASE_URL_TEST). Run with `npm run test:e2e`. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    setupFiles: ['test/setup-e2e.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
