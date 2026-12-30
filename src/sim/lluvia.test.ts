import { describe, expect, it } from 'vitest';
import { fallsAt, freshLluvias, heardAt, lluviaHit, stepLluvias, strawFloor, strawsAt, tolls, type Lluvia } from './lluvia';
import { spawn, type PlayerInput, type PlayerState } from './movement';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles } from './tilemap';
import { withPools } from './water';

// GDD-WLD-30: the bell and the rain of straws: three strokes 25 steps apart, then, a beat later, 24 px of straws at 360 px/s (6 px a step).
// The hall: a roof over row 1, a floor at row 14 (y 224), a pool from row 10 (y 160) in columns 12 to 20, and a slab of rock at column 5, row 6.
const idle: PlayerInput = { move: 0, jumpHeld: false };
const POOL = { col0: 12, col1: 20, row0: 10, row1: 16 };
const GRID = parseTiles(Array.from({ length: 18 }, (_, r) => {
  if (r === 0 || r === 17) return '#'.repeat(30);
  if (r >= 10) return `${'#'.repeat(12)}.........${'#'.repeat(9)}`;
  return r === 6 ? `#....#${'.'.repeat(23)}#` : `#${'.'.repeat(28)}#`;
}));
const WORLD = withPools(GRID, [POOL]);
const ALL: Lluvia = { col0: 3, col1: 24, row0: 1, every: 300, wait: 0 };
const SWEEP: Lluvia = { ...ALL, wait: 8, every: 600 };
const level = (o: Partial<Level> = {}): Level => ({
  world: GRID,
  spawn: { x: 24, y: 160 },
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
  pools: [POOL],
  lluvias: [ALL],
  ...o,
});
const at = (x: number, y: number, o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(x, y), ...o });
/** Each step of a round on which straws are heard, and where. */
const heard = (l: Lluvia) => Array.from({ length: 600 }, (_, t) => [t, heardAt(l, t)] as const).filter(([, col]) => col !== null);

describe('GDD-WLD-30 the bell and the rain of straws', () => {
  it('GDD-WLD-30 the round waits for him, begins on the step he is under it, runs to its end without him, and begins again while he is there', () => {
    const round = (from: number, x: number) => stepLluvias([ALL], [from], at(x, 160))[0]!;
    expect(freshLluvias([ALL, SWEEP])).toEqual([0, 0]);
    expect([round(0, 47.9), round(0, 48), round(0, 399.9), round(0, 400)]).toEqual([0, 1, 1, 0]);
    expect([round(1, 20), round(299, 20), round(300, 20), round(300, 100)]).toEqual([2, 300, 0, 1]);
  });

  it('GDD-WLD-30, GDD-AUD-02 a fall all at once is heard once, a front at every sixth column to its last', () => {
    expect(heard(ALL)).toEqual([[76, 3]]);
    expect(heard(SWEEP)).toEqual([[76, 3], [124, 9], [172, 15], [220, 21]]);
  });

  it('GDD-WLD-30 the bell tolls three times, 25 steps apart, and a beat after the last the straws fall, all at once or one column after another', () => {
    expect(Array.from({ length: 300 }, (_, i) => i).filter(tolls)).toEqual([1, 26, 51]);
    expect([fallsAt(ALL, 3), fallsAt(ALL, 24)]).toEqual([76, 76]);
    expect([fallsAt(SWEEP, 3), fallsAt(SWEEP, 4), fallsAt(SWEEP, 24)]).toEqual([76, 84, 244]);
  });

  it('GDD-WLD-30 straws of 24 px fall at 6 px a step from the roof to the first rock or the water', () => {
    expect(strawsAt(ALL, 9, 75, WORLD)).toBeNull();
    expect(strawsAt(ALL, 9, 76, WORLD)).toEqual({ y0: 16, y1: 22 });
    expect(strawsAt(ALL, 9, 80, WORLD)).toEqual({ y0: 22, y1: 46 });
    expect([strawFloor(ALL, 9, WORLD), strawFloor(ALL, 5, WORLD), strawFloor(ALL, 15, WORLD)]).toEqual([160, 96, 160]);
    // The tips reach y 160 after 24 steps, the tails after 28.
    expect(strawsAt(ALL, 9, 102, WORLD)).toEqual({ y0: 154, y1: 160 });
    expect(strawsAt(ALL, 9, 103, WORLD)).toBeNull();
    expect([strawsAt(ALL, 2, 90, WORLD), strawsAt(ALL, 25, 90, WORLD), strawsAt(ALL, 9, 0, WORLD)]).toEqual([null, null, null]);
  });

  it('GDD-WLD-30 they hurt whoever they fall on, not who is under rock or under water', () => {
    const hits = (p: PlayerState, l = ALL) => Array.from({ length: 300 }, (_, t) => t).filter((t) => lluviaHit([l], [t], p, WORLD) !== undefined);
    // Standing on the floor at y 160 his hurtbox is y 129 to 159: the tips meet it on the 19th step (y 130).
    expect(hits(at(150, 160))[0]).toBe(76 + 18);
    expect(hits(at(150, 160)).length).toBe(9);
    // Under the slab, his box inside its column.
    expect(hits(at(88, 160))).toEqual([]);
    // Afloat his hat is out of the water; a hair of it under and he is safe.
    expect(hits(at(250, 176, { swimming: true })).length).toBeGreaterThan(0);
    expect(hits(at(250, 191, { swimming: true }))).toEqual([]);
    // One column after another: 8 steps later a column.
    expect(hits(at(152, 160), SWEEP)[0]).toBe(76 + 18 + 6 * 8);
    expect(lluviaHit([ALL], [95], at(150, 160), WORLD)).toBe(152);
  });
});

const play = (from: RunState, n: number, where: Level, input: PlayerInput = idle): RunState[] => {
  const runs: RunState[] = [];
  for (let i = 0, run = from; i < n; i++) runs.push((run = stepRun(run, input, where)));
  return runs;
};

describe('GDD-WLD-30 the rain in a run', () => {
  it('GDD-WLD-30, GDD-CMB-03 it costs a life in Base and the taco else, nothing while he is invulnerable; afterwards the round starts from nothing', () => {
    const where = level();
    const under: RunState = { ...startRun(where), player: at(150, 160) };
    const runs = play(under, 110, where);
    const lost = runs.findIndex((r) => r.phase === 'respawning');
    expect(lost).toBe(76 + 18 - 1);
    expect(runs[lost]!.lives.lives).toBe(6);
    expect(play({ ...under, power: 'taco' }, 110, where).at(-1)).toMatchObject({ phase: 'playing', power: 'base' });
    expect(play({ ...under, invulnerable: 200 }, 110, where).every((r) => r.phase === 'playing')).toBe(true);
    const back = play({ ...runs[lost]!, wait: 1 }, 2, where).find((r) => r.phase === 'playing')!;
    expect(back.lluvias).toEqual([0]);
  });

  it('GDD-WLD-30 a level without it has none of its keys', () => {
    const { lluvias: _l, ...rest } = level();
    expect(Object.keys(play(startRun(rest), 3, rest).at(-1)!)).not.toContain('lluvias');
  });
});
