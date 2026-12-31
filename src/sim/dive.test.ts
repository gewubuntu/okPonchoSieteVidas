import { describe, expect, it } from 'vitest';
import type { Enemy } from './enemy';
import { hang, type HeldLiana, type Liana } from './liana';
import { endDive, flatWorld, overDryGround, spawn, step, type Abilities, type PlayerInput, type PlayerState, type World } from './movement';
import type { MovingPlatform } from './platform';
import { startRun, stepRun, type Level, type RunState } from './run';
import type { Spring } from './spring';
import { parseTiles } from './tilemap';

// GDD-MOV-10: the dive in the air. The expected numbers are the GDD's: a tap is a press let go within 12 steps, counted from the 6th step
// after a take-off or a ledge; 4 steps of tuck, then 480 px/s (8 px a step); across at most 60 px/s; 30 px of dry ground keep the early
// jump; a dive's stomp gives the 410 px/s bounce.
const ABIL: Abilities = { glide: true, wallCling: true, dive: true };
const idle: PlayerInput = { move: 0, jumpHeld: false };
const hold: PlayerInput = { move: 0, jumpHeld: true };
const left: PlayerInput = { move: -1, jumpHeld: false };
const right: PlayerInput = { move: 1, jumpHeld: false };
/** A floor far below everything. */
const deep = flatWorld(1600);
/** A floor whose top is y 160, under the whole width. */
const low = flatWorld(160);
/** No ground at all. */
const open: World = { solidTile: () => false };
/** A wall (everything left of x = 0) and a floor at y = 0. */
const walled: World = { solidTile: (tx, ty) => tx < 0 || ty >= 0 };
const FIELDS = ['dive', 'airSteps', 'tapKept', 'pressSpent', 'thud'] as const;

/** Poncho in the air. */
const inAir = (o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(100, 100), grounded: false, coyote: 0, ...o });
/** In the air long enough to tap at once. */
const ready = (o: Partial<PlayerState> = {}): PlayerState => inAir({ airSteps: 6, ...o });
/** In the drop: a dive past its tuck. */
const dropping = (o: Partial<PlayerState> = {}): PlayerState => ready({ dive: 5, vy: 480, ...o });
/** Jump held for a step, not yet let go: the next step without it is a tap. */
const pressedOnce = (o: Partial<PlayerState> = {}): PlayerState => ready({ jumpWasHeld: true, jumpHeldSteps: 1, ...o });
/** Every state from `s`, one per input. */
function play(s: PlayerState, inputs: readonly PlayerInput[], world: World = deep, abilities: Abilities = ABIL): PlayerState[] {
  const out: PlayerState[] = [];
  for (const input of inputs) out.push((s = step(s, input, world, abilities)));
  return out;
}
const times = (n: number, input: PlayerInput): PlayerInput[] => Array.from({ length: n }, () => input);
const last = (states: readonly PlayerState[]): PlayerState => states[states.length - 1]!;
const dives = (states: readonly PlayerState[]): number[] => states.flatMap((s, i) => (s.dive === undefined ? [] : [i]));
/** A jump from the floor at y 160: the take-off is step 0. */
const fromFloor = (inputs: readonly PlayerInput[], world: World = low): PlayerState[] => play(spawn(100, 160), inputs, world);
/** A walk to the right off the floor of `ledge` (it ends at x 160): the state on the first step in the air, its step 0. */
const ledge: World = { solidTile: (tx, ty) => ty >= 10 && tx < 10 };
function walkOff(): PlayerState {
  let s = spawn(150, 160);
  for (let i = 0; i < 60 && s.grounded; i++) s = step(s, right, ledge, ABIL);
  expect(s.grounded).toBe(false);
  return s;
}

