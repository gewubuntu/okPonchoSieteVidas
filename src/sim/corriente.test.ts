import { describe, expect, it } from 'vitest';
import { CORRIENTE, CRUMBLE, STEP, TILE } from '../config/tuning';
import { takenByAir, withCorrientes, type Corriente } from './corriente';
import { withCrumbles, type Crumble, type CrumbleState } from './crumble';
import { spawn, step, type Abilities, type PlayerInput, type PlayerState, type World } from './movement';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles, type TileGrid } from './tilemap';

const GLIDES: Abilities = { glide: true };
const BOTH: Abilities = { glide: true, wallCling: true };
const idle: PlayerInput = { move: 0, jumpHeld: false };
const hold: PlayerInput = { move: 0, jumpHeld: true };
/** No tile anywhere, and air that lifts where `up` says. */
const air = (up: (x: number, y: number) => boolean): World => ({ solidTile: () => false, updraftAt: up });
const everywhere = air(() => true);
const nowhere = air(() => false);
/** In the air with the poncho open, falling at `vy`, jump long held. */
const open = (vy: number): PlayerState => ({ ...spawn(8, 0), y: 0, vy, grounded: false, jumpWasHeld: true, jumpHeldSteps: 20, gliding: true });
/** Does a shut poncho at `vy`, jump long held, open in the lift on this step? */
const opens = (vy: number) => step({ ...open(vy), gliding: false }, hold, everywhere, GLIDES).gliding;
/** The state after each of `steps` steps: `at[k - 1]` is step k. */
const trace = (s: PlayerState, input: PlayerInput, world: World, steps: number, abilities = GLIDES): PlayerState[] => {
  const at: PlayerState[] = [];
  for (let i = 0; i < steps; i++) {
    s = step(s, input, world, abilities);
    at.push(s);
  }
  return at;
};

/** How many steps of the lift until an open poncho falling at `vy` rises at full speed. */
const stepsTo = (vy: number): number => trace(open(vy), hold, everywhere, 20).findIndex((s) => s.vy <= -120 + 1e-9) + 1;

/** A grid of `w` x `h` tiles, solid where `at` says. */
const grid = (w: number, h: number, at: (col: number, row: number) => boolean): TileGrid =>
  parseTiles(Array.from({ length: h }, (_, row) => Array.from({ length: w }, (__, col) => (at(col, row) ? '#' : '.')).join('')));
/** A corriente from x 32 to 80 and y 48 to 144. */
const column: Corriente = { col0: 2, col1: 4, row0: 3, row1: 8 };
const openGrid = grid(12, 20, () => false);
const alone = withCorrientes(openGrid, [column]);
/** The speed after a step of a glide falling at 70 px/s with his feet at (x, y): under 70 in the lift, 70 out of it. */
const vyAt = (x: number, y: number): number => step({ ...open(70), x, y }, hold, alone, GLIDES).vy;
/** With one solid tile at (3, `row`). */
const stoneAt = (row: number) => withCorrientes(grid(12, 20, (c, r) => c === 3 && r === row), [column]);
/** Is there air at (x, y) over a stone at (3, `row`)? */
const upOver = (row: number, x: number, y: number): boolean => stoneAt(row).updraftAt!(x, y);

// A hall 12 wide with a floor at row 20 and a corriente over columns 3 to 8, rows 4 to 19.
const hallAir: Corriente = { col0: 3, col1: 8, row0: 4, row1: 19 };
const hall = grid(12, 21, (_, r) => r === 20);
const roofed = grid(12, 21, (_, r) => r === 20 || r <= 3);
const standing = spawn(6 * TILE, 20 * TILE);
const windyHall = withCorrientes(hall, [hallAir]);

