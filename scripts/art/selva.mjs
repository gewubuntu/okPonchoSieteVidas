// World 4's (Selva) art for 4-1 Las Ruinas (GDD-ART-06): "La Ciudad Tragada", the city the forest swallowed (user, 2026-12-11: "Ciudad +
// fixes (Recommended)"). What Poncho stands on is warm limestone masonry under a moss carpet, its courses showing at every edge, so a wall
// reads as a built wall; what he cannot touch is the forest, cool jade and near-black jade in the middle distance, rim-lit in amber, and
// far off an invented ruin, lopsided and overgrown, small ruins and a broken causeway in rose haze, under a dusky rose and amber sky with a
// low sun. No lit flat top anywhere in the far or mid band (it would read as a ledge), rainforest crowns domed of rounded clumps.
// Whole game pixels (4 x 4 art px) but for the sky's dither strips and the sun's glow, light from the upper left (GDD-ART-05).
import { Cells, curve, leaf, noise, S, shade, stamp, wrapDelta } from './cells.mjs';
import { ellipse, Grid, or } from './raster.mjs';
import { tileSheet } from './sierra.mjs';
import { SLOPE_ORDER, slopeTopRow } from './slopes.mjs';

/** The 24 colours, by role, in the GDD's order. The last three are reserved for the enemies and Balam, drawn with their builds. */
export const SELVA_PALETTE = {
  skyTop: '#936069', // dusky rose: sky y 0-60 behind the HUD; the far front canopy; shade on the near far ruin
  skyMid: '#DE8448', // amber: sky y 60-110; rim light on the mid layer; cloud undersides (never on the ground: dE 12 from his fur shade)
  skyHorizon: '#FCCC90', // pale apricot: sky below 110, the camera's background; haze at the far ruins' feet; arches seen through
  sunlight: '#FFEDB4', // the sun, cloud tops, rising petals, water glints, the hazard pale edge
  hazeLit: '#F3BA9C', // the small far ruins, lit faces of the near one, the back canopy's light
  haze: '#B18D8A', // the near far ruin, the back canopy
  jade: '#24544E', // the forest in the middle distance: ceibas, undergrowth; river deep
  jadeDeep: '#123030', // forest shade, the mid layer's ruins, the right wall face's deep corners
  abyss: '#182427', // the foot: the forest floor far below, a pit's dark; joints of the mid ruins
  stoneLit: '#EAD899', // sunlit stone: cap stones, block edges facing the light
  stone: '#C6AB84', // the masonry, the base colour of everything he stands on
  stoneShade: '#84757B', // mortar joints, stone in shade, the walls' shaded faces (never in the mid layer)
  mossLit: '#C6C65D', // sunlit moss: the walk line, leaf highlights
  moss: '#789642', // the moss carpet, leaves (the liana later)
  mossDeep: '#486639', // moss and leaves in shade
  terra: '#AB5148', // heliconia bracts (stucco and petals later)
  terraShade: '#753C36', // stucco and bracts in shade
  bark: '#694E3F', // roots, palm and tree trunks
  barkLit: '#90877B', // lit bark
  water: '#3C8193', // reserved: the river (4-2), drawn with its place
  gold: '#F6BD24', // heliconia tips (petals later)
  reserve1: '#C77E9C', // reserved: orchid / frog feet / Balam's inlay (drawn with their builds)
  reserve2: '#543030', // reserved: Balam's deepest stone, the monkey's dark fur (oxblood dark, L 24)
  reserve3: '#D8D8B7', // reserved: the gar's belly, Balam's eyes (pale lichen bone, L 86)
};
export const OUTLINE = '#070509';
const P = SELVA_PALETTE;
const WIDTH = 480 * S, HEIGHT = 270 * S;
const wrapSet = (c, x, y, colour) => c.set(((x % c.w) + c.w) % c.w, y, colour);
const fromRows = (rows, legend) => {
  const c = new Cells(rows[0].length, rows.length);
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { if (!(ch in legend)) throw new Error(`no ${ch}`); c.set(x, y, legend[ch]); } }));
  return c;
};
const INK = {
  L: P.stoneLit, S: P.stone, s: P.stoneShade, J: P.jadeDeep, j: P.jade, M: P.mossLit, m: P.moss, d: P.mossDeep, T: P.terra, t: P.terraShade,
  B: P.barkLit, b: P.bark, G: P.gold, W: P.sunlight, w: P.water,
};

// ------------------------------------------------------------------------------------------------ sky, sun, clouds

export const SKY_ENDS = [240, 440];
export const STRIP = 2;
const BANDS = [P.skyTop, P.skyMid, P.skyHorizon];
/**
 * The dither strips between the sky's bands (GDD-ART-05: a dither only in skies): two strips of 1920 x 2 art pixels one above the other
 * (frame n sits at the end of band n), a checker of 2 pixel cells in the two colours either side of the border.
 */
export function drawSkyStrips() {
  const g = new Grid(WIDTH, STRIP * SKY_ENDS.length);
  SKY_ENDS.forEach((_, i) => {
    for (let y = 0; y < STRIP; y++) for (let x = 0; x < WIDTH; x++) g.set(x, i * STRIP + y, Math.floor(x / 2) % 2 === 0 ? BANDS[i] : BANDS[i + 1]);
  });
  return g;
}

/** The whole sky as the game puts it together (the flat bands with the strips at their ends), for the art tests. */
export function drawSky() {
  const g = new Grid(WIDTH, HEIGHT);
  for (let y = 0; y < HEIGHT; y++) { const band = SKY_ENDS.filter((e) => y >= e).length; for (let x = 0; x < WIDTH; x++) g.set(x, y, BANDS[band]); }
  SKY_ENDS.forEach((end, i) => { for (let y = end - STRIP; y < end; y++) for (let x = 0; x < WIDTH; x++) g.set(x, y, Math.floor(x / 2) % 2 === 0 ? BANDS[i] : BANDS[i + 1]); });
  return g;
}

