import { describe, expect, it } from 'vitest';
import { crackLajas, withLajas, type Laja } from './laja';
import { overDryGround, spawn, type Abilities, type PlayerInput, type PlayerState } from './movement';
import { restartRun, resumeRun, startRun, stepRun, type Level, type RunState } from './run';
import type { SavedRun } from './save';
import { parseTiles } from './tilemap';

// GDD-WLD-25: the lajas. The expected numbers are the GDD's: solid like ground for everything but a dive, which breaks the whole crust and
// goes on at its 480 px/s (8 px a step); with a foot over the ground beside it he lands there, and it breaks all the same.
const ABIL: Abilities = { glide: true, wallCling: true, dive: true };
const idle: PlayerInput = { move: 0, jumpHeld: false };
const right: PlayerInput = { move: 1, jumpHeld: false };
const hold: PlayerInput = { move: 0, jumpHeld: true };

/** A crust over columns 30 to 34 of the floor row 12 (top y 192): x 480 to 560. */
const CRUST: Laja = { col0: 30, col1: 34, row: 12 };
/** 40 x 20 tiles: the floor row 12 with the crust's columns empty (and `open` solid in it), and another floor from row 18. */
const grid = (lajas: readonly Laja[] = [CRUST], solid: readonly (readonly [number, number])[] = []) =>
  parseTiles(
    Array.from({ length: 20 }, (_, r) =>
      Array.from({ length: 40 }, (_cell, c) => (r >= 18 || (r === 12 && !lajas.some((l) => l.row === 12 && c >= l.col0 && c <= l.col1)) || solid.some(([x, y]) => x === c && y === r) ? '#' : '.')).join(''),
    ),
  );

const level = (o: Partial<Level> = {}): Level => ({
  world: grid(),
  spawn: { x: 28 * 16 + 8, y: 192 },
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
  abilities: ABIL,
  lajas: [CRUST],
  ...o,
});

/** In the drop of a dive, 4 px over the crust's top: the next step (8 px) lands. */
const diver = (x = 520, o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(x, 188), grounded: false, coyote: 0, airSteps: 6, dive: 5, vy: 480, ...o });
const inAir = (o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(520, 100), grounded: false, coyote: 0, ...o });

function runs(run: RunState, inputs: readonly PlayerInput[], at: Level): RunState[] {
  return inputs.map((input) => (run = stepRun(run, input, at)));
}
const times = (n: number, input: PlayerInput): PlayerInput[] => Array.from({ length: n }, () => input);
/** The first step of a run of `at` with Poncho as `player`. */
const first = (player: PlayerState, at: Level = level(), o: Partial<RunState> = {}): RunState => stepRun({ ...startRun(at), ...o, player }, idle, at);
const last = (states: readonly RunState[]): RunState => states[states.length - 1]!;
/** Steps of `at` from `run` until the run is in `phase`. */
function until(run: RunState, phase: RunState['phase'], at: Level, input: PlayerInput = idle): RunState {
  for (let i = 0; i < 400 && run.phase !== phase; i++) run = stepRun(run, input, at);
  expect(run.phase).toBe(phase);
  return run;
}

