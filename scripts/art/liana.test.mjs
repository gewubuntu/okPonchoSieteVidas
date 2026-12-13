import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LIANA, LIANA_ART } from '../../src/config/tuning';
import { LIANA_ART_LAYOUT, drawLianaGrip, drawLianaVine } from './liana.mjs';
import { buildLiana } from './make-liana.mjs';
import { COLOURS as PONCHO } from './poncho-pixels.mjs';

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
const [, , , SUNLIGHT, , , , , , , , , MOSS_LIT, MOSS, MOSS_DEEP, , , , , WATER, GOLD, RESERVE1, RESERVE2, RESERVE3] = GDD;
const RESERVED = [WATER, RESERVE1, RESERVE2, RESERVE3];
const OUTLINE = '#070509';
const S = 4; // art px a game px

const VINE = drawLianaVine();
const GRIP = drawLianaGrip();
const painted = (grid) => new Set(grid.cells.filter((c) => c !== null));
const count = (grid, colour, x0 = 0, y0 = 0, w = grid.width, h = grid.height) => {
  let n = 0;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (grid.get(x, y) === colour) n++;
  return n;
};
/** The art pixels that differ from the top left pixel of their 4 x 4 game pixel. */
const offGrid = (grid) => {
  const off = [];
  for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) if (grid.get(x, y) !== grid.get(x - (x % 4), y - (y % 4))) off.push(`${x},${y}`);
  return off;
};
/** The same for the outlined grip: its outline is 2 art px wide inside its edge game px (GDD-ART-05), so only the pixels besides it must agree. */
const offGridBesidesOutline = (grid) => {
  const off = [];
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const c = grid.get(x, y);
      if (c === OUTLINE) continue;
      const block = [];
      for (let by = y - (y % 4); by < y - (y % 4) + 4; by++) for (let bx = x - (x % 4); bx < x - (x % 4) + 4; bx++) if (grid.get(bx, by) !== OUTLINE) block.push(grid.get(bx, by));
      if (block.some((b) => b !== c)) off.push(`${x},${y}`);
    }
  }
  return off;
};
/** The colour of the game px (x, y) of a picture without an outline, or null. */
const cell = (grid, x, y) => grid.get(x * S + 1, y * S + 1);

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

