// GDD-WLD-19: lianas. A liana hangs still until Poncho catches its grip in the air, then swings a fixed arc, the same 2.0 s beat for every
// liana, until a jump press lets go: a jump that keeps the grip's speed across, at least `LIANA.minFling`. An empty liana settles and is free
// again 1.0 s later. The level validator keeps the arc clear of the level (GDD-TEC-04), so a swing collides with nothing. The state is plain
// data: it goes into the run's state, which the state hash reads (GDD-TEC-09). Pure logic, no Phaser (GDD-TEC-02).
import { HITBOX, LIANA, TICK_HZ } from '../config/tuning';
import { cos, sin } from './detmath';
import type { PlayerInput, PlayerState } from './movement';

/** GDD-WLD-19: where a liana hangs from: the middle of its anchor in px, and its length in px from the anchor to the grip's middle (`LIANA.minLength` to `LIANA.maxLength`). */
export interface Liana {
  readonly x: number;
  readonly y: number;
  readonly length: number;
}

/**
 * GDD-WLD-19: a liana's state. `k` is the step of the swing (0 to `LIANA.periodSteps - 1`; the catch step is 0), `dir` the side the swing
 * starts to (1 right, -1 left) and `s` the steps since the let-go while it settles.
 */
export type LianaState =
  | { readonly phase: 'free' }
  | { readonly phase: 'held'; readonly k: number; readonly dir: 1 | -1 }
  | { readonly phase: 'settling'; readonly k: number; readonly dir: 1 | -1; readonly s: number };

/** GDD-WLD-19: a liana somebody hangs from. */
export type HeldLiana = Extract<LianaState, { readonly phase: 'held' }>;

const FREE: LianaState = { phase: 'free' };
/** The most a liana swings to a side, in radians. */
const ARC = (LIANA.arcDeg * Math.PI) / 180;
/** The phase the swing's sine moves on in a step, in radians. */
const TURN = (2 * Math.PI) / LIANA.periodSteps;

/** GDD-WLD-19: every liana free, as at the level start and after a lost life. */
export const freshLianas = (defs: readonly Liana[]): LianaState[] => defs.map(() => FREE);

/**
 * GDD-WLD-19: a step on. A held liana goes on round its period; a settling one counts the steps since the let-go and is free once
 * `LIANA.settleSteps` have passed; a free one stays free.
 */
export const tickLianas = (states: readonly LianaState[]): LianaState[] =>
  states.map((s) => {
    if (s.phase === 'held') return { ...s, k: (s.k + 1) % LIANA.periodSteps };
    if (s.phase === 'settling') return s.s + 1 >= LIANA.settleSteps ? FREE : { ...s, s: s.s + 1 };
    return s;
  });

/** GDD-WLD-19: the state of the liana Poncho's `liana` names, which is held: his `liana` and the held state are set and cleared together. */
export function asHeld(state: LianaState): HeldLiana {
  if (state.phase !== 'held') throw new Error('GDD-WLD-19: the liana he hangs from is not held');
  return state;
}

/**
 * GDD-WLD-19: a liana's angle from straight down in radians, positive to the right. Held: 45° x sin(2π k / 120), to the side it started
 * to. Settling (drawn only): the swing goes on and dies down to rest over the settle time. Free: 0.
 */
export function lianaAngle(state: LianaState): number {
  if (state.phase === 'held') return state.dir * ARC * sin(TURN * state.k);
  if (state.phase === 'settling') return (state.dir * ARC * sin(TURN * (state.k + state.s)) * (LIANA.settleSteps - state.s)) / LIANA.settleSteps;
  return 0;
}

/** GDD-WLD-19: the middle of the grip, `length` px from the anchor along the angle. */
export function gripAt(def: Liana, state: LianaState): { x: number; y: number } {
  const angle = lianaAngle(state);
  return { x: def.x + def.length * sin(angle), y: def.y + def.length * cos(angle) };
}

/** GDD-WLD-19: the grip's speed across in px/s on that step: the derivative of `gripAt`'s x, signed to the right. */
export function gripSpeed(def: Liana, state: HeldLiana): number {
  return def.length * cos(lianaAngle(state)) * state.dir * ARC * TURN * TICK_HZ * cos(TURN * state.k);
}

/**
 * GDD-WLD-19: the speed across a let-go on that step carries (px/s, signed): the grip's speed, but at least `LIANA.minFling` the way it
 * moves; on a turn's own step, where the grip stands still, `LIANA.minFling` the way he faces (decided on the step number: the computed
 * speed there is about 1e-15, not 0).
 */
