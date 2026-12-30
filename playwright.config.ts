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
  // Playwright's own 30 s is too close: on CI's runners fourteen playtests take 20 to 28 s when they pass, and a slow runner puts them over it.
  timeout: 60_000,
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
    // GDD-VIS-02: landscape phone. Not the cross-engine replay: a record replays alike whatever the viewport, so the phone would only repeat Chromium.
    {
      name: 'phone',
      testIgnore: [/shots\//, /replay-engines\.spec\.ts/],
      use: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
    },
    // GDD-TEC-09 rule 6 (user, 2026-11-30: "Add Firefox and WebKit (Recommended)"): the bots' records replay in each engine the playtests can run,
    // Chromium (the `desktop` project) with Firefox (SpiderMonkey) and WebKit (JavaScriptCore, Safari's engine) and compare with Node. Only this
    // spec runs on them, the other playtests stay on Chromium. `launchOptions: {}` keeps Chromium's executable path from reaching them.
    // Port 4190 is on the Fetch Standard's list of blocked ports, which Firefox and WebKit enforce and Chromium does not, so no PONCHO_E2E_PORT of 4190 (4181 and 4191 work in all three).
    { name: 'engines-firefox', testMatch: /replay-engines\.spec\.ts/, use: { browserName: 'firefox', launchOptions: {} } },
    { name: 'engines-webkit', testMatch: /replay-engines\.spec\.ts/, use: { browserName: 'webkit', launchOptions: {} } },
    // Screenshots for visual review, run with `npm run shots` (see the harness-playtest skill). Same viewports as above.
    { name: 'shots-desktop', testMatch: /shots\/.*\.spec\.ts/, use: { viewport: { width: 1280, height: 720 } } },
    {
      name: 'shots-phone',
      testMatch: /shots\/.*\.spec\.ts/,
      use: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
    },
  ],
});
