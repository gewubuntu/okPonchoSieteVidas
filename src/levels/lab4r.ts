// GDD-ART-06: lab-4r, a World 4 test level in the ruins (its place, `ruinas`), opened with `?level=lab-4r` (GDD-UI-02), to show Las
// Ruinas' look: the backdrop, every kind of ruins ground tile and the decor. Like the other labs it has three ofrendas and no exit (GDD-TEC-04).
// 90 x 17 tiles (three screens), the floor's top at row 13 (y = 208). Left to right: A, two terraces of masonry; B, a stela one tile wide;
// C, a lintel standing free, to walk under; D, a slab standing free in the air; E, a tower with two steps up to it; F, a pit 4 tiles wide,
// open to the level's bottom; G, a ramp of four slope tiles down to a lower floor at row 15 (y = 240). No enemies. The glide and the wall
// cling are on.
import { TILE } from '../config/tuning';
import type { Level, Ofrenda } from '../sim/run';
import { parseTiles } from '../sim/tilemap';

/** GDD-UI-02: its id, which its address names. */
export const LAB_4R_ID = 'lab-4r';

const WIDTH = 90;
const HEIGHT = 17;

/** The floor's top row (y = 208). */
export const LAB_4R_FLOOR_ROW = 13;

/** A, the terraces: the lower step columns 7 to 14, rows 11 and 12; the upper step columns 9 to 12, rows 9 and 10 (2 tiles a step). */
export const LAB_4R_TERRACES = { lowerCol0: 7, lowerCol1: 14, lowerRow: 11, upperCol0: 9, upperCol1: 12, upperRow: 9 } as const;

/** B, the stela: column 18, rows 10 to 12, one tile wide and three tall (its top at y 160): a jump climbs it (GDD-WLD-03). */
export const LAB_4R_STELA = { col: 18, row0: 10, row1: 12 } as const;

/**
 * C, the lintel: one row of masonry, row 9, columns 21 to 27, standing free with no jambs: a lintel to walk under (rows 10 to 12 open,
 * 48 px), and to stand on with a jump from the stela's top.
 */
export const LAB_4R_LINTEL = { row: 9, col0: 21, col1: 27 } as const;

/** D, the slab: columns 33 to 38, rows 5 and 6, standing free, its bottom at y 112, 96 px over the floor's top. */
export const LAB_4R_SLAB = { col0: 33, col1: 38, row0: 5, row1: 6 } as const;

/**
 * E, the tower: steps columns 40 and 41 from row 10 and columns 42 and 43 from row 8, the tower columns 44 to 53 from row 6, all down to
 * row 12. Its right side has no steps: a face of 7 tiles (112 px) down to the floor, higher than a jump peaks (56.4 px, GDD-MOV-02) or a
 * jump with one kick off a wall (104.8 px, GDD-MOV-08), so the way right is a drop, not meant to be climbed back.
 */
export const LAB_4R_TOWER = { step1Col0: 40, step1Col1: 41, step1Row: 10, step2Col0: 42, step2Col1: 43, step2Row: 8, col0: 44, col1: 53, row: 6 } as const;

/** F, the pit: columns 60 to 63, 4 tiles, open down to the level's bottom (World 4's gaps follow World 3's rule: 6 at the same height, GDD-WLD-03). */
export const LAB_4R_PIT = { col0: 60, col1: 63 } as const;

/** G, the ramp: columns 76 to 79, F f at row 13 and F f at row 14 (GDD-MOV-09), 32 px down to the lower floor. */
export const LAB_4R_RAMP = { col0: 76, col1: 79 } as const;
const RAMP = ['F', 'f', 'F', 'f'] as const;

/** The lower floor past the ramp, its top at row 15 (y = 240), to the level's end. */
export const LAB_4R_LOWER = { col0: LAB_4R_RAMP.col1 + 1, row: 15 } as const;

/** The row the ground of column `col` starts at (it is solid from there to the level's bottom); none in the pit. */
function groundRow(col: number): number {
  if (col >= LAB_4R_PIT.col0 && col <= LAB_4R_PIT.col1) return Infinity;
  if (col < LAB_4R_RAMP.col0) return LAB_4R_FLOOR_ROW;
  // Each ramp tile stands on the tile under it: the first two on row 14, the last two on row 15.
  if (col <= LAB_4R_RAMP.col1) return col - LAB_4R_RAMP.col0 < 2 ? LAB_4R_FLOOR_ROW + 1 : LAB_4R_FLOOR_ROW + 2;
  return LAB_4R_LOWER.row;
}

const within = (n: number, lo: number, hi: number): boolean => n >= lo && n <= hi;

/** Whether the masonry of features A to E fills (`col`, `row`); each but the lintel and the slab stands on the floor, down to row 12. */
function masonry(col: number, row: number): boolean {
  const t = LAB_4R_TERRACES;
  const e = LAB_4R_TOWER;
  const l = LAB_4R_LINTEL;
  const s = LAB_4R_SLAB;
  const onFloor = (col0: number, col1: number, row0: number): boolean => within(col, col0, col1) && within(row, row0, LAB_4R_FLOOR_ROW - 1);
  return (
    onFloor(t.lowerCol0, t.lowerCol1, t.lowerRow) ||
    onFloor(t.upperCol0, t.upperCol1, t.upperRow) ||
    onFloor(LAB_4R_STELA.col, LAB_4R_STELA.col, LAB_4R_STELA.row0) ||
    (row === l.row && within(col, l.col0, l.col1)) ||
    (within(col, s.col0, s.col1) && within(row, s.row0, s.row1)) ||
    onFloor(e.step1Col0, e.step1Col1, e.step1Row) ||
    onFloor(e.step2Col0, e.step2Col1, e.step2Row) ||
    onFloor(e.col0, e.col1, e.row)
  );
}

export const LAB_4R_ROWS: readonly string[] = Array.from({ length: HEIGHT }, (_, row) =>
  Array.from({ length: WIDTH }, (_tile, col) => {
    if (row >= groundRow(col) || masonry(col, row)) return '#';
    const ramp = col - LAB_4R_RAMP.col0;
    if (ramp >= 0 && ramp < RAMP.length && row === groundRow(col) - 1) return RAMP[ramp]!;
    return '.';
  }).join(''),
);

const onGround = (col: number, row = LAB_4R_FLOOR_ROW): { x: number; y: number } => ({ x: col * TILE + TILE / 2, y: row * TILE });

/** Poncho starts on the floor at column 3. */
export const LAB_4R_SPAWN = onGround(3);

/** One on the floor past the terraces (column 16), one on the tower's top (column 49, y 96), one on the floor past the pit (column 72). */
export const LAB_4R_OFRENDAS: readonly Ofrenda[] = [
  { id: 'lab-4r-1', ...onGround(16) },
  { id: 'lab-4r-2', ...onGround(49, LAB_4R_TOWER.row) },
  { id: 'lab-4r-3', ...onGround(72) },
];

export const LAB_4R_LEVEL: Level = {
  world: parseTiles(LAB_4R_ROWS),
  spawn: LAB_4R_SPAWN,
  ofrendas: LAB_4R_OFRENDAS,
  spikes: [],
  crumbles: [],
  springs: [],
  platforms: [],
  tacos: [],
  pinatas: [],
  doors: [],
  keys: [],
  fragiles: [],
  enemies: [],
  // GDD-PRG-01: World 4 is played with the glide and the wall cling.
  abilities: { glide: true, wallCling: true },
};
