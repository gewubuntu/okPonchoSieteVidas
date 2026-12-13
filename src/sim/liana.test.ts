import { describe, expect, it } from 'vitest';
import { HIT, LIANA, RUN, STOMP, TILE } from '../config/tuning';
import type { Awning } from './awning';
import type { Enemy } from './enemy';
import { asHeld, catchLianas, flingSpeed, freshLianas, gripAt, gripSpeed, hang, lianaAngle, letGo, releaseLiana, tickLianas, touchesGrip, type HeldLiana, type Liana, type LianaState } from './liana';
import { spawn, step, type Abilities, type PlayerInput, type PlayerState } from './movement';
import { resumeHeld } from './pause';
import type { MovingPlatform } from './platform';
import { startRun, stepRun, type Level, type RunState } from './run';
import type { Spike } from './hazards';
import type { Spring } from './spring';
import { parseTiles } from './tilemap';

// GDD-WLD-19: lianas. The expected numbers are the GDD's formulas worked by hand from `detmath` (the plan's "Worked cases"): the grip at
// a step of the swing, its speed across, the carried speed of a let-go (at least 60 px/s), the catch and the hang on the real `stepRun`.
const idle: PlayerInput = { move: 0, jumpHeld: false };
const hold: PlayerInput = { move: 0, jumpHeld: true };
const left: PlayerInput = { move: -1, jumpHeld: false };
const right: PlayerInput = { move: 1, jumpHeld: false };

/** The main liana: its rest grip is (200, 128), he hangs from it with his feet at (200, 160). */
const L4: Liana = { x: 200, y: 64, length: 64 };
const COLS = 30;
const ROWS = 20;
const NO_ABILITIES: Abilities = { glide: false, wallCling: false };

interface Extras {
  /** The first solid row (default 18: the floor's top is y 288). */
  floorRow?: number;
  /** More solid tiles, [col, row]. */
  tiles?: readonly (readonly [number, number])[];
  enemies?: readonly Enemy[];
  springs?: readonly Spring[];
  platforms?: readonly MovingPlatform[];
  awnings?: readonly Awning[];
  spikes?: readonly Spike[];
  abilities?: Abilities;
}

/**
 * A level of 30 x 20 tiles with a floor, one solid tile at col 12 row 3 (x 192 to 208, y 48 to 64: L4 hangs from its underside) and the
 * lianas given. The glide and the wall cling are off unless asked for, so the figures are the GDD's (the all-abilities run, L-024).
 */
const levelOf = (lianas: readonly Liana[], o: Extras = {}): Level => {
  const floorRow = o.floorRow ?? 18;
  const tiles = o.tiles ?? [];
  const solid = (c: number, r: number) => r >= floorRow || (c === 12 && r === 3) || tiles.some(([tc, tr]) => tc === c && tr === r);
  return {
    world: parseTiles(Array.from({ length: ROWS }, (_row, r) => Array.from({ length: COLS }, (_col, c) => (solid(c, r) ? '#' : '.')).join(''))),
    spawn: { x: 24, y: floorRow * TILE },
    ofrendas: [],
    spikes: o.spikes ?? [],
    crumbles: [],
    springs: o.springs ?? [],
    platforms: o.platforms ?? [],
    tacos: [], pinatas: [], doors: [], keys: [], fragiles: [],
    enemies: o.enemies ?? [],
    abilities: o.abilities ?? NO_ABILITIES,
    awnings: o.awnings ?? [],
    lianas,
  };
};

/** Poncho in the air (not grounded) at the given place. */
const air = (x: number, y: number, o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(x, y), grounded: false, ...o });
/** A run with Poncho and the rest as given (the rest as at the level start). */
const runWith = (lvl: Level, player: PlayerState, o: Partial<RunState> = {}): RunState => ({ ...startRun(lvl), player, ...o });
const held = (k: number, dir: 1 | -1 = 1): HeldLiana => ({ phase: 'held', k, dir });
/** Plays on `n` steps, returning every state. `input` is one input or a function of the step's index and the run before it. */
function play(lvl: Level, r: RunState, n: number, input: PlayerInput | ((i: number, r: RunState) => PlayerInput) = idle): RunState[] {
  const states: RunState[] = [];
  for (let i = 0; i < n; i++) {
    r = stepRun(r, typeof input === 'function' ? input(i, r) : input, lvl);
    states.push(r);
  }
  return states;
}
/** The run as a catch leaves it for liana 0 of `lvl`: hanging at the grip's step `k`, `dir` as given, jump not held, `o` over the player. */
function hanging(lvl: Level, k: number, o: { dir?: 1 | -1; player?: Partial<PlayerState>; run?: Partial<RunState> } = {}): RunState {
  const def = lvl.lianas![0]!;
  const state = held(k, o.dir ?? 1);
  const grip = gripAt(def, state);
  return runWith(lvl, air(grip.x, grip.y + 32, { liana: 0, ...o.player }), { lianas: [state, ...startRun(lvl).lianas.slice(1)], ...o.run });
}
/**
 * From `r`, steps until the player holds a liana, at most `limit` steps: every state up to and including the catch step (the last one).
 * The loop is bounded (L-064): a state that never catches fails the expect.
 */
