// Balam, World 4's boss (GDD-BOS-05): the temple's stone jaguar, a low, heavy block of a cat with moss on his shoulders and three rosettes inlaid on
// his back. Drawn in code (GDD-ART-01) on a grid of drawing pixels, each 2 x 2 art pixels (half a game pixel), outlined (GDD-ART-05), in the Selva's
// colours (GDD-ART-06), three of which were kept for him. Facing right; the game mirrors him.
import { ellipse, Grid, polygon, stroke } from './raster.mjs';
import { FLASH, flashed, layer, OUTLINE, px, W4 } from './enemies4/kit.mjs';

/** A frame: 88 x 76 game px. The middle of his feet is at the middle of its bottom. */
export const FRAME = { w: 176, h: 152 };
export const LOOKS = ['stone', 'sit', 'walk0', 'walk1', 'walk2', 'walk3', 'crouch', 'leap', 'wall', 'wallPull', 'vine', 'vinePull', 'roar', 'roarPull', 'spent', 'hurt', 'calm', 'dig', 'digPull'];

const M = FRAME.w / 2;
const B = FRAME.h;
const STONE = [W4.haze, W4.stoneShade, W4.reserve2];
const FAR = [W4.stoneShade, W4.reserve2, W4.abyss];
const PALE = [W4.stoneLit, W4.stone, W4.stoneShade];
const MOSS = [W4.mossLit, W4.moss, W4.mossDeep];
const CLAW = [W4.reserve3, W4.reserve3, W4.stone];

const limb = (g, pts, wide, mat) => layer(g, stroke(pts, wide), mat);
/** A paw: a broad block with three claws out the way it points (`dx`, `dy`), or none. */
function paw(g, x, y, mat, claws = null) {
  layer(g, ellipse(x, y, 8, 5.4), mat);
  px(g, [[-3, 1], [-3, 2], [-3, 3], [2, 1], [2, 2], [2, 3]].map(([a, b]) => [Math.round(x) + a, Math.round(y) + b]), mat[2]);
  if (!claws) return;
  for (const k of [-5, 0, 5]) layer(g, stroke(claws.dx !== 0 ? [[x + claws.dx * 6, y + k * 0.7], [x + claws.dx * 12, y + k * 0.7 + 1]] : [[x + k, y + claws.dy * 3], [x + k, y + claws.dy * 9]], 2.4), CLAW);
}

/**
 * His head, its middle at (x, y): a square block with round ears, a heavy brow and a broad muzzle. `up` turns it to the sky. `eye`: 'shut', 'low',
 * 'lit' or 'soft'; `mouth`: 'shut', 'snarl' or 'open'.
 */
