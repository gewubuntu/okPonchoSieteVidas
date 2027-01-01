// World 4's liana (GDD-WLD-19 "Look", GDD-ART-06): the vine and its leafy grip, from the "Catedral" mock-up the user picked, drawn in code in
// the Selva's palette (`scripts/art/selva.mjs`) at 4 x 4 art pixels per game pixel, light from the upper left (GDD-ART-05). Three shades of
// moss for one material, one glint of sunlight, no dither. Only the grip is anything to Poncho, so it carries the outline, 2 art px inside its
// drawing as on the rock ledge; the vine, which he passes through, has none. The vine is one repeat of a texture the scene repeats down the
// liana's length; the grip is the 12 x 12 px box he must touch (`LIANA.grip`).
import { Cells, S, shade } from './cells.mjs';
import { ellipse, Grid } from './raster.mjs';
import { OUTLINE, SELVA_PALETTE } from './selva.mjs';

const { mossLit: MOSS_LIT, moss: MOSS, mossDeep: MOSS_DEEP, sunlight: SUNLIGHT } = SELVA_PALETTE;

/** The drawn sizes in game px (the copy `scripts/art/liana.test.mjs` compares with `LIANA_ART` and `LIANA.grip` in tuning). */
export const LIANA_ART_LAYOUT = { vine: { w: 6, h: 16 }, grip: { w: 12, h: 12 } };

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * The vine, one repeat: a stem 2 game px wide down the middle (columns 2 and 3 of 6, `moss` then `mossDeep` on its right, away from the
 * light), the same on every row so the last row joins the first, and a small leaflet on each side in turn (a `mossLit` tip, a `moss` underside),
 * none on the first or the last row. No outline: scenery.
 */
export function drawLianaVine() {
  const { w, h } = LIANA_ART_LAYOUT.vine;
  const c = new Cells(w, h);
  for (let y = 0; y < h; y++) {
    c.set(2, y, MOSS);
    c.set(3, y, MOSS_DEEP);
  }
  // a leaflet to the left at row 4 and one to the right at row 11, each up and away from the stem
  c.set(1, 4, MOSS_LIT); c.set(0, 3, MOSS_LIT); c.set(1, 5, MOSS);
  c.set(4, 11, MOSS_LIT); c.set(5, 10, MOSS_LIT); c.set(4, 12, MOSS);
  return c.scaled();
}

/** The grip's six round lobes (cell centre x and y, radii in game px), back ones first: three above, two below and one hanging at the bottom. */
const LOBES = [[3.5, 4.2, 3.5, 2.6], [8.5, 4.2, 3.5, 2.6], [6, 2.6, 2.9, 2.5], [3.5, 7.8, 3.5, 2.7], [8.5, 7.8, 3.5, 2.7], [6, 9.3, 2.7, 2.7]];
/** The cells of the veins, dark lines across the knot, and of the vine wound at its top. */
const VEINS = [[2, 6], [3, 6], [4, 7], [5, 7], [6, 7], [7, 8], [8, 8], [9, 9]];
const WOUND = [[5, 0], [6, 0], [5, 1], [6, 1], [6, 2]];
/** The glint's cell, on the upper left lobe where the light hits it. */
const GLINT = [3, 3];

/**
 * The grip: a rounded knot of six leaves 12 x 12 game px (the touch box) with the vine wound round its top, each lobe lit on its upper left
 * and deep on its lower right, one pale glint and no flower, round and never spiky so it never reads as a hazard; outlined, as it is the one
 * thing on the liana to aim at (GDD-ART-05).
 */
export function drawLianaGrip() {
  const { w, h } = LIANA_ART_LAYOUT.grip;
  const c = new Cells(w, h);
  for (const [cx, cy, rx, ry] of LOBES) shade(c, (x, y) => ellipse(cx, cy, rx, ry)(x, y), MOSS, MOSS_LIT, MOSS_DEEP);
  shade(c, (x, y) => ellipse(6, 5.6, 2.5, 2.5)(x, y), MOSS_LIT, MOSS_LIT, MOSS);
  for (const [x, y] of VEINS) if (c.get(x, y) !== null) c.set(x, y, MOSS_DEEP);
  for (const [x, y] of WOUND) if (c.get(x, y) !== null) c.set(x, y, MOSS);
  c.set(GLINT[0], GLINT[1], SUNLIGHT);
  return outlined(c);
}

/** The cells blown up to art px with the outline drawn inside their silhouette, 2 art px wide (the picture's edges count as outside), as `rails.mjs` does. */
export function outlined(cells) {
  const g = cells.scaled();
  const outside = (x, y) => g.get(x, y) === null;
  const ring = new Set();
  for (let pass = 0; pass < 2; pass++) {
    const add = [];
    for (let y = 0; y < g.height; y++) {
      for (let x = 0; x < g.width; x++) {
        if (g.get(x, y) === null || ring.has(y * g.width + x)) continue;
        if (SIDES.some(([dx, dy]) => outside(x + dx, y + dy) || ring.has((y + dy) * g.width + x + dx))) add.push(y * g.width + x);
      }
    }
    for (const i of add) ring.add(i);
  }
  const out = new Grid(g.width, g.height);
  g.cells.forEach((colour, i) => (out.cells[i] = ring.has(i) ? OUTLINE : colour));
  return out;
}
