// Loads World 5's levels for the scripts here, through Vite, since they are TypeScript with no file extensions in their imports. The tests import them themselves.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

/** The four levels by id, with what the pictures need to know of the game's own rules: where light falls and how the arena stands once its banks are gone. */
export async function loadLevels() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  const vite = await createServer({ root, server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  try {
    const { levelById } = await vite.ssrLoadModule('/src/levels/index.ts');
    const { backingAt, skyWindows } = await vite.ssrLoadModule('/src/ui/cenoteLook.ts');
    return { levels: Object.fromEntries(['5-1', '5-2', '5-3', '5-4'].map((id) => [id, levelById(id).level])), backingAt, skyWindows };
  } finally {
    await vite.close();
  }
}
