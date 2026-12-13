import { describe, expect, it } from 'vitest';
import { HITBOX, LIANA, LIVES_MAX, TILE, WALL } from '../config/tuning';
import { gripAt, type Liana } from '../sim/liana';
import type { PlayerInput } from '../sim/movement';
import { startRun, stepRun, type Level, type RunState } from '../sim/run';
import { parseTiles } from '../sim/tilemap';
import { levelById } from './index';
import {
  LAB_4L_CHAIN,
  LAB_4L_DENTIL_ROW,
  LAB_4L_DENTILS,
  LAB_4L_FLOOR_ROW,
  LAB_4L_FRIEZE_ROW,
  LAB_4L_ID,
  LAB_4L_KICK,
  LAB_4L_LEDGE,
  LAB_4L_LEVEL,
  LAB_4L_LIANAS,
  LAB_4L_OFRENDAS,
  LAB_4L_ROWS,
  LAB_4L_SPAWN,
  LAB_4L_STATIONS,
} from './lab4l';
import { expectReplay, headerFor, tapeOf } from './tape';
import { gaps, validateLevel } from './validate';

// GDD-WLD-19, GDD-TEC-04: lab-4l, the lianas' lab, over the real level data (L-014). Positions are read from `src/levels/lab4l.ts`; every
// claim the layout makes is driven here with `startRun` and `stepRun` on `LAB_4L_LEVEL`, the lives and where he ends asserted each time.
const { world } = LAB_4L_LEVEL;
const solid = (col: number, row: number) => world.solidTile(col, row);
const cols = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const FLOOR_Y = LAB_4L_FLOOR_ROW * TILE;
/** The sweeps' step across, 0.2 tile. */
const SWEEP = TILE / 5;
/** A body's top, over his feet. */
const top = (r: RunState): number => r.player.y - HITBOX.height;

const idle: PlayerInput = { move: 0, jumpHeld: false };
const hold: PlayerInput = { move: 0, jumpHeld: true };

/** The level with its glide off, the wall cling on (the lianas' flings without the glide, GDD-WLD-19). */
const NO_GLIDE: Level = { ...LAB_4L_LEVEL, abilities: { glide: false, wallCling: true } };
const NO_LIANAS: Level = { ...LAB_4L_LEVEL, lianas: [] };
/** `level` with no masonry: every tile above the floor's rows open (the frieze, the dentils, the hanging blocks and the ledge). */
const bare = (level: Level): Level => ({ ...level, world: parseTiles(LAB_4L_ROWS.map((row, i) => (i < LAB_4L_FLOOR_ROW ? '.'.repeat(row.length) : row))) });

/** A run with Poncho standing on the floor at `x`. */
const standing = (level: Level, x: number): RunState => startRun({ ...level, spawn: { x, y: FLOOR_Y } });

/** `n` take-offs 0.2 tile apart, from `from` on (px). */
const sweep = (from: number, to: number): number[] => {
  const xs: number[] = [];
  for (let x = from; x <= to + 1e-6; x += SWEEP) xs.push(x);
  return xs;
};

/** One step with the lives asserted (L-014). */
function advance(r: RunState, input: PlayerInput, level: Level): RunState {
  const next = stepRun(r, input, level);
  expect(next.lives.lives).toBe(LIVES_MAX);
  return next;
}

/**
 * Take-off at `x` (px): standing still there, or arriving at a run toward `dir` (1 right, -1 left) from 3 tiles behind it, no further back than
 * `bound` (a wall's face); the run's actual x is at least `x` that way.
 */
function arrive(level: Level, x: number, run: boolean, dir: 1 | -1 = 1, bound = -dir * Infinity): RunState {
  if (!run) return standing(level, x);
  const from = dir === 1 ? Math.max(x - 3 * TILE, bound) : Math.min(x + 3 * TILE, bound);
  let r = standing(level, from);
  for (let i = 0; i < 200 && dir * (x - r.player.x) > 0; i++) r = advance(r, { move: dir, jumpHeld: false }, level);
  return r;
}

interface Jump {
  /** The state on the step he caught a liana, or null. */
  readonly caught: RunState | null;
  readonly end: RunState;
}

/**
 * A jump from the floor at `x` (standing or at a run toward `dir`, 1 right), jump held to the peak (`release` steps at most, then let up),
 * until he catches a liana or lands.
 */
function jumpFrom(level: Level, x: number, run: boolean, dir: 1 | -1 = 1, release = Infinity, bound = -dir * Infinity): Jump {
  let r = arrive(level, x, run, dir, bound);
  for (let i = 0; i < 160; i++) {
    r = advance(r, { move: run ? dir : 0, jumpHeld: i < release }, level);
    if (r.player.liana !== undefined) return { caught: r, end: r };
    if (i > 3 && r.player.grounded) break;
  }
  expect(r.player.grounded).toBe(true);
  expect(r.player.y).toBe(FLOOR_Y);
  return { caught: null, end: r };
}

