// Writes the 5 shared gameplay prop sprite sheets to assets/sprites/props/ (GDD-ART-01, GDD-ART-05):
// hilo.png, veladora.png, ofrenda.png, pinata.png, exit.png, each a 1-row horizontal strip at 2 x 2 art px per drawing px.
// The PNGs are committed; run this after changing scripts/art/props.mjs (scripts/art/props.test.mjs checks they match).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSheets } from './props.mjs';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'props');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(outDir, { recursive: true });
  for (const [name, bytes] of Object.entries(renderSheets())) {
    const file = join(outDir, `${name}.png`);
    writeFileSync(file, bytes);
    console.log(`wrote ${file} (${bytes.length} bytes)`);
  }
}
