// World 3's (Sierra) art for 3-3 Las Cumbres, the heights set (GDD-ART-06, GDD-WLD-18): far-cumbres.png (the sierra seen from above:
// four ridges one behind the other, each paler than the one in front, mist in the valleys between them), mid-cumbres.png (the near crags
// and the tops of pines, and far off a small timber trestle between two crags) and cloud-3.png (the low bank of cloud). Drawn in code
// beside the canyon's (`sierra.mjs`), the mine's and the shed's in the same 24 colours, light from the upper left, whole game pixels
// (4 x 4 art pixels), no outline ("Design it, show me", user, 2026-11-10). The sky, the ground and the decor are the canyon's.
import { Cells, noise } from './cells.mjs';
import { FAR, MID, pine, SIERRA_PALETTE } from './sierra.mjs';

const {
  skyHorizon: SKY_HORIZON, mistWhite: MIST, peakLit: PEAK_LIT, peakBase: PEAK, peakShade: PEAK_SHADE, pineDeep: PINE_DEEP, timberDark: TIMBER_DARK,
} = SIERRA_PALETTE;

/** The flat foot below the far band: peak shade, hazier than the canyon's pine deep, so the heights read as higher (GDD-ART-06). */
export const CUMBRES_FOOT = PEAK_SHADE;

// ---------------------------------------------------------------------------------------------------- far: four ridges

/**
 * The four ridges back to front (screen game y of their crests, each band lower than the one behind it): the back one peak lit in a
 * checker with sky horizon, then peak lit, peak base and peak shade, each paler than the one in front. A crest runs straight between its
 * `points` [x, y] (peaks and saddles, wrapping from the last to the first at x 480), so it has sharp tips and straight flanks; the front two
 * rise and fall over their whole band, in steeper flanks than the back two.
 */
export const RIDGES = [
  {
    colour: PEAK_LIT, checker: SKY_HORIZON, crest: [120, 130],
    points: [[0, 126], [12, 122], [22, 125], [36, 120], [46, 124], [58, 130], [84, 124], [94, 121], [110, 129], [120, 127], [134, 130], [158, 123],
      [168, 120], [182, 128], [194, 126], [208, 130], [236, 123], [250, 121], [262, 127], [276, 130], [294, 126], [304, 121], [316, 120],
      [330, 128], [346, 130], [370, 124], [382, 121], [398, 129], [410, 126], [424, 130], [442, 122], [456, 120], [468, 125]],
  },
  {
    colour: PEAK_LIT, crest: [131, 142],
    points: [[0, 138], [14, 133], [24, 137], [40, 131], [50, 135], [64, 142], [90, 136], [100, 133], [116, 141], [128, 139], [142, 142], [166, 134],
      [176, 131], [190, 140], [202, 138], [216, 142], [244, 135], [258, 132], [270, 139], [284, 142], [302, 138], [312, 133], [324, 131],
      [338, 140], [354, 142], [378, 136], [390, 132], [406, 141], [418, 138], [432, 142], [450, 134], [464, 132]],
  },
  {
    colour: PEAK, crest: [143, 156],
    points: [[0, 152], [18, 146], [30, 150], [44, 143], [52, 148], [66, 156], [92, 150], [104, 145], [120, 154], [132, 152], [144, 156], [168, 148],
      [180, 143], [196, 153], [204, 150], [218, 156], [246, 149], [262, 144], [272, 150], [286, 156], [304, 152], [316, 145], [326, 143],
      [340, 152], [356, 156], [380, 150], [392, 144], [408, 153], [420, 150], [434, 156], [452, 148], [466, 145]],
  },
  {
    colour: PEAK_SHADE, crest: [157, 170],
    points: [[0, 167], [22, 160], [34, 164], [46, 157], [58, 166], [66, 164], [78, 170], [104, 162], [112, 164], [126, 158], [134, 160], [140, 168],
      [162, 170], [184, 161], [200, 157], [214, 165], [226, 163], [240, 170], [262, 164], [270, 158], [284, 166], [296, 164], [310, 170],
      [336, 162], [352, 157], [360, 162], [368, 159], [382, 168], [400, 170], [420, 163], [428, 158], [440, 166], [452, 164], [464, 168]],
  },
];

