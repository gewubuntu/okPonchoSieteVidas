// GDD-ENM-05: the Rana de ojos rojos (red-eyed tree frog), 4-1's. It sleeps on a shaft's wall, harmless, opens its eyes and hops to the
// facing wall, on the level's clock, and never reacts to Poncho. Pure logic, no Phaser (GDD-TEC-02).
import { RANA } from '../config/tuning';
import type { Enemy, EnemyState } from './enemy';

/** A Rana's beat: its steps since the level start or the last respawn, the y of its middle, what it is doing and for how many steps. */
export interface Frog {
  readonly steps: number;
  readonly y: number;
  readonly phase: 'sleep' | 'awake' | 'hop';
  readonly age: number;
}

/** One wall's half of the loop: asleep, awake (the telegraph), then the hop to the other. */
const SIT = RANA.sleepSteps + RANA.awakeSteps;
const HALF = SIT + RANA.hopSteps;
export const RANA_PERIOD = 2 * HALF;

/**
 * Where its middle is after `steps` steps, which way it faces and what it does. The level gives the middle between its two places (`x`), the
 * y of its middle on the wall, half the way across (`rx`) and its `phase`: at phase 0 it has just landed on the left wall.
 */
export function ranaAt(def: Enemy, steps: number): { x: number; y: number; dir: 1 | -1; phase: Frog['phase']; age: number } {
  const t = (steps + (def.phase ?? 0)) % RANA_PERIOD;
  const dir = t < HALF ? 1 : -1;
  const half = t % HALF;
  const u = Math.max(0, half - SIT) / RANA.hopSteps;
  const [phase, age] = half < RANA.sleepSteps ? (['sleep', half] as const) : half < SIT ? (['awake', half - RANA.sleepSteps] as const) : (['hop', half - SIT] as const);
  return { x: def.x + dir * (def.rx ?? 0) * (2 * u - 1), y: def.y - RANA.hopRise * 4 * u * (1 - u), dir, phase, age };
}

/** A Rana `steps` steps into its beat, alive: how it starts at 0, and how it is after a lost life. */
const frogAt = (def: Enemy, steps: number): EnemyState => {
  const { x, dir, ...frog } = ranaAt(def, steps);
  return { x, dir, alive: true, frog: { steps, ...frog } };
};
export const freshRana = (def: Enemy): EnemyState => frogAt(def, 0);
export const stepRana = (def: Enemy, state: EnemyState): EnemyState => frogAt(def, state.frog!.steps + 1);
