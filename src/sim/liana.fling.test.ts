import { describe, expect, it } from 'vitest';
import { TILE } from '../config/tuning';
import { gripAt, type HeldLiana, type Liana } from './liana';
import { spawn, type Abilities, type PlayerInput } from './movement';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles } from './tilemap';

// GDD-WLD-19: the flings of a 3-, 4- and 5-tile liana, measured on the real `stepRun` (L-003): where a let-go at step k comes down, back at the
// height of the rest hang's feet, as `wallkick.reach.test.ts`'s `across` measures a kick. The values are what the build gave, pinned.
const idle: PlayerInput = { move: 0, jumpHeld: false };
const hold: PlayerInput = { move: 0, jumpHeld: true };
const LENGTHS = [48, 64, 80] as const;
const STEPS = [1, 5, 10, 15, 20, 25, 30] as const;
const ANCHOR_X = 328;
const ANCHOR_Y = 160;

/** 120 x 40 tiles, floor rows 38 and 39 (y 608), one solid tile at col 20 row 9 (x 320 to 336, y 144 to 160): the liana hangs from its underside. */
const levelOf = (length: number, abilities: Abilities): Level => ({
  world: parseTiles(Array.from({ length: 40 }, (_row, r) => Array.from({ length: 120 }, (_col, c) => (r >= 38 || (c === 20 && r === 9) ? '#' : '.')).join(''))),
  spawn: { x: 24, y: 38 * TILE },
  ofrendas: [], spikes: [], crumbles: [], springs: [], platforms: [],
  tacos: [], pinatas: [], doors: [], keys: [], fragiles: [], enemies: [],
  abilities,
  lianas: [{ x: ANCHOR_X, y: ANCHOR_Y, length }],
});

interface Fling {
  /** His x minus the anchor's, on the first step he is back at the rest hang's feet, falling: px. */
  across: number;
  /** The steps from the let-go step (0) to that step. */
  steps: number;
  /** The rest hang's feet y minus his least feet y over the flight: px. */
  peak: number;
}

/** Hanging at step 0, idling to step k - 1, a press on step k, jump held after it; the first step he is back down at the rest hang's feet. */
function fling(length: number, k: number, abilities: Abilities): Fling & { x: number; gripX: number } {
  const lvl = levelOf(length, abilities);
  const def: Liana = lvl.lianas![0]!;
  const start: HeldLiana = { phase: 'held', k: 0, dir: 1 };
  const grip = gripAt(def, start);
  const rest = ANCHOR_Y + length + 32;
  let r: RunState = { ...startRun(lvl), player: { ...spawn(grip.x, grip.y + 32), grounded: false, liana: 0 }, lianas: [start] };
  for (let i = 1; i < k; i++) r = stepRun(r, idle, lvl);
  const states: RunState[] = [];
  for (let i = 0; i < 400; i++) {
    r = stepRun(r, hold, lvl);
    states.push(r);
    if (i > 0 && r.player.vy > 0 && r.player.y >= rest) break;
  }
  const last = states[states.length - 1]!;
  expect(last.player.y).toBeGreaterThanOrEqual(rest);
  const letGoGrip = gripAt(def, { phase: 'held', k, dir: 1 });
  return { across: last.player.x - ANCHOR_X, steps: states.length - 1, peak: rest - Math.min(...states.map((s) => s.player.y)), x: last.player.x, gripX: letGoGrip.x };
}

/** [across, steps, peak] for each let-go step of each length. */
type Table = readonly (readonly (readonly [number, number, number])[])[];

const WITHOUT: Table = [
    [[68.937, 33, 56.478], [73.182, 33, 57.426], [72.066, 33, 60.091], [66.818, 34, 63.651], [65.189, 34, 67.119], [69.021, 35, 69.6], [69.941, 35, 70.496]],
    [[91.916, 33, 56.492], [97.576, 33, 57.755], [96.089, 33, 61.309], [89.091, 34, 66.056], [77.083, 35, 70.68], [81.028, 36, 73.988], [82.255, 36, 75.183]],
    [[114.895, 33, 56.505], [121.97, 33, 58.085], [122.743, 34, 62.527], [113.34, 35, 68.461], [97.633, 36, 74.24], [92.035, 36, 78.376], [93.569, 36, 79.869]],
];
const WITH: Table = [
    [[137.871, 68, 56.478], [138.541, 68, 57.426], [132.081, 71, 60.091], [114.258, 74, 63.651], [108.189, 77, 67.119], [113.021, 79, 69.6], [114.941, 80, 70.496]],
    [[183.829, 68, 56.492], [187.211, 69, 57.755], [178.214, 72, 61.309], [155.507, 76, 66.056], [123.123, 80, 70.68], [128.028, 83, 73.988], [130.255, 84, 75.183]],
    [[229.786, 68, 56.505], [234.014, 69, 58.085], [225.4, 73, 62.527], [198.337, 78, 68.461], [157.74, 83, 74.24], [142.035, 86, 78.376], [145.569, 88, 79.869]],
];

/** Every value of the table the build printed, pinned: [across (px), steps, peak (px)] for each length and each let-go step. */
function pinned(abilities: Abilities, expected: Table) {
  LENGTHS.forEach((length, li) => {
    STEPS.forEach((k, ki) => {
      const f = fling(length, k, abilities);
      const [across, steps, peak] = expected[li]![ki]!;
      expect(f.across, `${length} px, step ${k}: across`).toBeCloseTo(across, 2);
      expect(f.steps, `${length} px, step ${k}: steps`).toBe(steps);
      expect(f.peak, `${length} px, step ${k}: peak`).toBeCloseTo(peak, 2);
    });
  });
}

describe('GDD-WLD-19 the flings of the lianas', () => {
  it('GDD-WLD-19 the flings of a 3-, 4- and 5-tile liana without the glide', () => {
    pinned({ glide: false, wallCling: false }, WITHOUT);
  });

  it('GDD-WLD-19 the flings of a 3-, 4- and 5-tile liana with the glide', () => {
    pinned({ glide: true, wallCling: false }, WITH);
  });

  it('GDD-WLD-19 a longer liana flings further', () => {
    for (const glide of [false, true]) {
      const [a, b, c] = LENGTHS.map((length) => fling(length, 1, { glide, wallCling: false }).across);
      expect(a).toBeLessThan(b!);
      expect(b).toBeLessThan(c!);
    }
  });

  it('GDD-WLD-19 with the glide early is far and late is high', () => {
    for (const length of LENGTHS) {
      const early = fling(length, 1, { glide: true, wallCling: false });
      const late = fling(length, 30, { glide: true, wallCling: false });
      expect(early.across).toBeGreaterThan(late.across);
      expect(late.peak).toBeGreaterThan(early.peak);
      const earlyOn = fling(length, 1, { glide: false, wallCling: false });
      const lateOn = fling(length, 30, { glide: false, wallCling: false });
      expect(lateOn.peak).toBeGreaterThan(earlyOn.peak);
    }
  });

  it('GDD-WLD-19 the back swing flings the same the other way', () => {
    const ab = { glide: false, wallCling: false };
    const ahead = fling(64, 20, ab);
    const behind = fling(64, 40, ab);
    expect(behind.x - behind.gripX).toBeCloseTo(-(ahead.x - ahead.gripX), 6);
    expect(behind.steps).toBe(ahead.steps);
  });
});
