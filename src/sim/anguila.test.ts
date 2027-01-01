import { describe, expect, it } from 'vitest';
import { anguilaBox, freshAnguilas, stepAnguilas, type Anguila, type AnguilaState } from './anguila';
import { withLajas, type Laja } from './laja';
import { spawn, type PlayerInput, type PlayerState } from './movement';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles } from './tilemap';
import { withPools } from './water';

// GDD-ENM-06: the Anguila. The numbers are the GDD's: 60 px/s (1 px a step), 30 steps of standing still, 30 of whirling mist, a strike 4 tiles
// high for 12 steps, 90 to settle, 180 gone. The room is 5-3's bait: a cloud at y 160, 4 tiles under the surface, and over its middle a block of
// rock with a crust in its shaft (columns 15 to 17) 3 tiles over the cloud.
const idle: PlayerInput = { move: 0, jumpHeld: false };
const POOL = { col0: 5, col1: 25, row0: 6, row1: 16 };
const SALT = { ...POOL, row0: 10 };
const CRUST: Laja = { col0: 15, col1: 17, row: 6 };
const HER: Anguila = { x: 120, y: 160 };
const GRID = parseTiles(Array.from({ length: 19 }, (_, r) => (r === 0 || r > 16 ? '#'.repeat(30) : `#####${'.'.repeat(8)}${r >= 4 && r <= 6 ? '##...##' : '.......'}${'.'.repeat(6)}####`)));
const level = (o: Partial<Level> = {}): Level => ({
  world: GRID,
  spawn: { x: 200, y: 96 },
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
  salts: [SALT],
  lajas: [CRUST],
  anguilas: [HER],
  ...o,
});
const inWater = (x: number, y: number, o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(x, y), grounded: false, coyote: 0, swimming: true, ...o });
/** At rest on the cloud: the middle of his box on it. */
const resting = (x: number, o: Partial<PlayerState> = {}): PlayerState => inWater(x, 176, o);
const world = (broken = false) => withLajas(withPools(GRID, [POOL], [], [], [SALT]), [CRUST], [broken]);
const HOME = freshAnguilas([HER])[0]!;
/** Her states over the steps of `players`, and the step a crust broke. */
function over(players: readonly PlayerState[], from: AnguilaState = HOME): { states: AnguilaState[]; brokeAt: number; hits: number[] } {
  const states: AnguilaState[] = [];
  const hits: number[] = [];
  let broken: readonly boolean[] = [false];
  let brokeAt = -1;
  let s = from;
  players.forEach((p, i) => {
    const r = stepAnguilas([HER], [s], broken, p, [CRUST], world(broken[0]));
    s = r.anguilas[0]!;
    if (r.lajasBroken[0] && !broken[0]) brokeAt = i;
    broken = r.lajasBroken;
    if (r.hit !== undefined) hits.push(i);
    states.push(s);
  });
  return { states, brokeAt, hits };
}
const still = (n: number, x: number): PlayerState[] => Array.from({ length: n }, () => resting(x));
/** On his way down through the cloud. */
const dive = (x: number, o: Partial<PlayerState> = {}): PlayerState => inWater(x, 180, { vy: 300, water: 'cloud', ...o });
const phases = (states: readonly AnguilaState[]): string[] => states.map((s) => s.phase).filter((p, i, all) => p !== all[i - 1]);