describe('GDD-MOV-10 the dive: the tap', () => {
  it('GDD-MOV-10 a tap in the air tucks him for 4 steps and then drops him 8 px a step', () => {
    const falling = last(play(inAir(), times(20, idle)));
    expect(falling.airSteps).toBe(6);
    const pressed = step(falling, hold, deep, ABIL);
    expect(pressed.dive).toBeUndefined();
    let s = step(pressed, idle, deep, ABIL);
    expect(s).toMatchObject({ jumpBuffer: 0, kickLock: 0 });
    for (const n of [1, 2, 3, 4]) {
      expect(s).toMatchObject({ dive: n, vy: 0, y: pressed.y });
      s = step(s, idle, deep, ABIL);
    }
    expect(s).toMatchObject({ dive: 5, vy: 480, y: pressed.y + 8 });
    s = step(s, idle, deep, ABIL);
    expect(s).toMatchObject({ dive: 6, vy: 480, y: pressed.y + 16 });
  });

  it('GDD-MOV-10 a press held 12 steps dives when it is let go, out of the glide it had begun', () => {
    const s = play(last(play(inAir(), times(20, idle))), [...times(12, hold), idle]);
    expect(s[6]).toMatchObject({ gliding: true, vy: 70 });
    expect(last(s)).toMatchObject({ dive: 1, vy: 0, gliding: false });
    expect(dives(s)).toEqual([12]);
  });

  it('GDD-MOV-10 a press held 13 steps is a glide and no tap', () => {
    const s = play(last(play(inAir(), times(20, idle))), [...times(13, hold), ...times(12, idle)]);
    expect(s[12]).toMatchObject({ gliding: true, vy: 70 });
    expect(dives(s)).toEqual([]);
    expect(s[13]).not.toHaveProperty('tapKept');
  });

  it('GDD-MOV-10 a press held 13 steps is no tap with the glide locked away either', () => {
    const s = play(last(play(inAir(), times(20, idle))), [...times(13, hold), ...times(12, idle)], deep, { dive: true, glide: false });
    expect(dives(s)).toEqual([]);
  });

  it('GDD-MOV-10 no press is no tap', () => {
    expect(dives(play(inAir(), times(20, idle)))).toEqual([]);
  });

  it('GDD-MOV-10 only with the ability', () => {
    const none = { glide: true, wallCling: true };
    const inputs = [...times(5, hold), ...times(2, idle), hold, idle, ...times(3, hold), ...times(60, idle)];
    const states = [...play(spawn(100, 160), inputs, low, none), ...play(inAir({ x: 6, y: -300 }), inputs, walled, none)];
    expect(states.some((s) => s.grounded)).toBe(true);
    for (const s of states) for (const key of FIELDS) expect(Object.keys(s)).not.toContain(key);
  });

  it('GDD-MOV-10 counts from the 6th step after a take-off: a tap let go sooner is kept for it', () => {
    // Take-off step 0, let go at step 2, pressed at 3, let go at step `r`.
    for (const r of [4, 5, 6, 7]) {
      const states = fromFloor([hold, hold, idle, ...times(r - 3, hold), ...times(9 - r, idle)]);
      const start = Math.max(r, 6);
      expect(states[0]).toMatchObject({ takeoff: 'jump', airSteps: 0 });
      expect(states[start]).toMatchObject({ dive: 1, grounded: false });
      expect(dives(states)[0]).toBe(start);
      for (let i = r; i < start; i++) expect(states[i]!.tapKept).toBe(true);
      expect(states[start]).not.toHaveProperty('tapKept');
    }
  });

  it('GDD-MOV-10 counts the steps from a ledge he walked off', () => {
    const off = walkOff();
    expect(off.airSteps).toBe(0);
    const states = play(off, [...times(5, idle), hold, idle], ledge);
    expect(states.map((s) => s.airSteps)).toEqual([1, 2, 3, 4, 5, 6, 6]);
    expect(states[5]!.takeoff).toBeUndefined();
    expect(dives(states)).toEqual([6]);
  });

  it('GDD-MOV-10 a jump in coyote time is a jump and never a dive', () => {
    const states = play(walkOff(), [...times(4, idle), hold, ...times(15, idle)], ledge);
    expect(states[4]).toMatchObject({ takeoff: 'jump', airSteps: 0 });
    expect(dives(states)).toEqual([]);
  });

  it('GDD-MOV-10 the take-off press let go is no tap', () => {
    const states = fromFloor([...times(3, hold), ...times(40, idle)]);
    expect(states[0]!.takeoff).toBe('jump');
    expect(last(states).grounded).toBe(true);
    expect(dives(states)).toEqual([]);
  });

  it('GDD-MOV-10 a buffered jump whose press is let go in the air is no tap', () => {
    // A crust is no dry ground, so only the take-off spends the press.
    const crust: World = { solidTile: (_tx, ty) => ty >= 10, crustAt: () => true };
    const states = play(ready({ y: 144, vy: 360 }), [...times(5, hold), ...times(30, idle)], crust);
    expect(states[0]!.pressSpent).toBeUndefined();
    expect(states[3]!.takeoff).toBe('jump');
    expect(states[5]!.grounded).toBe(false);
    expect(dives(states)).toEqual([]);
  });

  it('GDD-MOV-10 a tap let go on the step he walks off a ledge is none', () => {
    const edge: PlayerState = { ...spawn(170, 160), jumpWasHeld: true, jumpHeldSteps: 6 };
    const s = step(edge, idle, ledge, ABIL);
    expect(s.grounded).toBe(false);
    expect(s).not.toHaveProperty('tapKept');
  });

  it('GDD-MOV-10 a tap in a dive does nothing', () => {
    const states = play(dropping(), [hold, idle, idle, idle]);
    expect(states.map((s) => s.dive)).toEqual([6, 7, 8, 9]);
    expect(states.map((s) => s.y)).toEqual([108, 116, 124, 132]);
    expect(states.map((s) => s.vy)).toEqual([480, 480, 480, 480]);
  });
});

