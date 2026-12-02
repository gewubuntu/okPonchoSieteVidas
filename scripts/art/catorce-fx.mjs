// La Catorce's effects (GDD-BOS-04, her tells), drawn in code (GDD-ART-01) in World 3's colours (GDD-ART-06), on the grid of her own drawing: each
// drawing pixel 2 x 2 art pixels, half a game pixel. Smoke, steam, sparks and dust outside her box are harmless, so none is outlined (GDD-ART-05).
// Designed from the GDD's words ("Design it, show me", user, 2026-12-01), the steam in the plume's mist white (`catorce.mjs`). Every frame faces
// right and is drawn in a cell; the game mirrors the sparks, la purga and the dust for the left.
import { ellipse, Grid, rect } from './raster.mjs';
import { paste, scaled } from './enemies1/kit.mjs';
import { STUD_TOP, STUDS, W3 } from './catorce.mjs';
import { SIERRA_PALETTE } from './sierra.mjs';

const MIST = W3.mist;
const STEEL = W3.steel;
const SHADE = W3.galleryBase;
const AMBER = W3.lampAmber;
const HAZE = SIERRA_PALETTE.skyHorizon;

/**
 * The effects, in the sheet's order: each family's frames (`name` + index, bar `studs`), the size of its cell in game px and how many frames.
 * At game size she is 64 x 32 px and her armour's plume 6 x 10, so a ring is up to 18 x 9, a puff 16 x 16, the dust 22 x 12 and a brake spark 3 x 3:
 * big enough to read from the floor of the shed (the redraw after the first in-game review, Proposed).
 */
const FAMILIES = [
  { name: 'ring', n: 3, w: 18, h: 9 },
  { name: 'puff', n: 3, w: 16, h: 16 },
  { name: 'spark', n: 2, w: 6, h: 4 },
  { name: 'brake', n: 2, w: 3, h: 3 },
  { name: 'dust', n: 3, w: 22, h: 12 },
  { name: 'purga', n: 3, w: 48, h: 12 },
  { name: 'studs', n: 1, w: 7, h: 4 },
];
/** The frames' names, in the sheet's order (a test compares them with `src/ui/catorceLooks.ts`). */
export const FX_LOOKS = FAMILIES.flatMap(({ name, n }) => (n === 1 ? [name] : Array.from({ length: n }, (_, i) => `${name}${i}`)));

/** Each frame's cell in the sheet, game px: a row for each family. */
export const FX_FRAMES = (() => {
  const out = {};
  let y = 0;
  for (const { name, n, w, h } of FAMILIES) {
    for (let i = 0; i < n; i++) out[n === 1 ? name : `${name}${i}`] = { x: i * w, y, w, h };
    y += h;
  }
  return out;
})();

/** The studs' overlay in her box, drawing px, facing right: columns `STUDS[0] - 1` to `STUDS[2] + 2` and rows `STUD_TOP - 2` to `STUD_TOP + 5`, the game's px grid (7 x 4 game px). */
export const STUDS_AT = { x: STUDS[0] - 1, y: STUD_TOP - 2, w: 14, h: 8 };

/** A grid from rows of characters, one a drawing pixel: '.' is empty, the rest are looked up in `legend`. */
function fromRows(rows, legend) {
  const g = new Grid(rows[0].length, rows.length);
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && g.set(x, y, legend[ch])));
  return g;
}

/** Paints the pixels of `shape` ((x, y) of a pixel's centre) onto `g` in `colour`. */
const fill = (g, shape, colour) => g.fill(shape, colour);

/** Clears the pixels of `g` where `test(x, y)` (pixel indexes): a checker is the fade of smoke. */
function thin(g, test) {
  for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) if (test(x, y)) g.set(x, y, null);
}

/** `src` pasted into a `w` x `h` cell, centred (`bottom`: on the cell's bottom row, centred across). */
function inCell(src, w, h, bottom = false) {
  const g = new Grid(w, h);
  paste(g, src, Math.floor((w - src.width) / 2), bottom ? h - src.height : Math.floor((h - src.height) / 2));
  return g;
}

/** Paints a body lit from the upper left: `light` on its upper left edge pixels, `shade` on its lower right ones (GDD-ART-05). */
function body(g, test, [light, base, dark]) {
  const inside = (x, y) => test(x + 0.5, y + 0.5);
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++) {
      if (!inside(x, y)) continue;
      g.set(x, y, !inside(x + 1, y + 1) || !inside(x, y + 1) || !inside(x + 1, y) ? dark : !inside(x - 1, y - 1) || !inside(x, y - 1) || !inside(x - 1, y) ? light : base);
    }
  }
}

/**
 * A smoke ring seen nearly edge on, `w` x `h` drawing px: a hollow ellipse of steel, mist white along its upper left, a dark rim (gallery base,
 * 2 drawing px, one game px) under its lower edge and under the hole's upper edge, so it reads against the pale stone and the sky alike.
 */
