// GDD-BOS-04, "The return": a cart that left its rail is back at its start `CATORCE.cartReturnSteps` after it left, and for the last `CATORCE.hoistSteps` of them it is
// drawn coming down on the hoist's chain and is not yet a floor (`floorOf` in `cart.ts` is already null while it is gone: the simulation changes nothing). The look is
// Decided (user, 2026-12-06: "Chain only while lowering (Recommended)"): a chain from the roof's tie beam over the cart's start lowers the cart straight down onto its
// rail, slowing as it lands, then goes back up out of sight; the drawing's details (the sling, the sizes, the ease) are the main session's readings, Proposed. Pure, no
// Phaser: the scene draws what this says.
import { ART_SCALE, CART, CATORCE, CATORCE_FX } from '../config/tuning';
import { railGround, type CartState, type Rail } from '../sim/cart';
import type { Level, RunState } from '../sim/run';
import { CATORCE_FX_FRAMES } from './catorceLooks';

const HALF = CART.width / 2;
const { slingH, riseSteps } = CATORCE_FX.hoist;
/** The count a hoist starts at: the cart's `empty` on its first step coming down. */
const HOIST_FROM = CATORCE.cartReturnSteps - CATORCE.hoistSteps;

/** Where the hoist has a cart in a step: its start's middle across, its box's top, and the top of the hook over it (`slingH` above the box). Game px. */
export interface HoistPose {
  readonly x: number;
  readonly cartTop: number;
  readonly hookTop: number;
}

/** The top of a cart at rest on `rail`'s start: its box's top. */
const restTop = (rail: Rail): number => railGround(rail, HALF) - CART.height;

/** Where a cart's start is: its middle across and the top of the hook over it at rest (`slingH` over the box's top), which is where an empty sling begins to rise. */
export const slingRest = (rail: Rail): { x: number; y: number } => ({ x: rail.x + rail.dir * HALF, y: restTop(rail) - slingH });

/** How many steps into its hoist a cart is (0 to `hoistSteps - 1`), or null when it is not hoisting: gone, with its count at `HOIST_FROM` or more. */
export const hoistAge = (cart: CartState): number | null => (cart.phase === 'gone' && (cart.empty ?? 0) >= HOIST_FROM ? (cart.empty ?? 0) - HOIST_FROM : null);

/**
 * Whether the step from `before` to `after` is a hoist's first (GDD-BOS-04 phase H2, the chain's rattle, GDD-AUD-02): a cart of the level's rails at hoist age 0 after it that
 * was not hoisting before (its count from 149 to 150), so a state set straight to count 150 and stepped does not begin one. No rails, no hoist; both carts beginning together is
 * still one step. The caller reads whether the step began in play (`catorceSounds`: a lost life puts every cart back at once and plays none).
 */
export const hoistBegun = (before: Partial<Pick<RunState, 'carts'>>, after: Partial<Pick<RunState, 'carts'>>, level: Partial<Pick<Level, 'rails'>>): boolean =>
  !!level.rails && (after.carts ?? []).some((cart, i) => hoistAge(cart) === 0 && !!before.carts?.[i] && hoistAge(before.carts[i]) === null);

/**
 * The cart on rail `rail` as the hoist draws it, or null when it is not hoisting or the level is no arena of hers (a mine's cart is back at once, GDD-WLD-15). It hangs
 * over its start's middle (`rail.x + rail.dir * HALF`); its box's top is `lift` over where it rests, `lift = (rest - slingH - tie beam) * (1 - age / hoistSteps)^2`,
 * so the hook is at the tie beam's underside on its first step and the cart is a hair over its rest on its last.
 */
export function hoistPose(level: Pick<Level, 'catorce' | 'rails'>, rail: number, cart: CartState): HoistPose | null {
  const age = hoistAge(cart);
  if (!level.catorce || !level.rails || age === null) return null;
  const r = level.rails[rail]!;
  const rest = restTop(r);
  const left = 1 - age / CATORCE.hoistSteps;
  const cartTop = rest - (rest - slingH - CATORCE_FX.truss.y) * left * left;
  return { x: slingRest(r).x, cartTop, hookTop: cartTop - slingH };
}

/** The pose between two steps, `alpha` of the way from `before` to `after` (the scene's in-between drawing); with nothing before, this step's, and with nothing now, none. */
export function hoistLerp(before: HoistPose | null, after: HoistPose | null, alpha: number): HoistPose | null {
  if (!after) return null;
  if (!before) return after;
  return { x: after.x, cartTop: before.cartTop + (after.cartTop - before.cartTop) * alpha, hookTop: before.hookTop + (after.hookTop - before.hookTop) * alpha };
}

/**
 * The empty sling's hook top `age` steps after the cart came back (0 to `riseSteps - 1`), from `from`, where the hook hung when the cart was back: it goes up until its
 * bottom is at the tie beam's underside (its hook `slingH` over the beam), starting and stopping gently (`(age + 1) / riseSteps` of the time, eased in and out as
 * `t^2 (3 - 2t)`), and is there on its last step. Slowing at the top, it is cut off at the beam over a few steps (`slingCrop`) and slides out of sight rather than
 * vanishing whole (user, 2026-12-07: "Fix it (Recommended)"). The chain has no length once the hook is over the beam.
 */
export function slingRise(age: number, from: number): number {
  const t = (age + 1) / riseSteps;
  return from - (from - (CATORCE_FX.truss.y - slingH)) * t * t * (3 - 2 * t);
}

/**
 * The part of the sling frame to show for a sling whose hook's top is at `hookTop`, in the frame's own px (art px): its rows under the tie beam's underside (rounded to
 * a whole art px), the part above the beam cut off; the whole frame while it is all under the beam, and null when no row of it is.
 */
export function slingCrop(hookTop: number): { y: number; h: number } | null {
  const full = CATORCE_FX_FRAMES.sling.h * ART_SCALE;
  const h = Math.min(full, Math.round((hookTop + CATORCE_FX_FRAMES.sling.h - CATORCE_FX.truss.y) * ART_SCALE));
  return h <= 0 ? null : { y: full - h, h };
}

/** How long the chain is, from the tie beam's underside down to a hook's top: none while the hook is at the beam or over it. */
export const chainLength = (hookTop: number): number => Math.max(0, hookTop - CATORCE_FX.truss.y);

/**
 * The part of the chain frame to show for a chain whose bottom hangs at `hookTop`, in the frame's own px (art px, `ART_SCALE` to a game px): its bottom `chainLength`
 * rows (rounded to a whole art px), so the links move with the hook and the part above the tie beam is cut off; null when that is no row.
 */
export function chainCrop(hookTop: number): { y: number; h: number } | null {
  const h = Math.round(chainLength(hookTop) * ART_SCALE);
  return h === 0 ? null : { y: CATORCE_FX_FRAMES.chain.h * ART_SCALE - h, h };
}
