const path = require('path');
const dotenv = require('dotenv');
const { defineConfig, devices } = require('@playwright/test');

// Read the backend's own .env to get its real dev DB name — same
// NODE_ENV=test + DB_NAME_TEST=<dev db name> override used by the backend's
// own Jest suite (see backend/tests/setup/env.js for why: vx_school_test
// isn't provisioned on this shared-hosting account). dotenv doesn't
// overwrite an already-set process.env var, so setting DB_NAME_TEST here in
// the spawned backend process's env (below) is what actually takes effect
// once its own server.js calls require('dotenv').config().
const backendEnv = {};
dotenv.config({ path: path.resolve(__dirname, '../backend/.env'), processEnv: backendEnv });

module.exports = defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  // The backend's DB is a remote shared-hosting SQL Server instance, not
  // local — mutating requests (levy creation, bulk payments) routinely take
  // several seconds. Default 5s is too tight for this environment.
  expect: { timeout: 10000 },
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-results/playwright-results.json' }],
  ],
  globalSetup: require.resolve('./e2e/fixtures/seedTestSchool.cjs'),
  globalTeardown: require.resolve('./e2e/fixtures/teardownTestSchool.cjs'),
  use: {
    baseURL: 'http://localhost:5199',
    // Playwright's own bundled Chromium isn't installable on this host
    // (macOS 12 — Playwright dropped support for downloading it there);
    // driving the already-installed system Chrome via `channel` sidesteps
    // that entirely.
    channel: 'chrome',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
  ],
  // Dedicated ports (4099/5199), not the normal dev ports (4000/5173) —
  // this host has long-running dev-mode backend/frontend processes that
  // predate this test suite. reuseExistingServer:true + the normal ports
  // would silently reuse one of those un-NODE_ENV=test-configured
  // processes instead of starting a properly-configured one (confirmed:
  // this caused real flakiness — the auth rate limiter's NODE_ENV=test skip
  // never applied, and enough cumulative e2e login attempts against that
  // long-lived process eventually tripped it). Dedicated ports make
  // reuseExistingServer:false safe — nothing else should ever be bound to
  // 4099/5199, so a stale run here always means "kill it and start fresh,"
  // never "reuse the user's own dev server by accident."
  webServer: [
    {
      command: 'npm start',
      cwd: path.resolve(__dirname, '../backend'),
      port: 4099,
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        PORT: '4099',
        DB_NAME_TEST: backendEnv.DB_NAME,
      },
    },
    {
      command: 'npm run dev -- --port 5199 --strictPort',
      cwd: __dirname,
      port: 5199,
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        ...process.env,
        // Overrides .env.local's VITE_API_URL (which points at the normal
        // dev backend on 4000) so this isolated e2e frontend instance talks
        // to the isolated e2e backend on 4099.
        VITE_API_URL: 'http://localhost:4099',
      },
    },
  ],
});
