import { describe, expect, it } from 'vitest';
import { WATER } from '../config/tuning';
import { flatWorld, overDryGround, spawn, step, type Abilities, type PlayerInput, type PlayerState, type World } from './movement';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles } from './tilemap';
import { enterWater, onCloud, withPools } from './water';

// GDD-WLD-24: the cenote's fresh water. The expected numbers are the GDD's: shut he brakes at 900 px/s² to a 60 px/s sink (reached at
// 600 px/s²); open he is pushed up at 1500 px/s² (and 900 as well while he goes down) to at most 620; across 90 px/s at 600 px/s²; under
// 90 px/s he floats; in faster than 200 px/s is a splash; a tile is 16 px and his box 32 tall, so his middle is 16 under his hat.
const ABIL: Abilities = { glide: true, wallCling: true, dive: true };
const idle: PlayerInput = { move: 0, jumpHeld: false };
const hold: PlayerInput = { move: 0, jumpHeld: true };
const left: PlayerInput = { move: -1, jumpHeld: false };
const right: PlayerInput = { move: 1, jumpHeld: false };

/** A pool under the whole width: its surface at y `surface`, its floor's top at y `floor` (both whole tiles). */
const pool = (surface = 160, floor = 400, extra: (tx: number, ty: number) => boolean = () => false): World => ({
  solidTile: (tx, ty) => ty >= floor / 16 || extra(tx, ty),
  waterAt: (_x, y) => (y >= surface && y < floor ? surface : null),
});
const water = pool();
/** Deep water: its surface at y 0, its floor at y 800. */
const deep = pool(0, 800);
/** A pool with a wall of level tiles left of x 96. */
const walled = pool(160, 400, (tx) => tx < 6);

/** Under water, or at its surface. */
const swimmer = (o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(100, 300), grounded: false, coyote: 0, swimming: true, ...o });
/** At rest with the middle of his box on the surface at y 160. */
const floating = (o: Partial<PlayerState> = {}): PlayerState => swimmer({ y: 176, ...o });
/** In the air. */
const inAir = (o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(100, 100), grounded: false, coyote: 0, ...o });
/** Jump held from a press the game saw, long enough to be no tap. */
const held: Partial<PlayerState> = { jumpWasHeld: true, jumpHeldSteps: 10 };

function play(s: PlayerState, inputs: readonly PlayerInput[], world: World = water, abilities: Abilities = ABIL): PlayerState[] {
  const out: PlayerState[] = [];
  for (const input of inputs) out.push((s = step(s, input, world, abilities)));
  return out;
}
const times = (n: number, input: PlayerInput): PlayerInput[] => Array.from({ length: n }, () => input);
const last = (states: readonly PlayerState[]): PlayerState => states[states.length - 1]!;
const vys = (states: readonly PlayerState[]): number[] => states.map((s) => Math.round(s.vy * 1000) / 1000);
const vxs = (states: readonly PlayerState[]): number[] => states.map((s) => Math.round(s.vx * 1000) / 1000);
/** The highest his feet come over the surface at y 160, in tiles. */
const over = (states: readonly PlayerState[]): number => (160 - Math.min(...states.map((s) => s.y))) / 16;

describe('GDD-WLD-24 water: under it', () => {
  it('GDD-WLD-24 shut and at rest he reaches 60 px/s and never stops sinking until the floor', () => {
    const states = play(swimmer(), times(200, idle));
    expect(vys(states.slice(0, 8))).toEqual([10, 20, 30, 40, 50, 60, 60, 60]);
    // The floor takes his speed on the first step that would put him into it.
    const floor = states.findIndex((s) => s.vy === 0);
    expect(floor).toBeGreaterThan(8);
    expect(states[floor - 2]!.y).toBeLessThan(400);
    for (let i = 1; i < floor; i++) {
      expect(states[i]!.vy).toBeGreaterThan(0);
      expect(states[i]!.y).toBeGreaterThanOrEqual(states[i - 1]!.y);
    }
    for (const s of states.slice(floor)) expect(s).toMatchObject({ y: 400, vy: 0, grounded: false, swimming: true });
  });

  it('GDD-WLD-24 shut at 480 px/s he is slowed to 60 in 28 steps, his middle 126 px under', () => {
    const states = play(floating({ vy: 480 }), times(32, idle));
    expect(vys(states.slice(0, 28))).toEqual(Array.from({ length: 28 }, (_, i) => 465 - 15 * i));
    expect(vys(states.slice(28))).toEqual([60, 60, 60, 60]);
    expect(states[27]!.y - 16 - 160).toBeCloseTo(126, 9);
  });

  it('GDD-WLD-24 open and at rest deep down he is pushed up at 1500 px/s² to at most 620', () => {
    const states = play(swimmer({ y: 600 }), times(30, hold), deep);
    expect(vys(states.slice(0, 24))).toEqual(Array.from({ length: 24 }, (_, i) => -25 * (i + 1)));
    expect(vys(states.slice(24))).toEqual([-620, -620, -620, -620, -620, -620]);
  });

  it('GDD-WLD-24 open while going down he is slowed by the 900 as well, and only then', () => {
    const states = play(swimmer({ y: 200, vy: 480 }), times(14, hold), deep);
    expect(vys(states)).toEqual([440, 400, 360, 320, 280, 240, 200, 160, 120, 80, 40, 0, -25, -50]);
    // Going down however slowly is going down, going up however slowly is not.
    expect(vys([0.5, -0.5].map((vy) => step(swimmer({ vy }), hold, water, ABIL)))).toEqual([-39.5, -25.5]);
  });

  it('GDD-WLD-24 a button marked as held already does not open the poncho', () => {
    expect(vys(play(swimmer({ jumpWasHeld: true }), times(3, hold)))).toEqual([10, 20, 30]);
    // Let go and pressed again, it does.
    expect(vys(play(swimmer({ jumpWasHeld: true }), [idle, hold]))).toEqual([10, -30]);
  });

  it('GDD-WLD-24 across he goes at 90 px/s at 600 px/s² either way, on the floor too', () => {
    expect(vxs(play(swimmer(), times(11, right)))).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 90, 90]);
    expect(vxs(play(swimmer({ vx: 120 }), times(4, right)))).toEqual([110, 100, 90, 90]);
    expect(vxs(play(swimmer({ vx: 30 }), times(4, idle)))).toEqual([20, 10, 0, 0]);
    expect(vxs(play(swimmer({ y: 400 }), times(3, left)))).toEqual([-10, -20, -30]);
    expect(last(play(swimmer(), times(30, { move: 0.5, jumpHeld: false }))).vx).toBeCloseTo(45, 9);
    // By the average of the old and the new speed.
    expect(play(swimmer(), [right])[0]!.x).toBeCloseTo(100 + 5 / 60, 9);
    expect(play(swimmer(), [left])[0]!.facing).toBe(-1);
    expect(play(swimmer({ facing: -1 }), [right])[0]!.facing).toBe(1);
    expect(play(swimmer({ facing: -1 }), [idle])[0]!.facing).toBe(-1);
    expect(play(swimmer(), [{ move: -0.5, jumpHeld: false }])[0]!.facing).toBe(-1);
  });

  it('GDD-WLD-24 a wall stops him under water', () => {
    const wallRight = pool(160, 400, (tx) => tx >= 10);
    expect(step(swimmer({ x: 153, vx: 90 }), right, wallRight, ABIL)).toMatchObject({ x: 154, vx: 0 });
    expect(step(swimmer({ x: 103, vx: -90 }), left, walled, ABIL)).toMatchObject({ x: 102, vx: 0 });
    // Flush against it, a push of a twelfth of a px leaves him there.
    expect(step(swimmer({ x: 154 }), right, wallRight, ABIL)).toMatchObject({ x: 154, vx: 0 });
    expect(step(swimmer({ x: 102 }), left, walled, ABIL)).toMatchObject({ x: 102, vx: 0 });
  });

  it('GDD-WLD-24 gives no kick, cling or glide', () => {
    const states = [...play(swimmer({ x: 102 }), [...times(20, left), hold, idle, ...times(10, { move: -1, jumpHeld: true })], walled), ...play(swimmer({ y: 400, x: 102 }), [left, hold], walled)];
    for (const s of states) {
      expect(s).toMatchObject({ clinging: false, gliding: false, wallGrace: 0 });
      expect(s.takeoff).toBeUndefined();
    }
    // Beside the wall he sinks at his 60 px/s, not at the slide's cap or slower.
    expect(states[19]).toMatchObject({ x: 102, vy: 60 });
  });

  it('GDD-WLD-24 a ceiling under water stops him', () => {
    const roofed = pool(160, 400, (_tx, ty) => ty === 14);
    const states = play(swimmer({ y: 280 }), times(10, hold), roofed);
    expect(last(states)).toMatchObject({ y: 272, vy: 0, swimming: true });
  });

  it('GDD-WLD-24 under the roof of a flooded gallery a press is no hop', () => {
    // Rock over columns 0 to 19 from y 224 to 240 inside the water, whose surface is higher up beside it.
    const gallery = pool(160, 400, (tx, ty) => ty === 14 && tx < 20);
    const states = play(swimmer({ y: 272 }), [idle, hold, hold, idle, hold], gallery);
    for (const s of states) {
      expect(s.takeoff).toBeUndefined();
      expect(s.swimming).toBe(true);
    }
    expect(states[1]).toMatchObject({ y: 272, vy: 0 });
  });

  it('GDD-WLD-24 the corner correction reaches 6 px under water', () => {
    // A tile at x 96 to 112, y 192 to 208, over his right shoulder.
    const corner = pool(0, 800, (tx, ty) => tx === 6 && ty === 12);
    const up = (x: number) => step(swimmer({ x, y: 241, vy: -300, ...held }), hold, corner, ABIL);
    expect(up(95)).toMatchObject({ x: 90, vy: -325 });
    expect(up(96)).toMatchObject({ x: 90, vy: -325 });
    expect(up(97)).toMatchObject({ x: 97, y: 240, vy: 0 });
  });

  it('GDD-WLD-24 and while he is breached, 4 px on an ordinary jump', () => {
    const corner: World = { solidTile: (tx, ty) => tx === 6 && ty === 12 };
    const up = (x: number, o: Partial<PlayerState>) => step(inAir({ x, y: 241, vy: -300, ...held, ...o }), hold, corner, ABIL);
    expect(up(95, { breached: true })).toMatchObject({ x: 90, vy: -275 });
    expect(up(96, { breached: true })).toMatchObject({ x: 90, vy: -275 });
    expect(up(97, { breached: true })).toMatchObject({ x: 97, y: 240, vy: 0 });
    // A floor right under the feet he ends with is no part of the corner.
    const overFloor: World = { solidTile: (tx, ty) => (tx === 6 && ty === 12) || ty === 15 };
    expect(step(inAir({ x: 95, y: 240, vy: -300, breached: true, ...held }), hold, overFloor, ABIL)).toMatchObject({ x: 90, vy: -275 });
    expect(up(94, {})).toMatchObject({ x: 90, vy: -275 });
    expect(up(95, {})).toMatchObject({ x: 95, y: 240, vy: 0 });
  });
});

