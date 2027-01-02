// Writes the enemy sprites to assets/sprites/enemies/ (GDD-ENM-02, GDD-ENM-03, GDD-ENM-04, GDD-ART-05): World 1's alacran.png, zopilote.png,
// cactus.png and tlacuache.png, World 2's paloma.png, chapulin.png and trompo.png, World 3's murcielago.png, armadillo.png and cacomixtle.png, World 4's rana.png, pejelagarto.png, tejedora.png and mono.png (GDD-ENM-05), and poof.png, each one row of
// its frames in the order of its module's LOOKS, each frame FRAME.w x FRAME.h drawing px (2 x 2 art px each). The drawings are in
// scripts/art/enemies1/, scripts/art/enemies2/ and scripts/art/enemies3/. The PNGs are committed, so only run this after changing a drawing
// (scripts/art/enemies1.test.mjs, scripts/art/enemies2.test.mjs and scripts/art/enemies3.test.mjs check they match).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as alacran from './enemies1/alacran.mjs';
import * as cactus from './enemies1/cactus.mjs';
import { sheet } from './enemies1/kit.mjs';
import * as poof from './enemies1/poof.mjs';
import * as tlacuache from './enemies1/tlacuache.mjs';
import * as zopilote from './enemies1/zopilote.mjs';
import * as chapulin from './enemies2/chapulin.mjs';
import * as paloma from './enemies2/paloma.mjs';
import * as trompo from './enemies2/trompo.mjs';
import * as armadillo from './enemies3/armadillo.mjs';
import * as cacomixtle from './enemies3/cacomixtle.mjs';
import * as murcielago from './enemies3/murcielago.mjs';
import * as mono from './enemies4/mono.mjs';
import * as pejelagarto from './enemies4/pejelagarto.mjs';
import * as rana from './enemies4/rana.mjs';
import * as tejedora from './enemies4/tejedora.mjs';
import { encodePng } from './png.mjs';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'enemies');

/** The drawing modules, by the name of their sheet. */
export const KINDS = { alacran, zopilote, cactus, tlacuache, paloma, chapulin, trompo, murcielago, armadillo, cacomixtle, rana, pejelagarto, tejedora, mono, poof };

const png = (grid) => encodePng(grid.width, grid.height, grid.toRgba());

/** A kind's sheet in art px: its frames in one row. */
export const enemySheet = (m, frames = m.drawFrames()) => sheet(frames.map((f) => f.grid), m.FRAME, m.LOOKS.length);

/** The PNG bytes of every sheet, by file name. */
export function buildEnemies() {
  return Object.fromEntries(Object.entries(KINDS).map(([name, m]) => [`${name}.png`, png(enemySheet(m))]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(outDir, { recursive: true });
  for (const [name, bytes] of Object.entries(buildEnemies())) {
    writeFileSync(join(outDir, name), bytes);
    console.log(`wrote ${join(outDir, name)}`);
  }
}
