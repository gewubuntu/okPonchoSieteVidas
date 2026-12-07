// La Catorce's effects (GDD-BOS-04, her tells), drawn in code (GDD-ART-01) in World 3's colours (GDD-ART-06), on the grid of her own drawing: each
// drawing pixel 2 x 2 art pixels, half a game pixel. Smoke, steam, sparks and dust outside her box are harmless, so none is outlined (GDD-ART-05).
// Designed from the GDD's words ("Design it, show me", user, 2026-12-01), the steam in the plume's mist white (`catorce.mjs`). Every frame faces
// right and is drawn in a cell; the game mirrors the sparks, la purga and the dust for the left.
// Under them the shed's floor and her phase 3's turn (GDD-BOS-04, "Rail, buffers, stops", user, 2026-12-02): the wheel stop, whole and broken, the pale
// sleepers of a drop spot, a brake shoe, a mote of the trusses' dust and a grain of grit, all scenery or effects that nothing touches, so none is outlined.
// And her hits' polish (GDD-BOS-04, "Hit feedback", user, 2026-12-02: "go ahead with D3c", the hits first): the white impact star, the planks, nails, coal ring
// and glass shards of a scoring cart's burst, and the two halves of a cart that does not count. Effects nothing touches, so none is outlined but the halves,
// which are cut from the cart's own outlined drawing and keep its outline, the cut edge's too (user, 2026-12-02: "Keep the outline (Recommended)", an exception
// to GDD-ART-05 for a broken cart's halves).
// And her defeat's polish (GDD-BOS-04, "Her defeat", user, 2026-12-03: "go ahead with D3d"): the steam that rises from her valve, three round puffs growing, mist white with a
// steel shade on the lower right, the last fading by a checker (a drawn-only effect, GDD-ART-05), not outlined.
// And the carts' hoist (GDD-BOS-04, "The return", user, 2026-12-06: "go ahead with the hoist"; designed without reference images, "Design it, show me (Recommended)"): the chain it
// lowers a cart on, a strip of iron links hung from the tie beam, and the sling at its foot, an open hook with two short chains down to the cart's rim. The shed's iron, iron dark with
// steel on the upper left of what the light catches (GDD-ART-05), scenery nothing touches, so not outlined, like the trusses' dust.
import { ellipse, Grid, rect } from './raster.mjs';
import { paste, scaled, OUTLINE } from './enemies1/kit.mjs';
import { COLD_FLAME, COLD_FLAME_DEEP, STUD_TOP, STUDS, W3 } from './catorce.mjs';
import { drawCartFrames } from './rails.mjs';
import { SIERRA_PALETTE } from './sierra.mjs';