/** A catch of liana `index` by a standing jump at its x, the jump let up before the catch so that a let-go may come on the next step (k = 1). */
function caughtOn(level: Level, index: number): RunState {
  const def = LAB_4L_LIANAS[index]!;
  for (let release = 60; release >= 0; release--) {
    const { caught } = jumpFrom(level, def.x, false, 1, release);
    if (caught?.player.liana === index && !caught.player.jumpWasHeld) return caught;
  }
  throw new Error(`no catch of liana ${index}`);
}

interface Flight {
  /** His end: grounded, or hanging from a liana he caught (`liana`). */
  readonly end: RunState;
  /** The least top of his body over the flight (px). */
  readonly top: number;
  /**
   * The steps of the flight (1 the let-go's) the masonry (solid tiles above the floor's rows) stopped him on: his x, y, vx or vy after the step
   * differ from the same step's in the level with no masonry.
   */
  readonly stopped: readonly number[];
  /** The columns of the masonry within 0.5 px of the box his body sweeps on those steps. */
  readonly touched: ReadonlySet<number>;
}

/**
 * The columns of the solid tiles above the floor's rows (the frieze, a dentil, a hanging block or the ledge) within 0.5 px of the box his body
 * sweeps over a step, from `a` to `b` (a step moves him across, then down or up).
 */
function nearMasonry(a: RunState, b: RunState): number[] {
  const e = 0.5;
  const [x0, x1] = [Math.min(a.player.x, b.player.x) - HITBOX.width / 2 - e, Math.max(a.player.x, b.player.x) + HITBOX.width / 2 + e];
  const [y0, y1] = [Math.min(a.player.y, b.player.y) - HITBOX.height - e, Math.max(a.player.y, b.player.y) + e];
  const found: number[] = [];
  for (let row = Math.floor(y0 / TILE); row * TILE < y1 && row < LAB_4L_FLOOR_ROW; row++) {
    for (let col = Math.floor(x0 / TILE); col * TILE < x1; col++) if (solid(col, row) && !found.includes(col)) found.push(col);
  }
  return found;
}

/**
 * Hanging at `caught` (step 0), idling to step k - 1, a jump press on step k and jump held after it, until he lands or catches a liana. Each step
 * of the flight is also stepped from the same state in `level` with no masonry, to tell the steps the masonry stopped him on.
 */
function letGoAt(level: Level, caught: RunState, k: number): Flight {
  const open = bare(level);
  let r = caught;
  for (let i = 1; i < k; i++) r = advance(r, idle, level);
  let least = Infinity;
  const stopped: number[] = [];
  const touched = new Set<number>();
  for (let i = 0; i < 400; i++) {
    const free = stepRun(r, hold, open).player;
    const from = r;
    r = advance(r, hold, level);
    const p = r.player;
    if (p.x !== free.x || p.y !== free.y || p.vx !== free.vx || p.vy !== free.vy) {
      stopped.push(i + 1);
      for (const col of nearMasonry(from, r)) touched.add(col);
    }
    least = Math.min(least, top(r));
    if (p.grounded || p.liana !== undefined) break;
  }
  expect(r.player.grounded || r.player.liana !== undefined).toBe(true);
  return { end: r, top: least, stopped, touched };
}

interface Kick {
  readonly end: RunState;
  /** Whether a wall kick took place. */
  readonly kicked: boolean;
  /** The step of the slide he pressed on (0 the first), or -1. */
  readonly slid: number;
}

/**
 * A jump off the floor at `x` (standing or at a run toward the wall, `toward` 1 right) with jump held while he rises, steering at the wall:
 * he clings to it, and on step `press` of the slide he presses jump, a wall kick; then jump held, away from the wall once its lock is over,
 * until he lands or catches a liana. `press` Infinity never presses; `back` steers him at the wall again after the lock (the way up), not away.
 */
function kickFrom(level: Level, x: number, run: boolean, toward: 1 | -1, press: number, back = false, bound = -toward * Infinity): Kick {
  let r = arrive(level, x, run, toward, bound);
  let fell = false;
  let slide = 0;
  let kickedAt = -1;
  let slid = -1;
  for (let i = 0; i < 400; i++) {
    const p = r.player;
    if (p.vy > 0 && !p.grounded) fell = true;
    let input: PlayerInput;
    if (kickedAt >= 0) input = { move: i - kickedAt > WALL.lockSteps && !back ? -toward : toward, jumpHeld: true };
    else if (p.clinging) {
      input = { move: toward, jumpHeld: slide >= press };
      if (slide === press) slid = slide;
      slide++;
    } else input = { move: toward, jumpHeld: !fell };
    r = advance(r, input, level);
    if (kickedAt < 0 && r.player.takeoff === 'kick') kickedAt = i;
    if (r.player.liana !== undefined) return { end: r, kicked: kickedAt >= 0, slid };
    if (i > 3 && r.player.grounded) break;
  }
  expect(r.player.grounded).toBe(true);
  return { end: r, kicked: kickedAt >= 0, slid };
}