function untilCaught(lvl: Level, r: RunState, input: PlayerInput | ((i: number, r: RunState) => PlayerInput) = idle, limit = 40): RunState[] {
  const states: RunState[] = [];
  for (let i = 0; i < limit; i++) {
    r = stepRun(r, typeof input === 'function' ? input(i, r) : input, lvl);
    states.push(r);
    if (r.player.liana !== undefined) break;
  }
  expect(states[states.length - 1]!.player.liana).toBeDefined();
  return states;
}
/** Jump held all along, and left from step `from` on: the steering of the stomp's-bounce catch. */
const steerAfterStomp = (from: number) => (i: number): PlayerInput => ({ move: i >= from ? -1 : 0, jumpHeld: true });
/** A wall of tiles in col 8 (its right face is x 144), beside a liana hung from (160, 100). */
const WALL_TILES = Array.from({ length: 13 }, (_, i) => [8, 5 + i] as const);
const BESIDE: Liana = { x: 160, y: 100, length: 64 };
/** Rising under L4's grip: his feet are at 200 and rise at 400 px/s (a fall of 53 px to the apex), so they are over the grip box's bottom (y 166) a few steps in. */
const risingUnder = (lvl: Level, o: Partial<PlayerState> = {}): RunState => runWith(lvl, air(200, 200, { vy: -400, ...o }));
/** Hanging at step 0 and idling to step `k - 1`: the state a press on step `k` is made from. */
const beforeStep = (lvl: Level, k: number, o: Parameters<typeof hanging>[2] = {}): RunState => {
  const r = hanging(lvl, 0, o);
  const states = play(lvl, r, k - 1);
  return states[states.length - 1] ?? r;
};
/** A floor jump's first step: the displacement a let-go's first step adds to the grip's place, measured on the same `step` (no number typed). */
function floorJump(): { dy: number; vy: number } {
  const from = spawn(100, 288);
  const s = step(from, hold, { solidTile: (_tx, ty) => ty >= 18 }, NO_ABILITIES);
  return { dy: s.y - from.y, vy: s.vy };
}
/** The let-go of liana 0 on step `k` from a hang, holding jump for `held` steps then releasing it, for `n` steps in all: every state from the press step on. */
function flyFrom(lvl: Level, k: number, o: { held?: number; n?: number; move?: number; hang?: Parameters<typeof hanging>[2] } = {}): RunState[] {
  const r = beforeStep(lvl, k, o.hang);
  return play(lvl, r, o.n ?? 200, (i) => ({ move: o.move ?? 0, jumpHeld: i < (o.held ?? 1000) }));
}
/** The least y (the highest point) of his feet over the states. */
const apexOf = (states: readonly RunState[]): number => Math.min(...states.map((s) => s.player.y));
const radians = (degrees: number): number => (degrees * Math.PI) / 180;
const settlingAt = (s: number): LianaState => ({ phase: 'settling', k: 10, dir: 1, s });
/** L4's grip box is x 194 to 206, y 122 to 134; his body box is x - 6 to x + 6, y - 32 to y. */
const touchesL4 = (x: number, y: number): boolean => touchesGrip(spawn(x, y), L4);
/** The catch step of an idle run from `r`. */
const catchIndex = (lvl: Level, r: RunState): number => untilCaught(lvl, r).length - 1;
/** Poncho, as the let-go of step 1 steers him over 20 steps with `move` held: his state after each. */
const flungPlayers = (lvl: Level, move: number): PlayerState[] => flyFrom(lvl, 1, { move, n: 20 }).map((s) => s.player);
/** The run with a body in the air on the rest grip of L4. */
const placedOnGrip = (r: RunState): RunState => ({ ...r, player: air(200, 150, { vy: 0 }) });
/** The carried speed of a let-go of liana 0 of `lvl` on step `k`: `before` is the input of the step before it and `on` the let-go step's. */
function carryAtStep(lvl: Level, k: number, o: { before?: PlayerInput; on?: PlayerInput } = {}): number | undefined {
  const r = hanging(lvl, 0);
  const states = play(lvl, r, k - 1, (i) => (i === k - 2 ? (o.before ?? idle) : idle));
  const [go] = play(lvl, states[k - 2] ?? r, 1, { ...(o.on ?? idle), jumpHeld: true });
  return go!.player.carry;
}
/** The side liana 0 swings to after a catch from rising under it with `o` (Poncho's state, over L4's rise). */
function swungTo(lvl: Level, o: Partial<PlayerState>): 1 | -1 {
  const states = untilCaught(lvl, runWith(lvl, air(200, 185, { vy: -400, ...o })));
  return asHeld(states[states.length - 1]!.lianas[0]!).dir;
}
/** He hangs from liana 0 at its grip's rest of `def`, a catch step: at (grip.x, grip.y + 32), in the air. */
function expectCaughtAt(r: RunState, def: Liana = L4): void {
  expect(r.player.liana).toBe(0);
  expect(r.lianas[0]).toEqual({ phase: 'held', k: 0, dir: expect.any(Number) });
  const grip = gripAt(def, held(0));
  expect(r.player.x).toBeCloseTo(grip.x, 9);
  expect(r.player.y).toBeCloseTo(grip.y + 32, 9);
  expect(r.player.grounded).toBe(false);
}
/** Hanging on L4 over a level whose only enemy is a Murciélago with no loop (it hangs in the air) at x, y 140: the run and the level. */
function bumpedAt(x: number, power: RunState['power']): { lvl: Level; r: RunState } {
  const lvl = levelOf([L4], { enemies: [{ x, y: 140, kind: 'murcielago' }] });
  return { lvl, r: hanging(lvl, 0, { run: { power } }) };
}

