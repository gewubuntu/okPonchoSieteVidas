// GDD-WLD-30: the bell and the rain of straws. Under a stretch of the cave's roof the drowned bell tolls three times, then thin stalactites
// fall from all of it, or from one column after another. Rock and water stop them. Pure logic, no Phaser (GDD-TEC-02).
import { LLUVIA, STEP, TILE } from '../config/tuning';
import { hurtbox } from './hazards';
import type { PlayerState } from './movement';
import type { TileGrid } from './tilemap';

/**
 * A stretch of roof, columns `col0` to `col1`, both included, whose straws fall from the top edge of `row0`. While he is under it the bell
 * tolls every `every` steps; each column falls `wait` steps after the one to its left, so 0 is all at once.
 */
export interface Lluvia {
  readonly col0: number;
  readonly col1: number;
  readonly row0: number;
  readonly every: number;
  readonly wait: number;
}

export const freshLluvias = (lluvias: readonly Lluvia[]): readonly number[] => lluvias.map(() => 0);

/** The step of its round, from 1, on which the straws of `col` begin to fall. */
export const fallsAt = (l: Lluvia, col: number): number => LLUVIA.strokes * LLUVIA.beatSteps + 1 + (col - l.col0) * l.wait;

/** Is step `t` of a round one on which the bell tolls? */
export const tolls = (t: number): boolean => t >= 1 && t <= LLUVIA.strokes * LLUVIA.beatSteps && (t - 1) % LLUVIA.beatSteps === 0;

/** The column whose straws are heard to fall from step `t` on: the first of a stretch that falls all at once, every LLUVIA.heardCols-th of a front; or null. */
export function heardAt(l: Lluvia, t: number): number | null {
  const since = t - fallsAt(l, l.col0);
  if (since < 0 || l.wait === 0) return since === 0 ? l.col0 : null;
  const cols = since / l.wait;
  return cols % LLUVIA.heardCols === 0 && l.col0 + cols <= l.col1 ? l.col0 + cols : null;
}

/** Where the straws of `col` end: the top of the first solid tile under the roof there, or the water. */
export function strawFloor(l: Lluvia, col: number, world: TileGrid): number {
  for (let row = l.row0; row < world.height; row++) if (world.solidTile(col, row) || (world.waterAt?.((col + 0.5) * TILE, row * TILE) ?? null) !== null) return row * TILE;
  return world.height * TILE;
}

/** The y's from and to which straws fall in `col` on step `t` of a round, or null where none do. */
export function strawsAt(l: Lluvia, col: number, t: number, world: TileGrid): { y0: number; y1: number } | null {
  const steps = t - fallsAt(l, col) + 1;
  if (t < 1 || steps < 1 || col < l.col0 || col > l.col1) return null;
  const tip = l.row0 * TILE + steps * LLUVIA.speed * STEP;
  const floor = strawFloor(l, col, world);
  const y0 = Math.max(l.row0 * TILE, tip - LLUVIA.length);
  const y1 = Math.min(tip, floor);
  return y0 < y1 ? { y0, y1 } : null;
}

/** Each round a step on, his step to `player` made: a stretch waits at 0 until he is under it; a round runs to its end once begun. */
export function stepLluvias(lluvias: readonly Lluvia[], states: readonly number[], player: PlayerState): readonly number[] {
  return lluvias.map((l, i) => {
    const t = states[i]!;
    const under = player.x >= l.col0 * TILE && player.x < (l.col1 + 1) * TILE;
    if (t > 0 && t < l.every) return t + 1;
    return under ? 1 : 0;
  });
}

/** The middle across of the straws that touch his hurtbox (GDD-MOV-06), for the hit, or undefined. */
export function lluviaHit(lluvias: readonly Lluvia[], states: readonly number[], player: PlayerState, world: TileGrid): number | undefined {
  const h = hurtbox(player);
  for (const [i, l] of lluvias.entries()) {
    for (let col = Math.floor(h.x / TILE); col * TILE < h.x + h.w; col++) {
      const s = strawsAt(l, col, states[i]!, world);
      if (s && s.y0 < h.y + h.h && s.y1 > h.y) return (col + 0.5) * TILE;
    }
  }
  return undefined;
}