/** The let-gos k (1 to 59) from the chain's first liana (index 3) that catch its second (index 4), and those that land. */
function chainWindow(level: Level): { second: number[]; landed: number[] } {
  const caught = caughtOn(level, 3);
  const second: number[] = [];
  const landed: number[] = [];
  for (let k = 1; k <= 59; k++) {
    const f = letGoAt(level, caught, k);
    if (f.end.player.liana === 4) second.push(k);
    else {
      // Not caught by the second: he lands on the floor, and has not been caught again by the first.
      expect(f.end.player.liana, `k ${k}`).toBeUndefined();
      expect(f.end.player.y, `k ${k}`).toBe(FLOOR_Y);
      landed.push(k);
    }
  }
  return { second, landed };
}

/** The x of liana `index`'s anchor. */
const anchorX = (index: number): number => LAB_4L_LIANAS[index]!.x;

describe('GDD-WLD-19 lab-4l, the lianas lab', () => {
  it('GDD-WLD-19 lab-4l is a World 4 test level in the ruins, 148 x 17, and passes the validator', () => {
    const entry = levelById(LAB_4L_ID)!;
    expect(LAB_4L_ID).toBe('lab-4l');
    expect(entry).toMatchObject({ world: 4, test: true, place: 'ruinas' });
    expect(entry.level).toBe(LAB_4L_LEVEL);
    expect([world.width, world.height]).toEqual([148, 17]);
    expect(validateLevel(entry)).toEqual([]);
    // GDD-PRG-01: World 4 is played with the glide and the wall cling.
    expect(LAB_4L_LEVEL.abilities).toEqual({ glide: true, wallCling: true });
    expect(LAB_4L_LEVEL.exit).toBeUndefined();
    expect(LAB_4L_LEVEL.enemies).toEqual([]);
    expect(LAB_4L_LEVEL.lianas).toBe(LAB_4L_LIANAS);
  });

  it('GDD-WLD-19 lab-4l has 7 lianas: three stations, a chain of two, the ledge\'s and the kick\'s, each at the layout\'s place', () => {
    expect(LAB_4L_STATIONS).toEqual([
      { col: 16, anchorY: 96, length: 48, strip: 14 },
      { col: 30, anchorY: 80, length: 64, strip: 20 },
      { col: 50, anchorY: 64, length: 80, strip: 24 },
    ]);
    expect(LAB_4L_CHAIN).toEqual({ col: 82, anchorY: 80, length: 64, gap: 6 });
    expect(LAB_4L_LEDGE).toEqual({ col: 106, anchorY: 48, length: 80, col0: 111, col1: 114, row: 6 });
    expect(LAB_4L_KICK).toEqual({ col: 118, anchorY: 48, length: 48 });
    const expected: readonly Liana[] = [
      { x: 264, y: 96, length: 48 },
      { x: 488, y: 80, length: 64 },
      { x: 808, y: 64, length: 80 },
      { x: 1320, y: 80, length: 64 },
      { x: 1416, y: 80, length: 64 },
      { x: 1704, y: 48, length: 80 },
      { x: 1896, y: 48, length: 48 },
    ];
    expect(LAB_4L_LIANAS).toEqual(expected);
    // The stations' and the chain's grips all rest at y 144, the ledge's liana's at y 128 and the kick's at y 96.
    expect(LAB_4L_LIANAS.map((l) => l.y + l.length)).toEqual([144, 144, 144, 144, 144, 128, 96]);
    // The chain's anchors are 6 tiles (96 px) apart.
    expect(LAB_4L_LIANAS[4]!.x - LAB_4L_LIANAS[3]!.x).toBe(96);
    // The ledge's liana: at the forward turn (step 30) his hanging box reaches 62.57 px right of its anchor (80 x sin 45° + 6), short of the
    // ledge's left face, 72 px.
    const turn = gripAt(LAB_4L_LIANAS[5]!, { phase: 'held', k: 30, dir: 1 });
    expect(turn.x + HITBOX.width / 2 - LAB_4L_LIANAS[5]!.x).toBeCloseTo(62.5685, 4);
    expect(LAB_4L_LEDGE.col0 * TILE - LAB_4L_LIANAS[5]!.x).toBe(72);
  });

  it('GDD-WLD-19 lab-4l\'s spawn and ofrendas stand on ground in the open', () => {
    expect(LAB_4L_FLOOR_ROW).toBe(13);
    expect(LAB_4L_SPAWN).toEqual({ x: 3 * TILE + TILE / 2, y: 13 * TILE });
    expect(LAB_4L_OFRENDAS.map((o) => [o.id, Math.floor(o.x / TILE), o.y])).toEqual([['lab-4l-1', 72, 208], ['lab-4l-2', 136, 208], ['lab-4l-3', 113, 96]]);
    for (const p of [LAB_4L_SPAWN, ...LAB_4L_OFRENDAS]) {
      const col = Math.floor(p.x / TILE);
      expect(solid(col, p.y / TILE), `${p.x},${p.y} on ground`).toBe(true);
      expect(solid(col, p.y / TILE - 1), `${p.x},${p.y} in the open`).toBe(false);
    }
  });

  it('GDD-WLD-19 lab-4l is over safe ground: no pit, every column solid in its bottom rows, no slope tile', () => {
    expect(gaps(world)).toEqual([]);
    for (let col = 0; col < world.width; col++) {
      for (let row = LAB_4L_FLOOR_ROW; row < world.height; row++) {
        expect(solid(col, row), `${col},${row}`).toBe(true);
        expect(world.slopeAt(col, row), `slope ${col},${row}`).toBeNull();
      }
    }
    for (let row = 0; row < LAB_4L_FLOOR_ROW; row++) for (let col = 0; col < world.width; col++) expect(world.slopeAt(col, row)).toBeNull();
  });

  it('GDD-WLD-19 lab-4l\'s marks: the dentils stand every second column from each anchor\'s, one tile, and nothing else hangs under the frieze but the anchors\' blocks', () => {
    expect(LAB_4L_FRIEZE_ROW).toBe(1);
    expect(LAB_4L_DENTIL_ROW).toBe(2);
    const dentils = [...cols(16, 28).filter((c) => c % 2 === 0), ...cols(30, 48).filter((c) => c % 2 === 0), ...cols(50, 72).filter((c) => c % 2 === 0)];
    expect(LAB_4L_DENTILS).toEqual(dentils);
    // The frieze: the three strips (columns 16 to 73), the chain's two anchors and what lies between them (82 to 88), the ledge's liana (106) and the kick's (118).
    const frieze = [...cols(16, 73), ...cols(82, 88), 106, 118];
    expect(cols(0, world.width - 1).filter((c) => solid(c, 1))).toEqual(frieze);
    // Above it, the sky.
    expect(cols(0, world.width - 1).filter((c) => solid(c, 0))).toEqual([]);
    // Under it, the dentils and the hanging blocks of the anchors, down to each anchor's y: nothing else above the floor but the ledge.
    const blocks = new Map<number, number>([[16, 96], [30, 80], [50, 64], [82, 80], [88, 80], [106, 48], [118, 48]]);
    for (let col = 0; col < world.width; col++) {
      const hanging = blocks.get(col);
      for (let row = 2; row < LAB_4L_FLOOR_ROW; row++) {
        const ledge = col >= 111 && col <= 114 && row >= 6;
        const expected = ledge || (hanging !== undefined && row * TILE < hanging) || (row === 2 && dentils.includes(col));
        expect(solid(col, row), `${col},${row}`).toBe(expected);
      }
    }
    // Every anchor's tile is solid above it, and the dentils are one tile each, with the tile under a dentil open (but at an anchor's column).
    for (const l of LAB_4L_LIANAS) expect(solid(Math.floor(l.x / TILE), l.y / TILE - 1), `anchor ${l.x},${l.y}`).toBe(true);
    for (const c of dentils.filter((d) => !blocks.has(d))) expect(solid(c, 3), `under the dentil ${c}`).toBe(false);
  });

  it('GDD-WLD-19 lab-4l\'s lianas keep clear of its tiles: the validator reads no problem, also with the glide off', () => {
    expect(validateLevel({ id: LAB_4L_ID, world: 4, test: true, level: NO_GLIDE })).toEqual([]);
  });
});