describe('GDD-WLD-19 the liana in the simulation: its rules', () => {
  it('GDD-WLD-19 the swing\'s period is a whole number of quarter turns', () => {
    expect(LIANA.periodSteps % 4).toBe(0);
    expect(LIANA.periodSteps).toBe(120);
    expect(LIANA.settleSteps).toBe(60);
  });

  it('GDD-WLD-19 a liana\'s grip at a step of its swing', () => {
    const free = gripAt(L4, { phase: 'free' });
    expect(free.x).toBeCloseTo(200, 4);
    expect(free.y).toBeCloseTo(128, 4);
    const k10 = gripAt(L4, held(10, 1));
    expect(k10.x).toBeCloseTo(224.4917, 4);
    expect(k10.y).toBeCloseTo(123.1283, 4);
    const back = gripAt(L4, held(10, -1));
    expect(back.x).toBeCloseTo(175.5083, 4);
    expect(back.y).toBeCloseTo(123.1283, 4);
    // Step 5: the grip 12.9 px ahead of the bottom (64 x sin 11.65°), the head start of the farthest let-go (GDD-WLD-19 "What the flings mean").
    expect(gripAt(L4, held(5)).x).toBeCloseTo(212.9203, 4);
    // Step 15: the grip 9.6 px over its rest (the "Early is far" table, GDD-WLD-19).
    expect(gripAt(L4, held(15)).y).toBeCloseTo(118.3815, 4);
    const k30 = gripAt(L4, held(30));
    expect(k30.x).toBeCloseTo(245.2548, 4);
    expect(k30.y).toBeCloseTo(109.2548, 4);
    const k90 = gripAt(L4, held(90));
    expect(k90.x).toBeCloseTo(154.7452, 4);
    expect(k90.y).toBeCloseTo(109.2548, 4);
  });

  it('GDD-WLD-19 the grip\'s speed across is fastest at the bottom', () => {
    expect(gripSpeed({ ...L4, length: 48 }, held(0))).toBeCloseTo(118.4353, 4);
    expect(gripSpeed(L4, held(0))).toBeCloseTo(157.9137, 4);
    expect(gripSpeed({ ...L4, length: 80 }, held(0))).toBeCloseTo(197.3921, 4);
    expect(gripSpeed(L4, held(10))).toBeCloseTo(126.3472, 4);
    expect(gripSpeed(L4, held(15))).toBeCloseTo(94.8802, 4);
    expect(gripSpeed(L4, held(20))).toBeCloseTo(61.386, 4);
    expect(gripSpeed(L4, held(10, -1))).toBeCloseTo(-126.3472, 4);
    expect(gripSpeed(L4, held(0, -1))).toBeCloseTo(-157.9137, 4);
  });

  it('GDD-WLD-19 a let-go carries at least 60 px/s', () => {
    expect(flingSpeed(L4, held(20), 1)).toBeCloseTo(61.386, 4);
    expect(flingSpeed(L4, held(21), 1)).toBe(60);
    expect(flingSpeed(L4, held(31), 1)).toBe(-60);
    expect(flingSpeed(L4, held(45), 1)).toBeCloseTo(-94.8802, 4);
    expect(flingSpeed({ ...L4, length: 48 }, held(20), 1)).toBe(60);
    // On a turn's own step the way he faces, by the step number: at k 90 the computed speed is about -4e-15, not 0.
    expect(flingSpeed(L4, held(30), 1)).toBe(60);
    expect(flingSpeed(L4, held(30), -1)).toBe(-60);
    expect(flingSpeed(L4, held(90), 1)).toBe(60);
    expect(flingSpeed(L4, held(90), -1)).toBe(-60);
  });

  it('GDD-WLD-19 a held liana goes round in 120 steps', () => {
    expect(tickLianas([held(0)])).toEqual([held(1)]);
    expect(tickLianas([held(119)])).toEqual([held(0)]);
    expect(tickLianas([held(0, -1)])).toEqual([held(1, -1)]);
    expect(tickLianas([held(119, -1)])).toEqual([held(0, -1)]);
  });

  it('GDD-WLD-19 an empty liana settles for 60 steps', () => {
    expect(tickLianas([settlingAt(0)])).toEqual([settlingAt(1)]);
    expect(tickLianas([settlingAt(58)])).toEqual([settlingAt(59)]);
    expect(tickLianas([settlingAt(59)])).toEqual([{ phase: 'free' }]);
    expect(tickLianas([{ phase: 'free' }])).toEqual([{ phase: 'free' }]);
  });

  it('GDD-WLD-19 a settling liana swings back to rest', () => {
    expect(lianaAngle(settlingAt(0))).toBeCloseTo(radians(22.5), 4);
    expect(lianaAngle(settlingAt(1))).toBeCloseTo(radians(24.1003), 4);
    expect(lianaAngle(settlingAt(30))).toBeCloseTo(radians(19.4856), 4);
    expect(lianaAngle(settlingAt(59))).toBeCloseTo(radians(-0.3405), 4);
    expect(lianaAngle(held(10, -1))).toBeCloseTo(radians(-22.5), 4);
    expect(lianaAngle({ phase: 'free' })).toBe(0);
  });

  it('GDD-WLD-19 the grip box catches his body box only where they overlap', () => {
    expect(touchesL4(211.9, 150)).toBe(true);
    expect(touchesL4(212, 150)).toBe(false);
    expect(touchesL4(188.1, 150)).toBe(true);
    expect(touchesL4(188, 150)).toBe(false);
    expect(touchesL4(200, 122.1)).toBe(true);
    expect(touchesL4(200, 122)).toBe(false);
    expect(touchesL4(200, 165.9)).toBe(true);
    expect(touchesL4(200, 166)).toBe(false);
  });

  it('GDD-WLD-19 every liana starts free, a release settles it from the same step, and only a held one is held', () => {
    expect(freshLianas([L4, L4])).toEqual([{ phase: 'free' }, { phase: 'free' }]);
    expect(releaseLiana([held(10, -1), { phase: 'free' }], 0)).toEqual([{ phase: 'settling', k: 10, dir: -1, s: 0 }, { phase: 'free' }]);
    expect(asHeld(held(7)).k).toBe(7);
    expect(() => asHeld({ phase: 'free' })).toThrow();
    expect(() => asHeld(settlingAt(3))).toThrow();
  });
});

