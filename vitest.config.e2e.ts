import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Os testes e2e compartilham um banco real: rodam em série.
    fileParallelism: false,
    globalSetup: ['./test/utils/global-setup.ts'],
    setupFiles: ['./test/utils/load-env.ts'],
    hookTimeout: 30_000,
  },
});
