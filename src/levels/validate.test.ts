import { describe, expect, it } from 'vitest';
import { BASE_WIDTH, TILE } from '../config/tuning';
import type { Boss } from '../sim/boss';
import type { Bottom } from '../sim/bottoms';
import type { Enemy } from '../sim/enemy';
import type { MovingPlatform } from '../sim/platform';
import type { Estrella } from '../sim/estrella';
import type { Rail, RailSegment } from '../sim/cart';
import { gripAt, type Liana } from '../sim/liana';
import type { Corriente } from '../sim/corriente';
import type { Lluvia } from '../sim/lluvia';
import type { Level, Ofrenda, Point } from '../sim/run';
import { parseTiles, SLOPE_CHARS } from '../sim/tilemap';
import type { LevelEntry } from './index';
import { LAB_3K_LEVEL, LAB_3K_PERCH } from './lab3k';
import { gaps, openGaps, validateLevel } from './validate';

const HEIGHT = 17;
const FLOOR_ROWS = 3;
const SCREEN = BASE_WIDTH / TILE; // 30 tiles

interface Options {
  width?: number;
  /** Rows tall, 17 unless said: the floor is the last three rows, and the spawn, the ofrendas and the exit stand on it. */
  height?: number;
  /** Columns with the three floor rows cleared. */
  pits?: readonly number[];
  /** Extra solid tiles as [col, row]. */
  solid?: readonly (readonly [number, number])[];
  ofrendas?: readonly number[];
  exit?: Point | null;
  enemies?: readonly Enemy[];
  world?: number;
  test?: boolean;
  /** GDD-MOV-09: a slope character put at [col, row] after the floor, pits and solid tiles. */
  slopes?: readonly (readonly [number, number, string])[];
  /** Merged into the level last. */
  level?: Partial<Level>;
  /** GDD-BOS-01: a boss, which makes it a boss level. */
  boss?: Boss;
}

const onFloor = (col: number): Point => ({ x: col * TILE + TILE / 2, y: 14 * TILE });

/** A level that follows every rule, with overrides. */
function entry(o: Options = {}): LevelEntry {
  const width = o.width ?? 3 * SCREEN;
  const height = o.height ?? HEIGHT;
  const pits = new Set(o.pits ?? []);
  const solid = new Set((o.solid ?? []).map(([c, r]) => `${c},${r}`));
  const rows: string[] = [];
  for (let r = 0; r < height; r++) {
    let row = '';
    for (let c = 0; c < width; c++) row += (r >= height - FLOOR_ROWS && !pits.has(c)) || solid.has(`${c},${r}`) ? '#' : '.';
    rows.push(row);
  }
  for (const [c, r, ch] of o.slopes ?? []) rows[r] = rows[r]!.slice(0, c) + ch + rows[r]!.slice(c + 1);
  const floor = (col: number): Point => ({ ...onFloor(col), y: (height - FLOOR_ROWS) * TILE });
  const ofrendas: Ofrenda[] = (o.ofrendas ?? [30, 50, 75]).map((col, i) => ({ id: `o${i}`, ...floor(col) }));
  const exit = o.exit === null ? undefined : (o.exit ?? floor(85));
  const level: Level = {
    world: parseTiles(rows),
    spawn: { x: 3 * TILE + 8, y: (height - FLOOR_ROWS) * TILE },
    ofrendas,
    spikes: [],
    crumbles: [],
    springs: [],
    platforms: [],
    tacos: [],
    pinatas: [],
    doors: [],
    keys: [],
    fragiles: [],
    enemies: o.enemies ?? [],
    ...(exit ? { exit } : {}),
    ...o.level,
    ...(o.boss ? { boss: o.boss } : {}),
  };
  return { id: 'synthetic', world: o.world ?? 1, test: o.test ?? false, level };
}

/** The columns from `from` to `to`, both included. */
const cols = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const spawnAt = entry().level.spawn;

describe('GDD-TEC-04 level validator', () => {
  it('passes a level that follows every rule', () => {
    expect(validateLevel(entry())).toEqual([]);
  });

  it('wants exactly 3 ofrendas', () => {
    expect(validateLevel(entry({ ofrendas: [30, 50] }))).toEqual(['2 ofrendas, expected 3']);
    expect(validateLevel(entry({ ofrendas: [30, 50, 75, 80] }))).toEqual(['4 ofrendas, expected 3']);
  });

  it('wants an exit', () => {
    expect(validateLevel(entry({ exit: null }))).toEqual(['no exit']);
  });

  it('lets a test level go without an exit', () => {
    expect(validateLevel(entry({ exit: null, test: true }))).toEqual([]);
  });

  it('still checks the ofrendas, gaps and enemies of a test level', () => {
    expect(validateLevel(entry({ test: true, exit: null, ofrendas: [30], pits: cols(10, 13), enemies: [{ x: spawnAt.x + 20, y: spawnAt.y }] }))).toEqual([
      '1 ofrendas, expected 3',
      'gap of 4 tiles at columns 10 to 13, World 1 allows 3',
      'alacran at 76,224 is 20 px from the respawn at 56,224, under 48',
    ]);
  });
});

describe('GDD-TEC-04 and GDD-WLD-03 level length', () => {
  it('accepts 3 to 6 screens, 90 to 180 tiles', () => {
    expect(validateLevel(entry({ width: 90 }))).toEqual([]);
    expect(validateLevel(entry({ width: 180 }))).toEqual([]);
  });

  it('rejects 89 and 181 tiles', () => {
    expect(validateLevel(entry({ width: 89 }))).toEqual(['89 tiles wide, expected 90 to 180 (3 to 6 screens)']);
    expect(validateLevel(entry({ width: 181 }))).toEqual(['181 tiles wide, expected 90 to 180 (3 to 6 screens)']);
  });

  it('accepts up to 8 screens, 240 tiles, from World 2 on, and rejects 241 there (user, 2026-11-04)', () => {
    expect(validateLevel(entry({ width: 240, world: 2 }))).toEqual([]);
    expect(validateLevel(entry({ width: 241, world: 2 }))).toEqual(['241 tiles wide, expected 90 to 240 (3 to 8 screens)']);
    expect(validateLevel(entry({ width: 89, world: 2 }))).toEqual(['89 tiles wide, expected 90 to 240 (3 to 8 screens)']);
  });

  it('keeps Worlds 0 and 1 at 6 screens: 181 tiles is too long there', () => {
    expect(validateLevel(entry({ width: 181, world: 0 }))).toEqual(['181 tiles wide, expected 90 to 180 (3 to 6 screens)']);
    expect(validateLevel(entry({ width: 181, world: 1 }))).toEqual(['181 tiles wide, expected 90 to 180 (3 to 6 screens)']);
  });

  it('lets a test level be one screen', () => {
    expect(validateLevel(entry({ width: 30, ofrendas: [7, 19, 25], exit: null, test: true }))).toEqual([]);
  });
});

describe('GDD-TEC-04 and GDD-WLD-03 gaps', () => {
  it('measures runs of columns whose bottom row is empty', () => {
    expect(gaps(entry({ pits: [...cols(10, 12), 40] }).level.world)).toEqual([
      { col: 10, width: 3 },
      { col: 40, width: 1 },
    ]);
  });

  it('reads only the bottom row: a hole there counts, a hole above solid bottom does not', () => {
    const rows = Array.from({ length: HEIGHT }, (_, r) => {
      if (r === HEIGHT - 1) return '#'.repeat(10) + '.' + '#'.repeat(19); // column 10: only the bottom row is empty
      if (r >= HEIGHT - FLOOR_ROWS) return '#'.repeat(20) + '.' + '#'.repeat(9); // column 20: empty above a solid bottom row
      return '.'.repeat(30);
    });
    expect(gaps(parseTiles(rows))).toEqual([{ col: 10, width: 1 }]);
  });

  it('a floating tile over a pit does not fill it', () => {
    expect(gaps(entry({ pits: cols(10, 12), solid: [[11, 5]] }).level.world)).toEqual([{ col: 10, width: 3 }]);
  });

  it('a pit that reaches the level\'s right edge is a gap', () => {
    expect(gaps(entry({ pits: cols(87, 89) }).level.world)).toEqual([{ col: 87, width: 3 }]);
  });

  it('World 1 allows a gap of 3 tiles', () => {
    expect(validateLevel(entry({ pits: cols(10, 12) }))).toEqual([]);
  });

  it('World 1 rejects a gap of 4 tiles', () => {
    expect(validateLevel(entry({ pits: cols(10, 13) }))).toEqual(['gap of 4 tiles at columns 10 to 13, World 1 allows 3']);
  });

  it('World 2 allows a gap of 4 tiles', () => {
    expect(validateLevel(entry({ world: 2, pits: cols(10, 13) }))).toEqual([]);
  });

  it('World 2 rejects a gap of 5 tiles', () => {
    expect(validateLevel(entry({ world: 2, pits: cols(10, 14) }))).toEqual(['gap of 5 tiles at columns 10 to 14, World 2 allows 4']);
  });

  it('GDD-WLD-03 World 3 has a gap limit of 6 tiles at the same height', () => {
    expect(validateLevel(entry({ world: 3, pits: cols(10, 15) }))).toEqual([]);
    expect(validateLevel(entry({ world: 3, pits: cols(10, 16) }))).toEqual(['gap of 7 tiles at columns 10 to 16, World 3 allows 6']);
  });

  it('GDD-WLD-03 a World 3 level is at most 8 screens wide', () => {
    expect(validateLevel(entry({ width: 240, world: 3 }))).toEqual([]);
    expect(validateLevel(entry({ width: 270, world: 3 }))).toEqual(['270 tiles wide, expected 90 to 240 (3 to 8 screens)']);
  });

  it('GDD-WLD-03 a World 4 level is at most 8 screens wide', () => {
    expect(validateLevel(entry({ width: 240, world: 4 }))).toEqual([]);
    expect(validateLevel(entry({ width: 270, world: 4 }))).toEqual(['270 tiles wide, expected 90 to 240 (3 to 8 screens)']);
  });

  it('GDD-WLD-03 a World 5 level is at most 8 screens wide', () => {
    expect(validateLevel(entry({ width: 240, world: 5 }))).toEqual([]);
    expect(validateLevel(entry({ width: 270, world: 5 }))).toEqual(['270 tiles wide, expected 90 to 240 (3 to 8 screens)']);
  });

  it("GDD-WLD-03 World 5's gaps follow World 3's rule", () => {
    expect(validateLevel(entry({ world: 5, pits: cols(10, 15) }))).toEqual([]);
    expect(validateLevel(entry({ world: 5, pits: cols(10, 16) }))).toEqual(['gap of 7 tiles at columns 10 to 16, World 5 allows 6']);
  });

  it('a world with no gap limit and no length limit is a problem, once for each', () => {
    expect(validateLevel(entry({ world: 6 }))).toEqual(['no length limit for World 6', 'no gap limit for World 6']);
  });
});

describe('GDD-ART-06 a level place in the validator', () => {
  it("GDD-ART-06 a level chooses its place among its world's: World 3's four, World 4's ruins, World 5's four, none elsewhere", () => {
    for (const place of ['barranca', 'mina', 'casa', 'cumbres'] as const) {
      expect(validateLevel({ ...entry({ world: 3 }), place }), place).toEqual([]);
      expect(validateLevel({ ...entry({ world: 4 }), place }), `World 4 ${place}`).toEqual([`a place (${place}), not one of World 4's (ruinas)`]);
    }
    expect(validateLevel({ ...entry({ world: 4 }), place: 'ruinas' })).toEqual([]);
    for (const place of ['boca', 'rio', 'aguas', 'campanario'] as const) expect(validateLevel({ ...entry({ world: 5 }), place }), place).toEqual([]);
    for (const place of ['mina', 'ruinas'] as const) expect(validateLevel({ ...entry({ world: 5 }), place }), place).toEqual([`a place (${place}), not one of World 5's (boca, rio, aguas, campanario)`]);
    expect(validateLevel({ ...entry({ world: 3 }), place: 'ruinas' })).toEqual(["a place (ruinas), not one of World 3's (barranca, mina, cumbres, casa)"]);
    for (const place of ['barranca', 'mina', 'casa', 'cumbres', 'ruinas'] as const) {
      for (const world of [0, 1, 2, 6]) {
        // World 6 has no length or gap limit yet: those problems come first.
        const unlimited = world === 6 ? ['no length limit for World 6', 'no gap limit for World 6'] : [];
        expect(validateLevel({ ...entry({ world }), place }), `World ${world} ${place}`).toEqual([...unlimited, `a place (${place}), only a World 3, World 4 or World 5 level chooses one`]);
      }
    }
    // A test level too.
    expect(validateLevel({ ...entry({ world: 2, test: true, exit: null }), place: 'mina' })).toEqual(['a place (mina), only a World 3, World 4 or World 5 level chooses one']);
  });
});

/** GDD-WLD-17: a back wall over columns `col0` to `col1` and rows `row0` to `row1`. */
const wall = (col0: number, col1: number, row0: number, row1: number) => ({ col0, col1, row0, row1 });

/** A level of `world` (World 3 unless said) with the back walls `walls`. */
const walled = (walls: ReturnType<typeof wall>[], world = 3) => entry({ world, level: { backWalls: walls } });

describe('GDD-WLD-17 back walls in the validator', () => {
  it('GDD-WLD-17 a World 3 level may have back walls inside it, apart, each its corners in order', () => {
    // The level is 90 x 17: columns 0 to 89, rows 0 to 16. Two walls that touch but share no tile pass, and so does one tile.
    expect(validateLevel(walled([wall(0, 89, 0, 16)]))).toEqual([]);
    expect(validateLevel(walled([wall(10, 20, 5, 9), wall(21, 30, 5, 9), wall(10, 20, 10, 12), wall(40, 40, 3, 3)]))).toEqual([]);
  });

  it('GDD-WLD-17 a back wall outside the level, with its corners out of order, or overlapping another is refused', () => {
    expect(validateLevel(walled([wall(-1, 5, 0, 3)]))).toEqual(['back wall at columns -1 to 5, rows 0 to 3 reaches outside the level']);
    expect(validateLevel(walled([wall(80, 90, 0, 3)]))).toEqual(['back wall at columns 80 to 90, rows 0 to 3 reaches outside the level']);
    expect(validateLevel(walled([wall(5, 8, -1, 3)]))).toEqual(['back wall at columns 5 to 8, rows -1 to 3 reaches outside the level']);
    expect(validateLevel(walled([wall(5, 8, 10, 17)]))).toEqual(['back wall at columns 5 to 8, rows 10 to 17 reaches outside the level']);
    expect(validateLevel(walled([wall(8, 5, 0, 3)]))).toEqual(['back wall at columns 8 to 5, rows 0 to 3 has its corners out of order']);
    expect(validateLevel(walled([wall(5, 8, 3, 0)]))).toEqual(['back wall at columns 5 to 8, rows 3 to 0 has its corners out of order']);
    // Sharing a single tile is an overlap.
    expect(validateLevel(walled([wall(10, 20, 5, 9), wall(20, 30, 9, 12)]))).toEqual(['back walls at columns 10 to 20, rows 5 to 9 and columns 20 to 30, rows 9 to 12 overlap']);
  });

  it('GDD-WLD-17 only a World 3 level has back walls', () => {
    for (const world of [0, 1, 2]) expect(validateLevel(walled([wall(10, 20, 5, 9)], world)), `World ${world}`).toEqual(['back walls, only World 3 has them']);
    // An empty list is none.
    expect(validateLevel(walled([], 2))).toEqual([]);
  });
});

/**
 * GDD-WLD-03: a World 3 level with a pit at columns 10 to 9 + `width` (the floor's top row 14). A positive `drop` raises the left bank
 * (column 9) by that many tiles, a negative one raises the right bank (the column after the pit) by as many: a rise.
 */
const dropGap = (width: number, drop: number, o: Options = {}) => {
  const bank = drop >= 0 ? 9 : 10 + width;
  const raised = Array.from({ length: Math.abs(drop) }, (_, i) => [bank, 13 - i] as const);
  return entry({ world: 3, pits: cols(10, 9 + width), ...o, solid: [...raised, ...(o.solid ?? [])] });
};
/** Crumbling tiles at the floor's top row 14 in the columns given. */
const ledges = (columns: readonly number[]) => columns.map((col) => ({ col, row: 14 }));
/** A roof: solid tiles at `row` over columns `from` to `to`. */
const roof = (row: number, from = 9, to = 24) => cols(from, to).map((c) => [c, row] as const);

