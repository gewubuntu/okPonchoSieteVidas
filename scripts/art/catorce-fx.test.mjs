import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { OUTLINE } from './enemies1/kit.mjs';
import { BOX, drawLook, FRAME, LOOKS, lookParts, STACK, STUD_TOP, STUDS, WHEELS } from './catorce.mjs';
import { drawFxSheet, FX_LOOKS, STUDS_AT } from './catorce-fx.mjs';
import { buildCatorce, FX_FRAMES } from './make-catorce.mjs';
import { SIERRA_PALETTE } from './sierra.mjs';
import { CATORCE_FX } from '../../src/config/tuning';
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
    expect(FX_LOOKS).toEqual(['ring0', 'ring1', 'ring2', 'puff0', 'puff1', 'puff2', 'spark0', 'spark1', 'brake0', 'brake1', 'dust0', 'dust1', 'dust2', 'purga0', 'purga1', 'purga2', 'studs']);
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