/** A tap pressed with his feet at `y`, falling at `vy`. */
const tapAt = (y: number, world: World = low, vy = 360) => {
  const [press, release] = play(ready({ y, vy }), [hold, idle], world);
  return { press: press!, release: release! };
};
/** A world with ground in column `col` of row 10 alone. */
const column = (col: number): World => ({ solidTile: (tx, ty) => tx === col && ty === 10 });
/** A floor at row 10 under water whose surface is at `surface`. */
const under = (surface: number): World => ({ solidTile: (_tx, ty) => ty >= 10, waterAt: (_x, y) => (y > surface ? surface : null) });
/** A world with a slope along row `row` and nothing else. */
const slope = (row: number): World => ({ solidTile: () => false, slopeAt: (_tx, ty) => (ty === row ? '/' : null) });

describe('GDD-MOV-10 the dive: dry ground keeps the early jump', () => {
  it('GDD-MOV-10 a press while falling under 30 px over the floor is no tap', () => {
    expect(tapAt(131).press.pressSpent).toBe(true);
    expect(tapAt(131).release.dive).toBeUndefined();
    expect(tapAt(130.5).release.dive).toBeUndefined();
    expect(tapAt(130).press.pressSpent).toBeUndefined();
    expect(tapAt(130).release.dive).toBe(1);
    expect(tapAt(129).release.dive).toBe(1);
    // Falling, however slowly.
    expect(tapAt(140, low, 1).press.pressSpent).toBe(true);
  });

  it('GDD-MOV-10 an early jump over dry ground still jumps and is no dive', () => {
    // Wherever a quick press is no tap at terminal velocity, the buffer still jumps: no press is lost between the two.
    for (const y of [130.5, 131, 140, 159]) {
      const states = play(ready({ y, vy: 360 }), [hold, hold, ...times(20, idle)], low);
      expect(states.some((s) => s.takeoff === 'jump')).toBe(true);
      expect(dives(states)).toEqual([]);
    }
  });

  it('GDD-MOV-10 a press made high and let go near the floor is a tap', () => {
    const states = play(ready({ y: 112, vy: 360 }), [...times(5, hold), idle], low);
    // His last held step is well inside the 30 px over the floor: only where the press was made counts.
    expect(overDryGround(low, 100, states[0]!.y)).toBe(false);
    expect(overDryGround(low, 100, states[4]!.y)).toBe(true);
    expect(states[4]!.grounded).toBe(false);
    expect(states[5]!.dive).toBe(1);
  });

  it('GDD-MOV-10 a press while rising over the floor is a tap', () => {
    expect(tapAt(140, low, -200).release.dive).toBe(1);
  });

  it('GDD-MOV-10 a press at the top of a rise over the floor is a tap', () => {
    expect(tapAt(140, low, 0).release.dive).toBe(1);
  });

  it('GDD-MOV-10 a crust is no dry ground', () => {
    const crust: World = { solidTile: (_tx, ty) => ty >= 10, crustAt: () => true };
    expect(overDryGround(crust, 100, 131)).toBe(false);
    expect(tapAt(131, crust).release.dive).toBe(1);
    // His box spans columns 5 and 6 at x 96, column 6 alone at x 104.
    const beside: World = { solidTile: (_tx, ty) => ty >= 10, crustAt: (tx) => tx === 6 };
    expect(overDryGround(beside, 96, 131)).toBe(true);
    expect(overDryGround(beside, 104, 131)).toBe(false);
  });

  it('GDD-MOV-10 ground under any part of his box counts and ground beside it does not', () => {
    expect(overDryGround(column(6), 90, 131)).toBe(false);
    expect(overDryGround(column(6), 90.1, 131)).toBe(true);
    expect(overDryGround(column(5), 102, 131)).toBe(false);
    expect(overDryGround(column(5), 101.9, 131)).toBe(true);
  });

  it('GDD-MOV-10 ground under water is no dry ground', () => {
    expect(overDryGround(under(130), 100, 131)).toBe(false);
    expect(overDryGround(under(150), 100, 131)).toBe(false);
    expect(overDryGround(under(170), 100, 131)).toBe(true);
    const asked: number[][] = [];
    const dry: World = { solidTile: (_tx, ty) => ty >= 10, waterAt: (x, y) => (asked.push([x, y]), null) };
    expect(overDryGround(dry, 100, 131)).toBe(true);
    expect(asked).toEqual([[100, 136], [100, 152]]);
  });

  it('GDD-MOV-10 a slope is dry ground', () => {
    expect(overDryGround(slope(10), 100, 131)).toBe(true);
    expect(overDryGround(slope(10), 100, 129)).toBe(false);
    expect(overDryGround(slope(9), 100, 155)).toBe(true);
  });
});