describe('GDD-WLD-20 corrientes: the lift', () => {
  it('GDD-WLD-20 the numbers', () => {
    expect(CORRIENTE.lift).toBe(120);
    expect(CORRIENTE.accel).toBe(760);
  });

  it('GDD-WLD-20 a fall at any speed is caught at the glide\'s 70 px/s, and 15 steps later he rises at 120 px/s, no faster', () => {
    const at = trace({ ...open(360), gliding: false, jumpHeldSteps: 6 }, hold, everywhere, 30);
    expect(at[0]!.gliding).toBe(true);
    expect(at[0]!.vy).toBeCloseTo(70 - 760 * STEP);
    expect(at[14]!.vy).toBeCloseTo(-120, 9);
    expect(at[29]!.vy).toBe(-120);
    for (let k = 15; k < 30; k++) expect(at[k - 1]!.y - at[k]!.y, `step ${k + 1}`).toBeCloseTo(2);
  });

  it('GDD-WLD-20 from a slower fall he is at full speed sooner', () => {
    expect([stepsTo(70), stepsTo(40), stepsTo(10)]).toEqual([15, 13, 11]);
  });

  it('GDD-WLD-20 opened as he still rises slowly at a jump\'s top he is never pushed down', () => {
    const s = step({ ...open(-5), gliding: false }, hold, everywhere, GLIDES);
    expect(s.gliding).toBe(true);
    expect(s.vy).toBeCloseTo(-5 - 760 * STEP);
  });

  it('GDD-WLD-20 it opens only in a fall, not at no speed up or down', () => {
    // A rise of 12.5 px/s is a standstill after the step's gravity.
    expect([opens(-12), opens(-12.5), opens(-13)]).toEqual([true, false, false]);
  });

  it('GDD-WLD-20 shut he moves in it exactly as outside', () => {
    const falling: PlayerState = { ...spawn(8, 0), y: 0, grounded: false };
    const fall = trace(falling, idle, nowhere, 40);
    expect(fall[39]!.vy).toBeGreaterThan(70);
    expect(trace(falling, idle, everywhere, 40)).toEqual(fall);
    expect(trace(falling, hold, everywhere, 6)).toEqual(trace(falling, hold, nowhere, 6));
  });

  it('GDD-WLD-20 only with the glide', () => {
    const s = step(open(100), hold, everywhere, {});
    expect(s.gliding).toBe(false);
    expect(s).toEqual(step(open(100), hold, nowhere, {}));
  });

  it('GDD-WLD-20 it holds the middle of his body box: the left and top edges in, the right and bottom ones out', () => {
    for (const [x, y] of [[32, 64], [79.9, 64], [40, 159.9]] as const) expect(vyAt(x, y), `${x},${y}`).toBeLessThan(70);
    for (const [x, y] of [[31.9, 64], [80, 64], [40, 63.9], [40, 160]] as const) expect(vyAt(x, y), `${x},${y}`).toBe(70);
  });

  it('GDD-WLD-20 a level with none has no air at all', () => {
    expect(withCorrientes(openGrid, [])).toBe(openGrid);
  });

  it('GDD-WLD-20 stone stops the air: it rises to the lowest solid tile over the vent, in that column of tiles only', () => {
    expect(upOver(6, 50, 50)).toBe(false); // over the stone
    expect(upOver(6, 50, 100)).toBe(false); // the stone itself
    expect(upOver(6, 50, 112)).toBe(true); // under it
    expect(upOver(6, 40, 50)).toBe(true); // the column beside it
    expect(upOver(6, 66, 50)).toBe(true);
    expect(upOver(8, 50, 143)).toBe(false); // a stone in the lowest row
    expect(upOver(9, 50, 143)).toBe(true); // the vent's stone under it stops nothing
  });

  it('GDD-WLD-20 from the vent he jumps first, then the lift takes him', () => {
    const at = trace(standing, hold, windyHall, 200);
    const plain = trace(standing, hold, hall, 200);
    const first = at.findIndex((s) => s.gliding);
    expect(first).toBeGreaterThan(0);
    expect(at.slice(0, first)).toEqual(plain.slice(0, first));
    expect(20 * TILE - at[first]!.y).toBeGreaterThanOrEqual(50);
    // He rises to the column's top, his middle at its edge, without touching the floor again.
    const top = at.findIndex((s) => s.y - 16 < 4 * TILE);
    expect(top).toBeGreaterThan(first);
    expect(at.slice(0, top).some((s) => s.grounded)).toBe(false);
  });

  it('GDD-WLD-20 he hovers at the top for as long as jump is held', () => {
    // On from the climb, for 600 steps: over the last 300 he is always gliding, about the top edge, now over it and now under it.
    const climbed = trace(standing, hold, windyHall, 200)[199]!;
    const last = trace(climbed, hold, windyHall, 600).slice(300);
    expect(last.every((s) => s.gliding)).toBe(true);
    const middles = last.map((s) => s.y - 16);
    expect(Math.max(...middles.map((m) => Math.abs(m - 4 * TILE)))).toBeLessThanOrEqual(6);
    expect(middles.some((m) => m < 4 * TILE)).toBe(true);
    expect(middles.some((m) => m > 4 * TILE)).toBe(true);
  });

  it('GDD-WLD-20 once open the poncho stays open as he rises out of the top, and only in a level with corrientes', () => {
    const over = step(open(-120), hold, nowhere, GLIDES);
    expect(over.gliding).toBe(true);
    expect(over.vy).toBeCloseTo(-95);
    const plain = step(open(-120), hold, { solidTile: () => false }, GLIDES);
    expect(plain.gliding).toBe(false);
    expect(plain.vy).toBeCloseTo(-95);
  });

  it('GDD-WLD-20 letting go in the lift cuts the rise, and he falls three steps later', () => {
    const at = trace(open(-120), idle, everywhere, 3);
    expect(at[0]!.vy).toBeCloseTo(-23);
    expect(at[1]!.vy).toBeCloseTo(-10.5);
    expect(at[2]!.vy).toBeCloseTo(2);
    expect(at.map((s) => s.gliding)).toEqual([false, false, false]);
  });

  it('GDD-WLD-20 his claws are the brake: leaning on a wall with jump let go he clings three steps later, and the cling wins over the lift', () => {
    // Flush against a wall on his right.
    const wall: World = { solidTile: (tx) => tx >= 1, updraftAt: () => true };
    const at = trace({ ...open(-120), x: 10 }, { move: 1, jumpHeld: false }, wall, 3, BOTH);
    expect(at.map((s) => s.clinging)).toEqual([false, false, true]);
    const s = step({ ...open(57), x: 10 }, { move: 1, jumpHeld: true }, wall, BOTH);
    expect(s.clinging).toBe(true);
    expect(s.gliding).toBe(false);
    expect(s.vy).toBe(60);
  });

  it("GDD-WLD-20 the lock after a stomp's bounce holds in it", () => {
    const at = trace({ ...open(50), gliding: false, glideLock: 3 }, hold, everywhere, 3);
    expect(at.map((s) => s.gliding)).toEqual([false, false, true]);
    expect(at[2]!.vy).toBeCloseTo(70 - 760 * STEP);
  });

  it('GDD-WLD-20 rising he never clings: the lift carries him up a wall he leans on, and at its top he clings and slides down with jump still held', () => {
    // The wall is the grid's right edge, at x 192, beside a corriente 8 tiles tall.
    const walled = withCorrientes(hall, [{ col0: 8, col1: 11, row0: 12, row1: 19 }]);
    const at = trace({ ...open(-120), x: 186, y: 19 * TILE }, { move: 1, jumpHeld: true }, walled, 400, BOTH);
    const grip = at.findIndex((s) => s.clinging);
    expect(at[grip]!.y - 16).toBeLessThan(12 * TILE);
    expect(at.slice(grip).every((s) => s.clinging || s.grounded)).toBe(true);
    expect(at[399]!.y).toBe(20 * TILE);
    // So too under a ceiling.
    const under = trace({ ...open(-120), x: 186, y: 19 * TILE }, { move: 1, jumpHeld: true }, withCorrientes(roofed, [{ col0: 8, col1: 11, row0: 4, row1: 19 }]), 400, BOTH);
    expect(under.some((t) => t.clinging && t.y < 7 * TILE)).toBe(true);
    expect(under[399]!.y).toBe(20 * TILE);
    // Steering off the wall opens the poncho again.
    const off = trace(at[grip + 30]!, { move: -1, jumpHeld: true }, walled, 20, BOTH);
    expect(off[0]!.gliding).toBe(true);
    expect(off[19]!.vy).toBe(-120);
  });

  it('GDD-WLD-20 a bounce that throws him up in it is a rise first', () => {
    const s = step({ ...open(-260), gliding: false }, hold, everywhere, GLIDES);
    expect(s.gliding).toBe(false);
    expect(s.vy).toBeCloseTo(-235);
  });

  it('GDD-WLD-20 a ceiling stops him, and he stays against it', () => {
    const last = trace(standing, hold, withCorrientes(roofed, [hallAir]), 400).slice(300);
    expect(last.every((s) => s.gliding)).toBe(true);
    expect([...new Set(last.map((s) => s.y))]).toEqual([4 * TILE + 32]);
  });
});

