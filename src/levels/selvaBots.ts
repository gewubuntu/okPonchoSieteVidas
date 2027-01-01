// Test players for World 4's levels (GDD-WLD-21), used by their tests only: the climb by wall kicks, over `cenoteBots.ts`'s player.
import { WALL } from '../config/tuning';
import { press, type Bot, type Game } from './cenoteBots';

/** Walks to column `col`, either way, and stops within a tenth of a tile or so. */
export function* to(g: Game, col: number): Bot {
  while (g.col < col - 0.1) yield press(1);
  while (g.col > col + 0.15) yield press(-1);
}

/** Has he just come to the wall on side `side` (-1 or 1), one he may still kick off? */
export const touches = (g: Game, side: number): boolean => g.p.wallSide === side && g.p.wallGrace === WALL.graceSteps - 1 && g.p.kickedSide !== side;

/**
 * Up a shaft by kicks: a jump off the ground toward `side`, then a kick off each wall he comes to, until `until`. At each wall he waits `hold`
 * steps first, pressed to it.
 */
export function* climb(g: Game, side: number, until: (g: Game) => boolean, hold = 0): Bot {
  let d = side;
  let held = 0;
  if (g.p.grounded) yield press(d, true);
  for (let n = 0; n < 1500 && !until(g); n++) {
    if (g.p.grounded && n > 3) yield press(d, !g.p.jumpWasHeld);
    else if (!touches(g, d)) yield press(d, true);
    else if (held < hold) {
      held++;
      yield press(d);
    } else {
      held = 0;
      if (g.p.jumpWasHeld) yield press(d);
      yield press(d, true);
      d = -d;
      yield press(d, true);
    }
  }
}