/** From 120 px/s, on the let-go step of a tap, with `input` held on from there. */
const speeds = (input: PlayerInput, o: Partial<PlayerState> = {}) => play(pressedOnce({ vx: 120, ...o }), times(9, input));

/** His speed down after one step in open air from `vy`. */
const vyAfter = (vy: number) => step(ready({ vy }), idle, open, ABIL).vy;
/** Whether he clings after one step against the wall from `vy`, pressing toward it. */
const clingsFrom = (vy: number) => step(ready({ x: 6, y: -300, vy }), left, walled, ABIL).clinging;

describe('GDD-MOV-10 the dive: the drop', () => {
  it('GDD-MOV-10 his speed across comes down to the 60 px/s he steers', () => {
    const states = speeds(right);
    expect(states.slice(0, 4).map((s) => Math.round(s.vx))).toEqual([100, 80, 60, 60]);
    expect(states.slice(4).map((s) => Math.round(s.vx))).toEqual([60, 60, 60, 60, 60]);
    expect(speeds({ move: 0.5, jumpHeld: false })[8]!.vx).toBeCloseTo(30, 9);
  });

  it('GDD-MOV-10 with nothing held his speed across goes on to nothing', () => {
    expect(speeds(idle).map((s) => Math.round(s.vx))).toEqual([100, 80, 60, 40, 30, 20, 10, 0, 0]);
  });

  it('GDD-MOV-10 a carried speed is gone', () => {
    const states = speeds(right, { vx: 170, carry: 170 });
    expect(states[0]).not.toHaveProperty('carry');
    expect(states.map((s) => Math.round(s.vx))).toEqual([150, 130, 110, 90, 80, 70, 60, 60, 60]);
  });

  it('GDD-MOV-10 he faces the way he steers', () => {
    const turned = play(pressedOnce(), [left, idle, right]);
    expect(turned.map((s) => s.facing)).toEqual([-1, -1, 1]);
    // A stick pushed part of the way turns him too.
    expect(step(pressedOnce(), { move: -0.5, jumpHeld: false }, deep, ABIL).facing).toBe(-1);
  });

  it('GDD-MOV-10 a dive ends the lock of a wall kick', () => {
    // A kick at step 0, let go, a tap at steps 2 and 3, and the dive at step 6, inside the 7 steps of the lock.
    const states = play(ready({ x: 6, y: -300, vy: 100 }), [hold, idle, hold, ...times(4, idle)], walled);
    expect(states[0]).toMatchObject({ takeoff: 'kick', airSteps: 0 });
    expect(states[5]).toMatchObject({ tapKept: true, vx: 130 });
    expect(states[6]).toMatchObject({ dive: 1, kickLock: 0 });
    expect(states[6]!.vx).toBeCloseTo(110, 9);
  });

  it('GDD-MOV-10 without a dive gravity is as before', () => {
    // GDD-MOV-04: 1500 px/s² rising and 2250 falling, halved under 40 px/s either way.
    expect([-0.5, 0, 39.5, 40].map(vyAfter)).toEqual([12, 18.75, 58.25, 77.5]);
  });

  it('GDD-MOV-10 without a dive the cling starts as soon as he falls', () => {
    // At the hang's half gravity rising, 12.5 px/s a step: from -12.5 he ends the step still, from -12 falling at 0.5, from -13 rising.
    expect([-12.5, -12, -13].map(clingsFrom)).toEqual([false, true, false]);
  });

  it('GDD-MOV-10 jump held past 6 steps opens the poncho again', () => {
    const states = play(dropping(), times(7, hold));
    expect(states[5]).toMatchObject({ dive: 11, vy: 480 });
    expect(states[6]).toMatchObject({ gliding: true, vy: 70 });
    expect(states[6]).not.toHaveProperty('dive');
  });

  it('GDD-MOV-10 without the glide a held press leaves him dropping', () => {
    const s = last(play(dropping(), times(10, hold), deep, { dive: true, glide: false }));
    expect(s).toMatchObject({ dive: 15, vy: 480, gliding: false });
  });

  it('GDD-MOV-10 a press at a wall in a dive kicks and ends it', () => {
    const s = step(dropping({ x: 6, y: -300 }), { move: -1, jumpHeld: true }, walled, ABIL);
    expect(s).toMatchObject({ takeoff: 'kick', vx: 130, vy: -355, airSteps: 0, pressSpent: true });
    expect(s).not.toHaveProperty('dive');
  });

  it('GDD-MOV-10 a kick wins on the very step a kept tap would dive', () => {
    const s = step(inAir({ x: 6, y: -300, vy: 100, airSteps: 5, tapKept: true }), hold, walled, ABIL);
    expect(s).toMatchObject({ takeoff: 'kick', vx: 130, airSteps: 0, pressSpent: true });
    expect(s).not.toHaveProperty('dive');
    expect(s).not.toHaveProperty('tapKept');
  });

  it('GDD-MOV-10 a kick drops a tap kept before it', () => {
    const s = step(inAir({ x: 6, y: -300, vy: 100, airSteps: 1, tapKept: true }), hold, walled, ABIL);
    expect(s.takeoff).toBe('kick');
    expect(s).not.toHaveProperty('tapKept');
  });

  it('GDD-MOV-10 at the wall he last kicked off a tap dives', () => {
    const states = play(ready({ x: 6, y: -300, vy: 100, kickedSide: -1 }), [hold, idle], walled);
    expect(states[0]!.takeoff).toBeUndefined();
    expect(states[1]!.dive).toBe(1);
  });

  it('GDD-MOV-10 he does not cling in a dive pressed into a wall', () => {
    const s = step(dropping({ x: 6, y: -300 }), left, walled, ABIL);
    expect(s).toMatchObject({ clinging: false, vy: 480, y: -292 });
  });

  it('GDD-MOV-10 a tap does nothing while he rises from a spring, and dives once he falls', () => {
    const rising = play(ready({ vy: -480, bounced: true }), [hold, idle]);
    expect(dives(rising)).toEqual([]);
    expect(last(rising)).not.toHaveProperty('tapKept');
    let s = last(rising);
    for (let i = 0; i < 60 && (s.bounced || s.vy <= 0); i++) s = step(s, idle, deep, ABIL);
    expect(s.vy).toBeGreaterThan(0);
    expect(last(play(s, [hold, idle])).dive).toBe(1);
  });
});