/** His speed down after a step in the air from `vy` with jump not held. */
const released = (vy: number, o: Partial<PlayerState> = {}): number => step(inAir({ vy, ...o }), idle, flatWorld(1600), ABIL).vy;

describe('GDD-WLD-24 water: out of it', () => {
  it('GDD-WLD-24 the step is split at the surface, water under it and air over it', () => {
    // His middle 1 px under: open he would go up 312.5 / 60 px, so 0.192 of the step is in the water. He is at -304.8 px/s at the
    // surface, and the rest of the step is gravity's 1500 px/s² from there.
    const s = step(swimmer({ y: 177, vy: -300, ...held }), hold, water, ABIL);
    expect(s).toMatchObject({ water: 'out', breached: true, airSteps: 6 });
    expect(s).not.toHaveProperty('swimming');
    expect(s.vy).toBeCloseTo(-284.6, 9);
    expect(s.y).toBeCloseTo(172.031373, 5);
  });

  it('GDD-WLD-24 at 90 px/s he leaves the water and under it he floats', () => {
    const out = step(floating({ vy: -90, ...held }), hold, water, ABIL);
    expect(out).toMatchObject({ water: 'out', breached: true, vy: -65 });
    expect(out.y).toBeCloseTo(176 - 77.5 / 60, 9);
    const stays = step(floating({ vy: -89.9, ...held }), hold, water, ABIL);
    expect(stays).toMatchObject({ swimming: true, y: 176, vy: 0 });
    expect(stays).not.toHaveProperty('water');
    // Shut and still rising he stops there too, and sinks again.
    const shut = play(floating({ vy: -80 }), [idle, idle]);
    expect(shut[0]).toMatchObject({ swimming: true, y: 176, vy: 0 });
    expect(vys(shut)).toEqual([0, 10]);
  });

  it('GDD-WLD-24 out by less than a px he is out', () => {
    // His middle 5 px under and 5.2 px to go: 0.96 of the step is water.
    const s = step(swimmer({ y: 181, vy: -300, ...held }), hold, water, ABIL);
    expect(s).toMatchObject({ water: 'out', breached: true });
    expect(s.y - 16).toBeLessThan(160);
    expect(s.y - 16).toBeGreaterThan(159);
  });

  it('GDD-WLD-24 a step that ends with his middle on the surface is all water', () => {
    const s = step(swimmer({ y: 177, vy: -65 }), idle, water, ABIL);
    expect(s).toMatchObject({ y: 176, vy: -55, swimming: true });
    expect(s).not.toHaveProperty('water');
    // And one that ends half a px under it.
    expect(step(swimmer({ y: 177, vy: -35 }), idle, water, ABIL)).toMatchObject({ y: 176.5, vy: -25, swimming: true });
  });

  it('GDD-WLD-24 from rest with jump held his feet come out as many tiles over as his hat was under', () => {
    const table = [1.1, 2.1, 3.1, 4.1, 5.1, 6.0, 7.0];
    const measured = table.map((_, i) => over(play(swimmer({ y: 192 + 16 * (i + 1) }), times(90, hold))));
    measured.forEach((m, i) => expect(Math.abs(m - table[i]!), `hat ${i + 1} under: ${m}`).toBeLessThanOrEqual(0.1));
  });

  it('GDD-WLD-24 one dive, from a top round to the next top, takes about 100 steps', () => {
    // A pool 9 tiles deep. He starts at the top of a breach, his feet 7 tiles over, taps, and opens again once his hat is about 7 under.
    const nine = pool(160, 304);
    let s = inAir({ y: 48, airSteps: 6 });
    let n = 0;
    /** Steps with `input` until `done`, at most 200 of them. */
    const until = (input: PlayerInput, done: (p: PlayerState) => boolean): void => {
      for (let i = 0; i < 200 && !done(s); i++, n++) s = step(s, input, nine, ABIL);
      expect(done(s)).toBe(true);
    };
    until(hold, (p) => p.jumpWasHeld);
    until(idle, (p) => p.dive === 1);
    until(idle, (p) => p.water === 'splash');
    expect(s.swimming).toBe(true);
    // He is slowed to the sink speed with his hat 6.9 tiles under.
    until(idle, (p) => p.vy <= 60);
    expect((s.y - 32 - 160) / 16).toBeGreaterThan(6.8);
    until(hold, (p) => p.water === 'out');
    until(hold, (p) => p.vy >= 0);
    expect((160 - s.y) / 16).toBeGreaterThan(6.8);
    expect(n).toBeGreaterThanOrEqual(98);
    expect(n).toBeLessThanOrEqual(102);
  });

  it('GDD-WLD-24 letting go out of the water does not cut the rise, and under it does', () => {
    const out = step(swimmer({ y: 178, vy: -300, ...held }), hold, water, ABIL);
    expect(out.breached).toBe(true);
    const free = step(out, idle, water, ABIL);
    expect(free.vy).toBeCloseTo(out.vy + 25, 9);
    expect(free.breached).toBe(true);
    const under = play(swimmer({ vy: -300, ...held }), times(40, idle));
    expect(vys(under.slice(0, 3))).toEqual([-290, -280, -270]);
    expect(last(under).vy).toBeGreaterThan(0);
  });

  it('GDD-WLD-24 the breach ends at the top, and with a kick or a landing', () => {
    const top = step(inAir({ vy: -10, breached: true }), idle, flatWorld(1600), ABIL);
    expect(top.vy).toBeGreaterThan(0);
    expect(top).not.toHaveProperty('breached');
    // A kick is a jump: letting go cuts it.
    const wall: World = { solidTile: (tx) => tx < 6 };
    const kick = play(inAir({ x: 102, vy: -100, breached: true }), [hold, idle], wall);
    expect(kick[0]).toMatchObject({ takeoff: 'kick' });
    expect(kick[0]).not.toHaveProperty('breached');
    expect(kick[1]!.vy).toBeCloseTo(kick[0]!.vy * 0.4 + 25, 9);
    // Rising into a sand slope is a landing: its tile is column 7, row 10, the surface at y 170 under x 118.
    const slope: World = { solidTile: (tx, ty) => tx === 7 && ty === 11, slopeAt: (tx, ty) => (tx === 7 && ty === 10 ? '/' : null) };
    const landed = step(inAir({ x: 118, y: 171, vy: -30, breached: true }), idle, slope, ABIL);
    expect(landed.grounded).toBe(true);
    expect(landed).not.toHaveProperty('breached');
  });

  it('GDD-WLD-24 the breach is over from the step he stops rising', () => {
    // The hang's half gravity rising is 12.5 px/s a step: from -12.5 he ends the step still, from -12 falling at 0.5, from -13 rising.
    const breached = [-12.5, -12, -13].map((vy) => step(inAir({ vy, breached: true }), idle, flatWorld(1600), ABIL).breached === true);
    expect(breached).toEqual([false, false, true]);
  });

  it('GDD-WLD-24 a jump that is no breach is cut on any speed upward and none downward', () => {
    expect(released(0.5, { jumpWasHeld: true })).toBeCloseTo(19.25, 9);
    expect(released(-0.5, { jumpWasHeld: true })).toBeCloseTo(12.3, 9);
    // With no press to let go of, nothing is cut.
    expect(released(-100)).toBeCloseTo(-75, 9);
  });

  it('GDD-WLD-24 a ceiling met on the way out ends the breach', () => {
    // Pools' surfaces are whole tiles, where no ceiling over the water can be met on the step out; here the surface is at y 168.
    const low = pool(168, 400, (_tx, ty) => ty === 8);
    const s = step(swimmer({ y: 185, vy: -620, ...held }), hold, low, ABIL);
    expect(s).toMatchObject({ water: 'out', y: 176, vy: 0 });
    expect(s).not.toHaveProperty('breached');
  });

  it('GDD-WLD-24 held, he comes to float with his middle on the surface; let go, he sinks', () => {
    const states = play(swimmer({ y: 208 }), times(300, hold));
    expect(states.some((s) => s.water === 'out')).toBe(true);
    for (const s of states.slice(-60)) expect(s).toMatchObject({ y: 176, vy: 0, swimming: true });
    expect(step(last(states), idle, water, ABIL)).toMatchObject({ vy: 10, swimming: true });
  });

  it('GDD-WLD-24 gliding onto the water with jump held he floats without going under', () => {
    const states = play(inAir({ y: 172, vy: 70, ...held }), times(90, hold));
    expect(states.some((s) => s.water === 'skim')).toBe(true);
    for (const s of states) {
      expect(s.water === 'out' || s.water === 'splash').toBe(false);
      // His hat stays dry and his middle within 3 px of the surface.
      expect(s.y - 16 - 160).toBeLessThanOrEqual(3);
    }
    expect(last(states)).toMatchObject({ y: 176, vy: 0, swimming: true });
  });
});