function ring(w, h, hole) {
  const g = new Grid(w, h);
  const outer = ellipse(w / 2, h / 2, w / 2, h / 2);
  const inner = ellipse(w / 2, h / 2, (w / 2) * hole.x, (h / 2) * hole.y);
  const band = (x, y) => outer(x, y) && !inner(x, y);
  fill(g, band, STEEL);
  // The lit upper left: the band's top edge on its left two thirds, two drawing px deep.
  fill(g, (x, y) => band(x, y) && (!band(x, y - 2) || !band(x, y - 1)) && y < h / 2 && x < w * 0.68, MIST);
  fill(g, (x, y) => band(x, y) && !band(x - 2, y) && x < w / 2, MIST);
  // The dark rim: the band's lower edge, and the hole's upper edge (the far inside wall).
  fill(g, (x, y) => band(x, y) && y > h / 2 && (!band(x, y + 1) || !band(x, y + 2)), SHADE);
  fill(g, (x, y) => band(x, y) && y < h / 2 && inner(x, y + 1.5) && x > w * 0.25 && x < w * 0.75, SHADE);
  return g;
}

/**
 * A chuff of smoke, `size` drawing px across: a cloud of four lobes with a flat-ish underside, steel, mist white lit upper left, and a rim of
 * gallery base along its lower right (1 or 2 drawing px by size).
 */
function puff(size) {
  const g = new Grid(size, size);
  const s = size;
  const lobes = [[s * 0.27, s * 0.72, s * 0.27], [s * 0.71, s * 0.72, s * 0.28], [s * 0.48, s * 0.4, s * 0.38], [s * 0.78, s * 0.42, s * 0.22]];
  const cloud = (x, y) => lobes.some(([cx, cy, r]) => ellipse(cx, cy, r, r)(x, y));
  const d = size >= 24 ? 2 : 1;
  fill(g, cloud, STEEL);
  // The light on each lobe's upper left.
  for (const [cx, cy, r] of lobes) fill(g, (x, y) => cloud(x, y) && ellipse(cx - r * 0.3, cy - r * 0.32, r * 0.55, r * 0.5)(x, y), MIST);
  // The dark rim: the cloud's edge where it faces down and right.
  fill(g, (x, y) => cloud(x, y) && (!cloud(x + d, y + d) || !cloud(x, y + d)) && y > s * 0.45 && x > s * 0.25, SHADE);
  return g;
}

/**
 * A floor-dust cloud, `w` x `h` drawing px, bottom aligned: five billows of different heights on the floor (a scalloped top, not a mound), ochre
 * light in the body and ochre in the lower right of each billow, a steel and mist white rim along the top (so it stands off the stone wall's foot)
 * and ochre shade under it, along the floor.
 */
function dust(w, h) {
  const g = new Grid(w, h);
  const r = h * 0.37;
  const billows = [[0.13, 0.95, 0.85], [0.31, 1.6, 1.15], [0.5, 1.2, 1.0], [0.69, 1.75, 1.2], [0.87, 0.95, 0.85]].map(([fx, up, k]) => [w * fx, h - r * up, r * k]);
  const inBillow = ([cx, cy, br]) => (x, y) => ellipse(cx, cy, br, br)(x, y) && y < h;
  // The floor line under them: a slab 4 drawing px deep, so no billow hangs above the floor.
  const mound = (x, y) => billows.some((b) => inBillow(b)(x, y)) || (y >= h - 4 && x > w * 0.08 && x < w * 0.92);
  fill(g, mound, W3.ochreLight);
  // Each billow's lower right in ochre.
  for (const b of billows) fill(g, (x, y) => inBillow(b)(x, y) && !inBillow(b)(x + 2, y + 2) && y > h * 0.4, W3.ochre);
  fill(g, (x, y) => mound(x, y) && y >= h - 2, W3.ochreShade);
  // The top rim, 2 drawing px: mist white on the left half, steel on the right.
  fill(g, (x, y) => mound(x, y) && (!mound(x, y - 2) || !mound(x, y - 1)), STEEL);
  fill(g, (x, y) => mound(x, y) && (!mound(x, y - 2) || !mound(x, y - 1)) && x < w / 2, MIST);
  return g;
}

/**
 * La purga, 96 x 24 drawing px (48 x 12 game px), the end nearest her at x 0: a jet of steam along the floor. A dense mist white body for the first
 * 32 drawing px (16 game px), 12 to 20 drawing px tall, made of round billows rolling out and thinning to wisps and a dither at x 95, with the sky's
 * horizon colour as haze under it, between the billows and along their lower right. The billows repeat every 24 drawing px (12 game px) and each frame
 * rolls them 8 (4 game px) away from her, so the three frames in a loop read as steam blowing out.
 */