describe('GDD-ENM-06 the Anguila', () => {
  it('GDD-ENM-06 she follows him along the cloud at 60 px/s, whoever swims over or under it, and lies still while he is out of the water', () => {
    expect(over(Array.from({ length: 10 }, () => inWater(200, 140, { vx: 90 }))).states.at(-1)!.x).toBeCloseTo(130, 9);
    expect(over(Array.from({ length: 10 }, () => inWater(90, 220, { vx: 90 }))).states.at(-1)!.x).toBeCloseTo(110, 9);
    const { swimming: _s, ...dry } = inWater(200, 60);
    expect(over([dry, dry]).states.at(-1)).toEqual(HOME);
  });

  it('GDD-ENM-06 the rock at the side of her pool stops her', () => {
    const { states } = over(Array.from({ length: 200 }, () => inWater(82, 140, { vx: -90 })));
    // The rock ends at x 80, she is 7 px to each side of her middle.
    expect(states.at(-1)!.x).toBeCloseTo(87, 9);
  });

  it('GDD-ENM-06 he stands still over her: more than 30 steps, then 30 of whirling mist, a strike of 12, 90 to settle, and she follows again', () => {
    const { states } = over([...still(61 + 12, 120), ...still(120, 120)]);
    expect(phases(states).slice(0, 5)).toEqual(['follow', 'whirl', 'strike', 'settle', 'follow']);
    const steps = (phase: string) => states.slice(0, 165).filter((s) => s.phase === phase).length;
    expect([steps('whirl'), steps('strike'), steps('settle')]).toEqual([30, 12, 90]);
    expect(states.findIndex((s) => s.phase === 'whirl')).toBe(30);
  });

  it('GDD-ENM-06 while he moves on, or swims over the cloud, the mist stays calm; a move starts the count again', () => {
    const swimming = Array.from({ length: 300 }, (_, i) => resting(120 + i / 10, { vx: 6 }));
    expect(phases(over(swimming).states)).toEqual(['follow']);
    expect(phases(over(Array.from({ length: 300 }, () => inWater(120, 150))).states)).toEqual(['follow']);
    const twice = [...still(30, 120), resting(121, { vx: 60 }), ...still(30, 121)];
    expect(phases(over(twice).states)).toEqual(['follow']);
    expect(over([...twice, resting(121)]).states.at(-1)!.phase).toBe('whirl');
  });

  it('GDD-ENM-06 she strikes only from under him: far off she comes first', () => {
    // 60 px away: she is near enough after 53 steps, and he has stood still since long.
    const { states } = over(still(80, 180));
    expect(states.findIndex((s) => s.phase === 'whirl')).toBe(52);
    expect(states[52]!.x).toBeCloseTo(173, 9);
  });

  it('GDD-ENM-06 the strike shoots 4 tiles up in 4 steps where he stood, and hurts nobody who has moved on', () => {
    const at = { ...HOME, phase: 'whirl' as const, t: 29 };
    const { states, hits } = over(Array.from({ length: 14 }, () => resting(150)), at);
    expect(states.map((s) => s.up)).toEqual([16, 32, 48, 64, 64, 64, 64, 64, 64, 64, 64, 64, 0, 0]);
    expect(anguilaBox(HER, states[5]!)).toEqual({ x0: 113, x1: 127, y0: 96, y1: 160 });
    expect(hits).toEqual([]);
    // His hurtbox is 5 px to each side of his middle, she 7.
    expect(over([resting(132)], at).hits).toEqual([]);
    expect(over([resting(131.9)], at).hits).toEqual([0]);
  });

  it('GDD-ENM-06, GDD-WLD-25 a crust over her breaks when she reaches it, and rock stops her', () => {
    const under = { ...HOME, x: 264, phase: 'whirl' as const, t: 29 };
    const { states, brokeAt } = over(Array.from({ length: 12 }, () => resting(150)), under);
    // The crust's underside is 48 px over the cloud: reached on the third step, through on the next.
    expect(brokeAt).toBe(3);
    expect(states.map((s) => s.up).slice(0, 6)).toEqual([16, 32, 48, 48, 64, 64]);
    const rock = { ...under, x: 216 };
    const stopped = over(Array.from({ length: 12 }, () => resting(150)), rock);
    expect([stopped.brokeAt, Math.max(...stopped.states.map((s) => s.up))]).toEqual([-1, 48]);
  });

  it('GDD-ENM-06, GDD-WLD-25 she breaks the crust over her and no other, and mends none', () => {
    // Hers, then one in the row over it, one in her row to the left, one to the right, and one broken before.
    const all: readonly Laja[] = [CRUST, { ...CRUST, row: 5 }, { col0: 9, col1: 11, row: 6 }, { col0: 20, col1: 22, row: 6 }, { col0: 9, col1: 11, row: 12 }];
    let run: { anguilas: readonly AnguilaState[]; lajasBroken: readonly boolean[] } = { anguilas: [{ ...HOME, x: 264, phase: 'whirl', t: 29 }], lajasBroken: [false, false, false, false, true] };
    for (let i = 0; i < 6; i++) run = stepAnguilas([HER], run.anguilas, run.lajasBroken, resting(150), all, withLajas(withPools(GRID, [POOL], [], [], [SALT]), all, run.lajasBroken));
    expect(run.lajasBroken).toEqual([true, false, false, false, true]);
  });

  it('GDD-ENM-06 a dive through the cloud within 2 tiles of her scares her off for 3 s, whatever she was at but a strike', () => {
    for (const phase of ['follow', 'whirl', 'settle'] as const) expect(over([dive(152)], { ...HOME, phase, t: 3 }).states[0]).toMatchObject({ phase: 'gone', t: 0 });
    expect(over([dive(152)], { ...HOME, phase: 'strike', t: 3 }).states[0]!.phase).toBe('strike');
    expect(over([dive(153)]).states[0]!.phase).toBe('follow');
    expect(over([dive(152, { vy: -300 })]).states[0]!.phase).toBe('follow');
    // Somebody sinking beside her, over the cloud or under it, is no dive through it.
    for (const y of [160, 180]) expect(over([inWater(120, y, { vy: 60 })]).states[0]!.phase, `${y}`).toBe('follow');
    const { states } = over([dive(120), ...still(400, 120)]);
    expect(states.filter((s) => s.phase === 'gone')).toHaveLength(180);
  });
});

