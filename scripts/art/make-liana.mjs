// Writes World 4's liana to assets/sprites/selva/ (GDD-WLD-19 "Look", GDD-ART-06): liana-vine.png (one repeat of the vine, 6 x 16 game px)
// and liana-grip.png (the leafy grip, 12 x 12 game px, the touch box).
// The PNGs are committed, so only run this after changing the drawing (scripts/art/liana.test.mjs checks they match).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawLianaGrip, drawLianaVine } from './liana.mjs';
import { encodePng } from './png.mjs';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'selva');

const png = (grid) => encodePng(grid.width, grid.height, grid.toRgba());

/** The PNG bytes of every image, by file name. */
export function buildLiana() {
  return {
    'liana-vine.png': png(drawLianaVine()),
    'liana-grip.png': png(drawLianaGrip()),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(outDir, { recursive: true });
  for (const [name, bytes] of Object.entries(buildLiana())) {
    writeFileSync(join(outDir, name), bytes);
    console.log(`wrote ${join(outDir, name)}`);
  }
}