/** The low evening sun, fixed with the sky, on the left where the light comes from; the far band scrolls across its lower edge. */
export const SUN = { x: 80, y: 90, half: 13 };
export function drawSun() {
  const n = SUN.half * 2, c = new Cells(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x + 0.5 - SUN.half, y + 0.5 - SUN.half);
    if (d <= 9.6) c.set(x, y, P.sunlight);
    else if (d <= 11.4) c.set(x, y, P.skyHorizon);
    // a broken outer ring, every other cell: the glow on the amber band, as a checker (the sky may dither)
    else if (d <= 12.9 && (x + y) % 2 === 0) c.set(x, y, P.skyHorizon);
  }
  return c.scaled();
}

const CLOUD_LAYER_H = 72;
/** Long thin streaks lit gold on top, amber underneath, on the dusky top band (x 100-400, y 20-58). */
const CLOUDS = [
  { cx: 172, base: 34, puffs: [[-14, -2, 12, 2], [2, -3, 13, 3], [16, -2, 10, 2], [0, -1, 30, 1.6]] },
  { cx: 262, base: 52, puffs: [[-8, -2, 9, 2], [5, -2, 10, 2], [0, -1, 20, 1.5]] },
  { cx: 344, base: 28, puffs: [[-18, -3, 13, 3], [0, -4, 14, 4], [16, -2, 12, 2], [-2, -1, 34, 1.6]] },
];
function cloudParts() {
  return CLOUDS.map(({ cx, base, puffs }) => {
    const c = new Cells(480, CLOUD_LAYER_H);
    const inside = (x, y) => y < base && puffs.some(([dx, dy, rx, ry]) => ((x + 0.5 - cx - dx) / rx) ** 2 + ((y + 0.5 - base - dy) / ry) ** 2 <= 1);
    let x0 = 480, y0 = CLOUD_LAYER_H, x1 = -1, y1 = -1;
    for (let y = 0; y < CLOUD_LAYER_H; y++) for (let x = 0; x < 480; x++) {
      if (!inside(x, y)) continue;
      const rim = !inside(x + 2, y + 1) || !inside(x + 1, y + 1);
      c.set(x, y, y >= base - 1 || (rim && y >= base - 3) ? P.skyMid : P.sunlight);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    return { x: x0, y: y0, cells: c.crop(x0, y0, x1 - x0 + 1, y1 - y0 + 1) };
  });
}
const PARTS = cloudParts();
export const CLOUD_BOXES = PARTS.map(({ x, y, cells }) => ({ x, y, w: cells.w, h: cells.h }));
export const drawCloudImages = () => PARTS.map(({ cells }) => cells.scaled());

// ------------------------------------------------------------------------------------------------ far: the city in the haze

export const FAR = { top: 84, w: 480, h: 116 };
export const FOOT_COLOUR = P.abyss;

/**
 * A ruin of stacked terraces, drawn in haze, invented (no real site): `tiers` from the bottom up, each [left x, right x, height]. No
 * terrace's top is lit (GDD-ART-06, World 4: no lit flat top in the backdrop, where it would read as a ledge); its left end faces the
 * light, its right end and the row where it sits on the terrace below are in shade. `cut(x, y)` takes a cell away (a collapse).
 */
function tiers(c, baseY, list, look, cut = () => false) {
  const set = (x, y, col) => wrapSet(c, x, y - FAR.top, col);
  let y1 = baseY;
  for (const [l, r, th] of list) {
    const y0 = y1 - th;
    for (let y = y0; y < y1; y++) {
      for (let x = l; x <= r; x++) {
        if (cut(x, y)) continue;
        let col = look.body;
        if (x <= l + 1) col = look.lit;
        else if (x === r || cut(x + 1, y)) col = look.shadeC;
        else if (y === y1 - 1) col = look.shadeC;
        // a stone fallen out of the face here and there
        else if (noise(x * 3 + y, l) < 0.015) col = look.shadeC;
        set(x, y, col);
      }
    }
    y1 = y0;
  }
  return y1;
}

/** Whether cell (x, y) of a shape (`inside`) takes rim light: only on its left side and at the left end of each step of its top, so no lit
 * edge ever runs flat, a ledge's look (GDD-ART-06, World 4). */
const rimmed = (inside, x, y) => !inside(x - 1, y) || (!inside(x, y - 1) && !inside(x - 1, y - 1) && inside(x + 1, y) && !inside(x - 1, y + 1));

/** A domed crown in the haze: a tree growing out of the ruins, lit on its upper left shoulder only. */
function hazeCrown(c, cx, cy, r, look) {
  const set = (x, y, col) => wrapSet(c, x, y - FAR.top, col);
  const inside = (x, y) => [[0, 0, 1], [-0.6, 0.35, 0.7], [0.6, 0.3, 0.7]].some(([dx, dy, k]) => ((x + 0.5 - cx - dx * r) / (r * k * 1.15)) ** 2 + ((y + 0.5 - cy - dy * r) / (r * k)) ** 2 <= 1);
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - 2 * r); x <= cx + 2 * r; x++) {
    if (!inside(x, y)) continue;
    let col = look.body;
    if (!inside(x, y + 1) || !inside(x + 1, y + 1)) col = look.shadeC;
    else if (x < cx && rimmed(inside, x, y)) col = look.lit;
    set(x, y, col);
  }
}

/** The far band: the great ruin at the city's end (where he is going), lopsided and overgrown, two smaller ruins and the causeway on its
 * arches, all standing out of a sea of canopy in the haze; the canopy's foot goes into the abyss through a checker. */