describe('GDD-WLD-19 the catch', () => {
  const lvl = levelOf([L4]);

  it('GDD-WLD-19 a body box that overlaps the grip in the air catches it', () => {
    const states = untilCaught(lvl, risingUnder(lvl), idle, 30);
    const caught = states[states.length - 1]!;
    expect(caught.player).toMatchObject({ x: 200, y: 160, vx: 0, vy: 0, liana: 0 });
    expect(caught.lianas[0]).toEqual({ phase: 'held', k: 0, dir: 1 });
    expect(caught.lives).toEqual(startRun(lvl).lives);
    // The step before it he was free and rising.
    expect(states.length).toBeGreaterThan(1);
    expect(states[states.length - 2]!.player.liana).toBeUndefined();
    expect(states[states.length - 2]!.lianas[0]).toEqual({ phase: 'free' });
  });

  it('GDD-WLD-19 on the ground he catches nothing', () => {
    // (a) A tile floor whose top is y 176, under a liana whose rest grip box (y 138 to 150) a standing body (y 144 to 176) overlaps.
    const low: Liana = { x: 200, y: 64, length: 80 };
    const floor = levelOf([low], { floorRow: 11 });
    const walk = play(floor, runWith(floor, spawn(100, 176)), 400, right);
    expect(walk.some((s) => s.player.x > 190 && s.player.x < 210)).toBe(true);
    expect(walk.every((s) => s.lianas[0]!.phase === 'free' && s.player.liana === undefined)).toBe(true);
    // (b) A still moving platform whose top is y 176, in the open level: he stands and walks on it.
    const platform: MovingPlatform = { x0: 120, y0: 176, x1: 120, y1: 176, w: 160 };
    const open = levelOf([low], { platforms: [platform] });
    const on = play(open, runWith(open, spawn(130, 176)), 60, right);
    expect(on.every((s) => s.player.grounded)).toBe(true);
    expect(on.some((s) => s.player.x > 190 && s.player.x < 210)).toBe(true);
    expect(on.every((s) => s.lianas[0]!.phase === 'free' && s.player.liana === undefined)).toBe(true);
  });

  it('GDD-WLD-19 a liana swings the way he was moving', () => {
    expect(swungTo(lvl, { vx: -50, facing: 1 })).toBe(-1);
    expect(swungTo(lvl, { vx: 0, facing: -1 })).toBe(-1);
    expect(swungTo(lvl, { vx: 0, facing: 1 })).toBe(1);
    expect(swungTo(lvl, { vx: 30, facing: -1 })).toBe(1);
  });

  it('GDD-WLD-19 of two free grips he touches on one step, he catches the first in the level\'s order', () => {
    // Two grips at one height, 4 px apart (x 194 to 206 and 198 to 210): rising at x 202 his box (196 to 208) meets both on the same step.
    const near: Liana = { x: 204, y: 64, length: 64 };
    for (const order of [[L4, near], [near, L4]]) {
      const two = levelOf(order);
      const states = untilCaught(two, runWith(two, air(202, 200, { vy: -400 })), idle, 30);
      const caught = states[states.length - 1]!;
      expect(order.every((def) => touchesGrip(caught.player, def))).toBe(true);
      expect(caught.player.liana).toBe(0);
      expect(caught.lianas).toEqual([{ phase: 'held', k: 0, dir: 1 }, { phase: 'free' }]);
      expect(caught.player.x).toBe(order[0]!.x);
    }
  });

  it('GDD-WLD-19 a settling liana is not caught', () => {
    const start = (state: LianaState) => runWith(lvl, air(200, 160, { vy: -100 }), { lianas: [state] });
    const [settled] = play(lvl, start({ phase: 'settling', k: 10, dir: 1, s: 10 }), 1);
    expect(settled!.player.liana).toBeUndefined();
    expect(settled!.lianas[0]).toEqual({ phase: 'settling', k: 10, dir: 1, s: 11 });
    const [free] = play(lvl, start({ phase: 'free' }), 1);
    expect(free!.player.liana).toBe(0);
  });

  describe('GDD-WLD-19 the sources of a catch', () => {
    it('GDD-WLD-19 he catches from a jump, a glide, a wall kick, a stomp\'s bounce and a spring', () => {
      // A jump from a floor whose top is y 176, under the grip: he rises into it.
      const floor = levelOf([L4], { floorRow: 11 });
      const jumped = untilCaught(floor, runWith(floor, spawn(200, 176)), hold, 40);
      expect(jumped[0]!.player.takeoff).toBe('jump');
      expectCaughtAt(jumped[jumped.length - 1]!);

      // A glide: gliding at 70 px/s, falling onto the grip from above.
      const glide = levelOf([L4], { abilities: { glide: true, wallCling: false } });
      const gliding = runWith(glide, air(200, 100, { vy: 70, gliding: true, jumpHeldSteps: 30, jumpWasHeld: true }));
      const glided = untilCaught(glide, gliding, hold, 40);
      expect(glided[0]!.player.gliding).toBe(true);
      expectCaughtAt(glided[glided.length - 1]!);

      // A wall kick: off a wall tile beside the grip, flush against its right face (col 8 spans x 128 to 144).
      const wall = levelOf([{ x: 160, y: 100, length: 64 }], { abilities: { glide: false, wallCling: true }, tiles: Array.from({ length: 13 }, (_, i) => [8, 5 + i] as const) });
      const kicked = untilCaught(wall, runWith(wall, air(150, 215, { facing: -1 })), hold, 40);
      expect(kicked[0]!.player.takeoff).toBe('kick');
      expectCaughtAt(kicked[kicked.length - 1]!, { x: 160, y: 100, length: 64 });

      // A stomp's bounce: a Murciélago that hangs in the air (no loop) under him, right of the grip's column and below its box. He falls onto it
      // with jump held and steers left only once it has thrown him up, so only the bounce lifts him to the grip: the same steering from the same
      // step without the bat finds him under the grip, falling, and never catches.
      const bat: Enemy = { x: 226, y: 182, kind: 'murcielago' };
      const stomp = levelOf([L4], { enemies: [bat] });
      const fallen = play(stomp, runWith(stomp, air(226, 150, { vy: 100 })), 20, { move: 0, jumpHeld: true });
      const stompAt = fallen.findIndex((s) => s.stomped);
      expect(stompAt).toBeGreaterThanOrEqual(0);
      expect(fallen.slice(0, stompAt + 1).every((s) => s.player.liana === undefined)).toBe(true);
      const stomped = untilCaught(stomp, runWith(stomp, air(226, 150, { vy: 100 })), steerAfterStomp(stompAt + 1), 60);
      expect(stomped[stompAt]!.stomped).toBe(true);
      expect(stomped.length - 1).toBeGreaterThan(stompAt);
      expectCaughtAt(stomped[stomped.length - 1]!);
      const noBat = levelOf([L4]);
      expect(play(noBat, runWith(noBat, air(226, 150, { vy: 100 })), 60, steerAfterStomp(stompAt + 1)).every((s) => s.player.liana === undefined)).toBe(true);

      // A spring in the floor under the grip (its top is y 176): he walks onto it and is thrown up at it.
      const spring = levelOf([L4], { floorRow: 11, springs: [{ col: 12, row: 11 }] });
      const sprung = untilCaught(spring, runWith(spring, spawn(176, 176)), right, 80);
      expectCaughtAt(sprung[sprung.length - 1]!);
    });
  });

  it('GDD-WLD-19 a wall kick on the step he catches keeps its sound', () => {
    const def: Liana = { x: 160, y: 100, length: 64 };
    const wall = levelOf([def], { abilities: { glide: false, wallCling: true }, tiles: Array.from({ length: 13 }, (_, i) => [8, 5 + i] as const) });
    const states = untilCaught(wall, runWith(wall, air(150, 200, { facing: -1 })), hold, 40);
    expect(states).toHaveLength(1);
    expect(states[0]!.player).toMatchObject({ liana: 0, takeoff: 'kick' });
    const next = play(wall, states[0]!, 1, { move: 0, jumpHeld: true })[0]!;
    expect(next.player.liana).toBe(0);
    expect(next.player.takeoff).toBeUndefined();
  });

  it('GDD-WLD-19 the catch clears what the air carried', () => {
    // The step itself clears some of these (a press with coyote left jumps and uses both windows up; with glide and cling off it ends them), so the
    // sources are three states, each caught on its first step: what the step left is what the catch must clear.
    const catchOf = (l: Level, state: PlayerState, input: PlayerInput = hold): PlayerState => {
      const states = untilCaught(l, runWith(l, state), input, 5);
      expect(states).toHaveLength(1);
      return states[0]!.player;
    };
    // Coyote left, no press; then a jump remembered with no coyote left; the rest in both.
    const mixed = { vy: -50, bounced: true, kickLock: 3, kickedSide: -1 as const, wallGrace: 4, awningLate: 3, awningChain: 2, jumpHeldSteps: 9, jumpWasHeld: true };
    const coyote = catchOf(lvl, air(200, 150, { ...mixed, coyote: 4 }));
    expect(coyote.coyote).toBe(0);
    expect(coyote.bounced).toBe(false);
    expect(coyote.kickLock).toBeUndefined();
    expect(coyote.kickedSide).toBeUndefined();
    expect(coyote.wallGrace).toBeUndefined();
    expect(coyote.awningLate).toBeUndefined();
    expect(coyote.awningChain).toBeUndefined();
    expect(coyote.jumpHeldSteps).toBeUndefined();
    expect(catchOf(lvl, air(200, 150, { vy: -50, jumpBuffer: 5 }), idle).jumpBuffer).toBe(0);
    // Gliding on a falling glide, and clinging to a wall flush beside the grip (x 144 is the wall's face, the grip box starts at x 154).
    const glide = levelOf([L4], { abilities: { glide: true, wallCling: false } });
    expect(catchOf(glide, air(200, 121, { vy: 70, gliding: true, jumpHeldSteps: 30, jumpWasHeld: true })).gliding).toBe(false);
    const wall = levelOf([BESIDE], { abilities: { glide: false, wallCling: true }, tiles: WALL_TILES });
    const clinging = air(150, 170, { vy: 50, facing: -1 });
    expect(untilCaught(wall, runWith(wall, clinging), left, 5)[0]!.player.clinging).toBe(false);
    // The step before the catch left him clinging: the same state one step on from no liana.
    expect(step(clinging, left, wall.world, wall.abilities).clinging).toBe(true);
  });
});

