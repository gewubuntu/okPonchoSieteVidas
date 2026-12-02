import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { OUTLINE } from './enemies1/kit.mjs';
import { BOX, drawLook, FRAME, LOOKS, lookParts, STACK, STUD_TOP, STUDS, WHEELS } from './catorce.mjs';
import { drawFxSheet, FX_LOOKS, STUDS_AT } from './catorce-fx.mjs';
import { buildCatorce, FX_FRAMES } from './make-catorce.mjs';
import { drawMidCasa, ROOF } from './sierra-casa.mjs';
import { SIERRA_PALETTE } from './sierra.mjs';
import { CATORCE, CATORCE_FX } from '../../src/config/tuning';
import { CATORCE_FX_FRAMES, CATORCE_FX_LOOKS, lookOffset } from '../../src/ui/catorceLooks';

// GDD-BOS-04: La Catorce's effects (her tells: smoke, steam, sparks, dust, white studs), drawn by scripts/art/catorce-fx.mjs in World 3's
// colours, not outlined (smoke, sparks and dust outside her box are harmless, GDD-ART-05). The sizes are the plan's Proposed ones; the stack's
// top is measured on her approved drawing (L-072).
const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..', '..', 'assets', 'sprites', 'boss');

/** Art px in a game px. */
const K = 4;
const sheet = drawFxSheet();
const painted = (x0, y0, x1, y1) => {
  const cells = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (sheet.get(x, y) !== null) cells.push([x, y]);
  return cells;
};
/** The painted pixels of look `look`'s cell in the sheet. */
const inCell = (look) => {
  const { x, y, w, h } = FX_FRAMES[look];
  return painted(x * K, y * K, (x + w) * K, (y + h) * K);
};