const MIST = W3.mist;
const STEEL = W3.steel;
const SHADE = W3.galleryBase;
const AMBER = W3.lampAmber;
const HAZE = SIERRA_PALETTE.skyHorizon;
const { timberLit: TIMBER_LIT, timber: TIMBER, timberDark: TIMBER_DARK, ironDark: IRON, peakLit: PEAK_LIT, ochreShade: OCHRE_SHADE, rockDeep: ROCK_DEEP, rust: RUST, galleryDeep: GALLERY_DEEP } = SIERRA_PALETTE;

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
  // The shed's floor and her phase 3's turn, appended under the tells' rows so those keep their cells: a wheel stop's two frames in a 16 x 8 cell (the
  // chock 8 wide in its middle), the pair of pale sleepers (two of 4 x 3 with 4 between), a brake shoe 7 x 3 in 8 x 4, a mote of dust and a grain of grit.
  { name: 'stop', n: 2, names: ['stop', 'stopBroken'], w: 16, h: 8 },
  { name: 'sleeper', n: 1, w: 12, h: 3 },
  { name: 'shoe', n: 1, w: 8, h: 4 },
  { name: 'mote', n: 2, w: 2, h: 2 },
  { name: 'grit', n: 1, w: 1, h: 2 },
  // A hit's polish, appended under those too: the impact star (16 x 16, one frame), the burst's plank pieces (6 x 3 cells: the two planks sit on the cell's
  // bottom, 6 x 2 and 5 x 3), a nail (1 x 3), the coal ring's three frames (24 x 6 cells, the ring growing from 12 x 3 to 24 x 6), a glass shard (2 x 2) and a
  // broken cart's two halves (16 x 16 each, the cart's frame cut in two).
  { name: 'star', n: 1, w: 16, h: 16 },
  { name: 'plank', n: 2, w: 6, h: 3 },
  { name: 'nail', n: 1, w: 1, h: 3 },
  { name: 'coal', n: 3, w: 24, h: 6 },
  { name: 'shard', n: 1, w: 2, h: 2 },
  { name: 'half', n: 2, names: ['halfL', 'halfR'], w: 16, h: 16 },
  // Her defeat's steam, appended under those: a puff each in its own row, 6 x 6, 8 x 8 and 10 x 10 game px, standing on the cell's bottom row.
  { name: 'steam0', n: 1, w: 6, h: 6 },
  { name: 'steam1', n: 1, w: 8, h: 8 },
  { name: 'steam2', n: 1, w: 10, h: 10 },
  // The carts' hoist, appended under those: the chain, 3 x 64 game px, a link face-on and one edge-on every `CATORCE_FX.hoist.link` px down from the top (the scene shows as much of it
  // as hangs between the tie beam and the hook), and the sling, 32 x 10: the hook at the top middle, two short chains from its foot to the cart's two top corners.
  { name: 'chain', n: 1, w: 3, h: 64 },
  { name: 'sling', n: 1, w: 32, h: 10 },
];
/** A family's frame names: `names` where it has its own, else the name, with the frame's index unless there is one. */
const namesOf = ({ name, n, names }) => names ?? (n === 1 ? [name] : Array.from({ length: n }, (_, i) => `${name}${i}`));
/** The frames' names, in the sheet's order (a test compares them with `src/ui/catorceLooks.ts`). */
export const FX_LOOKS = FAMILIES.flatMap(namesOf);

