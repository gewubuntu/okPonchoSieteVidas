import { configDefaults, defineConfig } from 'vitest/config';
import { chainOn } from './scripts/chain-switch.mjs';
import { currentSimVersion } from './scripts/sim-version.mjs';

// L-063: worktrees that symlink node_modules would share Vite's dependency cache; one server re-optimizing it reloads the others'
// pages mid-test. A playtest server on its own port (PONCHO_E2E_PORT, L-060) gets its own cache.
const port = process.env['PONCHO_E2E_PORT'];

export default defineConfig(({ command }) => ({
  cacheDir: port ? `node_modules/.vite-${port}` : 'node_modules/.vite',
  server: {
    host: true,
    port: 5173,
    // GDD-TEC-10: the dev server passes the API to the game server (`npm run server`, run beside `npm run dev`; the playtests start it,
    // `playwright.config.ts`), so the API is under the game's own origin, as the session cookie assumes (ADR 0004's same-origin
    // assumption, a placeholder: where the game server runs in production is not decided). No changeOrigin: the browser's Origin header
    // reaches the server as sent.
    proxy: { '/api': { target: `http://127.0.0.1:${process.env['PONCHO_API_PORT'] || '8787'}` } },
  },
  define: {
    // GDD-TEC-09: the simulation version (`src/sim/version.ts`), worked out once as the server, the build or `npm test` starts.
    __SIM_VERSION__: JSON.stringify(currentSimVersion()),
    // GDD-CHAIN-01: the lives, wallet and Pal features, off in `vite build` unless PONCHO_CHAIN=on, on in the dev server and Vitest
    // (`scripts/chain-switch.mjs`, `src/chain/switch.ts`).
    __PONCHO_CHAIN__: JSON.stringify(chainOn(command, process.env['PONCHO_CHAIN'])),
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        // Keep the large engine bundle separate so game code changes do not invalidate it (GDD-TEC-03).
        manualChunks: (id: string) => (id.includes('node_modules/phaser') ? 'phaser' : undefined),
      },
    },
    chunkSizeWarningLimit: 1500,
  },
  test: {
    include: ['src/**/*.test.ts', 'server/**/*.test.ts', 'scripts/**/*.test.mjs'],
    // GDD-WLD-03: the sight sweep runs on its own (`npm run test:sight`, `vitest.sight.config.ts`).
    exclude: [...configDefaults.exclude, 'src/levels/sight.test.ts'],
    environment: 'node',
    // L-079: under load from parallel worktrees a level test of 4 s takes 9 s; the default 5 s limit measured the load.
    testTimeout: 30000,
  },
}));