function head(g, x, y, { eye = 'low', mouth = 'shut', up = false } = {}) {
  const t = up ? -0.62 : 0;
  const [c, s] = [Math.cos(t), Math.sin(t)];
  const at = (dx, dy) => [x + dx * c - dy * s, y + dx * s + dy * c];
  const shape = (pts) => polygon(pts.map(([a, b]) => at(a, b)));
  const spot = (a, b) => at(a, b).map(Math.floor);
  for (const [a, b] of [[-12, -13], [7, -14]]) {
    layer(g, ellipse(...at(a, b), 6.2, 6), STONE);
    g.fill(ellipse(...at(a + 0.8, b + 1), 3, 3.2), W4.reserve2);
  }
  if (mouth !== 'shut') {
    const drop = mouth === 'open' ? 11 : 6;
    layer(g, shape([[0, 6], [17, 7], [17, 9 + drop], [13, 12 + drop], [2, 12 + drop], [-4, 9 + drop / 2]]), STONE);
    g.fill(shape([[3, 5], [16, 6], [15, 7 + drop], [5, 8 + drop]]), W4.reserve2);
    g.fill(shape([[5, 5 + drop * 0.6], [13, 6 + drop * 0.6], [13, 7 + drop], [6, 8 + drop]]), W4.terra);
    layer(g, shape([[12, 3 + drop], [15.5, 3 + drop], [13.5, 8 + drop]]), CLAW);
  }
  layer(g, shape([[-19, -8], [-13, -15], [10, -15], [17, -9], [18, -3], [21, 0], [21, 7], [17, 11], [6, 12], [-6, 15], [-16, 12], [-21, 3]]), STONE);
  // The muzzle: a pale block, short and broad, a dark nose, the whisker holes, the line of the mouth.
  g.fill(shape([[7, 1], [19, -1], [21, 2], [20, 7], [16, 10], [7, 10], [4, 6]]), W4.stone, true);
  g.fill(shape([[8, 1], [18, 0], [18, 2], [7, 3]]), W4.stoneLit, true);
  g.fill(shape([[16, -3], [21, -2], [21, 2], [17, 2]]), W4.reserve2, true);
  px(g, [spot(9, 5), spot(12, 5), spot(10, 7), spot(13, 7)], W4.reserve2);
  if (mouth === 'shut') g.fill(stroke([at(9, 9), at(17, 7), at(18, 3)], 1.2), W4.reserve2, true);
  else for (const [a, k] of [[15, 7], [8, 4]]) layer(g, shape([[a - 2, 8], [a + 2, 8], [a, 8 + k]]), CLAW);
  // The brow, and the eye under it: wide and slanted, a cat's.
  g.fill(stroke([at(-3, -9), at(12, -5)], 3), W4.reserve2, true);
  if (eye === 'shut') g.fill(stroke([at(1, -2), at(5, -1), at(10, -2)], 1.6), W4.reserve2, true);
  else {
    const colour = { low: W4.reserve3, lit: W4.gold, soft: W4.mossLit }[eye];
    g.fill(shape([[0, -3], [4, -6], [10, -5], [12, -1], [7, 0.6], [2, 0]]), W4.reserve2, true);
    g.fill(shape([[1.4, -3], [4.4, -5], [9.4, -4], [10.6, -1.4], [6.6, -0.2], [2.8, -0.6]]), colour, true);
    px(g, [spot(7, -4), spot(7, -3), spot(7, -2), spot(7, -1)], OUTLINE);
  }
  // A jaguar's marks, cut into the crown and the cheek.
  for (const [a, b, c2, d] of [[-9, -11, -5, -12], [-14, -6, -10, -7], [-13, 0, -8, 0], [-14, 5, -8, 5], [-9, 9, -4, 9], [0, -13, 5, -13]]) g.fill(stroke([at(a, b), at(c2, d)], 2), W4.reserve2, true);
}

/** The middles of the rosettes of the frame being drawn. */
let rosettes = [];
/** A rosette: a ring of inlay round a dark middle. */
function rosette(g, x, y, r = 5) {
  rosettes.push([x, y]);
  g.fill(ellipse(x, y, r, r * 0.86), W4.reserve1, true);
  g.fill(ellipse(x, y, r - 2, (r - 2) * 0.8), W4.reserve2, true);
}
/** The flecks between his rosettes, each 2 or 3 px. */
const flecks = (g, pts) => pts.forEach(([x, y], i) => g.fill((u, v) => u >= Math.floor(x) && u < Math.floor(x) + 2 + (i % 2) && v >= Math.floor(y) && v < Math.floor(y) + 2, W4.reserve2, true));
/** The evening sun on his upper edges, and his shade below: bands over and under the base colour. */
function sunlit(g) {
  for (let x = 0; x < g.width; x++) {
    let run = 0;
    for (let y = 0; y < g.height; y++) {
      const c = g.get(x, y);
      run = c === null || c === OUTLINE ? 0 : run + 1;
      if (c === W4.stoneShade && run > 0 && run <= 3 + ((x * 5) % 3 === 0 ? 1 : 0)) g.set(x, y, W4.haze);
    }
  }
}
/** The dark rings of his tail. */
const ringed = (g, pts) => pts.slice(1).forEach(([x, y], i) => g.fill((u, v) => stroke([pts[i], [x, y]], 7)(u, v) && Math.abs(Math.hypot(u - x, v - y) - 4) < 1.6, W4.reserve2, true));
/** Moss over the upper edge of what is painted, where `test` holds. */
function mossed(g, test, deep = 5) {
  for (let x = 0; x < g.width; x++) {
    for (let y = 0; y < g.height; y++) {
      if (!g.get(x, y) || g.get(x, y) === OUTLINE) continue;
      const d = deep - ((x * 7) % 4);
      if (test(x + 0.5, y + 0.5)) for (let k = 0; k < d; k++) if (g.get(x, y + k) && g.get(x, y + k) !== OUTLINE) g.set(x, y + k, k === 0 ? MOSS[0] : k < d - 1 ? MOSS[1] : MOSS[2]);
      break;
    }
  }
}
/** Two joints where his blocks meet, and a chip or two. */
const joints = (g, lines) => lines.forEach((l) => g.fill(stroke(l, 1.2), W4.reserve2, true));

