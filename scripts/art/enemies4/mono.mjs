// The Mono araña (GDD-ENM-05), Ateles geoffroyi, the spider monkey of the Gulf coast's woods: russet fur, a pale belly, dark hands and feet, limbs
// longer than it is, and a tail that holds on like a fifth hand. It hangs from a liana's grip, which is at its box's top; its tail curls round the
// vine above. Drawn facing right, in drawing px (half a game px), in the Selva's colours.
import { ellipse, Grid, stroke } from '../raster.mjs';
import { FLASH, layer, OUTLINE, px, upended, W4 } from './kit.mjs';

/** 32 x 36 game px, centred on the 14 x 20 game px box both ways (tuning MONO). */
export const FRAME = { w: 64, h: 72 };
export const BOX = { x0: 18, y0: 16, x1: 46, y1: 56 };
export const LOOKS = ['hang', 'trail', 'kick', 'squash', 'hit'];

const FUR = [W4.skyMid, W4.terra, W4.terraShade];
const FAR = [W4.terra, W4.terraShade, W4.reserve2];
const BELLY = [W4.sunlight, W4.stoneLit, W4.stone];
const HAND = [W4.terraShade, W4.reserve2, W4.abyss];

/** A limb through `pts`, furred, with a dark hand or foot at its end. */
function limb(g, pts, mat, wide = 4) {
  layer(g, stroke(pts, wide), mat);
  const [x, y] = pts.at(-1);
  layer(g, ellipse(x, y, 2.8, 2.6), HAND);
}

/** Its face: a pale mask, two dark eyes under a brow, a dark muzzle. `eyes` is their colour. */
function head(g, x, y, eyes = OUTLINE) {
  layer(g, ellipse(x, y, 6.8, 6.4), FUR);
  layer(g, ellipse(x + 1.8, y + 0.8, 4.8, 4.6), BELLY);
  layer(g, ellipse(x + 3.2, y + 3, 3, 2), HAND);
  const at = (dx, dy) => [Math.floor(x + dx), Math.floor(y + dy)];
  px(g, [at(0, -1), at(0, 0), at(4, -1), at(4, 0)], eyes);
  px(g, [at(-1, -3), at(0, -3), at(3, -3), at(4, -3)], W4.terraShade);
}

/** Hanging from its two hands at (32, 16): the legs' ends, the tail's way up, and how far the body leans. */
function hanging({ near, far, lean = 0, eyes }) {
  const g = new Grid(FRAME.w, FRAME.h);
  const hip = [32 + lean, 46];
  const shoulder = [31 + lean / 2, 33];
  // The tail: from the hip round behind it, up, and once round the vine.
  const tail = [[hip[0] - 3, hip[1]], [hip[0] - 11, 43], [18, 33], [20, 20], [27, 11], [33, 8], [35, 5], [32, 3], [29, 5]];
  layer(g, stroke(tail, 3), FUR);
  limb(g, [[shoulder[0] + 4, shoulder[1]], [42, 23], [34, 16.5]], FAR, 3.6);
  limb(g, [[hip[0] - 1, hip[1]], ...far], FAR, 3.8);
  layer(g, ellipse(31 + lean * 0.75, 39.5, 6.6, 9), FUR);
  g.fill((x, y) => ellipse(34 + lean * 0.75, 40.5, 3.4, 6.6)(x, y), BELLY[1], true);
  limb(g, [[hip[0] + 1, hip[1]], ...near], FUR);
  limb(g, [[shoulder[0] - 2, shoulder[1] + 1], [25, 25], [31, 16.5]], FUR, 3.8);
  head(g, 36 + lean / 2, 29.5, eyes);
  g.outline(OUTLINE, 1);
  return g;
}

const POSE = {
  hang: { near: [[38, 50], [36, 55]], far: [[29, 51], [27, 55]] },
  trail: { near: [[28, 52], [19, 53]], far: [[24, 49], [16, 47]], lean: -2 },
  kick: { near: [[41, 46], [47, 50]], far: [[40, 51], [44, 56]], lean: 2 },
};

function squashed() {
  const g = new Grid(FRAME.w, FRAME.h);
  layer(g, stroke([[22, 50], [14, 46], [11, 51], [15, 53]], 3), FUR);
  for (const [a, b] of [[16, 54], [48, 54]]) limb(g, [[32, 50], [a, b]], FAR);
  layer(g, ellipse(31, 50, 12, 4.6), FUR);
  head(g, 39, 48);
  for (const [a, b] of [[23, 55], [44, 55]]) limb(g, [[32, 52], [a, b]], FUR);
  g.outline(OUTLINE, 1);
  return g;
}

const DRAW = {
  hang: () => hanging(POSE.hang),
  trail: () => hanging(POSE.trail),
  kick: () => hanging(POSE.kick),
  squash: squashed,
  hit: () => upended(hanging({ ...POSE.kick, eyes: FLASH.colour })),
};

/** Every frame in LOOKS order: [{ look, grid }], each FRAME.w x FRAME.h drawing px. */
export const drawFrames = () => LOOKS.map((look) => ({ look, grid: DRAW[look]() }));