function purga(k) {
  const W = 96;
  const H = 24;
  const g = new Grid(W, H);
  const fadeAt = (x) => (x < 32 ? 1 : Math.max(0.17, 1 - (0.83 * (x - 32)) / 64));
  // Two billows to each 24 px, a big one and a small one, their middles on the floor's line so each is a round cloud standing on it.
  const billows = [];
  for (let rep = -2; rep < W / 24 + 2; rep++) {
    for (const [c, r] of [[5, 10], [17, 7.5]]) {
      const cx = rep * 24 + c + 8 * k;
      const f = fadeAt(Math.min(W - 1, Math.max(0, cx)));
      billows.push([cx, H - r * f * 1.0 + 1, r * f]);
    }
  }
  const inBillow = ([cx, cy, r]) => (x, y) => ellipse(cx, cy, r, r)(x, y);
  const cloud = (x, y) => billows.some((b) => inBillow(b)(x, y));
  // The haze: a low bank under the billows, 2 game px at her end and 1 at the far end, and the hollows between them up to two thirds of their height.
  const bank = (x, y) => H - y <= 2 + 4 * fadeAt(x);
  const hollows = (x, y) => H - y <= 4 + 8 * fadeAt(x) && billows.some(([cx]) => Math.abs(cx - x) < 14);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const far = x > 56 && (x + y) % 2 === 1;
      if (cloud(px, py)) {
        if (!far) g.set(x, y, !cloud(px + 2, py + 2) && y > H / 2 - 4 ? HAZE : MIST);
      } else if (bank(px, py) || hollows(px, py)) {
        if (!(far && H - y > 2)) g.set(x, y, HAZE);
      }
    }
  }
  return g;
}

/** The wheel sparks, 6 x 4 game px: two or three short streaks thrown back (left) from the wheel (right), lamp amber with a mist white head. */
const SPARKS = [
  ['..AAAAMM....', '..AAAAMM....', '............', 'AAAAAAMM....', 'AAAAAAMM....', '............', '...AAAMM.A..', '...AAAMM....'],
  ['...AAAMM....', '...AAAMM....', '............', '.AAAAAMM....', '.AAAAAMM....', '.A..........', '.AAAAMM.....', '.AAAAMM.....'],
];
/** A brake spark, 3 x 3 game px: a small star, a mist white core one game px across with lamp amber arms; the second frame a 2 x 2 lamp amber square, dimmer. */
const BRAKES = [['..AA..', '..AA..', 'AAMMAA', 'AAMMAA', '..AA..', '..AA..'], ['......', '.AAAA.', '.AAAA.', '.AAAA.', '.AAAA.', '......']];

/** One frame by name, in its cell. */
function drawFrame(name) {
  const legend = { A: AMBER, M: MIST };
  switch (name) {
    case 'ring0': return inCell(ring(20, 10, { x: 0.58, y: 0.42 }), 36, 18);
    case 'ring1': return inCell(ring(28, 14, { x: 0.6, y: 0.42 }), 36, 18);
    case 'ring2': {
      // Thinner (a bigger hole), half its pixels gone in a checker.
      const g = ring(36, 18, { x: 0.68, y: 0.5 });
      thin(g, (x, y) => (x + y) % 2 === 0);
      return inCell(g, 36, 18);
    }
    case 'puff0': return inCell(puff(16), 32, 32);
    case 'puff1': {
      const g = puff(24);
      thin(g, (x, y) => x % 2 === 0 && y % 2 === 0);
      return inCell(g, 32, 32);
    }
    case 'puff2': {
      const g = puff(32);
      thin(g, (x, y) => (x + y) % 2 === 0);
      return inCell(g, 32, 32);
    }
    case 'spark0': return fromRows(SPARKS[0], legend);
    case 'spark1': return fromRows(SPARKS[1], legend);
    case 'brake0': return fromRows(BRAKES[0], legend);
    case 'brake1': return fromRows(BRAKES[1], legend);
    case 'dust0': return inCell(dust(20, 12), 44, 24, true);
    case 'dust1': return inCell(dust(32, 18), 44, 24, true);
    case 'dust2': {
      const g = dust(44, 24);
      thin(g, (x, y) => (x + y) % 2 === 0 && y < 22);
      return inCell(g, 44, 24, true);
    }
    case 'purga0': return purga(0);
    case 'purga1': return purga(1);
    case 'purga2': return purga(2);
    default: {
      // The three studs all mist white (no steel shade), each with a glint a row above its middle.
      const g = new Grid(STUDS_AT.w, STUDS_AT.h);
      for (const s of STUDS) {
        g.fill(rect(s - 1 - STUDS_AT.x, STUD_TOP - STUDS_AT.y, 3, 5), MIST);
        g.set(s - STUDS_AT.x, STUD_TOP - 1 - STUDS_AT.y, MIST);
      }
      return g;
    }
  }
}

/** The sheet in art px: a row for each family, its frames side by side at their cells (`FX_FRAMES`), each drawing pixel 2 x 2 art pixels. */
export function drawFxSheet() {
  const width = Math.max(...FAMILIES.map(({ n, w }) => n * w));
  const height = FAMILIES.reduce((sum, { h }) => sum + h, 0);
  const g = new Grid(width * 2, height * 2);
  for (const look of FX_LOOKS) {
    const { x, y } = FX_FRAMES[look];
    paste(g, drawFrame(look), x * 2, y * 2);
  }
  return scaled(g, 2);
}