/** The row of a line through `points` (x ascending, wrapping at 480) at column x, rounded; the line's rows between two points are straight. */
function lineAt(points, x) {
  const n = points.length;
  let i = n - 1;
  for (let k = 0; k < n; k++) if (points[k][0] <= x) i = k;
  const [x0, y0] = points[i];
  const [x1, y1] = i + 1 < n ? points[i + 1] : [points[0][0] + 480, points[0][1]];
  return Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
}

/** Each ridge's crest row at every column. */
const CRESTS = RIDGES.map(({ points }) => Array.from({ length: 480 }, (_, x) => lineAt(points, x)));

/** Ridge `k`'s crest row (screen game y) at column `x` of the strip. */
export const ridgeCrest = (k, x) => CRESTS[k][((x % 480) + 480) % 480];

/** The mist's depth: the rows directly above the next ridge's crest, over the ridge behind it. */
const MIST_ROWS = 3;

/**
 * The far band's cells, 480 x 116 (screen game y 84 to 200): each ridge fills from its crest to the strip's bottom, the nearer over the
 * farther; before the next is drawn, mist lies over the 3 rows above its crest, a checker of the ridge's colour and the next paler one
 * (the sky's horizon colour over the back ridge and the peak lit one, peak lit over peak base). The front ridge, peak shade, runs to the
 * bottom row and meets the flat foot without a line; above the back ridge the sky shows.
 */
function farCells() {
  const { top, w, h } = FAR;
  const c = new Cells(w, h);
  RIDGES.forEach(({ colour, checker }, k) => {
    for (let x = 0; x < w; x++) {
      for (let y = ridgeCrest(k, x); y < top + h; y++) c.set(x, y - top, (x + y) % 2 === 0 ? colour : (checker ?? colour));
    }
    if (k === RIDGES.length - 1) return;
    const paler = k === 2 ? PEAK_LIT : SKY_HORIZON;
    for (let x = 0; x < w; x++) {
      const next = ridgeCrest(k + 1, x);
      for (let y = Math.max(ridgeCrest(k, x), next - MIST_ROWS); y < next; y++) c.set(x, y - top, k === 0 || (x + y) % 2 === 0 ? paler : colour);
    }
  });
  return c;
}

/** The far band, 1920 x 464 art px: a tileSprite at 0.3, repeating every 480 game px. */
export function drawFarCumbres() {
  return farCells().scaled();
}

// ---------------------------------------------------------------------------------------------------- mid: crags, pine tops, a trestle

/**
 * The near crags, each a line of [x, y] points (screen game px, x ascending) round its outline from foot to foot: pointed and notched
 * tops, twin tops, shoulders and ledges (level runs), vertical steps, some leaning, overlapping one another. None lies near the strip's
 * seam. The two at x 256 to 300 and 332 to 382 have level shoulders at y 179 where the trestle's two ends are seated.
 */
const CRAGS = [
  [[14, 199], [19, 188], [25, 188], [26, 181], [29, 177], [31, 182], [34, 182], [35, 176], [37, 176], [40, 184], [45, 184], [47, 190], [53, 191], [57, 199]],
  [[58, 199], [62, 192], [70, 192], [71, 184], [78, 184], [79, 174], [86, 166], [89, 163], [91, 164], [92, 170], [96, 170], [97, 177], [103, 177], [104, 186], [109, 190], [112, 199]],
  [[100, 199], [106, 188], [112, 181], [114, 176], [117, 180], [119, 174], [122, 175], [124, 182], [130, 182], [132, 189], [136, 196], [140, 199]],
  [[136, 199], [140, 190], [146, 190], [147, 181], [152, 181], [153, 172], [158, 166], [160, 161], [163, 161], [165, 168], [168, 168], [169, 175], [175, 175], [176, 184], [182, 186], [186, 193], [190, 199]],
  [[174, 199], [180, 188], [184, 180], [187, 171], [189, 180], [193, 185], [199, 199]],
  [[202, 199], [206, 194], [214, 194], [215, 187], [224, 187], [225, 181], [232, 181], [234, 176], [238, 178], [240, 185], [246, 190], [251, 199]],
  [[256, 199], [261, 189], [267, 189], [268, 180], [270, 171], [273, 166], [276, 170], [277, 179], [300, 179], [300, 199]],
  [[332, 199], [332, 179], [345, 179], [346, 171], [349, 167], [352, 169], [354, 163], [357, 162], [360, 168], [362, 176], [367, 176], [368, 184], [374, 185], [378, 193], [382, 199]],
  [[382, 199], [388, 189], [394, 189], [395, 182], [401, 180], [402, 172], [405, 168], [407, 171], [409, 170], [412, 176], [416, 176], [418, 184], [424, 188], [430, 199]],
  [[424, 199], [428, 192], [433, 186], [434, 178], [437, 176], [439, 183], [441, 177], [444, 174], [446, 180], [450, 190], [455, 199]],
  [[452, 199], [456, 190], [462, 188], [463, 181], [466, 178], [468, 185], [470, 199]],
];
/** The ground between the crags, rising and falling between y 190 and 199: the crags' feet and the pines stand on it. */
const GROUND = [[0, 196], [40, 192], [70, 197], [110, 190], [150, 198], [190, 193], [230, 199], [270, 191], [310, 197], [350, 192], [400, 199], [440, 194], [480, 196]];
/** The trestle's box in screen game px, x1 and y1 not included: a rail, stanchions and a 2 px deck over the gap between the two shoulders, bents hanging in it. */
export const TRESTLE = { x0: 297, x1: 337, y0: 175, y1: 189 };
/** The bents' posts, 9 px apart, in the gap between the shoulders (x 301 to 331). */
const POSTS = [303, 312, 321, 330];

