// GDD-WLD-19, GDD-TEC-04: lab-4l, the lianas' lab, a World 4 test level in the ruins (its place, `ruinas`), opened with `?level=lab-4l`
// (GDD-UI-02), to measure what a liana flings and to try the combos 4-1 and 4-2 will use. Like the other labs it has three ofrendas and no
// exit (GDD-TEC-04). 17 rows, the floor's top at row 13 (y = 208), over safe ground: no pit. Left to right: three stations, a 3-, a 4- and
// a 5-tile liana, each over its own strip of floor under a frieze whose dentils, one every second column from the anchor's, read a fling's
// length; a chain of two 4-tile lianas; a 5-tile liana beside a high ledge that, from the left, only a late let-go of that liana reaches,
// whose right face is the wall a kick off it reaches the last liana from, a 3-tile one, whose back swing is the way back onto the ledge. No
// enemies. The glide and the wall cling are on. Where each stands is the main session's, Proposed, and measured with the build
// (`lab4l.test.ts`).
import { TILE } from '../config/tuning';
import type { Liana } from '../sim/liana';
import type { Level, Ofrenda } from '../sim/run';
import { parseTiles } from '../sim/tilemap';

/** GDD-UI-02: its id, which its address names. */
export const LAB_4L_ID = 'lab-4l';

const WIDTH = 148;
const HEIGHT = 17;

/** The floor's top row (y = 208). */
export const LAB_4L_FLOOR_ROW = 13;

/** The frieze, one row of masonry over the stations, the chain and the two lianas after them (y 16 to 32), and the dentils' row under it (y 32 to 48). */
export const LAB_4L_FRIEZE_ROW = 1;
export const LAB_4L_DENTIL_ROW = 2;

/**
 * The three stations, left to right: a 3-, a 4- and a 5-tile liana, each anchored under a block of masonry one tile wide hanging from the
 * frieze, in column `col` (the anchor's x is the column's middle), so that every grip rests at y 144 (`anchorY + length`). `strip` is the
 * tiles from the anchor's column to the next station's, the stretch of floor its flings land on; the dentils stand every second column from
 * the anchor's column on.
 */
export const LAB_4L_STATIONS = [
  { col: 16, anchorY: 96, length: 48, strip: 14 },
  { col: 30, anchorY: 80, length: 64, strip: 20 },
  { col: 50, anchorY: 64, length: 80, strip: 24 },
] as const;

/** The chain: two 4-tile lianas, grips at y 144, their anchors `gap` tiles apart, from column `col` on, hung under the frieze. */
export const LAB_4L_CHAIN = { col: 82, anchorY: 80, length: 64, gap: 6 } as const;

/**
 * The high ledge: a 5-tile liana anchored in column `col` at y 48 (its grip rests at y 128) and, right of it, a ledge of masonry from the
 * floor up to `row`, columns `col0` to `col1`, its left face as near the arc as the validator allows (a body box reaches 62.57 px right of the
 * anchor, the face is 72 px).
 */
export const LAB_4L_LEDGE = { col: 106, anchorY: 48, length: 80, col0: 111, col1: 114, row: 6 } as const;

/** The wall-kick catch: a 3-tile liana anchored in column `col` at y `anchorY`, beside the ledge's right face, which is its wall. */
export const LAB_4L_KICK = { col: 118, anchorY: 48, length: 48 } as const;

const anchorAt = (col: number, anchorY: number, length: number): Liana => ({ x: col * TILE + TILE / 2, y: anchorY, length });

