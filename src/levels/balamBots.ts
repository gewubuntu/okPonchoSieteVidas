// A test player for Balam (GDD-BOS-05), used by 4-4's tests only, over `cenoteBots.ts`'s and `selvaBots.ts`'s: each phase's answer, played by hand.
import type { BalamState } from '../sim/balam';
import { hold, press, type Bot, type Game } from './cenoteBots';
import { climb, swing, touches } from './selvaBots';

const MID = 240;
export const cat = (g: Game): BalamState => g.run.balam!;
export const row = (g: Game): number => g.p.y / 16;
/** Presses `input` until `ok`, `max` steps at most. */
export function* until(ok: () => boolean, input: () => ReturnType<typeof press> = () => press(0), max = 600): Bot {
  for (let n = 0; n < max && !ok(); n++) yield input();
}
export const prowling = (g: Game): Bot => until(() => cat(g).mode === 'prowl');

/** Along the floor to x px, over the vent and over him if they are in the way. */
export function* walk(g: Game, x: number): Bot {
  const near = (): boolean => Math.abs(x - g.p.x) < 3;
  for (let n = 0; n < 900 && !(near() && g.p.grounded); n++) {
    const d = Math.sign(x - g.p.x);
    const ahead = (cat(g).x - g.p.x) * d;
    const vent = cat(g).hits === 2 && (d > 0 ? g.p.x > 194 && g.p.x < 262 : g.p.x < 286 && g.p.x > 218);
    const him = cat(g).mode === 'prowl' && ahead > -40 && ahead < 62;
    yield press(near() ? 0 : d, (vent || him) && !(g.p.grounded && g.p.jumpWasHeld));
  }
  yield press(0);
}

/** Up the chimney on side `side` by kicks, and onto its outer wall over row `high`, until he growls. */
export function* hang(g: Game, side: 1 | -1, high = 9): Bot {
  yield* climb(g, side, () => g.p.wallSide === side && g.p.clinging === true && row(g) < high && g.p.kickedSide !== side);
  yield* until(() => cat(g).mode === 'crouch', () => press(side));
}
/** Hangs there `wait` steps more, kicks across, holds the other wall until `back` steps after the growl, and kicks back, over where he was. */
export function* acrossAndBack(g: Game, side: 1 | -1, wait: number, back: number): Bot {
  const t0 = g.states.length;
  const t = (): number => g.states.length - t0;
  const hits = cat(g).hits;
  yield* hold(wait, press(side));
  yield press(side, true);
  yield* until(() => touches(g, -side) || g.p.grounded, () => press(-side, true), 90);
  yield* until(() => t() >= back, () => press(-side));
  yield press(-side);
  yield press(-side, true);
  yield* until(() => cat(g).hits > hits || g.p.grounded, () => press(side, true), 200);
}
/** The roar: off the wall, `wait` steps after the growl, into the hall, and up on the air he makes, over him and down on him. */
export function* rideTheRoar(g: Game, side: 1 | -1, wait: number): Bot {
  const hits = cat(g).hits;
  const in_ = (x: number): boolean => (x - g.p.x) * -side > 0;
  yield* hold(wait, press(side));
  yield* until(() => g.p.grounded);
  yield* until(() => !in_(MID + side * 120), () => press(-side));
  yield* until(() => cat(g).mode === 'stuck');
  yield press(0, true);
  yield* until(() => cat(g).hits > hits || cat(g).mode !== 'stuck', () => press(in_(MID + side * 6) ? -side : 0, row(g) > 10 || in_(MID + side * 11)), 250);
}

/** Phase 2: off the floor onto the middle liana, off it at step `off` of its swing, onto the one behind, and off that at step `on`, over him. */
export function* lianas(g: Game, off: number, on: number): Bot {
  const hits = cat(g).hits;
  yield* walk(g, 190);
  yield* until(() => cat(g).mode === 'prowl' && cat(g).hold === null);
  for (let n = 0; n < 60 && g.p.liana !== 1; n++) yield press(1, n > 0 && n < 30);
  yield* until(() => swing(g) === off);
  yield press(-1, true);
  yield* until(() => g.p.liana === 0 || g.p.grounded, () => press(-1, true), 90);
  if (g.p.liana !== 0) return;
  yield* until(() => swing(g) === on);
  yield press(1, true);
  const ahead = (): number => g.p.x + g.p.vx * 0.12;
  yield* until(() => cat(g).hits > hits || g.p.grounded, () => press(ahead() < MID - 4 ? 1 : ahead() > MID + 4 ? -1 : 0, g.p.x < 226), 200);
}

