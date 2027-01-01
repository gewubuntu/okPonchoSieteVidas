// Writes World 4's things in Las Ruinas to assets/sprites/selva/things.png (GDD-ART-06, `ruinas-things.mjs`), one row of 16 x 16 game px frames.
// The PNG is committed, so only run this after changing the drawing (scripts/art/ruinas-things.test.mjs checks it matches).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from './png.mjs';
import { drawThings } from './ruinas-things.mjs';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'selva', 'things.png');

export function buildThings() {
  const g = drawThings();
  return encodePng(g.width, g.height, g.toRgba());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(out, buildThings());
  console.log(`wrote ${out}`);
}