describe('GDD-MOV-10 the dive: the landing', () => {
  it('GDD-MOV-10 on the ground he stands at once, with the thud on that step only', () => {
    const states = play(dropping({ y: 124 }), times(6, idle), low);
    expect(states[3]).toMatchObject({ grounded: false, dive: 9 });
    expect(states[3]).not.toHaveProperty('thud');
    expect(states[4]).toMatchObject({ grounded: true, y: 160, vy: 0, thud: true });
    expect(states[4]).not.toHaveProperty('dive');
    expect(states[5]).toMatchObject({ grounded: true, y: 160 });
    expect(states[5]).not.toHaveProperty('thud');
  });

  it('GDD-MOV-10 the drop never skips a floor one tile thick', () => {
    const thin: World = { solidTile: (_tx, ty) => ty === 20 };
    for (let phase = 0; phase < 8; phase++) {
      let s = dropping({ y: 280 - phase });
      for (let i = 0; i < 20 && !s.grounded; i++) s = step(s, idle, thin, ABIL);
      expect(s).toMatchObject({ grounded: true, y: 320 });
    }
  });

  it('GDD-MOV-10 a tap kept for the 6th step ends with a landing before it', () => {
    const s = step(pressedOnce({ y: 158, vy: 200, airSteps: 1 }), idle, low, ABIL);
    expect(s.grounded).toBe(true);
    expect(s).not.toHaveProperty('tapKept');
    expect(s).not.toHaveProperty('dive');
    expect(s).not.toHaveProperty('thud');
  });

  it('GDD-MOV-10 a landing the step did not see ends the dive on the next', () => {
    // As on a moving platform, a cart or a block: grounded with nothing of the level under him.
    const s = step(dropping({ grounded: true, vy: 0 }), idle, open, ABIL);
    expect(s).not.toHaveProperty('dive');
    expect(s.vy).toBe(18.75);
  });

  it('GDD-MOV-10 a landing the step did not see ends a kept tap too', () => {
    const s = step(inAir({ grounded: true, airSteps: 3, tapKept: true }), idle, open, ABIL);
    expect(s).not.toHaveProperty('tapKept');
  });

  it('GDD-MOV-10 a press in a dive less than 6 steps before the landing jumps on landing', () => {
    // 39 px over the floor is 5 steps of the drop (8 px each), 47 px is 6.
    const near = play(dropping({ y: 121 }), [hold, ...times(7, idle)], low);
    expect(near[4]!.grounded).toBe(true);
    expect(near[5]!.takeoff).toBe('jump');
    const far = play(dropping({ y: 113 }), [hold, ...times(7, idle)], low);
    expect(far[5]!.grounded).toBe(true);
    expect(far.some((s) => s.takeoff === 'jump')).toBe(false);
  });
});