describe('GDD-WLD-19 lab-4l\'s stations', () => {
  // D1: each station's grip is caught by a plain jump from the floor, and a walker passes under it.
  it('GDD-WLD-19 D1 a plain jump from the floor catches each station\'s grip, and walking under it never does', () => {
    // The window of take-offs (px from the grip's x, 0.2 tile apart over the 4 tiles centred under it) that catch, [first, last, count].
    const windows: Record<string, [number, number, number]> = {};
    LAB_4L_STATIONS.forEach((_, i) => {
      const x = anchorX(i);
      for (const run of [false, true]) {
        const caughtAt = sweep(x - 2 * TILE, x + 2 * TILE).filter((t) => jumpFrom(LAB_4L_LEVEL, t, run).caught?.player.liana === i);
        // A jump that did not catch this liana catches none and lands on the floor (`jumpFrom` asserts it), and a catch is of this one only.
        expect(caughtAt.length, `station ${i} run ${run}`).toBeGreaterThan(0);
        windows[`${i} ${run ? 'run' : 'still'}`] = [caughtAt[0]! - x, caughtAt[caughtAt.length - 1]! - x, caughtAt.length];
      }
      // Walking under it from 3 tiles left to 3 tiles right with no jump: never caught, his feet on the floor, past it at the end. A grounded
      // Poncho catches nothing (GDD-WLD-19), so the walk alone cannot fail: the grip's box at rest also ends 26 px over a walker's head.
      const def = LAB_4L_LIANAS[i]!;
      expect(FLOOR_Y - HITBOX.height - (def.y + def.length + LIANA.grip / 2), `station ${i} over a walker`).toBe(26);
      let r = standing(LAB_4L_LEVEL, x - 3 * TILE);
      for (let n = 0; n < 400 && r.player.x < x + 3 * TILE; n++) {
        r = advance(r, { move: 1, jumpHeld: false }, LAB_4L_LEVEL);
        expect(r.player.liana, `walking under station ${i} at ${r.player.x}`).toBeUndefined();
        expect(r.player.y).toBe(FLOOR_Y);
      }
      expect(r.player.x).toBeGreaterThanOrEqual(x + 3 * TILE);
    });
    // The same window at every station: standing, take-offs from 9.6 px left to 9.6 px right of the grip (7 of 21); at a run, from the sweep's edge, 2
    // tiles before the grip, to under it (11 of 21).
    for (const i of [0, 1, 2]) {
      expect(windows[`${i} still`]![0]).toBeCloseTo(-9.6, 4);
      expect(windows[`${i} still`]![1]).toBeCloseTo(9.6, 4);
      expect(windows[`${i} still`]![2]).toBe(7);
      expect(windows[`${i} run`]![0]).toBeCloseTo(-32, 4);
      expect(windows[`${i} run`]![1]).toBeCloseTo(0, 4);
      expect(windows[`${i} run`]![2]).toBe(11);
    }
  }, 60_000);

  // D2: every forward let-go of a station (k 1 to 30) lands on its strip, ahead of the anchor; every let-go stays under the dentils. Measured on the
  // build (L-003) and pinned: where a let-go at k 1, 10, 20 and 30 comes down (px from the anchor's x), the farthest landing either side, the least
  // top of his body, the let-gos that float back to their own liana, which is free again 60 steps after the let-go (GDD-WLD-19), and the let-gos
  // whose flight the masonry stops (`stopped`): on the back swing, the block the liana hangs from.
  const D2: Record<'glide' | 'plain', readonly { at: readonly number[]; min: number; max: number; top: number; again: readonly number[] }[]> = {
    glide: [
      { at: [191.05, 174.72, 135.19, 141.94], min: -187.1, max: 191.76, top: 73.5, again: [] },
      { at: [254.73, 235.07, 150.75, 157.25], min: -249.47, max: 256.8, top: 68.82, again: [] },
      { at: [318.42, 296.47, 192.27, 172.57], min: -311.84, max: 321, top: 64.13, again: cols(31, 38) },
    ],
    plain: [
      { at: [78.78, 81.54, 71.19, 74.94], min: -74.84, max: 82.6, top: 73.5, again: [] },
      { at: [105.05, 108.72, 82.2, 87.25], min: -99.79, max: 110.24, top: 68.82, again: [] },
      { at: [131.31, 135.9, 104.03, 99.57], min: -124.73, max: 139.26, top: 64.13, again: [] },
    ],
  };
  /** The let-gos whose flight the masonry stops, by station: all on the back swing, none of the 5-tile liana's, each against the block its liana hangs from. */
  const STOPPED: Record<'glide' | 'plain', readonly (readonly number[])[]> = { glide: [cols(31, 56), cols(40, 47), []], plain: [cols(31, 56), cols(41, 47), []] };

  it('GDD-WLD-19 D2 every let-go of each station lands on the floor, a forward one inside its strip, or floats back to its liana, under the dentils, with the glide and without', () => {
    for (const [name, level] of [['glide', LAB_4L_LEVEL], ['plain', NO_GLIDE]] as const) {
      LAB_4L_STATIONS.forEach((station, i) => {
        const x = anchorX(i);
        const caught = caughtOn(level, i);
        const landings: (number | null)[] = [];
        let least = Infinity;
        const again: number[] = [];
        const stopped: number[] = [];
        for (let k = 1; k <= 59; k++) {
          const f = letGoAt(level, caught, k);
          least = Math.min(least, f.top);
          if (f.stopped.length > 0) stopped.push(k);
          // What stops a flight is the block its own liana hangs from, in the anchor's column, and nothing else.
          expect([...f.touched], `${name} station ${i} k ${k} stopped by`).toEqual(f.stopped.length > 0 ? [station.col] : []);
          if (f.end.player.liana !== undefined) {
            // Floating back, he is caught again by the liana he let go of, once it is free: the same one, hanging at rest.
            expect(f.end.player.liana, `${name} station ${i} k ${k}`).toBe(i);
            again.push(k);
            landings.push(null);
            continue;
          }
          expect(f.end.player.grounded, `${name} station ${i} k ${k}`).toBe(true);
          expect(f.end.player.y, `${name} station ${i} k ${k}`).toBe(FLOOR_Y);
          // A forward let-go comes down ahead of the anchor.
          if (k <= 30) expect(f.end.player.x, `${name} station ${i} k ${k} ahead`).toBeGreaterThan(x);
          landings.push(f.end.player.x - x);
        }
        const xs = landings.filter((v): v is number => v !== null);
        const want = D2[name][i]!;
        [1, 10, 20, 30].forEach((k, n) => expect(landings[k - 1], `${name} station ${i} k ${k}`).toBeCloseTo(want.at[n]!, 1));
        expect(Math.max(...xs), `${name} station ${i} farthest right`).toBeCloseTo(want.max, 1);
        expect(Math.min(...xs), `${name} station ${i} farthest left`).toBeCloseTo(want.min, 1);
        expect(least, `${name} station ${i} least top`).toBeCloseTo(want.top, 1);
        expect(again, `${name} station ${i} caught again`).toEqual(want.again);
        expect(stopped, `${name} station ${i} stopped`).toEqual(STOPPED[name][i]);
        // Inside the strip: at most strip - 2 tiles past the anchor, the middle of its column, so 1.5 tiles short of the strip's end; behind
        // the anchor, inside the level.
        expect(Math.max(...xs)).toBeLessThanOrEqual((station.strip - 2) * TILE);
        expect(x + Math.min(...xs)).toBeGreaterThan(2 * TILE);
        // No landing's body box stands in an ofrenda's column.
        for (const o of LAB_4L_OFRENDAS) {
          const c0 = Math.floor(o.x / TILE) * TILE;
          for (const v of xs) expect(x + v + HITBOX.width / 2 <= c0 || x + v - HITBOX.width / 2 >= c0 + TILE, `${name} station ${i} ${o.id}`).toBe(true);
        }
        // Under the dentils: his body's top never above their bottom (y 48).
        expect(least).toBeGreaterThanOrEqual((LAB_4L_DENTIL_ROW + 1) * TILE);
      });
    }
  }, 60_000);
});

