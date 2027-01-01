// The Rana de ojos rojos (GDD-ENM-05), Agalychnis callidryas: asleep a green lump pressed to the wall with its eyes shut and its colours
// hidden; awake its red eyes open, its throat puffs and its blue and yellow flank shows. Drawn clinging to a wall at its left, facing right,
// its box's left edge on the wall's face. In drawing px (half a game px), in the Selva's colours.
import { ellipse, Grid, polygon, stroke } from '../raster.mjs';
import { FLASH, flashed, layer, OUTLINE, px, upended, W4 } from './kit.mjs';

/** 24 x 20 game px, centred on the 12 x 10 game px box both ways (tuning RANA). */
export const FRAME = { w: 48, h: 40 };
export const BOX = { x0: 12, y0: 10, x1: 36, y1: 30 };
export const LOOKS = ['sleep0', 'sleep1', 'tele', 'teleRed', 'hop', 'squash', 'hit'];

const SKIN = [W4.mossLit, W4.moss, W4.mossDeep];
const LIMB = [W4.moss, W4.mossDeep, W4.mossDeep];
const FOOT = [W4.gold, W4.skyMid, W4.terra];
const THROAT = [W4.sunlight, W4.reserve3, W4.stone];

/** A foot of round toe pads at (x, y), on the wall. */
const foot = (g, x, y) => layer(g, (a, b) => [[0, -2], [1.5, 0.5], [0, 3]].some(([dx, dy]) => ellipse(x + dx, y + dy, 1.9, 1.7)(a, b)), FOOT);

/** The eye, open and staring or shut to a line. */
function eye(g, x, y, open) {
  layer(g, ellipse(x, y, 4.2, 4.2), open ? [FLASH.colour, FLASH.colour, W4.terra] : SKIN);
  if (open) {
    px(g, [[x - 1, y - 2], [x - 1, y - 1], [x - 1, y], [x - 1, y + 1], [x, y - 2], [x, y - 1], [x, y], [x, y + 1]].map(([a, b]) => [Math.round(a), Math.round(b)]), OUTLINE);
    px(g, [[Math.round(x) + 1, Math.round(y) - 2]], W4.sunlight);
  } else px(g, [-3, -2, -1, 0, 1, 2].map((d) => [Math.round(x) + d, Math.round(y) + (Math.abs(d + 0.5) > 2 ? 0 : 1)]), OUTLINE);
}

/** Clinging: `breath` swells its back; `awake` opens its eyes, puffs its throat and shows its flank. */
function clinging({ breath = 0, awake = false }) {
  const g = new Grid(FRAME.w, FRAME.h);
  layer(g, stroke([[20, 15], [15, 13]], 4), LIMB);
  foot(g, 15, 12);
  layer(g, ellipse(21.5 + breath / 2, 21.5, 8 + breath / 2, 8.4 + breath / 2), SKIN);
  if (awake) {
    layer(g, ellipse(29, 20, 4.4, 4.8), THROAT);
    g.fill((x, y) => ellipse(20, 23, 4.5, 5)(x, y), W4.water, true);
    for (const y of [20, 23, 26]) px(g, [17, 18, 19, 20, 21, 22].map((x) => [x, y]), W4.gold);
  }
  layer(g, ellipse(20, 27, 6.6, 3.8, -0.25), awake ? SKIN : LIMB);
  foot(g, 15, 27);
  layer(g, ellipse(25.5, 14.5, 7.4, 5.2, -0.25), SKIN);
  px(g, [[30, 17], [31, 17], [32, 16]], W4.mossDeep);
  eye(g, 24, 10.5, awake);
  g.outline(OUTLINE, 1);
  return g;
}

/** In the air: stretched out, its legs trailing, its colours showing. */
function hopping(open = true) {
  const g = new Grid(FRAME.w, FRAME.h);
  layer(g, stroke([[20, 22], [12, 27], [6, 24]], 4), LIMB);
  foot(g, 5, 24);
  layer(g, stroke([[28, 22], [36, 26]], 3.6), LIMB);
  foot(g, 38, 26);
  layer(g, ellipse(23, 20, 11, 6, -0.12), SKIN);
  g.fill((x, y) => ellipse(20, 22.5, 7, 2.6)(x, y), W4.water, true);
  for (const x of [15, 18, 21, 24]) px(g, [[x, 21], [x, 22], [x, 23]], W4.gold);
  layer(g, ellipse(32, 17, 6.4, 5), SKIN);
  eye(g, 32, 12.5, open);
  g.outline(OUTLINE, 1);
  return g;
}

/** Stomped: flat, its feet out at both sides. */
function squashed() {
  const g = new Grid(FRAME.w, FRAME.h);
  foot(g, 9, 27);
  foot(g, 38, 27);
  layer(g, ellipse(24, 26, 13, 3.8), SKIN);
  layer(g, polygon([[19, 27], [29, 27], [27, 30], [21, 30]]), THROAT);
  eye(g, 18, 21.5, false);
  eye(g, 30, 21.5, false);
  g.outline(OUTLINE, 1);
  return g;
}

const DRAW = {
  sleep0: () => clinging({}),
  sleep1: () => clinging({ breath: 1 }),
  tele: () => clinging({ awake: true }),
  teleRed: () => flashed(clinging({ awake: true })),
  hop: () => hopping(),
  squash: squashed,
  hit: () => upended(hopping(false)),
};

/** Every frame in LOOKS order: [{ look, grid }], each FRAME.w x FRAME.h drawing px. */
export const drawFrames = () => LOOKS.map((look) => ({ look, grid: DRAW[look]() }));
