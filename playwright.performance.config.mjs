import { defineConfig, devices } from '@playwright/test';

const port = process.env.E2E_PORT || '3199';
const baseURL = `http://127.0.0.1:${port}`;

if (!process.env.E2E_DATABASE_URL) {
  throw new Error('Run Playwright through pnpm test:performance with TEST_DATABASE_URL set.');
}

// Sizes and timings mean something only in a production build.
export default defineConfig({
  testDir: './tests/performance',
  testMatch: '**/*.spec.mjs',
  fullyParallel: true,
  // The CPU limit is per page, so two pages do not slow each other on a multi-core machine.
  workers: 2,
  timeout: 60_000,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL },
  webServer: {
    command: `pnpm exec next build && pnpm exec next start --port ${port} --hostname 127.0.0.1`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 300_000,
    // Placeholders that satisfy lib/required-env.ts; no test reaches these services.
    env: {
      POSTGRES_URL: process.env.E2E_DATABASE_URL,
      AUTH_SECRET: 'performance-only-session-signing-secret',
      STRIPE_SECRET_KEY: 'sk_test_performance_placeholder',
      STRIPE_WEBHOOK_SECRET: 'whsec_performance_placeholder',
      RESEND_API_KEY: 're_performance_placeholder',
      BASE_URL: 'https://performance.example.test'
    }
  }
});