/** Writes `line` (points, x ascending) into `tops`: the least row at each column it covers; a vertical step takes its upper end. */
function outline(tops, line) {
  for (let k = 0; k + 1 < line.length; k++) {
    const [x0, y0] = line[k], [x1, y1] = line[k + 1];
    for (let x = x0; x <= x1; x++) tops[x] = Math.min(tops[x], x1 === x0 ? Math.min(y0, y1) : Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)));
  }
}

/** The runs of a line that are level and at least `len` long, as [x0, x1, y]. */
const ledges = (line, len) => line.slice(1).map(([x1, y1], k) => [line[k][0], x1, y1, line[k][1]]).filter(([x0, x1, y, y0]) => y === y0 && x1 - x0 >= len).map(([x0, x1, y]) => [x0, x1, y]);

/** The mid band's cells, 480 x 76 (screen game y 148 to 224). */
function midCells() {
  const { top, w, h } = MID;
  const c = new Cells(w, h);
  const set = (x, y, colour) => c.set(x, y - top, colour);
  const tops = Array(w).fill(Infinity);
  outline(tops, GROUND);
  for (const line of CRAGS) outline(tops, line);
  const at = (x) => tops[((x % w) + w) % w];
  // Whether light from the upper left (a ray rising 4 rows in 5 columns) is stopped on its way to (x, y) by a crag to the left.
  const shadowed = (x, y) => Array.from({ length: 18 }, (_, j) => j + 1).some((j) => at(x - j) <= y - Math.round(j * 0.8));
  for (let x = 0; x < w; x++) {
    for (let y = tops[x]; y < top + h; y++) {
      // The body in peak shade; a rim of peak base on the faces and tops that look to the upper left, pine deep where a crag to the left
      // shades the face (a band along the outline, following it) and in the low clefts.
      let colour = PEAK_SHADE;
      if (y - tops[x] < 7 && shadowed(x, y)) colour = PINE_DEEP;
      else if (tops[x] >= 190 && y - tops[x] < 2 + (noise(x, 71) < 0.5 ? 1 : 0)) colour = PINE_DEEP;
      else if (y < at(x - 1) || y === tops[x]) colour = PEAK;
      set(x, y, colour);
    }
  }
  // Strata: short dashes along the bedding, 3 to 8 px long, under each ledge and a few more on the faces, peak base on the lit side of a
  // crag (left of its summit) and pine deep on the shaded side.
  CRAGS.forEach((line, i) => {
    const dashes = ledges(line, 5).map(([x0, x1, y]) => [x0 + 1, y + 2, Math.min(x1 - x0 - 1, 3 + Math.floor(noise(x0, i) * 6))]);
    const xs = line.map(([x]) => x);
    for (let k = 0; k < 5; k++) {
      const x = xs[0] + 2 + Math.floor(noise(i, 90 + k) * (xs.at(-1) - xs[0] - 12));
      dashes.push([x, at(x) + 4 + Math.floor(noise(i, 100 + k) * Math.max(1, 212 - at(x) - 4)), 3 + Math.floor(noise(i, 110 + k) * 6)]);
    }
    const summit = line.reduce((best, p) => (p[1] < best[1] ? p : best))[0];
    for (const [x, y, len] of dashes) {
      for (let d = 0; d < len; d++) set(x + d, y, x + d > summit ? PINE_DEEP : PEAK);
    }
  });
  // The tops of pines standing close in front of the crags' feet, in the clefts and on the low ledges: pointed tips and a few tiers of
  // boughs, their tips between y 188 and 208.
  for (let x = 9; x < w - 8; x += 6 + Math.floor(noise(x, 53) * 6)) {
    const tip = at(x) >= 190 ? Math.max(188, at(x) - 2 - Math.floor(noise(x, 59) * 3)) : 190 + Math.floor(noise(x, 59) * 13);
    const rows = 6 + Math.floor(noise(x, 61) * 3);
    pine(c, x, tip + rows + 1, rows + 1, top);
  }
  for (const line of CRAGS) for (const [x0, x1, y] of ledges(line, 6)) if (y >= 191) pine(c, (x0 + x1) >> 1, y, y - 188, top);
  // The trestle far off: its rail and stanchions, its 2 px deck on the two shoulders, four bents under it, each a post and an X brace to the next.
  const { x0, x1, y0, y1 } = TRESTLE;
  for (let x = x0; x < x1; x++) {
    set(x, y0, TIMBER_DARK);
    set(x, y0 + 2, TIMBER_DARK);
    set(x, y0 + 3, TIMBER_DARK);
    if ((x - x0) % 5 === 2) set(x, y0 + 1, TIMBER_DARK);
  }
  for (const x of POSTS) for (let y = y0 + 4; y < y1; y++) set(x, y, TIMBER_DARK);
  for (let k = 0; k + 1 < POSTS.length; k++) {
    const [a, b] = [POSTS[k], POSTS[k + 1]];
    const n = y1 - y0 - 5;
    for (let i = 0; i <= n; i++) {
      const dx = Math.round(((b - a) * i) / n);
      set(a + dx, y0 + 4 + i, TIMBER_DARK);
      set(b - dx, y0 + 4 + i, TIMBER_DARK);
    }
  }
  // The foot: the last four rows are peak shade, as the flat foot below the strip. The crags' body above is peak shade too, so where 3-1's
  // strip goes into its foot through a checker this one is flat already.
  for (let y = h - 4; y < h; y++) for (let x = 0; x < w; x++) c.set(x, y, PEAK_SHADE);
  return c;
}

