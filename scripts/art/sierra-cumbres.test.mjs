import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SIERRA_CUMBRES } from '../../src/config/tuning';
import { buildCumbres } from './make-sierra.mjs';
import { CUMBRES_BANK, CUMBRES_FOOT, drawBankImage, drawFarCumbres, drawMidCumbres, RIDGES, ridgeCrest, TRESTLE } from './sierra-cumbres.mjs';
import { CLOUD_BOXES, drawGround, FAR, MID } from './sierra.mjs';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'sierra');

// GDD-ART-06: World 3's 24 colours, in the GDD's table's order, written here rather than read back from the script (L-011).
const GDD = [
  '#527391', '#8AA5B8', '#BFCDD2', // sky top, sky middle, sky horizon
  '#EEF1EA', // mist white
  '#A9B8AC', '#7F9488', '#5B7067', // peak lit, peak base, peak shade
  '#24403A', '#3F6350', // pine deep, pine green
  '#A3A85A', // zacate
  '#EDCB86', '#CC983F', '#9A6A2C', // ochre light, ochre, ochre shade
  '#5A3B28', // rock deep
  '#A89480', '#75614F', '#43362F', // timber lit, timber, timber dark
  '#93A0AE', '#353A48', // steel, iron dark
  '#B0562E', // rust
  '#221D2E', '#3D3650', '#5C5269', // gallery deep, gallery base, gallery lit
  '#F0A23A', // lamp amber
];
const [, SKY_MID, SKY_HORIZON, MIST, PEAK_LIT, PEAK, PEAK_SHADE, PINE_DEEP, PINE, , , OCHRE] = GDD;
const TIMBER_DARK = '#43362F';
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
/** The colour of the game pixel (x, y) of a strip whose top is at game row `top`. */
const at = (grid, top, x, y) => grid.get(x * 4, (y - top) * 4);

/** CIE L*a*b* (D65) of a colour, as `scripts/art/sierra.test.mjs` works it out. */
function lab(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(lin);
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const [fx, fy, fz] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883].map(f);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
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

const far = drawFarCumbres();
const mid = drawMidCumbres();
const bank = drawBankImage();