describe('GDD-TEC-04 and GDD-WLD-03 World 3 gaps', () => {
  it("GDD-WLD-03 a World 4 level's gaps follow World 3's rule, its messages naming World 4", () => {
    expect(validateLevel(dropGap(6, 0, { world: 4 }))).toEqual([]);
    expect(validateLevel(dropGap(7, 0, { world: 4 }))).toEqual(['gap of 7 tiles at columns 10 to 16, World 4 allows 6']);
    // Each of World 3's messages names the world: a rise over a pit, too little headroom, a gap at the level's edge.
    expect(validateLevel(dropGap(1, -4, { world: 4 }))).toEqual(['gap at columns 10 to 10 rises 4 tiles over a pit, World 4 allows 3']);
    expect(validateLevel(dropGap(1, 0, { world: 4, solid: roof(10) }))).toEqual(['gap at columns 10 to 10 has 3 tiles of headroom over its left bank, World 4 needs 4 where it does not drop']);
    expect(validateLevel(entry({ world: 4, pits: cols(0, 6) }))).toEqual(['gap of 7 tiles at columns 0 to 6, World 4 allows 6']);
    // A World 3 level with the same gap still names World 3.
    expect(validateLevel(dropGap(7, 0))).toEqual(['gap of 7 tiles at columns 10 to 16, World 3 allows 6']);
  });

  it('GDD-WLD-03 World 3 gaps the limit by drop: for each drop in the table a gap at the limit passes and one tile wider fails', () => {
    // The GDD's row "World 3's limit", by the drop to the far side (negative: a rise).
    const table: (readonly [number, number])[] = [[-3, 2], [-2, 3], [-1, 4], [0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [6, 12], [8, 14]];
    for (const [drop, limit] of table) {
      expect(validateLevel(dropGap(limit, drop)), `drop ${drop}`).toEqual([]);
      const unit = Math.abs(drop) === 1 ? 'tile' : 'tiles';
      const slope = drop > 0 ? ` with a drop of ${drop} ${unit}` : drop < 0 ? ` with a rise of ${-drop} ${unit}` : '';
      expect(validateLevel(dropGap(limit + 1, drop)), `drop ${drop}`).toEqual([`gap of ${limit + 1} tiles at columns 10 to ${10 + limit}${slope}, World 3 allows ${limit}`]);
    }
  });

  it('GDD-WLD-03 World 3 gaps a drop of more than 8 tiles counts as 8', () => {
    for (const drop of [9, 12]) {
      expect(validateLevel(dropGap(14, drop)), `drop ${drop}`).toEqual([]);
      expect(validateLevel(dropGap(15, drop)), `drop ${drop}`).toEqual([`gap of 15 tiles at columns 10 to 24 with a drop of ${drop} tiles, World 3 allows 14`]);
    }
  });

  it('GDD-WLD-03 World 3 gaps a rise of more than 3 tiles over a pit fails at any width', () => {
    expect(validateLevel(dropGap(1, -4))).toEqual(['gap at columns 10 to 10 rises 4 tiles over a pit, World 3 allows 3']);
  });

  it('GDD-WLD-03 World 3 gaps the same data as World 2 keeps the flat 4 tiles', () => {
    // L-028: the rule is by world, both ways.
    expect(validateLevel(dropGap(5, 3, { world: 2 }))).toEqual(['gap of 5 tiles at columns 10 to 14, World 2 allows 4']);
    expect(validateLevel(dropGap(5, 3))).toEqual([]);
    expect(validateLevel(dropGap(4, -2, { world: 2 }))).toEqual([]);
    expect(validateLevel(dropGap(4, -2))).toEqual(['gap of 4 tiles at columns 10 to 13 with a rise of 2 tiles, World 3 allows 3']);
  });

  it('GDD-WLD-03 World 3 gaps a roof takes 2 tiles off for each tile of headroom under 6', () => {
    // The left bank's top is row 14 at the same height: a roof at row 8 leaves 5 empty tiles over it, at row 9 4.
    expect(validateLevel(dropGap(4, 0, { solid: roof(8) }))).toEqual([]);
    expect(validateLevel(dropGap(5, 0, { solid: roof(8) }))).toEqual(['gap of 5 tiles at columns 10 to 14 under a roof 5 tiles over its left bank, World 3 allows 4']);
    expect(validateLevel(dropGap(2, 0, { solid: roof(9) }))).toEqual([]);
    expect(validateLevel(dropGap(3, 0, { solid: roof(9) }))).toEqual(['gap of 3 tiles at columns 10 to 12 under a roof 4 tiles over its left bank, World 3 allows 2']);
    // A drop of 4 (the left bank's top row 10) under a roof at row 4: headroom 5.
    expect(validateLevel(dropGap(8, 4, { solid: roof(4) }))).toEqual([]);
    expect(validateLevel(dropGap(9, 4, { solid: roof(4) }))).toEqual(['gap of 9 tiles at columns 10 to 18 with a drop of 4 tiles under a roof 5 tiles over its left bank, World 3 allows 8']);
    // A drop of 2 (the left bank's top row 12) under a roof at row 8: headroom 3.
    expect(validateLevel(dropGap(2, 2, { solid: roof(8) }))).toEqual([]);
    expect(validateLevel(dropGap(3, 2, { solid: roof(8) }))).toEqual(['gap of 3 tiles at columns 10 to 12 with a drop of 2 tiles under a roof 3 tiles over its left bank, World 3 allows 2']);
  });

  it('GDD-WLD-03 World 3 gaps a headroom of 3 with no drop fails at any width', () => {
    // A roof at row 10 over the left bank's top row 14: 3 empty tiles.
    expect(validateLevel(dropGap(1, 0, { solid: roof(10) }))).toEqual(['gap at columns 10 to 10 has 3 tiles of headroom over its left bank, World 3 needs 4 where it does not drop']);
    // With a rise too (the right bank, column 11, a tile up).
    expect(validateLevel(dropGap(1, -1, { solid: roof(10, 9, 10) }))).toEqual(['gap at columns 10 to 10 has 3 tiles of headroom over its left bank, World 3 needs 4 where it does not drop']);
    // With a drop of 1 (the left bank's top row 13) and a roof at row 10, headroom 2: 7 - 8 tiles is -1, never under 1.
    expect(validateLevel(dropGap(1, 1, { solid: roof(10) }))).toEqual([]);
    expect(validateLevel(dropGap(2, 1, { solid: roof(10) }))).toEqual(['gap of 2 tiles at columns 10 to 11 with a drop of 1 tile under a roof 2 tiles over its left bank, World 3 allows 1']);
  });

  it('GDD-WLD-03 World 3 gaps the roof is measured over the left bank and the whole gap', () => {
    // A 6-tile gap at columns 10 to 15 at the same height, its banks at columns 9 and 16. One roof tile at row 8, 5 empty tiles over the
    // left bank's top, cuts the limit to 4 over the gap's last column or over the left bank, and not over the right bank (a rise is no roof)
    // or past it.
    const fails = ['gap of 6 tiles at columns 10 to 15 under a roof 5 tiles over its left bank, World 3 allows 4'];
    expect(validateLevel(dropGap(6, 0, { solid: [[15, 8]] }))).toEqual(fails);
    expect(validateLevel(dropGap(6, 0, { solid: [[9, 8]] }))).toEqual(fails);
    expect(validateLevel(dropGap(6, 0, { solid: [[16, 8]] }))).toEqual([]);
    expect(validateLevel(dropGap(6, 0, { solid: [[17, 8]] }))).toEqual([]);
  });

  it('GDD-WLD-03 World 3 gaps a ledge that comes back is a bank', () => {
    // An 18-tile pit at columns 10 to 27 with ledges at its columns 3 to 5 and 9 to 12 (13 to 15 and 19 to 22), at the floor's height: gaps
    // of 3, 3 and 5, as 3-1's.
    const pit = cols(10, 27);
    const both = ledges([...cols(13, 15), ...cols(19, 22)]);
    expect(validateLevel(entry({ world: 3, pits: pit, level: { crumbles: both, crumblesReturn: true } }))).toEqual([]);
    expect(validateLevel(entry({ world: 3, pits: pit, level: { crumbles: both } }))).toEqual(['gap of 18 tiles at columns 10 to 27, World 3 allows 6', "crumbling tiles that do not come back, World 3's do"]);
    // L-028: the flag exempts only the columns that hold a ledge.
    expect(validateLevel(entry({ world: 3, pits: pit, level: { crumbles: ledges(cols(13, 15)), crumblesReturn: true } }))).toEqual(['gap of 12 tiles at columns 16 to 27, World 3 allows 6']);
  });

  it("GDD-WLD-03 World 3 gaps a ledge bank's height is its own row", () => {
    // The left bank's top at row 10, a pit at columns 10 to 20 and a ledge 7 columns on (column 17): at row 12 the drop is 2 (limit 8), at
    // row 10 none (limit 6).
    expect(validateLevel(dropGap(11, 4, { level: { crumbles: [{ col: 17, row: 12 }], crumblesReturn: true } }))).toEqual([]);
    expect(validateLevel(dropGap(11, 4, { level: { crumbles: [{ col: 17, row: 10 }], crumblesReturn: true } }))).toEqual(['gap of 7 tiles at columns 10 to 16, World 3 allows 6']);
    // With crumbling tiles at rows 12 and 10 in the column, in either order, the highest one's row counts.
    for (const rows of [[12, 10], [10, 12]]) {
      expect(validateLevel(dropGap(11, 4, { level: { crumbles: rows.map((row) => ({ col: 17, row })), crumblesReturn: true } })), `rows ${rows.join(', ')}`).toEqual(['gap of 7 tiles at columns 10 to 16, World 3 allows 6']);
    }
  });

  it("GDD-WLD-03 World 3 gaps a gap at the level's edge has the same-height limit", () => {
    // A bank on one side only: 6 tiles, with no roof reading.
    expect(validateLevel(entry({ world: 3, pits: cols(0, 5) }))).toEqual([]);
    expect(validateLevel(entry({ world: 3, pits: cols(0, 6) }))).toEqual(['gap of 7 tiles at columns 0 to 6, World 3 allows 6']);
    const right = (from: number, o: Options = {}) => entry({ world: 3, pits: cols(from, 89), exit: onFloor(80), ...o });
    expect(validateLevel(right(84))).toEqual([]);
    // A roof 3 empty tiles over its left bank's top (column 83, row 14).
    expect(validateLevel(right(84, { solid: roof(10, 83, 89) }))).toEqual([]);
    expect(validateLevel(right(83))).toEqual(['gap of 7 tiles at columns 83 to 89, World 3 allows 6']);
  });
});

describe('GDD-TEC-04 and GDD-ENM-01 enemies start 3 tiles from a respawn', () => {
  it('an enemy exactly 48 px from the spawn passes', () => {
    expect(validateLevel(entry({ enemies: [{ x: spawnAt.x + 48, y: spawnAt.y }] }))).toEqual([]);
  });

  it('an enemy 47 px from the spawn fails', () => {
    expect(validateLevel(entry({ enemies: [{ x: spawnAt.x + 47, y: spawnAt.y }] }))).toEqual([
      'alacran at 103,224 is 47 px from the respawn at 56,224, under 48',
    ]);
  });

  it('measures the straight-line distance: 30 across and 40 up is 50 px and passes', () => {
    expect(validateLevel(entry({ enemies: [{ x: spawnAt.x + 30, y: spawnAt.y - 40 }] }))).toEqual([]);
  });

  it('never reports an enemy under 48 px as 48: 36 across and 31 up is 47.5 px', () => {
    expect(validateLevel(entry({ enemies: [{ x: spawnAt.x + 36, y: spawnAt.y - 31 }] }))).toEqual([
      'alacran at 92,193 is 47 px from the respawn at 56,224, under 48',
    ]);
  });

  it('GDD-ENM-03 it holds for World 2\'s Paloma, Chapulín and Trompo too', () => {
    for (const kind of ['paloma', 'chapulin', 'trompo'] as const) {
      expect(validateLevel(entry({ enemies: [{ x: spawnAt.x + 47, y: spawnAt.y, kind }] })), kind).toEqual([`${kind} at 103,224 is 47 px from the respawn at 56,224, under 48`]);
      expect(validateLevel(entry({ enemies: [{ x: spawnAt.x + 48, y: spawnAt.y, kind }] })), kind).toEqual([]);
    }
  });

  it('ofrendas count as respawns', () => {
    expect(validateLevel(entry({ enemies: [{ x: 468, y: 224, kind: 'zopilote' }] }))).toEqual([
      'zopilote at 468,224 is 20 px from the respawn at 488,224, under 48',
    ]);
  });
});

describe('GDD-MOV-09 sand slopes in the validator', () => {
  it('GDD-MOV-09 a slope tile with no level tile under it is a problem', () => {
    expect(validateLevel(entry({ slopes: [[40, 12, '/']] }))).toContain('slope at 40,12 has no level tile under it');
    expect(validateLevel(entry({ slopes: [[40, 13, '/']] }))).toEqual([]); // row 14 is floor
  });

  it('GDD-MOV-09 a slope in the bottom row is a problem', () => {
    expect(validateLevel(entry({ slopes: [[40, 16, '/']] }))).toContain('slope at 40,16 has no level tile under it'); // below the level is open
  });

  it('GDD-MOV-09 a slope tile that holds a spike, spring, crumbling tile, door, fragile wall or piñata is a problem', () => {
    const at = { col: 40, row: 13 };
    const cases: [string, Partial<Level>][] = [
      ['spike', { spikes: [at] }],
      ['spring', { springs: [at] }],
      ['crumbling tile', { crumbles: [at] }],
      ['piñata', { pinatas: [at] }],
      ['fragile wall', { fragiles: [at] }],
      ['door', { doors: [{ col: 40, row: 12, height: 2 }] }],
    ];
    for (const [name, level] of cases) {
      expect(validateLevel(entry({ slopes: [[40, 13, '/']], level })), name).toContain(`${name} at 40,13 stands in a slope tile`);
    }
  });

  it('GDD-MOV-09 test levels get the slope checks too', () => {
    expect(validateLevel(entry({ slopes: [[40, 12, '/']], test: true }))).toContain('slope at 40,12 has no level tile under it');
    expect(validateLevel(entry({ slopes: [[40, 13, '/']], test: true, level: { spikes: [{ col: 40, row: 13 }] } }))).toContain('spike at 40,13 stands in a slope tile');
  });

  it('GDD-MOV-09 a gap between two slopes is as wide as its empty bottom columns', () => {
    const level = entry({ pits: [41, 42, 43], slopes: [[40, 13, '\\'], [44, 13, '/']] });
    expect(gaps(level.level.world)).toContainEqual({ col: 41, width: 3 });
    expect(validateLevel(level)).toEqual([]);
  });
});

describe('GDD-TEC-04 and GDD-BOS-01 a boss level', () => {
  // The spawn is at (56, 224); a boss whose lap's middle is (240, 72) starts at its right end, (392, 72), far from it.
  const BOSS: Boss = { x: 240, y: 72, floor: 224 };
  const arena = (o: Options = {}) => entry({ width: 30, ofrendas: [], exit: null, boss: BOSS, ...o });

  it('GDD-BOS-01 a boss level of one screen with no ofrendas and no exit passes', () => {
    expect(validateLevel(arena())).toEqual([]);
  });

  it('GDD-BOS-01 a boss level has no ofrendas', () => {
    expect(validateLevel(arena({ ofrendas: [7] }))).toEqual(['1 ofrendas, a boss level has none']);
    expect(validateLevel(arena({ ofrendas: [7, 15, 25] }))).toEqual(['3 ofrendas, a boss level has none']);
  });

  it('GDD-BOS-01 a boss level has no exit', () => {
    expect(validateLevel(arena({ exit: onFloor(25) }))).toEqual(['an exit, a boss level has none']);
  });

  it('GDD-BOS-01 a boss level is one screen wide', () => {
    expect(validateLevel(arena({ width: 29 }))).toEqual(['29 tiles wide, a boss level is one screen (30)']);
    expect(validateLevel(arena({ width: 31 }))).toEqual(['31 tiles wide, a boss level is one screen (30)']);
    expect(validateLevel(arena({ width: 90 }))).toEqual(['90 tiles wide, a boss level is one screen (30)']);
  });

  it('GDD-BOS-01 still checks the gaps, the enemies and his start in a boss level', () => {
    // His lap's middle 152 px left of (76, 224), so he starts at (76, 224), 20 px from the spawn; the middle itself is 132 px away.
    expect(validateLevel(arena({ pits: cols(10, 13), enemies: [{ x: spawnAt.x + 20, y: spawnAt.y }], boss: { x: -76, y: 224, floor: 224 } }))).toEqual([
      'gap of 4 tiles at columns 10 to 13, World 1 allows 3',
      'alacran at 76,224 is 20 px from the respawn at 56,224, under 48',
      'the boss starts 20 px from the spawn, under 48',
    ]);
  });

  it('GDD-BOS-01 his start exactly 48 px from the spawn passes, 47 px fails', () => {
    expect(validateLevel(arena({ boss: { x: 56 + 48 - 152, y: 224, floor: 224 } }))).toEqual([]);
    expect(validateLevel(arena({ boss: { x: 56 + 47 - 152, y: 224, floor: 224 } }))).toEqual(['the boss starts 47 px from the spawn, under 48']);
  });
});

/** GDD-BOS-03: a one-screen level with La Estrella and the spawn given. Her box's middle starts each phase at y = 24, over its first spot. */
const star = (spots: Estrella['spots'], spawn: Point, o: Options = {}) => entry({ width: 30, ofrendas: [], exit: null, ...o, level: { spawn, estrella: { floor: 224, spots, tear: { x: 240, y: 176, awning: 1 } }, ...o.level } });

describe('GDD-TEC-04 and GDD-BOS-03 La Estrella level', () => {

  it('GDD-BOS-03 a level with La Estrella is a boss level: one screen, no ofrendas, no exit', () => {
    expect(validateLevel(star([[400, 80], [320, 160], [400]], { x: 240, y: 224 }))).toEqual([]);
    expect(validateLevel(star([[400, 80], [320, 160], [400]], { x: 240, y: 224 }, { ofrendas: [7], exit: onFloor(25), width: 31 }))).toEqual([
      '1 ofrendas, a boss level has none',
      'an exit, a boss level has none',
      '31 tiles wide, a boss level is one screen (30)',
    ]);
  });

  it('GDD-BOS-03 her start in each phase is at least 3 tiles from the spawn, by her box middle', () => {
    expect(validateLevel(star([[400, 80], [440, 160], [352]], { x: 400, y: 40 }))).toEqual([
      'La Estrella starts phase 1 16 px from the spawn, under 48',
      'La Estrella starts phase 2 43 px from the spawn, under 48',
    ]);
    expect(validateLevel(star([[400], [400], [400]], { x: 448, y: 24 }))).toEqual([]);
    expect(validateLevel(star([[400], [400], [400]], { x: 447, y: 24 }))).toEqual([1, 2, 3].map((p) => `La Estrella starts phase ${p} 47 px from the spawn, under 48`));
  });
});

/** A cover over columns 11 to 13, its top at y. */
const over = (y: number) => ({ x: 176, y, w: 48 });

describe('GDD-TEC-04 GDD-WLD-10 GDD-WLD-11 covered pits', () => {
  // A 5-tile pit at columns 10 to 14 (x 160 to 240) in World 1 (limit 3); the floor's top is y = 224 on both edges.
  const pit = cols(10, 14);
  const fails = ['gap of 5 tiles at columns 10 to 14, World 1 allows 3'];

  it('a whole awning over pit columns, its top 3 tiles above the edge ground, leaves only the uncovered runs as gaps', () => {
    expect(validateLevel(entry({ pits: pit }))).toEqual(fails);
    expect(validateLevel(entry({ pits: pit, level: { awnings: [over(176)] } }))).toEqual([]);
  });

  it('a torn awning does not cover', () => {
    expect(validateLevel(entry({ pits: pit, level: { awnings: [{ ...over(176), torn: true }] } }))).toEqual(fails);
  });

  it('a cordel covers, and so does a rollo, rolled up or not', () => {
    expect(validateLevel(entry({ pits: pit, level: { cordeles: [over(176)] } }))).toEqual([]);
    expect(validateLevel(entry({ pits: pit, level: { rollos: [{ ...over(176), post: 'left' }] } }))).toEqual([]);
  });

  it('more than 3 tiles above the ground, or below it, does not cover', () => {
    expect(validateLevel(entry({ pits: pit, level: { cordeles: [over(175)] } }))).toEqual(fails);
    expect(validateLevel(entry({ pits: pit, level: { cordeles: [over(224)] } }))).toEqual([]);
    expect(validateLevel(entry({ pits: pit, level: { cordeles: [over(232)] } }))).toEqual(fails);
  });

  it('the ground that counts is the nearer edge', () => {
    // The left edge (column 9) raised to y = 176, the right edge (column 15) at 224.
    const raised = [[9, 11], [9, 12], [9, 13]] as const;
    // Over columns 10 and 11, level with the right edge's ground but 48 px below the left's: the left is nearer.
    expect(validateLevel(entry({ pits: pit, solid: raised, level: { cordeles: [{ x: 160, y: 224, w: 32 }] } }))).toEqual(fails);
    expect(validateLevel(entry({ pits: pit, solid: raised, level: { cordeles: [{ x: 160, y: 176, w: 32 }] } }))).toEqual([]);
    // Over columns 13 and 14, 56 px above the right edge's ground (nearer) but 8 px above the left's.
    expect(validateLevel(entry({ pits: pit, solid: raised, level: { cordeles: [{ x: 208, y: 168, w: 32 }] } }))).toEqual(fails);
    // Over column 12, as near to both: the left edge counts.
    expect(validateLevel(entry({ pits: pit, solid: raised, level: { cordeles: [{ x: 192, y: 168, w: 16 }] } }))).toEqual([]);
  });

  it('a pit at the level\'s left end has only its right edge, and one at its right end only its left edge', () => {
    // Columns 0 to 4, the right edge (column 5) raised to y = 176, a cordel level with it over columns 0 to 2.
    const atLeft = entry({ pits: cols(0, 4), solid: [[5, 11], [5, 12], [5, 13]], level: { cordeles: [{ x: 0, y: 176, w: 48 }] } });
    expect(validateLevel(atLeft)).toEqual([]);
    // Columns 86 to 89, the left edge (column 85) raised to y = 176, a cordel level with it over columns 88 and 89.
    const atRight = entry({ pits: cols(86, 89), solid: [[85, 11], [85, 12], [85, 13]], exit: onFloor(80), level: { cordeles: [{ x: 1408, y: 176, w: 32 }] } });
    expect(validateLevel(atRight)).toEqual([]);
  });

  it('a cover has to span the whole column', () => {
    const four = cols(10, 13);
    expect(validateLevel(entry({ pits: four, level: { cordeles: [{ x: 170, y: 208, w: 6 }] } }))).toEqual(['gap of 4 tiles at columns 10 to 13, World 1 allows 3']);
    expect(validateLevel(entry({ pits: four, level: { cordeles: [{ x: 160, y: 208, w: 16 }] } }))).toEqual([]);
  });
});

describe('GDD-TEC-04 GDD-WLD-10 GDD-WLD-11 awnings and cordeles in the validator', () => {
  it('an awning top at y = 160 passes; above it fails', () => {
    expect(validateLevel(entry({ level: { awnings: [{ x: 32, y: 160, w: 32 }] } }))).toEqual([]);
    expect(validateLevel(entry({ level: { awnings: [{ x: 32, y: 152, w: 32 }] } }))).toEqual(['awning at 32,152 has its top above y = 160']);
  });

  it('an awning, 8 px thick, may not overlap a solid tile', () => {
    expect(validateLevel(entry({ level: { awnings: [{ x: 32, y: 216, w: 32 }] } }))).toEqual([]);
    expect(validateLevel(entry({ level: { awnings: [{ x: 32, y: 217, w: 32 }] } }))).toEqual(['awning at 32,217 overlaps a solid tile']);
    // A tile at row 11 just right of its right end (column 4), and one under it (column 3).
    expect(validateLevel(entry({ solid: [[4, 11]], level: { awnings: [{ x: 32, y: 176, w: 32 }] } }))).toEqual([]);
    expect(validateLevel(entry({ solid: [[3, 11]], level: { awnings: [{ x: 32, y: 176, w: 32 }] } }))).toEqual(['awning at 32,176 overlaps a solid tile']);
  });

  it('a cordel 2 px line and a rollo line may not overlap a solid tile', () => {
    expect(validateLevel(entry({ level: { cordeles: [{ x: 32, y: 222, w: 32 }] } }))).toEqual([]);
    expect(validateLevel(entry({ level: { cordeles: [{ x: 32, y: 223, w: 32 }] } }))).toEqual(['cordel at 32,223 overlaps a solid tile']);
    expect(validateLevel(entry({ level: { rollos: [{ x: 32, y: 222, w: 32, post: 'left' }] } }))).toEqual([]);
    expect(validateLevel(entry({ level: { rollos: [{ x: 32, y: 223, w: 32, post: 'right' }] } }))).toEqual(['rollo at 32,223 overlaps a solid tile']);
  });
});

/** GDD-WLD-15: a World 3 level with the rails given. */
const railed = (rails: readonly Rail[], o: Options = {}) => entry({ world: 3, ...o, level: { rails, ...o.level } });
/** A rail from x 160 on the floor (y 224) unless said, rolling right. */
const R = (segments: Rail['segments'], end: Rail['end'], o: Partial<Rail> = {}): Rail => ({ x: 160, y: 224, dir: 1, segments, end, ...o });
const lvl = (tiles: number) => ({ kind: 'level', tiles }) as const;
/** GDD-BOS-04: a one-screen boss level with the rails given. */
const railedArena = (rails: readonly Rail[], o: Options = {}) => railed(rails, { width: 30, ofrendas: [], exit: null, boss: { x: 240, y: 72, floor: 224 }, ...o });

describe('GDD-TEC-04 and GDD-WLD-15 rails in the validator', () => {
  it('GDD-WLD-15 a broken end needs 6 tiles of level rail before it', () => {
    expect(validateLevel(railed([R([{ kind: 'climb', tiles: 6 }, lvl(6)], 'broken')]))).toEqual([]);
    expect(validateLevel(railed([R([{ kind: 'climb', tiles: 7 }, lvl(5)], 'broken')]))).toEqual(['broken rail at 160,224 ends after 5 tiles of level rail, expected at least 6']);
    // Its last stretch a climb: no level rail before the end.
    expect(validateLevel(railed([R([lvl(12), { kind: 'climb', tiles: 6 }], 'broken')]))).toEqual(['broken rail at 160,224 ends after 0 tiles of level rail, expected at least 6']);
  });

  it('GDD-WLD-15 a broken rail is at least 12 tiles long', () => {
    expect(validateLevel(railed([R([lvl(12)], 'broken')]))).toEqual([]);
    expect(validateLevel(railed([R([lvl(11)], 'broken')]))).toEqual(['broken rail at 160,224 is 11 tiles long, expected at least 12']);
    expect(validateLevel(railed([R([{ kind: 'descent', tiles: 5 }, lvl(6)], 'broken', { y: 144 })]))).toEqual(['broken rail at 160,144 is 11 tiles long, expected at least 12']);
  });

  it('GDD-WLD-15 two rails may not share a stretch', () => {
    // From x 160, 10 level tiles to x 320; a second from x 320 meets it there and shares nothing (it starts too near the first's end, a rule
    // of its own); one from x 288 shares two tiles.
    expect(validateLevel(railed([R([lvl(10)], 'buffer'), R([lvl(10)], 'buffer', { x: 320 })]))).toEqual(['rail at 320,224 starts 0 px from the end of the rail at 160,224, under 32']);
    expect(validateLevel(railed([R([lvl(10)], 'buffer'), R([lvl(10)], 'buffer', { x: 288 })]))).toEqual(['rails at 160,224 and 288,224 share a stretch']);
    // The same columns at another height share none.
    expect(validateLevel(railed([R([lvl(10)], 'buffer'), R([lvl(10)], 'buffer', { y: 160 })]))).toEqual([]);
    // Rolling left from x 400 to x 240, over the first one's columns: they share.
    expect(validateLevel(railed([R([lvl(10)], 'buffer'), R([lvl(10)], 'buffer', { x: 400, dir: -1 })]))).toEqual(['rails at 160,224 and 400,224 share a stretch']);
    // A level stretch after a climb is at the climb's top: a rail there shares it, one on the floor under it does not.
    const up = R([{ kind: 'climb', tiles: 4 }, lvl(6)], 'buffer');
    expect(validateLevel(railed([up, R([lvl(4)], 'buffer', { x: 240, y: 160 })]))).toEqual(['rails at 160,224 and 240,160 share a stretch']);
    expect(validateLevel(railed([up, R([lvl(4)], 'buffer', { x: 240 })]))).toEqual([]);
  });

  it('GDD-BOS-04 a boss level\'s rails are exempt', () => {
    // From the 6 tiles of level rail before a broken end and the 12 tiles (and the post, which is drawn, not checked) only.
    expect(validateLevel(railedArena([R([lvl(3)], 'broken')]))).toEqual([]);
    expect(validateLevel(railedArena([R([lvl(6), { kind: 'climb', tiles: 2 }], 'broken'), R([lvl(4)], 'buffer', { x: 288 })]))).toEqual([]);
    // Its other rules stand: a gap of 7 tiles is still too wide in World 3.
    expect(validateLevel(railedArena([R([lvl(3)], 'broken')], { pits: cols(20, 26) }))).toEqual(['gap of 7 tiles at columns 20 to 26, World 3 allows 6']);
  });

  it('GDD-WLD-15 in a boss level two rails may still not share a stretch', () => {
    // The first ends at x 208; the second starts 32 px before it, so only the shared stretch is a problem.
    expect(validateLevel(railedArena([R([lvl(3)], 'broken'), R([lvl(4)], 'buffer', { x: 176 })]))).toEqual(['rails at 160,224 and 176,224 share a stretch']);
  });

  it('GDD-WLD-15 no rail starts within a cart\'s width of another rail\'s end at the same height', () => {
    // The first, from x 160, ends at x 320 on the floor (y 224). A second starting 0, 16 or 31 px past that end, on the floor, is too near: he
    // would walk off the first's stopped cart onto the second's floor. 32 px is a cart's width, and he drops to the ground between them.
    const first = R([lvl(10)], 'buffer');
    for (const d of [0, 16, 31]) {
      expect(validateLevel(railed([first, R([lvl(10)], 'buffer', { x: 320 + d })])), `${d} px`).toEqual([`rail at ${320 + d},224 starts ${d} px from the end of the rail at 160,224, under 32`]);
    }
    expect(validateLevel(railed([first, R([lvl(10)], 'buffer', { x: 352 })]))).toEqual([]);
    // At another height: one tile up or down from the end, 0 and 16 px past it, passes.
    for (const y of [208, 240]) {
      for (const d of [0, 16]) expect(validateLevel(railed([first, R([lvl(10)], 'buffer', { x: 320 + d, y })])), `${y}, ${d} px`).toEqual([]);
    }
    // The end's height is where the rail ends, not where it starts: a climb of 2 tiles ends at y 192, and a rail starting there 16 px on is
    // too near; one on the floor (the first's start height) is not.
    const up = R([lvl(8), { kind: 'climb', tiles: 2 }], 'buffer');
    expect(validateLevel(railed([up, R([lvl(10)], 'buffer', { x: 336, y: 192 })]))).toEqual(['rail at 336,192 starts 16 px from the end of the rail at 160,224, under 32']);
    expect(validateLevel(railed([up, R([lvl(10)], 'buffer', { x: 336 })]))).toEqual([]);
    // A rail rolling left ends on the left: a second starting 16 px left of that end is too near, listed before it too; 32 px left passes.
    const back = R([lvl(10)], 'buffer', { x: 480, dir: -1 }); // from x 480 to x 320
    expect(validateLevel(railed([R([lvl(4)], 'buffer', { x: 304, dir: -1 }), back]))).toEqual(['rail at 304,224 starts 16 px from the end of the rail at 480,224, under 32']);
    expect(validateLevel(railed([R([lvl(4)], 'buffer', { x: 288, dir: -1 }), back]))).toEqual([]);
  });

  it('GDD-WLD-15 in a boss level no rail starts within a cart\'s width of another rail\'s end either', () => {
    // L-028: the boss level's exemption is from the level run and the 12 tiles only. Two short rails, the second 16 px past the first's end.
    expect(validateLevel(railedArena([R([lvl(3)], 'buffer'), R([lvl(3)], 'buffer', { x: 224 })]))).toEqual(['rail at 224,224 starts 16 px from the end of the rail at 160,224, under 32']);
    expect(validateLevel(railedArena([R([lvl(3)], 'buffer'), R([lvl(3)], 'buffer', { x: 240 })]))).toEqual([]);
  });

  it('GDD-WLD-15 the level run before a broken end counts level stretches in a row', () => {
    // Level 3 then level 3 at its end: 6 tiles of level rail; a climb between them leaves 3.
    expect(validateLevel(railed([R([{ kind: 'climb', tiles: 6 }, lvl(3), lvl(3)], 'broken')]))).toEqual([]);
    expect(validateLevel(railed([R([lvl(3), { kind: 'climb', tiles: 6 }, lvl(3)], 'broken')]))).toEqual(['broken rail at 160,224 ends after 3 tiles of level rail, expected at least 6']);
  });

  it('GDD-WLD-15 two rails may not share a sloped stretch', () => {
    // A climb from x 160 (y 224) 4 tiles to x 224 (y 160); a second climb on the same line from x 192 (y 192) shares it; one a tile higher
    // does not; a level rail crossing the climb at y 192 only crosses it.
    const up = R([{ kind: 'climb', tiles: 4 }], 'buffer');
    expect(validateLevel(railed([up, R([{ kind: 'climb', tiles: 4 }], 'buffer', { x: 192, y: 192 })]))).toEqual(['rails at 160,224 and 192,192 share a stretch']);
    expect(validateLevel(railed([up, R([{ kind: 'climb', tiles: 4 }], 'buffer', { x: 192, y: 176 })]))).toEqual([]);
    expect(validateLevel(railed([up, R([lvl(4)], 'buffer', { x: 176, y: 192 })]))).toEqual([]);
    // Rolling left down the same line from x 256 (y 128): the same columns at the same heights.
    expect(validateLevel(railed([up, R([{ kind: 'descent', tiles: 4 }], 'buffer', { x: 256, y: 128, dir: -1 })]))).toEqual(['rails at 160,224 and 256,128 share a stretch']);
  });

  it('GDD-WLD-15 a buffer rail needs neither', () => {
    expect(validateLevel(railed([R([lvl(3)], 'buffer')]))).toEqual([]);
    expect(validateLevel(railed([R([lvl(6), { kind: 'climb', tiles: 4 }], 'buffer')]))).toEqual([]);
  });
});

/**
 * GDD-WLD-03, GDD-TEC-04: a World 3 level 30 rows tall (the floor rows 27 to 29, its top y 432, where the spawn at column 3, the ofrendas
 * at 30, 50 and 75 and the exit at 85 stand), with the raised bottoms given.
 */
const tall = (bottoms: readonly Bottom[], o: Options = {}) => entry({ world: 3, height: 30, ...o, level: { bottoms, ...o.level } });
/** A shelf over columns 56 to 71: solid in rows 10 to 13 only, the floor under it gone, but in the pit's columns given, empty all the way. */
const shelf = (pit: readonly number[], o: Options = {}) =>
  tall([{ fromCol: 56, toCol: 71, row: 13 }], { pits: cols(56, 71), solid: cols(56, 71).filter((c) => !pit.includes(c)).flatMap((c) => [10, 11, 12, 13].map((r) => [c, r] as const)), ...o });

/** A pillar at column 14 from row 20 down to the floor (rows 20 to 26), but the rows in `skip`. */
const pillar = (skip: readonly number[] = []) => Array.from({ length: 7 }, (_, i) => 20 + i).filter((r) => !skip.includes(r)).map((r) => [14, r] as const);
/** The problem of column `col` under a raised bottom at row 20. */
const fails = (col: number) => [`column ${col} under the raised bottom at row 20 is neither solid nor empty all the way down`];
/** Row 26 made solid in columns `from` to `to`, on the floor (rows 27 to 29). */
const row26 = (from: number, to: number) => cols(from, to).map((c) => [c, 26] as const);
/** A cordel over column 63, its top at y. */
const cordel = (y: number) => ({ cordeles: [{ x: 63 * TILE, y, w: TILE }] });
/** A raised bottom at `row` over a pit at columns 10 to 13, empty all the way down. */
const at = (row: number) => tall([{ fromCol: 10, toCol: 13, row }], { pits: cols(10, 13) });
/** A raised bottom at row 28 over the floor, from `fromCol` to `toCol`. */
const over28 = (fromCol: number, toCol: number) => tall([{ fromCol, toCol, row: 28 }]);
/** A raised bottom at row 27 over a pit at columns 10 to 13, and `second`. */
const two = (second: Bottom) => tall([{ fromCol: 10, toCol: 13, row: 27 }, second], { pits: cols(10, 13) });
/** GDD-BOS-01: a one-screen boss level `height` rows tall. */
const tallArena = (height: number) => entry({ width: 30, ofrendas: [], exit: null, boss: { x: 240, y: 72, floor: 224 }, height });

describe('GDD-TEC-04 and GDD-WLD-03 raised bottoms in the validator', () => {
  it('GDD-WLD-03 a pit column under a raised bottom is one whose own bottom row is empty', () => {
    // The shelf's ground ends at its row 13, the span's bottom row: only the pit's columns are empty there. Read on the last row, every
    // column of the shelf would be a pit. (The shelf breaks the rule that a column under a raised bottom is solid all the way down, so in a
    // level that passes the validator both readings agree: the gaps are read off the tiles here, as `openGaps` reads them.)
    expect(gaps(shelf(cols(60, 65)).level.world, shelf(cols(60, 65)).level.bottoms)).toEqual([{ col: 60, width: 6 }]);
    expect(gaps(shelf(cols(60, 65)).level.world)).toEqual([{ col: 56, width: 16 }]);
    expect(openGaps(shelf(cols(60, 66)).level)).toEqual([{ col: 60, width: 7 }]);
  });

  it('GDD-WLD-03 under a raised bottom the bank is found from the span row', () => {
    // A cordel over column 63 of a 7-tile pit covers it when its top is at most 48 px over the shelf's top (y 160): the bank found by
    // walking up from the span's row 13. From the last row there is no ground at all.
    expect(openGaps(shelf(cols(60, 66), { level: cordel(112) }).level)).toEqual([{ col: 60, width: 3 }, { col: 64, width: 3 }]);
    expect(openGaps(shelf(cols(60, 66), { level: cordel(111) }).level)).toEqual([{ col: 60, width: 7 }]);
  });

  it('GDD-TEC-04 a raised bottom row is inside the level', () => {
    // Over a pit at columns 10 to 13, empty all the way down.
    expect(validateLevel(at(-1))).toEqual(['raised bottom at columns 10 to 13 has its row -1 outside the level']);
    expect(validateLevel(at(30))).toEqual(['raised bottom at columns 10 to 13 has its row 30 outside the level']);
    expect(validateLevel(at(0))).toEqual([]);
    expect(validateLevel(at(28))).toEqual([]);
  });

  it("GDD-TEC-04 a raised bottom on the level's last row is a problem", () => {
    expect(validateLevel(at(29))).toEqual(["raised bottom at columns 10 to 13 is on the level's last row (29)"]);
    expect(validateLevel(at(28))).toEqual([]);
  });

  it('GDD-TEC-04 a raised bottom runs from its first column to its last', () => {
    expect(validateLevel(tall([{ fromCol: 13, toCol: 10, row: 20 }], { pits: cols(10, 13) }))).toEqual(['raised bottom at columns 13 to 10 runs backwards']);
    expect(validateLevel(tall([{ fromCol: 10, toCol: 10, row: 20 }], { pits: cols(10, 13) }))).toEqual([]);
  });

  it('GDD-TEC-04 a raised bottom columns are inside the level', () => {
    // Over the floor, its row 28 solid, 29 solid under it.
    expect(validateLevel(over28(-1, 3))).toEqual(['raised bottom at columns -1 to 3 reaches outside the level']);
    expect(validateLevel(over28(86, 90))).toEqual(['raised bottom at columns 86 to 90 reaches outside the level']);
    expect(validateLevel(over28(0, 3))).toEqual([]);
    expect(validateLevel(over28(86, 89))).toEqual([]);
  });

  it('GDD-TEC-04 two raised bottoms may not overlap', () => {
    expect(validateLevel(two({ fromCol: 13, toCol: 15, row: 27 }))).toEqual(['raised bottoms at columns 10 to 13 and 13 to 15 overlap']);
    expect(validateLevel(two({ fromCol: 14, toCol: 15, row: 27 }))).toEqual([]);
  });

  it('GDD-TEC-04 under a raised bottom every column is solid or empty all the way down', () => {
    // A span at row 20 over a pit (columns 10 to 13, empty from row 0 to the last, 29) and over a pillar at column 14 (solid from row 20 to
    // the last): it passes. Each case below differs from it in one tile, or in the review's case in the pit column's ground. Registered as
    // World 2 (raised bottoms are checked in every world): the pillar rises 7 tiles over the pit, which World 3's gap rule does not allow.
    const span = [{ fromCol: 10, toCol: 14, row: 20 }];
    expect(validateLevel(tall(span, { world: 2, pits: cols(10, 13), solid: pillar() }))).toEqual([]);
    // A pit column with a tile right under its bottom row, or one in the level's last row.
    expect(validateLevel(tall(span, { world: 2, pits: cols(10, 13), solid: [...pillar(), [11, 21]] }))).toEqual(fails(11));
    expect(validateLevel(tall(span, { world: 2, pits: cols(10, 13), solid: [...pillar(), [11, 29]] }))).toEqual(fails(11));
    // A solid column with air right under its bottom row, or in the level's last row (column 14 out of the floor, its rows 20 to 28 solid).
    expect(validateLevel(tall(span, { world: 2, pits: cols(10, 13), solid: pillar([21]) }))).toEqual(fails(14));
    expect(validateLevel(tall(span, { world: 2, pits: [...cols(10, 14)], solid: [...pillar(), [14, 27], [14, 28]] }))).toEqual(fails(14));
    // The review's case: a pit column empty on its bottom row with ground right under it, solid down to the last row: he would land on the
    // floor line and stand below the picture, never lost.
    expect(validateLevel(tall(span, { world: 2, pits: cols(10, 13), solid: [...pillar(), ...Array.from({ length: 9 }, (_, i) => [11, 21 + i] as const)] }))).toEqual(fails(11));
    // A tile hung in the pit is a ledge nobody sees.
    expect(validateLevel(tall(span, { world: 2, pits: cols(10, 13), solid: [...pillar(), [11, 24]] }))).toEqual(fails(11));
    // Over the floor (its top row 27): from row 27 down it is solid all the way; from row 26, air with solid under it.
    expect(validateLevel(tall([{ fromCol: 15, toCol: 17, row: 27 }]))).toEqual([]);
    expect(validateLevel(tall([{ fromCol: 15, toCol: 15, row: 26 }]))).toEqual(['column 15 under the raised bottom at row 26 is neither solid nor empty all the way down']);
  });

  it("GDD-TEC-04 the spawn stands above its column's bottom row", () => {
    // The spawn stands on the floor's top row 27 (y 432): on it as the bottom row passes, one row higher fails (the columns made solid from
    // that row down, so only this check fails).
    expect(validateLevel(tall([{ fromCol: 2, toCol: 4, row: 27 }]))).toEqual([]);
    expect(validateLevel(tall([{ fromCol: 2, toCol: 4, row: 26 }], { solid: row26(2, 4) }))).toEqual(["the spawn at 56,432 is below its column's bottom row (26)"]);
  });

  it("GDD-TEC-04 every ofrenda stands above its column's bottom row", () => {
    expect(validateLevel(tall([{ fromCol: 29, toCol: 31, row: 27 }]))).toEqual([]);
    expect(validateLevel(tall([{ fromCol: 29, toCol: 31, row: 26 }], { solid: row26(29, 31) }))).toEqual(["ofrenda o0 at 488,432 is below its column's bottom row (26)"]);
  });

  it("GDD-TEC-04 the exit stands above its column's bottom row", () => {
    expect(validateLevel(tall([{ fromCol: 84, toCol: 86, row: 27 }]))).toEqual([]);
    expect(validateLevel(tall([{ fromCol: 84, toCol: 86, row: 26 }], { solid: row26(84, 86) }))).toEqual(["the exit at 1368,432 is below its column's bottom row (26)"]);
  });

  it('GDD-WLD-03 a level is 17 to 51 rows tall: 16 fails, 17 passes, 51 passes, 52 fails', () => {
    expect(validateLevel(entry({ height: 16 }))).toEqual(['16 rows tall, expected 17 to 51']);
    expect(validateLevel(entry({ height: 17 }))).toEqual([]);
    expect(validateLevel(entry({ height: 51 }))).toEqual([]);
    expect(validateLevel(entry({ height: 52 }))).toEqual(['52 rows tall, expected 17 to 51']);
  });

  it('GDD-BOS-01 a boss level is exactly 17 rows tall: 18 fails', () => {
    expect(validateLevel(tallArena(17))).toEqual([]);
    expect(validateLevel(tallArena(18))).toEqual(['18 rows tall, a boss level is 17']);
  });

  it('GDD-TEC-04 a test level is held to the row limits and the span checks too', () => {
    // 52 rows (the floor rows 49 to 51, its top y 784), no exit, and a raised bottom that breaks each check.
    const broken: Bottom[] = [
      { fromCol: 10, toCol: 13, row: -1 },
      { fromCol: 20, toCol: 21, row: 51 },
      { fromCol: 25, toCol: 24, row: 40 },
      { fromCol: 88, toCol: 90, row: 50 },
      { fromCol: 40, toCol: 42, row: 50 },
      { fromCol: 42, toCol: 43, row: 50 },
      { fromCol: 60, toCol: 60, row: 40 },
      { fromCol: 2, toCol: 4, row: 48 },
      { fromCol: 29, toCol: 31, row: 48 },
    ];
    // Row 48 solid under the last two, so they break only the standing check.
    const solid = [...cols(2, 4), ...cols(29, 31)].map((c) => [c, 48] as const);
    expect(validateLevel(entry({ world: 3, height: 52, test: true, exit: null, pits: cols(10, 13), solid, level: { bottoms: broken } }))).toEqual([
      '52 rows tall, expected 17 to 51',
      'raised bottom at columns 10 to 13 has its row -1 outside the level',
      "raised bottom at columns 20 to 21 is on the level's last row (51)",
      'raised bottom at columns 25 to 24 runs backwards',
      'raised bottom at columns 88 to 90 reaches outside the level',
      'raised bottoms at columns 40 to 42 and 42 to 43 overlap',
      'column 60 under the raised bottom at row 40 is neither solid nor empty all the way down',
      "the spawn at 56,784 is below its column's bottom row (48)",
      "ofrenda o0 at 488,784 is below its column's bottom row (48)",
    ]);
  });
});

describe('GDD-TEC-04 and GDD-WLD-05 crumbled ledges that come back', () => {
  const ledge = { crumbles: [{ col: 40, row: 10 }] };

  it('GDD-WLD-05 only a World 3 level may have ledges that come back, and a World 3 level with crumbling tiles must', () => {
    expect(validateLevel(entry({ world: 2, level: { ...ledge, crumblesReturn: true } }))).toEqual(['crumbling tiles that come back, only Worlds 3 and 4 have them']);
    expect(validateLevel(entry({ world: 1, level: { crumblesReturn: true } }))).toEqual(['crumbling tiles that come back, only Worlds 3 and 4 have them']);
    expect(validateLevel(entry({ world: 3, level: ledge }))).toEqual(["crumbling tiles that do not come back, World 3's do"]);
    expect(validateLevel(entry({ world: 3, test: true, exit: null, level: ledge }))).toEqual(["crumbling tiles that do not come back, World 3's do"]);
    expect(validateLevel(entry({ world: 3, level: { ...ledge, crumblesReturn: true } }))).toEqual([]);
    expect(validateLevel(entry({ world: 3 }))).toEqual([]);
    // L-028: the other worlds keep their tiles that stay gone.
    expect(validateLevel(entry({ world: 2, level: ledge }))).toEqual([]);
  });
});

/** GDD-ENM-04: a Murciélago with the loop given, its middle at (x, y). */
const bat = (x: number, y: number, o: Partial<Enemy> = {}): Enemy => ({ x, y, kind: 'murcielago', ...o });
/** The problems of the level with one Murciélago whose loop's middle is (800, 100), high over the floor and far from every respawn. */
const looping = (o: Partial<Enemy>) => validateLevel(entry({ enemies: [bat(800, 100, o)] }));

describe('GDD-TEC-04 and GDD-ENM-04 Murciélagos in the validator', () => {
  it("GDD-ENM-04 a Murciélago's loop is within 48 px across and 24 px up and down, its phase a whole step of the loop", () => {
    expect(looping({ rx: 48, ry: 24, phase: 239 })).toEqual([]);
    expect(looping({ rx: 0, ry: 0, phase: 0 })).toEqual([]);
    expect(looping({ rx: 49 })).toEqual(['murciélago at 800,100 has rx 49, expected 0 to 48']);
    expect(looping({ rx: -1 })).toEqual(['murciélago at 800,100 has rx -1, expected 0 to 48']);
    expect(looping({ ry: 25 })).toEqual(['murciélago at 800,100 has ry 25, expected 0 to 24']);
    expect(looping({ ry: -1 })).toEqual(['murciélago at 800,100 has ry -1, expected 0 to 24']);
    for (const phase of [240, 1.5, -1]) expect(looping({ phase }), `phase ${phase}`).toEqual([`murciélago at 800,100 has phase ${phase}, expected a whole step from 0 to 239`]);
  });

  it("GDD-ENM-04 a Murciélago's box touches no solid tile, spike or crumbling tile anywhere on its loop", () => {
    // A loop 48 px across and 24 px up and down that starts at its top (phase 180). From (792, 99) its far right end puts its box's right
    // edge at x 848, the left edge of column 53, and its lowest point puts its box's bottom at y 128, the top of row 8, over column 49 (its
    // box x 784 to 800 there). A tile at column 53, row 6 (y 96 to 112) is beside its right end.
    const loop = { rx: 48, ry: 24, phase: 180 };
    const flying = (x: number, y: number, o: Options = {}) => validateLevel(entry({ ...o, enemies: [bat(x, y, loop)] }));
    expect(flying(792, 99)).toEqual([]);
    // Moved 1 px right, only its far right end reaches into column 53; moved 1 px down, only its lowest point reaches into row 8.
    expect(flying(793, 99, { solid: [[53, 6]] })).toEqual(['murciélago at 793,99 touches a tile on its loop']);
    expect(flying(792, 100, { solid: [[49, 8]] })).toEqual(['murciélago at 792,100 touches a tile on its loop']);
    // A crumbling tile or a spike's tile there is the same.
    expect(flying(793, 99, { level: { crumbles: [{ col: 53, row: 6 }] } })).toEqual(['murciélago at 793,99 touches a tile on its loop']);
    expect(flying(793, 99, { level: { spikes: [{ col: 53, row: 6 }] } })).toEqual(['murciélago at 793,99 touches a tile on its loop']);
    expect(flying(792, 100, { level: { crumbles: [{ col: 49, row: 8 }] } })).toEqual(['murciélago at 792,100 touches a tile on its loop']);
    // Where its box only shares an edge with the tile: at (792, 99) its right edge meets column 53 and its bottom meets row 8.
    expect(flying(792, 99, { solid: [[53, 6], [49, 8]] })).toEqual([]);
    expect(flying(792, 99, { level: { crumbles: [{ col: 53, row: 6 }, { col: 49, row: 8 }], spikes: [{ col: 53, row: 6 }] } })).toEqual([]);
  });

  it('GDD-ENM-01 a Murciélago keeps 3 tiles from every respawn along its whole loop', () => {
    // The first ofrenda stands on a pillar at column 30 (its top y 160) at (488, 160); the bat's loop's middle is 80 px to its right, at the
    // same height, and a loop 40 px across brings it to x 528, 40 px from the ofrenda. With rx 0 it hovers 80 px away.
    const stand = [10, 11, 12, 13].map((r) => [30, r] as const);
    const ofrendas = [{ id: 'o0', x: 488, y: 160 }, { id: 'o1', x: 808, y: 224 }, { id: 'o2', x: 1208, y: 224 }];
    const fromOfrenda = (rx: number) => validateLevel(entry({ solid: stand, level: { ofrendas }, enemies: [bat(568, 160, { rx })] }));
    expect(fromOfrenda(40)).toEqual(['murcielago at 568,160 is 40 px from the respawn at 488,160, under 48']);
    expect(fromOfrenda(0)).toEqual([]);
  });
});

/** GDD-ENM-04: an Armadillo, its feet at (x, y). */
const armadillo = (x: number, y: number): Enemy => ({ x, y, kind: 'armadillo' });
/** A wall 2 tiles tall standing on the floor (rows 12 and 13) in column `col`. */
const wallAt = (col: number) => [[col, 12], [col, 13]] as const;
/** A level rail on the floor (y = 224) from column `col`, 4 tiles, ending in a buffer: its cart stands at x col * 16 to col * 16 + 32. */
const railAt = (col: number): Rail => ({ x: col * TILE, y: 224, dir: 1, segments: [{ kind: 'level', tiles: 4 }], end: 'buffer' });
/** World 3, the ofrendas far right, with the tiles, rails and Armadillos given. */
const mine = (solid: readonly (readonly [number, number])[], rails: readonly Rail[], enemies: readonly Enemy[], o: Options = {}) =>
  validateLevel(entry({ world: 3, ofrendas: [60, 70, 80], solid, enemies, level: { rails }, ...o }));

describe('GDD-TEC-04 and GDD-ENM-04 Armadillos in the validator', () => {
  it('GDD-ENM-04 an Armadillo starts on the ground: on a tile top or a slope surface, not in the air', () => {
    expect(mine([], [], [armadillo(408, 224)])).toEqual([]);
    expect(mine([], [], [armadillo(408, 223)])).toEqual(['armadillo at column 25 does not stand on the ground']);
    expect(mine([], [], [armadillo(408, 200)])).toEqual(['armadillo at column 25 does not stand on the ground']);
    // Nor sunk 1 px into the floor.
    expect(mine([], [], [armadillo(408, 225)])).toEqual(['armadillo at column 25 does not stand on the ground']);
    // A 45 degree slope rising right in column 40 (x 640 to 656) on the floor: its surface y = 224 - (x - 640); at x = 648 it is 216.
    const slope: Options = { slopes: [[40, 13, '/']] };
    expect(mine([], [], [armadillo(648, 216)], slope)).toEqual([]);
    expect(mine([], [], [armadillo(648, 215)], slope)).toEqual(['armadillo at column 40 does not stand on the ground']);
    expect(mine([], [], [armadillo(648, 217)], slope)).toEqual(['armadillo at column 40 does not stand on the ground']);
  });

  it('GDD-ENM-04 an Armadillo is allowed in World 3 only', () => {
    expect(validateLevel(entry({ world: 2, enemies: [armadillo(408, 224)] }))).toEqual(['armadillo at column 25 in World 2, only World 3 has them']);
    expect(validateLevel(entry({ world: 1, enemies: [armadillo(408, 224)] }))).toEqual(['armadillo at column 25 in World 1, only World 3 has them']);
    expect(validateLevel(entry({ world: 3, enemies: [armadillo(408, 224)] }))).toEqual([]);
  });

  it('GDD-ENM-04 an Armadillo walk range may not cross a standing cart start', { timeout: 30000 }, () => {
    // A pen between walls in columns 20 and 40; a rail in it from column 35 (its cart at x 560 to 592), which its walk crosses.
    const pen = [...wallAt(20), ...wallAt(40)];
    expect(mine(pen, [railAt(35)], [armadillo(408, 224)])).toEqual(['armadillo at column 25 walks into the start of the cart at column 35']);
    // The rail outside the pen, past its right wall: no problem.
    expect(mine(pen, [railAt(42)], [armadillo(408, 224)])).toEqual([]);
  });

  it('GDD-ENM-04 an Armadillo roll may not reach a cart start, also after rolling off a ledge onto the cart floor', { timeout: 30000 }, () => {
    // L-028: its walk stays on a block 3 tiles over the floor (columns 20 to 29, rows 11 to 13, its top y = 176), so the walk alone never
    // reaches the cart standing on the floor at column 36 (x 576 to 608); a roll right falls off the block's end, lands on the floor about
    // 33 px on and rolls into it. Walls in columns 14 and 44 close the stretch.
    const block = [20, 21, 22, 23, 24, 25, 26, 27, 28, 29].flatMap((c) => [[c, 11], [c, 12], [c, 13]] as const);
    const stretch = [...block, ...wallAt(14), ...wallAt(44)];
    expect(mine(stretch, [railAt(36)], [armadillo(408, 176)])).toEqual(['armadillo at column 25 rolls into the start of the cart at column 36']);
    // The same with a wall between the block and the cart (column 34, x 544 to 560): no problem.
    expect(mine([...stretch, ...wallAt(34)], [railAt(36)], [armadillo(408, 176)])).toEqual([]);
  });

  it('GDD-ENM-04 an Armadillo roll to the left may not reach a cart start either', { timeout: 30000 }, () => {
    // The mirror of the fixture above: its walk stays on a block (columns 30 to 39, top y = 176); the cart stands on the floor to its left
    // at column 22 (x 352 to 384). A roll left falls off the block's left end (x = 480), lands on the floor and rolls into it.
    const block = [30, 31, 32, 33, 34, 35, 36, 37, 38, 39].flatMap((c) => [[c, 11], [c, 12], [c, 13]] as const);
    const stretch = [...block, ...wallAt(14), ...wallAt(44)];
    expect(mine(stretch, [railAt(22)], [armadillo(568, 176)])).toEqual(['armadillo at column 35 rolls into the start of the cart at column 22']);
    // The same with a wall between the cart and where it lands (column 25, x 400 to 416): no problem.
    expect(mine([...stretch, ...wallAt(25)], [railAt(22)], [armadillo(568, 176)])).toEqual([]);
  });

  it('GDD-ENM-04 an Armadillo roll that ends in a pit before the cart is no problem', { timeout: 30000 }, () => {
    // On the floor between a wall in column 20 and a pit in columns 33 to 35 (open to the level's bottom); the cart beyond it at column 37.
    // Its walk turns at the pit's edge; a roll right falls in and out of the level.
    expect(mine([...wallAt(20), ...wallAt(44)], [railAt(37)], [armadillo(408, 224)], { pits: [33, 34, 35] })).toEqual([]);
    // With the pit filled its walk reaches the cart.
    expect(mine([...wallAt(20), ...wallAt(44)], [railAt(37)], [armadillo(408, 224)])).toEqual(['armadillo at column 25 walks into the start of the cart at column 37']);
  });
});

/** GDD-ENM-04: a Cacomixtle riding rail `rail`, its place given (x, y). `o` adds the fields a test sets (`sightException`). */
const cacomixtle = (x: number, y: number, rail = 0, o: Partial<Enemy> = {}): Enemy => ({ x, y, kind: 'cacomixtle', rail, ...o });
/** A rail rolling left on the floor from x = 800 (y = 224, a level 20 tiles, a buffer), or of these segments and end: its cart's middle starts at x = 784 and its floor is at y = 216. */
const ka = (segments: Rail['segments'] = [{ kind: 'level', tiles: 20 }], end: Rail['end'] = 'buffer', y = 224): Rail => ({ x: 800, y, dir: -1, segments, end });
/** The Cacomixtle at that rail's cart's start. */
const KA = cacomixtle(784, 216);
/** World 3 (or `world`), the ofrendas far right, with the rails, the Cacomixtles and the tiles given as in `mine`: every problem. */
const ringtailAll = (rails: readonly Rail[], enemies: readonly Enemy[], o: Options = {}) => mine(o.solid ?? [], rails, enemies, o);
/**
 * The same without rule (h), the cart in the round buttons' band: these fixtures stand on the 17-row floor (y = 224), where the camera
 * cannot move and every cart's box is on screen at y 208 to 224, 44 px under the band's line (y 180).
 * (h) is not what they test; its own describe below does, with `ringtailAll`.
 */
const ringtail = (rails: readonly Rail[], enemies: readonly Enemy[], o: Options = {}) => withoutButtons(ringtailAll(rails, enemies, o));
/** Problems but rule (h)'s, for a fixture on the 17-row floor (see `ringtail`). */
const withoutButtons = (problems: readonly string[]) => problems.filter((p) => !isButtonProblem(p));
/** One of (h)'s problems: the cart's box under the round buttons' top line or over the pause button's bottom line. */
const isButtonProblem = (p: string) => p.includes("px below the round buttons' top line") || p.includes("px above the pause button's bottom line");
/** A 1-tile ledge in column `col` at row `row` (its top y = 16 row). */
const ledge = (col: number, row: number) => [[col, row]] as const;

/** A rail of `before` tiles level, a tile of descent, `after` tiles level. */
const down = (before: number, after: number): Rail => {
  const segments: RailSegment[] = [{ kind: 'level', tiles: before }, { kind: 'descent', tiles: 1 }, { kind: 'level', tiles: after }];
  return ka(segments.filter((seg) => seg.tiles > 0));
};

/** A rail from x = 400 rolling right on the floor: its cart's middle at x = 416, its floor at y = 216, the sight stretch from x = 416 to 616 (columns 26 to 38). */
const kaRight = (segments: Rail['segments'] = [{ kind: 'level', tiles: 20 }]): Rail => ({ x: 400, y: 224, dir: 1, segments, end: 'buffer' });
const found = (col: number) => [`cacomixtle at 416,216 has ground at column ${col}, row 12, 24 px from its cart's floor in its sight stretch, expected within 8 or over 120`];
const downRight = (before: number, after: number): Rail => kaRight([{ kind: 'level', tiles: before }, { kind: 'descent', tiles: 1 }, { kind: 'level', tiles: after }]);

// A one-way platform is ground in its stretch too (GDD-WLD-05). The 20 tile rail of `ka()` from x = 800 rolling left: the floor at y = 216, the
// stretch from x = 784 to 584, which covers columns 36 to 48 (x 576 to 784). Worked by hand (L-077): a still platform 24 px over the floor
// (y = 192, x 640 to 672) is 24 px from it, in (8, 120], a problem; one at y = 80 is 136 px, not. A moving one from y = 100 to y = 200 is
// 116 to 16 px from it, which meets (8, 120], a problem; one from y = 50 to y = 90 is 166 to 126 px, not.
const withPlatform = (p: Partial<MovingPlatform>, enemy: Enemy = KA, rail: Rail = ka()) =>
  ringtail([rail], [enemy], { level: { rails: [rail], platforms: [{ x0: 640, y0: 192, x1: 640, y1: 192, w: 32, ...p }] } });
const PLATFORM = 'cacomixtle at 784,216 has a platform';
const TAIL = "from its cart's floor in its sight stretch, expected within 8 or over 120";

describe('GDD-TEC-04 and GDD-ENM-04 cacomixtle validator', () => {
  it('GDD-ENM-04 cacomixtle validator: a Cacomixtle on a level rail with a buffer and flat ground reports nothing', () => {
    // Its floor is 8 px over the rail's ground (y = 216), and the ground tops in its stretch are at y = 224, 8 px under it: the limit.
    expect(ringtail([ka()], [KA])).toEqual([]);
    // A climb in its stretch is uphill for it: nothing.
    expect(ringtail([ka([{ kind: 'level', tiles: 4 }, { kind: 'climb', tiles: 2 }, { kind: 'level', tiles: 14 }])], [KA])).toEqual([]);
  });

  it('GDD-ENM-04 cacomixtle validator rule a: its rail is a whole number that is a place in the level\'s rails', () => {
    expect(ringtail([ka()], [cacomixtle(784, 216, -1)])).toEqual(['cacomixtle at 784,216 has rail -1, expected a whole number from 0 to 0']);
    expect(ringtail([ka()], [cacomixtle(784, 216, 1.5)])).toEqual(['cacomixtle at 784,216 has rail 1.5, expected a whole number from 0 to 0']);
    expect(ringtail([ka()], [cacomixtle(784, 216, 1)])).toEqual(['cacomixtle at 784,216 has rail 1, expected a whole number from 0 to 0']);
    expect(ringtail([ka()], [{ x: 784, y: 216, kind: 'cacomixtle' }])).toEqual(['cacomixtle at 784,216 has rail undefined, expected a whole number from 0 to 0']);
  });

  it('GDD-ENM-04 cacomixtle validator rule b: its rail ends at a buffer', () => {
    expect(ringtail([ka(undefined, 'broken')], [KA])).toEqual(['cacomixtle at 784,216 rides a rail that ends broken, expected a buffer']);
  });

  it('GDD-ENM-04 cacomixtle validator rule c: at most one Cacomixtle rides a rail', () => {
    expect(ringtail([ka()], [KA, KA])).toEqual(['cacomixtle at 784,216 rides rail 0, which another cacomixtle rides']);
    // Two rails with one each: nothing (the second on the floor 400 px further left, its Cacomixtle at its cart's start).
    const second: Rail = { ...ka(), x: 400 };
    expect(ringtail([ka(), second], [KA, cacomixtle(384, 216, 1)])).toEqual([]);
  });

  it('GDD-ENM-04 cacomixtle validator rule d: x and y are its place at its cart\'s start, each field alone', () => {
    expect(ringtail([ka()], [cacomixtle(785, 216)])).toEqual(['cacomixtle at 785,216 is not at its cart\'s start, expected 784,216']);
    expect(ringtail([ka()], [cacomixtle(783, 216)])).toEqual(['cacomixtle at 783,216 is not at its cart\'s start, expected 784,216']);
    expect(ringtail([ka()], [cacomixtle(784, 217)])).toEqual(['cacomixtle at 784,217 is not at its cart\'s start, expected 784,216']);
    expect(ringtail([ka()], [cacomixtle(784, 215)])).toEqual(['cacomixtle at 784,215 is not at its cart\'s start, expected 784,216']);
    // Rolling right the middle is 16 px right of the rail's start.
    const right: Rail = { x: 800, y: 224, dir: 1, segments: [{ kind: 'level', tiles: 20 }], end: 'buffer' };
    expect(ringtail([right], [cacomixtle(816, 216)])).toEqual([]);
    expect(ringtail([right], [cacomixtle(784, 216)])).toEqual(['cacomixtle at 784,216 is not at its cart\'s start, expected 816,216']);
  });

  it('GDD-ENM-04 cacomixtle validator rule e: no descent in its sight stretch, 200 px from its middle or the buffer\'s middle-stop', () => {
    // The stretch is 200 px across from the middle: m from 16 to 216. A descent at tile 12 (m 192 to 208) or 13 (208 to 224) is in it; at tile 14 (224 to 240) it is just past.
    expect(ringtail([down(12, 7)], [KA])).toEqual(['cacomixtle at 784,216 has a descent in its sight stretch, 192 to 208 px across']);
    expect(ringtail([down(13, 6)], [KA])).toEqual(['cacomixtle at 784,216 has a descent in its sight stretch, 208 to 224 px across']);
    expect(ringtail([down(14, 5)], [KA])).toEqual([]);
    // Where the buffer is nearer: 14 tiles, the buffer's middle-stop at m = 208. A descent at tile 12 is in the stretch; at tile 13, from m = 208 on, it is not.
    expect(ringtail([down(12, 1)], [KA])).toEqual(['cacomixtle at 784,216 has a descent in its sight stretch, 192 to 208 px across']);
    expect(ringtail([down(13, 0)], [KA])).toEqual([]);
    // 15 tiles: the stretch ends at 216, so a descent at tile 13 (208 to 224) is in it.
    expect(ringtail([down(13, 1)], [KA])).toEqual(['cacomixtle at 784,216 has a descent in its sight stretch, 208 to 224 px across']);
    // A descent under the cart's back half only (the first tile, m 0 to 16) is before its middle: no problem. The rail starts 16 px up so its floor at the middle is the same.
    const first: Rail = { x: 800, y: 208, dir: -1, segments: [{ kind: 'descent', tiles: 1 }, { kind: 'level', tiles: 14 }], end: 'buffer' };
    expect(ringtail([first], [KA])).toEqual([]);
  });

  it('GDD-ENM-04 cacomixtle validator rule f: every ground in its stretch is within 8 px of its cart\'s floor, or over 120 px from it', () => {
    // The stretch of the 20 tile rail runs from x = 784 to 584 (columns 36 to 48). The floor is at y = 216 (the rail at 224).
    const withLedge = (col: number, row: number, rail = ka()) => ringtail([rail], [KA], { solid: ledge(col, row) });
    // A ledge 24 px over the floor (row 12, top y = 192) fails; one 136 px over (row 5, y = 80) passes; one exactly 120 over (row 6, y = 96) fails; one exactly 8 over (row 13, y = 208) passes.
    expect(withLedge(42, 12)).toEqual(['cacomixtle at 784,216 has ground at column 42, row 12, 24 px from its cart\'s floor in its sight stretch, expected within 8 or over 120']);
    expect(withLedge(42, 5)).toEqual([]);
    expect(withLedge(42, 6)).toEqual(['cacomixtle at 784,216 has ground at column 42, row 6, 120 px from its cart\'s floor in its sight stretch, expected within 8 or over 120']);
    expect(withLedge(42, 13)).toEqual([]);
    // With the rail 1 px lower (the floor at y = 217, the ground 7 px under it): a ledge at row 13 is 9 px over it and fails, and one at row 6 is 121 over it and passes.
    const low = ka(undefined, 'buffer', 225);
    const lowKa = cacomixtle(784, 217);
    const atLow = (col: number, row: number) => ringtail([low], [lowKa], { solid: ledge(col, row) });
    expect(ringtail([low], [lowKa])).toEqual([]);
    expect(atLow(42, 13)).toEqual(['cacomixtle at 784,217 has ground at column 42, row 13, 9 px from its cart\'s floor in its sight stretch, expected within 8 or over 120']);
    expect(atLow(42, 6)).toEqual([]);
    // A ledge in the column just past the stretch's end (x 584; column 35 is x 560 to 576) is not in it; column 36 (576 to 592) is.
    expect(withLedge(35, 12)).toEqual([]);
    expect(withLedge(36, 12)).toEqual(['cacomixtle at 784,216 has ground at column 36, row 12, 24 px from its cart\'s floor in its sight stretch, expected within 8 or over 120']);
    // The same at the near end: the stretch starts at the middle (x 784, column 49 is 784 to 800): column 49 is outside it, 48 inside.
    expect(withLedge(49, 12)).toEqual([]);
    expect(withLedge(48, 12)).toEqual(['cacomixtle at 784,216 has ground at column 48, row 12, 24 px from its cart\'s floor in its sight stretch, expected within 8 or over 120']);
    // Where the buffer is nearer (14 tiles: the stretch ends at x = 592, column 36 is 576 to 592, outside it; column 37 inside).
    const short = ka([{ kind: 'level', tiles: 14 }]);
    expect(withLedge(36, 12, short)).toEqual([]);
    expect(withLedge(37, 12, short)).toEqual(['cacomixtle at 784,216 has ground at column 37, row 12, 24 px from its cart\'s floor in its sight stretch, expected within 8 or over 120']);
    // A crumbling tile's top counts too (World 3's crumbled ledges come back).
    expect(ringtail([ka()], [KA], { level: { rails: [ka()], crumbles: [{ col: 42, row: 12 }], crumblesReturn: true } })).toEqual([
      'cacomixtle at 784,216 has ground at column 42, row 12, 24 px from its cart\'s floor in its sight stretch, expected within 8 or over 120',
    ]);
  });

  it('GDD-ENM-04 cacomixtle validator platforms are ground: a still platform is checked at its top, within 8 px or over 120', () => {
    expect(withPlatform({})).toEqual([`${PLATFORM} at 640,192, 24 px ${TAIL}`]);
    expect(withPlatform({ y0: 80, y1: 80 })).toEqual([]);
    // The band's edges: 120 px is a problem, 121 is not; 8 is not, 9 is.
    expect(withPlatform({ y0: 96, y1: 96 })).toEqual([`${PLATFORM} at 640,96, 120 px ${TAIL}`]);
    expect(withPlatform({ y0: 95, y1: 95 })).toEqual([]);
    expect(withPlatform({ y0: 208, y1: 208 })).toEqual([]);
    expect(withPlatform({ y0: 207, y1: 207 })).toEqual([`${PLATFORM} at 640,207, 9 px ${TAIL}`]);
    // Under the floor as well as over it.
    expect(withPlatform({ y0: 240, y1: 240 })).toEqual([`${PLATFORM} at 640,240, 24 px ${TAIL}`]);
  });

  it('GDD-ENM-04 cacomixtle validator platforms are ground: a moving platform is checked over the range of its path', () => {
    expect(withPlatform({ y0: 100, y1: 200 })).toEqual([`${PLATFORM} moving from 640,100 to 640,200, 16 to 116 px ${TAIL}`]);
    expect(withPlatform({ y0: 50, y1: 90 })).toEqual([]);
    // Over the floor's own height the path's near end is 0: a path from y = 50 to y = 400 crosses the whole band though its ends are 166 and 184 px away.
    expect(withPlatform({ y0: 50, y1: 400 })).toEqual([`${PLATFORM} moving from 640,50 to 640,400, 0 to 184 px ${TAIL}`]);
    // Entirely within 8 px of the floor (y 208 to 222, 8 and 6 px): fine; one px further (y 207 to 210, 9 px at the far end): a problem.
    expect(withPlatform({ y0: 208, y1: 222 })).toEqual([]);
    expect(withPlatform({ y0: 207, y1: 210 })).toEqual([`${PLATFORM} moving from 640,207 to 640,210, 6 to 9 px ${TAIL}`]);
    // The far end of its path 121 px and the near end 119: it reaches the band; both ends 121 and 122: it does not.
    expect(withPlatform({ y0: 95, y1: 97 })).toEqual([`${PLATFORM} moving from 640,95 to 640,97, 119 to 121 px ${TAIL}`]);
    expect(withPlatform({ y0: 94, y1: 95 })).toEqual([]);
  });

  it('GDD-ENM-04 cacomixtle validator platforms are ground only over the stretch\'s columns, the whole path of a moving one', () => {
    // Still: x 500 to 564 ends before column 36 (x 576); x 520 to 584 reaches it. At the near end the stretch's columns end at x = 784: x 784 is clear, 783 not.
    expect(withPlatform({ x0: 500, x1: 500, w: 64 })).toEqual([]);
    expect(withPlatform({ x0: 512, x1: 512, w: 64 })).toEqual([]);
    expect(withPlatform({ x0: 520, x1: 520, w: 64 })).toEqual([`${PLATFORM} at 520,192, 24 px ${TAIL}`]);
    expect(withPlatform({ x0: 784, x1: 784 })).toEqual([]);
    expect(withPlatform({ x0: 783, x1: 783 })).toEqual([`${PLATFORM} at 783,192, 24 px ${TAIL}`]);
    // Moving along x: a path from x = 400 to 500 (to x 532 with its width) never reaches it; one from 400 to 600 does, though its start does not; one from
    // 900 to 700 does, though its start does not.
    expect(withPlatform({ x0: 400, x1: 500, w: 32 })).toEqual([]);
    expect(withPlatform({ x0: 400, x1: 600, w: 32 })).toEqual([`${PLATFORM} moving from 400,192 to 600,192, 24 to 24 px ${TAIL}`]);
    expect(withPlatform({ x0: 900, x1: 700, w: 32 })).toEqual([`${PLATFORM} moving from 900,192 to 700,192, 24 to 24 px ${TAIL}`]);
  });

  it('GDD-ENM-04 cacomixtle validator on a rail rolling right: the sight stretch runs to the right of the middle', () => {
    // The rail from x = 400 rolling right: the middle at x = 416, the floor at y = 216, the stretch from x = 416 to 616 (columns 26 to 38).
    const right = cacomixtle(416, 216);
    const withLedge = (col: number, row: number) => ringtail([kaRight()], [right], { solid: ledge(col, row) });
    expect(ringtail([kaRight()], [right])).toEqual([]);
    expect(withLedge(26, 12)).toEqual(found(26));
    expect(withLedge(25, 12)).toEqual([]);
    expect(withLedge(38, 12)).toEqual(found(38));
    expect(withLedge(39, 12)).toEqual([]);
    // A descent in the stretch is reported (the first 200 px across from the middle), one just past it is not.
    expect(ringtail([downRight(12, 7)], [right])).toEqual(['cacomixtle at 416,216 has a descent in its sight stretch, 192 to 208 px across']);
    expect(ringtail([downRight(14, 5)], [right])).toEqual([]);
  });

  it('GDD-ENM-04 cacomixtle validator rule g: only World 3 has Cacomixtles', () => {
    expect(withoutButtons(validateLevel(entry({ world: 1, ofrendas: [60, 70, 80], enemies: [KA], level: { rails: [ka()] } })))).toEqual(['cacomixtle at 784,216 in World 1, only World 3 has them']);
    expect(withoutButtons(validateLevel(entry({ world: 2, ofrendas: [60, 70, 80], enemies: [KA], level: { rails: [ka()] } })))).toEqual(['cacomixtle at 784,216 in World 2, only World 3 has them']);
    expect(withoutButtons(validateLevel(entry({ world: 3, ofrendas: [60, 70, 80], enemies: [KA], level: { rails: [ka()] } })))).toEqual([]);
  });

  it('GDD-ENM-04 cacomixtle validator keeps 3 tiles from every respawn', () => {
    // The first ofrenda 40 px from it (x 744, on the floor at y = 224): the usual rule for every enemy.
    const ofrendas = [{ id: 'o0', x: 744, y: 224 }, { id: 'o1', x: 1128, y: 224 }, { id: 'o2', x: 1288, y: 224 }];
    expect(ringtail([ka()], [KA], { level: { rails: [ka()], ofrendas } })).toEqual(['cacomixtle at 784,216 is 40 px from the respawn at 744,224, under 48']);
  });

  it('GDD-ENM-04 cacomixtle sight exception skips only the ground band', () => {
    // L-028: a Cacomixtle that breaks every rule: a broken end (b), 1 px off its place (d), a descent in its stretch (e) and a ledge 24 px over its floor (f).
    const bad = ka([{ kind: 'level', tiles: 12 }, { kind: 'descent', tiles: 1 }, { kind: 'level', tiles: 7 }], 'broken');
    const place = (o: Partial<Enemy>) => cacomixtle(785, 216, 0, o);
    const all = (o: Partial<Enemy>) => ringtail([bad], [place(o)], { solid: ledge(42, 12), level: { rails: [bad], platforms: [{ x0: 640, y0: 192, x1: 640, y1: 192, w: 32 }] } });
    const b = 'cacomixtle at 785,216 rides a rail that ends broken, expected a buffer';
    const d = "cacomixtle at 785,216 is not at its cart's start, expected 784,216";
    const e = 'cacomixtle at 785,216 has a descent in its sight stretch, 192 to 208 px across';
    const f = "cacomixtle at 785,216 has ground at column 42, row 12, 24 px from its cart's floor in its sight stretch, expected within 8 or over 120";
    // (and a platform 24 px over its floor, which is the ground band's too)
    const g = "cacomixtle at 785,216 has a platform at 640,192, 24 px from its cart's floor in its sight stretch, expected within 8 or over 120";
    expect(all({})).toEqual([b, d, e, f, g]);
    expect(all({ sightException: 'GDD-WLD-18: K1 meets him uphill, 40 px inside its sight' })).toEqual([b, d, e]);
    // An empty sentence is no exception: it is reported, and the ground band is still checked.
    expect(all({ sightException: '' })).toEqual([b, d, e, 'cacomixtle at 785,216 has an empty sight exception, expected the GDD sentence that names it', f, g]);
    // Alone, on a Cacomixtle with nothing else wrong.
    expect(ringtail([ka()], [cacomixtle(784, 216, 0, { sightException: '' })])).toEqual(['cacomixtle at 784,216 has an empty sight exception, expected the GDD sentence that names it']);
    expect(ringtail([ka()], [cacomixtle(784, 216, 0, { sightException: 'GDD-WLD-18: K1 meets him uphill, 40 px inside its sight' })], { solid: ledge(42, 12) })).toEqual([]);
  });
});


// GDD-ENM-04 (h), GDD-UI-04 "A Cacomixtle's cart and the phone's buttons" (user, 2026-11-15: "Layout rule"; 2026-11-17: "Every button"), on the
// round buttons' band (GDD-CTL-03 "The second step"): when he first sees a Cacomixtle, its cart's box lies between two lines on the screen, its
// bottom at most at y = 180 (the round buttons' top line: Jump's top on a 640 x 360 screen) and its top at least at y = 43.5 (the pause button's
// bottom line); sharing a line is clear. Worked by hand (L-077). He stands 200 px ahead of the cart's middle (the sight's edge), the cart rolling
// left (`ka()`: its middle at x = 784) so he stands at x = 584 in column 36, facing right. Up and down, his feet at rest on the line 162 px down
// (60% of the screen), within the limits of his column: in a 40-row level (640 px) 0 to 640 - 2 - 270 = 368, in a 17-row one 0 to 0. The cart's
// bottom is its rail's ground, so on screen it is that less the camera's y, and its box is 16 above that. One problem per ground and line,
// whatever the layout, the touch mode or Fuego: the band is the same in all of them.
const EDGE_EXCEPTION = 'GDD-WLD-18: a test fixture, the ground band is not what these are about';
/** A rail rolling left from x = 800 whose ground is at y = `y`, level for 20 tiles to a buffer; its cart's middle is at x = 784. */
const edgeRail = (y: number): Rail => ka(undefined, 'buffer', y);
/** The Cacomixtle at that rail's cart's start, with the exception, so that only (h) can speak (L-028). */
const edgeRider = (y: number, o: Partial<Enemy> = { sightException: EDGE_EXCEPTION }) => cacomixtle(784, y - 8, 0, o);
/** Ground tiles from column `from` to `to` in row `row`. */
const strip = (from: number, to: number, row: number) => cols(from, to).map((c) => [c, row] as const);
/** A level 40 rows tall with the tiles given (its 3 floor rows are 37 to 39, y = 592), the rail's ground at `y`, and its Cacomixtle; `level` merged in. */
const tallH = (solid: readonly (readonly [number, number])[], y: number, o: Partial<Enemy> = { sightException: EDGE_EXCEPTION }, level: Partial<Level> = {}) =>
  ringtailAll([edgeRail(y)], [edgeRider(y, o)], { height: 40, solid, level: { rails: [edgeRail(y)], ...level } });
/**
 * (h)'s problem: the cart's box `n` px under the round buttons' top line (`'buttons'`, y 180) or over the pause button's bottom line (`'pause'`,
 * y 43.5), his feet at column `col`, y `y`.
 */
const onBand = (who: string, n: number, line: 'buttons' | 'pause', col: number, y: number) =>
  line === 'buttons'
    ? `${who} has its cart's box ${n} px below the round buttons' top line (y 180) where it first sees him, standing at column ${col}, y ${y}`
    : `${who} has its cart's box ${n} px above the pause button's bottom line (y 43.5) where it first sees him, standing at column ${col}, y ${y}`;
/** Lab-3k with its rails and enemies as given. */
const labWith = (rails: readonly Rail[], enemies: readonly Enemy[]): LevelEntry => ({ id: 'lab-3k', world: 3, test: true, level: { ...LAB_3K_LEVEL, rails, enemies }, place: 'mina' });
/** A rail on the default floor (y = 224) rolling left from x = `x`. */
const railAtX = (x: number): Rail => ({ ...ka(undefined, 'buffer', 224), x });
/** A cart's box at screen y 218 to 234 (to his right): 54 px under the band's line. Its rail's ground at 480, his feet at `y`. */
const at234 = (y: number) => [onBand('cacomixtle at 784,472', 54, 'buttons', 36, y)];
/** A still platform 32 px wide, its left edge at `x0` and its top at `y`. */
const stillAt = (x0: number, y: number) => [{ x0, y0: y, x1: x0, y1: y, w: 32 }];

describe('GDD-ENM-04 a cacomixtle cart in the round buttons\' band', () => {
  /** His ground in a 40-row level: row 30 (y = 480), a strip of tiles over the floor. */
  const ground = strip(30, 43, 30);

  it('GDD-ENM-04 phone buttons: a cart at his height has its bottom at 162 on screen and passes', () => {
    // His feet at 480 put the camera's y at 480 - 162 = 318 (inside 0 to 368); the cart's bottom, on the same ground (y = 480), is at 162, its
    // box at 146 to 162: under the line 180 and over the line 43.5.
    expect(tallH([...ground, ...strip(44, 52, 30)], 480)).toEqual([]);
  });

  it('GDD-ENM-04 phone buttons: the K1 shape, a cart 2 tiles below his ground, is 14 px below the round buttons\' top line', () => {
    // The rail's ground at y = 512: its bottom on screen is 512 - 318 = 194 (162 + 32), its box y 178 to 194: 194 - 180 = 14 px below the line.
    expect(tallH([...ground, ...strip(44, 52, 32)], 512)).toEqual([onBand('cacomixtle at 784,504', 14, 'buttons', 36, 480)]);
  });

  it('GDD-ENM-04 phone buttons: one problem per ground, not per layout or touch mode', () => {
    // The K1 shape above: the band is the same in both layouts, both touch modes and with Fuego, so there is one problem, not eight.
    expect(tallH([...ground, ...strip(44, 52, 32)], 512).filter(isButtonProblem)).toHaveLength(1);
  });

  it('GDD-ENM-04 phone buttons: a cart 1 tile below his ground passes', () => {
    // The rail's ground at y = 496: the box at 162 to 178, clear of the line 180.
    expect(tallH([...ground, ...strip(44, 52, 31)], 496)).toEqual([]);
  });

  it('GDD-ENM-04 phone buttons: shared line at 180 passes, 181 is 1 px below', () => {
    // The rail's ground off the tile grid at y = 498: the box at 164 to 180 shares the line, no problem. At 499 it is 165 to 181: 1 px below.
    expect(tallH([...ground, ...strip(44, 52, 32)], 498)).toEqual([]);
    expect(tallH([...ground, ...strip(44, 52, 32)], 499)).toEqual([onBand('cacomixtle at 784,491', 1, 'buttons', 36, 480)]);
  });

  it('GDD-ENM-04 phone buttons: a cart 4 tiles below his ground is 46 px below, with the exception on', () => {
    // The rail's ground at y = 544: the cart's bottom is on screen at 544 - 318 = 226, its box y 210 to 226: 46 px below the line. (The floor's
    // top at row 37, y = 592, is in his reach of its floor, y = 536, but his feet there put the camera at the limit 368 and the cart at 160 to
    // 176: clear.)
    const who = 'cacomixtle at 784,536';
    const bad = tallH([...ground, ...strip(44, 52, 34)], 544);
    expect(bad).toEqual([onBand(who, 46, 'buttons', 36, 480)]);
    // The exception skips the ground band (f) alone: without it the ledge 56 px over its floor in its stretch is a problem too, and (h) stays.
    const bare = tallH([...ground, ...strip(44, 52, 34)], 544, {});
    expect(bare.filter(isButtonProblem)).toEqual(bad);
    expect(bare.length).toBeGreaterThan(bad.length);
  });

  it('GDD-ENM-04 phone buttons: a crumbling ledge is ground he stands on too', () => {
    // L-080: the same 4-tile-lower cart as above, his only ground in column 36 a crumbling ledge at row 30 (y = 480): the same 46 px.
    const rail = edgeRail(544);
    const solid = strip(44, 52, 34);
    const level = { rails: [rail], crumbles: [{ col: 36, row: 30 }], crumblesReturn: true };
    expect(ringtailAll([rail], [edgeRider(544)], { height: 40, solid, level })).toEqual([onBand('cacomixtle at 784,536', 46, 'buttons', 36, 480)]);
  });

  it('GDD-ENM-04 phone buttons: ground out of the ringtail\'s sight is not where he stands', () => {
    // A tile in column 36 at row 25 (y = 400) is 72 px over its floor (y = 472), beyond the 64 px it sees him within: his feet there would put the
    // camera at 238 and the cart's bottom at 242 on screen, under the line, but he never wakes the ringtail from there.
    expect(tallH([...ground, ...strip(44, 52, 30), [36, 25]], 480)).toEqual([]);
  });

  it('GDD-ENM-04 phone buttons: band edge at 64 px counts and fails, 65 px is ignored', () => {
    // The cart's floor F = 472 (its rail's ground 480, his ground too). A still platform over column 36 (x 576 to 608) with its top at F - 64 =
    // 408: `sees` wakes it at 64 px, so he stands there. The camera at 408 - 162 = 246, the cart's bottom at 480 - 246 = 234, its box 218 to
    // 234: 54 px below the line. At F - 65 = 407 it is out of the band; his ground at 480 has the box at 146 to 162: nothing.
    const solid = [...ground, ...strip(44, 52, 30)];
    expect(tallH(solid, 480, undefined, { platforms: stillAt(576, 408) })).toEqual(at234(408));
    expect(tallH(solid, 480, undefined, { platforms: stillAt(576, 407) })).toEqual([]);
  });

  it('GDD-ENM-04 phone buttons: the perch, a still platform 40 px over his ground, fails 22 px below the line', () => {
    // His ground 480, the cart at his height (floor 472), the perch's top at 440 over column 36 (32 px over the cart's floor). From his ground
    // the box is at 146 to 162 and passes; from the perch the camera is at 440 - 162 = 278, the cart's bottom at 480 - 278 = 202, its box 186 to
    // 202: 22 px below the line.
    const solid = [...ground, ...strip(44, 52, 30)];
    const onPerch = [onBand('cacomixtle at 784,472', 22, 'buttons', 36, 440)];
    expect(tallH(solid, 480, undefined, { platforms: stillAt(576, 440) })).toEqual(onPerch);
    // It covers his place (x = 584) from its left edge to its right, both counted: from x0 = 552 (to 584) to x0 = 584; at 551 and 585 it
    // is beside him and nothing is reported.
    expect(tallH(solid, 480, undefined, { platforms: stillAt(552, 440) })).toEqual(onPerch);
    expect(tallH(solid, 480, undefined, { platforms: stillAt(584, 440) })).toEqual(onPerch);
    expect(tallH(solid, 480, undefined, { platforms: stillAt(551, 440) })).toEqual([]);
    expect(tallH(solid, 480, undefined, { platforms: stillAt(585, 440) })).toEqual([]);
  });

  it('GDD-ENM-04 phone buttons: a moving platform is read at the highest point of its path in the band while it covers his place', () => {
    // A lift over column 36 from y 480 up to 300: its first point (480) passes, its path's highest point (300) is out of the band (F = 472, the
    // band 408 to 536), and the highest point of its path in the band, 408, fails as the still one at 408 does (54 px below the line).
    const solid = [...ground, ...strip(44, 52, 30)];
    expect(tallH(solid, 480, undefined, { platforms: [{ x0: 576, y0: 480, x1: 576, y1: 300, w: 32 }] })).toEqual(at234(408));
    // A diagonal path from (576, 480) to (776, 280), 32 wide: its left edge is at 576 + 200 f, so it covers x = 584 for f from 0 to 0.04, where
    // its top runs from 480 to 472. The highest there, 472, puts the box at 154 to 170: it passes, though its path reaches the band's top.
    expect(tallH(solid, 480, undefined, { platforms: [{ x0: 576, y0: 480, x1: 776, y1: 280, w: 32 }] })).toEqual([]);
    // One that moves across at 408 from x 400 to 500 (its right edge at 532 at most) never covers him: nothing.
    expect(tallH(solid, 480, undefined, { platforms: [{ x0: 400, y0: 408, x1: 500, y1: 408, w: 32 }] })).toEqual([]);
    // The same path to 560 does cover him (its right edge reaches 592) at its height: it fails as the still one at 408.
    expect(tallH(solid, 480, undefined, { platforms: [{ x0: 400, y0: 408, x1: 560, y1: 408, w: 32 }] })).toEqual(at234(408));
  });

  it('GDD-ENM-04 phone buttons: a path descending from over his place is read only where it is, its fraction clamped at 0', () => {
    // From (576, 440) down to (776, 640), 32 wide: it covers x = 584 for f from 0 to 0.04, its top 440 to 448, so the highest is 440 (not the 416
    // an unclamped f of -0.12 would give). His feet at 440: the camera at 278, the cart's bottom at 480 - 278 = 202, its box 186 to 202: 22 px
    // below the line and nothing else.
    const solid = [...ground, ...strip(44, 52, 30)];
    expect(tallH(solid, 480, undefined, { platforms: [{ x0: 576, y0: 440, x1: 776, y1: 640, w: 32 }] })).toEqual([onBand('cacomixtle at 784,472', 22, 'buttons', 36, 440)]);
  });

  it('GDD-ENM-04 phone buttons: a cart in the middle of the screen fails as at its edge', () => {
    // A 17-row level (the camera at 0), the rail's ground at 240 in a pit (columns 18 to 30), its cart's middle at 374 (box x 358 to 390, y 224
    // to 240); he stands at x 174, column 10, on the floor (y 224, 8 px over its floor 232); the scroll is 0. The band has no x edges: 240 - 180
    // = 60 px below the line.
    const clawRail = { ...ka(undefined, 'buffer', 240), x: 390 };
    expect(ringtailAll([clawRail], [cacomixtle(374, 232, 0, { sightException: EDGE_EXCEPTION })], { pits: cols(18, 30) }).filter(isButtonProblem)).toEqual([
      onBand('cacomixtle at 374,232', 60, 'buttons', 10, 224),
    ]);
  });

  it('GDD-ENM-04 phone buttons: a cart high on the screen fails on the pause button\'s line', () => {
    // A 40-row level, his ground at row 4 (y 64), the rail's ground at 40 (its floor 32, 32 px under his feet): the camera clamped at 0, the
    // box at y 24 to 40, over the line 43.5: 43.5 - 24 = 19.5 px above it, and one problem (the buttons' line, 180, is far below).
    expect(tallH([...strip(30, 43, 4)], 40)).toEqual([onBand('cacomixtle at 784,32', 19.5, 'pause', 36, 64)]);
  });

  it('GDD-ENM-04 phone buttons: a cart top at 44 passes the pause button\'s line, 43 is 0.5 px above it', () => {
    // As above, the camera clamped at 0. The rail's ground at 60: the box at 44 to 60, under the line 43.5, no problem. At 59 it is 43 to 59:
    // 43.5 - 43 = 0.5 px above.
    expect(tallH([...strip(30, 43, 4)], 60)).toEqual([]);
    expect(tallH([...strip(30, 43, 4)], 59)).toEqual([onBand('cacomixtle at 784,51', 0.5, 'pause', 36, 64)]);
  });

  it('GDD-ENM-04 phone buttons: piñata, door and fragile wall tops are ground, a spring is not', () => {
    // A tile in column 36 at row 27 (top y = 432), 40 px over the cart's floor (472): the camera at 270, the cart's bottom at 210, its box 194
    // to 210: 30 px below the line. A spring there throws him, so he never stands on it.
    const solid = [...ground, ...strip(44, 52, 30)];
    const onTop = [onBand('cacomixtle at 784,472', 30, 'buttons', 36, 432)];
    expect(tallH(solid, 480, undefined, { pinatas: [{ col: 36, row: 27 }] })).toEqual(onTop);
    expect(tallH(solid, 480, undefined, { doors: [{ col: 36, row: 27, height: 1 }] })).toEqual(onTop);
    expect(tallH(solid, 480, undefined, { fragiles: [{ col: 36, row: 27 }] })).toEqual(onTop);
    expect(tallH(solid, 480, undefined, { springs: [{ col: 36, row: 27 }] })).toEqual([]);
  });

  it('GDD-ENM-04 phone buttons: a slope surface is ground at his place, not the tile under it', () => {
    // A 45 degree slope rising right in column 36 at row 29 on his ground: its surface at x = 584 is 480 - 8 = 472. The rail's ground at 496
    // (floor 488, 16 px under his feet): the camera at 310, the cart's bottom at 186, its box 170 to 186: 6 px below the line. On the tile's
    // top (480) it would be at 162 to 178 and pass.
    expect(tallH([...ground, ...strip(44, 52, 31)], 496)).toEqual([]);
    expect(ringtailAll([edgeRail(496)], [edgeRider(496)], { height: 40, solid: [...ground, ...strip(44, 52, 31)], slopes: [[36, 29, '/']], level: { rails: [edgeRail(496)] } })).toEqual([
      onBand('cacomixtle at 784,488', 6, 'buttons', 36, 472),
    ]);
  });

  it('GDD-ENM-04 phone buttons: a camera at its top limit keeps the cart high on the screen', () => {
    // A 40-row level, his ground at y 96 (row 6), the rail's ground at 160 (floor 152, 56 px under his feet). The camera at max(0, 96 - 162)
    // = 0: the box at 144 to 160, between the lines 43.5 and 180. Unclamped it would be at -66 and the box at 210 to 226, 46 px below.
    expect(tallH([...strip(30, 43, 6), ...strip(44, 52, 10)], 160)).toEqual([]);
  });

  it('GDD-ENM-04 phone buttons: a camera held at its bottom limit, in a level 17 rows tall', () => {
    // The default floor's top is row 14 (y = 224), the camera cannot move (limits 0 to 0): the cart's box is on screen at 208 to 224, 44 px below
    // the line; its feet put the unclamped camera at 224 - 162 = 62, which would have it at 146 to 162 and pass.
    const problems = ringtailAll([ka()], [edgeRider(224)]);
    expect(problems).toEqual([onBand('cacomixtle at 784,216', 44, 'buttons', 36, 224)]);
    // The 17-row fixtures' filter drops exactly this.
    expect(withoutButtons(problems)).toEqual([]);
  });

  it('GDD-ENM-04 phone buttons: lab-3k as it is passes, its carts 4 px clear of the line, and 5 px lower is 1 px below', () => {
    // Lab-3k is 17 rows, the camera rests at y 0 and Ka's and Kb's carts' bottoms are at their rail's ground, the floor's top, y = 176: the
    // box at 160 to 176, 4 px clear of the line (180).
    const rails = LAB_3K_LEVEL.rails!;
    const [kaDef, kbDef, closet] = LAB_3K_LEVEL.enemies;
    expect(rails[0]!.y).toBe(176);
    expect(validateLevel(labWith(rails, LAB_3K_LEVEL.enemies))).toEqual([]);
    // Ka's rail 5 px lower (and its Cacomixtle with it): its box at 165 to 181, 1 px below, from both grounds he stands on at the wake line (the
    // perch's first column): the floor (176, 3 px under the cart's floor at 173) and the perch (y 136, 37 px over it), tiles first.
    const who = `cacomixtle at ${kaDef!.x},${kaDef!.y + 5}`;
    const col = LAB_3K_PERCH.x0 / TILE;
    expect(validateLevel(labWith([{ ...rails[0]!, y: rails[0]!.y + 5 }, rails[1]!], [{ ...kaDef!, y: kaDef!.y + 5 }, kbDef!, closet!]))).toEqual([
      onBand(who, 1, 'buttons', col, rails[0]!.y),
      onBand(who, 1, 'buttons', col, LAB_3K_PERCH.y0),
    ]);
  });

  it('GDD-ENM-04 phone buttons: a cart to his left near the screen\'s left edge', () => {
    // A rail from x = 400 rolling right (`kaRight`): the cart's middle at 416, he stands at 616 in column 38 facing left, the camera holds him 224 px
    // from its left edge (scroll 392), and the cart's box is on screen from 8 to 40, y 208 to 224: 44 px below the line.
    const right = cacomixtle(416, 216, 0, { sightException: EDGE_EXCEPTION });
    expect(ringtailAll([kaRight()], [right])).toEqual([onBand('cacomixtle at 416,216', 44, 'buttons', 38, 224)]);
  });

  it('GDD-ENM-04 phone buttons: the band spans the whole width: the same cart at screen x 8, 224 and 440 gives the same problem', () => {
    // The cart's box in a 17-row level is at y 208 to 224 wherever it is across: 44 px below the line. x 8: `kaRight` (above). x 440: `ka()`,
    // he at 584, column 36, the scroll 328. x 224: a rail from x = 256 rolling left, its cart's middle at 240, he at 40 (column 2) with the
    // camera at the level's edge (scroll 0): the box 224 to 256.
    expect(ringtailAll([kaRight()], [cacomixtle(416, 216, 0, { sightException: EDGE_EXCEPTION })])).toEqual([onBand('cacomixtle at 416,216', 44, 'buttons', 38, 224)]);
    expect(ringtailAll([railAtX(256)], [cacomixtle(240, 216)])).toEqual([onBand('cacomixtle at 240,216', 44, 'buttons', 2, 224)]);
    expect(ringtailAll([ka()], [KA])).toEqual([onBand('cacomixtle at 784,216', 44, 'buttons', 36, 224)]);
  });
});

// A liana (200, 64, 64) hangs from the underside of a tile at column 12, row 3 (x 192 to 208, y 48 to 64): its grip rests at (200, 128), his
// hanging body box (12 x 32, top middle at the grip's middle) at x 194 to 206, y 128 to 160. At step 30 the grip is at (245.2548, 109.2548),
// the box x 239.2548 to 251.2548, y 109.2548 to 141.2548; at step 90 it is at (154.7452, 109.2548), the box x 148.7452 to 160.7452.
const vine = (o: { solid?: readonly (readonly [number, number])[]; slopes?: readonly (readonly [number, number, string])[]; liana?: Partial<Liana>; level?: Partial<Level> } = {}) =>
  validateLevel(entry({ world: 4, test: true, solid: [[12, 3], ...(o.solid ?? [])], slopes: o.slopes ?? [], level: { lianas: [{ x: 200, y: 64, length: 64, ...o.liana }], ...o.level } }));
const arc = (x = 200) => [`liana at ${x},64 touches a tile on its arc`];
/** Where a liana's grip is at step k of a swing caught moving right (or left, `dir` -1). */
const swingAt = (def: Liana, k: number, dir: 1 | -1 = 1) => gripAt(def, { phase: 'held', k, dir });
/** The liana's own problems, a slope's left out. */
const lianaOnly = (problems: readonly string[]) => problems.filter((p) => p.startsWith('liana'));

describe('GDD-WLD-19 lianas', () => {
  it('GDD-WLD-19 a liana that hangs clear passes', () => {
    expect(vine()).toEqual([]);
    expect(vine({ liana: { length: 48 } })).toEqual([]);
    expect(vine({ liana: { length: 80 } })).toEqual([]);
  });

  it('GDD-WLD-19 a liana is 3 to 5 tiles long', () => {
    expect(vine({ liana: { length: 47 } })).toEqual(['liana at 200,64 is 47 px long, expected 48 to 80']);
    expect(vine({ liana: { length: 81 } })).toEqual(['liana at 200,64 is 81 px long, expected 48 to 80']);
    // Not rounded to a whole pixel.
    expect(vine({ liana: { length: 47.5 } })).toEqual(['liana at 200,64 is 47.5 px long, expected 48 to 80']);
    expect(vine({ liana: { length: 80.4 } })).toEqual(['liana at 200,64 is 80.4 px long, expected 48 to 80']);
    expect(vine({ liana: { length: 80.5 } })).toEqual(['liana at 200,64 is 80.5 px long, expected 48 to 80']);
  });

  it('GDD-WLD-19 a liana hangs from a solid tile', () => {
    // Not on a row's bottom edge: the tile at row 3 is solid, but its anchor is 6 px under it, or half a pixel.
    expect(vine({ liana: { y: 70 } })).toEqual(['liana at 200,70 hangs from no solid tile']);
    expect(vine({ liana: { y: 64.5 } })).toEqual(['liana at 200,64.5 hangs from no solid tile']);
    expect(vine({ liana: { y: 64.25 } })).toEqual(['liana at 200,64.25 hangs from no solid tile']);
    // On top of a solid tile, with nothing above it: under no tile.
    expect(validateLevel(entry({ world: 4, test: true, solid: [[12, 4]], level: { lianas: [{ x: 200, y: 64, length: 64 }] } }))).toEqual(['liana at 200,64 hangs from no solid tile']);
    // On the edge, with no tile above.
    expect(validateLevel(entry({ world: 4, test: true, level: { lianas: [{ x: 200, y: 64, length: 64 }] } }))).toEqual(['liana at 200,64 hangs from no solid tile']);
    // Column 12 starts at x 192: an anchor on that edge counts the column to its right; 0.1 px left of it is column 11, which is empty.
    expect(vine({ liana: { x: 192 } })).toEqual([]);
    expect(vine({ liana: { x: 191.9 } })).toEqual(['liana at 191.9,64 hangs from no solid tile']);
    // Column 12's right edge, x 208, counts column 13, which is empty.
    expect(vine({ liana: { x: 208 } })).toEqual(['liana at 208,64 hangs from no solid tile']);
  });

  it("GDD-WLD-19 a liana's hanging body touches no solid tile on its arc", () => {
    // Tile (15, 7) is x 240 to 256, y 112 to 128: the box of step 30 (x 239.25 to 251.25, y 109.25 to 141.25) overlaps it; (16, 7) starts at
    // x 256, past the box's furthest right edge (251.25).
    expect(vine({ solid: [[15, 7]] })).toEqual(arc());
    expect(vine({ solid: [[16, 7]] })).toEqual([]);
    // The mirror: (9, 7) is x 144 to 160, the box of step 90 (x 148.75 to 160.75) overlaps it; (8, 7) ends at x 144, short of the furthest left edge (148.75).
    expect(vine({ solid: [[9, 7]] })).toEqual(arc());
    expect(vine({ solid: [[8, 7]] })).toEqual([]);
    // The box's width: an anchor at x 207 puts step 30's box (x 246.25 to 258.25, y 109.25 to 141.25) over column 16's first 2 px, though its middle
    // (252.25) is in column 15; an anchor at x 193 puts step 90's box (x 141.75 to 153.75) over column 8's last 2 px, its middle (147.75) in column 9.
    expect(vine({ solid: [[16, 7]], liana: { x: 207 } })).toEqual(arc(207));
    expect(vine({ solid: [[17, 7]], liana: { x: 207 } })).toEqual([]);
    expect(vine({ solid: [[8, 7]], liana: { x: 193 } })).toEqual(arc(193));
    expect(vine({ solid: [[7, 7]], liana: { x: 193 } })).toEqual([]);
    // Under it: (12, 9) is y 144 to 160, inside the rest box (y 128 to 160); (12, 10), y 160 to 176, shares its bottom edge only.
    expect(vine({ solid: [[12, 9]] })).toEqual(arc());
    expect(vine({ solid: [[12, 10]] })).toEqual([]);
  });

  it("GDD-WLD-19 every step of the swing counts, not only its turns and its rest", () => {
    // (14, 9) is x 224 to 240, y 144 to 160: no box of steps 0, 30, 60 or 90 reaches it (the rest box ends at x 206, step 30's starts at y 109.25 but
    // its feet stop at 141.25), and step 20's (x 234.25 to 246.25, y 113.75 to 145.75) does. (10, 9) is its mirror, reached by step 80's.
    expect(vine({ solid: [[14, 9]] })).toEqual(arc());
    expect(vine({ solid: [[10, 9]] })).toEqual(arc());
    // A tile that only steps 23 and 37 reach, of a 65 px liana anchored at x 190.9 (under column 11): (15, 9), x 240 to 256, y 144 to 160.
    const def: Liana = { x: 190.9, y: 64, length: 65 };
    const reach = Array.from({ length: 120 }, (_, k) => k).filter((k) => {
      const g = swingAt(def, k);
      return g.x - 6 < 256 && g.x + 6 > 240 && g.y < 160 && g.y + 32 > 144;
    });
    expect(reach).toEqual([23, 37]);
    expect(vine({ solid: [[11, 3], [15, 9]], liana: def })).toEqual(['liana at 190.9,64 touches a tile on its arc']);
    expect(vine({ solid: [[11, 3]], liana: def })).toEqual([]);
  });

  it('GDD-WLD-19 the turn steps themselves count', () => {
    // 0.02 px past the column-edge anchors: step 30's box enters column 16 and step 90's column 8, and steps 29 and 89 do not.
    const right = 250 - 64 * Math.SQRT1_2 + 0.02;
    expect(swingAt({ x: right, y: 64, length: 64 }, 30).x + 6).toBeGreaterThan(256);
    expect(swingAt({ x: right, y: 64, length: 64 }, 29).x + 6).toBeLessThan(256);
    expect(vine({ solid: [[16, 7]], liana: { x: right } })).toEqual(arc(right));
    const left = 150 + 64 * Math.SQRT1_2 - 0.02;
    expect(swingAt({ x: left, y: 64, length: 64 }, 90).x - 6).toBeLessThan(144);
    expect(swingAt({ x: left, y: 64, length: 64 }, 89).x - 6).toBeGreaterThan(144);
    expect(vine({ solid: [[8, 7]], liana: { x: left } })).toEqual(arc(left));
  });

  it("GDD-WLD-19 the hanging box is his body box, 12 x 32, to the half pixel", () => {
    // A liana 64.5 px long: the rest box's feet at y 160.5, half a pixel into (12, 10).
    expect(vine({ solid: [[12, 10]], liana: { length: 64.5 } })).toEqual(arc());
    // An anchor at x 205.25: step 30's box ends at x 256.5, half a pixel into (16, 7); his hurtbox, 10 px wide, would end at 255.5.
    expect(vine({ solid: [[16, 7]], liana: { x: 205.25 } })).toEqual(arc(205.25));
    // A liana 68.6 px long: step 30's box starts at y 112.5, under (15, 6), which ends at 112; a box from the grip's top, 6 px higher, would reach it.
    expect(vine({ solid: [[15, 6]], liana: { length: 68.6 } })).toEqual([]);
    // The left edge: an anchor at x 194.75 puts step 90's box's left edge at x 143.5, half a pixel into (8, 7).
    const x = 144 + 6 + 64 * Math.SQRT1_2 - 0.5;
    expect(swingAt({ x, y: 64, length: 64 }, 90).x - 6).toBeCloseTo(143.5, 6);
    expect(vine({ solid: [[8, 7]], liana: { x } })).toEqual(arc(x));
    // The top edge: a liana 67.18 px long puts step 30's box's top at y 111.5, half a pixel into (15, 6).
    const length = 47.5 / Math.SQRT1_2;
    expect(swingAt({ x: 200, y: 64, length }, 30).y).toBeCloseTo(111.5, 6);
    expect(vine({ solid: [[15, 6]], liana: { length } })).toEqual(arc());
    // Checked at its own length: 64.4 px puts the rest box's feet at y 160.4, 0.4 px into (12, 10); at 64 they would only share its edge.
    expect(vine({ solid: [[12, 10]], liana: { length: 64.4 } })).toEqual(arc());
  });

  it("GDD-WLD-19 a box that only shares a column's edge does not touch it, at the turn too", () => {
    // Anchors that put step 30's box's right edge exactly on x 256 (column 16's left edge) and step 90's left edge exactly on x 144 (column 8's
    // right edge), the farthest any step reaches.
    expect(vine({ solid: [[16, 7]], liana: { x: 204.74516600406096 } })).toEqual([]);
    expect(vine({ solid: [[8, 7]], liana: { x: 195.25483399593904 } })).toEqual([]);
    // A row's edge at the turn too: the length that puts step 30's box's top exactly on y 112, (15, 6)'s bottom edge.
    let length = 48 / Math.SQRT1_2;
    for (let i = 0; i < 200 && swingAt({ x: 200, y: 64, length }, 30).y !== 112; i++) length += (112 - swingAt({ x: 200, y: 64, length }, 30).y) * Math.SQRT2;
    expect(swingAt({ x: 200, y: 64, length }, 30).y).toBe(112);
    expect(vine({ solid: [[15, 6]], liana: { length } })).toEqual([]);
  });

  it('GDD-WLD-19 a spike, a crumbling tile, a fragile wall, a spring or a piñata on the arc is a tile too', () => {
    const kinds: readonly (keyof Level)[] = ['spikes', 'crumbles', 'fragiles', 'springs', 'pinatas'];
    const loose = { crumblesReturn: true, crumblesByGrip: true };
    for (const kind of kinds) {
      expect(vine({ level: { [kind]: [{ col: 15, row: 7 }], ...loose } }), `${kind} at 15,7`).toEqual(arc());
      expect(vine({ level: { [kind]: [{ col: 16, row: 7 }], ...loose } }), `${kind} at 16,7`).toEqual([]);
    }
  });

  it('GDD-WLD-19 GDD-MOV-09 a sand slope on the arc counts as its whole tile', () => {
    // A slope at (12, 9), y 144 to 160, inside the rest box (y 128 to 160), on a level tile at (12, 10), which shares the box's bottom edge only.
    expect(vine({ solid: [[12, 10]], slopes: [[12, 9, '/']] })).toEqual(arc());
    // One row lower, at (12, 10) on (12, 11): it shares the box's bottom edge only.
    expect(vine({ solid: [[12, 11]], slopes: [[12, 10, '/']] })).toEqual([]);
    // Every kind of slope.
    for (const ch of SLOPE_CHARS) expect(lianaOnly(vine({ solid: [[12, 10]], slopes: [[12, 9, ch]] })), ch).toEqual(arc());
    // The whole tile, its air too: an 'r' at (12, 10) has its sand in its bottom 8 px (y 168 to 176); a 68 px liana's rest box ends at y 164.
    expect(lianaOnly(vine({ solid: [[12, 11]], slopes: [[12, 10, 'r']], liana: { length: 68 } }))).toEqual(arc());
  });

  it('GDD-WLD-19 every tile of a door counts on the arc', () => {
    // A door at (15, 5) 2 tall holds rows 5 and 6 (y 80 to 112): the highest box (step 30) starts at y 109.25, so only row 6 is reached.
    expect(vine({ level: { doors: [{ col: 15, row: 5, height: 2 }] } })).toEqual(arc());
    // At (15, 4) it holds rows 4 and 5 (y 64 to 96): clear.
    expect(vine({ level: { doors: [{ col: 15, row: 4, height: 2 }] } })).toEqual([]);
    // At (12, 9), 3 tall, it holds rows 9 to 11: the rest box (y 128 to 160) reaches its top tile only.
    expect(vine({ level: { doors: [{ col: 12, row: 9, height: 3 }] } })).toEqual(arc());
  });

  it('GDD-WLD-19 every liana of a level is checked, and each of its rules', () => {
    // The second of two lianas touches (31, 7); the first is clear.
    const pair = validateLevel(entry({ world: 4, test: true, solid: [[12, 3], [28, 3], [31, 7]], level: { lianas: [{ x: 200, y: 64, length: 64 }, { x: 456, y: 64, length: 64 }] } }));
    expect(pair).toEqual(['liana at 456,64 touches a tile on its arc']);
    // A bad anchor does not stop the arc's check.
    expect(vine({ solid: [[15, 7]], liana: { y: 70 } })).toEqual(['liana at 200,70 hangs from no solid tile', 'liana at 200,70 touches a tile on its arc']);
  });

  it('GDD-WLD-19 a liana is checked in every world', () => {
    for (const world of [1, 2, 3]) {
      const level = (solid: readonly (readonly [number, number])[]) =>
        validateLevel(entry({ world, test: true, solid: [[12, 3], ...solid], level: { lianas: [{ x: 200, y: 64, length: 64 }] } }));
      expect(level([]), `world ${world}`).toEqual([]);
      expect(level([[15, 7]]), `world ${world}`).toEqual(arc());
    }
  });

  it("GDD-WLD-19 a boss level's lianas are checked too", () => {
    const BOSS: Boss = { x: 240, y: 72, floor: 224 };
    const arena = (solid: readonly (readonly [number, number])[]) =>
      validateLevel(entry({ width: 30, ofrendas: [], exit: null, boss: BOSS, world: 4, test: true, solid: [[12, 3], ...solid], level: { lianas: [{ x: 200, y: 64, length: 64 }] } }));
    expect(arena([])).toEqual([]);
    expect(arena([[15, 7]])).toEqual(arc());
  });
});

/** GDD-WLD-24: a pool over columns `col0` to `col1` and rows `row0` to `row1`. */
const pool = (col0: number, col1: number, row0: number, row1: number) => ({ col0, col1, row0, row1 });
/** Level tiles down column `col` in rows `row0` to `row1`. */
const side = (col: number, row0: number, row1: number) => Array.from({ length: row1 - row0 + 1 }, (_, i) => [col, row0 + i] as const);
/** Level tiles along row `row` from column `col0` to `col1`. */
const bed = (col0: number, col1: number, row: number) => cols(col0, col1).map((c) => [c, row] as const);
/** Columns 10 to 14, rows 12 and 13, over the floor at row 14, and its two sides in the columns beside it. */
const POOL = pool(10, 14, 12, 13);
const SIDES = [...side(9, 12, 13), ...side(15, 12, 13)];
const AT = 'pool at columns 10 to 14, rows 12 to 13';
const pooled = (pools: ReturnType<typeof pool>[], o: Options = {}) => validateLevel(entry({ solid: SIDES, ...o, level: { pools, ...o.level } }));
/** The problem of `POOL` and the pool `b` being too near. */
const touch = (b: string) => `pools at columns 10 to 14, rows 12 to 13 and ${b} touch or overlap`;
/** One of each thing that may stand in no pool and no crust, at [col, row]. */
const things = (col: number, row: number): (readonly [string, Options])[] => [
  ['a spike', { level: { spikes: [{ col, row }] } }],
  ['a spring', { level: { springs: [{ col, row }] } }],
  ['a crumbling tile', { level: { crumbles: [{ col, row }] } }],
  ['a piñata', { level: { pinatas: [{ col, row }] } }],
  ['a fragile wall', { level: { fragiles: [{ col, row }] } }],
  ['a door', { level: { doors: [{ col, row, height: 1 }] } }],
];

describe('GDD-WLD-24 pools in the validator', () => {
  it('GDD-WLD-24 a pool over solid ground, closed at its sides beside it or in its own columns, passes', () => {
    expect(pooled([POOL])).toEqual([]);
    expect(pooled([POOL], { solid: [...side(10, 12, 13), ...side(14, 12, 13)] })).toEqual([]);
    // The floor may be the pool's own bottom row, and the level's last row.
    expect(pooled([pool(10, 14, 12, 14)])).toEqual([]);
    expect(pooled([pool(10, 14, 12, 16)])).toEqual([]);
    // At the level's edge, the edge is a wall.
    expect(pooled([pool(0, 4, 12, 13)], { solid: side(5, 12, 13) })).toEqual([]);
    expect(pooled([pool(85, 89, 12, 13)], { solid: side(84, 12, 13) })).toEqual([]);
  });

  it('GDD-WLD-24 one tile is a pool, at the top row too', () => {
    expect(pooled([pool(10, 10, 13, 13)], { solid: [[9, 13], [11, 13]] })).toEqual([]);
    expect(pooled([pool(10, 14, 0, 1)], { solid: [...bed(10, 14, 2), ...side(9, 0, 1), ...side(15, 0, 1)] })).toEqual([]);
  });

  it('GDD-WLD-24 nothing is read outside its own columns and rows', () => {
    // Its sides in its edge columns: the column beside them has no floor under it and holds a slope.
    const inner = [...side(10, 12, 13), ...side(14, 12, 13)];
    expect(pooled([POOL], { solid: inner, pits: [15] })).toEqual([]);
    expect(pooled([POOL], { solid: inner, slopes: [[15, 13, '/']] })).toEqual([]);
    expect(pooled([POOL], { slopes: [[14, 13, '/']] })).toEqual([`${AT} holds a slope at 14,13`]);
    for (const [col, row] of [[10, 12], [14, 13]] as const) expect(pooled([POOL], { level: { spikes: [{ col, row }] } })).toEqual([`${AT} holds a spike at ${col},${row}`]);
    for (const [col, row] of [[9, 12], [15, 13], [12, 11], [12, 14]] as const) expect(pooled([POOL], { level: { spikes: [{ col, row }] } }), `${col},${row}`).toEqual([]);
  });

  it('GDD-WLD-24 its corners are in order and inside the level', () => {
    expect(pooled([pool(11, 10, 12, 13)])).toEqual(['pool at columns 11 to 10, rows 12 to 13 has its corners out of order']);
    expect(pooled([pool(14, 10, 12, 13)])).toEqual(['pool at columns 14 to 10, rows 12 to 13 has its corners out of order']);
    expect(pooled([pool(10, 14, 13, 12)])).toEqual(['pool at columns 10 to 14, rows 13 to 12 has its corners out of order']);
    for (const p of [pool(-1, 14, 12, 13), pool(10, 90, 12, 13), pool(10, 14, -1, 13), pool(10, 14, 12, 17)]) {
      expect(pooled([p])).toEqual([`pool at columns ${p.col0} to ${p.col1}, rows ${p.row0} to ${p.row1} reaches outside the level`]);
    }
  });

  it('GDD-WLD-24 every column has a floor in its bottom row or the row under it', () => {
    const higher = 'pool at columns 10 to 14, rows 11 to 12';
    expect(pooled([pool(10, 14, 11, 12)], { solid: [...side(9, 11, 12), ...side(15, 11, 12), [10, 13]] })).toEqual([11, 12, 13, 14].map((c) => `${higher} has no floor in column ${c}`));
    expect(pooled([POOL], { pits: [12] })).toEqual([`${AT} has no floor in column 12`]);
  });

  it('GDD-WLD-24 every row is closed at both sides', () => {
    expect(pooled([POOL], { solid: [...side(9, 13, 13), ...side(15, 12, 13)] })).toEqual([`${AT} is open at its left side in row 12`]);
    expect(pooled([POOL], { solid: [...side(9, 12, 13), ...side(15, 12, 12)] })).toEqual([`${AT} is open at its right side in row 13`]);
    // Two columns away is no side.
    expect(pooled([POOL], { solid: [...side(8, 12, 13), ...side(16, 12, 13)] })).toHaveLength(4);
  });

  it('GDD-WLD-24 no spring, spike, crumbling tile, door, fragile wall, piñata or slope stands in it', () => {
    for (const [name, o] of things(12, 13)) expect(pooled([POOL], o), name).toEqual([`${AT} holds ${name} at 12,13`]);
    expect(pooled([POOL], { slopes: [[12, 13, '/']] })).toEqual([`${AT} holds a slope at 12,13`]);
    expect(pooled([POOL], { level: { doors: [{ col: 14, row: 11, height: 2 }] } })).toEqual([`${AT} holds a door at 14,12`]);
    // Beside it, they may.
    for (const [name, o] of things(16, 13)) expect(pooled([POOL], o), name).toEqual([]);
  });

  it('GDD-WLD-24 two pools neither share a tile nor touch', () => {
    const walls = (...xs: number[]) => xs.flatMap((x) => side(x, 12, 13));
    // Side by side: a column between them, or none, or one shared.
    expect(pooled([POOL, pool(16, 20, 12, 13)], { solid: walls(9, 15, 21) })).toEqual([]);
    expect(pooled([pool(16, 20, 12, 13), POOL], { solid: walls(9, 15, 21) })).toEqual([]);
    expect(pooled([POOL, pool(15, 19, 12, 13)], { solid: walls(9, 15, 20) })).toEqual([touch('columns 15 to 19, rows 12 to 13')]);
    expect(pooled([pool(15, 19, 12, 13), POOL], { solid: walls(9, 15, 20) })).toEqual(['pools at columns 15 to 19, rows 12 to 13 and columns 10 to 14, rows 12 to 13 touch or overlap']);
    expect(pooled([POOL, pool(14, 19, 12, 13)], { solid: walls(9, 14, 15, 20) })).toEqual([touch('columns 14 to 19, rows 12 to 13')]);
    // One over the other: a row between them, or none.
    const upper = [...bed(10, 14, 10), ...side(9, 9, 10), ...side(15, 9, 10), ...SIDES];
    expect(pooled([POOL, pool(10, 14, 9, 10)], { solid: upper })).toEqual([]);
    expect(pooled([pool(10, 14, 9, 10), POOL], { solid: upper })).toEqual([]);
    const flush = [...bed(10, 14, 11), ...side(9, 10, 11), ...side(15, 10, 11), ...SIDES];
    expect(pooled([POOL, pool(10, 14, 10, 11)], { solid: flush })).toEqual([touch('columns 10 to 14, rows 10 to 11')]);
    expect(pooled([pool(10, 14, 10, 11), POOL], { solid: flush })).toEqual(['pools at columns 10 to 14, rows 10 to 11 and columns 10 to 14, rows 12 to 13 touch or overlap']);
    // Corner to corner is touching too.
    const corner = [...bed(15, 19, 11), ...side(14, 10, 11), ...side(20, 10, 11), ...SIDES];
    expect(pooled([POOL, pool(15, 19, 10, 11)], { solid: corner })).toEqual([touch('columns 15 to 19, rows 10 to 11')]);
  });
});

/** GDD-WLD-24: a current over columns `col0` to `col1` and rows `row0` to `row1`. */
const current = (col0: number, col1: number, row0: number, row1: number, speed = 60) => ({ ...pool(col0, col1, row0, row1), speed });
/** The problems of a level with `currents` in `POOL`. */
const flowing = (...currents: ReturnType<typeof current>[]) => pooled([POOL], { level: { currents } });
const FLOW = 'current at columns 11 to 13, rows 12 to 13';
/** The problem of the currents `a` and `b` sharing a tile. */
const sharing = (a: string, b: string) => [`currents at ${a} and ${b} overlap`];

describe('GDD-WLD-24 currents in the validator', () => {
  it('GDD-WLD-24 a current in a pool passes, up to the size of the pool and down to one tile', () => {
    expect(flowing(current(11, 13, 12, 13))).toEqual([]);
    expect(flowing(current(10, 14, 12, 13))).toEqual([]);
    expect(flowing(current(12, 12, 13, 13))).toEqual([]);
  });

  it('GDD-WLD-24 its corners are in order, and out of order nothing else is said of it', () => {
    expect(flowing(current(13, 12, 12, 13))).toEqual(['current at columns 13 to 12, rows 12 to 13 has its corners out of order']);
    expect(flowing(current(11, 13, 13, 12))).toEqual(['current at columns 11 to 13, rows 13 to 12 has its corners out of order']);
    expect(flowing(current(30, 12, 12, 13, 0), current(10, 14, 12, 13))).toEqual(['current at columns 30 to 12, rows 12 to 13 has its corners out of order']);
    expect(flowing(current(10, 14, 12, 13), current(13, 11, 12, 13, 200))).toEqual(['current at columns 13 to 11, rows 12 to 13 has its corners out of order']);
  });

  it('GDD-WLD-24 it is wholly inside one pool', () => {
    for (const c of [current(11, 15, 12, 13), current(9, 13, 12, 13), current(11, 13, 11, 13), current(11, 13, 12, 14)]) {
      expect(flowing(c)).toEqual([`current at columns ${c.col0} to ${c.col1}, rows ${c.row0} to ${c.row1} is not inside one pool`]);
    }
    // Two pools with a column of rock between them.
    const beside = (c: ReturnType<typeof current>) => pooled([POOL, pool(16, 20, 12, 13)], { solid: [...SIDES, ...side(21, 12, 13)], level: { currents: [c] } });
    expect(beside(current(14, 16, 12, 13))).toEqual(['current at columns 14 to 16, rows 12 to 13 is not inside one pool']);
    expect(beside(current(17, 19, 12, 13))).toEqual([]);
    // And no pool at all.
    expect(validateLevel(entry({ level: { currents: [current(11, 13, 12, 13)] } }))).toEqual([`${FLOW} is not inside one pool`]);
  });

  it('GDD-WLD-24 it runs, at most at 150 px/s either way', () => {
    for (const speed of [150, -150, 1, -1]) expect(flowing(current(11, 13, 12, 13, speed)), String(speed)).toEqual([]);
    expect(flowing(current(11, 13, 12, 13, 0))).toEqual([`${FLOW} stands still`]);
    expect(flowing(current(11, 13, 12, 13, 151))).toEqual([`${FLOW} runs at 151 px/s, at most 150`]);
    expect(flowing(current(11, 13, 12, 13, -151))).toEqual([`${FLOW} runs at -151 px/s, at most 150`]);
  });

  it('GDD-WLD-24 two currents share no tile', () => {
    const [west, east] = ['columns 10 to 12, rows 12 to 13', 'columns 12 to 14, rows 12 to 13'];
    expect(flowing(current(10, 12, 12, 13), current(12, 14, 12, 13))).toEqual(sharing(west, east));
    expect(flowing(current(12, 14, 12, 13), current(10, 12, 12, 13))).toEqual(sharing(east, west));
    const [both, foot] = ['columns 10 to 14, rows 12 to 13', 'columns 10 to 14, rows 13 to 13'];
    expect(flowing(current(10, 14, 12, 13), current(10, 14, 13, 13))).toEqual(sharing(both, foot));
    expect(flowing(current(10, 14, 13, 13), current(10, 14, 12, 13))).toEqual(sharing(foot, both));
    // Side by side, or one right over the other, they may be.
    expect(flowing(current(10, 12, 12, 13), current(13, 14, 12, 13, -60))).toEqual([]);
    expect(flowing(current(13, 14, 12, 13, -60), current(10, 12, 12, 13))).toEqual([]);
    expect(flowing(current(10, 14, 12, 12), current(10, 14, 13, 13))).toEqual([]);
    expect(flowing(current(10, 14, 13, 13), current(10, 14, 12, 12))).toEqual([]);
  });
});

/** An upright crust over columns 40 to 41, rows 11 to 13, between the floor and the rock over it. */
const WALL = pool(40, 41, 11, 13);
const LINTEL = bed(40, 41, 10);
const STANDS = 'muro at columns 40 to 41, rows 11 to 13';
const upright = (muros: ReturnType<typeof pool>[], o: Options = {}) => validateLevel(entry({ solid: LINTEL, ...o, level: { muros, ...o.level } }));

describe('GDD-WLD-25 upright crusts in the validator', () => {
  it('GDD-WLD-25 one between rock over it and under it passes, in water too', () => {
    expect(upright([WALL])).toEqual([]);
    expect(pooled([POOL], { solid: [...SIDES, [12, 11]], level: { muros: [pool(12, 12, 12, 13)] } })).toEqual([]);
  });

  it('GDD-WLD-25 its corners are in order and inside the level', () => {
    expect(upright([pool(41, 40, 11, 13)])).toEqual(['muro at columns 41 to 40, rows 11 to 13 has its corners out of order']);
    expect(upright([pool(40, 41, 13, 11)])).toEqual(['muro at columns 40 to 41, rows 13 to 11 has its corners out of order']);
    for (const m of [pool(-1, 2, 11, 13), pool(88, 90, 11, 13), pool(40, 41, -1, 13), pool(40, 41, 11, 17)]) {
      expect(upright([m])).toEqual([`muro at columns ${m.col0} to ${m.col1}, rows ${m.row0} to ${m.row1} reaches outside the level`]);
    }
  });

  it('GDD-WLD-25 rock stands over and under each of its columns, and none in it', () => {
    expect(upright([WALL], { solid: bed(40, 40, 10) })).toEqual([`${STANDS} has no level tile over column 41`]);
    expect(upright([pool(40, 41, 11, 12)])).toEqual([40, 41].map((c) => `muro at columns 40 to 41, rows 11 to 12 has no level tile under column ${c}`));
    expect(upright([WALL], { solid: [...LINTEL, [41, 12]] })).toEqual([`${STANDS} has a level tile at 41,12`]);
  });

  it('GDD-WLD-25 it shares no tile with a crust, another thing or another upright one', () => {
    for (const [name, o] of things(41, 13)) expect(upright([WALL], o), name).toContain(`${STANDS} holds ${name} at 41,13`);
    expect(upright([WALL], { level: { lajas: [{ col0: 40, col1: 41, row: 12 }] } })).toContain(`${STANDS} holds a crust in row 12`);
    expect(upright([WALL, pool(41, 42, 11, 13)], { solid: bed(40, 42, 10) })).toEqual([`${STANDS} overlaps another`]);
    expect(upright([WALL, pool(42, 42, 11, 13)], { solid: bed(40, 42, 10) })).toEqual([]);
  });
});

/** A drip on (x, y) every `every` steps. */
const drip = (x: number, y: number, every = 120) => ({ x, y, every, first: 0 });

describe('GDD-ENM-06 the Dama Blanca and the drips in the validator', () => {
  const FAR = { solid: [...side(39, 12, 13), ...side(45, 12, 13)] };
  const LAKE = pool(40, 44, 12, 13);
  const lake = (level: NonNullable<Options['level']>) => pooled([LAKE], { ...FAR, level });

  it('GDD-ENM-06 her whole box at home is in one pool and in no rock, 3 tiles from a respawn', () => {
    expect(lake({ damas: [{ x: 651, y: 197 }] })).toEqual([]);
    expect(lake({ damas: [{ x: 650.9, y: 197 }] })).toEqual(['dama at 650.9,197 is not inside one pool', 'dama at 650.9,197 is in the rock at 39,12']);
    expect(lake({ damas: [{ x: 680, y: 196.9 }] })).toEqual(['dama at 680,196.9 is not inside one pool']);
    expect(pooled([LAKE], { solid: [...FAR.solid, [42, 13]], level: { damas: [{ x: 680, y: 210 }] } })).toEqual(['dama at 680,210 is in the rock at 42,13']);
    expect(lake({ damas: [{ x: 680, y: 200 }], spawn: { x: 727, y: 224 } })).toEqual([]);
    expect(lake({ damas: [{ x: 680, y: 200 }], spawn: { x: 704, y: 192 } })).toContain('dama at 680,200 is 25 px from the respawn at 704,192, under 48');
  });

  it('GDD-ENM-06 a drip falls through air on a pool, no oftener than she warns and rests', () => {
    expect(lake({ goteras: [drip(680, 192), drip(680, 192, 90)] })).toEqual([]);
    expect(lake({ goteras: [drip(680, 208)] })).toEqual(['gotera at 680,208 falls on no water']);
    expect(lake({ goteras: [drip(560, 192)] })).toEqual(['gotera at 560,192 falls on no water']);
    expect(lake({ goteras: [drip(680, 192, 89)] })).toEqual(['gotera at 680,192 falls every 89 steps, at least 90']);
    expect(pooled([LAKE], { solid: [...FAR.solid, [42, 11]], level: { goteras: [drip(680, 192)] } })).toEqual(['gotera at 680,192 has rock right over the water']);
  });
});

/** Popotes over columns 40 to 42, rows 6 to 7, and the rock over them they hang from. */
const STRAWS = pool(40, 42, 6, 7);
const ROOF = bed(40, 42, 5);
const HANGS = 'popote at columns 40 to 42, rows 6 to 7';
const hung = (popotes: ReturnType<typeof pool>[], o: Options = {}) => validateLevel(entry({ solid: ROOF, ...o, level: { popotes, ...o.level } }));

describe('GDD-WLD-29 popotes in the validator', () => {
  it('GDD-WLD-29 a cluster under rock passes, beside another too, and at the edges of the level', () => {
    expect(hung([STRAWS])).toEqual([]);
    expect(hung([STRAWS, pool(43, 44, 6, 9)], { solid: bed(40, 44, 5) })).toEqual([]);
    expect(hung([pool(0, 2, 6, 7)], { solid: bed(0, 2, 5) })).toEqual([]);
    expect(hung([pool(88, 89, 6, 7)], { solid: bed(88, 89, 5) })).toEqual([]);
  });

  it('GDD-WLD-29 its corners are in order and inside the level', () => {
    expect(hung([pool(42, 40, 6, 7)])).toEqual(['popote at columns 42 to 40, rows 6 to 7 has its corners out of order']);
    expect(hung([pool(40, 42, 7, 6)])).toEqual(['popote at columns 40 to 42, rows 7 to 6 has its corners out of order']);
    for (const p of [pool(-1, 2, 6, 7), pool(88, 90, 6, 7), pool(40, 42, -1, 7), pool(40, 42, 6, 17)]) {
      expect(hung([p])).toEqual([`popote at columns ${p.col0} to ${p.col1}, rows ${p.row0} to ${p.row1} reaches outside the level`]);
    }
  });

  it('GDD-WLD-29 it hangs from rock over every column, and none stands in it', () => {
    expect(hung([STRAWS], { solid: bed(40, 41, 5) })).toEqual([`${HANGS} hangs from nothing in column 42`]);
    expect(hung([STRAWS], { solid: [...ROOF, [41, 7]] })).toEqual([`${HANGS} has a level tile at 41,7`]);
    expect(hung([STRAWS], { solid: [...ROOF, [39, 6], [43, 7], [41, 8]] })).toEqual([]);
  });

  it('GDD-WLD-29 no water, crust or other thing shares a tile with it, nor another cluster', () => {
    const wet = 'popote at columns 11 to 13, rows 11 to 12';
    expect(pooled([POOL], { solid: [...SIDES, ...bed(11, 13, 10)], level: { popotes: [pool(11, 13, 11, 12)] } })).toEqual([`${wet} hangs in the water`]);
    expect(pooled([POOL], { solid: [...SIDES, ...bed(11, 13, 9)], level: { popotes: [pool(11, 13, 10, 11)] } })).toEqual([]);
    const ends = [[39, 7], [43, 7]] as const;
    expect(hung([STRAWS], { solid: [...ROOF, ...ends], level: { lajas: [{ col0: 40, col1: 42, row: 7 }] } })).toContain(`${HANGS} holds a crust in row 7`);
    for (const [name, o] of things(41, 7)) expect(hung([STRAWS], o), name).toContain(`${HANGS} holds ${name} at 41,7`);
    expect(hung([STRAWS, pool(42, 44, 6, 9)], { solid: bed(40, 44, 5) })).toEqual([`${HANGS} overlaps another`]);
    expect(hung([pool(42, 44, 6, 9), STRAWS], { solid: bed(40, 44, 5) })).toEqual(['popote at columns 42 to 44, rows 6 to 9 overlaps another']);
  });
});

/** GDD-WLD-25: a crust over columns `col0` to `col1` of row `row`. */
const laja = (col0: number, col1: number, row: number) => ({ col0, col1, row });
/** A crust of one tile at column 42, row 10, and the level tiles at its ends. */
const ONE = laja(42, 42, 10);
const ENDS = [[41, 10], [43, 10]] as const;
const ON = 'laja at columns 42 to 42, row 10';
const crusted = (lajas: ReturnType<typeof laja>[], o: Options = {}) => validateLevel(entry({ solid: ENDS, ...o, level: { lajas, ...o.level } }));
/** Level tiles at both ends of a crust over columns 40 to 44 of row 10. */
const WIDE = [[39, 10], [45, 10]] as const;

describe('GDD-WLD-25 crusts in the validator', () => {
  it('GDD-WLD-25 a crust between two level tiles passes, and two apart', () => {
    expect(crusted([ONE])).toEqual([]);
    expect(crusted([laja(40, 44, 10)], { solid: WIDE })).toEqual([]);
    expect(crusted([laja(40, 44, 10), laja(46, 48, 10), laja(40, 44, 8)], { solid: [...WIDE, [49, 10], [39, 8], [45, 8]] })).toEqual([]);
  });

  it('GDD-WLD-25 it may reach any edge of the level', () => {
    expect(crusted([laja(0, 4, 10)], { solid: [[5, 10]] })).toEqual([]);
    expect(crusted([laja(85, 89, 10)], { solid: [[84, 10]] })).toEqual([]);
    expect(crusted([laja(42, 42, 0)], { solid: [[41, 0], [43, 0]] })).toEqual([]);
    expect(crusted([laja(42, 42, 16)], { pits: [42] })).toEqual([]);
  });

  it('GDD-WLD-25 its ends are in order and inside the level', () => {
    expect(crusted([laja(43, 42, 10)])).toEqual(['laja at columns 43 to 42, row 10 has its ends out of order']);
    expect(crusted([laja(44, 40, 10)])).toEqual(['laja at columns 44 to 40, row 10 has its ends out of order']);
    for (const l of [laja(-1, 4, 10), laja(85, 90, 10), laja(40, 44, -1), laja(40, 44, 17)]) {
      expect(crusted([l])).toEqual([`laja at columns ${l.col0} to ${l.col1}, row ${l.row} reaches outside the level`]);
    }
  });

  it('GDD-WLD-25 no level tile or slope lies in its run, and a level tile stands at both its ends', () => {
    const wide = 'laja at columns 40 to 44, row 10';
    expect(crusted([laja(40, 44, 10)], { solid: [...WIDE, [40, 10], [44, 10]] })).toEqual([`${wide} has a level tile at 40,10`, `${wide} has a level tile at 44,10`]);
    expect(crusted([laja(40, 44, 10)], { solid: [...WIDE, [42, 11]], slopes: [[42, 10, '/']] })).toEqual([`${wide} has a slope at 42,10`]);
    expect(crusted([ONE], { solid: [[43, 10]] })).toEqual([`${ON} has no level tile at its left end`]);
    expect(crusted([ONE], { solid: [[41, 10]] })).toEqual([`${ON} has no level tile at its right end`]);
  });

  it('GDD-WLD-25 nothing else stands in it, no other crust and no pool', () => {
    for (const [name, o] of things(42, 10)) expect(crusted([ONE], o), name).toEqual([`${ON} holds ${name} at 42,10`]);
    for (const [name, o] of things(42, 9)) expect(crusted([ONE], o), name).toEqual([]);
    expect(crusted([ONE, ONE])).toEqual([`lajas at columns 42 to 42, row 10 and columns 42 to 42, row 10 overlap`]);
    const flooded = [...ENDS, ...side(37, 10, 13), ...side(47, 10, 13)];
    expect(crusted([ONE], { solid: flooded, level: { pools: [pool(38, 46, 10, 13)] } })).toEqual([`${ON} holds water at 42,10`]);
    // A pool right under it does not.
    const under = [...ENDS, ...side(37, 11, 13), ...side(47, 11, 13)];
    expect(crusted([ONE], { solid: under, level: { pools: [pool(38, 46, 11, 13)] } })).toEqual([]);
  });

  it('GDD-WLD-25 two crusts share no tile, and two that only touch do not overlap', () => {
    const solid = [...WIDE, [43, 10], [49, 10]] as const;
    const overlaps = (a: ReturnType<typeof laja>, b: ReturnType<typeof laja>) => crusted([a, b], { solid }).filter((p) => p.endsWith('overlap'));
    // Columns 44 to 48 and 40 to 44 share column 44; 45 to 48 only touches. Each pair also lacks an end or two.
    const [first, shared, next] = [laja(40, 44, 10), laja(44, 48, 10), laja(45, 48, 10)];
    expect(overlaps(first, shared)).toEqual(['lajas at columns 40 to 44, row 10 and columns 44 to 48, row 10 overlap']);
    expect(overlaps(shared, first)).toEqual(['lajas at columns 44 to 48, row 10 and columns 40 to 44, row 10 overlap']);
    expect(overlaps(first, next)).toEqual([]);
    expect(overlaps(next, first)).toEqual([]);
    // Apart, in either order.
    expect(crusted([laja(46, 48, 10), laja(40, 44, 10)], { solid: [...WIDE, [49, 10]] })).toEqual([]);
  });
});

/** GDD-WLD-24: the problems of a level with ojos de agua in `POOL`. */
const sprung = (...ojos: ReturnType<typeof pool>[]) => pooled([POOL], { level: { ojos } });
const OJO = 'ojo at columns 11 to 12, rows 12 to 13';
const ojoAt = (o: ReturnType<typeof pool>) => `ojo at columns ${o.col0} to ${o.col1}, rows ${o.row0} to ${o.row1}`;
/** The problem of the ojos `a` and `b` sharing a tile. */
const ojosSharing = (a: string, b: string) => [`ojos at ${a} and ${b} overlap`];

describe('GDD-WLD-24 ojos de agua in the validator', () => {
  it('GDD-WLD-24 an ojo up to its surface passes, up to the size of the pool and down to one tile', () => {
    expect(sprung(pool(11, 12, 12, 13))).toEqual([]);
    expect(sprung(pool(10, 14, 12, 13))).toEqual([]);
    expect(sprung(pool(12, 12, 12, 12))).toEqual([]);
  });

  it('GDD-WLD-24 the corners of an ojo are in order, and out of order nothing else is said of it', () => {
    expect(sprung(pool(12, 11, 12, 13))).toEqual(['ojo at columns 12 to 11, rows 12 to 13 has its corners out of order']);
    expect(sprung(pool(11, 12, 13, 12))).toEqual(['ojo at columns 11 to 12, rows 13 to 12 has its corners out of order']);
    expect(sprung(pool(30, 12, 13, 13), pool(10, 14, 12, 13))).toEqual(['ojo at columns 30 to 12, rows 13 to 13 has its corners out of order']);
    expect(sprung(pool(10, 14, 12, 13), pool(12, 11, 12, 13))).toEqual(['ojo at columns 12 to 11, rows 12 to 13 has its corners out of order']);
  });

  it('GDD-WLD-24 an ojo is wholly inside one pool, and one that is not is told no more', () => {
    for (const o of [pool(11, 15, 12, 13), pool(9, 13, 12, 13), pool(11, 12, 11, 13), pool(11, 12, 13, 14)]) {
      expect(sprung(o)).toEqual([`${ojoAt(o)} is not inside one pool`]);
    }
    // Two pools with a column of rock between them.
    const beside = (o: ReturnType<typeof pool>) => pooled([POOL, pool(16, 20, 12, 13)], { solid: [...SIDES, ...side(21, 12, 13)], level: { ojos: [o] } });
    expect(beside(pool(14, 16, 12, 13))).toEqual(['ojo at columns 14 to 16, rows 12 to 13 is not inside one pool']);
    expect(beside(pool(17, 19, 12, 13))).toEqual([]);
    // And no pool at all.
    expect(validateLevel(entry({ level: { ojos: [pool(11, 12, 12, 13)] } }))).toEqual([`${OJO} is not inside one pool`]);
  });

  it('GDD-WLD-24 an ojo reaches the surface of its own pool', () => {
    expect(sprung(pool(11, 12, 13, 13))).toEqual(['ojo at columns 11 to 12, rows 13 to 13 does not reach the surface']);
    // A second pool whose surface is a row higher.
    const second = (o: ReturnType<typeof pool>) => pooled([POOL, pool(16, 20, 11, 13)], { solid: [...SIDES, ...side(15, 11, 11), ...side(21, 11, 13)], level: { ojos: [o] } });
    expect(second(pool(17, 18, 11, 13))).toEqual([]);
    expect(second(pool(17, 18, 12, 13))).toEqual(['ojo at columns 17 to 18, rows 12 to 13 does not reach the surface']);
  });

  it('GDD-WLD-24 two ojos share no tile', () => {
    const [west, east] = ['columns 10 to 12, rows 12 to 13', 'columns 12 to 14, rows 12 to 13'];
    expect(sprung(pool(10, 12, 12, 13), pool(12, 14, 12, 13))).toEqual(ojosSharing(west, east));
    expect(sprung(pool(12, 14, 12, 13), pool(10, 12, 12, 13))).toEqual(ojosSharing(east, west));
    // Side by side they may be.
    expect(sprung(pool(10, 12, 12, 13), pool(13, 14, 12, 13))).toEqual([]);
    expect(sprung(pool(13, 14, 12, 13), pool(10, 12, 12, 13))).toEqual([]);
  });

  it('GDD-WLD-24 an ojo and a current may share tiles', () => {
    expect(pooled([POOL], { level: { currents: [current(11, 13, 12, 13)], ojos: [pool(11, 12, 12, 13)] } })).toEqual([]);
  });
});

/** GDD-ENM-06: the narrowest and shallowest well: columns 10 to 12, rows 1 to 13, walls beside it, over the floor at row 14. */
const WELL = pool(10, 12, 1, 13);
const WELL_SIDES = [...side(9, 1, 13), ...side(13, 1, 13)];
/** A shell in the middle of column 11 on that well's surface. */
const SHELL = { x: 184, y: 16 };
const welled = (jicoteas: { x: number; y: number }[], o: Options = {}, pools = [WELL]) => validateLevel(entry({ solid: WELL_SIDES, ...o, level: { pools, jicoteas, ...o.level } }));
const jicoteaAt = (x: number, y = 16) => `jicotea at ${x},${y}`;
const noWay = (col: number, row: number, x = 184, y = 16) => `${jicoteaAt(x, y)} has no clear way down at ${col},${row}`;
/** A well from row 4 to row `row1` of a 30-row level, on a bed of its own, and the shell on it. */
const deepWell = (row1: number, solid: readonly (readonly [number, number])[] = []) =>
  validateLevel(entry({ height: 30, solid: [...side(9, 4, row1), ...side(13, 4, row1), ...bed(10, 12, row1 + 1), ...solid], level: { pools: [pool(10, 12, 4, row1)], jicoteas: [{ x: 184, y: 64 }] } }));

const afloat = (x: number, y: number) => [`${jicoteaAt(x, y)} lies on no pool's surface`];
/** Shells on the surface of a well seven columns wide. */
const wide = (...xs: number[]) => welled(xs.map((x) => ({ x, y: 16 })), { solid: [...side(9, 1, 13), ...side(17, 1, 13)] }, [pool(10, 16, 1, 13)]);

const inWay = (problems: readonly string[]) => problems.filter((p) => p.includes('no clear way down'));

describe('GDD-ENM-06 the jicotea in the validator', () => {
  it('GDD-ENM-06 a shell passes in the narrowest and shallowest well, at either side of it', () => {
    for (const x of [178, 184, 190]) expect(welled([{ x, y: 16 }]), `at ${x}`).toEqual([]);
  });

  it('GDD-ENM-06 she lies on the surface of a pool with her whole shell over it', () => {
    expect(welled([{ x: 177, y: 16 }])).toEqual(afloat(177, 16));
    expect(welled([{ x: 191, y: 16 }])).toEqual(afloat(191, 16));
    expect(welled([{ x: 184, y: 32 }])).toEqual(afloat(184, 32));
    expect(welled([{ x: 184, y: 0 }])).toEqual(afloat(184, 0));
    // With no pool at all nothing else is said of her, nor of two that would overlap.
    expect(validateLevel(entry({ level: { jicoteas: [SHELL] } }))).toEqual(afloat(184, 16));
    expect(welled([{ x: 300, y: 16 }, { x: 300, y: 16 }])).toEqual([...afloat(300, 16), ...afloat(300, 16)]);
  });

  it('GDD-ENM-06 a level tile in her way down is told once, the first in reading order', () => {
    expect(welled([SHELL], { solid: [...WELL_SIDES, [10, 8], [12, 5], [11, 9]] })).toEqual([noWay(12, 5)]);
    expect(welled([SHELL], { solid: [...WELL_SIDES, [11, 0]] })).toEqual([noWay(11, 0)]);
    expect(welled([SHELL], { solid: [...WELL_SIDES, [10, 13]] })).toEqual([noWay(10, 13)]);
    expect(welled([SHELL], { solid: [...WELL_SIDES, [12, 13]] })).toEqual([noWay(12, 13)]);
  });

  it('GDD-ENM-06 a crust, a door, a fragile wall, a piñata, a spike or a spring in her way is one too', () => {
    const ends = [...WELL_SIDES, [8, 0], [14, 0]] as const;
    expect(welled([SHELL], { solid: ends, level: { lajas: [laja(9, 13, 0)] } })).toEqual([noWay(10, 0)]);
    for (const [name, o] of things(11, 0)) if (name !== 'a crumbling tile') expect(welled([SHELL], o), name).toEqual([noWay(11, 0)]);
    for (const [name, o] of things(11, 7)) if (name !== 'a crumbling tile') expect(welled([SHELL], o), name).toContain(noWay(11, 7));
  });

  it('GDD-ENM-06 a crust or a thing out of her way is none', () => {
    expect(welled([SHELL], { solid: [...WELL_SIDES, [39, 8], [43, 8]], level: { lajas: [laja(40, 42, 8)] } })).toEqual([]);
    // In a row of her way but beside it, and in a column of it but under it.
    for (const [name, o] of [...things(20, 7), ...things(11, 15)]) expect(inWay(welled([SHELL], o)), name).toEqual([]);
  });

  it('GDD-ENM-06 the way starts 32 px over her shell and ends with it', () => {
    expect(deepWell(16)).toEqual([]);
    expect(deepWell(16, [[11, 0]])).toEqual([]);
    expect(deepWell(16, [[11, 1]])).toEqual([noWay(11, 1, 184, 64)]);
  });

  it('GDD-ENM-06 a pool a tile too shallow is no way down', () => {
    expect(welled([SHELL], { solid: [...WELL_SIDES, ...bed(10, 12, 13)] }, [pool(10, 12, 1, 12)])).toEqual([noWay(10, 13)]);
    // With no floor under it either: the row under the pool is where her way ends.
    expect(welled([SHELL], {}, [pool(10, 12, 1, 12)])).toContain(noWay(10, 13));
    expect(deepWell(15)).toEqual([noWay(10, 16, 184, 64)]);
  });

  it('GDD-ENM-06 two shells do not overlap across', () => {
    expect(wide(184, 219)).toEqual(['jicoteas at 184,16 and 219,16 overlap']);
    expect(wide(219, 184)).toEqual(['jicoteas at 219,16 and 184,16 overlap']);
    expect(wide(184, 220)).toEqual([]);
    expect(wide(220, 184)).toEqual([]);
  });
});

/** GDD-WLD-24: the problems of a level 24 rows tall with a pool over columns 10 to 14, rows 12 to 20, its sides beside it, and `salts` in it. */
const BRINE = pool(10, 14, 12, 20);
const WALLS = [...side(9, 12, 20), ...side(15, 12, 20)];
const salty = (salts: ReturnType<typeof pool>[], o: Options = {}) => validateLevel(entry({ height: 24, solid: WALLS, ...o, level: { pools: [BRINE], salts, ...o.level } }));
const saltAt = (s: ReturnType<typeof pool>) => `salt at columns ${s.col0} to ${s.col1}, rows ${s.row0} to ${s.row1}`;

describe('GDD-WLD-24 salt water in the validator', () => {
  it('GDD-WLD-24 salt to the floor, 3 to 5 rows under the surface, passes', () => {
    for (const row0 of [15, 16, 17]) expect(salty([pool(10, 14, row0, 20)]), `row ${row0}`).toEqual([]);
  });

  it('GDD-WLD-24 2 rows of fresh water over it or 6 fail', () => {
    expect(salty([pool(10, 14, 14, 20)])).toEqual([`${saltAt(pool(10, 14, 14, 20))} lies 2 tiles under the surface, 3 to 5`]);
    expect(salty([pool(10, 14, 18, 20)])).toEqual([`${saltAt(pool(10, 14, 18, 20))} lies 6 tiles under the surface, 3 to 5`]);
  });

  it("GDD-WLD-24 its last row is the pool's", () => {
    expect(salty([pool(10, 14, 15, 19)])).toEqual([`${saltAt(pool(10, 14, 15, 19))} does not reach the pool's floor`]);
  });

  it('GDD-WLD-24 the tiles beside it are solid, one problem a side, from the first row', () => {
    const name = saltAt(pool(10, 14, 15, 20));
    expect(salty([pool(10, 14, 15, 20)], { solid: [...side(9, 12, 16), ...side(15, 12, 20)] })).toContain(`${name} is open at column 9, row 17`);
    const open = salty([pool(10, 14, 15, 20)], { solid: [...side(9, 12, 14), ...side(15, 12, 17)] });
    expect(open.filter((p) => p.startsWith(name))).toEqual([`${name} is open at column 9, row 15`, `${name} is open at column 15, row 18`]);
    // Its own columns are not beside it, and a row over it is none of its rows.
    expect(salty([pool(10, 14, 15, 20)], { solid: [...side(9, 15, 20), ...side(15, 15, 20), ...side(9, 12, 14), ...side(15, 12, 14)] })).toEqual([]);
    // A salt narrower than the pool is open where the pool's water goes on.
    expect(salty([pool(11, 14, 15, 20)])).toEqual([`${saltAt(pool(11, 14, 15, 20))} is open at column 10, row 15`]);
  });

  it("GDD-WLD-24 at the level's edge the edge is its side", () => {
    const west = validateLevel(entry({ height: 24, solid: side(5, 12, 20), level: { pools: [pool(0, 4, 12, 20)], salts: [pool(0, 4, 15, 20)] } }));
    expect(west).toEqual([]);
    const east = validateLevel(entry({ height: 24, solid: side(84, 12, 20), level: { pools: [pool(85, 89, 12, 20)], salts: [pool(85, 89, 15, 20)] } }));
    expect(east).toEqual([]);
  });

  it('GDD-WLD-24 its corners are in order, it is inside one pool and no two salts share a tile', () => {
    expect(salty([pool(14, 10, 15, 20)])).toEqual([`${saltAt(pool(14, 10, 15, 20))} has its corners out of order`]);
    expect(salty([pool(10, 15, 15, 20)])).toEqual([`${saltAt(pool(10, 15, 15, 20))} is not inside one pool`]);
    const shared = salty([pool(10, 14, 15, 20), pool(10, 14, 16, 20)]);
    expect(shared).toEqual(['salts at columns 10 to 14, rows 15 to 20 and columns 10 to 14, rows 16 to 20 overlap']);
  });
});

// The cloud of a salt at row 15 lies at y 240, over columns 10 to 14 (x 160 to 240).
const eels = (x: number, y = 240, o: { spawn?: { x: number; y: number }; solid?: readonly (readonly [number, number])[] } = {}) => {
  const base = entry({ height: 24, solid: [...side(9, 12, 20), ...side(15, 12, 20), ...(o.solid ?? [])], level: { pools: [pool(10, 14, 12, 20)], salts: [pool(10, 14, 15, 20)], anguilas: [{ x, y }], ...(o.spawn ? { spawn: o.spawn } : {}) } });
  return validateLevel(base).filter((p) => p.startsWith('anguila'));
};

describe('GDD-ENM-06 the Anguila in the validator', () => {
  it('GDD-ENM-06 she lies on a cloud with her whole width', () => {
    expect([eels(167), eels(200), eels(233)]).toEqual([[], [], []]);
    for (const [x, y] of [[166.9, 240], [233.1, 240], [200, 241]] as const) expect(eels(x, y)).toEqual([`anguila at ${x},${y} lies on no cloud`]);
  });

  it('GDD-ENM-06 in no rock, and 3 tiles from a respawn', () => {
    expect(eels(184, 240, { solid: [[12, 15]] })).toEqual([]);
    expect(eels(186, 240, { solid: [[12, 15]] })).toEqual(['anguila at 186,240 is in the rock at column 12']);
    expect(eels(200, 240, { spawn: { x: 200, y: 192 } })).toEqual([]);
    expect(eels(200, 240, { spawn: { x: 200, y: 193 } })).toEqual(['anguila at 200,240 is under 48 px from the respawn at 200,193']);
  });
});

// A crust at columns 11 to 13 between rock, in a pool with its cloud at y 240 (row 15).
const wetCrust = (row: number, x = 200, salt = pool(10, 14, 15, 20)) =>
  validateLevel(entry({ height: 24, solid: [...side(9, 10, 20), ...side(15, 10, 20), [10, row], [14, row]], level: { pools: [pool(10, 14, 11, 20)], salts: [salt], anguilas: [{ x, y: 240 }], lajas: [{ col0: 11, col1: 13, row }] } })).filter((p) => p.startsWith('laja'));
const wet = (row: number) => [11, 12, 13].map((col) => `laja at columns 11 to 13, row ${row} holds water at ${col},${row}`);

describe('GDD-WLD-25, GDD-ENM-06 a crust in the water in the validator', () => {
  it("GDD-WLD-25 it passes within 4 tiles over an Anguila's cloud, and nowhere else", () => {
    expect([wetCrust(11), wetCrust(12), wetCrust(14)]).toEqual([[], [], []]);
    expect(wetCrust(15)).toEqual(wet(15));
    expect(wetCrust(12, 600)).toEqual(wet(12));
    expect(wetCrust(12, 200, pool(12, 14, 15, 20))).toEqual(wet(12));
  });
});

const rockRoof = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => [from + i, 0] as const);
const rains = (...lluvias: readonly Lluvia[]) => validateLevel(entry({ height: 24, solid: [...rockRoof(10, 20)], level: { lluvias } })).filter((p) => p.startsWith('lluvia'));
const rain = (o: Partial<Lluvia> = {}): Lluvia => ({ col0: 10, col1: 20, row0: 1, every: 300, wait: 0, ...o });

