// GDD-TEC-03: the game's `import Phaser from 'phaser'` gets the parts `entry.cjs` picks, bundled once from the installed package's own
// sources, in the dev server, the build and Vitest alike, so the playtests run the engine the players get.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ENTRY = fileURLToPath(new URL('entry.cjs', import.meta.url));
const SOURCES = join(dirname(createRequire(import.meta.url).resolve('phaser/package.json')), 'src');
/** The switches Phaser's own builds set (its `config/`), read in its sources as `typeof NAME`. */
const SWITCHES = { CANVAS_RENDERER: true, WEBGL_RENDERER: true, WEBGL_DEBUG: false, FEATURE_SOUND: true, PLUGIN_CAMERA3D: false, PLUGIN_FBINSTANT: false };

const setSwitches = {
  name: 'phaser-switches',
  transform: (code, id) => (id.startsWith(SOURCES) && code.includes('typeof ') ? code.replace(/typeof ([A-Z_0-9]+)\b/g, (text, name) => (name in SWITCHES ? String(SWITCHES[name]) : text)) : null),
};

/** The picked parts as one ES module, its default export the `Phaser` object. */
export async function buildPhaser() {
  const result = await build({
    configFile: false,
    envFile: false,
    publicDir: false,
    logLevel: 'error',
    resolve: { alias: { 'phaser-src': SOURCES } },
    plugins: [setSwitches],
    build: { write: false, minify: false, target: 'es2022', lib: { entry: ENTRY, formats: ['es'], fileName: 'phaser' } },
  });
  return result[0].output[0].code;
}

const ID = '\0phaser';
let code = null;

/** The Vite plugin: `phaser` is that module. */
export const phaserParts = () => ({
  name: 'phaser-parts',
  enforce: 'pre',
  config: () => ({ optimizeDeps: { exclude: ['phaser'] } }),
  resolveId: (id) => (id === 'phaser' ? ID : null),
  load: (id) => (id === ID ? (code ??= buildPhaser()) : null),
});
