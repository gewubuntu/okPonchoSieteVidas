import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SELVA } from '../../src/config/tuning';
import { SLOPE_CHARS, SLOPE_HEIGHTS } from '../../src/sim/tilemap';
import { Cells } from './cells.mjs';
import { PALETTE as DESERT } from './desert.mjs';
import { PALETTE as MERCADO } from './mercado.mjs';
import { COLOURS as PONCHO } from './poncho-pixels.mjs';
import {
  CLOUD_BOXES, DECOR_FRAME, DECOR_SIZES, drawCloudImages, drawDecor, drawFar, drawGround, drawMid, drawSky, drawSkyStrips, drawSun, FAR, FOOT_COLOUR,
  JOINT_ROWS, MID, OUTLINE, RUINAS_FRAMES, SELVA_PALETTE, SKY_ENDS, STRIP, SUN,
} from './selva.mjs';
import { buildSelva } from './make-selva.mjs';
import { SIERRA_PALETTE } from './sierra.mjs';
import { SLOPE_ORDER } from './slopes.mjs';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'selva');

// GDD-ART-06: World 4's 24 colours, in the GDD's table's order, written here rather than read back from the script (L-011).
const GDD = [
  '#936069', '#DE8448', '#FCCC90', // sky top, sky middle, sky horizon
  '#FFEDB4', // sunlight
  '#F3BA9C', '#B18D8A', // haze lit, haze
  '#24544E', '#123030', '#182427', // jade, jade deep, abyss
  '#EAD899', '#C6AB84', '#84757B', // stone lit, stone, stone shade
  '#C6C65D', '#789642', '#486639', // moss lit, moss, moss deep
  '#AB5148', '#753C36', // terra, terra shade
  '#694E3F', '#90877B', // bark, bark lit
  '#3C8193', // water
  '#F6BD24', // gold
  '#C77E9C', '#543030', '#D8D8B7', // reserve 1, 2, 3
];
const [
  SKY_TOP, SKY_MID, SKY_HORIZON, SUNLIGHT, HAZE_LIT, HAZE, JADE, JADE_DEEP, ABYSS, STONE_LIT, STONE, STONE_SHADE, MOSS_LIT, MOSS, MOSS_DEEP, TERRA,
  TERRA_SHADE, BARK, BARK_LIT, WATER, GOLD, RESERVE1, RESERVE2, RESERVE3,
] = GDD;
const NEAR_BLACK = '#070509';

const painted = (grid) => new Set(grid.cells.filter((c) => c !== null));
const column = (grid, x) => Array.from({ length: grid.height }, (_, y) => grid.get(x, y));
const firstPainted = (grid, x) => column(grid, x).findIndex((c) => c !== null);
/** The art pixels that differ from the top left pixel of their 4 x 4 game pixel. */
const offGrid = (grid) => {
  const off = [];
  for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) if (grid.get(x, y) !== grid.get(x - (x % 4), y - (y % 4))) off.push(`${x},${y}`);
  return off;
};

/** CIE L*a*b* (D65) of a colour, as `scripts/art/mercado.test.mjs` works it out. */
function lab(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(lin);
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const [fx, fy, fz] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883].map(f);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
const deltaE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
/** The largest L* step between two painted neighbours (across or down) in a picture. */
const largestStep = (grid) => {
  let best = 0;
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const a = grid.get(x, y);
      if (a === null) continue;
      for (const b of [grid.get(x + 1, y), grid.get(x, y + 1)]) if (b !== null && b !== a) best = Math.max(best, Math.abs(lab(a)[0] - lab(b)[0]));
    }
  }
  return best;
};
/** The hex of a tuning colour, upper case. */
const hex = (n) => `#${n.toString(16).padStart(6, '0').toUpperCase()}`;

