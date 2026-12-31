import { describe, expect, it } from 'vitest';
import { drips, freshDamas, stepDamas, type Dama, type DamaState, type Gotera, type Waters } from './dama';
import { withMuros, type Muro } from './laja';
import { spawn, type PlayerInput, type PlayerState } from './movement';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles } from './tilemap';

// GDD-ENM-06: the Dama Blanca. The numbers are the GDD's: 22 x 10 px, 30 steps of warning, 150 px/s (2.5 px a step) to 3 tiles past the
// splash, 60 steps of rest, home at 40 px/s. The room is 5-2's "La Que Oye": 16 tiles of water with its surface at y 96, a tooth of rock and
// under it the upright crust (GDD-WLD-25), her lane 3.5 tiles under.
const idle: PlayerInput = { move: 0, jumpHeld: false };
const POOL = { col0: 5, col1: 25, row0: 6, row1: 14 };
const MURO: Muro = { col0: 20, col1: 21, row0: 8, row1: 14 };
const HER: Dama = { x: 168, y: 152 };
const GRID = parseTiles(Array.from({ length: 17 }, (_, r) => (r === 0 || r > 14 ? '#'.repeat(30) : `#####${'.'.repeat(15)}${r < 8 ? '##' : '..'}....####`)));
const level = (o: Partial<Level> = {}): Level => ({
  world: GRID,
  spawn: { x: 200, y: 112 },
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
  muros: [MURO],
  damas: [HER],
  ...o,
});
const inWater = (x: number, y: number, o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(x, y), grounded: false, coyote: 0, swimming: true, ...o });
/** Floating where nothing reaches him, his feet a tile under. */
const SAFE = inWater(100, 112);
const waters = (o: Partial<Waters> = {}): Waters => ({ player: SAFE, tick: 0, pools: [POOL], goteras: [], muros: [MURO], world: withMuros(GRID, [MURO], [false]), ...o });
/** Her states over `n` steps, his splash at `x` heard in the first. */
function after(n: number, x: number, from: DamaState = freshDamas([HER])[0]!, o: Partial<Waters> = {}): DamaState[] {
  const states: DamaState[] = [];
  let s = from;
  for (let i = 0; i < n; i++) {
    s = stepDamas([HER], [s], [false], waters({ ...o, ...(i === 0 ? { player: { ...SAFE, x, water: 'splash' } } : {}) })).damas[0]!;
    states.push(s);
  }
  return states;
}
/** Whether she touches him at (x, y) while she is at home: where she is, or undefined. */
const hit = (x: number, y: number) => stepDamas([HER], freshDamas([HER]), [], waters({ player: inWater(x, y) })).hit;
const phases = (states: readonly DamaState[]): string[] => states.map((s) => s.phase).filter((p, i, all) => p !== all[i - 1]);