function farCells() {
  const { top, w, h } = FAR;
  const c = new Cells(w, h);
  const set = (x, y, col) => wrapSet(c, x, y - top, col);
  const farLook = { body: P.hazeLit, lit: P.skyHorizon, shadeC: P.haze };
  const nearLook = { body: P.haze, lit: P.hazeLit, shadeC: P.skyTop };
  // the farthest: two small ruins, pale. The first steps in unevenly, a narrow stair right of its middle; the second has lost its right side.
  const crownA = tiers(c, 166, [[110, 148, 6], [113, 146, 5], [118, 141, 7], [121, 137, 4]], farLook);
  for (let y = crownA; y < 166; y++) for (let x = 131; x <= 133; x++) set(x, y, y % 2 === 0 ? P.haze : P.hazeLit);
  hazeCrown(c, 125, crownA - 3, 4, farLook);
  tiers(c, 168, [[198, 234, 6], [201, 229, 6], [205, 226, 5], [209, 221, 6]], farLook, (x, y) => x > 226 - (168 - y) * 0.5);
  hazeCrown(c, 214, 144, 5, farLook);
  // the great ruin: six terraces of uneven height stepping in unevenly, its upper right corner fallen into a heap of rubble, a broken
  // stair off its middle, trees on its terraces and a low blank shrine left of its top, nothing like a real site (GDD-BOS-05)
  const collapse = (x, y) => x > 378 + (y - 131) * 0.75 + Math.floor(noise(y, 7) * 3);
  const crown = tiers(c, 176, [[312, 404, 9], [318, 397, 8], [325, 391, 11], [331, 379, 7], [337, 369, 10], [343, 361, 6]], nearLook, (x, y) => y < 159 && collapse(x, y));
  // the heap of fallen stones down its right side, a slope of haze with a few stones lit or in shade
  for (let y = 152; y < 176; y++) for (let x = 380; x <= 412; x++) {
    const edge = 392 + (y - 152) * 0.8 + Math.floor(noise(x, y + 3) * 2);
    if (x > edge || c.get(x, y - top) !== null) continue;
    set(x, y, noise(x, y) < 0.12 ? P.hazeLit : noise(x + 7, y) < 0.12 ? P.skyTop : P.haze);
  }
  // the shrine: a low plain block, no door, off the top's middle, its roof not lit
  for (let y = crown - 6; y < crown; y++) for (let x = 345; x <= 355; x++) set(x, y, x <= 346 ? P.hazeLit : x === 355 || y === crown - 1 ? P.skyTop : P.haze);
  // the stair: left of the middle, up to the third terrace, broken where a tree's roots took it
  for (let y = 159; y < 176; y++) for (let x = 328; x <= 334; x++) set(x, y, x === 334 ? P.skyTop : y % 2 === 0 ? P.skyTop : P.haze);
  for (let y = 159; y < 163; y++) for (let x = 328; x <= 334; x++) if (noise(x, y) < 0.5) set(x, y, P.haze);
  // trees on the terraces, roots hanging down the faces
  hazeCrown(c, 331, 151, 6, nearLook);
  hazeCrown(c, 371, 128, 5, nearLook);
  hazeCrown(c, 340, crown - 4, 4, nearLook);
  hazeCrown(c, 396, 150, 5, nearLook);
  for (const [x, y0, len] of [[327, 156, 9], [333, 157, 6], [366, 133, 7], [374, 133, 10], [393, 155, 8]]) for (let y = y0; y < y0 + len; y++) if (c.get(x, y - top) !== null) set(x + (y - y0 > len / 2 ? 1 : 0), y, P.skyTop);
  // the causeway on its arches, x 232 to 318, deck at y 150, broken at 268 to 279; its deck not lit, its piers lit on their left
  for (let x = 232; x <= 318; x++) {
    if (x >= 268 && x <= 279) continue;
    for (let y = 150; y < 172; y++) {
      const k = (x - 232) % 14; // a pier every 14 px, 4 wide; the arch opening between
      const open = k >= 4 && y >= 156 + Math.round(Math.abs(k - 8.5) * 0.4);
      let col = k === 0 || k === 1 ? P.hazeLit : P.haze;
      if (open) col = P.skyHorizon; // the haze seen through the arch
      set(x, y, col);
    }
  }
  for (const [x, y] of [[267, 151], [267, 152], [280, 151], [281, 152], [271, 168], [272, 167], [273, 168], [275, 168], [276, 167]]) set(x, y, P.haze);
  // the canopy: rounded crowns in rows, the back row in haze, the front row in dusky rose, lit only on their upper left shoulders
  const crowns = (y0, r, colBody, colLit, seed) => {
    const centres = [];
    for (let x = -6, i = 0; x < w + 6; i++) { const rr = r + Math.floor(noise(i, seed) * 4); centres.push([x, y0 + Math.floor(noise(i, seed + 1) * 5) - 2, rr]); x += rr + 3 + Math.floor(noise(i, seed + 2) * 5); }
    for (let x = 0; x < w; x++) {
      let best = Infinity, lit = false;
      for (const [cx, cy, rr] of centres) {
        const dx = wrapDelta(x, ((cx % w) + w) % w);
        if (Math.abs(dx) > rr) continue;
        const yy = cy - Math.round(Math.sqrt(rr * rr - dx * dx) * 0.7);
        if (yy < best) { best = yy; lit = dx < -rr * 0.3; }
      }
      if (best === Infinity) continue;
      for (let y = best; y < top + h; y++) set(x, y, lit && y <= best + 1 ? colLit : colBody);
    }
  };
  // haze at the ruins' feet: a checker of sky horizon into haze lit
  for (let x = 0; x < w; x++) for (let y = 156; y < top + h; y++) if (c.get(x, y - top) === null || y >= 164) {
    if (y >= 160 || (x + y) % 2 === 0) set(x, y, y >= 162 ? P.hazeLit : P.skyHorizon);
  }
  crowns(170, 8, P.haze, P.hazeLit, 7);
  crowns(184, 9, P.skyTop, P.haze, 13);
  // the foot: the last rows go into the abyss through a checker
  for (let y = h - 6; y < h; y++) for (let x = 0; x < w; x++) if (y >= h - 3 || (x + y) % 2 === 0) c.set(x, y, P.abyss);
  for (let x = 0; x < w; x++) { let seen = false; for (let y = 0; y < h; y++) { if (c.get(x, y) !== null) seen = true; else if (seen) c.set(x, y, P.hazeLit); } }
  return c;
}
export const drawFar = () => farCells().scaled();


// ------------------------------------------------------------------------------------------------ mid: rainforest trees, dark ruins

/** The mid band: screen y 92 to 224 (132 px, taller than the Sierra's so the crowns fit), scrolling at 0.5. */
export const MID = { top: 92, w: 480, h: 132 };

