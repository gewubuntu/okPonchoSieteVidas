import { describe, expect, it } from 'vitest';
import { CATORCE, CATORCE_FX } from '../config/tuning';
import { runBot } from '../levels/bots';
import { base, fightTasks } from '../levels/level3-4.drive';
import { LEVEL_3_4, LEVEL_3_4_RAILS } from '../levels/level3-4';
import type { CartState } from '../sim/cart';
import { catorceStart } from '../sim/catorce';
import { startRun, stepRun, type RunState } from '../sim/run';
import { catorceFxLook, stepCatorceFx, type CatorceFx } from './catorceFx';
import { chainCrop, chainLength, hoistAge, hoistBegun, hoistLerp, hoistPose, slingCrop, slingRise } from './hoist';

// GDD-BOS-04, "The return": a cart is back at its start 3.0 s (180 steps) after the step it left its rail, and for the last 0.5 s (30 steps) it is drawn coming
// down on the hoist's chain and is not yet a floor. The numbers are worked out here from the plan's formula (the main session's reading, Proposed): the cart
// is `gone` with `empty` 150 to 179, hoist age a = empty - 150, t = a / 30, and its box's top is 112 - 57 * (1 - t)^2 (112 the top of a cart at rest on 3-4's
// rails, ground y 128 and the cart 16 tall; 57 = 112 - 10 for the sling - 45 for the tie beam's underside); the hook's top is 10 above it. Rail 0 starts at x
// 208 rolling left and rail 1 at x 272 rolling right, so a cart's start middle is x 192 and x 288.
const RAILS = LEVEL_3_4_RAILS;
const gone = (empty?: number): CartState => ({ phase: 'gone', m: 16, ...(empty !== undefined ? { empty } : {}) });
const pose = (empty: number, rail = 0) => hoistPose(LEVEL_3_4, rail, gone(empty));
/** The cart's box top at hoist age `a`: 112 - 57 * (1 - a / 30)^2. */
const topAt = (a: number) => 112 - 57 * (1 - a / 30) ** 2;

// Poncho at x 192 (the middle of rail 0's cart at its start, whose floor is y 120 over x 176 to 208) with his feet (`y`) 4 px above that floor and in the
// air (`grounded` false, no speed), invulnerable so nothing can end the run: `spawn` puts him on the ground, so he is placed as it leaves him but for those.
const start = (cart: CartState): RunState => {
  const run = startRun(LEVEL_3_4);
  return { ...run, player: { ...run.player, x: 192, y: 116, grounded: false }, carts: run.carts.map((c, i) => (i === 0 ? cart : c)), invulnerable: 1e9 };
};

