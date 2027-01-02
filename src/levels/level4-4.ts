// Level 4-4, "El Santuario" (the sanctuary), World 4's boss arena (GDD-BOS-01, GDD-BOS-05): one screen, 30 x 17 tiles, where Poncho meets
// Balam. `#` is solid, `.` is empty. A roofless hall on the pyramid's crown between two lintels; from each hangs a pillar, which makes a chimney
// with the side wall. His first hit brings the pillars down and the three lianas with them; his second breaks the slab in the middle of the
// floor, and warm air rises from under it. No pit, and no ofrendas, exit, hilos or veladora.
import type { Balam, Block } from '../sim/balam';
import type { Level } from '../sim/run';
import { parseTiles } from '../sim/tilemap';

/** The row of the floor's top. */
export const LEVEL_4_4_FLOOR_ROW = 15;
/** The pillars, one tile wide, open underneath so that he and Poncho pass. */
export const LEVEL_4_4_PILLARS: readonly Block[] = [
  { col0: 6, col1: 6, row0: 2, row1: 10 },
  { col0: 23, col1: 23, row0: 2, row1: 10 },
];
const LINTELS: readonly Block[] = [
  { col0: 0, col1: 6, row0: 0, row1: 1 },
  { col0: 23, col1: 29, row0: 0, row1: 1 },
];

const stone = (c: number, r: number): boolean => r >= LEVEL_4_4_FLOOR_ROW || c === 0 || c === 29 || [...LEVEL_4_4_PILLARS, ...LINTELS].some((b) => c >= b.col0 && c <= b.col1 && r >= b.row0 && r <= b.row1);
/** The arena as it stands in phase 1. */
export const LEVEL_4_4_ROWS: readonly string[] = Array.from({ length: 17 }, (_, r) => Array.from({ length: 30 }, (__, c) => (stone(c, r) ? '#' : '.')).join(''));

const BALAM_ARENA: Balam = {
  x: 336,
  floor: LEVEL_4_4_FLOOR_ROW * 16,
  walls: [16, 464],
  pillars: LEVEL_4_4_PILLARS,
  slab: { col0: 13, col1: 16, row0: LEVEL_4_4_FLOOR_ROW, row1: LEVEL_4_4_FLOOR_ROW },
  breath: { col0: 13, col1: 16, row0: 4, row1: LEVEL_4_4_FLOOR_ROW },
  roar: { col0: 7, col1: 22, row0: 4, row1: LEVEL_4_4_FLOOR_ROW - 1 },
  stones: [25, 87, 393, 455],
};

/** GDD-BOS-05: 4-4 as a level. Poncho starts on the left of the hall, beside a chimney, and comes back there. */
export const LEVEL_4_4: Level = {
  world: parseTiles(LEVEL_4_4_ROWS),
  spawn: { x: 136, y: LEVEL_4_4_FLOOR_ROW * 16 },
  ofrendas: [],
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
  // GDD-BOS-05: they hang from stone rings that are only drawn, and are out of reach until his first hit.
  lianas: [136, 240, 344].map((x) => ({ x, y: 96, length: 64 })),
  // GDD-WLD-21: his old claw marks, where to hold on.
  garras: [{ col: 1, row: 7, side: -1 }, { col: 28, row: 7, side: 1 }],
  abilities: { glide: true, wallCling: true },
  balam: BALAM_ARENA,
};