describe('GDD-WLD-24 water: the hop', () => {
  it('GDD-WLD-24 floating, a press is an ordinary jump, 2.5 tiles over', () => {
    const states = play(floating(), times(30, hold));
    expect(states[0]).toMatchObject({ takeoff: 'jump', vy: -385, jumpBuffer: 0, coyote: 0, airSteps: 0, pressSpent: true });
    expect(states[0]).not.toHaveProperty('swimming');
    expect(states[0]).not.toHaveProperty('water');
    expect(states[0]!.y).toBeCloseTo(176 - 397.5 / 60, 9);
    expect(states[1]).not.toHaveProperty('hopping');
    expect(Math.abs(over(states) - 2.5)).toBeLessThanOrEqual(0.1);
  });

  it('GDD-WLD-24 with the hat under the surface the same press only opens', () => {
    // His hat on the surface is dry, 1 px under it is not.
    expect(step(swimmer({ y: 192 }), hold, water, ABIL).takeoff).toBe('jump');
    const under = step(swimmer({ y: 193 }), hold, water, ABIL);
    expect(under.takeoff).toBeUndefined();
    expect(under).toMatchObject({ vy: -25, swimming: true });
  });

  it('GDD-WLD-24 faster than 90 px/s up or down the press only opens', () => {
    const takeoffs = [90, -90, 90.5, -90.5, 95, -95].map((vy) => step(swimmer({ y: 184, vy }), hold, water, ABIL).takeoff);
    expect(takeoffs).toEqual(['jump', 'jump', undefined, undefined, undefined, undefined]);
  });

  it('GDD-WLD-24 a hop whose first steps are still in the water goes on', () => {
    // His middle 16 px under, his hat dry.
    const states = play(swimmer({ y: 192, vy: -80 }), [hold, hold, hold, hold]);
    expect(states[0]).toMatchObject({ takeoff: 'jump', hopping: true, vy: -385 });
    expect(states[0]!.y - 16).toBeGreaterThan(160);
    expect(states[0]).not.toHaveProperty('swimming');
    expect(states[0]).not.toHaveProperty('water');
    expect(states[1]).toMatchObject({ hopping: true, vy: -360 });
    expect(states[2]).toMatchObject({ vy: -335 });
    expect(states[2]).not.toHaveProperty('hopping');
    expect(states[3]).toMatchObject({ vy: -310 });
  });

  it('GDD-WLD-24 a hop goes on in the water while it rises at all', () => {
    // Under water at the end of the step and rising at half a px/s.
    const s = step(inAir({ y: 200, vy: -13, hopping: true }), idle, water, ABIL);
    expect(s).toMatchObject({ vy: -0.5, hopping: true });
    expect(s).not.toHaveProperty('swimming');
  });

  it('GDD-WLD-24 a hop let go at once is cut as any jump, and back under he is in the water again', () => {
    const states = play(floating(), [hold, ...times(40, idle)]);
    expect(states[1]!.vy).toBeCloseTo(-385 * 0.4 + 25, 9);
    const back = states.find((s) => s.swimming === true)!;
    expect(back.water).toBeDefined();
    expect(back).not.toHaveProperty('hopping');
  });

  it('GDD-WLD-24 a hop that falls short under a ceiling is back in the water', () => {
    // Rock from y 144 to 160, right over the surface.
    const low = pool(160, 400, (_tx, ty) => ty === 9);
    const s = step(swimmer({ y: 192 }), hold, low, ABIL);
    expect(s).toMatchObject({ takeoff: 'jump', vy: 0, swimming: true, water: 'skim' });
    expect(s).not.toHaveProperty('hopping');
  });

  it('GDD-WLD-24 a tap after a hop dives from its 6th step', () => {
    const states = play(floating(), [hold, hold, hold, idle, hold, idle, idle]);
    expect(states[5]).toMatchObject({ tapKept: true });
    expect(states[5]).not.toHaveProperty('dive');
    expect(states[6]).toMatchObject({ dive: 1 });
  });
});

describe('GDD-WLD-24 water: the button', () => {
  it('GDD-WLD-24 a press on the floor of a pool is no jump and is not remembered', () => {
    const states = play(swimmer({ y: 400 }), times(60, hold));
    expect(states.some((s) => s.water === 'out')).toBe(true);
    for (const s of states) {
      expect(s.takeoff).toBeUndefined();
      expect(s.jumpBuffer).toBe(0);
    }
  });

  it('GDD-WLD-24 a press 3 steps before he is out is no jump later, held or not', () => {
    for (const after of [hold, idle]) {
      const states = play(swimmer({ y: 189, vy: -300 }), [hold, ...times(30, after)]);
      expect(states.findIndex((s) => s.water === 'out')).toBe(2);
      for (const s of states.slice(0, 8)) {
        expect(s.takeoff).toBeUndefined();
        expect(s.jumpBuffer).toBe(0);
      }
    }
  });

  it('GDD-WLD-24 a press held on the way out and let go in the air is no tap', () => {
    const states = play(swimmer({ y: 189, vy: -300 }), [hold, hold, hold, idle, idle, idle]);
    expect(states[2]!.water).toBe('out');
    for (const s of states) {
      expect(s).not.toHaveProperty('dive');
      expect(s).not.toHaveProperty('tapKept');
    }
  });

  it('GDD-WLD-24 a new tap right after the breach dives at once', () => {
    const states = play(swimmer({ y: 189, vy: -300 }), [idle, idle, idle, hold, idle]);
    expect(states[2]).toMatchObject({ water: 'out', airSteps: 6 });
    expect(states[4]).toMatchObject({ dive: 1 });
  });
});

/** Falling at `vy` with his middle 1 px over the surface at y 160. */
const entry = (vy: number, o: Partial<PlayerState> = {}) => inAir({ y: 175, vy, ...o });

describe('GDD-WLD-24 water: into it', () => {
  it('GDD-WLD-24 in faster than 200 px/s he splashes, for one step, and keeps his speed', () => {
    const states = play(entry(360), [idle, idle]);
    expect(states[0]).toMatchObject({ water: 'splash', swimming: true, vy: 360 });
    expect(states[1]).not.toHaveProperty('water');
    expect(states[1]).toMatchObject({ vy: 345 });
  });

  it('GDD-WLD-24 at 200 px/s or less he goes in without a splash', () => {
    // Falling gravity is 37.5 px/s a step.
    expect(step(entry(162.5), idle, water, ABIL)).toMatchObject({ vy: 200, water: 'skim' });
    expect(step(entry(163), idle, water, ABIL)).toMatchObject({ vy: 200.5, water: 'splash' });
    const glide = step(entry(70, held), hold, water, ABIL);
    expect(glide).toMatchObject({ vy: 70, water: 'skim', swimming: true });
  });

  it('GDD-WLD-24 the water ends a dive, with no thud', () => {
    const s = step(inAir({ y: 170, vy: 480, dive: 10, airSteps: 6 }), idle, water, ABIL);
    expect(s).toMatchObject({ water: 'splash', swimming: true });
    expect(s).not.toHaveProperty('dive');
    expect(s).not.toHaveProperty('thud');
  });

  it('GDD-WLD-24 the water ends a carried speed and a kept tap', () => {
    const carried = step(entry(200, { carry: 170, vx: 170 }), idle, water, ABIL);
    expect(carried.swimming).toBe(true);
    expect(carried).not.toHaveProperty('carry');
    const kept = play(entry(200, { airSteps: 1, tapKept: true }), times(10, idle));
    expect(kept[0]!.swimming).toBe(true);
    for (const s of kept) {
      expect(s).not.toHaveProperty('tapKept');
      expect(s).not.toHaveProperty('dive');
    }
  });

  it('GDD-WLD-24 the water frees the side he kicked off', () => {
    const states = play(entry(200, { x: 102, kickedSide: -1 }), [idle, ...times(90, hold)], walled);
    expect(states[0]!.swimming).toBe(true);
    expect(states[0]).not.toHaveProperty('kickedSide');
    // Out again beside the same wall, he kicks off it.
    const out = states[states.findIndex((s) => s.water === 'out')]!;
    expect(out.x).toBe(102);
    const kicked = play(out, [idle, hold], walled);
    expect(kicked[1]).toMatchObject({ takeoff: 'kick', kickedSide: -1 });
  });

  it('GDD-WLD-24 entering the water ends everything that was going on', () => {
    const s: PlayerState = {
      ...inAir({ y: 180, vy: 300 }), grounded: true, coyote: 5, jumpBuffer: 4, bounced: true, gliding: true, clinging: true,
      wallGrace: 5, kickLock: 3, dive: 7, tapKept: true, carry: 100, kickedSide: -1, breached: true, airSteps: 4,
    };
    enterWater(s, water);
    expect(s).toMatchObject({ grounded: false, coyote: 0, jumpBuffer: 0, bounced: false, gliding: false, clinging: false, wallGrace: 0, kickLock: 0, pressSpent: true, swimming: true, water: 'splash' });
    for (const key of ['dive', 'tapKept', 'carry', 'kickedSide', 'breached', 'airSteps', 'hopping']) expect(Object.keys(s)).not.toContain(key);
  });
});

