// Level 5-4, "El Campanario" (the belfry), World 5's boss arena (GDD-BOS-01, GDD-BOS-06): one screen, 30 x 17 tiles, where Poncho rings La
// Ronca. `#` is solid, `.` is empty. A pool 8 tiles deep between two dry banks, with a step inside each that is the only way back up once she
// has drunk the pool; phase 3 breaks both. The water is hers (`Level.ronca`), so the level has no pools of its own. No ofrendas, exit, hilos
// or veladora.
import type { Level } from '../sim/run';
import { parseTiles } from '../sim/tilemap';
import type { Pool } from '../sim/water';

/** The rows of the arena: its floor's top, the pool's surface full and drunk, the salt's top in phase 3, and the tops of the banks and the steps. */
export const LEVEL_5_4_FLOOR_ROW = 16;
export const LEVEL_5_4_SURFACE_ROW = 8;
export const LEVEL_5_4_LOW_ROW = 12;
export const LEVEL_5_4_CLOUD_ROW = 10;
export const LEVEL_5_4_BANK_ROW = 7;
export const LEVEL_5_4_STEP_ROW = 10;

/** The banks, columns 1 to 4 and 25 to 28, and the steps, columns 5 to 6 and 23 to 24. */
export const LEVEL_5_4_BANKS: readonly Pool[] = [
  { col0: 1, col1: 4, row0: LEVEL_5_4_BANK_ROW, row1: LEVEL_5_4_FLOOR_ROW - 1 },
  { col0: 5, col1: 6, row0: LEVEL_5_4_STEP_ROW, row1: LEVEL_5_4_FLOOR_ROW - 1 },
  { col0: 23, col1: 24, row0: LEVEL_5_4_STEP_ROW, row1: LEVEL_5_4_FLOOR_ROW - 1 },
  { col0: 25, col1: 28, row0: LEVEL_5_4_BANK_ROW, row1: LEVEL_5_4_FLOOR_ROW - 1 },
];

const row = (r: number): string =>
  Array.from({ length: 30 }, (_, c) => (r >= LEVEL_5_4_FLOOR_ROW || c === 0 || c === 29 || LEVEL_5_4_BANKS.some((b) => c >= b.col0 && c <= b.col1 && r >= b.row0) ? '#' : '.')).join('');

/** The arena as it stands in phases 1 and 2. */
export const LEVEL_5_4_ROWS: readonly string[] = Array.from({ length: 17 }, (_, r) => row(r));

/** GDD-BOS-06: 5-4 as a level. Poncho starts on the left bank, and comes back there; in phase 3 on the raft. */
export const LEVEL_5_4: Level = {
  world: parseTiles(LEVEL_5_4_ROWS),
  spawn: { x: 48, y: 112 },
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
  abilities: { glide: true, wallCling: true, dive: true },
  ronca: { x: 240, pool: { col0: 1, col1: 28, row0: LEVEL_5_4_SURFACE_ROW, row1: LEVEL_5_4_FLOOR_ROW - 1 }, low: LEVEL_5_4_LOW_ROW * 16, cloud: LEVEL_5_4_CLOUD_ROW * 16, banks: LEVEL_5_4_BANKS, raft: 144 },
};