/** Each frame's cell in the sheet, game px: a row for each family. */
export const FX_FRAMES = (() => {
  const out = {};
  let y = 0;
  for (const family of FAMILIES) {
    namesOf(family).forEach((look, i) => (out[look] = { x: i * family.w, y, w: family.w, h: family.h }));
    y += family.h;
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

/**
 * A body of `rows` (every character but '.' is a pixel of it) shaded from the upper left, in `[light, base, dark]`: a pixel with nothing to its
 * right or under it is dark, else one with nothing to its left or over it is light (GDD-ART-05). The same rule as `body`, on whole pixels.
 */
function shaded(rows, [light, base, dark]) {
  const g = new Grid(rows[0].length, rows.length);
  const has = (x, y) => rows[y]?.[x] !== undefined && rows[y][x] !== '.';
  rows.forEach((row, y) => [...row].forEach((ch, x) => has(x, y) && g.set(x, y, !has(x + 1, y) || !has(x, y + 1) ? dark : !has(x - 1, y) || !has(x, y - 1) ? light : base)));
  return g;
}

/** A block as rows of characters: column `i` is painted from row `tops[i]` down to row `bottom` (inclusive). */
function columns(tops, bottom) {
  return Array.from({ length: bottom + 1 }, (_, y) => tops.map((t) => (y >= t ? '#' : '.')).join(''));
}

const TIMBER_SHADES = [TIMBER_LIT, TIMBER, TIMBER_DARK];

/** An iron strap down column `x` (steel, lit) and `x + 1` (iron dark) over the painted pixels of `g`, from row `y0`. */
function strap(g, x, y0 = 0) {
  for (let y = y0; y < g.height; y++) {
    if (g.get(x, y) !== null) g.set(x, y, STEEL);
    if (g.get(x + 1, y) !== null) g.set(x + 1, y, IRON);
  }
}

/**
 * The wheel stop, a squat timber chock 16 x 14 drawing px (8 x 7 game px), narrow at the top and wide at its foot: timber lit on its upper left edge,
 * timber dark along its right and under it, and an iron strap round its middle, steel on its lit side. Scenery, no outline.
 */
function chock() {
  const edges = [[4, 11], [4, 11], [3, 12], [3, 12], [3, 12], [2, 13], [2, 13], [2, 13], [1, 14], [1, 14], [1, 14], [0, 15], [0, 15], [0, 15]];
  const g = shaded(edges.map(([a, b]) => '.'.repeat(a) + '#'.repeat(b - a + 1) + '.'.repeat(15 - b)), TIMBER_SHADES);
  strap(g, 7);
  // A knot and two cracks of grain.
  g.set(5, 6, TIMBER_DARK);
  g.set(11, 4, TIMBER_DARK);
  g.set(11, 9, TIMBER_DARK);
  return g;
}

/**
 * The broken stop, the chock's two halves lying apart on the rail in the same 32 x 16 drawing px cell: the left one stands on its foot with its top
 * splintered, the right one has toppled and lies lower with its break facing the left, the strap torn in two, and a few splinters between and
 * beside them. Scenery, no outline.
 */
function brokenChock() {
  const g = new Grid(32, 16);
  const left = shaded(columns([10, 8, 8, 6, 7, 5, 8, 9, 10, 12], 15), TIMBER_SHADES);
  strap(left, 5, 6);
  paste(g, left, 2, 0);
  const right = shaded(columns([9, 8, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14], 15), TIMBER_SHADES);
  strap(right, 4, 11);
  paste(g, right, 19, 0);
  for (const [x, y, colour] of [[14, 14, TIMBER_LIT], [15, 15, TIMBER], [16, 15, TIMBER_DARK], [17, 14, TIMBER_LIT], [31, 15, TIMBER_DARK], [0, 15, TIMBER], [18, 12, TIMBER_LIT], [18, 13, TIMBER]]) g.set(x, y, colour);
  return g;
}

/** The pale sleepers of a drop spot, 24 x 6 drawing px: two like the rail's own (4 x 3 game px) 4 game px apart, mist white along the top and left, steel under. */
function sleepers() {
  const g = new Grid(24, 6);
  for (const x0 of [0, 16]) {
    for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) g.set(x0 + x, y, y < 2 || x === 0 ? MIST : STEEL);
  }
  return g;
}

/** A brake shoe, 14 x 6 drawing px (7 x 3 game px) on the bottom of an 8 x 4 cell: a curved iron block, its top hollowed to the wheel's rim, steel along its top and lit end. */
function shoe() {
  const g = new Grid(16, 8);
  const rows = columns([0, 0, 1, 2, 2, 3, 3, 3, 3, 2, 2, 1, 0, 0], 5);
  const has = (x, y) => rows[y]?.[x] === '#';
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && g.set(1 + x, 2 + y, !has(x, y - 1) || x === 0 ? STEEL : IRON)));
  return g;
}

/**
 * A mote of the trusses' dust, 4 x 4 drawing px (2 x 2 game px): a fleck of peak lit of three game px with the bottom right one clear; the second frame, as it
 * fades, two game px of it on a diagonal. No dark speck (it read as one of the shed wall's bolts), no outline.
 */
function mote(fading) {
  return fromRows(fading ? ['PP..', 'PP..', '..PP', '..PP'] : ['PPPP', 'PPPP', 'PP..', 'PP..'], { P: PEAK_LIT });
}

/**
 * The impact star, 32 x 32 drawing px (16 x 16 game px): a four-pointed star of mist white, its long points up, down, left and right and a short one on
 * each diagonal, shaded from the upper left (steel on the lower right edges), with a lamp amber core and a mist white glint in it. The flash a hit holds.
 */