describe('GDD-WLD-24 water: one tile deep', () => {
  /** A floor at y 176, a tile under the surface. */
  const shallow = pool(160, 176);

  it('GDD-WLD-24 he stands, walks at 120 px/s and jumps as on dry ground', () => {
    const states = play(spawn(100, 176), times(30, right), shallow);
    for (const s of states) {
      expect(s).toMatchObject({ grounded: true, y: 176 });
      expect(s).not.toHaveProperty('swimming');
      expect(s).not.toHaveProperty('water');
    }
    expect(last(states).vx).toBeCloseTo(120, 9);
    expect(step(last(states), hold, shallow, ABIL)).toMatchObject({ takeoff: 'jump', vy: -385, grounded: false });
  });

  it('GDD-WLD-24 swimming onto it he comes to stand', () => {
    // Deep water left of x 160, a shelf a tile under the surface from there on.
    const shelf = pool(160, 400, (tx, ty) => tx >= 10 && ty >= 11);
    const states = play(floating({ x: 130, ...held }), times(60, { move: 1, jumpHeld: true }), shelf);
    const stood = states.findIndex((s) => s.grounded);
    expect(stood).toBeGreaterThan(0);
    expect(states[stood]).toMatchObject({ y: 176, vy: 0 });
    expect(states[stood]).not.toHaveProperty('swimming');
    expect(states[stood - 1]).toMatchObject({ swimming: true, grounded: false });
    expect(last(states)).toMatchObject({ grounded: true, y: 176 });
  });
});

/** 20 x 15 tiles: a bank up to column 4 whose top is y 160, a pool from column 5 to 14 with its surface there and its floor at y 208. */
const POOL = { col0: 5, col1: 14, row0: 10, row1: 12 };
const banked = parseTiles(Array.from({ length: 15 }, (_, r) => Array.from({ length: 20 }, (_cell, c) => (r >= 13 || (r >= 10 && (c < 5 || c > 14)) ? '#' : '.')).join('')));

describe('GDD-WLD-24 water: a level with pools', () => {
  it('GDD-WLD-24 a pool is water from its top edge to its bottom edge and from side to side', () => {
    const world = withPools(banked, [POOL, { col0: 17, col1: 17, row0: 3, row1: 4 }]);
    expect(world.waterAt!(80, 160)).toBe(160);
    expect(world.waterAt!(239.9, 207.9)).toBe(160);
    expect(world.waterAt!(79.9, 170)).toBeNull();
    expect(world.waterAt!(240, 170)).toBeNull();
    expect(world.waterAt!(100, 159.9)).toBeNull();
    expect(world.waterAt!(100, 208)).toBeNull();
    expect(world.waterAt!(280, 50)).toBe(48);
    expect(world.solidTile(0, 10)).toBe(true);
    expect(withPools(banked, [])).toBe(banked);
  });

  it('GDD-WLD-24 a tap 20 px over a pool dives, 20 px over its bank does not', () => {
    const world = withPools(banked, [POOL]);
    expect(overDryGround(world, 120, 140)).toBe(false);
    expect(overDryGround(world, 40, 140)).toBe(true);
    const tap = (x: number) => play(inAir({ x, y: 140, vy: 360, airSteps: 6 }), [hold, idle], world)[1]!;
    expect(tap(120).dive).toBe(1);
    expect(tap(40).dive).toBeUndefined();
  });
});

const LEVEL: Level = {
  world: parseTiles(Array.from({ length: 30 }, (_, r) => (r >= 25 ? '#' : '.').repeat(30))),
  spawn: { x: 56, y: 400 },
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
  pools: [{ col0: 0, col1: 29, row0: 10, row1: 24 }],
};

function runs(player: PlayerState, inputs: readonly PlayerInput[], o: Partial<RunState> = {}, level: Level = LEVEL): RunState[] {
  let run: RunState = { ...startRun(level), ...o, player };
  return inputs.map((input) => (run = stepRun(run, input, level)));
}
const claw: PlayerInput = { move: 0, jumpHeld: false, claw: true };
const fire: PlayerInput = { move: 0, jumpHeld: false, fuego: true };
const phases = (states: readonly RunState[]): string[] => states.map((r) => r.claw.phase);

describe('GDD-WLD-24 water: in a run', () => {
  /** Shut and rising fast: he is out on the 3rd step. */
  const rising = swimmer({ y: 189, vy: -300 });

  it('GDD-WLD-24 a claw press in the water does nothing, and held, nothing on the way out', () => {
    const states = runs(rising, times(10, claw));
    expect(states[0]!.player.swimming).toBe(true);
    expect(states[2]!.player.water).toBe('out');
    for (const r of states) expect(r.claw.phase).toBe('idle');
    // Pressed again out of the water, it swings, and with no button down nothing does.
    expect(stepRun(stepRun(states[9]!, idle, LEVEL), claw, LEVEL).claw.phase).toBe('windup');
    expect(stepRun(stepRun(states[9]!, idle, LEVEL), idle, LEVEL).claw.phase).toBe('idle');
  });

  it('GDD-WLD-24 a swipe begun in the air ends as ever in the water', () => {
    const states = runs(inAir({ y: 160, vy: 300 }), [claw, ...times(6, idle)]);
    expect(states[1]!.player.swimming).toBeUndefined();
    expect(states[2]!.player.swimming).toBe(true);
    expect(phases(states)).toEqual(['windup', 'windup', 'swing', 'swing', 'swing', 'idle', 'idle']);
  });

  it('GDD-WLD-24 a claw press on the step he enters the water is none', () => {
    const states = runs(entry(360), [claw, claw, claw]);
    expect(states[0]!.player.water).toBe('splash');
    expect(phases(states)).toEqual(['idle', 'idle', 'idle']);
  });

  it('GDD-WLD-24 he cannot spit in the water, and a button held on the way out spits nothing', () => {
    const states = runs(rising, times(10, fire), { power: 'fuego' });
    expect(states[2]!.player.water).toBe('out');
    for (const r of states) expect(r.fireballs).toEqual([]);
    expect(states[0]!.fuegoHeld).toBe(true);
    expect(stepRun(stepRun(states[9]!, idle, LEVEL), fire, LEVEL).fireballs).toHaveLength(1);
    expect(stepRun(stepRun(states[9]!, idle, LEVEL), idle, LEVEL).fireballs).toEqual([]);
  });

  it('GDD-WLD-24 a level without pools and crusts writes none of the new keys', () => {
    const { pools: _pools, ...dry } = LEVEL;
    let run = startRun(dry);
    const inputs = [...times(10, hold), ...times(5, idle), hold, idle, ...times(10, right), hold, ...times(31, left), claw];
    const seen = [run];
    for (const input of inputs) seen.push((run = stepRun(run, input, dry)));
    expect(seen.length).toBeGreaterThan(60);
    for (const r of seen) {
      expect(Object.keys(r)).not.toContain('lajasBroken');
      for (const key of ['swimming', 'hopping', 'breached', 'water']) expect(Object.keys(r.player)).not.toContain(key);
    }
  });
});

/** The same water, running across at `speed` px/s everywhere. */
const stream = (speed: number, world: World = water): World => ({ ...world, currentAt: () => speed });
const xs = (states: readonly PlayerState[]): number[] => states.map((s) => Math.round(s.x * 1000) / 1000);
/** The states after the first at `x` or right of it. */
const after = (x: number, states: readonly PlayerState[]): readonly PlayerState[] => states.slice(states.findIndex((s) => s.x >= x) + 1);