/** The side of the vent he is not on. */
const freeSide = (g: Game): 1 | -1 => (cat(g).x < MID ? 1 : -1);
/** Phase 3: a hop onto the wall of the free side, and off it `wait` steps after the growl. */
export function* missAtWall(g: Game, wait = 12): Bot {
  const s = freeSide(g);
  yield* walk(g, MID + s * 200);
  yield press(s);
  for (let n = 0; n < 90 && cat(g).mode === 'prowl' && !(n > 10 && g.p.grounded); n++) yield press(s, n < 24);
  yield* hold(wait, press(s));
  yield press(s, true);
  yield* until(() => g.p.grounded, () => press(-s, true), 200);
  yield* until(() => cat(g).mode === 'prowl' || cat(g).attack === 'spent', () => press(-Math.sign(cat(g).x - g.p.x)));
}
/** And onto the free side's liana, and off it, away from the middle. */
export function* missAtLiana(g: Game): Bot {
  const s = freeSide(g);
  const i = s < 0 ? 0 : 2;
  yield* walk(g, MID + s * 136);
  for (let n = 0; n < 60 && g.p.liana !== i; n++) yield press(-s, n > 0 && n < 30);
  yield* until(() => cat(g).mode === 'crouch');
  yield* until(() => swing(g) === 40);
  yield press(s, true);
  yield* until(() => g.p.grounded, () => press(s), 200);
  yield* until(() => cat(g).mode === 'prowl' || cat(g).attack === 'spent', () => press(g.p.x * s > (MID + s * 190) * s ? 0 : s));
}
/** And into the breath, poncho open, and on up as he leaps by under him. */
export function* missInAir(g: Game): Bot {
  const s = freeSide(g);
  yield* walk(g, MID + s * 100);
  yield* walk(g, MID + s * 54);
  yield press(-s);
  for (let n = 0; n < 200 && !cat(g).missed.includes('air'); n++) yield press(g.p.x * s > (MID + s * 8) * s ? -s : 0, true);
}
/** Steers over him, the poncho shut once he is under. */
const over = (g: Game): Bot => {
  const off = (): number => cat(g).x - g.p.x;
  return until(() => cat(g).hits === 3 || g.p.grounded, () => press(Math.abs(off()) < 6 ? 0 : Math.sign(off()), Math.abs(off()) > 24), 300);
};
/** The last one: he lies spent at the vent's edge. From the breath, or up into it first if nothing is in the way, a drop on him. */
export function* dropOnHim(g: Game): Bot {
  // On the floor he runs on, out from under him as he comes down.
  const d = g.p.x < MID ? 1 : -1;
  yield* until(() => cat(g).attack === 'spent' && cat(g).mode === 'stuck', () => (g.p.grounded ? press(d) : press(0, true)));
  if (g.p.grounded) {
    yield* until(() => (g.p.x - MID) * d > -12, () => press(d, g.p.y > 240 && !g.p.jumpWasHeld));
    yield press(0);
    yield* until(() => row(g) < 8, () => press(g.p.x < MID - 12 ? 1 : g.p.x > MID + 12 ? -1 : 0, true));
  }
  yield* over(g);
}
/** Or, with him between Poncho and the breath, off the liana on that side: onto it from behind, and off it at step `k` of its swing. */
export function* swingOnHim(g: Game, k: number): Bot {
  const s = g.p.x < MID ? -1 : 1;
  const i = s < 0 ? 0 : 2;
  yield* until(() => cat(g).attack === 'spent' && cat(g).mode === 'stuck');
  yield* until(() => (g.p.x - (MID + s * 136)) * s < 0, () => press(-s));
  for (let n = 0; n < 60 && g.p.liana !== i; n++) yield press(-s, n > 0 && n < 30);
  yield* until(() => swing(g) === k);
  yield press(-s, true);
  yield* over(g);
}