const TAIL = {
  up: (x, y) => [[x, y], [x - 12, y - 4], [x - 18, y - 16], [x - 14, y - 27], [x - 20, y - 33]],
  low: (x, y) => [[x, y], [x - 12, y + 6], [x - 20, y + 16], [x - 30, y + 15]],
  lash: (x, y) => [[x, y], [x - 13, y - 8], [x - 24, y - 4], [x - 30, y - 15]],
  flow: (x, y) => [[x, y], [x - 14, y - 5], [x - 26, y - 1], [x - 34, y - 9]],
};

/**
 * On his four feet. `legs`: where each of the four paws is, from its joint; `down`: how low his body is; `nose`, `chin`: how far down and back his head
 * is; `dig`: how high over the floor his forepaws' claws are, stuck in a wall before him.
 */
function onFours({ legs, down = 0, tail = 'up', face = {}, nose = 0, chin = 0, dig = null }) {
  const g = new Grid(FRAME.w, FRAME.h);
  const top = B - 62 + down;
  const hip = [M - 30, top + 22];
  const shoulder = [M + 20, top + 20];
  const back = TAIL[tail](hip[0] - 12, hip[1] - 8);
  limb(g, back, 8, STONE);
  ringed(g, back);
  const far = [[hip[0] + 12, hip[1] + 8, legs[1]], [shoulder[0] + 12, shoulder[1] + 8, legs[3]]];
  const wall = M + 47;
  for (const [i, [x, y, dx]] of far.entries()) {
    if (dig !== null && i === 1) {
      limb(g, [[x, y], [x + 8, B - dig - 18], [wall - 2, B - dig - 16]], 11, FAR);
      paw(g, wall - 2, B - dig - 17, FAR, { dx: 1, dy: 0 });
      continue;
    }
    limb(g, [[x, y], [x + dx * 0.4, (y + B - 8) / 2], [x + dx, B - 9]], 12, FAR);
    paw(g, x + dx + 3, B - 6.4, FAR);
  }
  layer(g, polygon([[hip[0] - 16, hip[1] - 4], [hip[0] - 8, top + 2], [M - 6, top + 5], [shoulder[0] - 8, top - 2], [shoulder[0] + 14, top + 2], [shoulder[0] + 18, shoulder[1] + 10], [shoulder[0] + 4, top + 42], [M - 8, top + 38], [hip[0] - 4, top + 42], [hip[0] - 17, hip[1] + 12]]), STONE);
  g.fill(polygon([[hip[0] + 6, top + 34], [shoulder[0] - 2, top + 34], [shoulder[0] - 4, top + 41], [hip[0] + 6, top + 41]]), W4.stone, true);
  const near = [[hip[0] - 3, hip[1] + 8, legs[0]], [shoulder[0] + 1, shoulder[1] + 8, legs[2]]];
  for (const [i, [x, y, dx]] of near.entries()) {
    layer(g, ellipse(x, y, 12, 14), STONE);
    if (dig !== null && i === 1) continue;
    limb(g, [[x, y + 6], [x + dx * 0.4, (y + B) / 2], [x + dx, B - 9]], 13, STONE);
    paw(g, x + dx + 3, B - 6.4, STONE);
  }
  joints(g, [[[M - 8, top + 4], [M - 11, top + 36]], [[hip[0] - 8, B - 20], [hip[0] + 8, B - 21]].map(([x, y]) => [x + legs[0] * 0.7, y])]);
  if (dig === null) joints(g, [[[shoulder[0] - 6, B - 20], [shoulder[0] + 9, B - 21]].map(([x, y]) => [x + legs[2] * 0.7, y])]);
  for (const [x, y] of [[M - 27, top + 12], [M - 8, top + 15], [M + 11, top + 11]]) rosette(g, x, y);
  flecks(g, [[M - 38, top + 16], [M - 18, top + 24], [M + 1, top + 25], [M + 4, top + 9], [M - 16, top + 7], [M + 19, top + 22], [hip[0] - 6, hip[1] + 14], [hip[0] + 2, hip[1] + 19], [shoulder[0] - 3, shoulder[1] + 15], [shoulder[0] + 5, shoulder[1] + 20]]);
  sunlit(g);
  mossed(g, (x) => x > shoulder[0] - 12 && x < shoulder[0] + 6);
  head(g, M + 42 - chin, top + 13 + nose, face);
  if (dig !== null) {
    // The near foreleg goes on past his chin, and its claws into the wall.
    const [x, y] = [shoulder[0] + 1, shoulder[1] + 10];
    limb(g, [[x, y], [x + 12, B - dig - 1], [wall - 4, B - dig]], 12, STONE);
    paw(g, wall - 2, B - dig, STONE, { dx: 1, dy: 0 });
  }
  g.outline(OUTLINE, 1);
  return g;
}