// The breathing floor: a shaft at columns 14 to 17 with loose stones over it at row 20, its vent floor at row 28, and a terrace from column 20
// on with its top at row 9. A corriente fills the shaft up to row 7.
const SHAFT = [14, 15, 16, 17];
const stones: Crumble[] = SHAFT.map((col) => ({ col, row: 20 }));
const breathing = (holes: readonly string[] = []) =>
  grid(34, 30, (c, r) => !holes.includes(`${c},${r}`) && ((r >= 20 && !(r <= 27 && SHAFT.includes(c))) || (r >= 9 && r < 20 && c >= 20) || (r < 20 && c === 0)));
const breathingLevel: Level = {
  world: breathing(),
  spawn: { x: 10.5 * TILE, y: 20 * TILE },
  ofrendas: [],
  spikes: [],
  crumbles: stones,
  springs: [],
  platforms: [],
  tacos: [],
  pinatas: [],
  doors: [],
  keys: [],
  fragiles: [],
  enemies: [],
  corrientes: [{ col0: 14, col1: 17, row0: 7, row1: 27 }],
  crumblesReturn: true,
  crumblesByGrip: true,
  abilities: BOTH,
};
const walk: PlayerInput = { move: 1, jumpHeld: false };
/** Runs until `done` holds, at most `most` steps, and fails if it never does. */
const until = (r: RunState, level: Level, input: (r: RunState) => PlayerInput, done: (r: RunState) => boolean, most: number): RunState => {
  for (let i = 0; i < most && !done(r); i++) r = stepRun(r, input(r), level);
  expect(done(r)).toBe(true);
  return r;
};
/** Jump held, and right from the step his feet are first over row 8.3. */
const soar = (): ((r: RunState) => PlayerInput) => {
  let right = false;
  return (r) => {
    right ||= r.player.y < 8.3 * TILE;
    return { move: right ? 1 : 0, jumpHeld: true };
  };
};
const onTerrace = (r: RunState) => r.player.grounded && r.player.y === 9 * TILE;
/** Is there air just over the shaft's stones in each of its columns, as the stones are in `r`? */
const airOver = (r: RunState): boolean[] => {
  const world = withCorrientes(withCrumbles(breathingLevel.world, stones, r.crumbles), breathingLevel.corrientes!);
  return SHAFT.map((col) => world.updraftAt!((col + 0.5) * TILE, 19.5 * TILE));
};