describe('GDD-WLD-19 hanging', () => {
  const lvl = levelOf([L4]);

  it('GDD-WLD-19 he hangs under the grip as it swings', () => {
    // Drifting right at 60 px/s when he catches it, which the hang stops.
    const caught = untilCaught(lvl, risingUnder(lvl, { vx: 60 }));
    const start = caught[caught.length - 1]!;
    expect(caught[caught.length - 2]!.player.vx).toBeGreaterThan(0);
    const states = play(lvl, start, 240);
    states.forEach((s, j) => {
      const grip = gripAt(L4, held((j + 1) % 120));
      expect(s.player.x).toBeCloseTo(grip.x, 9);
      expect(s.player.y).toBeCloseTo(grip.y + 32, 9);
      expect(s.player).toMatchObject({ vx: 0, vy: 0, grounded: false, gliding: false, clinging: false, liana: 0 });
      expect(s.lianas[0]).toEqual({ phase: 'held', k: (j + 1) % 120, dir: 1 });
      expect(s.lives).toEqual(start.lives);
    });
  });

  it('GDD-WLD-19 left and right turn him and do nothing else', () => {
    const r = hanging(lvl, 0);
    const turns = [...Array.from({ length: 5 }, () => left), ...Array.from({ length: 5 }, () => right)];
    const states = play(lvl, r, 10, (i) => turns[i]!);
    states.forEach((s, i) => {
      const grip = gripAt(L4, held(i + 1));
      expect(s.player.facing).toBe(i < 5 ? -1 : 1);
      expect(s.player.x).toBeCloseTo(grip.x, 9);
      expect(s.player.y).toBeCloseTo(grip.y + 32, 9);
      expect(s.player.vx).toBe(0);
    });
  });

  it('GDD-WLD-19 his feet are no stomp while he hangs', () => {
    // A liana of 73 px over a floor whose top is y 176: he hangs with his feet at 169, 3 px under the top of a walker (10 px high) on it, within the
    // stomp's 4 px, and his hurtbox reaches into it: were his fall not stopped by the hang, the walker would be stomped.
    const low: Liana = { x: 200, y: 64, length: 73 };
    const floor = levelOf([low], { floorRow: 11, enemies: [{ x: 170, y: 176 }] });
    const falling = runWith(floor, air(200, 120, { vy: 100 }));
    const caught = untilCaught(floor, falling, idle, 30);
    expect(caught[caught.length - 2]!.player.vy).toBeGreaterThan(0);
    expect(caught[caught.length - 1]!.player.vy).toBe(0);
    expect(caught.every((s) => !s.stomped)).toBe(true);
    const after = play(floor, caught[caught.length - 1]!, 200);
    const hit = after.findIndex((s) => s.phase === 'respawning');
    expect(hit).toBeGreaterThanOrEqual(0);
    expect(after[hit]!.stomped).toBe(false);
    expect(after[hit]!.lives.lives).toBe(caught[0]!.lives.lives - 1);
    expect(after[hit]!.enemies[0]!.alive).toBe(true);
    // Nor is the fall the step would make from where he hangs: a Murciélago (no loop) whose top is 0.1 px under his feet, which a fall of 0.16 px
    // would touch, is no stomp and no hit.
    const under = levelOf([L4], { enemies: [{ x: 200, y: 164.05, kind: 'murcielago' }] });
    const [near] = play(under, hanging(under, 0), 1);
    expect(near!.stomped).toBe(false);
    expect(near!.enemies[0]!.alive).toBe(true);
    expect(near!.phase).toBe('playing');
    expect(near!.player).toMatchObject({ liana: 0, vy: 0 });
    // A spike tile his hurtbox touches at the turn (col 15, row 8: its lower half is y 136 to 144) is a hit too.
    const spiked = levelOf([L4], { spikes: [{ col: 15, row: 8 }] });
    const swung = play(spiked, hanging(spiked, 0), 60);
    const spiking = swung.findIndex((s) => s.phase === 'respawning');
    expect(spiking).toBeGreaterThanOrEqual(0);
    expect(swung[spiking]!.lives.lives).toBe(swung[0]!.lives.lives - 1);
  });

  it('GDD-WLD-19 the claw and the Fuego work as he hangs', () => {
    // A Murciélago with no loop hangs in the air in front of him (a walker cannot stand there); invulnerable, so only the claw matters.
    const bat: Enemy = { x: 220, y: 140, kind: 'murcielago' };
    const lvlBat = levelOf([L4], { enemies: [bat] });
    const clawed = play(lvlBat, hanging(lvlBat, 0, { run: { invulnerable: 300 } }), 20, (i) => ({ move: 0, jumpHeld: false, claw: i === 0 }));
    expect(clawed.every((s) => s.player.liana === 0)).toBe(true);
    expect(clawed.some((s) => !s.enemies[0]!.alive)).toBe(true);
    const base = play(lvlBat, hanging(lvlBat, 0, { run: { invulnerable: 300 } }), 20);
    expect(base.every((s) => s.enemies[0]!.alive)).toBe(true);
    // The Fuego: a press spits a fireball the way he faces.
    const fuego = play(lvl, hanging(lvl, 0, { run: { power: 'fuego' } }), 1, { move: 0, jumpHeld: false, fuego: true })[0]!;
    expect(fuego.fireballs).toHaveLength(1);
    expect(fuego.fireballs[0]!.vx).toBeGreaterThan(0);
    const back = play(lvl, hanging(lvl, 0, { run: { power: 'fuego' }, player: { facing: -1 } }), 1, { move: 0, jumpHeld: false, fuego: true })[0]!;
    expect(back.fireballs[0]!.vx).toBeLessThan(0);
  });

  it('GDD-WLD-19 nothing lands him or throws him while he hangs', () => {
    // His feet are at y 160 at the bottom and 141 at the turns: they cross a top at y 150 on every swing. A platform's or a cart's landing is in the
    // run's `landed`, which the hang replaces (the knife-edge stomp case of "his feet are no stomp while he hangs" holds that line); no glide or
    // cling reaches him either, as no step's result does: "the catch clears what the air carried" holds the hang's own fields. An awning reads
    // the step on its own, so it is tested here.
    const cloth: Awning = { x: 120, y: 150, w: 200 };
    const withAwning = levelOf([L4], { awnings: [cloth] });
    const onAwning = play(withAwning, hanging(withAwning, 0), 240);
    expect(onAwning.every((s) => s.player.liana === 0 && !s.player.grounded)).toBe(true);
    expect(onAwning.every((s) => s.awningBounce === null)).toBe(true);
  });
});