/** Every liana of the level, in the order of the stations, the chain, the ledge's and the kick's. */
export const LAB_4L_LIANAS: readonly Liana[] = [
  ...LAB_4L_STATIONS.map((s) => anchorAt(s.col, s.anchorY, s.length)),
  anchorAt(LAB_4L_CHAIN.col, LAB_4L_CHAIN.anchorY, LAB_4L_CHAIN.length),
  anchorAt(LAB_4L_CHAIN.col + LAB_4L_CHAIN.gap, LAB_4L_CHAIN.anchorY, LAB_4L_CHAIN.length),
  anchorAt(LAB_4L_LEDGE.col, LAB_4L_LEDGE.anchorY, LAB_4L_LEDGE.length),
  anchorAt(LAB_4L_KICK.col, LAB_4L_KICK.anchorY, LAB_4L_KICK.length),
];

/** Every anchor's column and its y, which each hanging block of masonry runs down to from the dentils' row. */
const ANCHORS: readonly { readonly col: number; readonly anchorY: number }[] = [
  ...LAB_4L_STATIONS,
  LAB_4L_CHAIN,
  { col: LAB_4L_CHAIN.col + LAB_4L_CHAIN.gap, anchorY: LAB_4L_CHAIN.anchorY },
  LAB_4L_LEDGE,
  LAB_4L_KICK,
];

/** The columns the dentils stand in: every second column from each station's anchor's on, to the column before the next station's. */
export const LAB_4L_DENTILS: readonly number[] = LAB_4L_STATIONS.flatMap((s) => Array.from({ length: s.strip / 2 }, (_, i) => s.col + 2 * i));

/** The frieze's columns: over the three strips, the chain's two anchors, the ledge's liana and the kick's. */
const friezeAt = (col: number): boolean => {
  const last = LAB_4L_STATIONS[LAB_4L_STATIONS.length - 1]!;
  const chainEnd = LAB_4L_CHAIN.col + LAB_4L_CHAIN.gap;
  return (
    (col >= LAB_4L_STATIONS[0].col && col < last.col + last.strip) ||
    (col >= LAB_4L_CHAIN.col && col <= chainEnd) ||
    col === LAB_4L_LEDGE.col ||
    col === LAB_4L_KICK.col
  );
};

const within = (n: number, lo: number, hi: number): boolean => n >= lo && n <= hi;

/** Whether the masonry fills (`col`, `row`), the floor's rows apart: the frieze, the dentils, the hanging blocks and the ledge (down to the floor). */
function masonry(col: number, row: number): boolean {
  const l = LAB_4L_LEDGE;
  if (row === LAB_4L_FRIEZE_ROW && friezeAt(col)) return true;
  if (row === LAB_4L_DENTIL_ROW && LAB_4L_DENTILS.includes(col)) return true;
  if (ANCHORS.some((a) => a.col === col && within(row, LAB_4L_DENTIL_ROW, a.anchorY / TILE - 1))) return true;
  return within(col, l.col0, l.col1) && row >= l.row;
}

export const LAB_4L_ROWS: readonly string[] = Array.from({ length: HEIGHT }, (_, row) =>
  Array.from({ length: WIDTH }, (_tile, col) => (row >= LAB_4L_FLOOR_ROW || masonry(col, row) ? '#' : '.')).join(''),
);

const onGround = (col: number, row = LAB_4L_FLOOR_ROW): { x: number; y: number } => ({ x: col * TILE + TILE / 2, y: row * TILE });

/** Poncho starts on the floor at column 3. */
export const LAB_4L_SPAWN = onGround(3);

/** One on the floor between the stations and the chain, one on the floor past the kick's liana, one on the ledge's top. */
export const LAB_4L_OFRENDAS: readonly Ofrenda[] = [
  { id: 'lab-4l-1', ...onGround(72) },
  { id: 'lab-4l-2', ...onGround(136) },
  { id: 'lab-4l-3', ...onGround(113, LAB_4L_LEDGE.row) },
];

export const LAB_4L_LEVEL: Level = {
  world: parseTiles(LAB_4L_ROWS),
  spawn: LAB_4L_SPAWN,
  ofrendas: LAB_4L_OFRENDAS,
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
  lianas: LAB_4L_LIANAS,
};