describe('GDD-WLD-30 the rain of straws in the validator', () => {
  it('GDD-WLD-30 it hangs from rock over every column, inside the level', () => {
    expect(rains(rain())).toEqual([]);
    expect(rains(rain({ col1: 21 }))).toEqual(['lluvia at columns 10 to 21 hangs from nothing in column 21']);
    for (const o of [{ col0: 20, col1: 10 }, { col0: -1 }, { col1: 999 }, { row0: 0 }, { row0: 24 }]) expect(rains(rain(o))).toEqual([`lluvia at columns ${o.col0 ?? 10} to ${o.col1 ?? 20} is not inside the level`]);
  });

  it('GDD-WLD-30 the last straw is down before the bell tolls again, and no two share a column', () => {
    const last = Number(/down at (\d+)$/.exec(rains(rain({ every: 1 }))[0]!)![1]);
    expect(rains(rain({ every: last }))).toEqual([]);
    expect(rains(rain({ every: last - 1 }))).toEqual([`lluvia at columns 10 to 20 begins again after ${last - 1} steps, before its last straw is down at ${last}`]);
    expect(rains(rain({ every: last, wait: 2 }))).toEqual([`lluvia at columns 10 to 20 begins again after ${last} steps, before its last straw is down at ${last + 20}`]);
    expect(rains(rain({ col1: 14 }), rain({ col0: 15 }))).toEqual([]);
    expect(rains(rain({ col1: 15 }), rain({ col0: 15 }))).toEqual(['lluvia at columns 10 to 15 shares columns with another']);
  });
});

