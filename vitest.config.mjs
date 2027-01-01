import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
      // The marker throws outside Next's server bundles.
      'server-only': fileURLToPath(new URL('node_modules/server-only/empty.js', import.meta.url))
    }
  },
  test: {
    exclude: [...configDefaults.exclude, 'tests/e2e/**', 'tests/performance/**']
  }
});