describe('GDD-WLD-19 lab-4l\'s chain, wall-kick catch and high ledge', () => {
  // D3: the chain. Hanging on its first liana (index 3), a let-go at each k catches the second (index 4), or lands.
  it('GDD-WLD-19 D3 a let-go from the chain\'s first liana catches its second on k 1 to 7 and 13 to 30 with the glide, 1 to 17 without', () => {
    const withGlide = chainWindow(LAB_4L_LEVEL);
    expect(withGlide.second).toEqual([...cols(1, 7), ...cols(13, 30)]);
    expect(withGlide.landed).toEqual([...cols(8, 12), ...cols(31, 59)]);
    const without = chainWindow(NO_GLIDE);
    expect(without.second).toEqual(cols(1, 17));
    expect(without.landed).toEqual(cols(18, 59));
  }, 60_000);

  // D4: the wall-kick catch. The kick's liana (index 6) hangs 56 px right of the ledge's right face (x 1840), its grip at rest at y 96.
  const FACE_RIGHT = (LAB_4L_LEDGE.col1 + 1) * TILE;
  const FACE_LEFT = LAB_4L_LEDGE.col0 * TILE;
  const LEDGE_TOP = LAB_4L_LEDGE.row * TILE;

  /**
   * The routes from the floor at a face of the ledge (`toward` 1 its left face, -1 its right) that end standing on a ledge whose top is at
   * `topY`, the kicks among them and the routes tried; every other route ends on the floor.
   */
  function tops(level: Level, topY: number, toward: 1 | -1): { kicks: number; tops: number; routes: number } {
    const found = { kicks: 0, tops: 0, routes: 0 };
    const flush = toward === 1 ? FACE_LEFT - HITBOX.width / 2 : FACE_RIGHT + HITBOX.width / 2;
    for (const x of sweep(0, 4 * TILE).map((d) => flush - toward * d)) {
      for (const [run, back] of [[false, false], [false, true], [true, false], [true, true]] as const) {
        for (const press of [Infinity, ...cols(0, 40)]) {
          const k = kickFrom(level, x, run, toward, press, back);
          found.routes++;
          if (k.kicked) found.kicks++;
          if (k.end.player.y === topY) found.tops++;
          else expect(k.end.player.y, `${toward} ${x} ${run} ${back} ${press}`).toBe(FLOOR_Y);
        }
      }
    }
    return found;
  }

  it('GDD-WLD-19 D4 no plain jump from the floor catches the kick\'s grip', () => {
    // From the wall's face (flush, 6 px off it) to 3 tiles past the arc's right edge (the anchor 1896 + 40), standing and at a run either way.
    const x0 = FACE_RIGHT + HITBOX.width / 2;
    const xs = sweep(x0, anchorX(6) + 40 + 3 * TILE);
    for (const x of xs) {
      for (const [run, dir] of [[false, 1], [true, 1], [true, -1]] as const) {
        const j = jumpFrom(LAB_4L_LEVEL, x, run, dir, Infinity, dir === 1 ? x0 : undefined);
        expect(j.caught, `${x} run ${run} ${dir}`).toBeNull();
      }
    }
    expect(xs.length).toBe(44);
  }, 60_000);

  it('GDD-WLD-19 D4 a run at the wall, a jump, a cling and a kick catches the kick\'s grip', () => {
    // Take-offs from flush with the face to 3 tiles from it, at a run left at the wall, the press on each step of the slide from 0 to 40.
    const x0 = FACE_RIGHT + HITBOX.width / 2;
    const caught: { at: string; press: number }[] = [];
    let kicks = 0;
    let entries = 0;
    for (const x of sweep(x0, x0 + 3 * TILE)) {
      for (let press = 0; press <= 40; press++) {
        const k = kickFrom(LAB_4L_LEVEL, x, true, -1, press);
        entries++;
        if (k.kicked) kicks++;
        if (k.end.player.liana === 6) caught.push({ at: (x - FACE_RIGHT).toFixed(1), press });
        else expect(k.end.player.y).toBe(FLOOR_Y);
      }
    }
    // Measured and pinned (L-003): 645 of the 656 entries kick, 476 catch. By take-off (px from the face), the presses (slide steps) that catch,
    // first to last: from flush with the face to 38 px, steps 1 to 31 (31 of them: step 0 makes no kick); then the window closes
    // as the take-off gets further from the wall.
    const byX = new Map<string, number[]>();
    for (const c of caught) byX.set(c.at, [...(byX.get(c.at) ?? []), c.press]);
    const windows = [...byX].map(([at, presses]) => [at, presses[0], presses[presses.length - 1], presses.length]);
    expect(entries).toBe(656);
    expect(kicks).toBe(645);
    expect(caught.length).toBe(476);
    expect(windows).toEqual([
      ['6.0', 1, 31, 31], ['9.2', 1, 31, 31], ['12.4', 1, 31, 31], ['15.6', 1, 31, 31], ['18.8', 1, 31, 31], ['22.0', 1, 31, 31], ['25.2', 1, 31, 31],
      ['28.4', 1, 31, 31], ['31.6', 1, 31, 31], ['34.8', 1, 31, 31], ['38.0', 1, 31, 31], ['41.2', 0, 30, 31], ['44.4', 0, 29, 30], ['47.6', 0, 27, 28],
      ['50.8', 0, 25, 26], ['54.0', 0, 19, 20],
    ]);
  }, 120_000);

  // D5: the high ledge. Its liana is index 5; the ledge's top is y 96, 112 px over the floor.
  it('GDD-WLD-19 D5 a let-go from the ledge\'s liana stands on its top on k 15 and 17 to 30, glide on or off, and from no earlier step', () => {
    for (const [name, level] of [['glide', LAB_4L_LEVEL], ['plain', NO_GLIDE]] as const) {
      const caught = caughtOn(level, 5);
      const onTop: number[] = [];
      const again: Record<number, number[]> = {};
      for (let k = 1; k <= 59; k++) {
        const f = letGoAt(level, caught, k);
        const p = f.end.player;
        if (p.liana !== undefined) (again[p.liana] ??= []).push(k);
        else if (p.y === LEDGE_TOP) {
          expect(p.x, `${name} k ${k}`).toBeGreaterThan(FACE_LEFT);
          expect(p.x, `${name} k ${k}`).toBeLessThan(FACE_RIGHT);
          onTop.push(k);
        } else expect(p.y, `${name} k ${k}`).toBe(FLOOR_Y);
      }
      expect(onTop, name).toEqual([15, ...cols(17, 30)]);
      expect(again, name).toEqual(name === 'glide' ? { 5: cols(31, 38), 4: [58, 59] } : {});
    }
  }, 60_000);

  it('GDD-WLD-19 D5 no floor route without the lianas stands on the ledge\'s top, from the left or the right', () => {
    // Without the lianas: take-offs from 4 tiles off a face of the ledge to flush with it, standing and at a run toward it, jump held, a kick
    // pressed on each step of a slide on the face (or none), steering away from the face after the kick's lock or back at it. `tops` counts the
    // routes that end standing on a ledge of the given top row: none on the real one (row 6, y 96, 112 px over the floor), from either side; as
    // a control, the same routes do stand on a ledge three rows lower (row 9, y 144, 64 px over it), so the sweep can climb.
    const lowered: Level = {
      ...NO_LIANAS,
      world: parseTiles(LAB_4L_ROWS.map((row, r) => (r >= LAB_4L_LEDGE.row && r < 9 ? row.slice(0, LAB_4L_LEDGE.col0) + '.'.repeat(LAB_4L_LEDGE.col1 - LAB_4L_LEDGE.col0 + 1) + row.slice(LAB_4L_LEDGE.col1 + 1) : row))),
    };
    expect(tops(NO_LIANAS, LEDGE_TOP, 1)).toEqual({ routes: 3528, kicks: 2716, tops: 0 });
    expect(tops(lowered, 9 * TILE, 1).tops).toBe(352);
    expect(tops(NO_LIANAS, LEDGE_TOP, -1)).toEqual({ routes: 3528, kicks: 2716, tops: 0 });
    expect(tops(lowered, 9 * TILE, -1).tops).toBe(352);
  }, 120_000);

  it('GDD-WLD-19 D5 the way back: from the right, a back-swing let-go from the kick\'s liana stands on the ledge\'s top', () => {
    // No floor route reaches the top from the right either, so past the ledge this is the way back. From a kick catch (a run at the right face from
    // flush with it, the first press of the slide that catches), each let-go k from 2 (the catch step's jump is still held, so k 1 is no press) to 119.
    const x0 = FACE_RIGHT + HITBOX.width / 2;
    for (const [name, level, want] of [['glide', LAB_4L_LEVEL, cols(56, 89)], ['plain', NO_GLIDE, cols(58, 89)]] as const) {
      let caught: RunState | null = null;
      for (let press = 1; press <= 31 && caught === null; press++) {
        const k = kickFrom(level, x0, true, -1, press);
        if (k.end.player.liana === 6) caught = k.end;
      }
      expect(caught, name).not.toBeNull();
      // The catch step's jump is still held, so a press on the next step is none: he still hangs from the kick's liana.
      expect(caught!.player.jumpWasHeld, name).toBe(true);
      expect(stepRun(caught!, hold, level).player.liana, name).toBe(6);
      const onTop: number[] = [];
      for (let k = 2; k <= 119; k++) {
        const p = letGoAt(level, caught!, k).end.player;
        expect(p.liana, `${name} k ${k}`).toBeUndefined();
        if (p.y === LEDGE_TOP) onTop.push(k);
        else expect(p.y, `${name} k ${k}`).toBe(FLOOR_Y);
      }
      expect(onTop, name).toEqual(want);
    }
  }, 60_000);
});

