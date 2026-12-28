import { describe, expect, it } from 'vitest';
import { UI_LOOK } from '../config/tuning';
import { textWidth } from '../ui/pixelFont';
import { chipTag, type TagPicture } from './chipTag';
import { chipBox } from './playerLayout';

const { ink, navy, cream, red, redLight, blue, crimson } = UI_LOOK;
const SHORT = '0x19e7\u2026ff2a';
/** The drop with no inset: the cloth's top (27) under the threads' (17). 'Guest' is 29 px wide, so w is 64 and the cloth's top left is drawing px (2, 20). */
const DROP = 10;

/** The rects painted in order into a grid of colours, null where nothing is painted; a rect outside the picture fails. */
function paint(tag: TagPicture): (string | null)[][] {
  const grid = Array.from({ length: tag.height }, () => Array<string | null>(tag.width).fill(null));
  for (const r of tag.rects) {
    expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= tag.width && r.y + r.h <= tag.height, JSON.stringify(r)).toBe(true);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) grid[y]![x] = r.color;
  }
  return grid;
}
const guest = (chosen: boolean) => paint(chipTag('Guest', chosen, 64, DROP));
/** The x of a row's pixels of a colour (all painted ones where none is asked). */
const xs = (row: (string | null)[], color?: string) => row.flatMap((c, x) => (c !== null && (color === undefined || c === color) ? [x] : []));
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('GDD-UI-06 the player chip as a woven tag', () => {
  it("GDD-UI-06 the picture's size", () => {
    // 2 * (64 + 2) wide; 2 * (10 + 19 + 4 + 1) high, and 18 game px more with a top inset of 18.
    expect(chipTag('Guest', false, 64, DROP)).toMatchObject({ width: 132, height: 68 });
    expect(chipTag('Guest', false, 64, 28).height).toBe(104);
  });

  it('GDD-UI-06 the tag is navy, and red when it is chosen', () => {
    const plain = guest(false);
    const chosen = guest(true);
    const at = (x: number, y: number) => [plain[y]![x], chosen[y]![x]];
    expect(at(6, 44), 'cloth').toEqual([navy, red]);
    expect(at(17, 28), 'the band between its points').toEqual([blue, crimson]);
    expect(at(10, 59), 'the points').toEqual([red, cream]);
    for (const y of [20, 21]) expect(at(6, y), `the top line ${y}`).toEqual([cream, cream]);
    for (const y of [56, 57]) expect(at(6, y), `the bottom line ${y}`).toEqual([cream, cream]);
  });

  it('GDD-ART-07 an outline runs round it', () => {
    for (const label of ['Guest', SHORT]) {
      for (const chosen of [false, true]) {
        const grid = paint(chipTag(label, chosen, chipBox(textWidth(label)).w, DROP));
        const empty = (x: number, y: number) => (grid[y]?.[x] ?? null) === null;
        const bare: string[] = [];
        grid.forEach((row, y) =>
          row.forEach((color, x) => {
            // The threads' cut top row has nothing above it by design.
            if (color === null || color === ink) return;
            if (empty(x - 1, y) || empty(x + 1, y) || empty(x, y + 1) || (y > 0 && empty(x, y - 1))) bare.push(`${x},${y}`);
          }),
        );
        expect(bare, `${label} ${chosen}`).toEqual([]);
      }
    }
    // 1 game px thick under the points too: the last row is ink, 6 drawing px wide under each tip.
    const last = guest(false)[67]!;
    expect(xs(last)).toEqual(range(0, 7).flatMap((i) => range(7 + 16 * i, 12 + 16 * i)));
    expect(xs(last, ink)).toEqual(xs(last));
  });

  it('GDD-UI-06 it hangs on two twisted threads', () => {
    const grid = guest(false);
    // Rows 18 and 19 are the cloth's outline's, over the threads.
    for (let y = 0; y < 18; y++) {
      const row = grid[y]!;
      expect(xs(row), `row ${y}`).toEqual([...range(16, 21), ...range(110, 115)]);
      for (const x of [16, 17, 20, 21, 110, 111, 114, 115]) expect(row[x], `${x},${y}`).toBe(ink);
      // A square a game px from the top down: red, red, redLight, repeating.
      const core = Math.floor(y / 2) % 3 === 2 ? redLight : red;
      for (const x of [18, 19, 112, 113]) expect(row[x], `${x},${y}`).toBe(core);
    }
    expect([grid[0]![18], grid[3]![18], grid[4]![18], grid[5]![18], grid[6]![18]]).toEqual([red, red, redLight, redLight, red]);
  });

  it('GDD-UI-06 the tag is the same from left and right', () => {
    for (const w of [64, 88]) {
      for (const chosen of [false, true]) {
        paint(chipTag('', chosen, w, DROP)).forEach((row, y) => expect(row.map((_, x) => row[row.length - 1 - x]), `w ${w} row ${y}`).toEqual(row));
      }
    }
  });

  it('GDD-UI-06 points of 8 px run along the whole edge', () => {
    const grid = guest(false);
    expect(xs(grid[58]!, red)).toEqual(range(2, 129));
    expect(xs(grid[65]!, red)).toEqual(range(0, 7).flatMap((i) => [2 + 16 * i + 7, 2 + 16 * i + 8]));
    // The band's cream points: whole on their first row, 4 drawing px of each 16 on their last (k = 6).
    expect(xs(grid[22]!, cream)).toEqual(range(2, 129));
    expect(xs(grid[28]!, cream)).toEqual(range(0, 7).flatMap((i) => range(2 + 16 * i + 6, 2 + 16 * i + 9)));
  });

  it('GDD-UI-06 the name stands in the middle', () => {
    const plain = guest(false);
    const chosen = guest(true);
    // Between the band (rows 22 to 29) and the bottom line (56 and 57) the only cream is the name's: 29 px wide in 64, 8 px under the cloth's top.
    const text = range(32, 55).flatMap((y) => xs(plain[y]!, cream).map((x) => ({ x, y })));
    expect(Math.min(...text.map((p) => p.x))).toBe(2 + 35);
    expect(Math.max(...text.map((p) => p.x))).toBe(2 + 35 + 58 - 1);
    expect(Math.min(...text.map((p) => p.y))).toBe(36);
    expect(Math.max(...text.map((p) => p.y))).toBeGreaterThanOrEqual(51);
    // Left of the G's stem: the cloth where it is plain, the text's outline where it is chosen.
    expect(plain[42]![37]).toBe(cream);
    expect([plain[42]![36], chosen[42]![36]]).toEqual([navy, ink]);
  });
});
