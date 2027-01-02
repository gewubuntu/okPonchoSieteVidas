// GDD-WLD-27: level 5-2, "El Río Dormido" (the sleeping river), World 5's second: one long dark river, and something in it that hears a splash.
// 220 x 34 tiles, one surface at row 14 all along. The glide, the wall cling and the dive are on.
//
// El Ojo de Agua (the spring): columns 11 to 33. A column of bubbles (GDD-WLD-24) before a grille of roots whose foot is 5 tiles under: a shut
// poncho comes up again, a dive gets below it.
// La Tapa (the lid): columns 40 to 57. A Jicotea (GDD-ENM-06) asleep like a cork in a well 3 wide; the way on is 9 under, on her back.
// La Ventana (the window): columns 61 to 71. He walks over a closed chamber where a Dama Blanca rushes at one drip after another. Then the
// first ofrenda.
// La Que Oye (she who hears): columns 81 to 101. The way on is an upright crust under a tooth of rock (GDD-WLD-25). He splashes, she breaks it.
// La Catedral de Raíces (the root cathedral): columns 112 to 147. Under a curtain of roots, then a launch between a root and a wall, and kicks,
// to a gallery 9 over the water. The second ofrenda is on the bank before it, the third in the gallery.
// Dos Llaves (two keys): columns 148 to 204. Down without a sound past a Dama, a dive onto a Jicotea, and under the last roots, 9 under, before
// she arrives. Bubbles all round the Jicotea send back whoever tries it without her. Staying on her throws him to a ledge 10 over.
import { TILE } from '../config/tuning';
import type { Dama, Gotera } from '../sim/dama';
import type { Hilo } from '../sim/hilo';
import type { Jicotea } from '../sim/jicotea';
import type { Muro } from '../sim/laja';
import type { Level, Ofrenda } from '../sim/run';
import { parseTiles } from '../sim/tilemap';
import type { Pool } from '../sim/water';

/** The river's surface, the same in every pool, and the banks' top row, a tile over it. */
export const LEVEL_5_2_SURFACE_ROW = 14;
export const LEVEL_5_2_FLOOR_ROW = 13;

/** The spring's pool, the lid's, the window's closed chamber, hers, the cathedral's and the last. */
export const LEVEL_5_2_POOLS = [
  { col0: 11, col1: 33, row0: 14, row1: 23 },
  { col0: 40, col1: 57, row0: 14, row1: 27 },
  { col0: 62, col1: 70, row0: 14, row1: 18 },
  { col0: 81, col1: 101, row0: 14, row1: 22 },
  { col0: 112, col1: 133, row0: 14, row1: 25 },
  { col0: 148, col1: 204, row0: 14, row1: 27 },
] as const satisfies readonly Pool[];

/** The roots that hang into the rooms, drawn as roots, solid like rock: the spring's grille, the cathedral's three and the last curtain. */
export const LEVEL_5_2_RAICES = [
  { col0: 16, col1: 17, row0: 5, row1: 18 },
  { col0: 117, col1: 118, row0: 1, row1: 10 },
  { col0: 124, col1: 125, row0: 1, row1: 17 },
  { col0: 130, col1: 131, row0: 1, row1: 9 },
  { col0: 193, col1: 195, row0: 1, row1: 22 },
] as const satisfies readonly Pool[];

/** The light: a beam on the first bank, on each ofrenda's bank and the exit's, and wherever a dive belongs. */
export const LEVEL_5_2_LUCES = [
  { col0: 2, col1: 4, row0: 5, row1: 12 },
  { col0: 12, col1: 14, row0: 5, row1: 23 },
  { col0: 40, col1: 42, row0: 5, row1: 27 },
  { col0: 74, col1: 76, row0: 3, row1: 12 },
  { col0: 93, col1: 95, row0: 3, row1: 22 },
  { col0: 106, col1: 108, row0: 1, row1: 12 },
  { col0: 190, col1: 192, row0: 1, row1: 27 },
  { col0: 212, col1: 214, row0: 3, row1: 9 },
] as const satisfies readonly Pool[];

/** The cathedral, dark but for a splash. */
export const LEVEL_5_2_SALAS = [{ col0: 112, col1: 147, row0: 1, row1: 25 }] as const satisfies readonly Pool[];

