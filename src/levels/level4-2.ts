// GDD-WLD-22: level 4-2, "El Río" (the river), World 4's second: vines over water, and a wall. 217 x 20 tiles, the banks' top at row 15, the river's
// surface at row 17. The river is the pit: falling in costs a life. The glide and the wall cling are on. No tip: the rooms teach.
//
// La Hondonada (the hollow): columns 1 to 56. A dry hollow too wide for a glide, with a vine, and a step back up on its near side only; then a
// bank six tiles up, which the swing reaches late. The first ofrenda on it.
// The river: columns 57 to 111. A Pejelagarto (GDD-ENM-05) alone, under a vine; a Tejedora (GDD-ENM-05) alone, under a lintel; then four vines
// with a Pejelagarto between the second and the third, and the secret over it. The second ofrenda.
// El Patio Inundado (the flooded court): columns 112 to 134. A long vine, a wall too tall for it, and a short vine behind: he swings to the
// wall, holds on, kicks back to the short vine and goes over on its way back.
// El Espejo (the mirror): columns 135 to 171. Three long vines over still water. The third ofrenda.
// Los Rápidos (the rapids): columns 172 to 216. Three vines of three lengths, a Pejelagarto between the first two, a wall of loose
// stones (GDD-WLD-31), and from its top a long glide past the second Pejelagarto. The last Tejedora over the landing, and the exit.
import { TILE } from '../config/tuning';
import type { Crumble } from '../sim/crumble';
import type { Enemy } from '../sim/enemy';
import type { Spike } from '../sim/hazards';
import type { Hilo } from '../sim/hilo';
import type { Liana } from '../sim/liana';
import type { Rio } from '../sim/rio';
import type { Level, Ofrenda } from '../sim/run';
import { parseTiles } from '../sim/tilemap';

/** The top row of the banks, and of the river's water. */
export const LEVEL_4_2_BANK_ROW = 15;
export const LEVEL_4_2_WATER_ROW = 17;

/** The river: each stretch of it, the columns with no ground; under the mirror it stands still. */
export const LEVEL_4_2_RIVER: readonly Rio[] = (
  [[57, 62], [73, 99], [112, 120], [124, 126], [135, 163], [172, 189], [192, 205]] as const
).map(([col0, col1]) => ({ col0, col1, row: LEVEL_4_2_WATER_ROW, ...(col0 === 135 ? { still: true } : {}) }));

export const LEVEL_4_2_ROWS: readonly string[] = [
  '#.......................................................................................................................................................................................................................#',
  '#.......................................................................................................................................................................................................................#',
  '#.........................................................................................................................................................................................###...........................#',
  '#....................................................................................................................###................................................................................................#',
  '#.......................................................................................................................................................................................................................#',
  '#.............................................................................................................................................................................................##........................#',
  '#..............###..............###........................................###...###...........###...............###.....###.............###......###......###................###.....###......#........................#',
  '#..........................................................###....######.................................................###...................................................................#........................#',
  '#........................................................................................###.............####............###...................................................................#................####....#',
  '#....................................###########.........................................................................###...................................................................#........................#',
  '#....................................###########.........................................................................###...................................................................#........................#',
  '#....................................###########.........................................................................###...................................................................#........................#',
  '#....................................###########.........................................................................###...................................................................#........................#',
  '#....................................###########....................###..................................................###..................................................................##........................#',
  '#....................................###########....................###..................................................###..................................................................##.....................####',
  '#############..........########......####################......##########...........................############.........###...########.............................########..................##..............###########',
  '#############..........########......####################......##########...........................############.........###...########.............................########..................##..............###########',
  '###############........##########....####################......##########...........................############.........###...########.............................########..................##..............###########',
  '###############........##########....####################......##########...........................############.........###...########.............................########..................##..............###########',
  '#########################################################......##########...........................############.........###...########.............................########..................##..............###########',
];

const mid = (col: number): number => col * TILE + TILE / 2;
const onGround = (col: number, row: number): { x: number; y: number } => ({ x: mid(col), y: row * TILE });
const hilos = (...at: readonly (readonly [number, number])[]): Hilo[] => at.map(([col, row]) => ({ col, row }));
/** A vine whose anchor is the top of (col, row), `tiles` long. */
const vine = (col: number, row: number, tiles: number): Liana => ({ x: mid(col), y: row * TILE, length: tiles * TILE });
/** A Pejelagarto in the river at column `col`, leaping `rise` tiles over the water, `phase` steps into its loop. */
const gar = (col: number, rise: number, phase = 0): Enemy => ({ kind: 'pejelagarto', x: mid(col), y: LEVEL_4_2_WATER_ROW * TILE, ry: rise * TILE, phase });
/** A Tejedora under the stone at the middle of (col, row - 1), on a thread `drop` tiles long. */
const spider = (x: number, row: number, drop: number): Enemy => ({ kind: 'tejedora', x, y: row * TILE, ry: drop * TILE });

export const LEVEL_4_2_SPAWN = onGround(3, LEVEL_4_2_BANK_ROW);