describe('GDD-WLD-19 the let-go', () => {
  const lvl = levelOf([L4]);
  /** A body falling slowly onto L4's grip from above: caught a dozen steps in. */
  const falling = (): RunState => runWith(lvl, air(200, 100, { vy: 0 }));

  it('GDD-WLD-19 a fresh jump press lets go with a jump that keeps the grip\'s speed', () => {
    const [go] = play(lvl, beforeStep(lvl, 10), 1, hold);
    const grip = gripAt(L4, held(10));
    const jump = floorJump();
    expect(go!.player.takeoff).toBe('jump');
    expect(go!.player.carry).toBeCloseTo(126.3472, 4);
    expect(go!.player.vx).toBe(go!.player.carry);
    expect(go!.player.liana).toBeUndefined();
    expect(go!.lianas[0]).toEqual({ phase: 'settling', k: 10, dir: 1, s: 0 });
    expect(go!.player.x).toBeCloseTo(226.5975, 4);
    expect(go!.player.x).toBeCloseTo(grip.x + go!.player.carry! / 60, 9);
    expect(go!.player.y).toBeCloseTo(grip.y + 32 + jump.dy, 9);
    expect(go!.player.vy).toBe(jump.vy);
  });

  it('GDD-WLD-19 the let-go is a jump only on a press the game saw', () => {
    // (a) Jump held from before the catch through 60 hanging steps: still hanging; released one step and pressed: lets go on the press step.
    const heldIn = untilCaught(lvl, risingUnder(lvl, { jumpWasHeld: true }), hold, 30);
    const caught = heldIn[heldIn.length - 1]!;
    const hung = play(lvl, caught, 60, hold);
    expect(hung.every((s) => s.player.liana === 0)).toBe(true);
    const [off] = play(lvl, hung[59]!, 1, idle);
    expect(off!.player.liana).toBe(0);
    const [go] = play(lvl, off!, 1, hold);
    expect(go!.player.liana).toBeUndefined();
    expect(go!.player.takeoff).toBe('jump');
    // (b) A press 3 steps before the catch, released, nothing more: no let-go in 60 steps.
    const at = catchIndex(lvl, falling());
    const early = untilCaught(lvl, falling(), (i) => ({ move: 0, jumpHeld: i === at - 3 }), 40);
    expect(early).toHaveLength(at + 1);
    const wait = play(lvl, early[at]!, 60, idle);
    expect(wait.every((s) => s.player.liana === 0 && s.lianas[0]!.phase === 'held')).toBe(true);
    // (c) A press on the catch step itself, held: no let-go until released and pressed again.
    const onCatch = untilCaught(lvl, falling(), (i) => (i >= at ? hold : idle), 40);
    expect(onCatch).toHaveLength(at + 1);
    const kept = play(lvl, onCatch[at]!, 60, hold);
    expect(kept.every((s) => s.player.liana === 0)).toBe(true);
    const [released] = play(lvl, kept[59]!, 1, idle);
    expect(released!.player.liana).toBe(0);
    expect(play(lvl, released!, 1, hold)[0]!.player.liana).toBeUndefined();
    // (d) A jump held across a pause (`resumeHeld`) is marked as held: no let-go until it is pressed again.
    const waiting = beforeStep(lvl, 5);
    expect(play(lvl, waiting, 1, hold)[0]!.player.liana).toBeUndefined();
    const resumed = resumeHeld(waiting, { move: 0, jumpHeld: true });
    expect(play(lvl, resumed, 10, hold).every((s) => s.player.liana === 0)).toBe(true);
  });

  it('GDD-WLD-19 the let-go jump is cut short on release', () => {
    const released = apexOf(flyFrom(lvl, 10, { held: 3 }));
    const full = apexOf(flyFrom(lvl, 10));
    expect(released).toBeGreaterThan(full);
  });

  it('GDD-WLD-19 the let-go jump is cut short after a spring\'s catch', () => {
    const spring = levelOf([L4], { floorRow: 11, springs: [{ col: 12, row: 11 }] });
    const sprung = untilCaught(spring, runWith(spring, spawn(176, 176)), right, 80);
    // Caught rising from the spring's launch: the step before it he is still `bounced`.
    expect(sprung[sprung.length - 2]!.player.bounced).toBe(true);
    const start = sprung[sprung.length - 1]!;
    const states = play(spring, start, 200, (i) => (i < 9 ? idle : { move: 0, jumpHeld: i < 12 }));
    expect(states[9]!.player.takeoff).toBe('jump');
    expect(apexOf(states.slice(9))).toBeCloseTo(apexOf(flyFrom(lvl, 10, { held: 3 })), 9);
  });

  it('GDD-WLD-19 held on, the jump button opens the glide after a let-go', () => {
    const glide = levelOf([L4], { abilities: { glide: true, wallCling: false } });
    const states = flyFrom(glide, 10);
    const first = states.findIndex((s) => s.player.vy > 0);
    expect(first).toBeGreaterThan(6);
    expect(states[first]!.player.gliding).toBe(true);
    expect(states.slice(0, first).every((s) => s.player.gliding === false)).toBe(true);
    expect(flyFrom(lvl, 10).every((s) => s.player.gliding === false)).toBe(true);
  });

  it('GDD-WLD-19 the carry rule steers the fling', () => {
    const none = flungPlayers(lvl, 0);
    const forward = flungPlayers(lvl, 1);
    expect(forward.map((p) => p.x)).toEqual(none.map((p) => p.x));
    const carry = flingSpeed(L4, held(1), 1);
    const back = flungPlayers(lvl, -1);
    for (let i = 1; i < 10; i++) expect(back[i]!.vx).toBeLessThan(back[i - 1]!.vx);
    expect(back.every((p) => p.vx >= carry - RUN.maxSpeed - 1e-9)).toBe(true);
    expect(back[19]!.vx).toBeCloseTo(carry - RUN.maxSpeed, 9);
  });

  it('GDD-WLD-19 at the turn the fling goes the way he faces', () => {
    expect(carryAtStep(lvl, 30)).toBe(60);
    expect(carryAtStep(lvl, 30, { before: left })).toBe(-60);
    expect(carryAtStep(lvl, 30, { on: left })).toBe(-60);
    expect(carryAtStep(lvl, 90)).toBe(60);
    expect(carryAtStep(lvl, 90, { before: left })).toBe(-60);
  });

  it('GDD-WLD-19 the let-go after a wall kick steers at once', () => {
    const def: Liana = { x: 160, y: 100, length: 64 };
    const wall = levelOf([def], { abilities: { glide: false, wallCling: true }, tiles: Array.from({ length: 13 }, (_, i) => [8, 5 + i] as const) });
    const kicked = untilCaught(wall, runWith(wall, air(150, 215, { facing: -1 })), hold, 40);
    const before = kicked[kicked.length - 2]!;
    expect(before.player.kickLock).toBeGreaterThan(0);
    const waiting = play(wall, kicked[kicked.length - 1]!, 4, idle);
    const [go] = play(wall, waiting[3]!, 1, { move: -1, jumpHeld: true });
    expect(go!.lianas[0]).toMatchObject({ phase: 'settling', k: 5 });
    // Steered by the carry rule from the let-go step: against the carry he slows at the air acceleration; a lock would keep it.
    expect(go!.player.vx).toBeCloseTo(go!.player.carry! - RUN.airAccel / 60, 9);
  });
});