/** The bubbles: from the first bank to the grille's far side, and before the last curtain. */
export const LEVEL_5_2_OJOS: readonly Pool[] = [
  { col0: 11, col1: 17, row0: 14, row1: 23 },
  { col0: 180, col1: 192, row0: 14, row1: 27 },
];

/** The lid in its well, and the one before the last curtain, its shell all but touching the roots. */
export const LEVEL_5_2_JICOTEAS = [
  { x: 664, y: LEVEL_5_2_SURFACE_ROW * TILE },
  { x: 3064, y: LEVEL_5_2_SURFACE_ROW * TILE },
] as const satisfies readonly Jicotea[];

/** The upright crust, and the tooth of rock over it. */
export const LEVEL_5_2_MURO: Muro = { col0: 96, col1: 97, row0: 16, row1: 22 };

/** The Damas' lane is 3.5 tiles under. In the window's chamber, in the room with the crust, and 12 tiles left of the last Jicotea. */
const LANE = (LEVEL_5_2_SURFACE_ROW + 3.5) * TILE;
export const LEVEL_5_2_DAMAS = [
  { x: 1064, y: LANE },
  { x: 1384, y: LANE },
  { x: 2872, y: LANE },
] as const satisfies readonly Dama[];

/** The window's two drips, one at each end of the chamber, in turn, a splash every 2 s. */
export const LEVEL_5_2_GOTERAS: readonly Gotera[] = [
  { x: 1016, y: LEVEL_5_2_SURFACE_ROW * TILE, every: 240, first: 60 },
  { x: 1112, y: LEVEL_5_2_SURFACE_ROW * TILE, every: 240, first: 180 },
];

/** The gallery 9 tiles over the water, the ledge 10 over it, and the last bank, 4 over. */
export const LEVEL_5_2_GALLERY = { col0: 134, col1: 147, row: 5 } as const;
export const LEVEL_5_2_LEDGE = { col0: 183, col1: 186, row: 4 } as const;
export const LEVEL_5_2_LAST_BANK = { col0: 205, col1: 218, row: 10 } as const;

export const LEVEL_5_2_ROWS: readonly string[] = [
  '############################################################################################################################################################################################################################',
  '######################################################################################################...............##.....##....##.............................................................###########################',
  '######################################################################################################...............##.....##....##.............................................................###########################',
  '##########################################################......................................##...................##.....##....##.............................................................###.......................#',
  '##########################################################......................................##...................##.....##....##...................................................####......###.......................#',
  '#...............##.........................#######..............................................##...................##.....##....##..##############.............................................###.......................#',
  '#...............##.........................#######..............................................##...................##.....##....##..##############.............................................###.......................#',
  '#...............##.........................#######..............................................##...................##.....##....##..##############.............................................###.......................#',
  '#...............##.........................#######..............................................##...................##.....##....##..##############.............................................###.......................#',
  '#...............##.........................#######..............................................##...................##.....##....##..##############.............................................###.......................#',
  '#...............##.........................#######..............................................##...................##.....##........##############.............................................###.........###############',
  '#...............##.........................#######...........###########........................##..........................##........##############.............................................###.........###############',
  '#...............##.........................#######...........#.........#........................##..........................##........##############.............................................###.........###############',
  '###########.....##................######...#######........####.........##########...............##....##########............##........##############.............................................###.........###############',
  '###########.....##................######...#######........####.........##########...............##....##########............##........##############.............................................###.........###############',
  '###########.....##................######...#######........####.........##########...............##....##########............##........##############.............................................###.........###############',
  '###########.....##................######...#######........####.........##########.....................##########............##........##############.............................................###.........###############',
  '###########.....##................######...#######........####.........##########.....................##########............##........##############.............................................###.........###############',
  '###########.....##................######...#######........####.........##########.....................##########......................##############.............................................###.........###############',
  '###########.......................######...#######........#######################.....................##########......................##############.............................................###.........###############',
  '###########.......................######...#######........#######################.....................##########......................##############.............................................###.........###############',
  '###########.......................######...#######........#######################.....................##########......................##############.............................................###.........###############',
  '###########.......................######...#######........#######################.....................##########......................##############.............................................###.........###############',
  '###########.......................######..................######################################################.................###################################################.........................###############',
  '########################################..................######################################################.................###################################################.........................###############',
  '########################################..................######################################################.................###################################################.........................###############',
  '########################################..................##########################################################################################################################.........................###############',
  '########################################..................##########################################################################################################################.........................###############',
  '############################################################################################################################################################################################################################',
  '############################################################################################################################################################################################################################',
  '############################################################################################################################################################################################################################',
  '############################################################################################################################################################################################################################',
  '############################################################################################################################################################################################################################',
  '############################################################################################################################################################################################################################',
];

