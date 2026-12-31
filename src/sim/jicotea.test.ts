import { describe, expect, it } from 'vitest';
import { freshJicoteas, landOnJicoteas, stepJicotea, sunk, type Jicotea } from './jicotea';
import { flatWorld, spawn, step, type Abilities, type PlayerInput, type PlayerState } from './movement';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles } from './tilemap';

// GDD-ENM-06: the Jicotea. The expected numbers are the GDD's: a shell 36 px wide with its top 6 px out of the water; a dive drives her down
// 12 tiles (192 px) in one step for the blow and 48 more, 15 steps at the bottom, back up in 32 at up to 720 px/s; on her he steers at 90 px/s
// at 600 px/s². The pond's surface is at y 96, so her top asleep is y 90 and at the bottom y 282.
const ABIL: Abilities = { glide: true, wallCling: true, dive: true };
const idle: PlayerInput = { move: 0, jumpHeld: false };
const hold: PlayerInput = { move: 0, jumpHeld: true };
const left: PlayerInput = { move: -1, jumpHeld: false };
const right: PlayerInput = { move: 1, jumpHeld: false };
const SHELL: Jicotea = { x: 200, y: 96 };
const SECOND: Jicotea = { x: 300, y: 96 };

type Tile = readonly [number, number];
/** 30 x 22 tiles: banks left of x 64 and from x 400 on up to the surface at y 96, a floor at y 336, water between them; `rock` adds tiles [col, row]. */
function pond(o: Partial<Level> = {}, rock: readonly Tile[] = []): Level {
  const rocks = new Set(rock.map(([c, r]) => `${c},${r}`));
  const rows = Array.from({ length: 22 }, (_, r) => Array.from({ length: 30 }, (_c, c) => (r === 21 || (r >= 6 && (c < 4 || c > 24)) || rocks.has(`${c},${r}`) ? '#' : '.')).join(''));
  return {
    world: parseTiles(rows), spawn: { x: 40, y: 96 }, ofrendas: [], spikes: [], crumbles: [], springs: [], platforms: [], tacos: [], pinatas: [], doors: [], keys: [], fragiles: [], enemies: [],
    pools: [{ col0: 4, col1: 24, row0: 6, row1: 20 }], jicoteas: [SHELL], abilities: ABIL, ...o,
  };
}

const inRun = (level: Level, player: PlayerState, o: Partial<RunState> = {}): RunState => ({ ...startRun(level), player, ...o });
function play(level: Level, run: RunState, inputs: readonly PlayerInput[]): RunState[] {
  const out: RunState[] = [];
  for (const input of inputs) out.push((run = stepRun(run, input, level)));
  return out;
}
const times = (n: number, input: PlayerInput): PlayerInput[] => Array.from({ length: n }, () => input);
const last = <T>(all: readonly T[]): T => all[all.length - 1]!;
const count = (r: RunState): number => r.jicoteas![0]!;

/** In the drop of a dive over her. */
const dropping = (o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(200, 70), grounded: false, coyote: 0, airSteps: 6, dive: 5, vy: 480, ...o });
/** In the water. */
const swimmer = (o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(200, 200), grounded: false, coyote: 0, swimming: true, ...o });

/** A dive on her and `n` steps of `idle`: the state of each step from the one that lands on her. */
function dived(level: Level = pond(), o: Partial<PlayerState> = {}, n = 100): RunState[] {
  const states = play(level, inRun(level, dropping(o)), times(n + 3, idle));
  return states.slice(states.findIndex((r) => r.player.jicotea !== undefined));
}
/** Him on her on the step her count is `t`. */
const at = (t: number, level: Level = pond()): RunState => dived(level)[t - 1]!;
/** `run` with these fields of his changed. */
const moved = (run: RunState, o: Partial<PlayerState>): RunState => ({ ...run, player: { ...run.player, ...o } });