function star() {
  const g = new Grid(32, 32);
  const shape = (x, y) => {
    const u = Math.abs(x - 16);
    const v = Math.abs(y - 16);
    const cross = (u <= 4.6 * (1 - v / 18) && v <= 16) || (v <= 4.6 * (1 - u / 18) && u <= 16);
    const diagonal = u + v <= 17 && Math.abs(u - v) <= 3.6 * (1 - (u + v) / 34);
    // (The cross and the diagonals cover the star's middle: no disc is needed there.)
    return cross || diagonal;
  };
  body(g, shape, [MIST, MIST, STEEL]);
  g.fill(ellipse(16, 16, 4.2, 4.2), AMBER);
  g.fill(ellipse(15, 15, 1.6, 1.6), MIST);
  return g;
}

/**
 * A plank of the burst, on the bottom of a 6 x 3 game px cell (12 x 6 drawing px). The first is a timber board 6 x 2 game px with both ends snapped on a
 * slant, lit on its top and left and dark under; the second a 5 x 3 piece of the cart's own wall, rust under a steel rim with its rock deep seam lower right.
 */
function plank(rust) {
  const g = new Grid(12, 6);
  const rows = rust ? ['.#########', '##########', '##########', '##########', '##########', '#########.'] : ['###########.', '############', '############', '.###########'];
  const part = shaded(rows, rust ? [STEEL, RUST, ROCK_DEEP] : TIMBER_SHADES);
  paste(g, part, rust ? 1 : 0, 6 - rows.length);
  if (!rust) g.set(9, 3, IRON);
  return g;
}

/** A nail of the burst, 2 x 6 drawing px (1 x 3 game px): a steel head over an iron shaft lit on its left. */
const nail = () => fromRows(['SS', 'SI', 'SI', 'SI', 'SI', '.I'], { S: STEEL, I: IRON });

/**
 * A ring of coal dust, `w` x `h` drawing px, flat: a hollow ellipse of gallery deep with iron dark along its lit upper left, so it stands off her roof's iron
 * and off the shed's stone alike. Like the smoke ring it fades by a checker (GDD-ART-05: a drawn-only effect), `fade` the share of its pixels taken.
 */
function coalRing(w, h, fade) {
  const g = new Grid(w, h);
  const outer = ellipse(w / 2, h / 2, w / 2, h / 2);
  const inner = ellipse(w / 2, h / 2, (w / 2) * 0.58, (h / 2) * 0.4);
  const band = (x, y) => outer(x, y) && !inner(x, y);
  fill(g, band, GALLERY_DEEP);
  fill(g, (x, y) => band(x, y) && (!band(x, y - 1) || !band(x - 1, y)) && x < w * 0.7 && y < h * 0.7, IRON);
  if (fade === 1) thin(g, (x, y) => x % 2 === 0 && y % 2 === 0);
  if (fade === 2) thin(g, (x, y) => (x + y) % 2 === 0);
  return g;
}

/**
 * A shard of her lamp's glass, 4 x 4 drawing px (2 x 2 game px): three of its four game px, the bottom right one clear, in the lamp's cold flame with the
 * mist white glint her lamps carry (`drawCatorce`), its lower end in the flame's deep shade.
 */
const shard = () => fromRows(['MMCC', 'MMCC', 'CD..', 'DD..'], { M: MIST, C: COLD_FLAME, D: COLD_FLAME_DEEP });

/** The dust the rolling cart raises on the rail, in game px (rails.mjs's `DUST.rolling0`), which a cart in the air does not carry. */
const cartRail = { dust: [[1, 11], [2, 10]] };

/**
 * The cart as a falling one is drawn (its last rolling look, `rolling0`: the bounce's low frame, `rolling1`, shows it a pixel lower), 64 x 32 drawing px: its
 * back layer under its front layer, as the scene draws them together, from the vagoneta's own outlined art (4 art px a game px, so each drawing px is the pixel
 * at every second art pixel), without the dust it raises on the rail (rails.mjs's `DUST.rolling0`, game px (1, 11) and (2, 10)): the rail is gone.
 */
