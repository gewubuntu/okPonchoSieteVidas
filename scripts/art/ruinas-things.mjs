// World 4's things in Las Ruinas (GDD-ART-06), drawn in code in the Selva's palette at 4 x 4 art pixels per game pixel, light from the upper
// left (GDD-ART-05): the loose stone (GDD-WLD-31), the cat's-claw vine on a floor and on a wall (GDD-WLD-32), Balam's old claw marks
// (GDD-WLD-21) and the carved vent of a corriente (GDD-WLD-20). Each is one 16 x 16 game px tile. What he touches carries the outline; the marks, scenery, and the vent, a tile of the floor, have none.
import { Cells, S } from './cells.mjs';
import { outlined } from './liana.mjs';
import { Grid } from './raster.mjs';
import { SELVA_PALETTE as P } from './selva.mjs';

/** The sheet's frames, in order. */
export const THING_LOOKS = ['sillar', 'sillarFlash', 'thornFloor', 'thornWall', 'garras', 'vent'];

const INK = { L: P.stoneLit, S: P.stone, s: P.stoneShade, W: P.sunlight, d: P.mossDeep, m: P.moss, M: P.mossLit, t: P.terraShade, T: P.terra, J: P.jadeDeep, b: P.bark };
function fromRows(rows) {
  const c = new Cells(16, 16);
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') c.set(x, y, INK[ch]); }));
  return c;
}

/**
 * The loose stone: one pale block by itself, no moss and no joint running on into the next (the firm masonry has both), its lower right corner
 * broken off and a crack across it. In its flash the face is as pale as sunlight and the crack gapes dark.
 */
const SILLAR = [
  'LLLLLLLLLLLLLLLL',
  'LLLLLLLLLLLLLLLL',
  'LLSSSSSSsSSSSSSS',
  'LLSSSSSSsSSSSSss',
  'LLSSSSSsSSSSSSss',
  'LLSSSSSssSSSSSss',
  'LLSSSSSSSsSSSSss',
  'LLSSSSSSSssSSSss',
  'LLSSSSSSSSSsssss',
  'LLSSsSSSSSSSSsss',
  'LLSSSsSSSSSSSSss',
  'LLSSSSSSSSSSSSss',
  'LLSSSSSSSSSSssss',
  'LLssSSSSSSSsssss',
  'ssssssssssssss..',
  'sssssssssssss...',
];
const flash = (rows) => rows.map((r) => r.replaceAll('S', 'W').replaceAll('L', 'W').replaceAll('s', 'b'));

/** The vine on a floor: a tangle of stems, each thorn hooked like a claw with a pale tip, all of it in the tile's lower half. */
const THORN_FLOOR = [
  ...Array(8).fill('................'),
  '.WW.......WW....',
  '.WWW.....WWW....',
  '..TWW.WW.TTW..WW',
  '..TTT.WWWTTT.WWW',
  '.dmmTdTTWmmmdTTW',
  'dmMMmmmTTmMMmmTT',
  'mMMdmMMmmMmdmMMm',
  'mmdddmmddmddddmm',
];
/** The vine on the wall at its left: the stem runs up the stone, its claws point out into the shaft, pale at the tip. */
const THORN_WALL = [
  'mMmd............',
  'dmMm.WW.........',
  'dmmTTWW.........',
  '.dmTTT..........',
  '.dmm............',
  'dmMm............',
  'mMmd............',
  'mMm..WW.........',
  'dmmTTWW.........',
  'dmmTTT..........',
  'dmd.............',
  'mMm..WW.........',
  'mMmTTWW.........',
  'mmTTT...........',
  'dmd.............',
  'mMm.............',
];
/** Three grooves cut down and inwards from the face, which is the tile's right edge. Each is dark, lit along its lower lip. */
const GARRAS = [
  '..............JJ',
  '............JJJJ',
  '..........JJJJLL',
  '........JJJJLL..',
  '.......JJJLL..JJ',
  '........LL..JJJJ',
  '..........JJJJLL',
  '........JJJJLL..',
  '......JJJJLL....',
  '.....JJJLL....JJ',
  '......LL....JJJJ',
  '..........JJJJLL',
  '........JJJJLL..',
  '.......JJJLL....',
  '........LL......',
  '................',
];

/** The stone air rises from: a pale lip, and under it two slots cut through it, warm light in them, a step carved round each. */
const VENT = [
  'WWWWWWWWWWWWWWWW',
  'LLLLLLLLLLLLLLLL',
  'SSSSSSSSSSSSSSSS',
  'ssJJJJssssJJJJss',
  'SsJTTJsSSsJTTJsS',
  'SsJTWJsSSsJTWJsS',
  'SsJTWJsSSsJTWJsS',
  'SsJTWJsSSsJTWJsS',
  'SsJTTJsSSsJTTJsS',
  'SsJttJsSSsJttJsS',
  'SsJttJsSSsJttJsS',
  'SsJJJJsSSsJJJJsS',
  'SssssssSSssssssS',
  'SSSSSSSSSSSSSSSS',
  'SSssSSssSSssSSss',
  'ssssssssssssssss',
];

/** A tile outlined as part of a row or a column of its own kind: no line where the next one joins on. */
function joined(rows, across, down) {
  const c = fromRows(rows);
  const many = new Cells(16 * (2 * across + 1), 16 * (2 * down + 1));
  for (let y = 0; y < many.h; y++) for (let x = 0; x < many.w; x++) many.set(x, y, c.get(x % 16, y % 16));
  const g = outlined(many);
  const out = new Grid(16 * S, 16 * S);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.set(x, y, g.get(x + across * 16 * S, y + down * 16 * S));
  return out;
}

const DRAW = {
  sillar: () => outlined(fromRows(SILLAR)),
  sillarFlash: () => outlined(fromRows(flash(SILLAR))),
  thornFloor: () => joined(THORN_FLOOR, 1, 0),
  thornWall: () => joined(THORN_WALL, 0, 1),
  garras: () => fromRows(GARRAS).scaled(),
  vent: () => fromRows(VENT).scaled(),
};

export const drawThing = (look) => DRAW[look]();

/** The sheet: one row of the frames. */
export function drawThings() {
  const sheet = new Grid(THING_LOOKS.length * 16 * S, 16 * S);
  THING_LOOKS.forEach((look, i) => {
    const g = drawThing(look);
    for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) sheet.set(i * g.width + x, y, g.get(x, y));
  });
  return sheet;
}