/** 30 x 23 tiles with a floor whose top is y 320, with `pit` a gap in it from x 192 to 224. */
const rows = (pit: boolean) => parseTiles(Array.from({ length: 23 }, (_r, r) => (r < 20 ? '.'.repeat(30) : pit ? `${'#'.repeat(12)}..${'#'.repeat(16)}` : '#'.repeat(30))));
const levelOf = (o: Partial<Level> = {}): Level => ({
  world: rows(false),
  spawn: { x: 24, y: 320 },
  ofrendas: [],
  spikes: [],
  crumbles: [],
  springs: [],
  platforms: [],
  tacos: [], pinatas: [], doors: [], keys: [], fragiles: [], enemies: [],
  abilities: ABIL,
  ...o,
});
const runWith = (level: Level, player: PlayerState, o: Partial<RunState> = {}): RunState => ({ ...startRun(level), player, ...o });
function playRun(level: Level, r: RunState, inputs: readonly PlayerInput[]): RunState[] {
  const out: RunState[] = [];
  for (const input of inputs) out.push((r = stepRun(r, input, level)));
  return out;
}

describe('GDD-MOV-10 the dive in a run', () => {
  const alacran: Enemy = { x: 200, y: 320 };
  const cactus: Enemy = { x: 200, y: 200, kind: 'cactus' };

  it('GDD-MOV-10 a dive onto an enemy is a stomp with the high bounce', () => {
    const level = levelOf({ enemies: [alacran] });
    const r = stepRun(runWith(level, dropping({ x: 200, y: 308 })), idle, level);
    expect(r.stomped).toBe(true);
    expect(r.enemies[0]!.alive).toBe(false);
    expect(r.player.vy).toBe(-410);
    expect(r.player).not.toHaveProperty('dive');
    expect(r.lives.lives).toBe(7);
  });

  it('GDD-MOV-10 a stomp drops a kept tap', () => {
    const level = levelOf({ enemies: [alacran] });
    const r = stepRun(runWith(level, inAir({ x: 200, y: 308, vy: 200, airSteps: 2, tapKept: true })), idle, level);
    expect(r.stomped).toBe(true);
    expect(r.player.vy).toBe(-260);
    expect(r.player).not.toHaveProperty('tapKept');
  });

  it('GDD-MOV-10 a press held at a stomp makes its high bounce and is no tap', () => {
    const level = levelOf({ enemies: [alacran] });
    const from = runWith(level, inAir({ x: 200, y: 200, vy: 300, airSteps: 6 }));
    const fall = playRun(level, from, times(40, idle));
    const stomp = fall.findIndex((r) => r.stomped);
    expect(stomp).toBeGreaterThan(6);
    // Pressed up to 5 steps before it (from 6 on he glides by then), let go in the bounce within the tap's 12 steps.
    for (let before = 1; before <= 5; before++) {
      for (let after = 1; after <= 12 - before; after++) {
        const states = playRun(level, from, [...times(stomp - before, idle), ...times(before + after, hold), ...times(20, idle)]);
        const at = states.findIndex((r) => r.stomped);
        expect(states[at]!.player.vy, `${before} before, ${after} after`).toBe(-410);
        expect(states.slice(at).some((r) => r.player.dive !== undefined), `${before} before, ${after} after`).toBe(false);
      }
    }
    // The next tap dives.
    const again = playRun(level, from, [...times(stomp - 2, idle), ...times(5, hold), ...times(5, idle), hold, idle]);
    expect(again.at(-1)!.player.dive).toBe(1);
  });

  it('GDD-MOV-10 a stomp in a level without the dive keeps no note of the press', () => {
    const without = levelOf({ enemies: [alacran], abilities: { glide: true, wallCling: true } });
    const plain = playRun(without, runWith(without, inAir({ x: 200, y: 200, vy: 300 })), [...times(16, idle), ...times(5, hold)]);
    expect(plain.some((r) => r.stomped)).toBe(true);
    for (const r of plain) expect(Object.keys(r.player)).not.toContain('pressSpent');
  });

  it('GDD-MOV-10 an enemy at his side in the tuck is a hit', () => {
    const level = levelOf({ enemies: [alacran] });
    const tuck = ready({ x: 190, y: 316, dive: 1 });
    const r = stepRun(runWith(level, tuck), idle, level);
    expect(r.stomped).toBe(false);
    expect(r.lives.lives).toBe(6);
  });

  it('GDD-MOV-10 a hit he survives ends the dive', () => {
    const level = levelOf({ enemies: [cactus] });
    const [hit, next] = playRun(level, runWith(level, dropping({ x: 190, y: 190 }), { power: 'taco' }), [idle, idle]);
    expect(hit!.power).toBe('base');
    expect(hit!.player).not.toHaveProperty('dive');
    expect(next!.player.vy).toBe(360);
  });

  it('GDD-MOV-10 a hit he survives drops a kept tap', () => {
    const level = levelOf({ enemies: [cactus] });
    const r = stepRun(runWith(level, inAir({ x: 190, y: 195, vy: 100, airSteps: 1, tapKept: true }), { power: 'taco' }), idle, level);
    expect(r.power).toBe('base');
    expect(r.player).not.toHaveProperty('tapKept');
  });

  it('GDD-MOV-10 a dive onto a spring is thrown up and dives no more', () => {
    const spring: Spring = { col: 6, row: 20 };
    const level = levelOf({ springs: [spring] });
    const states = playRun(level, runWith(level, dropping({ x: 104, y: 284 })), times(5, idle));
    expect(states[4]!.player).toMatchObject({ vy: -480, bounced: true, thud: true });
    expect(states[4]!.player).not.toHaveProperty('dive');
  });

  it('GDD-MOV-10 the tap itself times no spring launch', () => {
    const spring: Spring = { col: 6, row: 20 };
    const level = levelOf({ springs: [spring] });
    const states = playRun(level, runWith(level, pressedOnce({ x: 104, y: 313, jumpBuffer: 6 })), times(5, idle));
    expect(states[0]!.player.dive).toBe(1);
    expect(states[4]!.player).toMatchObject({ vy: -480, bounced: true });
  });

  it('GDD-MOV-10 a moving platform he dives onto ends the dive', () => {
    const still: MovingPlatform = { x0: 180, y0: 200, x1: 180, y1: 200, w: 48 };
    const level = levelOf({ platforms: [still] });
    const states = playRun(level, runWith(level, dropping({ x: 200, y: 160 })), times(8, idle));
    const landing = states.findIndex((s) => s.player.grounded);
    expect(landing).toBe(4);
    for (const s of states.slice(landing + 1)) {
      expect(s.player).toMatchObject({ grounded: true, y: 200 });
      expect(s.player).not.toHaveProperty('dive');
    }
  });

  it('GDD-MOV-10 a liana caught in a dive ends it, and letting go does not dive', () => {
    const liana: Liana = { x: 200, y: 64, length: 64 };
    const level = levelOf({ lianas: [liana] });
    const caught = stepRun(runWith(level, dropping({ x: 200, y: 115 })), idle, level);
    expect(caught.player.liana).toBe(0);
    for (const key of FIELDS) expect(Object.keys(caught.player)).not.toContain(key);
    const states = playRun(level, caught, [...times(3, idle), hold, ...times(14, idle)]);
    expect(states[3]!.player.takeoff).toBe('jump');
    expect(dives(states.map((s) => s.player))).toEqual([]);
  });

  it('GDD-MOV-10 hanging from a liana keeps nothing of a dive', () => {
    const state: HeldLiana = { phase: 'held', k: 0, dir: 1 };
    const full = dropping({ tapKept: true, thud: true, pressSpent: true });
    const p = hang(full, idle, { x: 200, y: 64, length: 64 }, state, 0);
    for (const key of FIELDS) expect(Object.keys(p)).not.toContain(key);
  });

  it('GDD-MOV-10 a dive into a pit loses one life', () => {
    const level = levelOf({ world: rows(true) });
    let r = runWith(level, dropping({ x: 208, y: 300 }));
    for (let i = 0; i < 60 && r.phase === 'playing'; i++) r = stepRun(r, idle, level);
    expect(r.phase).toBe('respawning');
    expect(r.lives.lives).toBe(6);
  });

  it('GDD-MOV-10 endDive takes the dive and the kept tap away, and nothing else', () => {
    const diving = dropping({ tapKept: true });
    const ended = endDive(diving);
    expect(ended).not.toHaveProperty('dive');
    expect(ended).not.toHaveProperty('tapKept');
    expect(ended.airSteps).toBe(6);
    expect(diving.dive).toBe(5);
    expect(endDive(dropping())).not.toHaveProperty('dive');
    expect(endDive(inAir({ tapKept: true }))).not.toHaveProperty('tapKept');
    const none = inAir();
    expect(endDive(none)).toBe(none);
  });
});