/** The lobes of a rainforest crown, [dx, dy, r] in crown half-widths: a dome of rounded clumps, never a flat top (GDD-ART-06, World 4). */
const LOBES = [[0, -0.3, 0.42], [-0.42, -0.12, 0.36], [0.4, -0.16, 0.38], [-0.78, 0.1, 0.26], [0.76, 0.06, 0.28], [-0.18, 0.08, 0.34], [0.22, 0.1, 0.32], [-0.55, 0.2, 0.24], [0.55, 0.22, 0.24]];

function midCells() {
  const { top, w, h } = MID;
  const c = new Cells(w, h);
  const set = (x, y, col) => wrapSet(c, x, y - top, col);
  const get = (x, y) => c.get(((x % w) + w) % w, y - top);
  const groundLine = (x) => Math.min(196, 193 + Math.round(Math.sin(x * 0.09) * 2 + noise(x >> 2, 5) * 3)); // every column filled from y 196 down
  // ---- rainforest trees: [trunk x, trunk half width, crown centre y, crown half width]. A tall straight trunk on buttress fins, bare up
  // to a domed crown of rounded clumps; deep shade under each clump, rim light in broken steps on the upper left.
  const TREES = [[66, 5, 124, 40], [304, 4, 128, 34], [440, 3, 138, 22]];
  for (const [tx, half, cy, cw] of TREES) {
    // each tree its own crown: the clumps mirrored for every other tree, nudged and sized by the noise, one clump hanging low at a side
    const flip = tx === 304 ? -1 : 1;
    const lobes = [...LOBES, [-1.0, 0.26, 0.2]].map(([dx, dy, r], i) => [tx + flip * (dx + (noise(i, tx + 5) - 0.5) * 0.12) * cw, cy + (dy + (noise(i, tx + 6) - 0.5) * 0.1) * cw, r * cw + noise(i, tx) * 0.06 * cw]);
    const inLobe = ([lx, ly, r], x, y) => ((x + 0.5 - lx) / (r * 1.2)) ** 2 + ((y + 0.5 - ly) / (r * 0.85)) ** 2 <= 1;
    const inCrown = (x, y) => lobes.some((l) => inLobe(l, x, y));
    const bottom = cy + 0.3 * cw;
    // the trunk and its buttresses, from under the crown to the foot
    for (let y = Math.round(cy); y < top + h; y++) {
      const flare = y > 196 ? Math.round(((y - 196) / 28) * 10) : 0;
      for (let dx = -half - flare; dx <= half + flare; dx++) {
        const edge = dx === -half - flare && (y < 196 || noise(y, tx) < 0.7) && noise(y >> 1, tx + 4) < 0.8;
        const right = dx >= half + flare - 1;
        const gap = flare > 3 && (dx === -half - 3 || dx === half + 3);
        set(tx + dx, y, edge ? P.skyMid : gap || right ? P.jadeDeep : P.jade);
      }
    }
    // limbs forking out under the crown
    for (const side of [-1, 1]) {
      for (let k = 0; k < cw * 0.55; k++) { const x = tx + side * (half + k), y = Math.round(bottom - k * 0.45); set(x, y, P.jadeDeep); if (k < cw * 0.3) set(x, y + 1, P.jadeDeep); }
    }
    // the clumps, the highest first: each lower clump stands in front of the ones above it, its lower right in deep shade, its upper left
    // rim-lit in broken steps, so the crown reads as heaped clumps of leaves
    for (const l of [...lobes].sort((a, b) => a[1] - b[1])) {
      const inside = (x, y) => inLobe(l, x, y);
      for (let y = Math.floor(l[1] - l[2]); y <= l[1] + l[2]; y++) for (let x = Math.floor(l[0] - l[2] * 1.3); x <= l[0] + l[2] * 1.3; x++) {
        if (!inside(x, y)) continue;
        let col = P.jade;
        if (!inside(x + 1, y + 2) || !inside(x + 2, y + 1) || !inCrown(x, y + 1)) col = P.jadeDeep;
        else if (rimmed(inside, x, y) && x < l[0] && noise(x, y) < 0.8) col = P.skyMid;
        set(x, y, col);
      }
    }
    // lianas: loops sagging between the limbs and strands hanging; thin, jade deep, no knot (scenery, never a grip)
    const L = (p0, p1, p2) => { for (const [x, y] of curve(p0, p1, p2)) if (y < 196) set(x, y, P.jadeDeep); };
    L([tx - cw * 0.7, bottom], [tx - cw * 0.45, bottom + 34], [tx - cw * 0.15, bottom + 1]);
    L([tx + cw * 0.2, bottom + 1], [tx + cw * 0.42, bottom + 26], [tx + cw * 0.62, bottom]);
    L([tx - cw * 0.85, bottom - 2], [tx - cw * 0.88, bottom + 20], [tx - cw * 0.8, bottom + 40]);
    L([tx + cw * 0.78, bottom - 2], [tx + cw * 0.82, bottom + 16], [tx + cw * 0.76, bottom + 30]);
  }
  // ---- the ruined wall, x 128 to 214: a dark silhouette in jade deep, its joints in the abyss, a corbelled door; its broken top hidden
  // under hanging leaves, so it never offers a ledge
  const wallTop = (x) => (x < 140 ? 168 + (140 - x) : x < 160 ? 158 : x < 176 ? 154 : x < 190 ? 150 : x < 200 ? 162 : 176 + (x - 200));
  for (let x = 128; x <= 214; x++) {
    const t = wallTop(x);
    for (let y = t; y < top + h; y++) {
      let col = P.jadeDeep;
      if (x === 128 && noise(y >> 1, 3) < 0.75) col = P.skyMid;
      const yy = (y - 150) % 12, course = Math.floor((y - 150) / 12) * 2 + (yy >= 8 ? 1 : 0);
      if (yy === 7 || yy === 11) col = P.abyss;
      else if ((x + course * 9) % (yy < 7 ? 17 : 11) === 0) col = P.abyss;
      const dx = x - 168, step = Math.floor((y - 172) / 4);
      if (y >= 172 && Math.abs(dx) <= 3 + Math.min(4, step + 1)) col = P.abyss;
      if (y >= 168 && y < 172 && Math.abs(dx) <= 2) col = P.abyss;
      set(x, y, col);
    }
  }
  // leaves hanging over the wall's top: rounded clumps along it, and curtains of them down its face in places
  const clumps = [];
  for (let x = 126, i = 0; x <= 216; i++) { const r = 3 + Math.floor(noise(i, 61) * 3); clumps.push([x, wallTop(Math.min(214, Math.max(128, x))) - 1 + Math.floor(noise(i, 62) * 2), r]); x += r + 1 + Math.floor(noise(i, 63) * 3); }
  for (const [x0, len] of [[136, 14], [158, 9], [181, 18], [204, 11]]) for (let k = 0; k < len; k += 3) clumps.push([x0 + Math.round(Math.sin(k) * 1.5), wallTop(x0) + 2 + k, 2.4 - k / (len * 1.6)]);
  const inLeaves = (x, y) => clumps.some(([cx, cy, r]) => ((x + 0.5 - cx) / (r * 1.25)) ** 2 + ((y + 0.5 - cy) / r) ** 2 <= 1);
  for (let y = 136; y < 200; y++) for (let x = 118; x <= 224; x++) {
    if (!inLeaves(x, y)) continue;
    set(x, y, !inLeaves(x, y + 1) || !inLeaves(x + 1, y + 1) ? P.jadeDeep : rimmed(inLeaves, x, y) && noise(x, y + 2) < 0.7 ? P.skyMid : P.jade);
  }
  // ---- the undergrowth along the foot: a dark mass with a lumpy top, rim-lit in single cells here and there
  for (let x = 0; x < w; x++) {
    const g = groundLine(x);
    for (let y = g; y < top + h; y++) set(x, y, y < g + 3 && noise(x, y + 40) < 0.5 ? P.jade : P.jadeDeep);
    if (noise(x, 9) < 0.22 && get(x - 1, g) !== P.skyMid) set(x, g, P.skyMid);
  }
  // ---- two blank stelae (plain slabs, no carving) and a fallen one, dark, their tops rounded and grown over
  const slab = (x0, y0, wd, ht, lean) => {
    for (let y = y0; y < y0 + ht; y++) {
      const sh = Math.round(((y0 + ht - y) / ht) * lean);
      for (let x = x0 + sh; x < x0 + sh + wd; x++) {
        if (y === y0 && (x === x0 + sh || x === x0 + sh + wd - 1)) continue;
        set(x, y, x === x0 + sh && noise(y, x0) < 0.8 ? P.skyMid : x >= x0 + sh + wd - 2 ? P.abyss : P.jadeDeep);
      }
    }
    for (let k = 0; k < wd; k += 2) { set(x0 + lean + k, y0 - 1, P.jade); if (noise(k, x0) < 0.5) set(x0 + lean + k + 1, y0, P.jade); }
  };
  slab(238, 166, 10, 40, 0);
  slab(256, 182, 9, 24, 4);
  for (let x = 220; x < 236; x++) for (let y = 197; y < 203; y++) set(x, y, x === 220 ? P.skyMid : y >= 201 || x === 235 ? P.abyss : P.jadeDeep);
  // ---- fallen drums lying in a row, rounded, and a stack of plain drums standing, its top broken off and grown over
  for (const [x0, w0, y0] of [[348, 11, 192], [361, 10, 193], [373, 11, 192]]) for (let x = x0; x < x0 + w0; x++) for (let y = y0; y < y0 + 11; y++) {
    const r = ((x - x0 - w0 / 2 + 0.5) / (w0 / 2)) ** 2;
    if (y === y0 && r > 0.3) continue;
    if (y === y0 + 1 && r > 0.75) continue;
    set(x, y, x >= x0 + w0 - 2 || y >= y0 + 9 ? P.abyss : x === x0 && y > y0 + 1 ? P.skyMid : P.jadeDeep);
  }
  for (const [x0, x1, y0, y1] of [[397, 407, 194, 204], [398, 408, 184, 193], [399, 407, 175, 183]]) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (y === y0 && x0 === 399 && noise(x, 77) < 0.6) continue; // the broken top
    set(x, y, y === y1 ? P.abyss : x === x0 ? P.skyMid : x >= x1 - 1 ? P.abyss : P.jadeDeep);
  }
  for (const [x, y] of [[399, 174], [400, 173], [401, 174], [403, 174], [404, 173], [405, 174]]) set(x, y, P.jade);
  // broad pointed leaves (elephant ears) standing out of it on short stalks, lit edge on the upper left
  for (let i = 0; i < 20; i++) {
    const x0 = Math.floor(noise(i, 21) * w), g = groundLine(x0);
    const big = noise(i, 24) < 0.5, lean = noise(i, 23) < 0.5 ? -1 : 1;
    const len = big ? 10 : 7, half = big ? 3.2 : 2.4;
    const leafC = new Cells(24, 16);
    leaf(leafC, 12, 14.5, 12 + lean * len * 0.6, 14.5 - len, half, P.jade, P.jadeDeep);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) {
      const col = leafC.get(x, y); if (col === null) continue;
      const rim = col === P.jade && (leafC.get(x - 1, y) === null || leafC.get(x, y - 1) === null) && noise(x + x0, y) < 0.7;
      set(x0 - 12 + x, g - 13 + y, rim ? P.skyMid : col);
    }
  }
  // fern fronds: arcs of leaflets
  for (let i = 0; i < 18; i++) {
    const x0 = Math.floor(noise(i, 31) * w), len = 8 + Math.floor(noise(i, 32) * 9), dir = noise(i, 33) < 0.5 ? -1 : 1;
    const base = groundLine(x0) + 2;
    for (const [x, y] of curve([x0, base], [x0 + dir * len * 0.3, base - len], [x0 + dir * len, base - len * 0.5])) {
      set(x, y, P.jade);
      if ((x + y) % 3 === 0) { set(x - 1, y - 1, P.jade); set(x + 1, y - 1, P.jade); }
    }
  }
  // the foot: the last six rows go into the abyss through a checker
  for (let y = h - 6; y < h; y++) for (let x = 0; x < w; x++) if (y >= h - 4 || (x + y) % 2 === 0) c.set(x, y, P.abyss);
  return c;
}
export const drawMid = () => midCells().scaled();