describe('GDD-ENM-06 Jicotea: her way', () => {
  it('GDD-ENM-06 she goes down 192 px, stays and comes back up', () => {
    expect([sunk(0), sunk(1)]).toEqual([0, 0]);
    for (let t = 49; t <= 64; t++) expect(sunk(t)).toBe(192);
    expect(sunk(48)).toBeLessThan(192);
    expect(sunk(65)).toBeLessThan(192);
    expect(sunk(stepJicotea(95))).toBe(0);
    // The first step after the blow, 475 px/s, and the last step up.
    expect(sunk(2) - sunk(1)).toBeCloseTo((192 * 95) / 2304, 9);
    expect((sunk(2) - sunk(1)) * 60).toBeCloseTo(475.0, 0);
    expect(sunk(95)).toBeCloseTo((192 * 63) / 1024, 9);
    expect(sunk(95)).toBeGreaterThanOrEqual(11.8);
    for (let t = 1; t < 95; t++) {
      const px = sunk(t + 1) - sunk(t);
      expect(px * 60).toBeLessThanOrEqual(480);
      expect(px * 60).toBeGreaterThanOrEqual(-720);
      if (t < 49) expect(px).toBeGreaterThan(0);
      if (t >= 64) expect(px).toBeLessThan(0);
    }
  });

  it('GDD-ENM-06 her count runs 95 steps from the blow and then she sleeps', () => {
    expect(freshJicoteas([SHELL, SECOND])).toEqual([0, 0]);
    expect(stepJicotea(0)).toBe(0);
    const counts = [1];
    for (let i = 0; i < 200 && last(counts) !== 0; i++) counts.push(stepJicotea(last(counts)));
    expect(counts).toEqual([...Array.from({ length: 95 }, (_, i) => i + 1), 0]);
  });
});

/** Him dropped on her from just over her shell, without a dive. */
const landed = (level: Level = pond()): RunState => last(play(level, inRun(level, { ...spawn(200, 80), grounded: false, coyote: 0 }), times(30, idle)));

describe('GDD-ENM-06 Jicotea: asleep', () => {
  it('GDD-ENM-06 asleep he lands on her and stands 6 px over the surface', () => {
    const r = landed();
    expect(r.player).toMatchObject({ x: 200, y: 90, vy: 0, grounded: true });
    expect(r.player).not.toHaveProperty('jicotea');
    expect(r.player).not.toHaveProperty('swimming');
    expect(r.jicoteas).toEqual([0]);
  });

  it('GDD-ENM-06 asleep he walks on her at 120 px/s and falls off her edge into the water', () => {
    const states = play(pond(), landed(), times(60, right));
    const onHer = states.filter((r) => r.player.grounded);
    expect(last(onHer).player.vx).toBe(120);
    for (const r of onHer) expect(r.player.y).toBe(90);
    expect(last(onHer).player.x).toBeGreaterThan(218);
    expect(last(states).player).toMatchObject({ swimming: true, grounded: false });
    expect(last(states).player.y).toBeGreaterThan(96);
    for (const r of states) expect(r.jicoteas).toEqual([0]);
  });

  it('GDD-ENM-06 asleep he jumps 3 tiles off her as off the ground', () => {
    const inputs = [...times(30, hold), ...times(60, idle)];
    const states = play(pond(), landed(), inputs);
    let p = spawn(200, 160);
    let ground = 160;
    for (const input of inputs) ground = Math.min(ground, (p = step(p, input, flatWorld(160), ABIL)).y);
    const height = 90 - Math.min(...states.map((r) => r.player.y));
    expect(height).toBeCloseTo(160 - ground, 9);
    expect(height).toBeGreaterThanOrEqual(48);
    expect(last(states).player).toMatchObject({ y: 90, grounded: true });
  });

  it('GDD-ENM-06 a plain fall at 500 px/s does not wake her', () => {
    const carried: PlayerState = { ...spawn(200, 86), grounded: false, vy: 500 };
    const out = landOnJicoteas(carried, { ...carried, y: 86 + 500 / 60 }, [SHELL], [0], [0], flatWorld(336));
    expect(out.jicoteas).toEqual([0]);
    expect(out.player).toMatchObject({ y: 90, vy: 0, grounded: true });
    expect(out.player).not.toHaveProperty('jicotea');
    expect(out.player).not.toHaveProperty('thud');
  });

  it('GDD-ENM-06 asleep he passes her from below and from the side', () => {
    const rise = play(pond(), inRun(pond(), swimmer()), times(60, hold));
    const up = rise.slice(0, rise.findIndex((r) => r.player.vy >= 0));
    expect(Math.min(...up.map((r) => r.player.y))).toBeLessThan(90);
    for (const r of up) expect(r.player).toMatchObject({ x: 200, grounded: false });
    for (const r of rise) expect(r.jicoteas).toEqual([0]);
    // Floating at the surface he swims through her shell's sides.
    const across = play(pond(), inRun(pond(), swimmer({ x: 160, y: 112, jumpWasHeld: true, jumpHeldSteps: 30 })), times(60, { move: 1, jumpHeld: true }));
    expect(last(across).player.x).toBeGreaterThan(230);
    for (const r of across) expect(r.player).toMatchObject({ y: 112, grounded: false, swimming: true });
  });
});

