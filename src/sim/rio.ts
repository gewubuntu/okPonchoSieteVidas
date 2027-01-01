// GDD-WLD-05, GDD-WLD-22: World 4's river. It is a pit: its columns have no ground, and the fall takes the life as any pit's does (GDD-LIFE-02).
// What is kept here is where its water is, for the eye and the ear. Pure logic, no Phaser (GDD-TEC-02).
import { TILE } from '../config/tuning';
import type { PlayerState } from './movement';

/** A stretch of river: the pit columns `col0` to `col1`, its surface at the top of `row`. `still`: no current is drawn on it. */
export interface Rio {
  readonly col0: number;
  readonly col1: number;
  readonly row: number;
  readonly still?: true;
}

/** The stretch whose surface his feet went through on this step, or undefined. */
export const fellIn = (rios: readonly Rio[], before: PlayerState, after: PlayerState): Rio | undefined =>
  rios.find((r) => before.y <= r.row * TILE && after.y > r.row * TILE && after.x >= r.col0 * TILE && after.x < (r.col1 + 1) * TILE);