// ------------------------------------------------------------------------------------------------ ground: masonry under a moss carpet

/** The coursing: bed joints at rows 1 and 11 (so a tile's edges fall mid-block and the grid never shows), a thick course between them and a
 * thin one across the tile's lower edge. A course's head joints are staggered by version; the thin course keeps the same joint column in
 * the version above and the version below, which differ (the checkerboard), so its joints line up across the edge. */
export const JOINT_ROWS = [1, 11];
const MIDDLE_JOINTS = [[2], [7]]; // the thick course's head joint, by version
const EDGE_JOINTS = [[12], [13]]; // the thin course's head joint: its rows 12-15 in version v, and row 0 of the tile under it (the other version)

/** The earth tile, the masonry's skin: the courses with each block's top arris lit and its lower right corner worn, and one mark. */
function earthTile(v) {
  const [j1, j2] = JOINT_ROWS;
  const c = new Cells(16, 16);
  for (let i = 0; i < 256; i++) c.cells[i] = P.stone;
  for (const r of JOINT_ROWS) for (let x = 0; x < 16; x++) c.set(x, r, P.stoneShade);
  for (const x of MIDDLE_JOINTS[v]) for (let y = j1 + 1; y < j2; y++) c.set(x, y, P.stoneShade);
  for (const x of EDGE_JOINTS[v]) for (let y = j2 + 1; y <= 15; y++) c.set(x, y, P.stoneShade);
  for (const x of EDGE_JOINTS[1 - v]) for (let y = 0; y < j1; y++) c.set(x, y, P.stoneShade);
  // each block's top arris catches the light: its first row lit from its left joint to two cells short of its right joint
  for (const [row, joints] of [[j1 + 1, MIDDLE_JOINTS[v]], [j2 + 1, EDGE_JOINTS[v]]]) {
    for (let x = 0; x < 16; x++) {
      if (joints.includes(x)) continue;
      const nextJoint = joints.find((j) => j > x);
      if (nextJoint !== undefined && nextJoint - x <= 2) continue;
      c.set(x, row, P.stoneLit);
    }
  }
  // and its lower right corner is worn into the joint
  for (const [row, joints] of [[j2 - 1, MIDDLE_JOINTS[v]], [15, EDGE_JOINTS[v]]]) for (const j of joints) c.set(j - 1, row, P.stoneShade);
  // weathering, a handful of cells: version 0 a tuft of moss in a joint, version 1 a chipped arris
  if (v === 0) { c.set(9, j2, P.moss); c.set(10, j2, P.mossDeep); c.set(9, j2 - 1, P.moss); }
  else { c.set(3, j2 + 1, P.stone); c.set(4, j2 + 1, P.stone); c.set(11, 5, P.stoneLit); c.set(12, 5, P.stoneLit); }
  return c;
}