// The expected numbers are the GDD's: 5-1's water runs at 60 px/s. What he steers (90 px/s) and the water's speed add up, gained and lost at
// 600 px/s², 10 a step.
describe('GDD-WLD-24 water: the current', () => {
  it('GDD-WLD-24 at rest with nothing held he drifts at 60 px/s', () => {
    const states = play(swimmer(), times(10, idle), stream(60));
    expect(vxs(states)).toEqual([10, 20, 30, 40, 50, 60, 60, 60, 60, 60]);
    // By the average of the old and the new speed: 3 px in the first 6 steps, then 1 px a step.
    expect(xs(states.slice(5))).toEqual([103, 104, 105, 106, 107]);
  });

  it('GDD-WLD-24 with the current he swims 150 px/s, against it 30', () => {
    const along = play(swimmer(), times(30, right), stream(60));
    expect(vxs(along.slice(0, 15))).toEqual(Array.from({ length: 15 }, (_, i) => 10 * (i + 1)));
    for (const s of along.slice(14)) expect(s.vx).toBeCloseTo(150, 9);
    const against = play(swimmer(), times(30, left), stream(60));
    expect(vxs(against.slice(0, 4))).toEqual([-10, -20, -30, -30]);
    for (const s of against.slice(2)) expect(s.vx).toBeCloseTo(-30, 9);
  });

  it('GDD-WLD-24 a current to the left is the mirror image', () => {
    const drift = play(swimmer(), times(10, idle), stream(-60));
    expect(vxs(drift)).toEqual([-10, -20, -30, -40, -50, -60, -60, -60, -60, -60]);
    expect(xs(drift.slice(5))).toEqual([97, 96, 95, 94, 93]);
    expect(last(play(swimmer(), times(30, left), stream(-60))).vx).toBeCloseTo(-150, 9);
    expect(last(play(swimmer(), times(30, right), stream(-60))).vx).toBeCloseTo(30, 9);
  });

  it('GDD-WLD-24 it changes nothing up or down', () => {
    const start = swimmer({ y: 600, vy: 300 });
    for (const input of [idle, hold]) {
      const still = play(start, times(60, input), deep);
      const run = play(start, times(60, input), stream(60, deep));
      expect(run.map((s) => [s.y, s.vy])).toEqual(still.map((s) => [s.y, s.vy]));
      // 3 px in 6 steps, then 54 more.
      expect(last(still).x).toBe(100);
      expect(last(run).x).toBeCloseTo(157, 9);
    }
  });

  it('GDD-WLD-24 it carries him at the surface and on the floor', () => {
    const afloat = play(floating(held), times(10, hold), stream(60));
    for (const s of afloat) expect(s).toMatchObject({ y: 176, vy: 0, swimming: true });
    expect(xs(afloat.slice(5))).toEqual([103, 104, 105, 106, 107]);
    const sunk = play(swimmer({ y: 400 }), times(10, idle), stream(60));
    for (const s of sunk) expect(s).toMatchObject({ y: 400, vy: 0, swimming: true });
    expect(xs(sunk.slice(5))).toEqual([103, 104, 105, 106, 107]);
  });

  it('GDD-WLD-24 the middle of his box decides, where it is at the start of the step', () => {
    // Columns 8 to 10 of row 11, x 128 to 176 and y 176 to 192, in the middle of the pool.
    const world = withPools(banked, [POOL], [{ col0: 8, col1: 10, row0: 11, row1: 11, speed: 60 }]);
    const vx = (x: number, middle: number, o: Partial<PlayerState> = {}) => step(swimmer({ x, y: middle + 16, ...o }), idle, world, ABIL).vx;
    expect([127.99, 128, 175.99, 176].map((x) => vx(x, 184))).toEqual([0, 10, 10, 0]);
    expect([175.99, 176, 191.99, 192].map((y) => vx(150, y))).toEqual([0, 10, 10, 0]);
    // On his way in the water is still at rest for this step, and on his way out it still runs.
    expect([vx(127.99, 184, { vx: 60 }), vx(175.99, 184, { vx: 60 })]).toEqual([50, 60]);
    expect([vx(150, 175.99, { vy: 60 }), vx(150, 191.99, { vy: 60 })]).toEqual([0, 10]);
  });

  it('GDD-WLD-24 the grid holds the speed of each current, and 0 beside them', () => {
    const world = withPools(banked, [POOL], [{ col0: 6, col1: 7, row0: 10, row1: 12, speed: -60 }, { col0: 10, col1: 10, row0: 11, row1: 11, speed: 150 }]);
    expect([95.9, 96, 127.9, 128].map((x) => world.currentAt!(x, 170))).toEqual([0, -60, -60, 0]);
    expect([159.9, 160, 207.9, 208].map((y) => world.currentAt!(100, y))).toEqual([0, -60, -60, 0]);
    expect(world.currentAt!(168, 184)).toBe(150);
    // The water is where it was.
    expect(world.waterAt!(168, 184)).toBe(160);
  });

  it('GDD-WLD-24 past its end he loses what the water gave him', () => {
    const world = withPools(banked, [POOL], [{ col0: 5, col1: 8, row0: 10, row1: 12, speed: 60 }]);
    const drift = after(144, play(swimmer({ x: 100, y: 200 }), times(80, idle), world));
    expect(vxs(drift.slice(0, 8))).toEqual([50, 40, 30, 20, 10, 0, 0, 0]);
    const swum = after(144, play(swimmer({ x: 100, y: 200 }), times(45, right), world));
    expect(vxs(swum.slice(0, 8))).toEqual([140, 130, 120, 110, 100, 90, 90, 90]);
  });

  it('GDD-WLD-24 a wall stops him in a current', () => {
    const wallRight = stream(60, pool(160, 400, (tx) => tx >= 10));
    for (const input of [idle, right]) for (const s of play(swimmer({ x: 154 }), times(10, input), wallRight)) expect(s).toMatchObject({ x: 154, vx: 0 });
    for (const s of play(swimmer({ x: 102 }), times(10, idle), stream(-60, walled))) expect(s).toMatchObject({ x: 102, vx: 0 });
    // Drifting up to it: 3 px in 6 steps, then 1 px a step.
    const states = play(swimmer({ x: 149.5 }), times(20, idle), wallRight);
    expect(states[6]!.x).toBeCloseTo(153.5, 9);
    for (const s of states.slice(7)) expect(s).toMatchObject({ x: 154, vx: 0 });
  });

  it('GDD-WLD-24 standing on a floor a tile under the surface he is not carried', () => {
    for (const s of play(spawn(100, 176), times(30, idle), stream(60, pool(160, 176)))) expect(s).toMatchObject({ x: 100, vx: 0, grounded: true });
  });

  it('GDD-WLD-24 over the water he is not carried, nor in a hop', () => {
    const states = play(inAir({ y: 100 }), times(30, idle), stream(60));
    const inside = states.findIndex((s) => s.swimming === true);
    expect(inside).toBeGreaterThan(3);
    for (const s of states.slice(0, inside + 1)) expect(s).toMatchObject({ x: 100, vx: 0 });
    expect(states[inside + 1]!.vx).toBe(10);
    // His hat dry and his middle 16 px under, a press is a hop that starts in the water.
    const hop = play(swimmer({ y: 192, vy: -80 }), times(4, hold), stream(60));
    expect(hop.slice(0, 2).map((s) => s.hopping)).toEqual([true, true]);
    for (const s of hop) expect(s).toMatchObject({ x: 100, vx: 0 });
  });

  it('GDD-WLD-24 he faces where he steers, not where the water runs', () => {
    for (const s of play(swimmer({ facing: -1 }), times(10, idle), stream(60))) expect(s.facing).toBe(-1);
    for (const s of play(swimmer(), times(10, idle), stream(-60))) expect(s.facing).toBe(1);
    // Steering against it while it still carries him the other way.
    expect(step(swimmer({ vx: 60 }), left, stream(60), ABIL)).toMatchObject({ vx: 50, facing: -1 });
  });

  it("GDD-WLD-24 in a run a level's current carries him, and without one there is none", () => {
    const currents = [{ col0: 0, col1: 29, row0: 10, row1: 24, speed: WATER.current }];
    const carried = runs(swimmer(), times(10, idle), {}, { ...LEVEL, currents }).map((r) => r.player);
    expect(vxs(carried)).toEqual([10, 20, 30, 40, 50, 60, 60, 60, 60, 60]);
    expect(xs(carried.slice(5))).toEqual([103, 104, 105, 106, 107]);
    for (const r of runs(swimmer(), times(10, idle))) expect(r.player).toMatchObject({ x: 100, vx: 0 });
    for (const world of [withPools(banked, [POOL]), withPools(banked, [POOL], [])]) expect(Object.keys(world)).not.toContain('currentAt');
  });
});

/** The same water, with an ojo de agua everywhere. */
const bubbling = (world: World = water): World => ({ ...world, ojoAt: () => true });
/** How far his hat, the top of his box, is under the surface at y 160, in px. */
const hatUnder = (s: PlayerState): number => s.y - 32 - 160;
const ys = (states: readonly PlayerState[]): number[] => states.map((s) => Math.round(s.y * 1000) / 1000);
/** Where he is and how fast, and only what goes across. */
const moves = (states: readonly PlayerState[]): number[][] => states.map((s) => [s.x, s.y, s.vx, s.vy]);
const across = (states: readonly PlayerState[]): number[][] => states.map((s) => [s.x, s.vx]);