describe('GDD-BOS-04 La Catorce fx art', { timeout: 240_000 }, () => {
  it("GDD-BOS-04 her stack's top, measured", () => {
    // The topmost painted row over columns 90 to 110 of her drawn rest3 frame facing right (box drawing px), and the middle of the painted run
    // on it: the run's first column to the end of its last. Measured on the drawing: row 0 (her outline; the flared top's polygon starts at
    // row 1), columns 90 to 109, so its middle is at 100.
    const g = drawLook('rest3');
    let top;
    let run = [];
    for (let y = 0; y < g.height && run.length === 0; y++) {
      run = [];
      for (let x = BOX.x0 + 90; x <= BOX.x0 + 110; x++) if (g.get(x, y) !== null) run.push(x - BOX.x0);
      if (run.length > 0) top = y - BOX.y0;
    }
    expect(top).toBe(0);
    expect([run[0], run.at(-1)]).toEqual([90, 109]);
    expect((run[0] + run.at(-1) + 1) / 2).toBe(100);
    expect(STACK).toEqual({ x: 100, top: 0 });
    // The tuning is the drawing's, in game px from her box's middle (32 px in) and top: as the plume's `ahead`.
    expect(CATORCE_FX.stack).toEqual({ ahead: STACK.x / 2 - 32, top: STACK.top / 2 });
    expect(CATORCE_FX.stack).toEqual({ ahead: 18, top: 0 });
    // Her wheels' middles, where the sparks under them are drawn: the drawing's, in game px.
    expect(CATORCE_FX.wheels).toEqual(WHEELS.map((w) => w / 2));
  });

  it('GDD-BOS-04 the fx sheet', () => {
    // The looks, in the order the game names them.
    expect(FX_LOOKS).toEqual(['ring0', 'ring1', 'ring2', 'puff0', 'puff1', 'puff2', 'spark0', 'spark1', 'brake0', 'brake1', 'dust0', 'dust1', 'dust2', 'purga0', 'purga1', 'purga2', 'studs', 'stop', 'stopBroken', 'sleeper', 'shoe', 'mote0', 'mote1', 'grit']);
    expect(CATORCE_FX_LOOKS).toEqual(FX_LOOKS);
    expect(Object.keys(FX_FRAMES)).toEqual(FX_LOOKS);
    // The scene cuts the sheet by `CATORCE_FX_FRAMES`, which it cannot take from the script: the same cells.
    expect(CATORCE_FX_FRAMES).toEqual(FX_FRAMES);
    expect(Object.keys(CATORCE_FX_FRAMES)).toEqual(FX_LOOKS);
    // Each cell (game px): the redraw's sizes (Proposed), big enough to read at game size beside her 64 x 32 and her plume's 6 x 10.
    const size = (look) => [FX_FRAMES[look].w, FX_FRAMES[look].h];
    for (const look of ['ring0', 'ring1', 'ring2']) expect(size(look), look).toEqual([18, 9]);
    for (const look of ['puff0', 'puff1', 'puff2']) expect(size(look), look).toEqual([16, 16]);
    for (const look of ['spark0', 'spark1']) expect(size(look), look).toEqual([6, 4]);
    for (const look of ['brake0', 'brake1']) expect(size(look), look).toEqual([3, 3]);
    for (const look of ['dust0', 'dust1', 'dust2']) expect(size(look), look).toEqual([22, 12]);
    for (const look of ['purga0', 'purga1', 'purga2']) expect(size(look), look).toEqual([48, 12]);
    // The studs' block, columns STUDS[0] - 1 to STUDS[2] + 1 and rows STUD_TOP - 1 to STUD_TOP + 4, padded to whole game px: 7 x 4.
    expect(size('studs')).toEqual([7, 4]);
    expect(STUDS_AT).toEqual({ x: 60, y: 6, w: 14, h: 8 });
    expect([STUDS_AT.x, STUDS_AT.x + STUDS_AT.w]).toEqual([STUDS[0] - 1, STUDS[2] + 3]);
    expect([STUDS_AT.y, STUDS_AT.y + STUDS_AT.h]).toEqual([STUD_TOP - 2, STUD_TOP + 6]);
    expect(CATORCE_FX.studs).toEqual({ x: STUDS_AT.x / 2, y: STUDS_AT.y / 2 });
    // Every look is painted inside its cell, and the sheet holds nothing outside the cells.
    let inside = 0;
    for (const look of FX_LOOKS) {
      const n = inCell(look).length;
      expect(n, look).toBeGreaterThan(0);
      inside += n;
    }
    expect(painted(0, 0, sheet.width, sheet.height).length).toBe(inside);
    // The cells do not overlap and lie in the sheet (L-068: at most 4096 art px each way).
    const boxes = FX_LOOKS.map((l) => FX_FRAMES[l]);
    for (const [i, a] of boxes.entries()) {
      expect([a.x >= 0, a.y >= 0, (a.x + a.w) * K <= sheet.width, (a.y + a.h) * K <= sheet.height], FX_LOOKS[i]).toEqual([true, true, true, true]);
      for (const b of boxes.slice(i + 1)) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, FX_LOOKS[i]).toBe(true);
    }
    expect(sheet.width).toBeLessThanOrEqual(4096);
    expect(sheet.height).toBeLessThanOrEqual(4096);
    // Every colour is one of World 3's 24, and none is the outline: effects are not solid.
    const used = new Set(sheet.cells.filter((c) => c !== null));
    const world3 = new Set(Object.values(SIERRA_PALETTE));
    expect(world3.size).toBe(24);
    for (const c of used) expect(world3.has(c), c).toBe(true);
    expect(used.has(OUTLINE)).toBe(false);
    // La purga: 48 x 12 game px each and painted on its bottom row; the dust too, on the floor; thicker at x 0, the end nearest her.
    for (const look of ['purga0', 'purga1', 'purga2', 'dust0', 'dust1', 'dust2']) {
      const { x, y, w, h } = FX_FRAMES[look];
      expect(painted(x * K, (y + h) * K - 2, (x + w) * K, (y + h) * K).length, `${look} bottom row`).toBeGreaterThan(0);
    }
    for (const look of ['purga0', 'purga1', 'purga2']) {
      const { x, y, w, h } = FX_FRAMES[look];
      const left = painted(x * K, y * K, (x + w / 3) * K, (y + h) * K).length;
      const right = painted((x + (2 * w) / 3) * K, y * K, (x + w) * K, (y + h) * K).length;
      expect(left, look).toBeGreaterThan(2 * right);
      expect(right, look).toBeGreaterThan(0);
    }
    // The three purga frames differ, as do ring, puff and dust: the fade and the roll are drawn.
    const picture = (look) => inCell(look).map(([px, py]) => `${px - FX_FRAMES[look].x * K},${py - FX_FRAMES[look].y * K},${sheet.get(px, py)}`).join(' ');
    for (const family of [['ring0', 'ring1', 'ring2'], ['puff0', 'puff1', 'puff2'], ['dust0', 'dust1', 'dust2'], ['purga0', 'purga1', 'purga2'], ['spark0', 'spark1'], ['brake0', 'brake1']]) {
      expect(new Set(family.map(picture)).size, family.join()).toBe(family.length);
    }
    // The ring is hollow: its middle is empty in frame 0.
    const ring0 = FX_FRAMES.ring0;
    expect(sheet.get((ring0.x + 9) * K, (ring0.y + 4.5) * K)).toBeNull();
    // The drawn frames fill their sizes, in game px (within a drawing px a side, half a game px: the checker of the fading frames can take an edge):
    // a ring 10 x 5, 14 x 7 and 18 x 9, a puff 8, 12 and 16 square, the dust 10 x 6, 16 x 9 and 22 x 12 on the cell's floor, a brake spark 3 x 3 and
    // then 2 x 2, the wheel sparks inside their 6 x 4.
    const extent = (look) => {
      const { x, y } = FX_FRAMES[look];
      const cells = inCell(look);
      const xs = cells.map(([px]) => px);
      const ys = cells.map(([, py]) => py);
      return { w: (Math.max(...xs) - Math.min(...xs) + 1) / K, h: (Math.max(...ys) - Math.min(...ys) + 1) / K, bottom: (Math.max(...ys) + 1) / K - y };
    };
    const drawn = { ring0: [10, 5], ring1: [14, 7], ring2: [18, 9], puff0: [8, 8], puff1: [12, 12], puff2: [16, 16], dust0: [10, 6], dust1: [16, 9], dust2: [22, 12], brake0: [3, 3], brake1: [2, 2] };
    for (const [look, [w, h]] of Object.entries(drawn)) {
      const e = extent(look);
      expect([e.w >= w - 0.5 && e.w <= w, e.h >= h - 0.5 && e.h <= h], `${look} ${e.w} x ${e.h}`).toEqual([true, true]);
    }
    for (const look of ['dust0', 'dust1', 'dust2']) expect(extent(look).bottom, look).toBe(12);
    for (const look of ['spark0', 'spark1']) expect([extent(look).w <= 6, extent(look).h <= 4, extent(look).w >= 3], look).toEqual([true, true, true]);
    // A brake spark's star has a mist white core and lamp amber arms; its second frame is lamp amber alone.
    const colours = (look) => new Set(inCell(look).map(([px, py]) => sheet.get(px, py)));
    expect(colours('brake0')).toEqual(new Set(['#EEF1EA', '#F0A23A']));
    expect(colours('brake1')).toEqual(new Set(['#F0A23A']));
    // The PNG is the sheet: the committed file's bytes are the ones the script makes.
    const built = buildCatorce();
    expect(built['catorce-fx.png'].equals(readFileSync(join(dir, 'catorce-fx.png')))).toBe(true);
    expect([built['catorce-fx.png'].readUInt32BE(16), built['catorce-fx.png'].readUInt32BE(20)]).toEqual([sheet.width, sheet.height]);
  });

  it('GDD-BOS-04 the shed floor and turn frames: stops, pale sleepers, shoe, mote and grit', () => {
    // The sheet grew by rows under the tells' (L-068: 576 x 316 art px, well under 4096), and the tells' cells are the pixels they were: the first 60 game
    // px of rows (240 art px) hash as the sheet before this change (measured, 2026-12-02).
    expect([sheet.width, sheet.height]).toEqual([576, 316]);
    const rgba = Buffer.from(sheet.toRgba());
    expect(createHash('sha256').update(rgba.subarray(0, 576 * 240 * 4)).digest('hex')).toBe('3dcc05f7c9c066abe58d996406f9d9d5e0b5e216348e344229cf51d1afe4a963');
    const size = (look) => [FX_FRAMES[look].w, FX_FRAMES[look].h];
    expect([size('stop'), size('stopBroken'), size('sleeper'), size('shoe'), size('mote0'), size('mote1'), size('grit')]).toEqual([[16, 8], [16, 8], [12, 3], [8, 4], [2, 2], [2, 2], [1, 2]]);
    expect([FX_FRAMES.stop.y, FX_FRAMES.sleeper.y, FX_FRAMES.shoe.y, FX_FRAMES.mote0.y, FX_FRAMES.grit.y]).toEqual([60, 68, 71, 75, 77]);
    const hex = SIERRA_PALETTE;
    const colours = (look) => new Set(inCell(look).map(([px, py]) => sheet.get(px, py)));
    /** The painted extent of `look`, game px from its cell's left and top: { x0, x1, y0, y1 } as half-open ranges, in drawing px halves. */
    const reach = (look) => {
      const { x, y } = FX_FRAMES[look];
      const cells = inCell(look);
      const xs = cells.map(([px]) => (px - x * K) / K);
      const ys = cells.map(([, py]) => (py - y * K) / K);
      return { x0: Math.min(...xs), x1: Math.max(...xs) + 1 / K, y0: Math.min(...ys), y1: Math.max(...ys) + 1 / K };
    };
    // The wheel stop: 8 x 7 game px in the middle 8 of its cell, on its bottom row, in timber with iron; the broken one stays inside the 16-px cell, lower, with a gap
    // between its halves (a column of the cell empty), and on the bottom row.
    expect(CATORCE_FX.stops).toEqual({ x: [40, 432], w: 8, h: 7 });
    expect(reach('stop')).toEqual({ x0: 4, x1: 12, y0: 1, y1: 8 });
    expect(colours('stop')).toEqual(new Set([hex.timberLit, hex.timber, hex.timberDark, hex.steel, ...[hex.ironDark]]));
    const broken = reach('stopBroken');
    expect([broken.x0 >= 0, broken.x1 <= 16, broken.y1, broken.y0 >= 2]).toEqual([true, true, 8, true]);
    const { x: bx, y: by } = FX_FRAMES.stopBroken;
    const emptyColumns = [...Array(16).keys()].filter((c) => painted((bx + c) * K, by * K, (bx + c + 1) * K, (by + 8) * K).length === 0);
    expect(emptyColumns.length).toBeGreaterThanOrEqual(1);
    expect(emptyColumns.some((c) => c > broken.x0 && c < broken.x1)).toBe(true);
    // Her phase 1 and 2 stops (x 80 and 400, her box 64 wide) end where the stop's box starts: 48 and 432.
    expect([CATORCE.stops[0][0] - CATORCE.width / 2, CATORCE.stops[0][1] + CATORCE.width / 2]).toEqual([CATORCE_FX.stops.x[0] + CATORCE_FX.stops.w, CATORCE_FX.stops.x[1]]);
    // The pale sleepers: two of 4 x 3 game px, 4 apart (middles 8 apart, `dropSleepers.gap`), mist white and steel only.
    expect(CATORCE_FX.dropSleepers).toEqual({ x: [54.5, 425.5], gap: 8 });
    expect(reach('sleeper')).toEqual({ x0: 0, x1: 12, y0: 0, y1: 3 });
    const { x: sx, y: sy } = FX_FRAMES.sleeper;
    const band = (c0, c1) => painted((sx + c0) * K, sy * K, (sx + c1) * K, (sy + 3) * K).length;
    expect([band(0, 4), band(4, 8), band(8, 12)]).toEqual([4 * 3 * 16, 0, 4 * 3 * 16]);
    expect(CATORCE_FX.dropSleepers.gap).toBe(4 + 4);
    expect(colours('sleeper')).toEqual(new Set([hex.mistWhite, hex.steel]));
    // The brake shoe: 7 x 3 game px on the bottom of its 8 x 4 cell, in iron dark with a steel rim.
    expect(reach('shoe')).toEqual({ x0: 0.5, x1: 7.5, y0: 1, y1: 4 });
    expect(colours('shoe')).toEqual(new Set([hex.steel, hex.ironDark]));
    // A wheel's middle is 4 px over the floor (the wheels are 8 px across): the shoe starts there.
    expect(CATORCE_FX.shoe).toEqual({ fallSteps: 6, wheels: [0, 2], drop: 4 });
    // A mote of dust: 2 x 2 game px in peak lit alone (no dark speck: it read as a bolt of the shed's wall); its second frame two of its game px on a diagonal.
    expect(colours('mote0')).toEqual(new Set([hex.peakLit]));
    expect(colours('mote1')).toEqual(new Set([hex.peakLit]));
    const m0 = inCell('mote0').length;
    const m1 = inCell('mote1');
    expect(m1.length).toBeLessThan(m0);
    const { x: mx, y: my } = FX_FRAMES.mote1;
    for (const [px, py] of m1) expect((Math.floor((px - mx * K) / K) + Math.floor((py - my * K) / K)) % 2, `mote1 ${px},${py}`).toBe(0);
    // A grain of grit: 1 x 2 game px, ochre shade over rock deep.
    expect(reach('grit')).toEqual({ x0: 0, x1: 1, y0: 0, y1: 2 });
    expect(colours('grit')).toEqual(new Set([hex.ochreShade, hex.rockDeep]));
    // Light from the upper left (GDD-ART-05), on the drawing px grid (2 art px; a game px is 2 x 2 of them) of each cell:
    const dp = (look, x, y) => sheet.get(FX_FRAMES[look].x * K + x * 2, FX_FRAMES[look].y * K + y * 2);
    const rowsOf = (look, w, h) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => dp(look, x, y)));
    // - the chock (its 16 x 14 drawing px at columns 8 to 23, rows 2 to 15 of the cell): its top row and its leftmost pixel of each row timber lit, its rightmost
    //   pixel of each row and its bottom row timber dark, the iron strap in columns 15 and 16 (steel, then iron dark) through every row but the top.
    const chock = rowsOf('stop', 32, 16);
    for (const [y, row] of chock.entries()) {
      const xs = row.flatMap((c, x) => (c === null ? [] : [x]));
      if (y < 2) {
        expect(xs, `stop row ${y}`).toEqual([]);
        continue;
      }
      expect(row[xs[0]], `stop row ${y} lit end`).toBe(y === 15 ? hex.timberDark : hex.timberLit);
      expect(row[xs.at(-1)], `stop row ${y} dark end`).toBe(hex.timberDark);
      if (y > 2) expect([row[15], row[16]], `stop row ${y} strap`).toEqual([hex.steel, hex.ironDark]);
    }
    expect(chock[2].filter((c) => c !== null).slice(0, -1).every((c) => [hex.timberLit, hex.steel, hex.ironDark].includes(c))).toBe(true);
    expect(chock[15].filter((c) => c !== null).every((c) => [hex.timberDark, hex.steel, hex.ironDark].includes(c))).toBe(true);
    // - the broken halves: each column's topmost pixel timber lit or steel, its bottom row timber dark or iron.
    const parts = rowsOf('stopBroken', 32, 16);
    for (let x = 0; x < 32; x++) {
      const ys = parts.flatMap((row, y) => (row[x] === null ? [] : [y]));
      if (ys.length === 0) continue;
      expect([hex.timberLit, hex.steel, hex.ironDark, hex.timber, hex.timberDark].includes(parts[ys[0]][x]), `broken column ${x} top`).toBe(true);
    }
    // - the pale sleepers (24 x 6 drawing px): mist white along the top two rows and down each sleeper's left column, steel in the rest.
    const pale = rowsOf('sleeper', 24, 6);
    for (const [y, row] of pale.entries()) for (const [x, c] of row.entries()) expect(c, `sleeper ${x},${y}`).toBe(x % 16 >= 8 ? null : y < 2 || x % 16 === 0 ? hex.mistWhite : hex.steel);
    // - the shoe (14 x 6 drawing px at column 1, row 2 of its 16 x 8): steel along the top of each column and down its lit end, iron dark below.
    const iron = rowsOf('shoe', 16, 8);
    for (let x = 1; x < 15; x++) {
      const ys = iron.flatMap((row, y) => (row[x] === null ? [] : [y]));
      expect([iron[ys[0]][x], ys.at(-1)], `shoe column ${x}`).toEqual([hex.steel, 7]);
      expect(ys.slice(1).every((y) => iron[y][x] === (x === 1 ? hex.steel : hex.ironDark)), `shoe column ${x} body`).toBe(true);
    }
    expect([iron[2][0], iron[2][15]]).toEqual([null, null]);
    // - the mote (4 x 4 drawing px: three of its four game px lit, the bottom right clear; fading, the diagonal of two) and the grit (2 x 4: ochre shade over rock deep).
    const motePic = (look) => rowsOf(look, 4, 4).map((r) => r.map((c) => (c === null ? '.' : c === hex.peakLit ? 'P' : '?')).join(''));
    expect(motePic('mote0')).toEqual(['PPPP', 'PPPP', 'PP..', 'PP..']);
    expect(motePic('mote1')).toEqual(['PP..', 'PP..', '..PP', '..PP']);
    expect(rowsOf('grit', 2, 4).map((r) => r.map((c) => (c === hex.ochreShade ? 'S' : c === hex.rockDeep ? 'K' : '.')).join(''))).toEqual(['SS', 'SS', 'KK', 'KK']);
    // The two stop frames differ, and the mote's.
    const picture = (look) => inCell(look).map(([px, py]) => `${px - FX_FRAMES[look].x * K},${py - FX_FRAMES[look].y * K},${sheet.get(px, py)}`).join(' ');
    expect(new Set(['stop', 'stopBroken'].map(picture)).size).toBe(2);
    expect(new Set(['mote0', 'mote1'].map(picture)).size).toBe(2);
  });

  it("GDD-BOS-04 the trusses' dust leaves the tie beam's underside, measured on the shed's wall", () => {
    // The shed's back wall (`drawMidCasa`, art px, 4 to a game px) at a column clear of arches: the tie beam is timber over its rows, and the first row below it is
    // the stone's top course. Measured 2026-12-02: the beam's last timber row is game y 44 (ROOF.bottom 40 + 5 - 1), so its underside is y 45.
    const wall = drawMidCasa();
    const x = 100 * 4 + 1;
    const timber = new Set([SIERRA_PALETTE.timberLit, SIERRA_PALETTE.timber, SIERRA_PALETTE.timberDark].map((c) => c.toLowerCase()));
    let last = 0;
    for (let y = 0; y < 60; y++) if (timber.has(String(wall.get(x, y * 4 + 1)).toLowerCase())) last = y;
    expect(last).toBe(44);
    expect(ROOF.bottom + ROOF.beam).toBe(45);
    expect(CATORCE_FX.truss.y).toBe(last + 1);
    expect(CATORCE_FX.truss).toMatchObject({ y: 45, count: 8, dy: [0, 6, 2, 9, 4, 1, 7, 3], fall: [34, 46, 40, 50, 36, 44, 38, 48], life: 150, frame: 75 });
    for (const table of [CATORCE_FX.truss.dy, CATORCE_FX.truss.fall, CATORCE_FX.truss.sway]) expect(table).toHaveLength(CATORCE_FX.truss.count);
    expect(CATORCE_FX.grit).toEqual({ every: 6, at: [3, 7, 11, 14], fall: 120 });
  });

  it('GDD-BOS-04 the studs overlay covers her studs', () => {
    expect(CATORCE_FX_LOOKS).toContain('studs');
    // lookOffset is lookParts's dx and dy, in game px (a drawing px is half), over all 49 looks.
    expect(LOOKS).toHaveLength(49);
    for (const look of LOOKS) {
      const [parts] = lookParts(look);
      expect(lookOffset(look), look).toEqual({ dx: (parts.dx ?? 0) / 2, dy: (parts.dy ?? 0) / 2 });
    }
    const studs = FX_FRAMES.studs;
    const overlay = (() => {
      const g = [];
      for (let y = 0; y < studs.h * 2; y++) for (let x = 0; x < studs.w * 2; x++) g.push(sheet.get(studs.x * K + x * 2, studs.y * K + y * 2));
      return { get: (x, y) => (x >= 0 && y >= 0 && x < studs.w * 2 && y < studs.h * 2 ? g[y * studs.w * 2 + x] : null) };
    })();
    // The three studs' pixels in a frame facing right: STUDS[i] - 1 to + 1 across, STUD_TOP to + 4 down, in box drawing px.
    const studPixels = STUDS.flatMap((s) => [-1, 0, 1].flatMap((c) => [0, 1, 2, 3, 4].map((r) => [s + c, STUD_TOP + r])));
    expect(studPixels).toHaveLength(45);
    // The kinds of frame she can show while armoured: her telegraph (plain and red), her charge.
    const armoured = LOOKS.filter((l) => /^(spin|spinRed|run)\d_\d$/.test(l));
    expect(armoured).toHaveLength(36);
    for (const look of armoured) {
      const { dx, dy } = lookOffset(look);
      for (const left of [false, true]) {
        const frame = drawLook(look, left);
        const name = `${look} ${left ? 'left' : 'right'}`;
        // A frame x for a drawing x facing right: mirrored over the frame for the left.
        const at = (x) => (left ? FRAME.w - 1 - x : x);
        for (const [c, r] of studPixels) {
          const x = at(BOX.x0 + c + dx * 2);
          const y = BOX.y0 + r + dy * 2;
          // The frame has a stud's pixel there: mist or steel, or the red flash over them.
          const colour = frame.get(x, y);
          expect(look.startsWith('spinRed') ? ['#D8473A'] : ['#EEF1EA', '#93A0AE'], `${name} frame ${c},${r}`).toContain(colour);
          // The overlay, placed at the look's offset (mirrored for the left), is painted there.
          const ox = left ? FRAME.w - (BOX.x0 + STUDS_AT.x + dx * 2) - STUDS_AT.w : BOX.x0 + STUDS_AT.x + dx * 2;
          const cx = left ? STUDS_AT.w - 1 - (x - ox) : x - ox;
          expect(overlay.get(cx, y - (BOX.y0 + STUDS_AT.y + dy * 2)), `${name} overlay ${c},${r}`).not.toBeNull();
        }
      }
    }
    // The overlay is mist white all over and glints above each stud's middle, one drawing px.
    const overlayColours = new Set();
    for (let y = 0; y < studs.h * 2; y++) for (let x = 0; x < studs.w * 2; x++) if (overlay.get(x, y)) overlayColours.add(overlay.get(x, y));
    expect([...overlayColours]).toEqual(['#EEF1EA']);
    for (const s of STUDS) expect(overlay.get(s - STUDS_AT.x, STUD_TOP - 1 - STUDS_AT.y), `glint ${s}`).not.toBeNull();
  });
});
