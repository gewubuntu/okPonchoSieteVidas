import { BOSS, SHAKE } from '../config/tuning';
import { pillarsUp, ventOpen } from './balam';
import { catorcePhaseIndex, plateLanded } from './catorce';
import { banksGone } from './ronca';
import type { Level, RunState } from './run';

/** GDD-BOS-01: what starts a shake: its size in px, how many steps it lasts, and whether it dies away over them. */
export interface ShakeDef {
  readonly px: number;
  readonly steps: number;
  readonly dying: boolean;
}

/** A shake running: its definition and how many steps it has run (0 on the step it starts). */
export interface Shake extends ShakeDef {
  readonly age: number;
}

/**
 * GDD-BOS-01: the shake the step `before` to `after` starts in `level`, or null. La Estrella: a drop that ends on an awning (drop to
 * bounce) or on the floor (drop to rest), the tear (`tore` turning true), her defeated pot reaching the floor (her bottom, `y`, at
 * `floor`). Don Zopilote: a dive that sticks (dive to stuck), his defeated body reaching the floor (his middle, `y`, at `floor` less half
 * his height), or, when the hit that defeats him found him lying there (stuck in the sand), the step after that hit (his defeat's age 0). A hit on
 * a boss starts none. La Catorce: her slam, a charge that ends at a stop (charge to rest, or to telegraph in phase 3) in phases 2 and 3 (GDD-BOS-04);
 * a charge that ends in a hit (hurt or defeated) is not a slam, and phase 1's slam shakes nothing; her defeat, the step her plate first touches the floor
 * (`plateLanded`, while the run is playing; a hit on her starts none). A step that starts two (no real arena can) starts the bigger. Drawn only: the simulation never
 * reads a shake.
 */
export function shakeStarts(before: RunState, after: RunState, level: Level): ShakeDef | null {
  const found: ShakeDef[] = [];
  const e0 = before.estrella;
  const e1 = after.estrella;
  if (e0 && e1 && level.estrella) {
    if (e0.mode === 'drop' && e1.mode === 'bounce') found.push(SHAKE.estrellaAwning);
    if (e0.mode === 'drop' && e1.mode === 'rest') found.push(SHAKE.estrellaFloor);
    if (!e0.tore && e1.tore) found.push(SHAKE.estrellaTear);
    if (e0.mode === 'defeated' && e1.mode === 'defeated' && e0.y < level.estrella.floor && e1.y >= level.estrella.floor) found.push(SHAKE.estrellaDefeat);
  }
  const b0 = before.boss;
  const b1 = after.boss;
  if (b0 && b1 && level.boss) {
    if (b0.mode === 'dive' && b1.mode === 'stuck') found.push(SHAKE.bossStuck);
    const lying = level.boss.floor - BOSS.height / 2;
    if (b0.mode === 'defeated' && b1.mode === 'defeated' && b0.y < lying && b1.y >= lying) found.push(SHAKE.bossDefeat);
    // The hit that defeats him while he is stuck in the sand: he already lies on the floor, so there is no landing; he slumps on the step after the hit.
    if (b0.mode === 'defeated' && b0.age === 0 && b0.y >= lying) found.push(SHAKE.bossDefeat);
  }
  const c0 = before.catorce;
  const c1 = after.catorce;
  // No `level.catorce` test: a level without her has no `catorce` states, so `c0` and `c1` are null (the same rule as every state above).
  // While playing: the step a respawn ends puts her from a frozen charge back to her phase's telegraph, which is no slam.
  if (c0 && c1 && before.phase === 'playing' && c0.mode === 'charge' && (c1.mode === 'rest' || c1.mode === 'telegraph') && catorcePhaseIndex(c1.hits) >= 1) found.push(SHAKE.catorceSlam);
  // Her plate's first touch on the floor (GDD-BOS-04), while playing as the slam: the step `touched` turns true, not its bounce's rest. `catorcePlate` is null unless she is defeated.
  if (c0 && c1 && before.phase === 'playing' && plateLanded(level.catorce!, c0, c1)) found.push(SHAKE.catorceDefeat);
  // GDD-BOS-05: Balam's claws going in, and the step the pillars or the slab break.
  const a0 = before.balam;
  const a1 = after.balam;
  if (a0 && a1 && before.phase === 'playing') {
    if (a0.mode === 'leap' && a1.mode === 'stuck') found.push(SHAKE.balamClaws);
    if (pillarsUp(a0) !== pillarsUp(a1) || ventOpen(a0) !== ventOpen(a1)) found.push(SHAKE.balamBreak);
  }
  // GDD-BOS-06: La Ronca's fall onto the water, and the step her beam and the banks break.
  const r0 = before.ronca;
  const r1 = after.ronca;
  if (r0 && r1 && before.phase === 'playing') {
    if (r0.mode === 'fall' && (r1.mode === 'wind' || r1.mode === 'low' || r1.mode === 'slump')) found.push(SHAKE.roncaFall);
    if (!banksGone(r0) && banksGone(r1)) found.push(SHAKE.roncaBreak);
  }
  return found.reduce<ShakeDef | null>((best, s) => (best === null || s.px > best.px ? s : best), null);
}

/** The size in px of a shake now: all of `px` for one that holds, `px * (1 - age / steps)` rounded up for one that dies away. */
export const shakeSize = (s: Shake): number => (s.dying ? Math.ceil(s.px * (1 - s.age / s.steps)) : s.px);

/**
 * One step of the running shake (age + 1, gone once it has run its steps), then the shake `start` that this step starts: it replaces what is
 * left when it is at least as big as the running shake's size now, else it is dropped. A new shake starts at age 0, so it is drawn on the
 * frame of the step that started it.
 */
export function nextShake(running: Shake | null, start: ShakeDef | null): Shake | null {
  const aged = running === null || running.age + 1 >= running.steps ? null : { ...running, age: running.age + 1 };
  if (start !== null && (aged === null || start.px >= shakeSize(aged))) return { ...start, age: 0 };
  return aged;
}

/** How far down the world is drawn, in px (negative: up): down for `SHAKE.flipSteps` steps, then up for as many, and so on. 0 with the Screen shake row Off (`on` false). */
export function shakeOffset(s: Shake | null, on: boolean): number {
  if (s === null || !on) return 0;
  return shakeSize(s) * (Math.floor(s.age / SHAKE.flipSteps) % 2 === 0 ? 1 : -1);
}
