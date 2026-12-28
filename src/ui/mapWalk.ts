// GDD-UI-07: Poncho's way along the world map: he runs to the edge of a stop, hops over the hilo to the next one and runs on, one stop after the
// other until he is where the player sent him. Pure, no Phaser; the scene hands over the time and draws the pose.
import { WORLD_MAP } from '../config/tuning';
import type { StopPlace } from './mapLayout';
import type { PonchoLook } from './ponchoLooks';

/** Where he is: standing at the stop `here` of the row, or, with a `hop`, `ms` into his way from it to the stop beside it at `to`. */
export interface Walk {
  readonly here: number;
  readonly hop: { readonly to: number; readonly ms: number } | null;
}

export interface WalkPose {
  readonly x: number;
  readonly y: number;
  readonly left: boolean;
  readonly look: PonchoLook;
}

const { stand, walk: WALK } = WORLD_MAP;
const RUN: readonly PonchoLook[] = ['run0', 'run1', 'run2', 'run3'];

/** The three parts of the way from `a` to the stop beside it: the run to the edge, the hop and the run on, each with its ms. */
function parts(a: StopPlace, b: StopPlace) {
  const right = b.x > a.x;
  const off = right ? a.x + a.w - stand.edge : a.x + stand.edge;
  const on = right ? b.x + stand.edge : b.x + b.w - stand.edge;
  const run = (from: number, to: number) => (Math.abs(to - from) / WALK.speed) * 1000;
  return [
    { from: a.stand, to: off, y0: a.top, y1: a.top, ms: run(a.stand, off), air: false },
    { from: off, to: on, y0: a.top, y1: b.top, ms: WALK.hopMs, air: true },
    { from: on, to: b.stand, y0: b.top, y1: b.top, ms: run(on, b.stand), air: false },
  ] as const;
}

/** `ms` more of his way to the stop `target` of the row. A hop begun is finished, also when the target has changed behind him. */
export function stepWalk(walk: Walk, target: number, ms: number, stops: readonly StopPlace[]): Walk {
  let { here, hop } = walk;
  let left = ms;
  for (;;) {
    if (hop === null) {
      if (here === target) return { here, hop: null };
      hop = { to: here + Math.sign(target - here), ms: 0 };
    }
    const whole = parts(stops[here]!, stops[hop.to]!).reduce((n, p) => n + p.ms, 0);
    if (hop.ms + left < whole) return { here, hop: { to: hop.to, ms: hop.ms + left } };
    left -= whole - hop.ms;
    here = hop.to;
    hop = null;
  }
}

/** Where he is drawn and how. */
export function walkPose({ here, hop }: Walk, stops: readonly StopPlace[]): WalkPose {
  const a = stops[here]!;
  if (hop === null) return { x: a.stand, y: a.top, left: false, look: 'idle' };
  const b = stops[hop.to]!;
  const way = parts(a, b);
  let ms = hop.ms;
  const part = way.find((p) => (ms < p.ms ? true : ((ms -= p.ms), false))) ?? way[2];
  const t = Math.min(1, ms / part.ms);
  const x = part.from + (part.to - part.from) * t;
  const flight = part.air ? 4 * WALK.hopPx * t * (1 - t) : 0;
  const look = part.air ? (t < 0.4 ? 'jump1' : t < 0.6 ? 'apex' : 'fall0') : RUN[Math.floor(Math.abs(x - a.stand) / WALK.stridePx) % RUN.length]!;
  return { x, y: part.y0 + (part.y1 - part.y0) * t - flight, left: b.x < a.x, look };
}
