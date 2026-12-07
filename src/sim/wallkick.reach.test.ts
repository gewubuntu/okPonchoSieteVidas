import { describe, expect, it } from 'vitest';
import { TILE, WALL } from '../config/tuning';
import { spawn, step, type Abilities, type PlayerInput, type PlayerState, type World } from './movement';

// GDD-MOV-08 Reach: the figures the GDD prints, on the real `step`. Expected values are the GDD's, to the precision it prints them.
// One wall to his right (its face at x = 320) and nothing else: well above any floor.
const wall: World = { solidTile: (tx) => tx >= 20 };
const FLUSH_R = 20 * TILE - 6; // feet x of a Poncho touching it
/** Far below everything the climbs below do. */
const FLOOR_ROW = 400;
const CLING: Abilities = { wallCling: true };

/** Sliding down the wall: in the air, pressing toward it, at 60 px/s. */
function sliding(ab: Abilities): PlayerState {
  let s: PlayerState = { ...spawn(FLUSH_R, 0), grounded: false, vy: 60, coyote: 0 };
  for (let i = 0; i < 10; i++) s = step(s, { move: 1, jumpHeld: false }, wall, ab);
  expect(s).toMatchObject({ clinging: true, vy: WALL.slideSpeed, x: FLUSH_R });
  return s;
}

/** The kick off the slide (step 0) and the steps after it, `steps` in all, with `input(i)` on step i. */
function kickOff(from: PlayerState, ab: Abilities, steps: number, input: (i: number) => PlayerInput): PlayerState[] {
  const states: PlayerState[] = [];
  let s = from;
  for (let i = 0; i < steps; i++) {
    s = step(s, input(i), wall, ab);
    states.push(s);
  }
  expect(states[0]!.takeoff).toBe('kick');
  return states;
}

/**
 * Away held from the lock's end, jump held throughout: his centre's distance across (tiles) from where it was on the step before the
 * kick, on the first step his feet are back at or below that height and `drop` tiles under it, and that step (the kick's is step 0).
 * The whole step, no interpolation between steps: the convention that reproduces the GDD's figures.
 */
function across(glide: boolean): { at: number; tiles: number[] } {
  const ab: Abilities = { wallCling: true, glide };
  const from = sliding(ab);
  const states = kickOff(from, ab, 200, (i) => ({ move: i > WALL.lockSteps ? -1 : 0, jumpHeld: true }));
  const first = (drop: number) => states.findIndex((p, i) => i > 0 && p.vy > 0 && p.y >= from.y + drop * TILE);
  return { at: first(0), tiles: [0, 1, 2, 3, 4].map((d) => (from.x - states[first(d)]!.x) / TILE) };
}

/**
 * The climb between two walls, as the GDD's probe ran it: pressing toward the wall ahead, a jump press whenever jump is not held that
 * is kept only if it kicks, jump held after each kick for `hold` steps or until he clings. `alternate` false keeps him steering at the
 * same wall. The height (feet y on the step before each kick) and the step of each kick.
 */
function climb(w: World, glide: boolean, hold: number, kicksWanted: number, steps = 8000, alternate = true) {
  const ab = { wallCling: true, glide };
  let s: PlayerState = spawn(20 * TILE - 7, FLOOR_ROW * TILE - 3200);
  s = { ...s, grounded: false, vy: 10 };
  let target: 1 | -1 = 1;
  for (let i = 0; i < 4; i++) s = step(s, { move: 1, jumpHeld: false }, w, ab);
  const ys: number[] = [];
  const ts: number[] = [];
  let since = 0;
  let held = false;
  for (let t = 0; t < steps && ys.length < kicksWanted; t++) {
    if (!held) {
      const k = step(s, { move: target, jumpHeld: true }, w, ab);
      if (k.takeoff === 'kick') {
        ys.push(s.y);
        ts.push(t);
        s = k;
        since = 1;
        held = true;
        if (alternate) target = target === 1 ? -1 : 1;
        continue;
      }
    }
    const jump: boolean = held && since <= hold && !s.clinging;
    s = step(s, { move: target, jumpHeld: jump }, w, ab);
    held = jump;
    since++;
    if (s.grounded) break;
  }
  return { ys, ts, end: s };
}

/** Two facing walls `gap` empty tiles apart (the right one's face at x = 320) and a floor far below. */
const chimney = (gap: number): World => ({ solidTile: (tx, ty) => tx >= 20 || tx < 20 - gap || ty >= FLOOR_ROW });

/** The best mean gain a kick (px, up) over holds 0 to 150, 8 kicks wanted, and the steps between kicks of that run. */
function ladder(gap: number, glide: boolean): { gain: number; steps: number } {
  let best = { gain: -Infinity, steps: 0 };
  for (let hold = 0; hold <= 150; hold++) {
    const { ys, ts } = climb(chimney(gap), glide, hold, 8);
    if (ys.length < 5) continue; // runs with fewer than 5 kicks are left out
    const n = ys.length - 2;
    const gain = (ys[1]! - ys[ys.length - 1]!) / n;
    if (gain > best.gain) best = { gain, steps: (ts[ts.length - 1]! - ts[1]!) / n };
  }
  return best;
}

