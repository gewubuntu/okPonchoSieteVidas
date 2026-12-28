// Writes the UI's sheets to assets/sprites/ui/ (GDD-ART-07, GDD-ART-01, GDD-ART-05), each at 2 x 2 art px per drawing px. The PNGs are
// committed; run this after changing scripts/art/ui.mjs or UI_LOOK (scripts/art/ui.test.mjs checks they match).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderUi } from './ui.mjs';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'ui');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(outDir, { recursive: true });
  for (const [name, bytes] of Object.entries(renderUi())) {
    const file = join(outDir, `${name}.png`);
    writeFileSync(file, bytes);
    console.log(`wrote ${file} (${bytes.length} bytes)`);
  }
}
