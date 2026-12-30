// GDD-WLD-26: lab-5c, a World 5 test level opened with `?level=lab-5c` (GDD-UI-02): 5-1's first three rooms, to play the dive (GDD-MOV-10),
// the water (GDD-WLD-24) and the crust (GDD-WLD-25) before the rest is built. Like the other labs it has three ofrendas and no exit
// (GDD-TEC-04). 136 x 34 tiles, going down to the right. No enemies: nothing in it costs a life. The glide, the wall cling and the dive are on.
//
// La Costra (the crust): columns 2 to 52. Ground at row 12, closed by a cliff 5 tiles high at column 35; at its foot the crust, over water.
// The cliff is too high for a jump and one kick, so the way on is down: through the crust, then right along a flooded tunnel whose roof
// comes down a tile at its end (he has to let go to pass). The veladora stands on the cliff: the way up is out of the trench left of the
// shelf, back through the hole.
// La Sala del Espejo (the mirror room): columns 54 to 81. The exit ledge is 5 tiles over the water, its twin 5 under. Then a dry gallery.
// El Cielo Abierto (the open sky): columns 93 to 135. A balcony 14 tiles over a wide pool; a line of hilos draws one dive after another to
// the far bank.
import { TILE } from '../config/tuning';
import type { Hilo } from '../sim/hilo';
import type { Laja } from '../sim/laja';
import type { Level, Ofrenda } from '../sim/run';
import { parseTiles } from '../sim/tilemap';
import type { Pool } from '../sim/water';

/** GDD-UI-02: its id, which its address names. */
export const LAB_5C_ID = 'lab-5c';

/** The ground's top row in the first room, and the cliff that closes it. */
export const LAB_5C_FLOOR_ROW = 12;
export const LAB_5C_CLIFF = { col: 35, row: 7 } as const;

/** The crust at the cliff's foot, in the ground's top row. */
export const LAB_5C_LAJA: Laja = { col0: 30, col1: 34, row: LAB_5C_FLOOR_ROW };

/** The first pool: the trench and the shelf under the crust, the tunnel and the mirror room, one water; the second: the open sky's. */
export const LAB_5C_POOLS: readonly [Pool, Pool] = [
  { col0: 25, col1: 81, row0: 13, row1: 21 },
  { col0: 93, col1: 129, row0: 22, row1: 31 },
];

/** The mirror room's exit ledge, 5 tiles over the water, and its twin, 5 under: the same columns to the wall, but the ledge starts one before. */
export const LAB_5C_LEDGE = { col0: 74, row: 8 } as const;
export const LAB_5C_TWIN = { col0: 75, col1: 81, row: 17 } as const;

/** The gallery's last column, the balcony over the second pool, and the far bank's first and its top row. */
export const LAB_5C_BALCONY_COL = 92;
export const LAB_5C_BANK = { col: 130, row: 21 } as const;

export const LAB_5C_ROWS: readonly string[] = [
  '##.................................................################.........########################.......................#############',
  '##.................................................################.........########################.......................#############',
  '##.................................................################.........#####################..............................#########',
  '##.................................................################.........#####################..............................#########',
  '##.................................................################...............................................................######',
  '##.................................................############...................................................................######',
  '##.................................................#########......................................................................######',
  '##.................................######################.........................................................................######',
  '##.................................#####################...................##################.....................................######',
  '##.................................###################............................###########.....................................######',
  '##.................................###################............................###########.....................................######',
  '##.................................###################............................###########.....................................######',
  '##############################.....######################.........................###########.....................................######',
  '#########################............................####.........................###########.....................................######',
  '#########################.........................................................###########...........................................',
  '#########################.........................................................###########...........................................',
  '#########################.........................................................###########...........................................',
  '#########################.......#########################..................##################...........................................',
  '#########################.......#########################.........................###########...........................................',
  '#########################.......#########################.........................###########...........................................',
  '#########################.......#########################.........................###########...........................................',
  '#########################.......#############################################################.....................................######',
  '#############################################################################################.....................................######',
  '#############################################################################################.....................................######',
  '#############################################################################################.....................................######',
  '#############################################################################################.....................................######',
  '#############################################################################################.....................................######',
  '#############################################################################################.....................................######',
  '#############################################################################################.....................................######',
  '#############################################################################################.....................................######',
  '#############################################################################################.....................................######',
  '#############################################################################################.....................................######',
  '########################################################################################################################################',
  '########################################################################################################################################',
];

const onGround = (col: number, row: number): { x: number; y: number } => ({ x: col * TILE + TILE / 2, y: row * TILE });

export const LAB_5C_SPAWN = onGround(4, LAB_5C_FLOOR_ROW);

/** One before the crust, one in the gallery after the mirror room, one on the far bank. */
export const LAB_5C_OFRENDAS: readonly Ofrenda[] = [
  { id: 'lab-5c-1', ...onGround(14, LAB_5C_FLOOR_ROW) },
  { id: 'lab-5c-2', ...onGround(86, LAB_5C_LEDGE.row) },
  { id: 'lab-5c-3', ...onGround(133, LAB_5C_BANK.row) },
];

/**
 * The open sky's line of hilos: the middle of his body every 40 px on a run from the balcony that dives at each top and opens his poncho
 * once the water has slowed him to 70 px/s, always going right (a bot's, `lab5c.test.ts` plays it again and takes every one).
 */
export const LAB_5C_HILOS: readonly Hilo[] = [
  [93, 7], [94, 8], [95, 11], [95, 13], [95, 16], [96, 18], [96, 21], [96, 24], [97, 27], [98, 29],
  [100, 27], [101, 25], [101, 22], [102, 19], [102, 16], [104, 14], [105, 16], [106, 19], [106, 21], [106, 24],
  [107, 26], [108, 29], [110, 27], [111, 24], [111, 21], [112, 19], [112, 16], [114, 14], [115, 16], [116, 19],
  [116, 21], [116, 24], [117, 26], [118, 29], [120, 27], [121, 24], [121, 22], [122, 19], [122, 16], [124, 14],
  [125, 16], [125, 19], [126, 21], [126, 24], [127, 26], [128, 29], [129, 27], [129, 24], [129, 21], [129, 18],
].map(([col, row]) => ({ col: col!, row: row! }));

export const LAB_5C_LEVEL: Level = {
  world: parseTiles(LAB_5C_ROWS),
  spawn: LAB_5C_SPAWN,
  ofrendas: LAB_5C_OFRENDAS,
  spikes: [],
  crumbles: [],
  springs: [],
  platforms: [],
  hilos: LAB_5C_HILOS,
  tacos: [],
  pinatas: [],
  doors: [],
  keys: [],
  fragiles: [],
  enemies: [],
  veladora: { col: 38, row: LAB_5C_CLIFF.row - 1 },
  pools: LAB_5C_POOLS,
  lajas: [LAB_5C_LAJA],
  // GDD-PRG-01: World 5 is played with the glide, the wall cling and the dive.
  abilities: { glide: true, wallCling: true, dive: true },
};
