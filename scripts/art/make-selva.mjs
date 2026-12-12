// Writes World 4's (Selva) art for 4-1 Las Ruinas to assets/sprites/selva/ (GDD-ART-06): sky-strips.png (two 1920 x 2 dither strips),
// sun.png (the low sun, 104 x 104), cloud-0.png to cloud-2.png (one per streak), far-ruinas.png (the far city in the haze, 1920 x 464),
// mid-ruinas.png (the jade forest and dark ruins, 1920 x 528), ground.png (46 frames of 64 x 64: World 1's 28, then the deep tile, the
// faces, the underside, the tops with an open side and the one-tile ledge, two versions each) and decor.png (seven frames of 64 x 160).
// The flat sky bands and the foot (#182427) are drawn flat by the game.
// The PNGs are committed, so only run this after changing the drawing (scripts/art/selva.test.mjs checks they match).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawCloudImages, drawDecor, drawFar, drawGround, drawMid, drawSkyStrips, drawSun } from './selva.mjs';
import { encodePng } from './png.mjs';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'selva');

const png = (grid) => encodePng(grid.width, grid.height, grid.toRgba());

/** The PNG bytes of every image, by file name. */
export function buildSelva() {
  const clouds = Object.fromEntries(drawCloudImages().map((grid, i) => [`cloud-${i}.png`, png(grid)]));
  return {
    'sky-strips.png': png(drawSkyStrips()),
    'sun.png': png(drawSun()),
    ...clouds,
    'far-ruinas.png': png(drawFar()),
    'mid-ruinas.png': png(drawMid()),
    'ground.png': png(drawGround()),
    'decor.png': png(drawDecor()),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(outDir, { recursive: true });
  for (const [name, bytes] of Object.entries(buildSelva())) {
    writeFileSync(join(outDir, name), bytes);
    console.log(`wrote ${join(outDir, name)}`);
  }
}