/** One on the high bank, one before the flooded court, one after the mirror. */
export const LEVEL_4_2_OFRENDAS: readonly Ofrenda[] = [
  { id: '4-2-1', ...onGround(50, LEVEL_4_2_BANK_ROW) },
  { id: '4-2-2', ...onGround(109, LEVEL_4_2_BANK_ROW) },
  { id: '4-2-3', ...onGround(169, LEVEL_4_2_BANK_ROW) },
];

/** The vines, in the order he meets them. */
export const LEVEL_4_2_LIANAS: readonly Liana[] = [
  vine(16, 7, 4),
  vine(33, 7, 4),
  vine(60, 8, 3),
  vine(76, 7, 4),
  vine(82, 7, 4),
  vine(90, 9, 3),
  vine(96, 7, 4),
  vine(115, 7, 5),
  vine(118, 4, 3),
  vine(138, 7, 5),
  vine(147, 7, 5),
  vine(156, 7, 5),
  vine(175, 7, 4),
  vine(184, 7, 5),
  vine(187, 3, 3),
];

/** The Pejelagartos, then the Tejedoras. */
export const LEVEL_4_2_ENEMIES: readonly Enemy[] = [
  gar(60, 3),
  gar(86, 7.5),
  { ...gar(179, 7.5), x: 2874 },
  gar(202, 4, 90),
  spider(mid(69), 8, 4),
  spider(mid(106) + TILE / 2, 9, 5),
  spider(mid(209) + TILE / 2, 9, 5),
];

/** The secret: the third vine's stone, with the candle on it. */
export const LEVEL_4_2_SECRET = { col: 90, row: 8 } as const;

/** The rapids' loose stones, the side of the wall he comes to. */
export const LEVEL_4_2_LOOSE = { col: 190, row0: 6, row1: 12 } as const;

export const LEVEL_4_2_HILOS: readonly Hilo[] = [
  // The hollow: up the vine and over, and two low ones, for who falls short.
  ...hilos([13, 11], [18, 8], [20, 7], [23, 9], [27, 12], [20, 17], [35, 17]),
  // Up to the high bank.
  ...hilos([31, 11], [36, 9], [37, 6], [40, 7]),
  // The first Pejelagarto, and under the first Tejedora.
  ...hilos([58, 11], [62, 8], [63, 7], [65, 9], [67, 11], [71, 12]),
  // The four vines; between the second and the third, up the leap to the secret's stone.
  ...hilos([74, 10], [79, 8], [80, 7], [86, 9], [86, 7], [89, 7], [91, 7], [93, 8], [99, 7], [102, 9], [107, 14]),
  // The court: at the wall, back, and over it.
  ...hilos([113, 11], [118, 9], [120, 8], [120, 4], [122, 3]),
  // The mirror.
  ...hilos([136, 11], [142, 8], [147, 11], [151, 8], [160, 8], [163, 10]),
  // The rapids: the wall, back, over it, and down the long glide.
  ...hilos([173, 11], [179, 7], [187, 8], [189, 4], [190, 2], [194, 4], [198, 7], [201, 8], [203, 10], [205, 12], [210, 13]),
];

/** Balam's old claw marks: where the court's wall is to be held. */
export const LEVEL_4_2_GARRAS: readonly Spike[] = [{ col: 120, row: 9, side: 1 }];

/** GDD-WLD-22: 4-2 as a level, the data the scene plays and the validator checks (GDD-TEC-04). */
export const LEVEL_4_2: Level = {
  world: parseTiles(LEVEL_4_2_ROWS),
  spawn: LEVEL_4_2_SPAWN,
  ofrendas: LEVEL_4_2_OFRENDAS,
  exit: onGround(214, LEVEL_4_2_BANK_ROW - 1),
  spikes: [],
  crumbles: Array.from({ length: LEVEL_4_2_LOOSE.row1 - LEVEL_4_2_LOOSE.row0 + 1 }, (_, i): Crumble => ({ col: LEVEL_4_2_LOOSE.col, row: LEVEL_4_2_LOOSE.row0 + i })),
  crumblesReturn: true,
  crumblesByGrip: true,
  lianas: LEVEL_4_2_LIANAS,
  rios: LEVEL_4_2_RIVER,
  springs: [],
  platforms: [],
  hilos: LEVEL_4_2_HILOS,
  // Before the four vines, and before the rapids.
  tacos: [{ col: 54, row: LEVEL_4_2_BANK_ROW - 1 }, { col: 130, row: LEVEL_4_2_BANK_ROW - 1 }],
  pinatas: [],
  doors: [],
  keys: [],
  fragiles: [],
  enemies: LEVEL_4_2_ENEMIES,
  veladora: { col: LEVEL_4_2_SECRET.col, row: LEVEL_4_2_SECRET.row - 1 },
  garras: LEVEL_4_2_GARRAS,
  // GDD-PRG-01: World 4 is played with the glide and the wall cling.
  abilities: { glide: true, wallCling: true },
};
