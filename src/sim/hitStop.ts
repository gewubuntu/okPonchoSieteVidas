import { HIT_STOP } from '../config/tuning';
import type { RunState } from './run';

/**
 * GDD-BOS-01: the steps the scene's loop holds still after the step `before` to `after`: `HIT_STOP.defeatSteps` when a hit on a boss
 * (Don Zopilote, La Estrella, La Catorce, Balam or La Ronca) defeated him, `HIT_STOP.hurtSteps` when it left him hurt, else 0. A hit is one more `hits` on the boss;
 * a level has one boss or the other. No step runs during the hold, so `stepRun` and the run's state know nothing of it.
 */
export function hitStopSteps(before: RunState, after: RunState): number {
  if (before.boss && after.boss && after.boss.hits > before.boss.hits) return after.boss.mode === 'defeated' ? HIT_STOP.defeatSteps : HIT_STOP.hurtSteps;
  if (before.estrella && after.estrella && after.estrella.hits > before.estrella.hits) return after.estrella.mode === 'defeated' ? HIT_STOP.defeatSteps : HIT_STOP.hurtSteps;
  if (before.catorce && after.catorce && after.catorce.hits > before.catorce.hits) return after.catorce.mode === 'defeated' ? HIT_STOP.defeatSteps : HIT_STOP.hurtSteps;
  if (before.balam && after.balam && after.balam.hits > before.balam.hits) return after.balam.mode === 'defeated' ? HIT_STOP.defeatSteps : HIT_STOP.hurtSteps;
  // GDD-BOS-06: La Ronca's rings: the ones of her phase 3 peal hold the short time too.
  if (before.ronca && after.ronca && (after.ronca.hits > before.ronca.hits || after.ronca.peal > before.ronca.peal)) return after.ronca.mode === 'defeated' ? HIT_STOP.defeatSteps : HIT_STOP.hurtSteps;
  return 0;
}