/** The moss carpet's 8-column pattern (grafted from the Catedral study): rows 1 and 2, and the rows of drip hanging under row 2, by column. */
const CARPET = [['L', 'M', 'M', 'L', 'M', 'M', 'M', 'M'], ['M', 'M', 'D', 'M', 'M', 'L', 'M', 'D']];
const DRIPS = [1, 0, 0, 2, 1, 0, 0, 0];

/** The top tile: the walk line in moss lit across the whole width, the carpet two rows deep with drips over the block's lit lip. */
function topTile(v) {
  const c = earthTile(v);
  const ink = { L: P.mossLit, M: P.moss, D: P.mossDeep };
  for (let x = 0; x < 16; x++) {
    const p = x % 8;
    c.set(x, 0, P.mossLit);
    c.set(x, 1, ink[CARPET[0][p]]);
    c.set(x, 2, ink[CARPET[1][p]]);
    // under the carpet the block's lip is lit (but at its head joint), with a shadow under the moss every other column
    if (c.get(x, 3) !== P.stoneShade) c.set(x, 3, P.stoneLit);
    if (x % 2 === 1 && DRIPS[p] === 0 && c.get(x, 4) === P.stone) c.set(x, 4, P.stoneShade);
    for (let d = 0; d < DRIPS[p]; d++) c.set(x, 3 + d, d === DRIPS[p] - 1 ? P.mossDeep : P.moss);
  }
  return c;
}

/** The deep tile, for a tile whose eight neighbours are all solid: the same courses with half the marks, so the mass of a floor or a tower
 * stays quiet behind the sprites: no lit arris, each bed joint worn through once, the thin course's blocks two tiles long. */
function deepTile(v) {
  const [j1, j2] = JOINT_ROWS;
  const c = new Cells(16, 16);
  for (let i = 0; i < 256; i++) c.cells[i] = P.stone;
  const gap1 = v === 0 ? [9, 10, 11] : [3, 4, 5], gap2 = v === 0 ? [4, 5, 6, 7] : [11, 12, 13];
  for (let x = 0; x < 16; x++) { if (!gap1.includes(x)) c.set(x, j1, P.stoneShade); if (!gap2.includes(x)) c.set(x, j2, P.stoneShade); }
  for (const x of MIDDLE_JOINTS[v]) for (let y = j1 + 1; y < j2; y++) c.set(x, y, P.stoneShade);
  if (v === 1) for (const x of EDGE_JOINTS[1]) for (let y = j2 + 1; y <= 15; y++) c.set(x, y, P.stoneShade);
  else for (const x of EDGE_JOINTS[1]) for (let y = 0; y < j1; y++) c.set(x, y, P.stoneShade);
  return c;
}

/** A slope that keeps level coursing (in place of `cutSlope`'s sheared columns, which turn the joints diagonal): the carpet and the lit lip
 * (the top tile's first 5 rows) follow the slope's surface, the courses under it stay level, as moss over cut stone. */
