import { defineConfig, devices } from '@playwright/test';

// Admin tests log in with SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD from .env (if present).
try {
  process.loadEnvFile('.env');
} catch {
  // no .env: admin tests are skipped
}

/**
 * Smoke tests on a small Android phone viewport.
 * Runs against the Docker stack by default: `docker compose up -d` then `npm run e2e`.
 * Point it elsewhere with E2E_BASE_URL (e.g. http://localhost:5173 for `npm run dev`).
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost',
    ...devices['Galaxy S8'], // 360 × 740
    browserName: 'chromium',
    trace: 'retain-on-failure',
  },
});
