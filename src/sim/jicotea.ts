// GDD-ENM-06: the Jicotea, a sleeping turtle whose shell floats. Asleep it is a floor from above, like a moving platform that stays put; a
// dive that lands on it drives her down with him on her and back up, and whoever is still on her at the top is thrown out. Her way is a count
// of steps, so it is the same on every run. Pure logic, no Phaser (GDD-TEC-02).
import { DIVE, HITBOX, JICOTEA, STEP, WATER } from '../config/tuning';
import { blocked, cornerNudge, onTop, underneath } from './box';
import type { PlayerInput, PlayerState, World } from './movement';
import { landOn, type PlatformPos } from './platform';
import { swimAcross, wet } from './water';

/** `x` her middle, `y` the surface she lies on. */
export interface Jicotea {
  readonly x: number;
  readonly y: number;
}

/** The last count of her way up: the step of the blow, then down, at the bottom and up. */
const LAST = JICOTEA.downSteps + JICOTEA.bottomSteps + JICOTEA.upSteps;
/** Her speed as she arrives at the top, up, px/s. */
const THROW = (2 * JICOTEA.depth) / JICOTEA.upSteps / STEP;

/** Her state is one number: 0 asleep; else the steps since a dive landed on her, that step counting 1. */
export const freshJicoteas = (defs: readonly Jicotea[]): readonly number[] => defs.map(() => 0);

/** A step on: 0 stays 0, and after the last step of the way up she is 0 again. */
export const stepJicotea = (t: number): number => (t === 0 || t >= LAST ? 0 : t + 1);

/** How many px she is under her place asleep at count `t`: braking to rest on the way down, faster and faster on the way up. */
export function sunk(t: number): number {
  const { depth, downSteps, bottomSteps, upSteps } = JICOTEA;
  const u = Math.max(0, t - 1);
  if (u <= downSteps) {
    const left = 1 - u / downSteps;
    return depth * (1 - left * left);
  }
  const up = Math.max(0, u - downSteps - bottomSteps) / upSteps;
  return depth * (1 - up * up);
}

/** The top of her shell at count `t`: its left edge, y and width. */
export const shellTop = (def: Jicotea, t: number): PlatformPos => ({ x: def.x - JICOTEA.width / 2, y: def.y - JICOTEA.overPx + sunk(t), w: JICOTEA.width });

/** Her speed over the step from count `t0` to `t1`, px/s, down positive. */
const speed = (t0: number, t1: number): number => (sunk(t1) - sunk(t0)) / STEP;

/**
 * On her he is in the water while the middle of his box is under her surface (GDD-WLD-24): sets `swimming`, and `water` on the step he goes
 * under or comes over. Changes `s`, the step's own copy.
 */
function atSurface(s: PlayerState, def: Jicotea): void {
  if (s.y - HITBOX.height / 2 > def.y) {
    if (!s.swimming) s.water = 'splash';
    s.swimming = true;
  } else {
    if (s.swimming) s.water = 'out';
    delete s.swimming;
  }
}

/**
 * His step on her while she goes from count `t0` to `t1`, in place of `step`: across as when he swims, and up or down with her. He is off her
 * when his box is no longer over her shell or rock stops him, and still on her at the top he is thrown out.
 */
export function ride(player: PlayerState, input: PlayerInput, def: Jicotea, t0: number, t1: number, world: World): PlayerState {
  const s: PlayerState = { ...player };
  delete s.takeoff;
  delete s.thud;
  delete s.water;
  // What the water ends was ended as she caught him (`landOnJicoteas`, `wet`), the only way onto her, and nothing here starts it again.
  swimAcross(s, input, world);
  s.jumpWasHeld = input.jumpHeld;
  s.jumpHeldSteps = 0;
  s.y = shellTop(def, t1).y;
  s.vy = speed(t0, t1);
  let off = false;
  if (blocked(world, s.x, s.y)) {
    const nudge = s.vy < 0 ? cornerNudge(world, s.x, s.y, WATER.cornerPx) : 0;
    if (nudge !== 0) {
      s.x += nudge;
    } else {
      s.y = s.vy < 0 ? underneath(s.y) : onTop(s.y);
      s.vy = 0;
      off = true;
    }
  }
  atSurface(s, def);
  if (off || Math.abs(s.x - def.x) >= (HITBOX.width + JICOTEA.width) / 2) {
    delete s.jicotea;
  } else if (t1 === 0) {
    // The rise out of the water (GDD-WLD-24): no letting go cuts it, and he can tap at once (GDD-MOV-10).
    s.vy = -THROW;
    s.breached = true;
    s.airSteps = DIVE.minAirSteps;
    delete s.jicotea;
  }
  return s;
}

/** A press of jump: him off her, at the speed he has from her. The step that follows is `step`, which opens his poncho in the water. */
export function letGoOf(player: PlayerState): PlayerState {
  const out: PlayerState = { ...player };
  delete out.jicotea;
  return out;
}

/**
 * Poncho and the Jicoteas after a step, `before` and `after` their counts around it. Coming down onto a shell (`landOn`), or in the way of
 * its rise from above, he stands on a sleeping one; a dive wakes it, and on a woken one he is on her, at her speed. `carried` is Poncho
 * before the step: the one he was on in it, ridden or let go of, is not landed on, else a press could never free him while she rises.
 */
export function landOnJicoteas(carried: PlayerState, stepped: PlayerState, defs: readonly Jicotea[], before: readonly number[], after: readonly number[], world: World): { player: PlayerState; jicoteas: readonly number[] } {
  for (const [i, def] of defs.entries()) {
    if (carried.jicotea === i) continue;
    const landed = landOn(carried, stepped, shellTop(def, before[i]!), shellTop(def, after[i]!), world);
    if (!landed) continue;
    const asleep = after[i] === 0;
    const dived = asleep && stepped.dive !== undefined;
    if (asleep && !dived) return { player: landed, jicoteas: after };
    const on: PlayerState = { ...landed, jicotea: i, vy: dived ? 0 : speed(before[i]!, after[i]!) };
    wet(on);
    delete on.hopping;
    if (dived) on.thud = true;
    atSurface(on, def);
    return { player: on, jicoteas: dived ? after.map((t, k) => (k === i ? 1 : t)) : after };
  }
  return { player: stepped, jicoteas: after };
}