/** Tall: his body up and his forepaws at (`px0`, top). `wall` leans him on a wall at his right; else he hangs from what his paws close on. */
function tall({ wall, pull = 0, face }) {
  const g = new Grid(FRAME.w, FRAME.h);
  const top = B - 122 + pull;
  const reach = wall ? M + 24 : M + 3;
  const chest = [M - 2, top + 40];
  const hip = [M - 4, top + 84];
  const back = wall ? [[hip[0] - 8, hip[1] + 2], [hip[0] - 22, hip[1] + 6], [hip[0] - 28, hip[1] - 8], [hip[0] - 22, hip[1] - 20]] : [[hip[0] - 6, hip[1] + 4], [hip[0] - 18, hip[1] + 12], [hip[0] - 16, hip[1] + 24], [hip[0] - 25, hip[1] + 29]];
  limb(g, back, 8, STONE);
  ringed(g, back);
  limb(g, [[chest[0] + 8, chest[1] - 10], [wall ? M + 18 : M + 12, top + 16], [reach, top + 6]], 11, FAR);
  limb(g, [[hip[0] + 8, hip[1] + 2], [wall ? M + 18 : M + 12, B - 24], [wall ? M + 17 : M + 8, B - 10]], 12, FAR);
  paw(g, wall ? M + 20 : M + 10, B - 7, FAR);
  layer(g, polygon([[chest[0] - 15, chest[1] - 12], [chest[0] - 4, chest[1] - 20], [chest[0] + 13, chest[1] - 14], [chest[0] + 15, chest[1] + 10], [hip[0] + 15, hip[1] + 6], [hip[0] + 6, hip[1] + 16], [hip[0] - 10, hip[1] + 14], [hip[0] - 15, hip[1]], [chest[0] - 13, chest[1] + 16]]), STONE);
  g.fill(polygon([[chest[0] + 9, chest[1] - 4], [chest[0] + 15, chest[1] + 4], [hip[0] + 15, hip[1] + 2], [hip[0] + 8, hip[1] + 6]]), W4.stone, true);
  layer(g, ellipse(hip[0] - 1, hip[1] + 4, 13, 14), STONE);
  limb(g, [[hip[0] - 2, hip[1] + 8], [hip[0] + 6, B - 22], [hip[0] + 2, B - 10]], 13, STONE);
  paw(g, hip[0] + 5, B - 7, STONE);
  joints(g, [[[chest[0] - 14, chest[1] + 20], [chest[0] + 12, chest[1] + 18]], [[hip[0] - 3, B - 20], [hip[0] + 11, B - 20]]]);
  for (const [x, y] of [[chest[0] - 6, chest[1] - 4], [chest[0] - 5, chest[1] + 12], [hip[0] - 6, hip[1] - 8]]) rosette(g, x, y);
  limb(g, wall ? [[chest[0] + 4, chest[1] - 2], [M + 19, top + 26], [reach - 2, top + 9]] : [[chest[0] - 8, chest[1] - 6], [M - 16, top + 20], [reach - 6, top + 9]], 12, STONE);
  paw(g, reach, top + 4, STONE, wall ? { dx: 1, dy: 0 } : { dx: 0, dy: -1 });
  flecks(g, [[chest[0] + 3, chest[1] + 4], [chest[0] + 2, chest[1] + 22], [hip[0] + 3, hip[1] - 14], [hip[0] - 10, hip[1] - 22], [hip[0] + 4, hip[1] + 4], [hip[0] - 4, hip[1] + 12], [chest[0] - 11, chest[1] + 4]]);
  sunlit(g);
  mossed(g, (x) => x > chest[0] - 18 && x < chest[0] - 9);
  head(g, M - (wall ? 5 : -3), top + 25, { ...face, up: true });
  g.outline(OUTLINE, 1);
  return g;
}