describe('GDD-WLD-25 lajas: a floor', () => {
  it('GDD-WLD-25 a whole crust is solid and a crust, a broken one is neither', () => {
    const world = grid();
    const whole = withLajas(world, [CRUST], [false]);
    for (const col of [30, 32, 34]) {
      expect(whole.solidTile(col, 12)).toBe(true);
      expect(whole.crustAt!(col, 12)).toBe(true);
    }
    expect(whole.crustAt!(29, 12)).toBe(false);
    expect(whole.crustAt!(35, 12)).toBe(false);
    expect(whole.crustAt!(32, 11)).toBe(false);
    expect(whole.solidTile(32, 11)).toBe(false);
    expect(whole.solidTile(0, 18)).toBe(true);
    const gone = withLajas(world, [CRUST], [true]);
    expect(gone.solidTile(32, 12)).toBe(false);
    expect(gone.crustAt!(32, 12)).toBe(false);
    expect(withLajas(world, [], [])).toBe(world);
  });

  it('GDD-WLD-25 a crust is no dry ground', () => {
    expect(overDryGround(withLajas(grid(), [CRUST], [false]), 520, 180)).toBe(false);
  });

  it('GDD-WLD-25 walking over it does not break it', () => {
    const at = level();
    const states = runs(startRun(at), times(60, right), at);
    expect(last(states).player.x).toBeGreaterThan(560);
    for (const r of states) {
      expect(r.player).toMatchObject({ grounded: true, y: 192 });
      expect(r.lajasBroken).toEqual([false]);
    }
  });

  it('GDD-WLD-25 landing on it from a fall does not break it', () => {
    const at = level();
    const states = runs({ ...startRun(at), player: inAir() }, times(60, idle), at);
    expect(last(states).player).toMatchObject({ grounded: true, y: 192 });
    expect(last(states).lajasBroken).toEqual([false]);
  });

  it('GDD-WLD-25 a stomp and the landing of its bounce do not break it', () => {
    const at = level({ enemies: [{ x: 520, y: 192 }] });
    const states = runs({ ...startRun(at), player: inAir({ y: 150, vy: 300 }) }, times(90, idle), at);
    expect(states.some((r) => r.stomped)).toBe(true);
    expect(last(states).player).toMatchObject({ grounded: true, y: 192 });
    expect(last(states).lajasBroken).toEqual([false]);
  });
});

describe('GDD-WLD-25 lajas: the dive', () => {
  it('GDD-WLD-25 a dive breaks it and goes on at 480 px/s, its count going on', () => {
    const at = level();
    const hit = first(diver(), at);
    expect(hit.lajasBroken).toEqual([true]);
    expect(hit.player).toMatchObject({ grounded: false, y: 192, vy: 480, dive: 6 });
    expect(hit.player).not.toHaveProperty('thud');
    expect(stepRun(hit, idle, at).player).toMatchObject({ y: 200, vy: 480, dive: 7 });
  });

  it('GDD-WLD-25 a dive from a tap high over it breaks it', () => {
    const at = level();
    const states = runs({ ...startRun(at), player: inAir({ airSteps: 6 }) }, [hold, ...times(60, idle)], at);
    expect(last(states).lajasBroken).toEqual([true]);
    expect(last(states).player).toMatchObject({ grounded: true, y: 288 });
  });

  it('GDD-WLD-25 with a foot over the ground beside it he lands there, and it breaks all the same', () => {
    // His box is 12 px wide: over columns 29 and 30 at x 476, over 34 and 35 at x 564.
    for (const x of [476, 564]) {
      const r = first(diver(x));
      expect(r.lajasBroken, `x ${x}`).toEqual([true]);
      expect(r.player).toMatchObject({ grounded: true, y: 192, vy: 0, thud: true });
      expect(r.player).not.toHaveProperty('dive');
    }
  });

  it('GDD-WLD-25 a dive beside it leaves it whole', () => {
    // Column 29 alone at x 474, column 35 alone at x 566.
    for (const x of [474, 566]) {
      const r = first(diver(x));
      expect(r.lajasBroken, `x ${x}`).toEqual([false]);
      expect(r.player).toMatchObject({ grounded: true, thud: true });
    }
  });

  it('GDD-WLD-25 landing where a crust already broke changes nothing', () => {
    const flags = [true];
    const stepped: PlayerState = { ...spawn(476, 192), thud: true };
    const out = crackLajas(diver(476), stepped, grid(), [CRUST], flags);
    expect(out.player).toBe(stepped);
    expect(out.broken).toBe(flags);
  });

  it('GDD-WLD-25 only the crust he comes down on breaks', () => {
    const two = [{ col0: 30, col1: 31, row: 12 }, { col0: 33, col1: 34, row: 12 }];
    const side = level({ world: grid(two), lajas: two });
    expect(first(diver(496), side).lajasBroken).toEqual([true, false]);
    expect(first(diver(544), side).lajasBroken).toEqual([false, true]);
    // One under the other: the lower one is whole until he comes down on it.
    const deeper = [CRUST, { col0: 30, col1: 34, row: 15 }];
    const stacked = level({ world: grid(deeper), lajas: deeper });
    const hit = first(diver(), stacked);
    expect(hit.lajasBroken).toEqual([true, false]);
    expect(last(runs(hit, times(10, idle), stacked)).lajasBroken).toEqual([true, true]);
  });

  it('GDD-WLD-25 it counts as a landing for the side he kicked off', () => {
    for (const x of [520, 476]) {
      const r = first(diver(x, { kickedSide: -1 }));
      expect(r.lajasBroken).toEqual([true]);
      expect(r.player).not.toHaveProperty('kickedSide');
    }
  });

  it('GDD-WLD-25 a dive straight through it into water splashes', () => {
    const at = level({ pools: [{ col0: 30, col1: 34, row0: 14, row1: 17 }] });
    const states = runs({ ...startRun(at), player: diver() }, times(10, idle), at);
    const splash = states.find((r) => r.player.water === 'splash')!;
    expect(splash.player.swimming).toBe(true);
    expect(splash.player).not.toHaveProperty('dive');
    expect(splash.lajasBroken).toEqual([true]);
    for (const r of states) expect(r.player).not.toHaveProperty('thud');
  });
});