const play = (from: RunState, n: number, at: Level, input: PlayerInput = idle): RunState[] => {
  const runs: RunState[] = [];
  for (let i = 0, run = from; i < n; i++) runs.push((run = stepRun(run, input, at)));
  return runs;
};

describe('GDD-ENM-06 the Anguila in a run', () => {
  it('GDD-ENM-06, GDD-CMB-03 standing still on the cloud costs a life in Base; with the taco he is pushed on', () => {
    const at = level();
    const on: RunState = { ...startRun(at), player: resting(125) };
    const lost = play(on, 90, at).find((r) => r.phase === 'respawning')!;
    expect(lost.lives.lives).toBe(6);
    const paid = play({ ...on, power: 'taco' }, 90, at).find((r) => r.power === 'base')!;
    expect(paid.phase).toBe('playing');
    expect(Math.abs(paid.player.vx)).toBe(80);
    expect(play({ ...on, invulnerable: 200 }, 90, at).every((r) => r.phase === 'playing')).toBe(true);
  });

  it('GDD-ENM-06, GDD-WLD-25 the bait: she breaks the crust over him, it stays open through a lost life, and she is home again', () => {
    const at = level();
    const under: RunState = { ...startRun(at), player: resting(264), anguilas: [{ ...HOME, x: 264, still: 25 }], invulnerable: 200 };
    const runs = play(under, 60, at);
    expect(runs.at(-1)!.lajasBroken).toEqual([true]);
    const back = play({ ...runs.at(-1)!, phase: 'respawning', wait: 1 }, 2, at).find((r) => r.phase === 'playing')!;
    expect(back).toMatchObject({ lajasBroken: [true], anguilas: [HOME] });
  });

  it('GDD-ENM-06 a level without them has none of their keys', () => {
    const { anguilas: _a, ...rest } = level();
    expect(Object.keys(play(startRun(rest), 3, rest).at(-1)!)).not.toContain('anguilas');
  });
});
