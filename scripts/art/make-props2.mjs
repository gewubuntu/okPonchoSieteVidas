// Writes the 8 PR 2 shared gameplay prop sprite sheets to assets/sprites/props/ (GDD-ART-01, GDD-ART-05, GDD-WLD-05):
// spike.png, spring.png, platform.png, crusher.png, door.png, key.png, fragile.png, crumble.png,
// each a 1-row horizontal strip at 2 x 2 art px per drawing px.
// The PNGs are committed; run this after changing scripts/art/props2.mjs (scripts/art/props2.test.mjs checks they match).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSheets2 } from './props2.mjs';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'props');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(outDir, { recursive: true });
  for (const [name, bytes] of Object.entries(renderSheets2())) {
    const file = join(outDir, `${name}.png`);
    writeFileSync(file, bytes);
    console.log(`wrote ${file} (${bytes.length} bytes)`);
  }
}
