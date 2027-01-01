// The Tejedora (GDD-ENM-05), Trichonephila clavipes, the golden silk spider of the Gulf coast's woods: a long gold body with pale spots, a silver
// head, banded legs with dark tufts. She hangs head down from her thread, which the scene draws. In drawing px (half a game px), in the Selva's
// colours, seen from her back.
import { ellipse, Grid, stroke } from '../raster.mjs';
import { FLASH, flashed, layer, OUTLINE, px, upended, W4 } from './kit.mjs';

/** 20 x 20 game px, centred on the 12 x 12 game px box both ways (tuning TEJEDORA). */
export const FRAME = { w: 40, h: 40 };
export const BOX = { x0: 8, y0: 8, x1: 32, y1: 32 };
export const LOOKS = ['wait', 'tele', 'teleRed', 'drop', 'hang', 'climb0', 'climb1', 'squash', 'hit'];

const BODY = [W4.gold, W4.skyMid, W4.terra];
const HEAD = [W4.sunlight, W4.reserve3, W4.stone];
const LEG = W4.skyMid;
const JOINT = W4.bark;

/** One leg from her head's side: through its knee to its foot, on the side `s` (-1 left), its tuft dark. */
function leg(g, s, knee, foot, top = 24) {
  const X = (x) => 20 + s * x;
  g.fill(stroke([[X(3), top], [X(knee[0]), knee[1]], [X(foot[0]), foot[1]]], 1.6), LEG, false);
  px(g, [[X(knee[0]), knee[1]], [X(knee[0]), knee[1] - 1], [X(foot[0]), foot[1]]].map(([x, y]) => [Math.round(x), Math.round(y)]), JOINT);
}

/** `legs` are four [knee, foot] pairs for each side, from her front (low) pair to her hind (high) one; `dy` squashes nothing, it lowers her. */
function spider(left, right = left, { eyes = W4.bark } = {}) {
  const g = new Grid(FRAME.w, FRAME.h);
  for (const [s, legs] of [[-1, left], [1, right]]) legs.forEach(([knee, foot], n) => leg(g, s, knee, foot, 26 - n * 1.5));
  layer(g, ellipse(20, 14.5, 4.6, 7), BODY);
  for (const [x, y] of [[18, 11], [21, 11], [18, 15], [21, 15], [19, 18]]) px(g, [[x, y], [x + 1, y]], W4.sunlight);
  px(g, [[19, 7], [20, 7]], W4.sunlight);
  layer(g, ellipse(20, 24.5, 4.2, 3.9), HEAD);
  px(g, [[18, 26], [21, 26], [19, 28], [20, 28]], eyes);
  g.outline(OUTLINE, 1);
  return g;
}

/** Drawn in: her legs folded along her, so that she looks like a seed pod on a stem. */
const FOLDED = [[[7, 27], [5, 31]], [[8, 23], [7, 29]], [[8, 18], [7, 12]], [[7, 15], [5, 9]]];
/** Spread: hanging by her hind legs, the rest wide. */
const SPREAD = [[[9, 29], [11, 33]], [[12, 25], [15, 30]], [[12, 19], [15, 13]], [[7, 13], [4, 5]]];
/** Falling: every leg up behind her. */
const UP = [[[9, 22], [12, 15]], [[9, 19], [13, 11]], [[7, 15], [9, 7]], [[5, 12], [4, 4]]];
/** The two halves of her climb. */
const REACH = [[[9, 27], [10, 32]], [[11, 23], [14, 27]], [[10, 17], [12, 9]], [[5, 11], [1.5, 3]]];
const PULL = [[[10, 25], [13, 30]], [[12, 21], [15, 23]], [[10, 19], [13, 14]], [[6, 14], [1.5, 8]]];

function squashed() {
  const g = new Grid(FRAME.w, FRAME.h);
  for (const s of [-1, 1]) for (const [a, b] of [[10, 30], [14, 31], [17, 30]]) leg(g, s, [a - 3, 26], [a, b], 28);
  layer(g, ellipse(20, 28.5, 9, 3.4), BODY);
  for (const x of [15, 19, 23]) px(g, [[x, 27], [x + 1, 27]], W4.sunlight);
  layer(g, ellipse(27, 28.5, 3.6, 3), HEAD);
  g.outline(OUTLINE, 1);
  return g;
}

const DRAW = {
  wait: () => spider(FOLDED),
  tele: () => spider(SPREAD, FOLDED, { eyes: FLASH.colour }),
  teleRed: () => flashed(spider(FOLDED, SPREAD)),
  drop: () => spider(UP, UP, { eyes: FLASH.colour }),
  hang: () => spider(SPREAD, SPREAD, { eyes: FLASH.colour }),
  climb0: () => spider(REACH, PULL),
  climb1: () => spider(PULL, REACH),
  squash: squashed,
  hit: () => upended(spider(FOLDED)),
};

/** Every frame in LOOKS order: [{ look, grid }], each FRAME.w x FRAME.h drawing px. */
export const drawFrames = () => LOOKS.map((look) => ({ look, grid: DRAW[look]() }));