describe('GDD-TEC-09 lab-4l\'s replay', () => {
  it('GDD-WLD-19 a liana\'s catch and let-go replay to the same states', () => {
    const tape = tapeOf();
    const taped = tape.record(() => {
      let r = startRun(LAB_4L_LEVEL);
      const go = (input: PlayerInput) => {
        r = tape.step(r, input, LAB_4L_LEVEL);
      };
      // From the spawn at a run to 16 px before the second station's grip, then a jump held to its catch, 9 steps hanging, a press and the let-go's flight to the floor.
      while (r.player.x < anchorX(1) - 16) go({ move: 1, jumpHeld: false });
      for (let i = 0; i < 100 && r.player.liana === undefined; i++) go({ move: 1, jumpHeld: true });
      expect(r.player.liana).toBe(1);
      for (let i = 1; i < 10; i++) go(idle);
      for (let i = 0; i < 300 && !r.player.grounded; i++) go(hold);
      expect(r.player.grounded).toBe(true);
      expect(r.lives.lives).toBe(LIVES_MAX);
    });
    const replayed = expectReplay(taped, headerFor('lab-4l', LAB_4L_LEVEL), LAB_4L_LEVEL);
    expect(replayed.firstDiff).toBe(-1);
    expect(replayed.steps).toBe(taped.inputs.length);
  });
});