/** A crust broken, then Poncho far below the level. */
function lost(at: Level, lives?: number): RunState {
  const hit = first(diver(), at);
  expect(hit.lajasBroken).toEqual([true]);
  const out = stepRun({ ...hit, ...(lives ? { lives: { ...hit.lives, lives } } : {}), player: inAir({ y: 1000 }) }, idle, at);
  expect(out.phase).toBe('respawning');
  return out;
}

describe('GDD-WLD-25 lajas: stays broken', () => {
  it('GDD-WLD-25 it stays broken through a lost life', () => {
    const at = level();
    const back = until(lost(at), 'playing', at);
    expect(back.lives.lives).toBe(6);
    expect(back.lajasBroken).toEqual([true]);
  });

  it('GDD-WLD-25 it stays broken when the life is lost to a hit on the breaking step', () => {
    const at = level({ spikes: [{ col: 32, row: 11 }] });
    const hit = first(diver(), at);
    expect(hit.phase).toBe('respawning');
    expect(hit.lajasBroken).toEqual([true]);
    expect(until(hit, 'playing', at).lajasBroken).toEqual([true]);
  });

  it('GDD-WLD-25 it stays broken when he is crushed on the breaking step', () => {
    // A tile at column 30, row 10, left of him, and a block that comes at him from the right.
    const at = level({ world: grid([CRUST], [[30, 10]]), blocks: [{ x0: 508, y0: 160, x1: 400, y1: 160, w: 16, h: 16 }] });
    const hit = first(diver(502), at);
    expect(hit.phase).toBe('respawning');
    expect(hit.lajasBroken).toEqual([true]);
  });

  it('GDD-WLD-25 it is whole again after the restart that follows the last life', () => {
    const at = level();
    const over = until(lost(at, 1), 'gameover', at);
    expect(over.lajasBroken).toEqual([true]);
    const screen = runs(over, times(61, idle), at);
    const restart = stepRun(last(screen), hold, at);
    expect(restart.phase).toBe('respawning');
    expect(until(restart, 'playing', at).lajasBroken).toEqual([false]);
  });

  it('GDD-WLD-25 every crust is whole in a run started, gone on with or restarted', () => {
    const at = level({ ofrendas: [{ id: 'o', x: 56, y: 192 }] });
    const saved: SavedRun = { level: 'x', checkpoint: 0, lives: 5, livesIn: 7, used: [], hilos: [], clock: 0 };
    expect(startRun(at).lajasBroken).toEqual([false]);
    expect(resumeRun(at, saved).lajasBroken).toEqual([false]);
    expect(restartRun(at).lajasBroken).toEqual([false]);
  });

  it('GDD-WLD-25 a level without crusts keeps no flags', () => {
    const { lajas: _lajas, ...plain } = level();
    const states = runs({ ...startRun(plain), player: diver(476) }, times(3, idle), plain);
    for (const r of [startRun(plain), ...states]) expect(Object.keys(r)).not.toContain('lajasBroken');
    const out = stepRun({ ...last(states), player: inAir({ y: 1000 }) }, idle, plain);
    expect(Object.keys(until(out, 'playing', plain))).not.toContain('lajasBroken');
  });
});