describe('GDD-ENM-06 Jicotea: a dive on her', () => {
  it('GDD-ENM-06 a dive wakes her with a thud and he stands on her', () => {
    const r = dived()[0]!;
    expect(r.jicoteas).toEqual([1]);
    expect(r.player).toMatchObject({ x: 200, y: 90, vy: 0, grounded: false, jicotea: 0, thud: true });
    expect(r.player).not.toHaveProperty('dive');
    expect(r.player).not.toHaveProperty('swimming');
  });

  it('GDD-ENM-06 a tap out of a jump on her dives onto her', () => {
    const level = pond();
    const inputs = [...times(30, idle), ...times(20, hold), idle, hold, idle, ...times(40, idle)];
    const states = play(level, inRun(level, { ...spawn(200, 90), grounded: true }), inputs);
    const blow = states.find((r) => r.player.jicotea !== undefined)!;
    expect(blow.jicoteas).toEqual([1]);
    expect(blow.player).toMatchObject({ y: 90, thud: true });
  });

  it('GDD-ENM-06 down she takes him with his feet on her shell, under water from the step his middle is', () => {
    const states = dived().slice(0, 95);
    states.forEach((r, i) => {
      expect(count(r)).toBe(i + 1);
      expect(r.player).toMatchObject({ x: 200, jicotea: 0, grounded: false, jumpHeldSteps: i === 0 ? expect.any(Number) : 0 });
      expect(r.player.y).toBeCloseTo(90 + sunk(i + 1), 9);
      // His middle is under once she is 22 px down.
      expect(r.player.swimming === true).toBe(sunk(i + 1) > 22);
      // GDD-WLD-24: what the water ends.
      if (i > 0) expect(r.player).toMatchObject({ pressSpent: true, coyote: 0 });
    });
    expect(states[1]!.player.y).toBeCloseTo(90 + (192 * 95) / 2304, 9);
    expect(states[1]!.player.vy).toBeCloseTo(475, 0);
    expect(states.findIndex((r) => r.player.swimming)).toBe(3);
    expect(states.flatMap((r) => (r.player.water === 'splash' ? [count(r)] : []))).toEqual([4]);
    expect(states.flatMap((r) => (r.player.water === 'out' ? [count(r)] : []))).toEqual([95]);
  });

  it('GDD-ENM-06 at the bottom his hat is 154 px under the surface', () => {
    for (const t of [49, 64]) {
      const p = at(t).player;
      expect(p.y - 32 - 96).toBe(154);
    }
    expect(at(49).player.vy).toBeGreaterThan(0);
    expect(at(64).player.vy).toBe(0);
  });

  it('GDD-ENM-06 a dive on the second shell takes him down on that one', () => {
    const level = pond({ jicoteas: [SHELL, SECOND] });
    const states = dived(level, { x: 300 }, 60);
    expect(states[0]!.jicoteas).toEqual([0, 1]);
    expect(states[50]!.jicoteas).toEqual([0, 51]);
    expect(states[50]!.player).toMatchObject({ x: 300, y: 282, jicotea: 1 });
  });

  it('GDD-ENM-06 a dive on her while she is up and about does not start her over', () => {
    const carried: PlayerState = { ...spawn(200, 90 + sunk(80) - 6), grounded: false, dive: 6, vy: 480 };
    const out = landOnJicoteas(carried, { ...carried, y: carried.y + 8 }, [SHELL], [80], [81], flatWorld(336));
    expect(out.jicoteas).toEqual([81]);
    expect(out.player).toMatchObject({ y: 90 + sunk(81), jicotea: 0, grounded: false, swimming: true });
    expect(out.player.vy).toBeCloseTo((sunk(81) - sunk(80)) * 60, 9);
    for (const key of ['dive', 'thud']) expect(out.player).not.toHaveProperty(key);
  });

  it('GDD-ENM-06 a dive on the step she comes back up sends her down again', () => {
    const carried: PlayerState = { ...spawn(200, 88), grounded: false, dive: 6, vy: 480 };
    const stepped: PlayerState = { ...carried, y: 96 };
    const out = landOnJicoteas(carried, stepped, [SHELL], [95], [0], flatWorld(336));
    expect(out.jicoteas).toEqual([1]);
    expect(out.player).toMatchObject({ y: 90, vy: 0, jicotea: 0, thud: true });
    // Without a dive he only stands on her.
    const { dive, ...undived } = stepped;
    expect(dive).toBe(6);
    const plain = landOnJicoteas(carried, undived, [SHELL], [95], [0], flatWorld(336));
    expect(plain.jicoteas).toEqual([0]);
    expect(plain.player).toMatchObject({ y: 90, grounded: true });
    expect(plain.player).not.toHaveProperty('jicotea');
  });
});