describe('GDD-ENM-06 the Dama Blanca', () => {
  it('GDD-ENM-06 at home she lies still, whatever swims or floats by', () => {
    let s = freshDamas([HER]);
    for (const water of [undefined, 'skim', 'out'] as const) s = stepDamas([HER], s, [], waters({ player: { ...SAFE, ...(water ? { water } : {}) } })).damas;
    expect(s).toEqual([{ x: 168, dir: 1, phase: 'idle', t: 0, to: 168 }]);
  });

  it('GDD-ENM-06 a splash turns her to it for 30 steps, then she rushes at 150 px/s to 3 tiles past it, rests a second and drifts home', () => {
    const states = after(400, 240);
    expect(phases(states)).toEqual(['hears', 'rush', 'rest', 'home', 'idle']);
    expect(states.filter((s) => s.phase === 'hears')).toHaveLength(30);
    for (const s of states.slice(0, 31)) expect(s.x).toBe(168);
    // From 168 to 240 + 48 = 288: 120 px at 2.5 a step.
    const rush = states.filter((s) => s.phase === 'rush');
    expect(rush[1]!.x - rush[0]!.x).toBeCloseTo(2.5, 9);
    expect(states.findIndex((s) => s.phase === 'rest')).toBe(30 + 48);
    expect(states.find((s) => s.phase === 'rest')!.x).toBe(288);
    expect(states.filter((s) => s.phase === 'rest')).toHaveLength(60);
    // Home: 120 px at 2/3 of a px a step.
    const home = states.filter((s) => s.phase === 'home');
    expect(home.length).toBeGreaterThanOrEqual(179);
    expect(home.length).toBeLessThanOrEqual(181);
    expect(home[1]!.x - home[2]!.x).toBeCloseTo(40 / 60, 9);
    expect(home[0]!.dir).toBe(-1);
    expect(states.at(-1)).toMatchObject({ x: 168, phase: 'idle' });
  });

  it('GDD-ENM-06 a splash to her left sends her left, and rock stops her', () => {
    const states = after(200, 100);
    // 100 - 48 = 52 is in the rock, whose side is at x 80: she stops with her nose on it.
    expect(states[0]).toMatchObject({ phase: 'hears', dir: -1, to: 100 });
    expect(states.find((s) => s.phase === 'rest')!.x).toBe(80 + 11);
  });

  it('GDD-ENM-06 a splash while she turns or rushes changes nothing, one while she rests or goes home turns her again', () => {
    const go = after(400, 240);
    const pick = (phase: DamaState['phase']) => go.find((s) => s.phase === phase && s.t > 0)!;
    for (const phase of ['hears', 'rush'] as const) expect(after(1, 100, pick(phase))[0]).toMatchObject({ phase, to: 240, dir: 1 });
    for (const phase of ['rest', 'home'] as const) expect(after(1, 100, pick(phase))[0]).toMatchObject({ phase: 'hears', t: 0, to: 100, dir: -1 });
  });

  it('GDD-ENM-06 only a splash in her own pool: another pool is another water', () => {
    const other = { col0: 27, col1: 29, row0: 6, row1: 14 };
    const heard = (x: number) => stepDamas([HER], freshDamas([HER]), [], waters({ pools: [POOL, other], player: { ...SAFE, x, water: 'splash' } })).damas[0]!.phase;
    expect([heard(400), heard(450)]).toEqual(['hears', 'idle']);
  });

  it('GDD-ENM-06 she hears a drip as she hears him, on its step', () => {
    const drop: Gotera = { x: 240, y: 96, every: 120, first: 40 };
    expect([0, 39, 40, 41, 159, 160, 280].map((t) => drips(drop, t))).toEqual([false, false, true, false, false, true, true]);
    const heard = (tick: number) => stepDamas([HER], freshDamas([HER]), [], waters({ goteras: [drop], tick })).damas[0]!;
    expect(heard(39).phase).toBe('idle');
    expect(heard(40)).toMatchObject({ phase: 'hears', to: 240 });
  });

  it('GDD-ENM-06, GDD-WLD-25 an upright crust in her way breaks at her nose; 87 steps after a splash at column 17.6 the way is open', () => {
    let states = freshDamas([HER]);
    let broken: readonly boolean[] = [false];
    let steps = 0;
    while (!broken[0] && steps < 300) {
      const r = stepDamas([HER], states, broken, waters({ world: withMuros(GRID, [MURO], broken), ...(steps === 0 ? { player: { ...SAFE, x: 282, water: 'splash' } } : {}) }));
      states = r.damas;
      broken = r.murosBroken;
      steps++;
    }
    // Her nose reaches x 320 from 168 + 11: 141 px, 57 steps after 30 of warning and the step she hears it.
    expect(steps).toBeGreaterThanOrEqual(86);
    expect(steps).toBeLessThanOrEqual(88);
    expect(states[0]).toMatchObject({ phase: 'rest', x: 320 - 11 });
  });

  it('GDD-ENM-06 her touch says where she is: a hit, by her 22 x 10 px against his hurtbox', () => {
    // Her box is x 157 to 179, y 147 to 157; his hurtbox 5 px to each side of his middle, 31 to 1 px over his feet.
    expect([hit(152, 160), hit(152.1, 160), hit(184, 160), hit(183.9, 160)]).toEqual([undefined, 168, undefined, 168]);
    expect([hit(168, 148), hit(168, 148.1), hit(168, 188), hit(168, 187.9)]).toEqual([undefined, 168, undefined, 168]);
  });
});