// The expected numbers are the GDD's: in an ojo de agua a shut poncho goes up at 30 px/s (the spring's 90 against his 60 down), slowed by the
// 900 px/s² while he falls, 15 a step, and gaining the 30 at 600 px/s², 10 a step.
describe('GDD-WLD-24 water: the ojos de agua', () => {
  it('GDD-WLD-24 shut and at rest under water he goes up at 30 px/s', () => {
    const states = play(swimmer(), times(10, idle), bubbling());
    expect(vys(states)).toEqual([-10, -20, -30, -30, -30, -30, -30, -30, -30, -30]);
    // By the average of the old and the new speed: 0.75 px in the first 3 steps, then half a px a step.
    expect(ys(states.slice(2, 7))).toEqual([299.25, 298.75, 298.25, 297.75, 297.25]);
    // Falling however slowly he is slowed by the 900, and only then.
    expect(vys([0.5, 0, -0.5].map((vy) => step(swimmer({ vy }), idle, bubbling(), ABIL)))).toEqual([-14.5, -10, -10.5]);
  });

  it('GDD-WLD-24 a dive takes him 7 tiles under and the ojo brings him up', () => {
    const states = play(floating({ vy: 480 }), times(100, idle), bubbling());
    expect(vys(states.slice(0, 32))).toEqual(Array.from({ length: 32 }, (_, i) => 465 - 15 * i));
    expect(vys(states.slice(32, 36))).toEqual([-10, -20, -30, -30]);
    expect(hatUnder(states[31]!)).toBeCloseTo(112, 9);
    expect(Math.max(...states.map(hatUnder))).toBeCloseTo(112, 9);
    // 5 tiles or more under from the 16th step of the dive to the 97th.
    expect(states.filter((s) => hatUnder(s) >= 80 - 1e-9)).toHaveLength(82);
  });

  it('GDD-WLD-24 the same dive without the ojo sinks on past 7 tiles under', () => {
    const states = play(floating({ vy: 480 }), times(60, idle));
    expect(hatUnder(last(states))).toBeGreaterThan(112);
    expect(last(states).vy).toBe(60);
  });

  it('GDD-WLD-24 shut he lies at the surface of an ojo, and a press there is a hop', () => {
    const rising = play(swimmer({ y: 196 }), times(60, idle), bubbling());
    const up = rising.findIndex((s) => s.y === 176);
    expect(up).toBeGreaterThan(0);
    for (const s of rising.slice(up)) expect(s).toMatchObject({ y: 176, vy: 0, swimming: true });
    const lying = play(floating(), times(60, idle), bubbling());
    for (const s of lying) expect(s).toMatchObject({ y: 176, vy: 0, swimming: true });
    const hop = play(last(lying), times(30, hold), bubbling());
    expect(hop[0]).toMatchObject({ takeoff: 'jump', vy: -385 });
    expect(hop[0]).not.toHaveProperty('swimming');
    expect(Math.abs(over(hop) - 2.5)).toBeLessThanOrEqual(0.1);
  });

  it('GDD-WLD-24 going up faster than 30 px/s he is slowed by 10 a step to 30', () => {
    const states = play(swimmer({ y: 600, vy: -300 }), times(40, idle), bubbling(deep));
    expect(vys(states.slice(0, 27))).toEqual(Array.from({ length: 27 }, (_, i) => -290 + 10 * i));
    for (const s of states.slice(27)) expect(s.vy).toBeCloseTo(-30, 9);
  });

  it('GDD-WLD-24 an open poncho and all that goes across are as elsewhere', () => {
    const start = swimmer({ y: 600, vy: 300 });
    expect(moves(play(start, times(60, { move: 1, jumpHeld: true }), bubbling(deep)))).toEqual(moves(play(start, times(60, { move: 1, jumpHeld: true }), deep)));
    const shut = play(start, times(60, right), bubbling(deep));
    expect(across(shut)).toEqual(across(play(start, times(60, right), deep)));
    expect(last(shut).vx).toBeCloseTo(90, 9);
    // Up and down they differ.
    expect(last(shut).vy).toBeCloseTo(-30, 9);
  });

  it('GDD-WLD-24 the middle of his box decides an ojo, where it is at the start of the step', () => {
    // Columns 8 to 10 of row 11, x 128 to 176 and y 176 to 192, in the middle of the pool.
    const world = withPools(banked, [POOL], [], [{ col0: 8, col1: 10, row0: 11, row1: 11 }]);
    const vy = (x: number, middle: number, o: Partial<PlayerState> = {}) => Math.round(step(swimmer({ x, y: middle + 16, ...o }), idle, world, ABIL).vy * 1000) / 1000;
    expect([127.99, 128, 175.99, 176].map((x) => vy(x, 184))).toEqual([10, -10, -10, 10]);
    // Under it he is on the pool's floor.
    expect([175.99, 176, 191.99, 192].map((y) => vy(150, y))).toEqual([10, -10, -10, 0]);
    // On his way in he still sinks for this step, and on his way out he is still lifted.
    expect([vy(127.99, 184, { vx: 60 }), vy(175.99, 184, { vx: 60 })]).toEqual([10, -10]);
    expect(vy(150, 175.99, { vy: 60 })).toBe(60);
  });

  it('GDD-WLD-24 out of an ojo he sinks again', () => {
    // An ojo left of x 112.
    const world: World = { ...deep, ojoAt: (x) => x < 112 };
    const states = play(swimmer({ vy: -30 }), times(45, right), world);
    expect(vys(after(112, states).slice(0, 11))).toEqual([-20, -10, 0, 10, 20, 30, 40, 50, 60, 60, 60]);
    expect(vys(states.slice(0, 3))).toEqual([-30, -30, -30]);
  });

  it('GDD-WLD-24 in an ojo inside a current both act', () => {
    const states = play(swimmer(), times(4, idle), bubbling(stream(60)));
    expect(vxs(states)).toEqual([10, 20, 30, 40]);
    expect(vys(states)).toEqual([-10, -20, -30, -30]);
  });

  it('GDD-WLD-24 under rock an ojo holds him against it', () => {
    // Rock over the whole width from y 224 to 240.
    const roofed = bubbling(pool(160, 400, (_tx, ty) => ty === 14));
    const states = play(swimmer({ y: 280 }), times(40, idle), roofed);
    const under = states.findIndex((s) => s.y === 272);
    expect(under).toBeGreaterThan(0);
    for (const s of states.slice(under)) expect(s).toMatchObject({ x: 100, y: 272, vy: 0, swimming: true });
  });

  it('GDD-WLD-24 the grid holds each ojo, and nothing beside them', () => {
    const world = withPools(banked, [POOL], [], [{ col0: 6, col1: 7, row0: 10, row1: 12 }, { col0: 10, col1: 10, row0: 11, row1: 11 }]);
    expect([95.9, 96, 127.9, 128].map((x) => world.ojoAt!(x, 170))).toEqual([false, true, true, false]);
    expect([159.9, 160, 207.9, 208].map((y) => world.ojoAt!(100, y))).toEqual([false, true, true, false]);
    expect(world.ojoAt!(168, 184)).toBe(true);
    // The water is where it was.
    expect(world.waterAt!(168, 184)).toBe(160);
    for (const none of [withPools(banked, [POOL]), withPools(banked, [POOL], [], [])]) expect(Object.keys(none)).not.toContain('ojoAt');
  });

  it("GDD-WLD-24 in a run a level's ojo lifts him, and without one he sinks", () => {
    const ojos = [{ col0: 5, col1: 7, row0: 10, row1: 24 }];
    const lifted = runs(swimmer(), times(4, idle), {}, { ...LEVEL, ojos }).map((r) => r.player);
    expect(vys(lifted)).toEqual([-10, -20, -30, -30]);
    expect(vys(runs(swimmer(), times(4, idle)).map((r) => r.player))).toEqual([10, 20, 30, 40]);
  });
});

/** The same water with salt under y `cloud` in every column; by default deep water whose surface is at y 160 and whose floor is at y 800. */
const salted = (cloud = 240, world: World = pool(160, 800)): World => ({ ...world, cloudAt: () => cloud });
/** How far under the cloud at y `cloud` the middle of his box is, in tiles. */
const under = (cloud: number, s: PlayerState): number => (s.y - 16 - cloud) / 16;
const deepest = (cloud: number, states: readonly PlayerState[]): number => Math.max(...states.map((s) => under(cloud, s)));
/** At rest on the cloud at y `cloud`. */
const resting = (cloud = 240, o: Partial<PlayerState> = {}): PlayerState => swimmer({ y: cloud + 16, ...o });
const plunges = (states: readonly PlayerState[]): number => states.filter((s) => s.water === 'plunge').length;
const throughs = (states: readonly PlayerState[]): number => states.filter((s) => s.water === 'cloud').length;
/**
 * A tap in the air over the water, and the dive that follows, with nothing held. From y 96 the step he enters on ends with his middle on the
 * surface (within 0.2 px): a step that ends deeper takes him up to 0.3 tiles deeper.
 */