describe('GDD-ENM-06 Jicotea: on her under water', () => {
  it('GDD-ENM-06 he goes across at 90 px/s at 10 px/s a step and neither sinks nor floats', () => {
    const states = play(pond(), at(49), times(11, right));
    expect(states.map((r) => Math.round(r.player.vx * 1000) / 1000)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 90, 90]);
    for (const r of states) expect(r.player).toMatchObject({ y: 282, vy: 0, jicotea: 0, facing: 1, swimming: true });
  });

  it('GDD-ENM-06 he goes across just as when he swims', () => {
    const inputs = [right, right, right, idle, left, left, { move: -0.5, jumpHeld: false }, { move: 3, jumpHeld: false }, idle, left];
    const bare = pond({ jicoteas: [] });
    const ridden = play(pond(), at(49), inputs);
    const swum = play(bare, inRun(bare, swimmer({ y: 282 })), inputs);
    expect(ridden.map((r) => [r.player.x, r.player.vx, r.player.facing])).toEqual(swum.map((r) => [r.player.x, r.player.vx, r.player.facing]));
  });

  it('GDD-ENM-06 on her the jump of the step she caught him on is not carried on', () => {
    const r = stepRun(moved(at(50), { takeoff: 'jump' }), idle, pond());
    expect(r.player).toMatchObject({ jicotea: 0 });
    expect(r.player).not.toHaveProperty('takeoff');
    // Nor the thud of the blow.
    expect(at(2).player).not.toHaveProperty('thud');
  });

  it('GDD-ENM-06 a wall stops him on her', () => {
    const level = pond({}, [[14, 16], [14, 17]]);
    const states = play(level, moved(at(49, level), { x: 215, vx: 90 }), times(4, right));
    expect(states.map((r) => [r.player.x, r.player.vx])).toEqual([[216.5, 90], [218, 90], [218, 0], [218, 0]]);
    for (const r of states) expect(r.player).toMatchObject({ y: 282, jicotea: 0 });
  });

  it('GDD-ENM-06 he is off when his box is no longer over her shell, not before', () => {
    for (const x of [176.1, 223.9]) expect(stepRun(moved(at(50), { x }), idle, pond()).player, `at ${x}`).toMatchObject({ x, jicotea: 0 });
    for (const x of [176, 224]) expect(stepRun(moved(at(50), { x }), idle, pond()).player, `at ${x}`).not.toHaveProperty('jicotea');
  });

  it('GDD-ENM-06 off her edge at the bottom he swims on and she goes up without him', () => {
    const level = pond();
    const walk = play(level, moved(at(50), { x: 220 }), times(10, right));
    const off = walk.find((r) => r.player.jicotea === undefined)!;
    expect(off.player).toMatchObject({ y: 282, vy: 0, swimming: true });
    const states = play(level, off, times(60, idle));
    expect(states.slice(0, 4).map((r) => Math.round(r.player.vy))).toEqual([10, 20, 30, 40]);
    for (const r of states) expect(r.player).not.toHaveProperty('jicotea');
    expect(last(states).jicoteas).toEqual([0]);
    expect(last(states).player.y).toBeGreaterThan(282);
  });

  it('GDD-ENM-06 off her edge on the way down he keeps her speed and the water brakes him', () => {
    const off = stepRun(moved(at(10), { x: 223, vx: 90 }), right, pond());
    expect(off.player).not.toHaveProperty('jicotea');
    // (192 / 2304) * (39² - 38²) px in the step to her count of 11.
    expect(off.player.vy).toBeCloseTo(385, 9);
    expect(off.player.y).toBeCloseTo(90 + sunk(11), 9);
    expect(stepRun(off, idle, pond()).player.vy).toBeCloseTo(370, 9);
  });

  it('GDD-ENM-06 a press of jump at the bottom frees him and opens his poncho', () => {
    const states = play(pond(), at(50), times(4, hold));
    expect(states.map((r) => Math.round(r.player.vy * 1000) / 1000)).toEqual([-25, -50, -75, -100]);
    for (const r of states) expect(r.player).not.toHaveProperty('jicotea');
    expect(states.map(count)).toEqual([51, 52, 53, 54]);
  });

  it('GDD-ENM-06 a button held since before the landing does nothing until it is pressed again', () => {
    const level = pond();
    const states = play(level, inRun(level, dropping({ jumpWasHeld: true, jumpHeldSteps: 1 })), times(40, hold));
    expect(last(states).player).toMatchObject({ jicotea: 0, jumpWasHeld: true, jumpHeldSteps: 0 });
    expect(count(last(states))).toBeGreaterThan(30);
    const again = play(level, last(states), [idle, hold]);
    expect(again[0]!.player.jicotea).toBe(0);
    expect(again[1]!.player).not.toHaveProperty('jicotea');
  });

  it('GDD-ENM-06 pressed off on the way up at 416 px/s or more he goes on up and is not caught again', () => {
    // At her count of 83 she rises 416.25 px/s; he gets the open poncho's 25 on the step he lets go.
    const first = stepRun(at(83), hold, pond());
    expect(first.player.vy).toBeCloseTo(-441.25, 9);
    for (let t = 83; t <= 95; t++) {
      const states = play(pond(), at(t), times(90, hold));
      for (const r of states) {
        expect(r.player, `pressed at ${t}`).not.toHaveProperty('jicotea');
        expect(r.player.vy, `pressed at ${t}`).toBeGreaterThanOrEqual(-720);
      }
      for (const r of states.slice(0, 5)) expect(r.player.vy, `pressed at ${t}`).toBeLessThan(0);
    }
  });

  it('GDD-ENM-06 pressed off past the open poncho\'s own 620 px/s he keeps the speed she has given him: 7 tiles out by a press before that, more by a later one, and most by none', () => {
    const over = (t: number): number => (96 - Math.min(...play(pond(), at(t), times(120, hold)).map((r) => r.player.y))) / 16;
    expect(stepRun(at(93), hold, pond()).player.vy).toBeCloseTo(at(93).player.vy, 9);
    expect(over(91)).toBeCloseTo(7, 1);
    expect(over(93)).toBeGreaterThan(over(91) + 0.5);
    expect(over(95)).toBeGreaterThan(over(93) + 1);
    expect(over(95)).toBeLessThan(9.6);
  });
});