const play = (from: RunState, n: number, at: Level, input: PlayerInput = idle): RunState[] => {
  const runs: RunState[] = [];
  for (let i = 0, run = from; i < n; i++) runs.push((run = stepRun(run, input, at)));
  return runs;
};

describe('GDD-ENM-06 the Dama Blanca in a run', () => {
  it('GDD-ENM-06, GDD-WLD-24 a dive wakes her and a quiet entry does not', () => {
    const at = level();
    // The middle of his box 2 px over the water.
    const falling = (o: Partial<PlayerState>): RunState => ({ ...startRun(at), player: { ...spawn(290, 110), grounded: false, coyote: 0, ...o } });
    expect(play(falling({ vy: 480, dive: 9 }), 10, at).at(-1)!.damas![0]!.phase).toBe('hears');
    expect(play(falling({ vy: 70 }), 30, at).at(-1)!).toMatchObject({ player: { swimming: true }, damas: [{ phase: 'idle' }] });
  });

  it('GDD-ENM-06, GDD-CMB-03 her touch costs a life in Base; with the taco he is pushed away from her', () => {
    const at = level();
    const beside: RunState = { ...startRun(at), player: inWater(175, 170) };
    const lost = stepRun(beside, idle, at);
    expect(lost).toMatchObject({ phase: 'respawning', lives: { lives: 6 } });
    const paid = stepRun({ ...beside, power: 'taco' }, idle, at);
    expect(paid).toMatchObject({ phase: 'playing', power: 'base', player: { vx: 80 } });
    expect(stepRun({ ...beside, invulnerable: 30 }, idle, at).phase).toBe('playing');
  });

  it('GDD-ENM-06, GDD-WLD-25 the crust she broke is open, stays so through a lost life, and is whole after a restart; she is home again', () => {
    const at = level();
    const start = startRun(at);
    expect(start.murosBroken).toEqual([false]);
    // The crust is a wall, and no dive breaks it.
    const beside = { ...start, player: inWater(300, 200) };
    expect(play(beside, 60, at, { move: 1, jumpHeld: false }).at(-1)!.player.x).toBe(314);
    const rushing: RunState = { ...start, player: inWater(100, 112), damas: [{ x: 300, dir: 1, phase: 'rush', t: 9, to: 282 }] };
    const broke = play(rushing, 10, at, { move: 0, jumpHeld: true }).at(-1)!;
    expect(broke.murosBroken).toEqual([true]);
    const through = play({ ...broke, damas: [{ x: 168, dir: 1, phase: 'idle', t: 0, to: 0 }], player: inWater(300, 200) }, 60, at, { move: 1, jumpHeld: false }).at(-1)!;
    expect(through.player.x).toBeGreaterThan(340);
    const back = play({ ...broke, phase: 'respawning', wait: 1 }, 2, at).find((r) => r.phase === 'playing')!;
    expect(back).toMatchObject({ murosBroken: [true], damas: [{ x: 168, phase: 'idle' }] });
    const mended = play({ ...broke, phase: 'respawning', wait: 1, restarting: true }, 2, at).find((r) => r.phase === 'playing')!;
    expect(mended.murosBroken).toEqual([false]);
  });

  it('GDD-ENM-06 a level without them has none of their keys', () => {
    const { damas: _d, muros: _m, ...rest } = level();
    const run = play(startRun(rest), 3, rest).at(-1)!;
    expect(Object.keys(run)).not.toContain('damas');
    expect(Object.keys(run)).not.toContain('murosBroken');
  });
});