describe('GDD-WLD-19 the let-go meets the rest of the game', () => {
  const lvl = levelOf([L4]);
  it('GDD-WLD-19 the catch frees the side he kicked off', () => {
    const wall = levelOf([BESIDE], { abilities: { glide: false, wallCling: true }, tiles: WALL_TILES });
    // He kicks off the wall on his left from x 150 (flush against its face), so `kickedSide` is -1 and he rises into the grip and swings right.
    const caught = untilCaught(wall, runWith(wall, air(150, 215, { facing: -1 })), hold, 40);
    expect(caught[0]!.player.kickedSide).toBe(-1);
    const start = caught[caught.length - 1]!;
    expect(start.player.kickedSide).toBeUndefined();
    // Hanging to step 59, he lets go on step 60 (the bottom, going left, fastest) pressing left: he flies back to the same wall, slides down it
    // (pressing into it) and presses jump there.
    const hung = play(wall, start, 59, idle);
    const flown = play(wall, hung[58]!, 120, (i, r) => {
      if (i < 3) return { move: -1, jumpHeld: true };
      return { move: -1, jumpHeld: r.player.clinging === true && !r.player.jumpWasHeld };
    });
    const slid = flown.findIndex((s) => s.player.clinging === true);
    expect(slid).toBeGreaterThan(3);
    const kick = flown.findIndex((s) => s.player.takeoff === 'kick');
    expect(kick).toBe(slid + 1);
    expect(flown[kick]!.player.vx).toBeGreaterThan(0);
    expect(flown[kick]!.player.vy).toBeLessThan(0);
  });

  it('GDD-WLD-19 a let-go in an awning\'s late window is a plain jump', () => {
    const cloth: Awning = { x: 320, y: 250, w: 64 };
    const awning = levelOf([L4], { awnings: [cloth] });
    const caught = untilCaught(awning, runWith(awning, air(200, 128, { vy: 50, awningLate: 3, awningLateTier: 2 })), idle, 5);
    expect(caught).toHaveLength(1);
    const plain = play(lvl, beforeStep(lvl, 10), 1, hold)[0]!;
    const waiting = play(awning, caught[0]!, 9, idle);
    const [go] = play(awning, waiting[8]!, 1, hold);
    expect(go!.player.vy).toBe(plain.player.vy);
    expect(go!.awningBounce).toBeNull();
  });

  it('GDD-WLD-19 after a let-go an awning\'s chain starts again', () => {
    const cloth: Awning = { x: 200, y: 240, w: 240 };
    const awning = levelOf([L4], { awnings: [cloth] });
    const caught = untilCaught(awning, runWith(awning, air(200, 128, { vy: 50, awningChain: 2 })), idle, 5);
    expect(caught).toHaveLength(1);
    const waiting = play(awning, caught[0]!, 9, idle);
    const flight = play(awning, waiting[8]!, 100, hold);
    const bounce = flight.find((s) => s.awningBounce !== null);
    expect(bounce?.awningBounce).toMatchObject({ awning: 0, tier: 1 });
  });

  it('GDD-WLD-19 an empty liana is free again 60 steps after the let-go', () => {
    const N = 10;
    const flight = play(lvl, beforeStep(lvl, 10), 80, (i) => ({ move: 0, jumpHeld: i === 0 }));
    for (let s = 0; s < 60; s++) expect(flight[s]!.lianas[0]).toEqual({ phase: 'settling', k: N, dir: 1, s });
    expect(flight[60]!.lianas[0]).toEqual({ phase: 'free' });
    // A body in the air on its grip is not caught on step N + 59, and is on step N + 60.
    expect(play(lvl, placedOnGrip(flight[58]!), 1)[0]!.player.liana).toBeUndefined();
    expect(play(lvl, placedOnGrip(flight[59]!), 1)[0]!.player.liana).toBe(0);
  });

  it('GDD-WLD-19 a chain of two lianas', () => {
    // Anchors 6 tiles apart: the fling from the first at step 1 puts him in the second's grip box on the way down.
    const second: Liana = { x: L4.x + 6 * TILE, y: 64, length: 64 };
    const chain = levelOf([L4, second]);
    const states = play(chain, beforeStep(chain, 1), 80, hold);
    const at = states.findIndex((s) => s.player.liana === 1);
    expect(at).toBeGreaterThan(0);
    expect(states[at]!.lianas[0]!.phase).toBe('settling');
    expect(states[at]!.lianas[1]).toEqual({ phase: 'held', k: 0, dir: 1 });
    expect(states.slice(0, at).every((s) => s.player.liana === undefined || s.player.liana === 0)).toBe(true);
    expect(states[at]!.lives).toEqual(startRun(chain).lives);
  });

  it('GDD-WLD-19 after a let-go a stomp with jump held bounces at the boost', () => {
    // A Murciélago with no loop hangs on the let-go's way down; jump is held, so the stomp throws him up at the boost.
    const bat: Enemy = { x: 276, y: 150, kind: 'murcielago' };
    const stomp = levelOf([L4], { enemies: [bat] });
    const states = play(stomp, beforeStep(stomp, 1), 60, hold);
    const at = states.findIndex((s) => s.stomped);
    expect(at).toBeGreaterThan(0);
    expect(states[at]!.player.vy).toBe(-STOMP.boostBounce);
  });
});