describe("GDD-BOS-04 the carts' hoist", () => {
  it('GDD-BOS-04 3-4 the hoist begins 30 steps before the cart is back', () => {
    expect(CATORCE.cartReturnSteps).toBe(180);
    expect(CATORCE.hoistSteps).toBe(30);
    expect(CATORCE_FX.hoist).toEqual({ slingH: 10, riseSteps: 12, link: 4 });
    expect(pose(149)).toBeNull();
    // The step it begins on: the cart at the tie beam's height, 57 above its rest, its hook at the beam (no chain).
    expect(pose(150)).toEqual({ x: 192, cartTop: 55, hookTop: 45 });
    expect(chainLength(pose(150)!.hookTop)).toBe(0);
    // The last step before it is back: 57 / 900 above rest.
    const last = pose(179)!;
    expect(last.cartTop).toBeCloseTo(112 - 57 / 900, 3);
    expect(last.hookTop).toBe(last.cartTop - 10);
    expect(pose(150, 1)!.x).toBe(288);
    expect(pose(150, 1)).toEqual({ x: 288, cartTop: 55, hookTop: 45 });
    expect([hoistAge(gone(149)), hoistAge(gone(150)), hoistAge(gone(179))]).toEqual([null, 0, 29]);
  });

  it('GDD-BOS-04 3-4 the cart slows as it lands', () => {
    // Halfway (empty 165, t = 0.5): the lift is 57 * 0.25 = 14.25.
    expect(pose(165)).toEqual({ x: 192, cartTop: 97.75, hookTop: 87.75 });
    expect(chainLength(pose(165)!.hookTop)).toBe(42.75);
    const tops = Array.from({ length: 30 }, (_, a) => pose(150 + a)!.cartTop);
    const drops = tops.slice(1).map((top, i) => top - tops[i]!);
    expect(drops).toHaveLength(29);
    for (const [i, drop] of drops.entries()) {
      expect(drop, `drop ${i}`).toBeGreaterThan(0);
      if (i > 0) expect(drop, `drop ${i} less than drop ${i - 1}`).toBeLessThan(drops[i - 1]!);
    }
    for (const [a, top] of tops.entries()) expect(top, `age ${a}`).toBeCloseTo(topAt(a), 9);
  });

  it('GDD-BOS-04 only a gone cart in her arena hoists', () => {
    const falling: CartState = { phase: 'falling', m: 40, fall: { y: 200, vy: 100, vx: 150 }, empty: 160 };
    const stopped: CartState = { phase: 'stopped', m: 100, empty: 160 };
    expect(hoistPose(LEVEL_3_4, 0, falling)).toBeNull();
    expect(hoistPose(LEVEL_3_4, 0, stopped)).toBeNull();
    expect(hoistPose(LEVEL_3_4, 0, { phase: 'waiting', m: 16 })).toBeNull();
    expect(hoistPose(LEVEL_3_4, 0, { phase: 'rolling', m: 16 })).toBeNull();
    // A gone cart that never counted (her defeat sets every cart gone with no count) is no hoist.
    expect(hoistPose(LEVEL_3_4, 0, gone())).toBeNull();
    // Rails and no her: a mine's cart is back at once with no hoist (GDD-WLD-15's rule).
    expect(hoistPose({ rails: RAILS }, 0, gone(160))).toBeNull();
    expect(hoistPose({ catorce: LEVEL_3_4.catorce! }, 0, gone(160))).toBeNull();
    expect(hoistPose({}, 0, gone(160))).toBeNull();
    // The same cart in her arena does.
    expect(hoistPose(LEVEL_3_4, 0, gone(160))).not.toBeNull();
  });

  it("GDD-BOS-04 the hoist's in-between pose", () => {
    // Steps 164 and 165: tops 112 - 57 * (16 / 30)^2 = 95.79 and 97.75, their mean 96.77, the hook's 10 above.
    const before = pose(164);
    const after = pose(165);
    expect(before!.cartTop).toBeCloseTo(95.79, 2);
    const mid = hoistLerp(before, after, 0.5)!;
    expect(mid.cartTop).toBeCloseTo((95.79 + 97.75) / 2, 2);
    expect(mid.hookTop).toBeCloseTo((85.79 + 87.75) / 2, 2);
    expect(mid.x).toBe(192);
    expect(hoistLerp(before, after, 0)!.cartTop).toBeCloseTo(95.79, 2);
    expect(hoistLerp(before, after, 1)!.cartTop).toBe(97.75);
    // Nothing before it: this step's pose, whatever the alpha (no lerp from nothing).
    for (const alpha of [0, 0.25, 0.5, 1]) expect(hoistLerp(pose(149), pose(150), alpha), `alpha ${alpha}`).toEqual({ x: 192, cartTop: 55, hookTop: 45 });
    // Nothing now: nothing.
    expect(hoistLerp(pose(179), null, 0.5)).toBeNull();
  });

  it('GDD-BOS-04 3-4 a hoisting cart is not a floor, and is one once back', () => {
    // The cart is hoisting (gone, empty 160): he falls through it, in the steps before it is back (20 steps from empty 160 to 180).
    let run = start(gone(160));
    let through = -1;
    for (let i = 1; i <= 19 && through < 0; i++) {
      run = stepRun(run, { move: 0, jumpHeld: false }, LEVEL_3_4);
      expect(run.carts[0]!.phase, `step ${i}`).toBe('gone');
      if (run.player.y > 121) through = i;
    }
    expect(through).toBeGreaterThan(0);
    expect(160 + through).toBeLessThan(CATORCE.cartReturnSteps);
    // Nothing is under him from y 120 down to the floor's top, 224 (a rail is scenery to him, GDD-WLD-15): he is still falling a step on.
    expect(run.player.grounded).toBe(false);
    // The same start with the cart back (waiting): he lands on its floor and stands there at y 120.
    let back = start({ phase: 'waiting', m: 16 });
    for (let i = 0; i < 30; i++) back = stepRun(back, { move: 0, jumpHeld: false }, LEVEL_3_4);
    expect([back.player.y, back.player.grounded]).toEqual([120, true]);
  });
});

