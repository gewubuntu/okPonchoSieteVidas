// GDD-ENM-05: the Pejelagarto (tropical gar), 4-2's. It rings the water, leaps straight up out of the river and falls back, on the level's
// clock, and never reacts to Poncho. Under water it touches nothing. Pure logic, no Phaser (GDD-TEC-02).
import { PEJELAGARTO } from '../config/tuning';
import type { Enemy, EnemyState } from './enemy';

/** A Pejelagarto's beat: its steps since the level start or the last respawn, the y of its middle, what it is doing and for how many steps. */
export interface Fish {
  readonly steps: number;
  readonly y: number;
  readonly phase: 'rings' | 'leap' | 'under';
  readonly age: number;
}

export const PEJELAGARTO_PERIOD = PEJELAGARTO.ringSteps + PEJELAGARTO.leapSteps + PEJELAGARTO.underSteps;

/**
 * Where its middle is after `steps` steps and what it does. The level gives its column (`x`), the y of the water, how high over it its middle
 * gets (`ry`) and its `phase`: at phase 0 its rings begin.
 */
export function pejelagartoAt(def: Enemy, steps: number): { y: number; phase: Fish['phase']; age: number } {
  const t = (steps + (def.phase ?? 0)) % PEJELAGARTO_PERIOD;
  const low = def.y + PEJELAGARTO.depth;
  if (t < PEJELAGARTO.ringSteps) return { y: low, phase: 'rings', age: t };
  const age = t - PEJELAGARTO.ringSteps;
  if (age >= PEJELAGARTO.leapSteps) return { y: low, phase: 'under', age: age - PEJELAGARTO.leapSteps };
  const u = age / PEJELAGARTO.leapSteps;
  return { y: low - ((def.ry ?? 0) + PEJELAGARTO.depth) * 4 * u * (1 - u), phase: 'leap', age };
}

/** Is it a Pejelagarto under water? There nothing touches it and it touches nothing. */
export const isUnder = (state: EnemyState): boolean => state.fish !== undefined && state.fish.phase !== 'leap';

const fishAt = (def: Enemy, steps: number): EnemyState => ({ x: def.x, dir: 1, alive: true, fish: { steps, ...pejelagartoAt(def, steps) } });
export const freshPejelagarto = (def: Enemy): EnemyState => fishAt(def, 0);
export const stepPejelagarto = (def: Enemy, state: EnemyState): EnemyState => fishAt(def, state.fish!.steps + 1);