/** Sitting up, 60 game px tall. `up`: his head to the sky. */
function sitting({ face, up = false, sag = 0, tail = 'round', lean = 0 }) {
  const g = new Grid(FRAME.w, FRAME.h);
  const top = B - 118 + sag;
  const back = tail === 'round' ? [[M - 20, B - 16], [M - 36, B - 14], [M - 42, B - 7], [M - 54, B - 6]] : [[M - 20, B - 18], [M - 36, B - 20], [M - 42, B - 34], [M - 36, B - 46]];
  limb(g, back, 8, STONE);
  ringed(g, back);
  limb(g, [[M + 12, top + 58], [M + 18, B - 30], [M + 18, B - 10]], 12, FAR);
  paw(g, M + 21, B - 6.4, FAR);
  layer(g, polygon([[M - 12, top + 34], [M + 2 + lean, top + 26], [M + 17 + lean, top + 34], [M + 17, top + 70], [M + 8, B - 16], [M - 18, B - 8], [M - 28, B - 22], [M - 26, top + 74], [M - 16, top + 52]]), STONE);
  g.fill(polygon([[M + 11 + lean, top + 40], [M + 18 + lean, top + 44], [M + 17, top + 72], [M + 10, top + 74]]), W4.stone, true);
  layer(g, ellipse(M - 13, B - 21, 16, 16), STONE);
  paw(g, M - 4, B - 6.4, STONE);
  limb(g, [[M + 6, top + 54], [M + 8, B - 32], [M + 8, B - 10]], 13, STONE);
  paw(g, M + 11, B - 6.4, STONE);
  joints(g, [[[M - 15, top + 56], [M + 1, top + 54]], [[M + 2, B - 24], [M + 14, B - 24]]]);
  for (const [x, y] of [[M - 6, top + 44], [M - 13, top + 61], [M - 15, B - 26]]) rosette(g, x, y);
  flecks(g, [[M + 4, top + 44], [M - 2, top + 62], [M - 21, top + 78], [M - 6, top + 74], [M - 23, B - 16], [M - 8, B - 15], [M + 5, top + 66], [M + 8, top + 76]]);
  sunlit(g);
  mossed(g, (x, y) => x > M - 22 && x < M - 7 && y < top + 64);
  head(g, M + 5 + lean, top + 19 + sag / 2, { ...face, up });
  g.outline(OUTLINE, 1);
  return g;
}