// GDD-BOS-04 phase H2 (GDD-AUD-02, the main session's reading, Proposed): the hoist's chain rattle plays once, on the step that ends with a cart of her arena at hoist age 0
// (its count from 149 to 150). `hoistBegun` says whether a step is that one. The carts below are hand-built, rail 0's and rail 1's.
const idle: CartState = { phase: 'waiting', m: 16 };
/** The step from `before` to `after` on rails 0 and 1. */
const begun = (before: [CartState, CartState], after: [CartState, CartState], level: Parameters<typeof hoistBegun>[2] = LEVEL_3_4) => hoistBegun({ carts: before }, { carts: after }, level);
describe('GDD-BOS-04 the hoist begins', () => {
  it('GDD-BOS-04 3-4 the hoist begins on the step a cart goes from count 149 to 150, on either rail', () => {
    expect(begun([gone(149), idle], [gone(150), idle])).toBe(true);
    expect(begun([idle, gone(149)], [idle, gone(150)])).toBe(true);
    // Both carts beginning together: one step, and the answer is the same.
    expect(begun([gone(149), gone(149)], [gone(150), gone(150)])).toBe(true);
  });
  it('GDD-BOS-04 3-4 the hoist has not begun on any other step', () => {
    expect(begun([gone(150), idle], [gone(151), idle])).toBe(false);
    expect(begun([gone(148), idle], [gone(149), idle])).toBe(false);
    expect(begun([idle, idle], [idle, idle])).toBe(false);
    // A debug set straight to count 150 and stepped: before and after both hoist, so no beginning.
    expect(begun([gone(150), idle], [gone(150), idle])).toBe(false);
    // Each rail reads its own cart: rail 0 hoisting on and rail 1 begun does count, rail 0 begun while rail 1 is already on does too.
    expect(begun([gone(150), gone(149)], [gone(151), gone(150)])).toBe(true);
    expect(begun([gone(149), gone(150)], [gone(150), gone(151)])).toBe(true);
  });
  it('GDD-BOS-04 3-4 a level with no rails has no hoist to begin, and a state with no carts none', () => {
    expect(begun([gone(149), idle], [gone(150), idle], {})).toBe(false);
    expect(hoistBegun({}, {}, LEVEL_3_4)).toBe(false);
    expect(hoistBegun({ carts: [gone(149)] }, {}, LEVEL_3_4)).toBe(false);
    expect(hoistBegun({}, { carts: [gone(150)] }, LEVEL_3_4)).toBe(false);
  });
});

/** The bot's whole fight, run once for the tests that read it: the run's state before the first step and after each one. */
let fightMemo: RunState[] | null = null;
const fight = (): RunState[] => (fightMemo ??= [base(), ...runBot(fightTasks(), base(), LEVEL_3_4, 4000).states]);