function levelSlope(top, earth, left, right) {
  const slope = new Cells(16, 16), foot = new Cells(16, 16);
  for (let x = 0; x < 16; x++) {
    const r = slopeTopRow(left, right, x);
    for (let y = r; y < 16; y++) slope.set(x, y, y - r < 5 ? top.get(x, y - r) : earth.get(x, y));
    for (let y = 0; y < 16; y++) foot.set(x, y, y + 16 - r < 5 ? top.get(x, y + 16 - r) : earth.get(x, y));
  }
  return { slope, foot };
}

/** A tile with its open sides drawn (World 4 is a wall-kick world): air on its left gives a lit face, on its right a shaded face, under it a
 * shadowed underside; at each bed joint the exposed corner is worn back one cell, so a wall's outline shows its courses. */
function wallFace(tile, { left = false, right = false, under = false, v = 0 }) {
  const c = new Cells(16, 16);
  stamp(c, tile, 0, 0);
  const isTop = tile.get(0, 0) === P.mossLit;
  const joint = (y) => JOINT_ROWS.includes(y);
  if (left) for (let y = 0; y < 16; y++) {
    if (isTop && y <= 3) { if (y >= 1) c.set(0, y, y === 3 ? P.mossDeep : P.moss); continue; }
    if (joint(y)) { c.set(0, y, null); c.set(1, y, P.stoneShade); continue; }
    c.set(0, y, P.stoneLit);
    if (joint(y - 1) || y === 0 || (isTop && y === 4)) c.set(1, y, P.stoneLit);
  }
  if (right) for (let y = 0; y < 16; y++) {
    if (isTop && y <= 3) { if (y >= 2) c.set(15, y, P.mossDeep); continue; }
    if (joint(y)) { c.set(15, y, null); c.set(14, y, P.jadeDeep); continue; }
    c.set(15, y, joint(y + 1) || y === 15 ? P.jadeDeep : P.stoneShade);
    if (joint(y + 1)) c.set(14, y, P.stoneShade);
  }
  // a wall's top corners are where the forest gets in: moss spills down the face, and on one version a root runs down the lit face
  if (isTop && left) {
    const spill = v === 0 ? [[0, 9], [1, 6], [2, 4]] : [[0, 6], [1, 5]];
    for (const [x, to] of spill) for (let y = 4; y <= to; y++) c.set(x, y, y === to || x === 0 ? P.moss : P.mossLit);
    c.set(0, spill[0][1], P.mossDeep);
    if (v === 1) { for (let y = 4; y < 14; y++) c.set(3 + (y > 9 ? 1 : 0), y, y % 4 === 0 ? P.barkLit : P.bark); c.set(4, 9, P.bark); }
  }
  if (isTop && right) {
    const spill = v === 0 ? [[15, 7], [14, 5]] : [[15, 10], [14, 6], [13, 4]];
    for (const [x, to] of spill) for (let y = 4; y <= to; y++) c.set(x, y, x === 15 || y === to ? P.mossDeep : P.moss);
  }
  if (under) {
    for (let x = 0; x < 16; x++) { c.set(x, 15, P.stoneShade); if (c.get(x, 14) === P.stone) c.set(x, 14, P.stone); }
    for (const x of [3, 4, 10]) { c.set(x, 15, P.mossDeep); }
    c.set(4, 14, P.mossDeep);
    if (left) c.set(0, 15, null);
    if (right) c.set(15, 15, null);
  }
  return c;
}

/**
 * The ground sheet's frames after the shared 28 (`groundFrame`'s layout: the top and earth tiles, the six slopes, the tiles under them), two
 * versions each: the deep tile, the earth tile with its left, right or both faces open, the underside, the top tile with its left, right or
 * both faces open, and the one-tile ledge (air over and under it).
 */
export const RUINAS_FRAMES = { deep: 28, faceLeft: 30, faceRight: 32, faceBoth: 34, underside: 36, topLeft: 38, topRight: 40, topBoth: 42, ledge: 44 };

/** The 46 frames of the ground sheet, as cells. */
export function groundTiles() {
  const pairs = SLOPE_ORDER.flatMap(([, l, r]) => [0, 1].map((v) => levelSlope(topTile(v), earthTile(v), l, r)));
  const both = (f) => [f(0), f(1)];
  return [
    topTile(0), topTile(1), earthTile(0), earthTile(1), ...pairs.map((p) => p.slope), ...pairs.map((p) => p.foot),
    ...both(deepTile),
    ...both((v) => wallFace(earthTile(v), { left: true, v })),
    ...both((v) => wallFace(earthTile(v), { right: true, v })),
    ...both((v) => wallFace(earthTile(v), { left: true, right: true, v })),
    ...both((v) => wallFace(earthTile(v), { under: true, v })),
    ...both((v) => wallFace(topTile(v), { left: true, v })),
    ...both((v) => wallFace(topTile(v), { right: true, v })),
    ...both((v) => wallFace(topTile(v), { left: true, right: true, v })),
    ...both((v) => wallFace(topTile(v), { under: true, v })),
  ];
}
export const drawGround = () => tileSheet(groundTiles());

// ------------------------------------------------------------------------------------------------ decor: seven kinds

export const DECOR_SIZES = [[16, 40], [16, 30], [12, 22], [16, 11], [16, 8], [14, 16], [12, 6]];
export const DECOR_NAMES = ['chicozapote', 'palma', 'platanillo', 'helecho', 'sillar caído', 'costilla de Adán', 'cascajo'];
export const DECOR_FRAME = { w: 16, h: 40 };