describe('GDD-WLD-20 corrientes in a run: loose stones', () => {
  it('GDD-WLD-20 the breathing floor: the stones cork the air, and when they fall it takes him to the terrace', () => {
    expect(airOver(startRun(breathingLevel))).toEqual([false, false, false, false]);
    // He walks over all four stones, since only the ones he stands on fall, and stops on the last, his middle near x = 17.5 tiles.
    let r = until(startRun(breathingLevel), breathingLevel, () => walk, (s) => s.player.x >= 17 * TILE, 100);
    r = until(r, breathingLevel, () => idle, (s) => s.player.vx === 0, 20);
    expect(r.player).toMatchObject({ grounded: true, y: 20 * TILE });
    expect(Math.floor(r.player.x / TILE)).toBe(17);
    expect(airOver(r)[3]).toBe(false);
    const fell = until(r, breathingLevel, () => idle, (s) => s.crumbles.every((c) => c.phase === 'gone') && !s.player.grounded, 90);
    expect(airOver(fell)).toEqual([true, true, true, true]);
    for (const k of [0, 6, 12, 18, 24, 30, 45]) {
      let s = fell;
      for (let i = 0; i < k; i++) s = stepRun(s, idle, breathingLevel);
      s = until(s, breathingLevel, soar(), onTerrace, 600);
      expect(s.phase, `k ${k}`).toBe('playing');
      expect(s.lives.lives, `k ${k}`).toBe(7);
    }
    const floor = until(fell, breathingLevel, () => idle, (s) => s.player.grounded, 300);
    expect(floor.player.y).toBe(28 * TILE);
    expect(floor.lives.lives).toBe(7);
    const up = until(floor, breathingLevel, soar(), onTerrace, 600);
    expect(up.phase).toBe('playing');
    expect(up.lives.lives).toBe(7);
  });

  it('GDD-WLD-20 a loose stone that fell in a corriente stays out until a life is lost, one outside it comes back after 2 s', () => {
    const level: Level = { ...breathingLevel, world: breathing(['25,9']), crumbles: [...stones, { col: 25, row: 9 }] };
    const gone: CrumbleState = { phase: 'gone', steps: CRUMBLE.returnSteps };
    const start = startRun(level);
    // The floor has gone, and he is on the vent floor.
    let r: RunState = { ...start, player: spawn(15.5 * TILE, 28 * TILE), crumbles: level.crumbles.map(() => gone) };
    const at: RunState[] = [];
    for (let i = 0; i < 130; i++) {
      r = stepRun(r, idle, level);
      at.push(r);
    }
    expect(CRUMBLE.returnSteps).toBe(120);
    expect(r.crumbles.slice(0, 4).map((c) => c.phase)).toEqual(['gone', 'gone', 'gone', 'gone']);
    expect(at[118]!.crumbles[4]!.phase).toBe('gone');
    expect(at[119]!.crumbles[4]!.phase).toBe('idle');
  });
});