describe('GDD-MOV-08 reach', () => {
  it('a kick from a slide peaks 48.4 px over the kick\'s height', () => {
    // The kick's height is his height on the step before the kick; the kick's step is step 0.
    const from = sliding(CLING);
    const states = kickOff(from, CLING, 40, () => ({ move: 1, jumpHeld: true }));
    const top = Math.min(...states.map((p) => p.y));
    expect(from.y - top).toBeCloseTo(48.4, 1);
    expect(states.findIndex((p) => p.y === top)).toBe(15);
  });

  it('away held from the lock\'s end, without the glide: 3.90 tiles at the kick\'s height, then 4.27, 4.52, 4.90, 5.27', () => {
    const { at, tiles } = across(false);
    expect(at).toBe(30);
    [3.9, 4.27, 4.52, 4.9, 5.27].forEach((t, d) => expect(tiles[d], `${d} tiles under`).toBeCloseTo(t, 2));
  });

  it('with jump held into a glide: 7.52 tiles at the kick\'s height, then 9.27, 11.02, 12.77, 14.40', () => {
    const { at, tiles } = across(true);
    expect(at).toBe(59);
    [7.52, 9.27, 11.02, 12.77, 14.4].forEach((t, d) => expect(tiles[d], `${d} tiles under`).toBeCloseTo(t, 2));
  });

  it('a jump from the floor beside a wall with one kick peaks 104.8 px at best', () => {
    const floored: World = { solidTile: (tx, ty) => tx >= 20 || ty >= FLOOR_ROW };
    const floorY = FLOOR_ROW * TILE;
    /** Standing flush at the wall, pressing toward it: jump held `first` steps, let go `gap`, held `second`. The highest point over the floor, until he lands. */
    const peak = (first: number, gap: number, second: number): number => {
      let s = spawn(FLUSH_R, floorY);
      let top = s.y;
      for (let i = 0; i < 200; i++) {
        const held = i < first || (i >= first + gap && i < first + gap + second);
        s = step(s, { move: 1, jumpHeld: held }, floored, CLING);
        top = Math.min(top, s.y);
        if (s.grounded) break;
      }
      return floorY - top;
    };
    expect(peak(17, 1, 200)).toBeCloseTo(104.8, 1);
    // The second press four steps later, from the slide: jump held 21 steps, let go for one (held 17 and let go for five is not it).
    expect(peak(21, 1, 200)).toBeCloseTo(102.3, 1);
    let best = 0;
    for (let first = 1; first <= 40; first++) for (let gap = 1; gap <= 12; gap++) for (let second = 0; second <= 40; second++) best = Math.max(best, peak(first, gap, second));
    expect(best).toBeCloseTo(104.8, 1);
  });

  it('a jump from the floor, one kick and a glide back return to a lone wall 76.1 px up at best; without the glide he lands first', () => {
    const floored: World = { solidTile: (tx, ty) => tx >= 20 || ty >= FLOOR_ROW };
    const floorY = FLOOR_ROW * TILE;
    /**
     * Standing flush at the wall, pressing toward it throughout: jump held `first` steps, let go `gap`, then held. His height over the
     * floor on the first step after the kick he is flush at the wall again, and that step counted from the kick's; 0 if he lands first.
     */
    const back = (first: number, gap: number, glide: boolean): { up: number; at: number } => {
      const ab: Abilities = { wallCling: true, glide };
      let s = spawn(FLUSH_R, floorY);
      let kick = -1;
      for (let i = 0; i < 600; i++) {
        s = step(s, { move: 1, jumpHeld: i < first || i >= first + gap }, floored, ab);
        if (s.grounded) break;
        if (kick < 0 && s.takeoff === 'kick') kick = i;
        else if (kick >= 0 && s.x === FLUSH_R) return { up: floorY - s.y, at: i - kick };
      }
      return { up: 0, at: -1 };
    };
    const best = (glide: boolean): number => {
      let top = 0;
      for (let first = 1; first <= 40; first++) for (let gap = 1; gap <= 12; gap++) top = Math.max(top, back(first, gap, glide).up);
      return top;
    };
    const held17 = back(17, 1, true);
    expect(held17.up).toBeCloseTo(76.1, 1);
    expect(held17.at).toBe(42);
    expect(best(true)).toBeCloseTo(76.1, 1);
    expect(best(true) / TILE).toBeCloseTo(4.75, 2);
    expect(best(false)).toBe(0);
  });

  it('two facing walls are a ladder: the gain a kick by width, with the glide and without', () => {
    // 39.25 and 11.25 are printed to two decimals: to one they would sit on the rounding's edge.
    const glide: [number, number, number][] = [[1, 48.3, 17], [2, 48.3, 17], [3, 48.1, 18], [4, 39.25, 26], [5, 29.9, 34], [6, 20.6, 42], [7, 11.25, 50], [8, 1.9, 58]];
    for (const [gap, gain, steps] of glide) {
      const best = ladder(gap, true);
      expect(best.gain, `glide, ${gap} tiles`).toBeCloseTo(gain, Number.isInteger(gain * 10) ? 1 : 2);
      expect(best.steps, `glide, ${gap} tiles`).toBe(steps);
    }
    expect(ladder(9, true).gain).toBeLessThan(0);
    expect(ladder(4, false).gain).toBeCloseTo(27.0, 1);
    expect(ladder(5, false).gain).toBeLessThan(0);
  });

  it('one wall alone is no ladder: back at the wall he kicked off he only slides', () => {
    const one: World = { solidTile: (tx, ty) => tx >= 20 || ty >= FLOOR_ROW };
    for (let hold = 0; hold <= 120; hold++) {
      const { ys, end } = climb(one, true, hold, Infinity, 600, false);
      expect(ys.length, `hold ${hold}`).toBe(1);
      expect(end.y, `hold ${hold}`).toBeGreaterThan(ys[0]!);
    }
  });
});