describe("GDD-BOS-04 the carts' hoist over her fight", () => {
  it('GDD-BOS-04 3-4 over her real fight every hoist is of a gone cart', () => {
    const all = fight();
    const hoisting: number[] = [];
    const slings: { step: number; rail: number }[] = [];
    let fx: readonly CatorceFx[] = [];
    for (let i = 1; i < all.length; i++) {
      for (const [r, cart] of all[i]!.carts.entries()) {
        // A falling or a stopped cart is never at the count a hoist starts from (a cart breaks 28 to 60 steps after it leaves its rail).
        if (cart.phase === 'falling' || cart.phase === 'stopped') expect(cart.empty ?? 0, `step ${i} rail ${r}`).toBeLessThan(CATORCE.cartReturnSteps - CATORCE.hoistSteps);
        if (hoistPose(LEVEL_3_4, r, cart)) {
          hoisting.push(i);
          expect(cart.phase, `step ${i} rail ${r}`).toBe('gone');
        }
      }
      fx = stepCatorceFx(fx, all[i - 1]!, all[i]!, LEVEL_3_4);
      for (const p of fx) if (p.kind === 'sling' && p.age === 0) slings.push({ step: i, rail: p.i });
    }
    // Measured over the bot's fight (1367 steps): rail 0's cart scores on her twice, breaking on steps 352 and 877; each comes back 180 steps after it
    // left its rail (on steps 329 and 854), on steps 509 and 1034, where the sling is born, and is hoisted for the 30 steps before (479 to 508 and 1004 to 1033). Her defeat's step
    // sets every cart gone with no count (1307): none hoists after it. Rail 1's cart is never used.
    expect(hoisting).toHaveLength(60);
    expect([hoisting[0], hoisting[29], hoisting[30], hoisting[59]]).toEqual([479, 508, 1004, 1033]);
    expect(slings).toEqual([{ step: 509, rail: 0 }, { step: 1034, rail: 0 }]);
  });

  it('GDD-BOS-04 3-4 the empty sling rises through the tie beam and is gone', () => {
    // A run from the start with rail 0's cart set rolling at m 16 (as `catorceSounds.test.ts` does): it leaves its broken end, falls, breaks on the floor, counts and
    // comes back. Poncho is away on home and invulnerable.
    let run: RunState = { ...base(), carts: base().carts.map((c, i) => (i === 0 ? { phase: 'rolling' as const, m: 16 } : c)), invulnerable: 1e9 };
    let fx: readonly CatorceFx[] = [];
    const born: { step: number; fx: CatorceFx }[] = [];
    const lives: { step: number; ages: number[] }[] = [];
    const poses: { step: number; pose: ReturnType<typeof hoistPose> }[] = [];
    let backAt = -1;
    for (let i = 1; i <= 400; i++) {
      const before = run;
      run = stepRun(before, { move: 0, jumpHeld: false }, LEVEL_3_4);
      fx = stepCatorceFx(fx, before, run, LEVEL_3_4);
      const slings = fx.filter((p) => p.kind === 'sling');
      for (const p of slings) if (p.age === 0) born.push({ step: i, fx: p });
      if (slings.length > 0) lives.push({ step: i, ages: slings.map((p) => p.age) });
      if (hoistPose(LEVEL_3_4, 0, run.carts[0]!)) poses.push({ step: i, pose: hoistPose(LEVEL_3_4, 0, run.carts[0]!) });
      if (backAt < 0 && before.carts[0]!.phase === 'gone' && run.carts[0]!.phase === 'waiting') {
        backAt = i;
        // The step it is back: gone with the last count before, waiting after.
        expect(before.carts[0]!.empty).toBe(179);
      }
    }
    expect(backAt).toBeGreaterThan(0);
    // Exactly one sling, born on the step the cart is back, at its start middle and its hook's rest height.
    expect(born).toHaveLength(1);
    expect(born[0]!.step).toBe(backAt);
    expect(born[0]!.fx).toEqual({ kind: 'sling', x: 192, y: 102, vx: 0, vy: 0, age: 0, dir: -1, i: 0 });
    // It lives 12 steps, ages 0 to 11, and is gone at age 12; the hook's top is `slingRise(age)`.
    expect(lives).toEqual(Array.from({ length: 12 }, (_, age) => ({ step: backAt + age, ages: [age] })));
    for (let age = 0; age < 12; age++) {
      const look = catorceFxLook({ ...born[0]!.fx, age });
      expect(look.look).toBe('sling');
      expect(look.x).toBe(192);
      // Until its bottom is at the beam (its hook's top at 45 - 10 = 35, 67 over its rest), eased in and out: s(t) = t^2 (3 - 2t).
      const t = (age + 1) / 12;
      expect(look.y).toBeCloseTo(102 - 67 * t * t * (3 - 2 * t), 9);
      expect(look.y).toBe(slingRise(age, 102));
      expect(look.flip).toBe(false);
    }
    expect(catorceFxLook({ ...born[0]!.fx, age: 0 }).y).toBeCloseTo(100.68, 2);
    expect(catorceFxLook({ ...born[0]!.fx, age: 11 }).y).toBe(35);
    // It slows into the beam: its last steps up are shorter than the one before (ages 8 to 9, 9 to 10, 10 to 11: 5.51, 3.64, 1.32 px), so it is cut off over steps.
    const ups = [8, 9, 10].map((a) => slingRise(a, 102) - slingRise(a + 1, 102));
    expect(ups[0]).toBeCloseTo(5.506, 3);
    expect(ups[1]).toBeCloseTo(3.645, 3);
    expect(ups[2]).toBeCloseTo(1.318, 3);
    // No sling row is under the beam on its last step; on the two before it, some but not all are.
    expect(slingCrop(slingRise(11, 102))).toBeNull();
    expect(slingCrop(slingRise(10, 102))).toEqual({ y: 35, h: 5 });
    expect(slingCrop(slingRise(9, 102))).toEqual({ y: 20, h: 20 });
    expect(slingCrop(slingRise(8, 102))).toEqual({ y: 0, h: 40 });
    expect(chainLength(slingRise(11, 102))).toBe(0);
    // The hoist before it: 30 steps, the steps just before the cart is back, and it starts from the tie beam.
    expect(poses.map((p) => p.step)).toEqual(Array.from({ length: 30 }, (_, a) => backAt - 30 + a));
    // Measured: the cart leaves its rail on step 32, breaks on step 60 (its count 28) and is back 180 steps after the step it left, on step 212, where the sling is born.
    expect(backAt).toBe(212);
  });

  it('GDD-BOS-04 no sling is born on a step that does not start and end in play', () => {
    const she = catorceStart(LEVEL_3_4.catorce!, 0);
    const slings = (before: RunState['phase'], after: RunState['phase'], from: CartState, to: CartState) =>
      stepCatorceFx([], { catorce: she, phase: before, carts: [from, { phase: 'waiting', m: 16 }] }, { catorce: she, phase: after, carts: [to, { phase: 'waiting', m: 16 }] }, LEVEL_3_4).filter((p) => p.kind === 'sling');
    const waiting: CartState = { phase: 'waiting', m: 16 };
    // The step that is in play before and after: a hoisting cart that is back births one sling, on its rail.
    expect(slings('playing', 'playing', gone(179), waiting)).toEqual([{ kind: 'sling', x: 192, y: 102, vx: 0, vy: 0, age: 0, dir: -1, i: 0 }]);
    // The respawn's last step puts every cart back at once: it is no hoist's end.
    expect(slings('respawning', 'playing', gone(160), waiting)).toEqual([]);
    // The step that clears the level, and the step that loses a life.
    expect(slings('playing', 'clear', gone(179), waiting)).toEqual([]);
    expect(slings('playing', 'respawning', gone(179), waiting)).toEqual([]);
    // A cart that is back without a hoist before it: waiting still, a stopped cart with its count at 10, a gone cart not yet at the count a hoist starts from.
    expect(slings('playing', 'playing', waiting, waiting)).toEqual([]);
    expect(slings('playing', 'playing', { phase: 'stopped', m: 100, empty: 10 }, waiting)).toEqual([]);
    expect(slings('playing', 'playing', gone(149), waiting)).toEqual([]);
    // A hoisting cart that is not back yet births none, and a level without her or without carts none.
    expect(slings('playing', 'playing', gone(160), gone(161))).toEqual([]);
    const run = { catorce: she, phase: 'playing' as const };
    expect(stepCatorceFx([], run, run, LEVEL_3_4)).toEqual([]);
    // A run state with carts on one side of the step only (a hand-built one: the carts are optional in what `stepCatorceFx` reads).
    const carted = { ...run, carts: [gone(179), waiting] };
    expect(stepCatorceFx([], carted, run, LEVEL_3_4)).toEqual([]);
    expect(stepCatorceFx([], run, { ...run, carts: [waiting, waiting] }, LEVEL_3_4)).toEqual([]);
  });
});