// The ground: cell (x, r) of frame n is the art pixel (64 n + 4 x, 4 r).
const cell = (g, n, x, r) => g.get(n * 64 + 4 * x, 4 * r);
const tileColumn = (g, n, x) => Array.from({ length: 16 }, (_, r) => cell(g, n, x, r));
const tileRow = (g, n, r) => Array.from({ length: 16 }, (_, x) => cell(g, n, x, r));
const tileCells = (g, n) => Array.from({ length: 256 }, (_, i) => cell(g, n, i % 16, i >> 4));

/**
 * The longest run, along a row of game pixels, of lit flat tops: pixels that are painted, have nothing painted directly above (empty or off
 * the grid), have a painted pixel directly below and are more than 1 L* lighter than it.
 */
const litRun = (grid) => {
  let best = 0;
  for (let gy = 0; gy < grid.height / 4; gy++) {
    let run = 0;
    for (let gx = 0; gx < grid.width / 4; gx++) {
      const p = grid.get(gx * 4, gy * 4), above = gy === 0 ? null : grid.get(gx * 4, gy * 4 - 4), below = grid.get(gx * 4, gy * 4 + 4);
      const lit = p !== null && above === null && below !== null && lab(p)[0] - lab(below)[0] > 1;
      run = lit ? run + 1 : 0;
      best = Math.max(best, run);
    }
  }
  return best;
};

