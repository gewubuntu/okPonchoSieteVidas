// Writes Balam's sheet (GDD-BOS-05) to assets/sprites/boss/balam.png: his frames in the order of LOOKS, COLUMNS across, each drawing px 2 x 2 art px.
// The PNG is committed, so only run this after changing the drawing (scripts/art/balam.test.mjs checks it matches).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawFrames, FRAME } from './balam.mjs';
import { sheet } from './enemies1/kit.mjs';
import { encodePng } from './png.mjs';

export const COLUMNS = 6;
export const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'boss', 'balam.png');

/** The bytes of his sheet. */
export function buildBalam(frames = drawFrames()) {
  const grid = sheet(frames.map((f) => f.grid), FRAME, COLUMNS);
  return encodePng(grid.width, grid.height, grid.toRgba());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUT, buildBalam());
  console.log(`wrote ${OUT}`);
}
