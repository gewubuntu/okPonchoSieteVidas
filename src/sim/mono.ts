// GDD-ENM-05: the Mono araña (spider monkey), 4-3's. It hangs from a liana's grip and swings it on the liana's own arc; while it is there the
// liana cannot be caught, and once it is defeated the liana settles and is free (GDD-WLD-19). It never reacts to Poncho. Pure logic, no
// Phaser (GDD-TEC-02).
import { LIANA, MONO } from '../config/tuning';
import type { Enemy, EnemyState } from './enemy';
import { freshLianas, gripAt, releaseLiana, type HeldLiana, type Liana, type LianaState } from './liana';

/** Its liana's swing after `steps` steps: to the right first, `phase` steps in at the start. */
const swingAt = (def: Enemy, steps: number): HeldLiana => ({ phase: 'held', k: (steps + (def.phase ?? 0)) % LIANA.periodSteps, dir: 1 });

/** Where its middle is after `steps` steps: it hangs straight down from the grip of the liana whose anchor the level gives (`x`, `y`) and whose length is `ry`. */
export function monoAt(def: Enemy, steps: number): { x: number; y: number } {
  const grip = gripAt({ x: def.x, y: def.y, length: def.ry ?? 0 }, swingAt(def, steps));
  return { x: grip.x, y: grip.y + MONO.height / 2 };
}

/** How a Mono araña starts, and how it is after a lost life: at its `phase`. Its steps are kept as a Murciélago's are. */
export function freshMono(def: Enemy): EnemyState {
  const at = monoAt(def, 0);
  return { x: at.x, dir: 1, alive: true, loop: { steps: 0, y: at.y } };
}

/** A step further on its swing. It faces the way it moves. */
export function stepMono(def: Enemy, state: EnemyState): EnemyState {
  const steps = state.loop!.steps + 1;
  const at = monoAt(def, steps);
  return { ...state, x: at.x, dir: at.x > state.x ? 1 : at.x < state.x ? -1 : state.dir, loop: { steps, y: at.y } };
}

/** Is `def` the Mono araña of this liana? */
export const swings = (def: Enemy, liana: Liana): boolean => def.kind === 'mono' && def.x === liana.x && def.y === liana.y && def.ry === liana.length;

/** GDD-WLD-19: the lianas as at the level's start: free, but for those a Mono araña swings. */
export const startLianas = (lianas: readonly Liana[], enemies: readonly Enemy[]): LianaState[] =>
  freshLianas(lianas).map((free, i) => {
    const mono = enemies.find((e) => swings(e, lianas[i]!));
    return mono ? swingAt(mono, 0) : free;
  });

/** A Mono araña defeated on this step lets go of its liana, which settles from there. */
export const dropLianas = (lianas: readonly Liana[], states: readonly LianaState[], enemies: readonly Enemy[], before: readonly EnemyState[], after: readonly EnemyState[]): readonly LianaState[] =>
  enemies.reduce((all, e, k) => (e.kind === 'mono' && before[k]!.alive && !after[k]!.alive ? releaseLiana(all, lianas.findIndex((l) => swings(e, l))) : all), states);