describe('GDD-WLD-19 a hit takes him off the liana', () => {
  it('GDD-WLD-19 a hit the taco absorbs takes him off the liana', () => {
    const { lvl, r } = bumpedAt(208, 'taco');
    const states = play(lvl, r, 8);
    expect(states[0]!.player.liana).toBeUndefined();
    expect(states[0]!.player.vx).toBe(-HIT.knockback);
    expect(states[0]!.lianas[0]).toEqual({ phase: 'settling', k: 1, dir: 1, s: 0 });
    expect(states[0]!.invulnerable).toBe(HIT.invulnerableSteps);
    expect(states[0]!.power).toBe('base');
    expect(states[0]!.phase).toBe('playing');
    expect(states.slice(1, 4).every((s) => s.player.vy > 0 && s.player.liana === undefined)).toBe(true);
    // The other side: an enemy on his left pushes him right.
    const other = bumpedAt(196, 'taco');
    const pushed = play(other.lvl, other.r, 1)[0]!;
    expect(pushed.player.vx).toBe(HIT.knockback);
  });

  it('GDD-WLD-19 a hit the taco absorbs on the catch step takes him off at once', () => {
    // Falling onto the grip from above: his box first meets it with his feet at about y 123, and the hang puts them at 160. A Murciélago (no loop)
    // whose box the hanging body reaches, and the falling one never did, hits him on the catch step itself.
    const bat: Enemy = { x: 200, y: 150, kind: 'murcielago' };
    const hitLvl = levelOf([L4], { enemies: [bat] });
    const start = runWith(hitLvl, air(200, 100, { vy: 70 }), { power: 'taco' });
    const states = play(hitLvl, start, 30);
    const off = states.findIndex((s) => s.lianas[0]!.phase !== 'free');
    expect(off).toBeGreaterThan(0);
    expect(states.slice(0, off).every((s) => s.power === 'taco' && s.player.liana === undefined)).toBe(true);
    // That step he was caught (the liana held at its step 0) and hit: it settles from step 0, and he is off it, knocked back, the taco gone.
    expect(states[off]!.lianas[0]).toEqual({ phase: 'settling', k: 0, dir: 1, s: 0 });
    expect(states[off]!.player.liana).toBeUndefined();
    expect(states[off]!.player.y).toBeCloseTo(gripAt(L4, held(0)).y + 32, 9);
    expect(Math.abs(states[off]!.player.vx)).toBe(HIT.knockback);
    expect(states[off]!.power).toBe('base');
    expect(states[off]!.phase).toBe('playing');
  });

  it('GDD-WLD-19 after a hit takes him off, the air gives no jump', () => {
    // (a) Caught on his first step with 4 steps of coyote time left, as just after walking off a ledge: the hit comes on hanging step 5, a press
    // follows at once.
    const bat: Enemy = { x: 224.5, y: 140, kind: 'murcielago' };
    const a = levelOf([L4], { enemies: [bat] });
    const caught = untilCaught(a, runWith(a, air(200, 128, { vy: 50, coyote: 4 }), { power: 'taco' }), idle, 5);
    expect(caught).toHaveLength(1);
    const hung = play(a, caught[0]!, 4, idle);
    const [off] = play(a, hung[3]!, 1, idle);
    expect(off!.player.liana).toBeUndefined();
    const after = play(a, off!, 6, (i) => ({ move: 0, jumpHeld: i === 0 }));
    expect(after.every((s) => s.player.takeoff === undefined && s.player.vy > 0)).toBe(true);
    // (b) A press on the catch step is no jump buffered for the landing: the floor is 2 px under his feet (a 78 px liana, floor y 176).
    const low: Liana = { x: 200, y: 64, length: 78 };
    const b = levelOf([low], { floorRow: 11, enemies: [{ x: 227, y: 158, kind: 'murcielago' }] });
    const start = runWith(b, air(200, 100, { vy: 0 }), { power: 'taco' });
    const at = untilCaught(b, start).length - 1;
    const pressed = untilCaught(b, start, (i) => ({ move: 0, jumpHeld: i === at }), 40);
    expect(pressed).toHaveLength(at + 1);
    const wait = play(b, pressed[at]!, 4, idle);
    const [gone] = play(b, wait[3]!, 1, idle);
    expect(gone!.player.liana).toBeUndefined();
    const fall = play(b, gone!, 20, idle);
    expect(fall.some((s) => s.player.grounded)).toBe(true);
    expect(fall.every((s) => s.player.takeoff === undefined && s.player.vy >= 0)).toBe(true);
  });

  it('GDD-WLD-19 after a hit takes him off, a held jump opens no glide', () => {
    const bat: Enemy = { x: 224.5, y: 140, kind: 'murcielago' };
    const glide = levelOf([L4], { abilities: { glide: true, wallCling: false }, enemies: [bat] });
    const start = runWith(glide, air(200, 128, { vy: 50 }), { power: 'taco' });
    const caught = untilCaught(glide, start, hold, 5);
    expect(caught[0]!.player.jumpHeldSteps).toBeUndefined();
    const states = play(glide, caught[caught.length - 1]!, 40, hold);
    const off = states.findIndex((s) => s.player.liana === undefined);
    expect(off).toBe(4);
    const fall = states.slice(off);
    expect(fall.some((s) => s.player.vy > 0 && !s.player.grounded)).toBe(true);
    expect(fall.every((s) => s.player.gliding === false)).toBe(true);
  });

  it('GDD-WLD-19 after a hit takes him off, no kick off a wall he left', () => {
    const bat: Enemy = { x: 224.5, y: 140, kind: 'murcielago' };
    const cling = levelOf([L4], { abilities: { glide: false, wallCling: true }, enemies: [bat] });
    const start = runWith(cling, air(200, 128, { vy: 50, wallSide: -1, wallGrace: 6 }), { power: 'taco' });
    const caught = untilCaught(cling, start, idle, 5);
    const hung = play(cling, caught[0]!, 4, idle);
    const [off] = play(cling, hung[3]!, 1, idle);
    expect(off!.player.liana).toBeUndefined();
    const after = play(cling, off!, 4, (i) => ({ move: 0, jumpHeld: i === 0 }));
    expect(after.every((s) => s.player.takeoff !== 'kick' && s.player.vx < 0)).toBe(true);
  });

  it('GDD-WLD-19 a lost life stands every liana at rest', () => {
    const second: Liana = { x: 100, y: 64, length: 64 };
    const bat: Enemy = { x: 208, y: 140, kind: 'murcielago' };
    const lvl = levelOf([L4, second], { enemies: [bat] });
    const r = hanging(lvl, 0, { run: { lianas: [held(0), { phase: 'settling', k: 5, dir: -1, s: 3 }] } });
    const states = play(lvl, r, 120);
    expect(states[0]!.phase).toBe('respawning');
    const back = states.findIndex((s) => s.phase === 'playing');
    expect(back).toBeGreaterThan(0);
    expect(states[back]!.lianas).toEqual([{ phase: 'free' }, { phase: 'free' }]);
    expect(states[back]!.player.liana).toBeUndefined();
    expect(states[back]!.player).toMatchObject({ x: lvl.spawn.x, y: lvl.spawn.y });
    expect(states[back]!.lives.lives).toBe(r.lives.lives - 1);
  });

  it('GDD-WLD-19 while he hangs he catches no other liana', () => {
    // Liana 1's rest grip (245, 144) sits where liana 0's swing takes his body at the forward turn (245.25, y 109 to 141).
    const other: Liana = { x: 245, y: 64, length: 80 };
    const two = levelOf([L4, other]);
    const probe = hang(spawn(0, 0), idle, L4, held(30), 0);
    expect(touchesGrip(probe, other)).toBe(true);
    const states = play(two, hanging(two, 0), 240);
    expect(states.every((s) => s.player.liana === 0)).toBe(true);
    expect(states.every((s) => s.lianas[1]!.phase === 'free')).toBe(true);
  });
});

describe('GDD-WLD-19 the functions the run calls', () => {
  it('GDD-WLD-19 the catch and the let-go on their own', () => {
    const state = held(10);
    const player = air(220, 150, { vx: 40, facing: 1, takeoff: 'kick' });
    const caught = catchLianas([L4], [{ phase: 'free' }], air(200, 160, { vx: -20 }), idle);
    expect(caught.player.liana).toBe(0);
    expect(caught.lianas[0]).toEqual({ phase: 'held', k: 0, dir: -1 });
    expect(catchLianas([L4], [{ phase: 'free' }], spawn(200, 160), idle)).toEqual({ player: spawn(200, 160), lianas: [{ phase: 'free' }] });
    const gone = letGo(player, hold, L4, state);
    expect(gone).toMatchObject({ carry: flingSpeed(L4, state, 1), coyote: 1 });
    expect(gone.liana).toBeUndefined();
    expect(letGo(player, left, L4, state).facing).toBe(-1);
  });
});