describe('GDD-WLD-03 a pit that starts with a wall kick', () => {
  // A wall of 4 tiles hanging over the left bank, its foot 3 rows over the ground, 2 columns behind the edge.
  const kickable = cols(7, 10).map((row) => [8, row] as const);
  const pit = (to: number, level: Partial<Level>, solid: readonly (readonly [number, number])[] = kickable) => validateLevel(entry({ world: 4, pits: cols(10, to), solid, level }));

  it('GDD-WLD-03 up to 10 tiles wide where the level names it and a wall to kick off stands behind it', () => {
    expect(pit(19, { kickGaps: [10] })).toEqual([]);
    expect(pit(20, { kickGaps: [10] })).toEqual(['gap of 11 tiles at columns 10 to 20, World 4 allows 6']);
    expect(pit(19, {})).toEqual(['gap of 10 tiles at columns 10 to 19, World 4 allows 6']);
    expect(pit(19, { kickGaps: [11] })).toEqual(['gap of 10 tiles at columns 10 to 19, World 4 allows 6']);
  });

  it('GDD-WLD-03 the wall is 4 tiles tall at least, at most 3 tiles behind the edge and within 8 tiles over the bank', () => {
    const tooWide = ['gap of 10 tiles at columns 10 to 19, World 4 allows 6'];
    const named = { kickGaps: [10] };
    expect(pit(19, named, cols(8, 10).map((row) => [8, row] as const))).toEqual(tooWide);
    expect(pit(19, named, cols(7, 10).map((row) => [6, row] as const))).toEqual([]);
    expect(pit(19, named, cols(7, 10).map((row) => [5, row] as const))).toEqual(tooWide);
    expect(pit(19, named, cols(6, 9).map((row) => [8, row] as const))).toEqual([]);
    expect(pit(19, named, cols(5, 8).map((row) => [8, row] as const))).toEqual(tooWide);
  });
});