export function flingSpeed(def: Liana, state: HeldLiana, facing: 1 | -1): number {
  if (state.k % (LIANA.periodSteps / 2) === LIANA.periodSteps / 4) return facing * LIANA.minFling;
  const speed = gripSpeed(def, state);
  return Math.sign(speed) * Math.max(LIANA.minFling, Math.abs(speed));
}

/**
 * GDD-WLD-19: does his body box overlap the grip's box (`LIANA.grip` px square) as it hangs at rest? Only a free liana is caught, and a free
 * liana hangs at rest. Boxes that only share an edge do not overlap.
 */
export function touchesGrip(player: PlayerState, def: Liana): boolean {
  const grip = gripAt(def, FREE);
  const half = LIANA.grip / 2;
  return (
    player.x - HITBOX.width / 2 < grip.x + half &&
    player.x + HITBOX.width / 2 > grip.x - half &&
    player.y - HITBOX.height < grip.y + half &&
    player.y > grip.y - half
  );
}

/**
 * GDD-WLD-19: Poncho hanging on that step: the top middle of his body box at the grip's middle, still, in the air and neither gliding nor
 * clinging, with no jump remembered and nothing of the air's windows left (each field is in the GDD-WLD-19 tests of `liana.test.ts`).
 * Left and right turn him. `jumpWasHeld` follows the button, so only a press made while he hangs lets go.
 */
export function hang(prev: PlayerState, input: PlayerInput, def: Liana, state: HeldLiana, index: number): PlayerState {
  const grip = gripAt(def, state);
  const p: PlayerState = { ...prev, x: grip.x, y: grip.y + HITBOX.height, vx: 0, vy: 0, coyote: 0, jumpBuffer: 0, jumpWasHeld: input.jumpHeld, bounced: false, gliding: false, clinging: false, liana: index };
  if (input.move !== 0) p.facing = input.move > 0 ? 1 : -1;
  delete p.jumpHeldSteps;
  delete p.wallGrace;
  delete p.kickLock;
  delete p.kickedSide; // GDD-MOV-08: the catch frees the side he last kicked off, as a landing does
  delete p.takeoff;
  delete p.awningChain;
  delete p.awningLate;
  // GDD-MOV-10: the catch ends a dive, and nothing of the air's counting is left.
  delete p.dive;
  delete p.tapKept;
  delete p.thud;
  delete p.airSteps;
  delete p.pressSpent;
  return p;
}

/**
 * GDD-WLD-19: the state `step` takes off from on a let-go step: at the grip, facing where left and right say, carrying the fling's speed
 * with one step of coyote time left, so that the press that lets go is a real jump (GDD-MOV-02) and the carry rule (GDD-WLD-15) steers it.
 */
export function letGo(prev: PlayerState, input: PlayerInput, def: Liana, state: HeldLiana): PlayerState {
  const grip = gripAt(def, state);
  const p: PlayerState = { ...prev, x: grip.x, y: grip.y + HITBOX.height };
  if (input.move !== 0) p.facing = input.move > 0 ? 1 : -1;
  p.carry = flingSpeed(def, state, p.facing);
  p.vx = p.carry;
  p.coyote = 1;
  delete p.liana;
  return p;
}

/** GDD-WLD-19: liana `i`, held, is let go: it settles from the same step of its swing. */
export const releaseLiana = (states: readonly LianaState[], i: number): LianaState[] =>
  states.map((s, k) => (k === i ? { phase: 'settling', k: asHeld(s).k, dir: asHeld(s).dir, s: 0 } : s));

/**
 * GDD-WLD-19: the catch, after the step has settled where Poncho is. In the air with nothing in hand, the first free liana (in the level's
 * order) whose grip box overlaps his body box becomes held at step 0, swinging the way he was moving across (the way he faced, if he was
 * not); he hangs from this step. A `takeoff` the step set is kept on the catch step, so a wall kick made on it still plays its sound
 * (GDD-AUD-02).
 */
export function catchLianas(defs: readonly Liana[], states: readonly LianaState[], player: PlayerState, input: PlayerInput): { player: PlayerState; lianas: readonly LianaState[] } {
  if (player.liana !== undefined || player.grounded) return { player, lianas: states };
  const i = defs.findIndex((def, k) => states[k]!.phase === 'free' && touchesGrip(player, def));
  if (i < 0) return { player, lianas: states };
  const held: HeldLiana = { phase: 'held', k: 0, dir: player.vx > 0 ? 1 : player.vx < 0 ? -1 : player.facing };
  const hung = hang(player, input, defs[i]!, held, i);
  if (player.takeoff !== undefined) hung.takeoff = player.takeoff;
  return { player: hung, lianas: states.map((s, k) => (k === i ? held : s)) };
}