describe('GDD-ART-06 the heights set, 3-3 Las Cumbres', () => {
  it('GDD-ART-06 cumbres files: cloud-3.png, far-cumbres.png and mid-cumbres.png are what the drawing gives, at 1920 x 464 and 1920 x 304', () => {
    const built = buildCumbres();
    expect(Object.keys(built).sort()).toEqual(['cloud-3.png', 'far-cumbres.png', 'mid-cumbres.png']);
    for (const [name, bytes] of Object.entries(built)) expect(bytes.equals(readFileSync(join(dir, name))), name).toBe(true);
    expect([far.width, far.height]).toEqual([1920, 464]);
    expect([mid.width, mid.height]).toEqual([1920, 304]);
    // The same bands as the canyon's strips: the far one from game y 84, the mid one from 148.
    expect([FAR.top, FAR.h, MID.top, MID.h]).toEqual([84, 116, 148, 76]);
  });

  it('GDD-ART-06 cumbres colours: only World 3\'s 24, no outline', () => {
    expect(painted(far)).toEqual(new Set([PEAK_LIT, PEAK, PEAK_SHADE, SKY_HORIZON]));
    expect(painted(mid)).toEqual(new Set([PEAK_SHADE, PEAK, PINE, PINE_DEEP, TIMBER_DARK]));
    expect(painted(bank)).toEqual(new Set([MIST, SKY_HORIZON]));
    for (const grid of [far, mid, bank]) {
      expect(painted(grid).has(NEAR_BLACK)).toBe(false);
      for (const c of painted(grid)) expect(GDD, c).toContain(c);
    }
  });

  it('GDD-ART-06 cumbres whole pixels: drawn in 4 x 4 art pixels', () => {
    for (const [name, grid] of Object.entries({ far, mid, bank })) expect(offGrid(grid), name).toEqual([]);
  });

  it('GDD-ART-06 cumbres seams: the far and mid strips tile without a seam', () => {
    for (const [name, strip] of Object.entries({ far, mid })) {
      // Column 1919 runs on into column 0: their first rows within a game px, and every column painted from there to the strip's bottom.
      expect(Math.abs(firstPainted(strip, 0) - firstPainted(strip, 1919)), name).toBeLessThanOrEqual(4);
      for (const x of [0, 1919]) expect(column(strip, x).slice(firstPainted(strip, x)).every((c) => c !== null), `${name} ${x}`).toBe(true);
    }
    // Each ridge's profile meets itself across the seam.
    RIDGES.forEach((_, k) => expect(Math.abs(ridgeCrest(k, 479) - ridgeCrest(k, 0)), `ridge ${k}`).toBeLessThanOrEqual(1));
  });

  it('GDD-ART-06 cumbres far: four ridges, crests between y 120 and 170, each paler than the one in front, the back one a checker with sky horizon', () => {
    // The topmost painted row (screen y = 84 + row) over all columns: no higher than 120, and a back ridge crest reaches 130 or higher
    // (3-1's farther range's crest is near 96, so more sky shows).
    const tops = Array.from({ length: 480 }, (_, x) => firstPainted(far, x * 4) / 4 + 84);
    expect(Math.min(...tops)).toBeGreaterThanOrEqual(120);
    expect(Math.min(...tops)).toBeLessThanOrEqual(130);
    // Four ridges back to front, each paler than the one in front: the back one peak lit in a checker with sky horizon (a mean of 73 and
    // 82 in L*, paler than peak lit), then peak lit, peak base, peak shade.
    expect(RIDGES).toHaveLength(4);
    expect(RIDGES.map((r) => r.colour)).toEqual([PEAK_LIT, PEAK_LIT, PEAK, PEAK_SHADE]);
    expect(RIDGES[0].checker).toBe(SKY_HORIZON);
    expect(RIDGES.slice(1).every((r) => r.checker === undefined)).toBe(true);
    const lightness = RIDGES.map((r) => (r.checker === undefined ? lab(r.colour)[0] : (lab(r.colour)[0] + lab(r.checker)[0]) / 2));
    for (let k = 1; k < 4; k++) expect(lightness[k], `ridge ${k} darker than ${k - 1}`).toBeLessThan(lightness[k - 1]);
    // Each ridge's band, as GDD-ART-06 writes them, back to front.
    expect(RIDGES.map((r) => r.crest)).toEqual([[120, 130], [131, 142], [143, 156], [157, 170]]);
    // Each ridge's crests inside 120 to 170 and each ridge's band lower than the one behind it.
    RIDGES.forEach((r, k) => {
      expect(r.crest[0], `ridge ${k}`).toBeGreaterThanOrEqual(120);
      expect(r.crest[1], `ridge ${k}`).toBeLessThanOrEqual(170);
      if (k > 0) expect(r.crest[0], `ridge ${k} lower than ${k - 1}`).toBeGreaterThan(RIDGES[k - 1].crest[1]);
      for (let x = 0; x < 480; x++) {
        expect(ridgeCrest(k, x), `ridge ${k} at ${x}`).toBeGreaterThanOrEqual(r.crest[0]);
        expect(ridgeCrest(k, x), `ridge ${k} at ${x}`).toBeLessThanOrEqual(r.crest[1]);
      }
    });
    // The front ridge is peak shade from its crest to the strip's bottom, its crest between 157 and 170 in every column.
    for (let x = 0; x < 480; x++) {
      let row = 115;
      while (row > 0 && at(far, 84, x, 84 + row - 1) === PEAK_SHADE) row--;
      expect(84 + row, `front crest at ${x}`).toBeGreaterThanOrEqual(157);
      expect(84 + row, `front crest at ${x}`).toBeLessThanOrEqual(170);
      expect(84 + row, `front crest at ${x}`).toBe(ridgeCrest(3, x));
    }
    // The strip's bottom row is all peak shade, so it meets the foot (peak shade) without a line.
    expect(new Set(Array.from({ length: 1920 }, (_, x) => far.get(x, 463)))).toEqual(new Set([PEAK_SHADE]));
    // The back ridge is a checker of peak lit and sky horizon: inside its body, away from the nearer ridges and their mist, both lie in
    // a (x + y) % 2 checker.
    let checked = 0;
    for (let x = 0; x < 480; x++) {
      for (let y = ridgeCrest(0, x); y < ridgeCrest(1, x) - 3; y++) {
        expect(at(far, 84, x, y), `back ridge at ${x},${y}`).toBe((x + y) % 2 === 0 ? PEAK_LIT : SKY_HORIZON);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(1000);
    // Over the back ridge the mist is sky horizon all through: the 3 rows above the next ridge's crest, where the back ridge is painted.
    let backMist = 0;
    for (let x = 0; x < 480; x++) {
      for (let y = Math.max(ridgeCrest(1, x) - 3, ridgeCrest(0, x)); y < ridgeCrest(1, x); y++) {
        expect(at(far, 84, x, y), `back mist at ${x},${y}`).toBe(SKY_HORIZON);
        backMist++;
      }
    }
    expect(backMist).toBeGreaterThan(1000);
    // Mist lies in the valleys: a pixel of sky horizon within 3 rows above the crest of the ridge in front, inside the peak lit ridge's body,
    // and one of peak lit within 3 rows above the crest of the ridge in front, inside the peak base ridge's body, in at least 3 of every 4
    // sixteenths of the strip.
    const mistIn = (k, colour) => {
      const found = Array.from({ length: 16 }, () => false);
      for (let x = 0; x < 480; x++) {
        for (let y = Math.max(ridgeCrest(k + 1, x) - 3, ridgeCrest(k, x)); y < ridgeCrest(k + 1, x); y++) if (at(far, 84, x, y) === colour) found[x >> 5] = true;
      }
      return found;
    };
    for (const found of [mistIn(1, SKY_HORIZON), mistIn(2, PEAK_LIT)]) {
      for (let i = 0; i < 16; i += 4) expect(found.slice(i, i + 4).filter(Boolean).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('GDD-ART-06 cumbres foot: peak shade, hazier than the canyon\'s pine deep', () => {
    expect(CUMBRES_FOOT).toBe('#5B7067');
    expect(lab(CUMBRES_FOOT)[0] - lab(PINE_DEEP)[0]).toBeGreaterThanOrEqual(15);
    expect(SIERRA_CUMBRES.footColour).toBe(0x5b7067);
  });

  it('GDD-ART-06 cumbres mid: crags, pine tops and a timber trestle, filled from y 200 down, peak shade at the foot', () => {
    // No gap from game y 200 (art row (200 - 148) * 4 = 208) to the bottom, in any column.
    const gaps = [];
    for (let x = 0; x < 1920; x++) for (let y = (200 - 148) * 4; y < 304; y++) if (mid.get(x, y) === null) gaps.push(`${x},${y}`);
    expect(gaps).toEqual([]);
    // The foot: the last four game rows (art rows 288 to 303) all peak shade, the crags' body above them peak shade too, so the strip goes into it flat (no checker).
    for (let x = 0; x < 1920; x++) for (let y = 288; y < 304; y++) expect(mid.get(x, y), `foot ${x},${y}`).toBe(PEAK_SHADE);
    // The crags' tops between y 160 and 200.
    const tops = Array.from({ length: 480 }, (_, x) => firstPainted(mid, x * 4) / 4 + 148);
    expect(Math.min(...tops)).toBeGreaterThanOrEqual(160);
    expect(Math.max(...tops)).toBeLessThanOrEqual(200);
    // The tops of pines in pine green, no tip above y 188.
    const pineRows = [];
    for (let y = 0; y < 304; y += 4) for (let x = 0; x < 1920; x += 4) if (mid.get(x, y) === PINE) pineRows.push(148 + y / 4);
    expect(pineRows.length).toBeGreaterThan(0);
    expect(Math.min(...pineRows)).toBeGreaterThanOrEqual(188);
    expect(Math.min(...pineRows)).toBeLessThanOrEqual(208);
    // The trestle: timber dark only inside its box, 40 px wide and 14 tall (GDD-ART-06), and see-through between its timbers.
    const w = TRESTLE.x1 - TRESTLE.x0, h = TRESTLE.y1 - TRESTLE.y0;
    expect({ w, h }).toEqual({ w: 40, h: 14 });
    let timber = 0, outside = 0, seeThrough = 0;
    for (let y = 148; y < 224; y++) {
      for (let x = 0; x < 480; x++) {
        const c = at(mid, 148, x, y);
        const inside = x >= TRESTLE.x0 && x < TRESTLE.x1 && y >= TRESTLE.y0 && y < TRESTLE.y1;
        if (c === TIMBER_DARK) (inside ? timber++ : outside++);
        if (inside && c === null) seeThrough++;
      }
    }
    expect(timber).toBeGreaterThan(0);
    expect(outside).toBe(0);
    expect(seeThrough).toBeGreaterThan(0);
    // Its two ends are seated on two crag shoulders at the same height: the deck's first four columns and last five rest on painted rock
    // (not timber) in the row under the deck, and between them nothing but its posts lies in that row.
    const under = TRESTLE.y0 + 4;
    for (let x = TRESTLE.x0; x < TRESTLE.x0 + 4; x++) expect([PEAK_SHADE, PEAK, PINE_DEEP], `left seat ${x}`).toContain(at(mid, 148, x, under));
    for (let x = TRESTLE.x1 - 5; x < TRESTLE.x1; x++) expect([PEAK_SHADE, PEAK, PINE_DEEP], `right seat ${x}`).toContain(at(mid, 148, x, under));
    for (let x = TRESTLE.x0 + 4; x < TRESTLE.x1 - 5; x++) expect([null, TIMBER_DARK], `gap ${x}`).toContain(at(mid, 148, x, under));
  });

  it('GDD-ART-06 cumbres value hierarchy: far softer than mid, mid softer than the ground', () => {
    const [f, m, g] = [far, mid, drawGround()].map(largestStep);
    // Measured: far 28.0 (peak shade beside peak lit, in the mist over peak base), mid 35.6 (timber dark, the deck, beside the peak base rim; pine
    // deep beside peak base is 34.6), the canyon's ground sheet 55.2 (ochre light beside rock deep).
    expect([f, m, g].map((v) => Math.round(v * 10) / 10)).toEqual([28, 35.6, 55.2]);
    expect(f).toBeLessThan(m);
    expect(m).toBeLessThan(g);
  });

  it('GDD-ART-06 cumbres mid against the ground: each colour covering a tenth or more of the mid strip is at least 15 L* darker than ochre', () => {
    const opaque = mid.cells.filter((c) => c !== null);
    const share = (c) => (100 * opaque.filter((p) => p === c).length) / opaque.length;
    // Measured (L-072), share of the opaque pixels and L* (ochre 66.3): peak shade 74.7% (45.3, ΔL 21), pine deep 16.9% (24.8, 41.5), pine
    // green 4.8% (38.8, 27.4), peak base 2.6% (59.4, 6.9), timber dark 1.1% (~24). The crags' mass keeps the 15 L*; peak base, the rim of the
    // faces to the upper left, is detail under a tenth, as the pines' boughs and the trestle are.
    expect([PEAK_SHADE, PINE_DEEP, PINE, PEAK, TIMBER_DARK].map((c) => Math.round(share(c) * 10) / 10)).toEqual([74.7, 16.9, 4.8, 2.6, 1.1]);
    const mass = [...painted(mid)].filter((c) => share(c) >= 10);
    expect(mass.sort()).toEqual([PEAK_SHADE, PINE_DEEP].sort());
    for (const c of mass) expect(lab(OCHRE)[0] - lab(c)[0], c).toBeGreaterThanOrEqual(15);
    // Peak base, the nearest to the ground, is a rim and stays under a tenth.
    expect(share(PEAK)).toBeLessThan(10);
  });

  it('GDD-ART-06 cumbres bank: a low bank about 96 x 10 between y 96 and 106, mist white on top, sky horizon on its flat underside', () => {
    const { x, y, w, h } = CUMBRES_BANK;
    expect(Math.abs(w - 96)).toBeLessThanOrEqual(2);
    expect(Math.abs(h - 10)).toBeLessThanOrEqual(1);
    expect(y).toBeGreaterThanOrEqual(96);
    expect(y + h).toBeLessThanOrEqual(106);
    expect(x).toBeGreaterThanOrEqual(1);
    expect(x + w).toBeLessThanOrEqual(479);
    expect([bank.width, bank.height]).toEqual([w * 4, h * 4]);
    // Flat underneath: the bottom row's painted pixels are all sky horizon, and the top of the bank is mist white.
    const bottom = Array.from({ length: bank.width }, (_, i) => bank.get(i, bank.height - 1)).filter((c) => c !== null);
    expect(bottom.length).toBeGreaterThan(0);
    expect(new Set(bottom)).toEqual(new Set([SKY_HORIZON]));
    expect(painted(bank).has(MIST)).toBe(true);
    expect(painted(bank).has(SKY_MID)).toBe(false);
    // Light from the upper left: sky horizon on the lower right rim (the last four game rows, where the cell down and to the right, or two
    // across, is empty), mist white everywhere else: above those rows, and in them where the cell lies inside the bank.
    const cell = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? null : bank.get(i * 4, j * 4));
    let rim = 0, lit = 0;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if (cell(i, j) === null) continue;
        const onRim = j >= h - 4 && (cell(i + 1, j + 1) === null || cell(i + 2, j + 1) === null);
        expect(cell(i, j), `bank cell ${i},${j}`).toBe(onRim ? SKY_HORIZON : MIST);
        if (onRim) rim++;
        else if (j >= h - 4) lit++;
      }
    }
    expect(rim).toBeGreaterThan(w);
    expect(lit).toBeGreaterThan(0);
    // The game puts the bank where the drawing has it: the canyon's three streaks, then the bank.
    expect(SIERRA_CUMBRES.clouds).toEqual([...CLOUD_BOXES.map((b) => ({ x: b.x, y: b.y })), { x, y }]);
    // Where GDD-ART-06 puts it.
    expect({ x, y }).toEqual({ x: 148, y: 96 });
  });
});