describe('GDD-WLD-31, GDD-WLD-32 loose stones, thorns and claw marks in the validator', () => {
  const stone = { crumbles: [{ col: 40, row: 10 }] };
  it('GDD-WLD-31 World 4\'s crumbling tiles are loose stones, which wake to his claws and come back; no other world\'s wake to them', () => {
    const not = ["loose stones that his claws do not wake or that do not come back, World 4's do both"];
    expect(validateLevel(entry({ world: 4, level: { ...stone, crumblesReturn: true, crumblesByGrip: true } }))).toEqual([]);
    expect(validateLevel(entry({ world: 4, level: { ...stone, crumblesReturn: true } }))).toEqual(not);
    expect(validateLevel(entry({ world: 4, level: { ...stone, crumblesByGrip: true } }))).toEqual(not);
    expect(validateLevel(entry({ world: 3, level: { ...stone, crumblesReturn: true, crumblesByGrip: true } }))).toEqual(['loose stones his claws wake, only World 4 has them']);
  });

  it('GDD-WLD-32, GDD-WLD-21 thorns and claw marks are on a wall: air, with a solid tile on their side', () => {
    const stones = [[40, 9], [40, 10]] as const;
    const on = (level: Partial<Level>) => validateLevel(entry({ world: 4, solid: stones, level }));
    expect(on({ spikes: [{ col: 41, row: 9, side: -1 }], garras: [{ col: 39, row: 10, side: 1 }] })).toEqual([]);
    expect(on({ spikes: [{ col: 41, row: 9, side: 1 }], garras: [{ col: 39, row: 8, side: 1 }] })).toEqual(['thorns at 41,9 on no wall', 'claw marks at 39,8 on no wall']);
    expect(on({ spikes: [{ col: 40, row: 9, side: 1 }] })).toContain('thorns at 40,9 on no wall');
  });
});