describe('GDD-ENM-06 Jicotea: rock in the way', () => {
  /** Rock over the right half of her shell, its foot at y 208. */
  const roof = pond({}, [[13, 12]]);
  /** Her last step at the bottom, then up with him at `x`. */
  const rise = (x: number): RunState[] => play(roof, moved(at(64), { x }), times(31, idle));

  it('GDD-ENM-06 with 6 px of rock or less in his way up he is moved clear and stays on', () => {
    for (const x of [207, 208]) {
      const states = rise(x);
      for (const r of states) expect(r.player, `at ${x}`).toMatchObject({ jicotea: 0 });
      expect(last(states).player, `at ${x}`).toMatchObject({ x: 202 });
    }
  });

  it('GDD-ENM-06 with more rock in his way up he is off under it and she passes', () => {
    const states = rise(208.5);
    const i = states.findIndex((r) => r.player.jicotea === undefined);
    expect(states[i]!.player).toMatchObject({ x: 208.5, y: 240, vy: 0, swimming: true });
    expect(count(states[i]!)).toBe(79);
    const after = [...states.slice(i), ...play(roof, last(states), times(10, idle))];
    for (const r of after) expect(r.player).not.toHaveProperty('jicotea');
    expect(last(after).jicoteas).toEqual([0]);
    expect(last(after).player.y).toBeGreaterThan(240);
  });

  it('GDD-ENM-06 rock a tile under the surface stops him out of the water', () => {
    const level = pond({}, [[12, 7]]);
    const states = dived(level, {}, 5);
    const i = states.findIndex((r) => r.player.jicotea === undefined);
    expect(count(states[i]!)).toBe(4);
    expect(states[i]!.player).toMatchObject({ y: 112, vy: 0 });
    for (const key of ['swimming', 'water']) expect(states[i]!.player).not.toHaveProperty(key);
  });

  it('GDD-ENM-06 rock under him on the way down leaves him on it, and she takes him again on the way up', () => {
    const level = pond({}, [[12, 15]]);
    const states = dived(level);
    const i = states.findIndex((r) => r.player.jicotea === undefined);
    expect(count(states[i]!)).toBe(27);
    expect(states[i]!.player).toMatchObject({ y: 240, vy: 0 });
    const back = states.findIndex((r, k) => k > i && r.player.jicotea === 0);
    expect(count(states[back]!)).toBeGreaterThan(64);
    expect(states[back]!.player.y).toBeLessThan(240);
  });
});