/** Stretched out in the air. */
function leaping(face, curl = 0) {
  const g = new Grid(FRAME.w, FRAME.h);
  const y = B - 40;
  const back = TAIL.flow(M - 42, y - 4);
  limb(g, back, 8, STONE);
  ringed(g, back);
  limb(g, [[M - 26, y + 4], [M - 44 + curl, y + 14], [M - 56 + curl, y + 12 + curl / 2]], 11, FAR);
  limb(g, [[M + 24, y + 4], [M + 42 - curl, y + 10], [M + 54 - curl, y + 4]], 11, FAR);
  layer(g, polygon([[M - 46, y - 8], [M - 32, y - 17], [M, y - 15], [M + 22, y - 20], [M + 38, y - 12], [M + 36, y + 8], [M + 8, y + 16], [M - 24, y + 16], [M - 44, y + 8]]), STONE);
  g.fill(polygon([[M - 20, y + 9], [M + 20, y + 7], [M + 8, y + 16], [M - 22, y + 16]]), W4.stone, true);
  layer(g, ellipse(M - 32, y + 2, 13, 12), STONE);
  limb(g, [[M - 32, y + 6], [M - 48 + curl, y + 20], [M - 62 + curl, y + 20]], 12, STONE);
  paw(g, M - 64 + curl, y + 20, STONE);
  joints(g, [[[M - 8, y - 14], [M - 10, y + 14]]]);
  for (const [a, b] of [[M - 26, y - 7], [M - 6, y - 4], [M + 12, y - 9]]) rosette(g, a, b);
  limb(g, [[M + 22, y + 4], [M + 40 - curl, y + 18], [M + 56 - curl, y + 14]], 12, STONE);
  paw(g, M + 60 - curl, y + 13, STONE, { dx: 1, dy: 0 });
  flecks(g, [[M - 36, y - 2], [M - 16, y + 3], [M + 2, y + 4], [M + 4, y - 10], [M - 16, y - 12], [M + 22, y - 4], [M - 28, y + 8]]);
  sunlit(g);
  mossed(g, (x) => x > M + 6 && x < M + 24);
  head(g, M + 42, y - 10, face);
  g.outline(OUTLINE, 1);
  return g;
}

/** All of him cold and grey: the statue he was. */
function asStone(g) {
  g.recolour(W4.reserve1, W4.stoneShade);
  return g;
}

const LOW = { eye: 'low', mouth: 'shut' };
const DRAW = {
  stone: () => asStone(sitting({ face: { eye: 'shut' } })),
  sit: () => sitting({ face: { eye: 'lit' } }),
  walk0: () => onFours({ legs: [7, -7, -6, 8], face: LOW }),
  walk1: () => onFours({ legs: [2, -2, 0, 2], down: -1, face: LOW, nose: 1 }),
  walk2: () => onFours({ legs: [-7, 7, 8, -6], face: LOW }),
  walk3: () => onFours({ legs: [-2, 2, 2, 0], down: -1, face: LOW, nose: 1 }),
  crouch: () => onFours({ legs: [-4, 2, 8, 10], down: 14, tail: 'lash', face: { eye: 'lit', mouth: 'snarl' }, nose: 2 }),
  leap: () => leaping({ eye: 'lit', mouth: 'open' }),
  wall: () => tall({ wall: true, face: { eye: 'low', mouth: 'snarl' } }),
  wallPull: () => tall({ wall: true, pull: 3, face: { eye: 'lit', mouth: 'snarl' } }),
  vine: () => tall({ wall: false, face: { eye: 'low', mouth: 'snarl' } }),
  vinePull: () => tall({ wall: false, pull: 3, face: { eye: 'lit', mouth: 'snarl' } }),
  roar: () => onFours({ legs: [-6, 4, 10, 12], down: 8, tail: 'lash', face: { eye: 'lit', mouth: 'open', up: true }, chin: 6 }),
  roarPull: () => onFours({ legs: [-6, 4, 10, 12], down: 10, tail: 'lash', face: { eye: 'lit', mouth: 'open', up: true }, chin: 5, nose: -1 }),
  spent: () => onFours({ legs: [-9, 6, 12, 14], down: 19, tail: 'low', face: { eye: 'low', mouth: 'open' }, nose: 0 }),
  hurt: () => flashed(leaping({ eye: 'shut', mouth: 'open' }, 14)),
  calm: () => sitting({ face: { eye: 'soft' } }),
  dig: () => onFours({ legs: [-8, 2, 0, 0], down: 12, tail: 'lash', face: { eye: 'low', mouth: 'snarl' }, chin: 9, nose: -2, dig: 9 }),
  digPull: () => onFours({ legs: [-10, 0, 0, 0], down: 14, tail: 'up', face: { eye: 'lit', mouth: 'snarl' }, chin: 11, nose: -1, dig: 9 }),
};

/** Every frame in LOOKS order, each FRAME.w x FRAME.h drawing px, with the middles of the rosettes on his back: the game lights them in phase 3. */
export const drawFrames = () =>
  LOOKS.map((look) => {
    rosettes = [];
    const grid = DRAW[look]();
    return { look, grid, rosettes };
  });
