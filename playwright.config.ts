import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// The cloud environment ships Chromium; do not download browsers there (see the harness-playtest skill).
const preinstalled = '/opt/pw-browsers/chromium';
const executablePath = process.env['PLAYWRIGHT_CHROMIUM_PATH'] || (existsSync(preinstalled) ? preinstalled : undefined);
// The dev server's port: 4173 unless PONCHO_E2E_PORT names another, so two worktrees on one machine never test each other's server.
const port = process.env['PONCHO_E2E_PORT'] || '4173';
// GDD-TEC-10: the game server's port, which the dev server passes `/api` to (`vite.config.ts`): 8788 beside the default 4173 (never 8787, where a developer's own `npm run server` listens with another origin), and one of
// its own beside a worktree's PONCHO_E2E_PORT (L-060), unless PONCHO_E2E_API_PORT names another.
const apiPort = process.env['PONCHO_E2E_API_PORT'] || String(Number(port) + 4615);

export default defineConfig({
  testDir: 'e2e',
  // L-040: fails the run if a file under src/ or e2e/, or index.html, changed while it ran.
  globalSetup: './e2e/edit-guard.ts',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    // exactOptionalPropertyTypes: only set the key when there is a value
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: [
    // GDD-TEC-10: the game server (mock chain, memory store), told the dev server's origin as the game's.
    {
      command: 'npm run server',
      env: { PONCHO_SERVER_PORT: apiPort, PONCHO_SITE_ORIGIN: `http://localhost:${port}` },
      url: `http://127.0.0.1:${apiPort}/api/v1/config`,
      reuseExistingServer: !process.env['CI'],
      timeout: 60_000,
    },
    // The dev server exposes window.__PONCHO__ for the tests (GDD-TEC-06).
    {
      command: `npm run dev -- --port ${port} --strictPort`,
      env: { PONCHO_API_PORT: apiPort },
      url: `http://localhost:${port}`,
      reuseExistingServer: !process.env['CI'],
      timeout: 60_000,
    },
  ],
  projects: [
    { name: 'desktop', testIgnore: /shots\//, use: { viewport: { width: 1280, height: 720 } } },
    // GDD-VIS-02: landscape phone
    {
      name: 'phone',
      testIgnore: /shots\//,
      use: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
    },
    // Screenshots for visual review, run with `npm run shots` (see the harness-playtest skill). Same viewports as above.
    { name: 'shots-desktop', testMatch: /shots\/.*\.spec\.ts/, use: { viewport: { width: 1280, height: 720 } } },
    {
      name: 'shots-phone',
      testMatch: /shots\/.*\.spec\.ts/,
      use: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
    },
  ],
});