describe('GDD-ENM-06 Jicotea: the top and after', () => {
  it('GDD-ENM-06 still on her at the top he is thrown out at 720 px/s, over 10.5 to 11.6 tiles', () => {
    const top = at(95);
    expect(top.player).toMatchObject({ jicotea: 0 });
    const thrown = play(pond(), top, times(60, idle));
    expect(thrown[0]!.jicoteas).toEqual([0]);
    expect(thrown[0]!.player).toMatchObject({ y: 90, vy: -720, breached: true, airSteps: 6, grounded: false });
    expect(thrown[0]!.player).not.toHaveProperty('jicotea');
    expect(thrown[0]!.player).not.toHaveProperty('swimming');
    const tiles = (96 - Math.min(...thrown.map((r) => r.player.y))) / 16;
    expect(tiles).toBeGreaterThanOrEqual(10.5);
    expect(tiles).toBeLessThanOrEqual(11.6);
  });

  it('GDD-ENM-06 letting go of jump does not cut the throw', () => {
    const states = play(pond(), moved(at(95), { jumpWasHeld: true }), [hold, idle]);
    expect(states[0]!.player.vy).toBe(-720);
    expect(states[1]!.player.vy).toBeCloseTo(-695, 9);
  });

  it('GDD-ENM-06 coming down on her while she rises he is on her again', () => {
    const level = pond();
    const states = play(level, inRun(level, swimmer(), { jicoteas: [66] }), times(29, idle));
    const i = states.findIndex((r) => r.player.jicotea === 0);
    expect(i).toBeGreaterThan(0);
    const r = states[i]!;
    expect(count(r)).toBe(67 + i);
    expect(r.player.y).toBeCloseTo(90 + sunk(count(r)), 9);
    expect(r.player.vy).toBeCloseTo((sunk(count(r)) - sunk(count(r) - 1)) * 60, 9);
    expect(r.player).toMatchObject({ grounded: false, swimming: true });
    for (const s of states.slice(i)) expect(s.player.jicotea).toBe(0);
  });

  it('GDD-ENM-06 she lifts a floating Poncho out of the water and ends his hop', () => {
    const level = pond();
    const floating = swimmer({ y: 112, jumpWasHeld: true, jumpHeldSteps: 30 });
    const up = stepRun(inRun(level, floating, { jicoteas: [94] }), hold, level);
    expect(up.player).toMatchObject({ jicotea: 0, water: 'out' });
    expect(up.player.y).toBeCloseTo(90 + sunk(95), 9);
    expect(up.player).not.toHaveProperty('swimming');
    const carried: PlayerState = { ...swimmer({ y: 90 + sunk(81), vy: -200 }), hopping: true };
    const out = landOnJicoteas(carried, carried, [SHELL], [80], [81], flatWorld(336));
    expect(out.player.jicotea).toBe(0);
    expect(out.player).not.toHaveProperty('hopping');
  });

  it('GDD-ENM-06 the one he is on, or let go of this step, is not landed on', () => {
    const carried: PlayerState = { ...spawn(200, 90), grounded: false, jicotea: 0 };
    const stepped: PlayerState = { ...spawn(200, 91), grounded: false };
    expect(landOnJicoteas(carried, stepped, [SHELL], [0], [0], flatWorld(336))).toEqual({ player: stepped, jicoteas: [0] });
  });

  it('GDD-ENM-06 a hit that spends the taco pushes him sideways and leaves him on her', () => {
    const level = pond({ spikes: [{ col: 12, row: 14 }] });
    const states = dived(level, {}, 0);
    let r = inRun(level, states[0]!.player, { jicoteas: [1], power: 'taco' });
    for (let i = 0; i < 40 && r.power === 'taco'; i++) r = stepRun(r, idle, level);
    expect(r.power).toBe('base');
    expect(r.phase).toBe('playing');
    expect(r.player).toMatchObject({ jicotea: 0, vx: -80 });
    expect(stepRun(r, idle, level).player).toMatchObject({ jicotea: 0, vx: -70 });
  });

  it('GDD-ENM-06 after a lost life she is asleep at the top', () => {
    const level = pond({ spikes: [{ col: 12, row: 14 }] });
    let r = inRun(level, dropping());
    let splashed = false;
    for (let i = 0; i < 40 && r.phase === 'playing'; i++) {
      r = stepRun(r, idle, level);
      splashed ||= r.player.water === 'splash';
    }
    expect(splashed).toBe(true);
    expect(r.phase).toBe('respawning');
    // The step of the lost life moved her on as any other.
    expect(count(r)).toBeGreaterThan(1);
    expect(sunk(count(r))).toBeCloseTo(r.player.y - 90, 9);
    for (let i = 0; i < 100 && r.phase === 'respawning'; i++) r = stepRun(r, idle, level);
    expect(r.phase).toBe('playing');
    expect(r.jicoteas).toEqual([0]);
    expect(r.player).not.toHaveProperty('jicotea');
  });

  it('GDD-ENM-06 a life lost in a pit moves her on for that step too', () => {
    const level = pond();
    const r = stepRun(inRun(level, { ...spawn(40, 500), grounded: false }, { jicoteas: [10] }), idle, level);
    expect(r.phase).toBe('respawning');
    expect(r.jicoteas).toEqual([11]);
  });

  it('GDD-ENM-06 a run without jicoteas has neither key, before and after a lost life', () => {
    const { jicoteas, ...level } = pond({ spikes: [{ col: 12, row: 14 }] });
    expect(jicoteas).toEqual([SHELL]);
    const start = startRun(level);
    expect(Object.keys(start)).not.toContain('jicoteas');
    const states = play(level, inRun(level, dropping()), times(120, idle));
    expect(states.some((r) => r.phase === 'respawning')).toBe(true);
    expect(last(states).phase).toBe('playing');
    for (const r of states) {
      expect(Object.keys(r)).not.toContain('jicoteas');
      expect(Object.keys(r.player)).not.toContain('jicotea');
    }
  });
});