const rana = (o: Partial<Enemy> = {}): Enemy => ({ kind: 'rana', x: 688, y: 104, rx: 26, phase: 0, ...o });

describe('GDD-ENM-05 the Rana in the validator', () => {
  // A shaft 4 wide, columns 41 to 44 (x 656 to 720), rows 3 to 9, high over the floor.
  const walls = cols(3, 9).flatMap((row) => [[40, row], [45, row]] as const);
  const shaft = (e: Enemy, level: Partial<Level> = {}) => validateLevel(entry({ world: 4, solid: walls, enemies: [e], level }));

  it('GDD-ENM-05 her shaft is 2 to 6 tiles wide, with a wall at each of her places', () => {
    expect(shaft(rana())).toEqual([]);
    expect(shaft(rana({ rx: 27 }))).toEqual(['rana at 688,104 hops across 4.125 tiles, expected 2 to 6']);
    expect(shaft(rana({ rx: 2 }))).toEqual(['rana at 688,104 hops across 1 tiles, expected 2 to 6']);
    expect(shaft(rana({ rx: 50 }))).toEqual(['rana at 688,104 hops across 7 tiles, expected 2 to 6']);
    expect(shaft(rana({ y: 40 }))).toEqual(['rana at 688,40 has no firm wall on both sides']);
    expect(shaft(rana({ x: 704, rx: 42 }))).toEqual(['rana at 704,104 has no firm wall on both sides', 'rana at 704,104 touches a tile on its beat']);
  });

  it('GDD-ENM-05 her phase is a whole step of her beat, and nothing is in the way of her hop', () => {
    for (const phase of [-1, 300, 1.5]) expect(shaft(rana({ phase }))).toEqual([`rana at 688,104 has phase ${phase}, expected a whole step from 0 to 299`]);
    expect(shaft(rana({ phase: 299 }))).toEqual([]);
    expect(shaft(rana(), { spikes: [{ col: 41, row: 6, side: -1 }] })).toEqual(['rana at 688,104 touches a tile on its beat']);
    expect(shaft(rana(), { spikes: [{ col: 41, row: 7, side: -1 }] })).toEqual([]);
    expect(shaft(rana(), { spikes: [{ col: 41, row: 5, side: -1 }] })).toEqual(['rana at 688,104 touches a tile on its beat']);
  });
});