describe("GDD-BOS-04 the hoist's chain crop", () => {
  // The chain frame is 3 x 64 game px, 12 x 256 art px (`ART_SCALE` 4); the part shown is its bottom `chainLength * 4` rows, rounded, so it hangs from the hook and ends at the beam.
  it('GDD-BOS-04 chain crop: the bottom rows of the frame, as many as the chain is long', () => {
    // Halfway down (hook top 87.75, age 15): 42.75 px of chain, 171 rows from row 85.
    expect(chainCrop(87.75)).toEqual({ y: 85, h: 171 });
    // 0.8 rows of chain is one row; 0.4 of a row is none, and a hook at or above the beam shows none.
    expect(chainCrop(45.2)).toEqual({ y: 255, h: 1 });
    expect(chainCrop(45.1)).toBeNull();
    expect(chainCrop(45)).toBeNull();
    expect(chainCrop(44)).toBeNull();
    // 10.9 px of chain is 43.6 rows: rounded up to 44, not cut to 43.
    expect(chainCrop(55.9)).toEqual({ y: 212, h: 44 });
    // The whole frame: the chain 64 px long.
    expect(chainCrop(109)).toEqual({ y: 0, h: 256 });
  });
});

describe("GDD-BOS-04 the empty sling's crop at the tie beam", () => {
  // The sling frame is 32 x 10 game px, 128 x 40 art px; the part shown is its rows under the beam's underside (y 45), rounded to whole art px: an empty sling going up
  // through the beam slides out of sight instead of vanishing whole (user, 2026-12-07: "Fix it (Recommended)").
  it('GDD-BOS-04 sling crop: the rows under the beam, the whole frame while it is all under it', () => {
    // All under the beam: its hook at or under it (the hoist's first step has it at the beam), the whole frame.
    expect(slingCrop(45)).toEqual({ y: 0, h: 40 });
    expect(slingCrop(100)).toEqual({ y: 0, h: 40 });
    // 0.1 px over the beam: 9.9 px under it, 39.6 rows, rounded to 40: the whole frame.
    expect(slingCrop(44.9)).toEqual({ y: 0, h: 40 });
    // Half of it over the beam: its bottom 20 rows.
    expect(slingCrop(40)).toEqual({ y: 20, h: 20 });
    // 0.2 px under the beam: 0.8 rows, one; 0.1 px: 0.4 rows, none; its bottom at the beam or over it: none.
    expect(slingCrop(35.2)).toEqual({ y: 39, h: 1 });
    expect(slingCrop(35.1)).toBeNull();
    expect(slingCrop(35)).toBeNull();
    expect(slingCrop(30)).toBeNull();
  });
});
