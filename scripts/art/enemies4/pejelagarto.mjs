// The Pejelagarto (GDD-ENM-05), Atractosteus tropicus, the gar of Tabasco's rivers: a long armoured body, a long snout full of teeth, dark spots
// on its tail and fins. Under water it is only a shade; then its snout and its rings break the surface; in the air it goes up nose first, over
// and down. In drawing px (half a game px), in the Selva's colours, facing right.
import { ellipse, Grid, polygon } from '../raster.mjs';
import { FLASH, flashed, layer, OUTLINE, px, upended, W4 } from './kit.mjs';

/** 32 x 32 game px, centred on the 24 x 10 game px box both ways (tuning PEJELAGARTO). */
export const FRAME = { w: 64, h: 64 };
export const BOX = { x0: 8, y0: 22, x1: 56, y1: 42 };
export const LOOKS = ['shade', 'rings', 'ringsRed', 'up', 'top', 'fall', 'squash', 'hit'];

const BACK = [W4.mossLit, W4.moss, W4.mossDeep];
const BELLY = [W4.sunlight, W4.reserve3, W4.stone];
const FIN = [W4.terra, W4.terraShade, W4.bark];
const SPOT = W4.bark;
/** The middle of the frame: the middle of its box. */
const C = 32;
/** The water's surface over its box's middle: PEJELAGARTO.depth in drawing px. */
const SURFACE = C - 16;

/** `test` of a fish lying level with its middle at 0, turned by `angle` (nose up below 0) about the frame's middle, `dy` lower. */
const turned = (test, angle, dy = 0) => (x, y) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [dx, dY] = [x - C, y - C - dy];
  return test(dx * c + dY * s, -dx * s + dY * c);
};
const at = (angle, [x, y], dy = 0) => [Math.round(C + x * Math.cos(angle) - y * Math.sin(angle)), Math.round(C + dy + x * Math.sin(angle) + y * Math.cos(angle))];

/** The body's half height along its length: full from its shoulders to its tail's root. */
const half = (x) => (x < -22 || x > 9 ? 0 : x < -14 ? 3 + ((x + 22) / 8) * 3 : x < 2 ? 6 : 6 - ((x - 2) / 7) * 2);

/** The whole fish at `angle`; `gape` opens its jaws. */
function fish(angle, { gape = 0, flat = 1, eye = true, dy = 0 } = {}) {
  const g = new Grid(FRAME.w, FRAME.h);
  const part = (test, mat) => layer(g, turned((x, y) => test(x, y / flat), angle, dy), mat);
  part(polygon([[-20, -3], [-27, -7], [-29, 0], [-27, 7], [-20, 3]]), FIN);
  part(polygon([[-17, -4], [-13, -10], [-8, -5]]), FIN);
  part(polygon([[-17, 4], [-13, 10], [-8, 5]]), FIN);
  part((x, y) => Math.abs(y) <= half(x), BACK);
  part((x, y) => y > 1.6 && y <= half(x) - 0.2 && x > -19, BELLY);
  part(polygon([[2, 4], [-3, 10], [5, 6]]), FIN);
  // The head and the two jaws, as long as a third of it.
  part(polygon([[6, -5], [12, -4], [27, -1.5 - gape], [27, 0.3 - gape], [6, 1]]), BACK);
  part(polygon([[6, 0.5], [27, 1 + gape], [27, 2.6 + gape], [12, 4], [6, 4.5]]), BELLY);
  const spots = [[-26, -3], [-25, 3], [-22, 0], [-13, -7], [-13, 7], [-17, -2], [-11, -3], [-5, -2], [1, -3]];
  for (const p of spots) { const [x, y] = at(angle, [p[0], p[1] * flat], dy); px(g, [[x, y], [x + 1, y], [x, y + 1]].filter(([a, b]) => g.get(a, b)), SPOT); }
  if (gape) for (const x of [13, 16, 19, 22, 25]) px(g, [at(angle, [x, 0.4 - gape * ((x - 6) / 21)], dy), at(angle, [x + 1, 1.2 + gape * ((x - 6) / 21)], dy)], W4.sunlight);
  if (eye) { const [x, y] = at(angle, [9, -2 * flat], dy); px(g, [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]], W4.gold); px(g, [[x + 1, y]], OUTLINE); }
  g.outline(OUTLINE, 1);
  return g;
}

/** Under water: a long dark shade, no outline. */
function shade() {
  const g = new Grid(FRAME.w, FRAME.h);
  g.fill((x, y) => Math.abs(y - C) <= half(x - C), W4.jadeDeep);
  g.fill((x, y) => polygon([[38, 27], [58, 31], [58, 33], [38, 36]])(x, y) || polygon([[12, 29], [4, 25], [4, 39], [12, 35]])(x, y), W4.jadeDeep);
  for (let y = 0; y < FRAME.h; y++) for (let x = 0; x < FRAME.w; x++) if (g.get(x, y) && !g.get(x, y - 1)) g.set(x, y, W4.jade);
  return g;
}

/** Its snout out of the water, straight up, in three rings of light. */
function rings() {
  const g = new Grid(FRAME.w, FRAME.h);
  for (const [rx, ry, colour] of [[28, 6, W4.sunlight], [18, 4, W4.skyHorizon], [9, 2.4, W4.sunlight]]) {
    const out = ellipse(C, SURFACE + 2, rx, ry);
    const inn = ellipse(C, SURFACE + 2, rx - 2.2, ry - 1.1);
    g.fill((x, y) => out(x, y) && !inn(x, y), colour);
  }
  const s = new Grid(FRAME.w, FRAME.h);
  layer(s, polygon([[27, SURFACE + 3], [30, 3], [31.5, 3], [31.5, SURFACE + 3]]), BACK);
  layer(s, polygon([[32, SURFACE + 3], [32.5, 4], [34, 4], [37, SURFACE + 3]]), BELLY);
  px(s, [[31, 6], [32, 8], [31, 10], [32, 12]], W4.sunlight);
  s.outline(OUTLINE, 1);
  for (let i = 0; i < s.cells.length; i++) if (s.cells[i]) g.cells[i] = s.cells[i];
  return g;
}

const DRAW = {
  shade,
  rings,
  ringsRed: () => flashed(rings()),
  up: () => fish(-0.72, { gape: 2 }),
  top: () => fish(-0.06, { gape: 2 }),
  fall: () => fish(0.72),
  squash: () => fish(0, { flat: 0.55, dy: 4, eye: false }),
  hit: () => upended(fish(0.25, { gape: 2, eye: false })),
};

/** Every frame in LOOKS order: [{ look, grid }], each FRAME.w x FRAME.h drawing px. */
export const drawFrames = () => LOOKS.map((look) => ({ look, grid: DRAW[look]() }));