const mid = (col: number): number => col * TILE + TILE / 2;
const onGround = (col: number, row: number): { x: number; y: number } => ({ x: mid(col), y: row * TILE });
const hilos = (...at: readonly (readonly [number, number])[]): Hilo[] => at.map(([col, row]) => ({ col, row }));

export const LEVEL_5_2_SPAWN = onGround(3, LEVEL_5_2_FLOOR_ROW);

/** One after the window, one before the cathedral, one in its gallery. */
export const LEVEL_5_2_OFRENDAS: readonly Ofrenda[] = [
  { id: '5-2-1', ...onGround(75, LEVEL_5_2_FLOOR_ROW) },
  { id: '5-2-2', ...onGround(107, LEVEL_5_2_FLOOR_ROW) },
  { id: '5-2-3', ...onGround(141, LEVEL_5_2_GALLERY.row) },
];

export const LEVEL_5_2_HILOS: readonly Hilo[] = [
  // The spring: a dive's way down through the bubbles, under the grille, and out on the far side.
  ...hilos([12, 10], [14, 19], [17, 22], [19, 21], [20, 15], [22, 9], [28, 9]),
  // The lid: down the well on her back, along the chamber, and out at its end.
  ...hilos([41, 16], [41, 19], [41, 22], [45, 24], [50, 26], [55, 21], [56, 15], [58, 7]),
  // Over the window.
  ...hilos([63, 8], [66, 9], [69, 9]),
  // She who hears: where the splash belongs, down to the floor, and through the crust.
  ...hilos([93, 11], [93, 19], [97, 21], [100, 18], [101, 11]),
  // The cathedral: over the water, under the curtain, up the shaft and along the gallery.
  ...hilos([114, 13], [121, 13], [122, 19], [125, 20], [128, 19], [133, 12], [133, 9], [132, 6], [137, 3], [145, 3]),
  // Two keys: a glide's line off the gallery, down on the second Jicotea, and under the roots.
  ...hilos([152, 5], [157, 7], [162, 10], [191, 17], [191, 21], [194, 25], [198, 22], [200, 13], [202, 7]),
  // The secret: thrown up with her, and over to the ledge.
  ...hilos([191, 12], [191, 9], [191, 6], [190, 3], [188, 2], [186, 3], [184, 3], [183, 3]),
];

/** GDD-WLD-27: 5-2 as a level, the data the scene plays and the validator checks (GDD-TEC-04). */
export const LEVEL_5_2: Level = {
  world: parseTiles(LEVEL_5_2_ROWS),
  spawn: LEVEL_5_2_SPAWN,
  ofrendas: LEVEL_5_2_OFRENDAS,
  exit: onGround(213, LEVEL_5_2_LAST_BANK.row),
  spikes: [],
  crumbles: [],
  springs: [],
  platforms: [],
  hilos: LEVEL_5_2_HILOS,
  // Before each Dama he meets.
  tacos: [{ col: 78, row: LEVEL_5_2_FLOOR_ROW - 1 }, { col: 144, row: LEVEL_5_2_GALLERY.row - 1 }],
  pinatas: [],
  doors: [],
  keys: [],
  fragiles: [],
  enemies: [],
  veladora: { col: 185, row: LEVEL_5_2_LEDGE.row - 1 },
  pools: LEVEL_5_2_POOLS,
  ojos: LEVEL_5_2_OJOS,
  muros: [LEVEL_5_2_MURO],
  jicoteas: LEVEL_5_2_JICOTEAS,
  damas: LEVEL_5_2_DAMAS,
  goteras: LEVEL_5_2_GOTERAS,
  raices: LEVEL_5_2_RAICES,
  luces: LEVEL_5_2_LUCES,
  salas: LEVEL_5_2_SALAS,
  // GDD-PRG-01: World 5 is played with the glide, the wall cling and the dive.
  abilities: { glide: true, wallCling: true, dive: true },
};