// Each liana `length` tiles long off one tile, its foot 2 tiles over the banks' top (row 14) unless `up` raises it: his feet hang level with them.
const onLianas = (to: number, vines: readonly (readonly [number, number, number?])[], solid: readonly (readonly [number, number])[] = [], enemies: readonly Enemy[] = []) =>
  validateLevel(
    entry({
      world: 4,
      pits: cols(10, to),
      enemies,
      solid: [...solid, ...vines.map(([x, length, up = 0]) => [Math.floor(x / TILE), 11 - length - up] as const)],
      level: { lianas: vines.map(([x, length, up = 0]) => ({ x, y: (12 - length - up) * TILE, length: length * TILE })) },
    }),
  );
const tooWide = (to: number) => [expect.stringContaining(`gap of ${to - 9} tiles at columns 10 to ${to}`)];
const bank = (from: number, row: number) => cols(from, from + 3).flatMap((col) => cols(row, 16).map((r) => [col, r] as const));

describe('GDD-WLD-03 a pit crossed on lianas', () => {
  it('GDD-WLD-03 from the bank to a grip is 5 tiles at most, and from a grip to the bank twice its liana and a tile more per tile the bank lies lower', () => {
    expect(onLianas(22, [[240, 4]])).toEqual([]);
    expect(onLianas(22, [[241, 4]])).toEqual(tooWide(22));
    expect(onLianas(23, [[240, 4]])).toEqual(tooWide(23));
    expect(onLianas(20, [[240, 3]])).toEqual([]);
    expect(onLianas(21, [[240, 3]])).toEqual(tooWide(21));
    expect(onLianas(21, [[240, 3, 1]])).toEqual([]);
    expect(onLianas(22, [[240, 3, 1]])).toEqual(tooWide(22));
  });

  it('GDD-WLD-03 from a grip to the next is 5 tiles more than its liana is long, never over 9', () => {
    expect(onLianas(31, [[240, 4], [384, 4]])).toEqual([]);
    expect(onLianas(31, [[240, 4], [385, 4]])).toEqual(tooWide(31));
    expect(onLianas(31, [[240, 3], [384, 4]])).toEqual(tooWide(31));
    expect(onLianas(30, [[240, 3], [368, 4]])).toEqual([]);
    expect(onLianas(31, [[240, 5], [385, 4]])).toEqual(tooWide(31));
  });

  it('GDD-WLD-03 a bank over his hanging feet is 3 tiles higher at most, and its wall 4 tiles from the grip', () => {
    expect(onLianas(18, [[240, 4]], bank(19, 11))).toEqual([]);
    expect(onLianas(18, [[240, 4]], bank(19, 10))).toEqual(['gap at columns 10 to 18 rises 4 tiles over a pit, World 4 allows 3']);
    expect(onLianas(19, [[240, 4]], bank(20, 11))).toEqual(tooWide(19));
  });
});

