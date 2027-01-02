// GDD-ENM-05: the Tejedora (golden orb-weaver), 4-2's. She waits under a stone or a branch; when Poncho is under her, her thread quivers,
// she drops to its end, hangs there and climbs back. She never leaves her line. Pure logic, no Phaser (GDD-TEC-02).
import { HITBOX, STEP, TEJEDORA } from '../config/tuning';
import type { Enemy, EnemyState } from './enemy';
import type { PlayerState } from './movement';

/** A Tejedora on her thread: what she does and for how many steps, and the y of her middle. */
export interface Thread {
  readonly phase: 'wait' | 'quiver' | 'drop' | 'hang' | 'climb';
  readonly age: number;
  readonly y: number;
}

/** The y of her middle at the top of her thread (the level gives its anchor, `y`) and at its end, `ry` px lower. */
export const tejedoraTop = (def: Enemy): number => def.y + TEJEDORA.height / 2;
const bottom = (def: Enemy): number => tejedoraTop(def) + (def.ry ?? 0);

/** At the top, waiting: how a Tejedora starts, and how she is after a lost life. */
export const freshTejedora = (def: Enemy): EnemyState => ({ x: def.x, dir: 1, alive: true, thread: { phase: 'wait', age: 0, y: tejedoraTop(def) } });

/** Is Poncho under her: his body box over the columns within TEJEDORA.sightX of her thread, below her, his head no lower than TEJEDORA.sightY under its end? */
function under(def: Enemy, player: PlayerState): boolean {
  const head = player.y - HITBOX.height;
  return Math.abs(player.x - def.x) < TEJEDORA.sightX + HITBOX.width / 2 && head >= tejedoraTop(def) && head <= bottom(def) + TEJEDORA.sightY;
}

/** A Tejedora's step: what she does for a fixed time, then the next; the drop ends at her thread's end and the climb at its top, where she waits. */
export function stepTejedora(def: Enemy, state: EnemyState, player: PlayerState): EnemyState {
  const t = state.thread!;
  const age = t.age + 1;
  const to = (phase: Thread['phase'], y = t.y): EnemyState => ({ ...state, thread: { phase, age: 0, y } });
  const on = (y = t.y): EnemyState => ({ ...state, thread: { phase: t.phase, age, y } });
  switch (t.phase) {
    case 'wait':
      return under(def, player) ? to('quiver') : on();
    case 'quiver':
      return age < TEJEDORA.quiverSteps ? on() : to('drop');
    case 'drop': {
      const y = t.y + TEJEDORA.dropSpeed * STEP;
      return y < bottom(def) ? on(y) : to('hang', bottom(def));
    }
    case 'hang':
      return age < TEJEDORA.hangSteps ? on() : to('climb');
    default: {
      const y = t.y - TEJEDORA.climbSpeed * STEP;
      return y > tejedoraTop(def) ? on(y) : to('wait', tejedoraTop(def));
    }
  }
}