const dived = (world: World, steps = 120): PlayerState[] => play(inAir({ y: 96, airSteps: 6 }), [hold, ...times(steps, idle)], world);
/** `states` up to the first that is deepest (he stops going down). */
const toDeepest = (states: readonly PlayerState[]): readonly PlayerState[] => {
  const turn = states.findIndex((s, i) => i > 0 && s.swimming === true && s.vy <= 0);
  expect(turn).toBeGreaterThan(0);
  return states.slice(0, turn + 1);
};
/** Held from `from` until he is out of the water and at the top: his feet over the surface at y 160, in tiles. */
const thrown = (from: PlayerState, world: World): number => {
  const states = play(from, times(200, hold), world);
  const out = states.findIndex((s) => s.water === 'out');
  expect(out).toBeGreaterThanOrEqual(0);
  const top = states.findIndex((s, i) => i >= out && s.vy >= 0);
  return over(states.slice(0, top + 1));
};

// The expected numbers are the plan's, from the GDD: in the salt a shut poncho brakes at 1500 px/s² while it goes down, 25 a step, and drifts
// up to 60 px/s at 600 px/s², 10 a step; an open one is pushed up at 3000 px/s² (and 1500 more while he goes down) to at most 760; a tap
// dives at 480; the cloud holds him at 250 px/s or slower.
describe('GDD-WLD-24 water: the salt under the cloud', () => {
  it('GDD-WLD-24 a real dive goes through the cloud, and shut he comes back to rest on it', () => {
    for (const [tiles, depth] of [[3, 3], [4, 2.5], [5, 1.9]] as const) {
      const cloud = 160 + 16 * tiles;
      const world = salted(cloud);
      const states = dived(world, 240);
      expect(states.some((s) => s.dive !== undefined)).toBe(true);
      expect(throughs(states), `${tiles} tiles of fresh water`).toBe(1);
      expect(Math.abs(deepest(cloud, states) - depth), `deepest ${deepest(cloud, states)} under, ${tiles} fresh`).toBeLessThanOrEqual(0.1);
      const down = states.findIndex((s) => s.water === 'cloud');
      const back = states.findIndex((s, i) => i > down && onCloud(s, world));
      expect(back).toBeGreaterThan(down);
      expect(states.length).toBeGreaterThan(back + 60);
      for (const s of states.slice(back, back + 60)) {
        expect(s).toMatchObject({ y: cloud + 16, vy: 0, swimming: true });
        expect(onCloud(s, world)).toBe(true);
      }
    }
  });

  it('GDD-WLD-24 a fall at terminal velocity does not go through', () => {
    for (const tiles of [3, 4, 5]) {
      const cloud = 160 + 16 * tiles;
      const world = salted(cloud);
      const states = play(inAir({ y: 100, vy: 360 }), times(200, idle), world);
      expect(deepest(cloud, states), `${tiles} tiles`).toBe(0);
      expect(throughs(states)).toBe(0);
      expect(last(states)).toMatchObject({ y: cloud + 16, vy: 0, swimming: true });
    }
  });

  it('GDD-WLD-24 going down the cloud holds him at 250 px/s, and a step faster goes through', () => {
    // The fresh water slows him by 15 a step, and his middle is 2 px over the cloud.
    const at = (vy: number) => step(resting(240, { y: 254, vy }), idle, salted(), ABIL);
    expect(at(265)).toMatchObject({ y: 256, vy: 0, swimming: true });
    expect(at(265)).not.toHaveProperty('water');
    expect(at(280).vy).toBeCloseTo(265, 9);
    expect(at(280).water).toBe('cloud');
    expect(at(280).y).toBeGreaterThan(256);
    expect(at(265.5).water).toBe('cloud');
    // Open too, at 250 or slower: 265 is slowed by the 1500 and the 900.
    const open = step(resting(240, { y: 254, vy: 290, ...held }), hold, salted(), ABIL);
    expect(open).toMatchObject({ y: 256, vy: 0 });
  });

  it('GDD-WLD-24 a step that ends with his middle on the cloud from over it keeps its speed, and the next holds him', () => {
    const states = play(resting(240, { y: 255, vy: 60 }), [idle, idle], salted());
    expect(states[0]).toMatchObject({ y: 256, vy: 60 });
    expect(states[1]).toMatchObject({ y: 256, vy: 0 });
  });

  it('GDD-WLD-24 up through the cloud: shut at 250 or slower he is held, faster he goes through', () => {
    // At 60, a px a step, he ends right on it from 1 px under, and is held at once.
    const slow = step(resting(240, { y: 257, vy: -60 }), idle, salted(), ABIL);
    expect(slow).toMatchObject({ y: 256, vy: 0, swimming: true });
    expect(slow).not.toHaveProperty('water');
    // Faster, from 2 px under: shut in the salt he is slowed by 10 a step.
    const at = (vy: number) => step(resting(240, { y: 258, vy }), idle, salted(), ABIL);
    expect(at(-260)).toMatchObject({ y: 256, vy: 0 });
    expect(at(-260.5)).toMatchObject({ water: 'cloud' });
    // A step that ends half a px under it has not reached it.
    expect(step(resting(240, { y: 257.5, vy: -60 }), idle, salted(), ABIL)).toMatchObject({ y: 256.5, vy: -60 });
    expect(at(-275)).toMatchObject({ water: 'cloud' });
    expect(at(-275).vy).toBeCloseTo(-265, 9);
    expect(at(-400)).toMatchObject({ water: 'cloud' });
    expect(at(-400).vy).toBeCloseTo(-390, 9);
    expect(at(-400).y).toBeLessThan(256);
  });

  it('GDD-WLD-24 an open poncho always goes up through the cloud', () => {
    const s = step(resting(240, { y: 257, vy: -60, ...held }), hold, salted(), ABIL);
    expect(s).toMatchObject({ water: 'cloud', vy: -110 });
    expect(s.y).toBeLessThan(256);
  });

  it('GDD-WLD-24 resting on the cloud a tap opens him, and he comes back onto it, never under it', () => {
    const world = salted();
    for (const n of [1, 6, 12]) {
      const states = play(resting(), [...times(n, hold), ...times(200, idle)], world);
      expect(states[0]!.vy).toBe(-25);
      for (const s of states) expect(s.y - 16).toBeLessThanOrEqual(240);
      expect(plunges(states)).toBe(0);
      expect(throughs(states)).toBe(0);
      expect(onCloud(last(states), world)).toBe(true);
    }
  });

  it('GDD-WLD-24 shut in the salt he drifts up at 60 px/s', () => {
    expect(vys(play(swimmer({ y: 500 }), times(8, idle), salted()))).toEqual([-10, -20, -30, -40, -50, -60, -60, -60]);
  });

  it('GDD-WLD-24 shut and falling in the salt he brakes at 1500 px/s²', () => {
    const states = play(swimmer({ y: 500, vy: 300 }), times(15, idle), salted());
    expect(vys(states)).toEqual([...Array.from({ length: 12 }, (_, i) => 275 - 25 * i), -10, -20, -30]);
    // Going down however slowly he is slowed by the 1500, and only then.
    expect(vys([0.5, 0, -0.5].map((vy) => step(swimmer({ y: 500, vy }), idle, salted(), ABIL)))).toEqual([-24.5, -10, -10.5]);
  });

  it('GDD-WLD-24 open in the salt he is pushed up at 3000 px/s², and 1500 more while he goes down, to at most 760', () => {
    const world = salted(200, deep);
    const rising = play(swimmer({ y: 700, ...held }), times(17, hold), world);
    expect(vys(rising)).toEqual([...Array.from({ length: 15 }, (_, i) => -50 * (i + 1)), -760, -760]);
    const falling = play(swimmer({ y: 500, vy: 480, ...held }), times(8, hold), world);
    expect(vys(falling)).toEqual([405, 330, 255, 180, 105, 30, -45, -95]);
    expect(vys([0.5, -0.5].map((vy) => step(swimmer({ y: 500, vy, ...held }), hold, world, ABIL)))).toEqual([-74.5, -50.5]);
  });

  it('GDD-WLD-24 a tap in the salt dives again at 480 px/s, at once, on the step he lets go', () => {
    for (const n of [1, 6, 12]) {
      const states = play(swimmer({ y: 500 }), [...times(n, hold), idle, idle], salted());
      expect(states[n]).toMatchObject({ water: 'plunge', swimming: true });
      expect(states[n]!.vy).toBeCloseTo(455, 9);
      expect(states[n]!.y - states[n - 1]!.y).toBeCloseTo((480 + 455) / 2 / 60, 9);
      expect(plunges(states), `${n} steps`).toBe(1);
      expect(states[n + 1]!.vy).toBeCloseTo(430, 9);
      // No tuck, and no dive of the air's.
      expect(states[n]).not.toHaveProperty('dive');
      expect(states[n]).not.toHaveProperty('tapKept');
    }
    const long = play(swimmer({ y: 500 }), [...times(13, hold), idle], salted());
    expect(plunges(long)).toBe(0);
    expect(long[13]!.vy).toBeCloseTo(long[12]!.vy + 10, 9);
  });

  it('GDD-WLD-24 without the dive no tap dives in the salt', () => {
    const states = play(swimmer({ y: 500 }), [hold, idle, idle], salted(), { glide: true, wallCling: true });
    expect(plunges(states)).toBe(0);
    expect(vys(states)).toEqual([-10, -20, -30]);
  });

  it('GDD-WLD-24 where the press began does not matter, and one the game never saw is no tap', () => {
    // Held in the air or in the fresh water for 5 steps, let go in the salt.
    const began = step(swimmer({ y: 500, jumpWasHeld: true, jumpHeldSteps: 5, pressSpent: true }), idle, salted(), ABIL);
    expect(began.water).toBe('plunge');
    const unseen = step(swimmer({ y: 500, jumpWasHeld: true }), idle, salted(), ABIL);
    expect(unseen).not.toHaveProperty('water');
    // Held from the surface and let go under the cloud within 12 steps.
    const crossing = play(resting(240, { y: 251, vy: 100 }), [hold, hold, hold, idle], salted(240, pool(160, 800)));
    expect(plunges(crossing)).toBe(0);
  });

  it('GDD-WLD-24 in the salt the first 6 held steps move as shut, and the 7th opens', () => {
    const open = play(swimmer({ y: 500 }), times(8, hold), salted());
    const shut = play(swimmer({ y: 500 }), times(6, idle), salted());
    expect(moves(open.slice(0, 6))).toEqual(moves(shut));
    expect(vys(open.slice(5))).toEqual([-60, -110, -160]);
    expect(plunges(open)).toBe(0);
  });

  it('GDD-WLD-24 open from 6 tiles under the cloud he comes out past 700 px/s, 11 tiles over', () => {
    for (const cloud of [208, 240]) {
      const world = salted(cloud);
      const from = swimmer({ y: cloud + 96 + 16, ...held });
      const out = play(from, times(100, hold), world).find((s) => s.water === 'out')!;
      expect(out.vy).toBeLessThan(-700);
      const top = thrown(from, world);
      expect(Math.abs(top - 11), `${top} over, cloud ${cloud}`).toBeLessThanOrEqual(0.15);
    }
  });

  it('GDD-WLD-24 one dive opened at its deepest point throws him 7 tiles over', () => {
    for (const cloud of [208, 240]) {
      const world = salted(cloud);
      const down = toDeepest(dived(world));
      const top = thrown(last(down), world);
      expect(Math.abs(top - 7), `${top} over, cloud ${cloud}`).toBeLessThanOrEqual(0.15);
    }
  });

  it('GDD-WLD-24 a dive, one quick tap and open again throws him 11 tiles over', () => {
    for (const cloud of [208, 240]) {
      const world = salted(cloud);
      const down = toDeepest(dived(world));
      const again = play(last(down), [hold, hold, hold, idle, ...times(40, idle)], world);
      expect(plunges(again)).toBe(1);
      const lower = toDeepest(again.slice(again.findIndex((s) => s.water === 'plunge')));
      const top = thrown(last(lower), world);
      expect(Math.abs(top - 11), `${top} over, cloud ${cloud}`).toBeLessThanOrEqual(0.15);
    }
  });

  it('GDD-WLD-24 into the fresh water at 760 he stays at 760 while he holds jump', () => {
    const states = play(swimmer({ y: 600, vy: -760, ...held }), times(10, hold), deep);
    expect(vys(states)).toEqual(Array.from({ length: 10 }, () => -760));
    // Shut he is slowed as ever.
    expect(step(swimmer({ y: 600, vy: -760 }), idle, deep, ABIL).vy).toBeCloseTo(-750, 9);
  });

  it('GDD-WLD-24 shut again on the way up in the salt he is slowed by 10 a step', () => {
    const states = play(swimmer({ y: 700, vy: -400 }), times(3, idle), salted(200, deep));
    expect(vys(states)).toEqual([-390, -380, -370]);
  });

  it('GDD-WLD-24 an ojo does nothing in the salt', () => {
    const states = play(swimmer({ y: 500 }), times(8, idle), salted(240, bubbling(pool(160, 800))));
    expect(vys(states)).toEqual([-10, -20, -30, -40, -50, -60, -60, -60]);
  });

  it('GDD-WLD-24 under a roof in the salt he lies against it, and a tap still dives', () => {
    // Rock from y 320 to 336, under the cloud.
    const world = salted(208, pool(160, 800, (_tx, ty) => ty === 20));
    const risen = play(swimmer({ y: 420 }), times(120, idle), world);
    expect(last(risen)).toMatchObject({ y: 368, vy: 0, swimming: true });
    const states = play(last(risen), [hold, idle, idle], world);
    expect(states[1]!.water).toBe('plunge');
    expect(states[1]!.y).toBeGreaterThan(368);
    expect(states[2]!.vy).toBeCloseTo(430, 9);
  });

  it('GDD-WLD-24 a wall whose foot ends at the cloud stops him on the cloud, and a dive takes him under it', () => {
    // Column 10, x 160 to 176, from the surface down to the cloud at y 240.
    const world = salted(240, pool(160, 800, (tx, ty) => tx === 10 && ty >= 10 && ty < 15));
    const stopped = play(resting(240, { x: 130 }), times(80, right), world);
    expect(last(stopped)).toMatchObject({ x: 154, vx: 0, vy: 0, y: 256 });
    expect(onCloud(last(stopped), world)).toBe(true);
    const states = play(inAir({ x: 100, y: 100, airSteps: 6 }), [hold, ...times(60, right), ...times(200, idle)], world);
    expect(throughs(states)).toBe(1);
    expect(last(states).x).toBeGreaterThan(182);
    expect(onCloud(last(states), world)).toBe(true);
  });

  it('GDD-WLD-24 on the cloud means swimming, at rest, with the middle of his box exactly on it', () => {
    const world = salted();
    expect(onCloud(resting(), world)).toBe(true);
    expect(onCloud(resting(240, { vy: 1 }), world)).toBe(false);
    expect(onCloud(resting(240, { y: 255 }), world)).toBe(false);
    expect(onCloud(resting(240, { y: 257 }), world)).toBe(false);
    const dry = resting();
    delete dry.swimming;
    expect(onCloud(dry, world)).toBe(false);
    expect(onCloud(resting(), water)).toBe(false);
  });

  it('GDD-WLD-24 the grid holds the cloud of the salt in this column of the pool, and nothing beside it', () => {
    // Columns 5 to 14 of rows 10 to 24, the salt in columns 8 and 9 from row 14 down.
    const tank = parseTiles(Array.from({ length: 30 }, (_, r) => Array.from({ length: 20 }, (_cell, c) => (r >= 25 || (r >= 2 && (c < 5 || c > 14)) ? '#' : '.')).join('')));
    const low = { col0: 5, col1: 14, row0: 10, row1: 24 };
    const salt = { col0: 8, col1: 9, row0: 14, row1: 24 };
    const world = withPools(tank, [low], [], [], [salt]);
    expect([170, 224, 300].map((y) => world.cloudAt!(136, y))).toEqual([224, 224, 224]);
    expect([127.9, 128, 159.9, 160].map((x) => world.cloudAt!(x, 300))).toEqual([null, 224, 224, null]);
    expect(world.cloudAt!(100, 300)).toBeNull();
    expect([159.9, 400].map((y) => world.cloudAt!(136, y))).toEqual([null, null]);
    // A second pool over the first, each with its own salt or none.
    const high = { col0: 5, col1: 14, row0: 2, row1: 7 };
    const two = withPools(tank, [high, low], [], [], [salt]);
    expect([two.cloudAt!(136, 50), two.cloudAt!(136, 170)]).toEqual([null, 224]);
    const both = withPools(tank, [high, low], [], [], [salt, { col0: 8, col1: 9, row0: 6, row1: 7 }]);
    expect([both.cloudAt!(136, 50), both.cloudAt!(136, 170)]).toEqual([96, 224]);
    for (const none of [withPools(tank, [low]), withPools(tank, [low], [], [], [])]) expect(Object.keys(none)).not.toContain('cloudAt');
    // The water is where it was.
    expect(world.waterAt!(136, 300)).toBe(160);
  });

  it('GDD-WLD-24 with no salt in his column nothing changes', () => {
    const tank = parseTiles(Array.from({ length: 30 }, (_, r) => Array.from({ length: 20 }, (_cell, c) => (r >= 25 || (r >= 10 && (c < 5 || c > 14)) ? '#' : '.')).join('')));
    const low = { col0: 5, col1: 14, row0: 10, row1: 24 };
    const inputs = [hold, ...times(40, idle), ...times(30, hold), ...times(5, idle), hold, idle, ...times(60, idle)];
    const start = inAir({ x: 100, y: 100, airSteps: 6 });
    const without = play(start, inputs, withPools(tank, [low]));
    expect(without.some((s) => s.swimming === true)).toBe(true);
    expect(play(start, inputs, withPools(tank, [low], [], [], [{ col0: 10, col1: 14, row0: 14, row1: 24 }]))).toEqual(without);
  });

  it("GDD-WLD-24 in a run he rests on a level's cloud, and without salt he sinks to the floor", () => {
    const salts = [{ col0: 0, col1: 29, row0: 15, row1: 24 }];
    const on = runs(swimmer({ y: 230 }), times(200, idle), {}, { ...LEVEL, salts });
    expect(last(on.map((r) => r.player))).toMatchObject({ y: 256, vy: 0, swimming: true });
    expect(last(runs(swimmer({ y: 230 }), times(200, idle)).map((r) => r.player))).toMatchObject({ y: 400, vy: 0 });
  });
});