export function cartWhole() {
  const frame = drawCartFrames().find((f) => f.look === 'rolling0');
  const g = new Grid(64, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) g.set(x, y, frame.front.get(2 * x, 2 * y) ?? frame.back.get(2 * x, 2 * y));
  for (const [x, y] of cartRail.dust) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (g.get(2 * x + i, 2 * y + j) === TIMBER_LIT) g.set(2 * x + i, 2 * y + j, null);
  return g;
}

/**
 * How many drawing px each row of the cut takes off the half's inner edge: the break is a jagged line, not a straight one, and the two halves' differ. Row
 * by row down the 32 rows of the cell; the cart's tub is rows 0 to 21 and its wheels end at row 23.
 */
export const CUT = {
  left: [1, 1, 2, 4, 3, 1, 0, 1, 3, 5, 4, 2, 1, 0, 2, 4, 3, 1, 1, 2, 0, 1, 0, 0],
  right: [2, 0, 1, 3, 5, 4, 2, 1, 0, 2, 3, 5, 3, 1, 0, 1, 3, 4, 2, 0, 1, 3, 1, 0],
};
/** The splinters each half keeps at its break: [row, length in drawing px] reaching out past the cut, timber lit on its top and timber under. */
export const SPLINTERS = { left: [[9, 4], [16, 2]], right: [[4, 4], [12, 2]] };

/**
 * One half of the cart, 32 x 32 drawing px (16 x 16 game px): the cart's left (`side` 0) or right half, the break a jagged line (`CUT`) with two splinters
 * of timber (`SPLINTERS`) reaching out of it, the break edge outlined like the rest of the cart (GDD-ART-05; an exception for a broken cart's halves,
 * user, 2026-12-02). Facing right, as the cart is drawn: the game mirrors them for a cart that rolled left.
 */
function half(side) {
  const whole = cartWhole();
  const cut = side === 0 ? CUT.left : CUT.right;
  const g = new Grid(32, 32);
  const gone = new Grid(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      // The half's own column x is the cart's column x (left) or 32 + x (right); the cut takes `cut[y]` columns off the inner edge.
      const keep = side === 0 ? x < 32 - (cut[y] ?? 0) : x >= (cut[y] ?? 0);
      const c = whole.get(side === 0 ? x : 32 + x, y);
      if (c === null) continue;
      if (keep) g.set(x, y, c);
      else gone.set(x, y, true);
    }
  }
  // The break edge: every pixel the cut left beside one it took is outline.
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      if (g.get(x, y) !== null && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => gone.get(x + dx, y + dy) === true)) g.set(x, y, OUTLINE);
    }
  }
  // The splinters: a run of timber out of the break, outlined above, below and at its tip.
  for (const [y, len] of side === 0 ? SPLINTERS.left : SPLINTERS.right) {
    const edge = side === 0 ? 31 - cut[y] : cut[y];
    const way = side === 0 ? 1 : -1;
    for (let k = 1; k <= len; k++) {
      const x = edge + way * k;
      g.set(x, y, k === 1 ? TIMBER_LIT : TIMBER);
      for (const dy of [-1, 1]) if (g.get(x, y + dy) === null) g.set(x, y + dy, OUTLINE);
    }
    g.set(edge + way * (len + 1), y, OUTLINE);
  }
  return g;
}

/**
 * A puff of her valve's steam, `size` drawing px across and standing on its bottom row: a round cloud of three lobes, mist white, steel along its lower right edge (light from the
 * upper left, as `body` paints). `fade`: the checker of a drawn-only effect, half its pixels taken.
 */
function steam(size, fade) {
  const g = new Grid(size, size);
  const s = size;
  const lobes = [[s * 0.5, s * 0.52, s * 0.48], [s * 0.3, s * 0.7, s * 0.3], [s * 0.7, s * 0.72, s * 0.28]];
  body(g, (x, y) => lobes.some(([cx, cy, r]) => ellipse(cx, cy, r, r)(x, y)), [MIST, MIST, STEEL]);
  if (fade) thin(g, (x, y) => (x + y) % 2 === 0);
  return g;
}

