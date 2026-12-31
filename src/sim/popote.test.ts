import { describe, expect, it } from 'vitest';
import { spawn, type PlayerInput, type PlayerState } from './movement';
import { freshPopotes, popoteBox, stepPopotes, type Popote } from './popote';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles } from './tilemap';

// GDD-WLD-29: the popotes. The numbers are the GDD's: it hurts through its tiles without 2 px at each side and the last 3 px of its tips, it
// rings when his body box (12 x 32) comes within 2 tiles (32 px) of that, and his hurtbox is 10 x 30 (GDD-MOV-06): 1 px in from his body box.
const idle: PlayerInput = { move: 0, jumpHeld: false };

/** Columns 10 to 14, rows 2 and 3, under a roof whose bottom is at y 32: it hurts through x 162 to 238, y 32 to 61. */
const CLUSTER: Popote = { col0: 10, col1: 14, row0: 2, row1: 3 };
const level = (o: Partial<Level> = {}): Level => ({
  world: parseTiles(Array.from({ length: 20 }, (_, r) => (r < 2 || r === 19 ? '#' : '.').repeat(40))),
  spawn: { x: 40, y: 304 },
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
  popotes: [CLUSTER],
  ...o,
});
const inAir = (x: number, y: number, o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(x, y), grounded: false, coyote: 0, ...o });
const put = (player: PlayerState, o: Partial<RunState> = {}, at: Level = level()): RunState => ({ ...startRun(at), ...o, player });
const first = (player: PlayerState, o: Partial<RunState> = {}, at: Level = level(), input: PlayerInput = idle): RunState => stepRun(put(player, o, at), input, at);
/** One step of the clusters alone with him at (x, y), nothing swung or spat. */
const still = (x: number, y: number, states = freshPopotes([CLUSTER])) => stepPopotes([CLUSTER], states, spawn(x, y), []);

describe('GDD-WLD-29 popotes', () => {
  it('GDD-WLD-29 one hurts through its tiles without a rim at its sides and its tips', () => {
    expect(popoteBox(CLUSTER)).toEqual({ x0: 162, x1: 238, y0: 32, y1: 61 });
    // His hurtbox's top is 31 over his feet, its sides 5 from his middle.
    expect(still(200, 92).hit).toBeUndefined();
    expect(still(200, 91.9).hit).toBe(200);
    expect(still(157, 80).hit).toBeUndefined();
    expect(still(157.1, 80).hit).toBe(200);
    expect(still(243, 80).hit).toBeUndefined();
    expect(still(242.9, 80).hit).toBe(200);
  });

  it('GDD-WLD-29 at a touch it breaks and stays broken, and a broken one does nothing', () => {
    const touched = still(200, 80);
    expect(touched.states).toEqual([{ broken: true, near: 0 }]);
    const again = still(200, 80, [...touched.states]);
    expect(again).toEqual({ states: [{ broken: true, near: 0 }], hit: undefined });
  });

  it('GDD-WLD-29 it rings once when he comes within 2 tiles, and again only after he has been away', () => {
    // Its tips hurt down to y 61, so 32 px under them is 93: his hat (32 over his feet) reaches that at y 125.
    expect(still(200, 125).states).toEqual([{ broken: false, near: 0 }]);
    let { states } = still(200, 124.9);
    expect(states).toEqual([{ broken: false, near: 1 }]);
    ({ states } = still(200, 124.9, [...states]));
    expect(states).toEqual([{ broken: false, near: 2 }]);
    ({ states } = still(200, 130, [...states]));
    expect(states).toEqual([{ broken: false, near: 0 }]);
    // Beside it: his body box is 6 px to each side.
    expect(still(124, 80).states[0]!.near).toBe(0);
    expect(still(124.1, 80).states[0]!.near).toBe(1);
    expect(still(276, 80).states[0]!.near).toBe(0);
    expect(still(275.9, 80).states[0]!.near).toBe(1);
  });

  it('GDD-WLD-29 a touch in Base costs a life, and the lost life hangs it up again', () => {
    let run = first(inAir(200, 90, { vy: -100 }));
    expect(run).toMatchObject({ phase: 'respawning', popotes: [{ broken: true }] });
    expect(run.lives.lives).toBe(6);
    const at = level();
    for (let i = 0; i < 200 && run.phase !== 'playing'; i++) run = stepRun(run, idle, at);
    expect(run.popotes).toEqual([{ broken: false, near: 0 }]);
  });

  it('GDD-WLD-29 in Taco the taco pays, he is pushed away from its middle, and it never catches him twice', () => {
    const at = level();
    const run = first(inAir(190, 90, { vy: -100 }), { power: 'taco' }, at);
    expect(run).toMatchObject({ phase: 'playing', power: 'base', popotes: [{ broken: true }] });
    expect(run.player.vx).toBe(-80);
    expect(first(inAir(210, 90, { vy: -100 }), { power: 'taco' }, at).player.vx).toBe(80);
    // No longer protected, he goes through where it hung.
    const through = first(inAir(200, 80), { popotes: run.popotes!, invulnerable: 0 }, at);
    expect(through).toMatchObject({ phase: 'playing', power: 'base' });
  });

  it('GDD-WLD-29 while nothing can hurt him it breaks and costs nothing', () => {
    for (const safe of [{ invulnerable: 30 }, { fantasma: 30 }]) {
      const run = first(inAir(200, 90, { vy: -100 }), safe);
      expect(run).toMatchObject({ phase: 'playing', power: 'base', popotes: [{ broken: true }] });
      expect(run.lives.lives).toBe(7);
    }
  });

  it('GDD-WLD-29 a claw swipe breaks one, and so does a fireball, which flies on', () => {
    const at = level();
    let run = put(inAir(148, 90), {}, at);
    for (let i = 0; i < 6; i++) run = stepRun({ ...run, player: inAir(148, 90) }, { ...idle, claw: true }, at);
    expect(run).toMatchObject({ phase: 'playing', popotes: [{ broken: true }] });
    const spat = first(spawn(40, 304), { fireballs: [{ x: 200, y: 60, vx: 220, vy: 0, age: 3 }] }, at);
    expect(spat.popotes).toEqual([{ broken: true, near: 0 }]);
    expect(spat.fireballs).toHaveLength(1);
  });

  it('GDD-WLD-29 of two only the one he touches breaks, and a level without any writes no key', () => {
    const other: Popote = { col0: 20, col1: 22, row0: 2, row1: 3 };
    expect(first(inAir(200, 90), { invulnerable: 9 }, level({ popotes: [other, CLUSTER] })).popotes).toEqual([{ broken: false, near: 0 }, { broken: true, near: 0 }]);
    const { popotes: _none, ...bare } = level();
    expect(Object.keys(stepRun(startRun(bare), idle, bare))).not.toContain('popotes');
  });
});