/** The mid band, 1920 x 304 art px: a tileSprite at 0.5, repeating every 480 game px. */
export function drawMidCumbres() {
  return midCells().scaled();
}

// ---------------------------------------------------------------------------------------------------- clouds: the low bank

/** The low bank's centre column, flat base row and flat puffs [dx, dy, rx, ry] from the centre and the base, in game px. */
const BANK = { cx: 200, base: 106, puffs: [[-30, -2, 22, 3], [-6, -5, 26, 5], [22, -4, 24, 4], [0, -1, 48, 2]] };

/** The bank's picture and its box in the cloud layer (screen game px at no scroll). */
function bankParts() {
  const { cx, base, puffs } = BANK;
  const c = new Cells(480, 120);
  const inside = (x, y) => y < base && puffs.some(([dx, dy, rx, ry]) => ((x + 0.5 - cx - dx) / rx) ** 2 + ((y + 0.5 - base - dy) / ry) ** 2 <= 1);
  let x0 = 480, y0 = 120, x1 = -1, y1 = -1;
  for (let y = 0; y < 120; y++) {
    for (let x = 0; x < 480; x++) {
      if (!inside(x, y)) continue;
      // Mist white on top, the sky's horizon colour on the flat underside and the lower right (light from the upper left): sky middle, the
      // streaks' underside, would vanish on the sky's middle band the bank lies on. The flat base row is a rim, nothing lies below it.
      const rim = !inside(x + 2, y + 1) || !inside(x + 1, y + 1);
      c.set(x, y, rim && y >= base - 4 ? SKY_HORIZON : MIST);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return { box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, cells: c.crop(x0, y0, x1 - x0 + 1, y1 - y0 + 1) };
}
const BANK_PARTS = bankParts();

/** Where the bank's picture sits in the cloud layer (screen game px at no scroll): its top left and size. */
export const CUMBRES_BANK = BANK_PARTS.box;

/** The bank's picture, in whole game pixels. */
export function drawBankImage() {
  return BANK_PARTS.cells.scaled();
}