describe('GDD-WLD-19 the liana (the vine and its leafy grip, GDD-ART-06)', () => {
  it('GDD-WLD-19 the committed liana PNGs are the ones the script makes', () => {
    const built = buildLiana();
    expect(Object.keys(built)).toEqual(['liana-vine.png', 'liana-grip.png']);
    for (const [name, bytes] of Object.entries(built)) expect(Buffer.from(bytes).equals(readFileSync(join(dir, name))), name).toBe(true);
  });

  it("GDD-WLD-19 the liana's drawn sizes are the tuning's", () => {
    expect(LIANA_ART_LAYOUT).toEqual({ vine: LIANA_ART.vine, grip: { w: LIANA.grip, h: LIANA.grip } });
    expect([VINE.width, VINE.height]).toEqual([LIANA_ART.vine.w * 4, LIANA_ART.vine.h * 4]);
    expect([GRIP.width, GRIP.height]).toEqual([LIANA.grip * 4, LIANA.grip * 4]);
  });

  it("GDD-WLD-19 the liana uses only the Selva's moss, its glint and the outline", () => {
    expect(painted(VINE)).toEqual(new Set([MOSS_LIT, MOSS, MOSS_DEEP]));
    expect(painted(GRIP)).toEqual(new Set([MOSS_LIT, MOSS, MOSS_DEEP, SUNLIGHT, OUTLINE]));
    for (const g of [VINE, GRIP]) for (const c of RESERVED) expect(painted(g).has(c), c).toBe(false);
  });

  it('GDD-WLD-19 the grip is outlined and the vine is not', () => {
    // A painted pixel is within 2 steps of the outside (an unpainted pixel or the picture's edge) when it touches it, or touches one that does.
    const outside = (x, y) => x < 0 || y < 0 || x >= GRIP.width || y >= GRIP.height || GRIP.get(x, y) === null;
    const touches = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => outside(x + dx, y + dy));
    let ring = 0;
    for (let y = 0; y < GRIP.height; y++) {
      for (let x = 0; x < GRIP.width; x++) {
        if (outside(x, y)) continue;
        const near = touches(x, y) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !outside(x + dx, y + dy) && touches(x + dx, y + dy));
        expect(GRIP.get(x, y) === OUTLINE, `${x},${y}`).toBe(near);
        if (near) ring++;
      }
    }
    expect(ring).toBeGreaterThan(0);
    expect(count(VINE, OUTLINE)).toBe(0);
  });

  it('GDD-WLD-19 the grip fills its touch box', () => {
    const { grip } = LIANA_ART_LAYOUT;
    const solid = (x, y) => count(GRIP, null, x * S, y * S, S, S) < S * S;
    expect(Array.from({ length: GRIP.width }, (_, x) => GRIP.get(x, 0)).some((c) => c !== null), 'top edge').toBe(true);
    expect(Array.from({ length: GRIP.width }, (_, x) => GRIP.get(x, GRIP.height - 1)).some((c) => c !== null), 'bottom edge').toBe(true);
    expect(Array.from({ length: GRIP.height }, (_, y) => GRIP.get(0, y)).some((c) => c !== null), 'left edge').toBe(true);
    expect(Array.from({ length: GRIP.height }, (_, y) => GRIP.get(GRIP.width - 1, y)).some((c) => c !== null), 'right edge').toBe(true);
    for (const [x, y] of [[0, 0], [grip.w - 1, 0], [0, grip.h - 1], [grip.w - 1, grip.h - 1]]) expect(solid(x, y), `corner ${x},${y}`).toBe(false);
  });

  it('GDD-WLD-19 the liana is drawn in whole game pixels', () => {
    expect(offGrid(VINE)).toEqual([]);
    expect(offGridBesidesOutline(GRIP)).toEqual([]);
  });

  it('GDD-WLD-19 the grip is lit from the upper left', () => {
    const half = GRIP.width / 2;
    const upperLeft = (c) => count(GRIP, c, 0, 0, half, half);
    const lowerRight = (c) => count(GRIP, c, half, half, half, half);
    expect(upperLeft(MOSS_LIT)).toBeGreaterThan(lowerRight(MOSS_LIT));
    expect(lowerRight(MOSS_DEEP)).toBeGreaterThan(upperLeft(MOSS_DEEP));
  });

  it('GDD-WLD-19 the grip has one glint', () => {
    expect(count(GRIP, SUNLIGHT)).toBe(S * S);
    expect(count(GRIP, SUNLIGHT, 0, 0, GRIP.width / 2, GRIP.height / 2)).toBe(S * S);
  });

  it('GDD-WLD-19 the vine repeats with no seam', () => {
    const { h } = LIANA_ART_LAYOUT.vine;
    for (const y of [0, h - 1]) {
      expect([cell(VINE, 2, y), cell(VINE, 3, y)], `row ${y}`).toEqual([MOSS, MOSS_DEEP]);
      for (const x of [0, 1, 4, 5]) expect(cell(VINE, x, y), `leaflet at ${x},${y}`).toBe(null);
    }
    for (let y = 0; y < h; y++) {
      expect([cell(VINE, 2, y), cell(VINE, 3, y)], `row ${y}`).toEqual([MOSS, MOSS_DEEP]);
    }
    // Both sides have a leaflet, one tip in the lit shade.
    expect([0, 1].some((x) => Array.from({ length: h }, (_, y) => cell(VINE, x, y)).some((c) => c !== null))).toBe(true);
    expect([4, 5].some((x) => Array.from({ length: h }, (_, y) => cell(VINE, x, y)).some((c) => c !== null))).toBe(true);
  });

  it("GDD-WLD-19 the vine is green and thick, unlike the Tejedora's thread", () => {
    const { w, h } = LIANA_ART_LAYOUT.vine;
    for (let y = 0; y < h; y++) {
      // moss deep is the stem's right column alone: one game px on every row, and the moss beside it is the stem's other column.
      const deep = Array.from({ length: w }, (_, x) => x).filter((x) => cell(VINE, x, y) === MOSS_DEEP);
      expect(deep, `row ${y}`).toEqual([3]);
      expect(cell(VINE, 2, y), `row ${y}`).toBe(MOSS);
    }
    expect(painted(VINE).has(GOLD)).toBe(false);
    expect(painted(GRIP).has(GOLD)).toBe(false);
  });

  it("GDD-WLD-19 no liana colour is within ΔE 12 of Poncho's body colours", () => {
    // His chromatic colours, from his sprite's own table; his outline, navy and white are left out, as for World 2.
    const body = Object.entries(PONCHO).filter(([k]) => !['#', 'n', 'W'].includes(k)).map(([, c]) => c);
    expect(body).toHaveLength(10);
    const used = new Set([...painted(VINE), ...painted(GRIP)]);
    used.delete(OUTLINE);
    let nearest = Infinity;
    for (const c of used) {
      for (const p of body) {
        expect(deltaE(c, p), `${c} against ${p}`).toBeGreaterThan(12);
        nearest = Math.min(nearest, deltaE(c, p));
      }
    }
    // Measured: the nearest pair is the glint's sunlight against his light fur, 13.0.
    expect(nearest).toBeCloseTo(deltaE('#FFEDB4', '#FBDAB7'), 6);
  });
});