describe('World 4 (Selva) art, 4-1 Las Ruinas', () => {
  it('GDD-ART-06 the Selva\'s files are what the drawing gives', () => {
    const built = buildSelva();
    expect(Object.keys(built).sort()).toEqual(['cloud-0.png', 'cloud-1.png', 'cloud-2.png', 'decor.png', 'far-ruinas.png', 'ground.png', 'mid-ruinas.png', 'sky-strips.png', 'sun.png']);
    for (const [name, bytes] of Object.entries(built)) expect(bytes.equals(readFileSync(join(dir, name))), name).toBe(true);
    // Their sizes, art px: the far strip game y 84 to 200, the mid strip 92 to 224, 46 ground frames of 64, seven decor frames of 64 x 160.
    const far = drawFar(), mid = drawMid(), ground = drawGround(), decor = drawDecor(), strips = drawSkyStrips(), sun = drawSun();
    expect([far.width, far.height]).toEqual([1920, 464]);
    expect([mid.width, mid.height]).toEqual([1920, 528]);
    expect([ground.width, ground.height]).toEqual([46 * 64, 64]);
    expect([decor.width, decor.height]).toEqual([7 * 64, 160]);
    expect([strips.width, strips.height]).toEqual([1920, 4]);
    expect([sun.width, sun.height]).toEqual([104, 104]);
    expect(drawCloudImages().map((g) => [g.width, g.height])).toEqual(CLOUD_BOXES.map((b) => [b.w * 4, b.h * 4]));
    expect([FAR.top, FAR.h, MID.top, MID.h]).toEqual([84, 116, 92, 132]);
    expect(SKY_ENDS).toEqual([240, 440]);
    expect(STRIP).toBe(2);
    expect([DECOR_FRAME.w, DECOR_FRAME.h]).toEqual([16, 40]);
    // The game puts each layer where the drawing has it.
    expect(SELVA.farTop).toBe(FAR.top);
    expect(SELVA.farBandArt).toBe(far.height);
    expect(SELVA.midTop).toBe(MID.top);
    expect(SELVA.midBandArt).toBe(mid.height);
    expect(SELVA.skyEnds).toEqual(SKY_ENDS);
    expect(SELVA.stripArt).toBe(STRIP);
    // No sheet is more than 4096 px a side (L-068).
    for (const g of [far, mid, ground, decor, strips, sun, ...drawCloudImages()]) expect(Math.max(g.width, g.height)).toBeLessThanOrEqual(4096);
  });

  it('GDD-ART-03 the Selva uses only its 24 colours, none of another world\'s or Poncho\'s, and no outline', () => {
    expect(Object.values(SELVA_PALETTE)).toEqual(GDD);
    expect(new Set(GDD).size).toBe(24);
    const others = [...Object.values(DESERT).flat(), ...Object.values(MERCADO).flat(), ...Object.values(SIERRA_PALETTE), ...Object.values(PONCHO)].map((c) => c.toUpperCase());
    for (const c of GDD) expect(others, c).not.toContain(c);
    const files = {
      sky: [drawSky()], 'sky-strips.png': [drawSkyStrips()], 'sun.png': [drawSun()], 'cloud-n.png': drawCloudImages(), 'far-ruinas.png': [drawFar()],
      'mid-ruinas.png': [drawMid()], 'ground.png': [drawGround()], 'decor.png': [drawDecor()],
    };
    const used = new Set();
    for (const [name, grids] of Object.entries(files)) {
      for (const grid of grids) {
        for (const c of painted(grid)) {
          expect(GDD, `${name}: ${c}`).toContain(c);
          used.add(c);
        }
      }
    }
    expect(OUTLINE).toBe(NEAR_BLACK);
    expect(used.has(NEAR_BLACK)).toBe(false);
    // The tuning's colours are the drawing's.
    expect(SELVA.skyBands.map(hex)).toEqual([SKY_TOP, SKY_MID, SKY_HORIZON]);
    expect(hex(SELVA.footColour)).toBe(ABYSS);
    expect(FOOT_COLOUR).toBe(ABYSS);
    // Measured: the four colours no file uses yet are held for 4-2's river, the enemies and Balam.
    expect(GDD.filter((c) => !used.has(c)).sort()).toEqual([WATER, RESERVE1, RESERVE2, RESERVE3].sort());
  });

  it('GDD-ART-06 every layer is drawn in whole game pixels, 4 x 4 art pixels', () => {
    for (const [name, grid] of Object.entries({ far: drawFar(), mid: drawMid(), ground: drawGround(), decor: drawDecor(), sun: drawSun() })) expect(offGrid(grid), name).toEqual([]);
    drawCloudImages().forEach((g, i) => expect(offGrid(g), `cloud ${i}`).toEqual([]));
  });

  it('GDD-ART-06 each dither strip is a checker of 2 px cells in the colours either side of its border, and the sky is the bands with them', () => {
    const strips = drawSkyStrips();
    const bands = [SKY_TOP, SKY_MID, SKY_HORIZON];
    for (let i = 0; i < 2; i++) {
      for (const y of [i * 2, i * 2 + 1]) expect(Array.from({ length: 8 }, (_, x) => strips.get(x, y)), `strip ${i}`).toEqual([0, 0, 1, 1, 0, 0, 1, 1].map((k) => bands[i + k]));
    }
    const sky = drawSky();
    // Three bands, #936069 to game y 60, #DE8448 to 110, #FCCC90 below.
    expect(painted(sky)).toEqual(new Set(bands));
    expect([sky.get(0, 0), sky.get(1919, 237), sky.get(0, 300), sky.get(0, 1079)]).toEqual([SKY_TOP, SKY_TOP, SKY_MID, SKY_HORIZON]);
    // The first row of each band after its strip (the game's rows 240 and 440 in art px).
    expect([sky.get(0, 240), sky.get(0, 440)]).toEqual([SKY_MID, SKY_HORIZON]);
  });

  it('GDD-ART-06 a low sun on the left: a sunlight disc with a sky-horizon glow, where the tuning puts it', () => {
    expect(SELVA.sun).toEqual(SUN);
    expect(SUN).toEqual({ x: 80, y: 90, half: 13 });
    const sun = drawSun();
    expect(painted(sun)).toEqual(new Set([SUNLIGHT, SKY_HORIZON]));
    expect(sun.get(52, 52)).toBe(SUNLIGHT);
    for (const [x, y] of [[0, 0], [103, 0], [0, 103], [103, 103]]) expect(sun.get(x, y), `corner ${x},${y}`).toBe(null);
    // The whole box, game y 77 to 103, lies below the top band's end (y 60); its centre is left of the screen's middle.
    expect([SUN.y - SUN.half, SUN.y + SUN.half]).toEqual([77, 103]);
    expect(SUN.y - SUN.half).toBeGreaterThan(SKY_ENDS[0] / 4);
    expect(SUN.x).toBeLessThan(240);
  });

  it('GDD-ART-06 three thin streaks of cloud, sunlight on top and sky middle under, on the top band, clear of the HUD', () => {
    expect(CLOUD_BOXES).toEqual([{ x: 144, y: 28, w: 56, h: 6 }, { x: 243, y: 48, w: 38, h: 4 }, { x: 310, y: 20, w: 64, h: 8 }]);
    for (const b of CLOUD_BOXES) {
      expect(b.x, 'left').toBeGreaterThanOrEqual(100);
      expect(b.x + b.w, 'right').toBeLessThanOrEqual(400);
      expect(b.y, 'top').toBeGreaterThanOrEqual(20);
      expect(b.y + b.h, 'bottom').toBeLessThanOrEqual(58);
    }
    // The game puts each image where the drawing has it.
    expect(SELVA.clouds).toEqual(CLOUD_BOXES.map(({ x, y }) => ({ x, y })));
    const images = drawCloudImages();
    expect(new Set(images.flatMap((g) => [...painted(g)]))).toEqual(new Set([SUNLIGHT, SKY_MID]));
    // Flat underneath: each streak's bottom row is sky middle all along.
    images.forEach((g, i) => expect(new Set(Array.from({ length: g.width }, (_, x) => g.get(x, g.height - 1)).filter((c) => c !== null)), `cloud ${i}`).toEqual(new Set([SKY_MID])));
  });

  it('GDD-ART-06 the far and mid strips tile without a seam', () => {
    for (const [name, strip] of Object.entries({ far: drawFar(), mid: drawMid() })) {
      // Column 1919 runs on into column 0: their first rows within a game px (measured far 288 and 292, mid 376 and 372). The far strip is
      // painted from there to its bottom. The mid strip's crowns have gaps between their leaves, where the far band shows (measured at game
      // y 187 to 195 in both columns), and it is painted from y 196 down.
      expect(Math.abs(firstPainted(strip, 0) - firstPainted(strip, 1919)), name).toBeLessThanOrEqual(4);
      const from = (x) => (name === 'far' ? firstPainted(strip, x) : (196 - 92) * 4);
      for (const x of [0, 1919]) expect(column(strip, x).slice(from(x)).every((c) => c !== null), `${name} ${x}`).toBe(true);
    }
  });

  it('GDD-ART-06 the far strip: an invented ruin and small ruins in rose haze, every column painted from its crest down into the abyss', () => {
    const far = drawFar();
    expect(painted(far)).toEqual(new Set([SKY_TOP, SKY_HORIZON, HAZE_LIT, HAZE, ABYSS]));
    const tops = [];
    for (let x = 0; x < 1920; x++) {
      const col = column(far, x);
      expect(col.slice(firstPainted(far, x)).every((c) => c !== null), `column ${x}`).toBe(true);
      expect(col.at(-1), `column ${x}`).toBe(ABYSS);
      if (x % 4 === 0) tops.push(firstPainted(far, x) / 4 + 84);
    }
    expect(tops).toHaveLength(480);
    // Measured: the highest crest, the invented ruin's, at game y 117.
    expect(Math.min(...tops)).toBe(117);
  });

  it('GDD-ART-06 the mid strip: jade forest and dark ruins, no colour of the stone or moss, every column filled from y 196 down', () => {
    const mid = drawMid();
    expect(painted(mid)).toEqual(new Set([SKY_MID, JADE, JADE_DEEP, ABYSS]));
    for (const c of [STONE_LIT, STONE, STONE_SHADE, MOSS_LIT, MOSS, MOSS_DEEP]) expect(painted(mid).has(c), c).toBe(false);
    const gaps = [];
    for (let x = 0; x < 1920; x++) for (let y = (196 - 92) * 4; y < 528; y++) if (mid.get(x, y) === null) gaps.push(`${x},${y}`);
    expect(gaps).toEqual([]);
    // The last four game rows are the pit's dark.
    for (let x = 0; x < 1920; x++) for (let y = 512; y < 528; y++) expect(mid.get(x, y), `foot ${x},${y}`).toBe(ABYSS);
  });

  it('GDD-ART-06 no lit flat top in the far or mid band (it would read as a ledge)', () => {
    // Measured: the longest run is 1 in the far strip and 3 in the mid strip.
    expect(litRun(drawFar())).toBeLessThanOrEqual(3);
    expect(litRun(drawMid())).toBeLessThanOrEqual(3);
    // The measure itself: a row of 4 lit cells over a darker row is a run of 4, a row of 3 is 3.
    const fixture = (n) => {
      const c = new Cells(6, 3);
      for (let x = 1; x <= n; x++) { c.set(x, 1, SUNLIGHT); c.set(x, 2, JADE); }
      return c.scaled();
    };
    expect(litRun(fixture(4))).toBe(4);
    expect(litRun(fixture(3))).toBe(3);
  });

  it('GDD-ART-06 the value hierarchy: far softer than mid, mid softer than the ground', () => {
    // Measured largest L* steps: far 38.51, mid 50.51, ground 68.74.
    const [far, mid, ground] = [drawFar(), drawMid(), drawGround()].map(largestStep);
    expect(far).toBeLessThan(mid);
    expect(mid).toBeLessThan(ground);
  });

  it('GDD-ART-06 the stone ground is at least 15 L* from each colour that covers a tenth or more of the mid strip', () => {
    const mid = drawMid();
    const opaque = mid.cells.filter((c) => c !== null);
    const share = (c) => (100 * opaque.filter((p) => p === c).length) / opaque.length;
    // Measured (L-072), share of the opaque pixels: jade deep 53.9%, jade 31.7%, abyss 12.3%, sky middle 2.2%. The colours that make up the
    // forest's mass keep the 15 L* from the stone; the amber rim light is detail, under a tenth.
    expect([JADE_DEEP, JADE, ABYSS, SKY_MID].map((c) => Math.round(share(c) * 10) / 10)).toEqual([53.9, 31.7, 12.3, 2.2]);
    const mass = [...painted(mid)].filter((c) => share(c) >= 10);
    expect(mass.sort()).toEqual([JADE_DEEP, JADE, ABYSS].sort());
    for (const c of mass) expect(lab(STONE)[0] - lab(c)[0], c).toBeGreaterThanOrEqual(15);
  });

  it('GDD-ART-06 no Selva ground or decor colour is within ΔE 12 of Poncho\'s body colours', () => {
    // His chromatic colours, from his sprite's own table; his outline, navy and white are left out, as for World 2.
    const body = Object.entries(PONCHO).filter(([k]) => !['#', 'n', 'W'].includes(k)).map(([, c]) => c);
    expect(body).toHaveLength(10);
    const used = new Set([...painted(drawGround()), ...painted(drawDecor())]);
    let nearest = Infinity;
    for (const c of used) {
      for (const p of body) {
        expect(deltaE(c, p), `${c} against ${p}`).toBeGreaterThan(12);
        nearest = Math.min(nearest, deltaE(c, p));
      }
    }
    // Measured: the nearest pair is the terra shade against his crimson.
    expect(nearest).toBeCloseTo(deltaE('#753C36', '#823241'), 6);
  });

  it('GDD-ART-06 the pit is the darkest colour on screen', () => {
    // Measured L*: abyss 13.2, the next darkest, jade deep, 17.7.
    const others = new Set([...painted(drawGround()), ...painted(drawDecor()), ...painted(drawFar()), ...painted(drawMid())]);
    others.delete(ABYSS);
    for (const c of others) expect(lab(ABYSS)[0], c).toBeLessThan(lab(c)[0]);
  });

  it('GDD-ART-06 the walk line is one unbroken row of moss lit on every top frame, over a carpet of moss', () => {
    const g = drawGround();
    for (const n of [0, 1, 38, 39, 40, 41, 42, 43, 44, 45]) expect(tileRow(g, n, 0).every((c) => c === MOSS_LIT), `frame ${n} walk line`).toBe(true);
    for (const n of [0, 1]) {
      for (const r of [1, 2]) expect(tileRow(g, n, r).every((c) => [MOSS_LIT, MOSS, MOSS_DEEP].includes(c)), `frame ${n} carpet row ${r}`).toBe(true);
      // The carpet's pattern repeats every 8 columns.
      for (const r of [0, 1, 2]) for (let x = 0; x < 8; x++) expect(cell(g, n, x, r), `frame ${n} ${x},${r}`).toBe(cell(g, n, x + 8, r));
    }
    expect(tileCells(g, 0)).not.toEqual(tileCells(g, 1));
  });

  it('GDD-ART-06 the masonry\'s bed joints run at rows 1 and 11 across every tile edge', () => {
    const g = drawGround();
    expect(JOINT_ROWS).toEqual([1, 11]);
    for (const n of [2, 3, 28, 29]) for (const r of [1, 11]) for (const x of [0, 15]) expect(cell(g, n, x, r), `frame ${n} ${x},${r}`).toBe(STONE_SHADE);
    // The earth tile's moss tuft takes 2 cells of row 11 in version 0, the deep tile's worn gaps 3 or 4.
    for (const [n, least] of [[2, 14], [3, 14], [28, 12], [29, 12]]) {
      for (const r of [1, 11]) expect(tileRow(g, n, r).filter((c) => c === STONE_SHADE).length, `frame ${n} row ${r}`).toBeGreaterThanOrEqual(least);
    }
  });

  it('GDD-ART-06 the ground tiles meet without a seam in either order of versions', () => {
    const g = drawGround();
    // Column 0 of the earth tile differs by design: version 0's block ends its lit arris two cells short of its joint at x 2.
    for (const [a, b, xs] of [[0, 1, [0, 15]], [28, 29, [0, 15]], [2, 3, [15]]]) for (const x of xs) expect(tileColumn(g, a, x), `frames ${a} ${b} column ${x}`).toEqual(tileColumn(g, b, x));
  });

  it('GDD-ART-06 the deep tile is quiet: plain stone with its joints and no lit arris', () => {
    const g = drawGround();
    for (const n of [28, 29]) {
      const cells = tileCells(g, n);
      expect(new Set(cells), `frame ${n}`).toEqual(new Set([STONE, STONE_SHADE]));
      // Measured: 221 and 217 cells of stone.
      expect(cells.filter((c) => c === STONE).length, `frame ${n} stone`).toBeGreaterThanOrEqual(216);
    }
    // The skin has a lit arris and fewer plain cells (measured: 26 cells of stone lit and 181 and 182 of stone).
    for (const n of [2, 3]) {
      const cells = tileCells(g, n);
      expect(cells.filter((c) => c === STONE_LIT).length, `frame ${n} lit`).toBeGreaterThan(0);
      expect(cells.filter((c) => c === STONE).length, `frame ${n} stone`).toBeLessThan(216);
    }
  });

  it('GDD-ART-06 the face frames: a lit left face and a shaded right face worn back at each bed joint, an underside, a one-tile ledge', () => {
    const g = drawGround();
    const inCols = (lo, hi) => (x) => x >= lo && x <= hi;
    const open = {
      left: inCols(0, 4), // measured: the left face changes cells in x 0 to 4
      right: inCols(11, 15), // the right face in x 13 to 15, the underside in y 14 to 15
    };
    const differ = (a, b) => tileCells(g, a).flatMap((c, i) => (c === tileCells(g, b)[i] ? [] : [{ x: i % 16, r: i >> 4 }]));
    // [frame, its base frame, a test of where it may differ from it]
    const kinds = [
      ['faceLeft', 2, ({ x }) => open.left(x)], ['faceRight', 2, ({ x }) => open.right(x)], ['faceBoth', 2, ({ x }) => open.left(x) || open.right(x)],
      ['underside', 2, ({ r }) => r >= 14], ['topLeft', 0, ({ x }) => open.left(x)], ['topRight', 0, ({ x }) => open.right(x)],
      ['topBoth', 0, ({ x }) => open.left(x) || open.right(x)], ['ledge', 0, ({ r }) => r >= 14],
    ];
    for (const [name, base, may] of kinds) {
      for (const v of [0, 1]) {
        const d = differ(RUINAS_FRAMES[name] + v, base + v);
        expect(d.length, `${name} v${v} changes something`).toBeGreaterThan(0);
        for (const c of d) expect(may(c), `${name} v${v} differs at ${c.x},${c.r}`).toBe(true);
      }
    }
    // A frame with both sides open differs only where the left or the right frame differs.
    for (const [both, left, right, base] of [['faceBoth', 'faceLeft', 'faceRight', 2], ['topBoth', 'topLeft', 'topRight', 0]]) {
      for (const v of [0, 1]) {
        const either = new Set([...differ(RUINAS_FRAMES[left] + v, base + v), ...differ(RUINAS_FRAMES[right] + v, base + v)].map(({ x, r }) => `${x},${r}`));
        for (const { x, r } of differ(RUINAS_FRAMES[both] + v, base + v)) expect(either.has(`${x},${r}`), `${both} v${v} at ${x},${r}`).toBe(true);
      }
    }
    // The lit face: column 0 of the earth tile's left face is stone lit at every row but the two bed joints, where the corner is worn away.
    for (const n of [30, 31]) {
      tileColumn(g, n, 0).forEach((c, r) => expect(c, `frame ${n} row ${r}`).toBe(r === 1 || r === 11 ? null : STONE_LIT));
    }
    // The shaded face: column 15 of the right face is empty at the joints, stone shade or jade deep (at rows 0, 10 and 15) elsewhere.
    for (const n of [32, 33]) {
      tileColumn(g, n, 15).forEach((c, r) => expect(c, `frame ${n} row ${r}`).toBe(r === 1 || r === 11 ? null : [0, 10, 15].includes(r) ? JADE_DEEP : STONE_SHADE));
    }
    // The underside's last row: stone shade, with moss deep at x 3, 4 and 10.
    for (const n of [36, 37, 44, 45]) {
      const row = tileRow(g, n, 15);
      expect(new Set(row), `frame ${n}`).toEqual(new Set([STONE_SHADE, MOSS_DEEP]));
      row.forEach((c, x) => expect(c, `frame ${n} x ${x}`).toBe([3, 4, 10].includes(x) ? MOSS_DEEP : STONE_SHADE));
    }
  });

  // The slopes: frame 4 + 2k + v is slope k (/ \ r R F f) in version v, 16 + 2k + v the tile under it (GDD-MOV-09).
  const SLOPES = [['/', 0, 16], ['\\', 16, 0], ['r', 0, 8], ['R', 8, 16], ['F', 16, 8], ['f', 8, 0]];
  const topOf = (left, right, x) => Math.floor(16 - (left + ((right - left) * (x + 0.5)) / 16));

  it('GDD-ART-06 the slopes are the GDD-MOV-09 slopes, the carpet following the surface over level courses', () => {
    expect(SLOPE_ORDER).toEqual(SLOPE_CHARS.map((c) => [c, SLOPE_HEIGHTS[c].left, SLOPE_HEIGHTS[c].right]));
    expect(SLOPE_ORDER).toEqual(SLOPES);
    const g = drawGround();
    SLOPES.forEach(([c, left, right], k) => {
      for (const v of [0, 1]) {
        for (let x = 0; x < 16; x++) {
          const t = topOf(left, right, x);
          for (let r = 0; r < t; r++) expect(cell(g, 4 + 2 * k + v, x, r), `${c} v${v} ${x},${r} empty`).toBe(null);
          // The carpet and the lit lip (the top tile's first 5 rows) follow the surface, the courses under it stay level.
          for (let r = t; r < 16; r++) expect(cell(g, 4 + 2 * k + v, x, r), `${c} v${v} ${x} row ${r}`).toBe(r - t < 5 ? cell(g, v, x, r - t) : cell(g, 2 + v, x, r));
          for (let r = 0; r < 16; r++) expect(cell(g, 16 + 2 * k + v, x, r), `${c} v${v} ${x} foot row ${r}`).toBe(r + 16 - t < 5 ? cell(g, v, x, r + 16 - t) : cell(g, 2 + v, x, r));
          if (t < 16) expect(cell(g, 4 + 2 * k + v, x, t), `${c} v${v} ${x} walk line`).toBe(MOSS_LIT);
        }
      }
    });
  });

  it('GDD-ART-06 a slope meets the flat top tile at its high end without a seam', () => {
    const g = drawGround();
    for (const v of [0, 1]) {
      for (const n of [4 + v, 10 + v]) expect(tileColumn(g, n, 15), `rising ${n}`).toEqual(tileColumn(g, v, 15));
      for (const n of [6 + v, 12 + v]) expect(tileColumn(g, n, 0), `falling ${n}`).toEqual(tileColumn(g, v, 0));
    }
  });

  // Decor: frame n is kind n, 64 x 160 art px.
  const decorPixels = (n) => {
    const g = drawDecor();
    const out = [];
    for (let y = 0; y < 160; y++) for (let x = 0; x < 64; x++) if (g.get(n * 64 + x, y) !== null) out.push({ x, y, colour: g.get(n * 64 + x, y) });
    return out;
  };

  it('GDD-ART-06 a decor frame is no taller than its kind\'s size, stands on the frame\'s bottom row, and matches the tuning', () => {
    // The sizes, game px: chicozapote 16 x 40, palma 16 x 30, platanillo 12 x 22, helecho 16 x 11, sillar caído 16 x 8, costilla de Adán 14 x 16,
    // cascajo 12 x 6.
    const sizes = [[16, 40], [16, 30], [12, 22], [16, 11], [16, 8], [14, 16], [12, 6]];
    expect(DECOR_SIZES).toEqual(sizes);
    expect(SELVA.decor.map(({ w, h }) => [w, h])).toEqual(sizes);
    const all = new Set();
    sizes.forEach(([w, h], n) => {
      const px = decorPixels(n);
      const xs = px.map((p) => p.x), ys = px.map((p) => p.y);
      expect(Math.min(...ys), `decor ${n} no taller than ${h}`).toBeGreaterThanOrEqual(160 - h * 4);
      expect(Math.min(...ys), `decor ${n} about ${h} tall`).toBeLessThanOrEqual(160 - h * 4 + 4);
      expect(ys.includes(159), `decor ${n} stands on the bottom row`).toBe(true);
      expect(Math.max(...xs) - Math.min(...xs) + 1, `decor ${n} width`).toBeLessThanOrEqual(w * 4);
      // Measured: centred to 0 art px for six kinds, 2 for the cascajo.
      expect(Math.abs((Math.min(...xs) + Math.max(...xs) + 1) / 2 - 32), `decor ${n} centred`).toBeLessThanOrEqual(4);
      expect(new Set(px.map((p) => p.colour)).size, `decor ${n} colours`).toBeGreaterThanOrEqual(2);
      for (const p of px) all.add(p.colour);
    });
    // Measured: exactly these 11 colours.
    expect(all).toEqual(new Set([STONE_LIT, STONE, STONE_SHADE, MOSS_LIT, MOSS, MOSS_DEEP, BARK, BARK_LIT, TERRA, TERRA_SHADE, GOLD]));
  });
});