const gar = (o: Partial<Enemy> = {}): Enemy => ({ kind: 'pejelagarto', x: 200, y: 240, ry: 64, ...o });
const river = (o: Partial<Enemy> = {}, level: Partial<Level> = {}, solid: readonly (readonly [number, number])[] = []) => validateLevel(entry({ world: 4, pits: cols(10, 15), solid, enemies: [gar(o)], level }));

describe('GDD-ENM-05 the Pejelagarto in the validator', () => {
  it('GDD-ENM-05 it leaps 3 to 8 tiles, its phase a whole step of its loop', () => {
    for (const ry of [48, 128]) expect(river({ ry }), `${ry}`).toEqual([]);
    for (const ry of [47, 129]) expect(river({ ry }), `${ry}`).toEqual([`pejelagarto at 200,240 leaps ${ry} px, expected 48 to 128`]);
    expect(river({ phase: 179 })).toEqual([]);
    for (const phase of [-1, 180, 1.5]) expect(river({ phase }), `${phase}`).toEqual([`pejelagarto at 200,240 has phase ${phase}, expected a whole step from 0 to 179`]);
  });

  it('GDD-ENM-05 its water starts on a tile\'s top and has no ground under any of it', () => {
    expect(river({ y: 241 })).toEqual(['pejelagarto at 200,241 is in no river']);
    expect(river({ x: 172 })).toEqual([]);
    expect(river({ x: 171 })).toEqual(['pejelagarto at 171,240 is in no river', 'pejelagarto at 171,240 touches a tile on its leap']);
  });

  it('GDD-ENM-05 nothing is in the way of its leap', () => {
    // At its top its box reaches y 171, in row 10.
    const hit = 'pejelagarto at 200,240 touches a tile on its leap';
    expect(river({}, {}, [[12, 10]])).toContain(hit);
    expect(river({}, {}, [[12, 9]])).not.toContain(hit);
    expect(river({}, { spikes: [{ col: 12, row: 12 }] })).toContain(hit);
  });
});

const weaver = (o: Partial<Enemy> = {}): Enemy => ({ kind: 'tejedora', x: 680, y: 144, ry: 48, ...o });

describe('GDD-ENM-05 the Tejedora in the validator', () => {
  // She hangs from a beam over columns 37 to 47, row 8, over the floor at row 14: her stone's underside is at y 144 and her thread ends at y 202.
  const beam = cols(37, 47).map((col) => [col, 8] as const);
  const hall = (o: Partial<Enemy> = {}, solid: readonly (readonly [number, number])[] = beam, level: Partial<Level> = {}) => validateLevel(entry({ world: 4, solid, enemies: [weaver(o)], level }));
  const her = 'tejedora at 680,144';

  it('GDD-ENM-05 her thread is 2 to 8 tiles long and ends less than 2 tiles over the ground', () => {
    expect(hall()).toEqual([]);
    expect(hall({ ry: 31 })).toContain(`${her} drops 31 px, expected 32 to 128`);
    expect(hall({ ry: 37 })).toEqual([]);
    expect(hall({ ry: 36 })).toEqual([`${her} has no ground under her thread's end`]);
  });

  it('GDD-ENM-05 she hangs from stone, and nothing stands beside her thread in the columns she watches', () => {
    expect(hall({}, [])).toEqual([`${her} hangs from no stone`]);
    expect(hall({ y: 145 })).toContain('tejedora at 680,145 hangs from no stone');
    expect(hall({}, [...beam, [40, 10]])).toEqual([`${her} has a tile beside her thread`]);
    expect(hall({}, [...beam, [44, 10]])).toEqual([`${her} has a tile beside her thread`]);
    expect(hall({}, [...beam, [39, 10], [45, 10]])).toEqual([]);
    expect(hall({}, beam, { spikes: [{ col: 41, row: 10 }] })).toContain(`${her} has a tile beside her thread`);
  });
});

const monkey = (o: Partial<Enemy> = {}): Enemy => ({ kind: 'mono', x: 680, y: 48, ry: 64, ...o });

describe('GDD-ENM-05 the Mono araña in the validator', () => {
  // Its vine is 4 tiles long and hangs from a beam over columns 38 to 46, row 2, far over the floor at row 14: at its lowest its box ends at y 132.
  const beam = cols(38, 46).map((col) => [col, 2] as const);
  const swung: Liana = { x: 680, y: 48, length: 64 };
  const jungle = (enemies: readonly Enemy[], solid: readonly (readonly [number, number])[] = [], level: Partial<Level> = {}) => validateLevel(entry({ world: 4, solid: [...beam, ...solid], enemies, level: { lianas: [swung], ...level } }));

  it('GDD-ENM-05 it swings a liana of the level, one monkey to each', () => {
    expect(jungle([monkey()])).toEqual([]);
    expect(jungle([monkey({ x: 664 })])).toEqual(['mono at 664,48 swings no liana']);
    expect(jungle([monkey({ ry: 48 })])).toEqual(['mono at 680,48 swings no liana']);
    expect(jungle([monkey(), monkey({ phase: 60 })])).toEqual(['mono at 680,48 shares its liana', 'mono at 680,48 shares its liana']);
  });

  it('GDD-ENM-05 its phase is a whole step of the swing, and it touches nothing on it', () => {
    expect(jungle([monkey({ phase: 119 })])).toEqual([]);
    for (const phase of [-1, 120, 0.5]) expect(jungle([monkey({ phase })]), `${phase}`).toEqual([`mono at 680,48 has phase ${phase}, expected a whole step from 0 to 119`]);
    // At an end of its swing its middle is 45 px to the side and 103 px down: in column 45, row 6.
    expect(jungle([monkey()], [[45, 6]])).toContain('mono at 680,48 touches a tile on its swing');
    expect(jungle([monkey()], [], { spikes: [{ col: 42, row: 7 }] })).toContain('mono at 680,48 touches a tile on its swing');
    expect(jungle([monkey()], [[47, 6]])).toEqual([]);
  });

  it('GDD-ENM-01, GDD-ENM-05 nowhere on its swing is it within 3 tiles of a respawn', () => {
    const perch = [[48, 7], [49, 7], [50, 7], [51, 7]] as const;
    const near = jungle([monkey()], perch, { ofrendas: [{ id: 'near', x: 776, y: 112 }] });
    expect(near.filter((p) => p.startsWith('mono at 680,48 is'))).toHaveLength(0);
    const nearer = jungle([monkey()], perch, { ofrendas: [{ id: 'near', x: 768, y: 112 }] });
    expect(nearer.filter((p) => p.startsWith('mono at 680,48 is'))).toHaveLength(1);
  });

  it('GDD-WLD-03, GDD-ENM-05 a liana it swings is no way over a pit', () => {
    expect(onLianas(22, [[240, 4]])).toEqual([]);
    expect(onLianas(22, [[240, 4]], [], [monkey({ x: 240, y: 128 })])).toEqual(tooWide(22));
    expect(onLianas(22, [[240, 4]], [], [monkey({ x: 241, y: 128 })])).toEqual(['mono at 241,128 swings no liana']);
  });
});

// GDD-WLD-20: a World 4 level with the glide and these corrientes; its floor is row 14, so a column whose foot is row 13 stands on it.
const windy = (list: readonly Corriente[], o: Options = {}) => validateLevel(entry({ world: 4, ...o, level: { abilities: { glide: true }, corrientes: list, ...o.level } }));
const draught = (col0: number, col1: number, row0 = 5, row1 = 13): Corriente => ({ col0, col1, row0, row1 });
const named = (c: Corriente) => `corriente at columns ${c.col0} to ${c.col1}, rows ${c.row0} to ${c.row1}`;
const tilesShared = (a: Corriente, b: Corriente) => [`corrientes at columns ${a.col0} to ${a.col1} and ${b.col0} to ${b.col1} share tiles`];

describe('GDD-WLD-20 corrientes in the validator', () => {
  it('GDD-WLD-20 a column is 3 to 6 tiles wide and 4 to 32 tall', () => {
    expect(windy([draught(40, 43)])).toEqual([]);
    expect(windy([draught(40, 42)])).toEqual([]);
    expect(windy([draught(40, 45)])).toEqual([]);
    expect(windy([draught(40, 43, 10)])).toEqual([]);
    expect(windy([draught(40, 41)])).toEqual([`${named(draught(40, 41))} is 2 tiles wide, expected 3 to 6`]);
    expect(windy([draught(40, 46)])).toEqual([`${named(draught(40, 46))} is 7 tiles wide, expected 3 to 6`]);
    expect(windy([draught(40, 43, 11)])).toEqual([`${named(draught(40, 43, 11))} is 3 tiles tall, expected 4 to 32`]);
    expect(windy([draught(40, 43, 5, 36)], { height: 40 })).toEqual([]);
    expect(windy([draught(40, 43, 4, 36)], { height: 40 })).toEqual([`${named(draught(40, 43, 4, 36))} is 33 tiles tall, expected 4 to 32`]);
  });

  it('GDD-WLD-20 it stays inside the level', () => {
    const outside = (c: Corriente) => [`${named(c)} reaches outside the level`];
    // Flush with each side of the level.
    expect(windy([draught(0, 3)])).toEqual([]);
    expect(windy([draught(86, 89)])).toEqual([]);
    expect(windy([draught(40, 43, 0, 13)])).toEqual([]);
    for (const c of [draught(-1, 2), draught(87, 90), draught(40, 43, -1, 13), draught(40, 43, 14, 17)]) expect(windy([c]), named(c)).toEqual(outside(c));
    // Its foot on the level's last row is inside it: over a pit, with nothing under it.
    const low = draught(40, 43, 13, 16);
    expect(windy([low], { pits: cols(40, 43) })).toEqual([`${named(low)} has no vent of stone under it`]);
    // A wrong size is told as well.
    const thin = draught(-1, 0);
    expect(windy([thin])).toEqual([`${named(thin)} is 2 tiles wide, expected 3 to 6`, ...outside(thin)]);
  });

  it('GDD-WLD-20 it stands on a vent of stone', () => {
    const c = draught(40, 43);
    expect(windy([c], { pits: cols(40, 43) })).toEqual([`${named(c)} has no vent of stone under it`]);
    // One column of it over a pit is enough, its first and its last.
    for (const col of [40, 43]) expect(windy([c], { pits: [col] }), `${col}`).toEqual([`${named(c)} has no vent of stone under it`]);
    expect(windy([c], { pits: [39, 44] })).toEqual([]);
  });

  it('GDD-WLD-20 no stone stands in it but a loose one', () => {
    const c = draught(40, 43);
    const stone = [`${named(c)} has stone in it`];
    expect(windy([c], { solid: [[41, 8]] })).toEqual(stone);
    // Once, and at each corner of it.
    expect(windy([c], { solid: [[41, 8], [42, 9]] })).toEqual(stone);
    for (const tile of [[40, 5], [43, 5], [40, 13], [43, 13]] as const) expect(windy([c], { solid: [tile] }), tile.join()).toEqual(stone);
    expect(windy([c], { solid: [[39, 8], [44, 8], [41, 4]] })).toEqual([]);
    expect(windy([c], { level: { crumbles: [{ col: 41, row: 8 }], crumblesReturn: true, crumblesByGrip: true } })).toEqual([]);
  });

  it('GDD-WLD-20 only World 4 has them, and only with the glide', () => {
    const pair = [draught(40, 43), draught(50, 53)];
    expect(validateLevel(entry({ world: 3, level: { abilities: { glide: true }, corrientes: pair } }))).toEqual(['corrientes, only World 4 has them']);
    expect(validateLevel(entry({ world: 5, level: { abilities: { glide: true }, corrientes: pair } }))).toEqual(['corrientes, only World 4 has them']);
    expect(validateLevel(entry({ world: 4, level: { corrientes: pair } }))).toEqual(['corrientes in a level without the glide']);
    expect(validateLevel(entry({ world: 4, level: { abilities: { wallCling: true }, corrientes: pair } }))).toEqual(['corrientes in a level without the glide']);
    expect(validateLevel(entry({ world: 3, level: { corrientes: [] } }))).toEqual([]);
  });

  it('GDD-WLD-20 no two share a tile', () => {
    const [left, right] = [draught(40, 43), draught(43, 46)];
    expect(windy([left, right])).toEqual(tilesShared(left, right));
    expect(windy([right, left])).toEqual(tilesShared(right, left));
    expect(windy([left, draught(44, 47)])).toEqual([]);
    expect(windy([draught(44, 47), left])).toEqual([]);
    // One over the other, on a floor of its own at row 9.
    const shelves = cols(40, 43).map((col) => [col, 9] as const);
    const [upper, lower] = [draught(40, 43, 5, 8), draught(40, 43, 10, 13)];
    expect(windy([upper, lower], { solid: shelves })).toEqual([]);
    expect(windy([lower, upper], { solid: shelves })).toEqual([]);
    // Rows that only touch share none, though the upper one then has air for its vent.
    const [top, foot] = [draught(40, 43, 5, 8), draught(40, 43, 9, 13)];
    for (const list of [[top, foot], [foot, top]]) expect(windy(list)).toEqual([`${named(top)} has no vent of stone under it`]);
    // Sharing a row of tiles only.
    const [high, deep] = [draught(40, 43, 5, 8), draught(40, 43, 8, 13)];
    expect(windy([high, deep])).toContain(tilesShared(high, deep)[0]);
    expect(windy([deep, high])).toContain(tilesShared(deep, high)[0]);
  });
});
