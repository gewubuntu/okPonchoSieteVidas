// Writes World 5's (Cenote) art to assets/sprites/cenote/ (GDD-ART-06). Its rooms are one picture a level, a pixel of them a game px: rock-<place>.png and
// back-<place>.png, as large as the level, and far-<place>.png and near-<place>.png, strips that repeat every 480 px; sky.png, rim.png,
// net.png, laja.png and muro.png are shared, and water.png and salt.png are the boss's arena's.
// The sheets of its animals (GDD-ENM-06), jicotea.png, dama.png, anguila.png and anguila-strike.png, and of La Ronca (GDD-BOS-06), ronca.png and ronca-clapper.png,
// have 2 art px to a drawing px.
// Beside them src/ui/scenery/caveCells.ts: what of a level's pictures is seen where, so the game draws no more (GDD-TEC-03).
// The PNGs are committed, so run this after changing the drawing or the map of a World 5 level (`scripts/art/cenote.test.mjs` checks they match).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cellsModule } from './cenote/cells.mjs';
import { loadLevels } from './cenote/levels.mjs';
import { buildPictures, buildShared } from './cenote/pictures.mjs';
import * as ronca from './cenote/ronca.mjs';
import { sheet } from './enemies1/kit.mjs';
import * as anguila from './enemies5/anguila.mjs';
import * as dama from './enemies5/dama.mjs';
import * as jicotea from './enemies5/jicotea.mjs';
import { encodePng } from './png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = join(root, 'assets', 'sprites', 'cenote');
export const cellsFile = join(root, 'src', 'ui', 'scenery', 'caveCells.ts');

/** A picture's PNG bytes. */
export const pngOf = (pix) => encodePng(pix.w, pix.h, pix.toRgba());

/** The animals' sheets and La Ronca's by file name, art px. */
export const sheets = () => ({
  'jicotea.png': sheet(jicotea.drawFrames(), jicotea.FRAME, jicotea.LOOKS.length),
  'dama.png': sheet(dama.drawFrames(), dama.FRAME, dama.LOOKS.length),
  'anguila.png': sheet(anguila.drawFrames(), anguila.FRAME, anguila.LOOKS.length),
  'anguila-strike.png': sheet(anguila.drawStrikes(), anguila.STRIKE.frame, anguila.STRIKE.looks.length),
  'ronca.png': sheet(ronca.drawFrames(), ronca.FRAME, ronca.CRACKED),
  'ronca-clapper.png': sheet(ronca.drawClapper(), ronca.CLAPPER.frame, ronca.CLAPPER.looks.length),
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { levels, backingAt, skyWindows } = await loadLevels();
  mkdirSync(outDir, { recursive: true });
  const pictures = buildPictures(levels, backingAt);
  writeFileSync(cellsFile, cellsModule(pictures, levels, skyWindows));
  console.log(`wrote ${cellsFile}`);
  for (const [name, pix] of Object.entries({ ...buildShared(), ...pictures })) {
    writeFileSync(join(outDir, name), pngOf(pix));
    console.log(`wrote ${join(outDir, name)} (${pix.w} x ${pix.h})`);
  }
  for (const [name, grid] of Object.entries(sheets())) {
    writeFileSync(join(outDir, name), encodePng(grid.width, grid.height, grid.toRgba()));
    console.log(`wrote ${join(outDir, name)} (${grid.width} x ${grid.height})`);
  }
}