function drawCeibaJoven() {
  // a young chicozapote: a short dark trunk forking low into limbs under a tall, full crown of leaf clumps
  const c = new Cells(16, 40);
  for (let y = 22; y < 40; y++) { c.set(7, y, P.barkLit); c.set(8, y, P.bark); }
  for (const [x, y, col] of [[6, 39, P.barkLit], [9, 39, P.bark], [6, 22, P.barkLit], [5, 21, P.barkLit], [4, 20, P.barkLit], [9, 22, P.bark], [10, 21, P.bark], [11, 20, P.bark], [8, 20, P.bark], [8, 19, P.bark]]) c.set(x, y, col);
  const crown = or(ellipse(8, 6, 6.2, 5.6), ellipse(4, 11.5, 4.2, 4.2), ellipse(12, 11, 4, 4.4), ellipse(8, 15, 5.4, 3.6), ellipse(2.6, 16, 2.4, 2.2), ellipse(13.4, 16.5, 2.4, 2.2));
  shade(c, (x, y) => y < 20 && crown(x, y), P.moss, P.mossLit, P.mossDeep);
  for (const [x, y] of [[5, 4], [9, 2], [3, 10], [10, 8], [7, 12], [12, 14], [4, 15]]) { c.set(x, y, P.mossLit); c.set(x + 1, y + 1, P.mossDeep); }
  return c;
}
function drawPalma() {
  const c = new Cells(16, 30);
  // a thin ringed trunk, curving
  for (let y = 10; y < 30; y++) { const x = 8 + (y < 18 ? 1 : 0); c.set(x, y, y % 3 === 0 ? P.bark : P.barkLit); c.set(x + 1, y, P.bark); }
  // fronds: long arching leaves from the top
  for (const [tx, ty, h] of [[0, 9, 1.4], [15, 8, 1.4], [2, 2, 1.3], [14, 1, 1.3], [8, 0, 1.2], [1, 15, 1.2], [15, 15, 1.2]]) leaf(c, 8.5, 9.5, tx + 0.5, ty + 0.5, h, P.moss, P.mossDeep);
  for (const [x, y] of [[4, 6], [11, 5], [7, 3], [3, 11]]) c.set(x, y, P.mossLit);
  return c;
}
function drawPlatanillo() {
  // heliconia: two paddle leaves and a stalk of red bracts with gold tips, zigzag
  return fromRows([
    '.....m......',
    '....mmd.....',
    '...Mmmd.....',
    '...mmmd..T..',
    '...mmdd.TTG.',
    '...mmd...tT.',
    '....md..TT..',
    '....md.TTG..',
    '..m..d..tT..',
    '.Mm..d.TT...',
    '.mmd.dTTG...',
    '.mmd.d.tT...',
    '.mmdd..d....',
    '.Mmdd.dd....',
    '..mdd.d.....',
    '..mmd.d..m..',
    '...md.d.mmd.',
    '...md.ddmd..',
    '....dddmd...',
    '.....ddd....',
    '.....dd.....',
    '....dddd....',
  ], INK);
}
function drawHelecho() {
  // a fern: fronds arching out from one crown, each a midrib with leaflets, lit on the upper left, the far fronds in shade
  const c = new Cells(16, 11);
  const frond = (pts, lit) => {
    for (const [x, y] of curve(...pts)) {
      c.set(x, y, lit ? P.moss : P.mossDeep);
      if (y > 0) c.set(x, y - 1, lit ? P.mossLit : P.moss);
      if ((x + y) % 2 === 0) c.set(x + (x < 8 ? -1 : 1), y + 1, lit ? P.moss : P.mossDeep);
    }
  };
  frond([[7, 10], [9, 1], [14, 4]], false);
  frond([[8, 10], [13, 4], [15, 9]], false);
  frond([[8, 10], [2, 1], [0, 6]], true);
  frond([[7, 10], [5, 0], [9, 0]], true);
  frond([[7, 10], [1, 6], [0, 10]], true);
  for (let x = 6; x <= 9; x++) c.set(x, 10, P.mossDeep);
  return c;
}
function drawSillar() {
  // a fallen cut block lying on its side, moss on its top, a sprout at one end
  return fromRows([
    '..........m.M...',
    '.mMmmMm...mMd...',
    'LLLLLLLLLmdLLLs.',
    'LSSSSSSSsSSSSSs.',
    'LSSSTSSSsSSSSSs.',
    'LSSTTtSSsSSSSSss',
    'LSSSSSSSsSSSSSss',
    'sssssssssssssss.',
  ], INK);
}
function drawCostilla() {
  // monstera: three broad heart-shaped leaves on long stalks, each split by cuts to its edge, the cuts showing what is behind
  const c = new Cells(14, 16);
  const broad = (cx, cy, rx, ry, rot) => shade(c, (x, y) => ellipse(cx, cy, rx, ry, rot)(x, y), P.moss, P.mossLit, P.mossDeep);
  for (const [x0, x1] of [[3, 6], [10, 7], [7, 7]]) for (const [x, y] of curve([x1, 15], [x1, 10], [x0, 6])) c.set(x, y, P.mossDeep);
  broad(4, 5, 4, 3.2, -0.5);
  broad(10.5, 4, 3.4, 3, 0.4);
  broad(7.5, 9.5, 3.6, 2.6, 0.1);
  for (const [x, y] of [[1, 4], [2, 5], [1, 7], [12, 3], [13, 4], [11, 6], [5, 10], [10, 10]]) c.set(x, y, null);
  for (const [x, y] of [[4, 5], [5, 4], [10, 4], [7, 9], [8, 9]]) c.set(x, y, P.mossDeep); // the midribs
  for (let y = 12; y < 16; y++) c.set(7, y, P.mossDeep);
  return c;
}
function drawCascajo() {
  return fromRows([
    '.....b......',
    '..LS..b.Ls..',
    '.LSSs.bLSss.',
    'LSSssbbSSss.',
    'SSsLSsbsLSs.',
    'sssSSssssss.',
  ], INK);
}
function decorCells() { return [drawCeibaJoven(), drawPalma(), drawPlatanillo(), drawHelecho(), drawSillar(), drawCostilla(), drawCascajo()]; }
export function drawDecor() {
  const g = new Grid(DECOR_FRAME.w * S * DECOR_SIZES.length, DECOR_FRAME.h * S);
  decorCells().forEach((cells, n) => {
    const frame = new Cells(DECOR_FRAME.w, DECOR_FRAME.h);
    stamp(frame, cells, (DECOR_FRAME.w - cells.w) >> 1, DECOR_FRAME.h - cells.h);
    const px = frame.scaled();
    for (let y = 0; y < px.height; y++) for (let x = 0; x < px.width; x++) g.set(n * DECOR_FRAME.w * S + x, y, px.get(x, y));
  });
  return g;
}