/**
 * The hoist's chain, 6 x 128 drawing px (3 x 64 game px): from the top a link face-on (an oval ring 6 x 4 drawing px, 3 x 2 game px, its middle clear, a steel pixel at its
 * upper left) and then one edge-on (a bar 2 x 4 drawing px in the middle column), 8 drawing px (`CATORCE_FX.hoist.link`, 4 game px) to the period, so the strip has no gap and a chain
 * cut from the top always starts with a link face-on.
 */
function chain() {
  const link = ['.SIII.', 'II..II', 'II..II', '.IIII.', '..II..', '..II..', '..II..', '..II..'];
  return fromRows(Array.from({ length: 16 }, () => link).flat(), { S: STEEL, I: IRON });
}

/**
 * The hoist's sling, 64 x 20 drawing px (32 x 10 game px): an open hook 8 x 10 drawing px (4 x 5 game px) at the top middle, columns 28 to 35, its eye (a ring with its middle clear) on
 * the top row to meet the chain, its shank down to a bowl that curves up on the right; from its two feet (columns 29 and 30, 33 and 34 of row 9) a chain runs out and down to each side,
 * 2 drawing px thick, in four dashes of 7 columns that step down 2 rows each, a steel pixel at the upper left of each dash, and drops the last 2 rows (a game px) at the cell's bottom
 * corners, game columns 1 and 30 (the rim's ends on the vagoneta, measured in `catorce-fx.test.mjs`). Iron dark and steel, the light from the upper left.
 */
function sling() {
  const g = fromRows(['..SSII..', '.SI..II.', '.SI..II.', '..IIII..', '...II...', '...II...', '...II...', '..IIII..', '.SI..II.', '.II..II.', ...Array(10).fill('')].map((row) => (row === '' ? '.'.repeat(64) : '.'.repeat(28) + row + '.'.repeat(28))), { S: STEEL, I: IRON });
  for (let dash = 0; dash < 4; dash++) {
    // The left chain's dash, from the hook's left foot (column 29) out: 7 columns, its upper left steel; the right chain is its mirror, its steel at the dash's left end too.
    const x0 = 29 - 7 * dash - 6;
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 7; i++) {
        g.set(x0 + i, 10 + 2 * dash + row, row === 0 && i === 0 ? STEEL : IRON);
        g.set(63 - (x0 + i), 10 + 2 * dash + row, row === 0 && i === 6 ? STEEL : IRON);
      }
    }
  }
  for (const x of [2, 3, 60, 61]) for (const y of [18, 19]) g.set(x, y, IRON);
  return g;
}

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
    case 'stop': return inCell(chock(), 32, 16, true);
    case 'stopBroken': return brokenChock();
    case 'sleeper': return sleepers();
    case 'shoe': return shoe();
    case 'mote0': return mote(false);
    case 'mote1': return mote(true);
    case 'grit': return fromRows(['SS', 'SS', 'KK', 'KK'], { S: OCHRE_SHADE, K: ROCK_DEEP });
    case 'star': return star();
    case 'plank0': return plank(false);
    case 'plank1': return plank(true);
    case 'nail': return nail();
    case 'coal0': return inCell(coalRing(24, 6, 0), 48, 12, true);
    case 'coal1': return inCell(coalRing(36, 10, 1), 48, 12, true);
    case 'coal2': return inCell(coalRing(48, 12, 2), 48, 12, true);
    case 'shard': return shard();
    case 'halfL': return half(0);
    case 'halfR': return half(1);
    case 'steam0': return steam(12, false);
    case 'steam1': return steam(16, false);
    case 'steam2': return steam(20, true);
    case 'chain': return chain();
    case 'sling': return sling();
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
