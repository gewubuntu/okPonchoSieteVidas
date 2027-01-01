// Test players for World 4's levels (GDD-WLD-21), used by their tests only: the climb by wall kicks, over `cenoteBots.ts`'s player.
import { TILE, WALL } from '../config/tuning';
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

/** The step of its swing the liana he hangs from is at. */
export const swing = (g: Game): number => {
  const held = g.run.lianas[g.p.liana!]!;
  return held.phase === 'held' ? held.k : -1;
};

/** Runs right, jumps at column `edge` and flies on until he hangs from liana `i`. */
export function* toLiana(g: Game, i: number, edge: number): Bot {
  while (g.col < edge && g.p.liana !== i) yield press(1);
  for (let n = 0; n < 90 && g.p.liana !== i && !(n > 3 && g.p.grounded); n++) yield press(1, n < 30);
}

/** Hangs until step `k` of the swing, lets go and flies on with the poncho open until he hangs from another liana or stands. */
export function* fling(g: Game, k: number): Bot {
  const from = g.p.liana;
  yield* letGo(g, k);
  for (let n = 0; n < 300 && !(g.p.liana !== undefined && g.p.liana !== from) && !g.p.grounded; n++) yield press(1, true);
}
export function* letGo(g: Game, k: number): Bot {
  while (g.p.liana !== undefined && swing(g) !== k) yield press(0);
  yield press(1, true);
}

/** In the air before a wall on his right: to it, pressed to it `hold` steps, and a kick back to liana `i`. */
export function* kickBack(g: Game, i: number, hold = 0): Bot {
  for (let n = 0; n < 100 && !touches(g, 1) && !g.p.grounded; n++) yield press(1, n < 25);
  for (let n = 0; n < hold; n++) yield press(1);
  yield press(1);
  yield press(1, true);
  for (let n = 0; n < 60 && g.p.liana !== i; n++) yield press(-1, true);
}

/** The row his feet are at, with its part of a tile. */
export const feet = (g: Game): number => g.p.y / TILE;
/** A jump, held into the glide and on into the rising air (GDD-WLD-20), until his feet are over `row`; `steer` keeps him in the column. */
export function* rise(g: Game, row: number, steer: (g: Game) => number = () => 0): Bot {
  for (let n = 0; n < 600 && feet(g) > row; n++) yield press(steer(g), !(g.p.grounded && g.p.jumpWasHeld));
}
/** Steers to column `col` and stays about it. */
export const about = (col: number) => (g: Game): number => (g.col < col - 0.4 ? 1 : g.col > col + 0.4 ? -1 : 0);
/** On with the poncho open, steering `side`, until he stands. */
export function* glideTo(g: Game, side: number): Bot {
  for (let n = 0; n < 300 && !(g.p.grounded && n > 1); n++) yield press(side, true);
}