describe('GDD-AUD-02 when rising air takes his open poncho', () => {
  const level = { crumbles: stones, corrientes: breathingLevel.corrientes! };
  const start = startRun(breathingLevel);
  const gone: RunState['crumbles'] = stones.map(() => ({ phase: 'gone', steps: 0 }));
  /** His body box's middle at column `col`, row `row`, the poncho open or not. */
  const flying = (col: number, row: number, gliding = true, crumbles = gone): RunState => ({ ...start, crumbles, player: { ...start.player, x: col * TILE, y: (row + 1) * TILE, grounded: false, gliding } });
  const c = level.corrientes[0]!;
  const mid = (c.col0 + c.col1 + 1) / 2;

  it('GDD-AUD-02 on the step he opens it in the air, or comes into it with it open, and not again while he is on it', () => {
    expect(takenByAir(level, flying(mid, 24, false), flying(mid, 24))).toBe(true);
    expect(takenByAir(level, flying(c.col0 - 0.1, 24), flying(c.col0 + 0.1, 24))).toBe(true);
    expect(takenByAir(level, flying(mid, 24), flying(mid, 23.9))).toBe(false);
    expect(takenByAir(level, flying(mid, 24), flying(mid, 24, false))).toBe(false);
    expect(takenByAir({}, flying(mid, 24, false), flying(mid, 24))).toBe(false);
  });

  it('GDD-AUD-02 hovering over its top is the same ride, up to 3 tiles over it', () => {
    expect(takenByAir(level, flying(mid, c.row0 - 1), flying(mid, c.row0 + 0.5))).toBe(false);
    expect(takenByAir(level, flying(mid, c.row0 - 3.5), flying(mid, c.row0 - 2.5))).toBe(true);
  });

  it('GDD-AUD-02 not over a loose stone that corks it', () => {
    const row = stones[0]!.row;
    for (const s of stones) expect(takenByAir(level, flying(s.col + 0.5, row - 2, false, start.crumbles), flying(s.col + 0.5, row - 2, true, start.crumbles))).toBe(false);
    expect(takenByAir(level, flying(stones[0]!.col + 0.5, row + 2, false, start.crumbles), flying(stones[0]!.col + 0.5, row + 2, true, start.crumbles))).toBe(true);
  });
});
