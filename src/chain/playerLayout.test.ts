import { describe, expect, it } from 'vitest';
import { PLAYER_CHIP, PLAYER_MENU } from '../config/tuning';
import { layoutSettingsMenu } from '../ui/settingsMenu';
import { chipAt, chipBox, layoutPlayerMenu, noteY, playerMenuItemAt } from './playerLayout';

describe('GDD-UI-06 the chip and the player screen laid out', () => {
  it('the placeholder numbers', () => {
    expect(PLAYER_CHIP).toEqual({ left: 16, top: 22, height: 20, face: 16, gap: 4, padRight: 6, fontSize: 10, tapCssPx: 48, faceCrop: { x: 68, y: 48, w: 84, h: 84 } });
    expect(PLAYER_MENU).toEqual({ noteGap: 6 });
  });

  it('chipBox', () => {
    // textX = 18 + 16 + 4 = 38; w = 38 + 30 + 6 - 16 = 58.
    expect(chipBox(30)).toEqual({ x: 16, y: 22, h: 20, faceX: 18, faceY: 24, textX: 38, textY: 32, w: 58 });
  });

  it('chipBox moves right by the left inset and down by the top inset', () => {
    // x = 16 + 12, y = 22 + 3, faceX = 18 + 12, faceY = 24 + 3, textX = 38 + 12, textY = 32 + 3; the size is the same.
    expect(chipBox(30, { left: 12, top: 3, right: 0, bottom: 0 })).toEqual({ x: 28, y: 25, h: 20, faceX: 30, faceY: 27, textX: 50, textY: 35, w: 58 });
  });

  it('chipAt edges', () => {
    // At 4 CSS px per game px 48 CSS px are 12 game px, under the box both ways: the tap area is the box.
    const box = chipBox(30);
    expect(chipAt(box, 16, 22, 4)).toBe(true);
    expect(chipAt(box, 73, 41, 4)).toBe(true);
    expect(chipAt(box, 74, 22, 4)).toBe(false);
    expect(chipAt(box, 16, 42, 4)).toBe(false);
    expect(chipAt(box, 15, 22, 4)).toBe(false);
    expect(chipAt(box, 16, 21, 4)).toBe(false);
  });

  it('GDD-CTL-03 the chip is tapped in at least 48 CSS px each way', () => {
    // At 1.6 CSS px per game px 48 CSS px are 30 game px: the 20 px box (y 22 to 42) is read from y 17 to 47, about its middle 32; the box
    // is wider than 30 px, so its width stays.
    const box = chipBox(30);
    expect(chipAt(box, 20, 17, 1.6)).toBe(true);
    expect(chipAt(box, 20, 16.9, 1.6)).toBe(false);
    expect(chipAt(box, 20, 46.9, 1.6)).toBe(true);
    expect(chipAt(box, 20, 47, 1.6)).toBe(false);
    expect(chipAt(box, 15, 30, 1.6)).toBe(false);
    // At 1 CSS px per game px a chip 28 px wide (no text) is read 48 px wide about its middle x 30: x 6 to 54.
    const narrow = chipBox(0);
    expect(narrow.w).toBe(28);
    expect(chipAt(narrow, 6, 32, 1)).toBe(true);
    expect(chipAt(narrow, 5.9, 32, 1)).toBe(false);
    expect(chipAt(narrow, 53.9, 32, 1)).toBe(true);
    expect(chipAt(narrow, 54, 32, 1)).toBe(false);
  });

  it("the player rows have the settings rows' geometry", () => {
    for (const css of [4, 1]) {
      const rows = layoutPlayerMenu(css);
      const first = layoutSettingsMenu(css)[0]!;
      expect(rows.map((r) => r.item)).toEqual(['account', 'hero', 'back']);
      rows.forEach((r, i) => {
        expect(r.x, `x ${i}`).toBe(first.x);
        expect(r.w, `w ${i}`).toBe(first.w);
        expect(r.h, `h ${i}`).toBe(first.h);
        expect(r.y, `y ${i}`).toBe(first.y + i * first.h);
      });
    }
    // The values of the settings screen (GDD-UI-02): 260 wide, centred in 480, 28 tall where a row is big enough, the first at 62.
    expect(layoutPlayerMenu(4)[0]).toEqual({ item: 'account', x: 110, y: 62, w: 260, h: 28 });
  });

  it('playerMenuItemAt picks each row by its middle, null above the first and below the last', () => {
    const rows = layoutPlayerMenu(1);
    for (const r of rows) expect(playerMenuItemAt(rows, r.x + r.w / 2, r.y + r.h / 2)).toBe(r.item);
    const first = rows[0]!;
    const last = rows[2]!;
    expect(playerMenuItemAt(rows, first.x + 10, first.y - 1)).toBeNull();
    expect(playerMenuItemAt(rows, last.x + 10, last.y + last.h)).toBeNull();
    expect(playerMenuItemAt(rows, first.x - 1, first.y + 1)).toBeNull();
    // The left and top edges are in, the right and bottom edges out.
    expect(playerMenuItemAt(rows, first.x, first.y)).toBe('account');
    expect(playerMenuItemAt(rows, first.x + first.w - 1, first.y + first.h - 1)).toBe('account');
    expect(playerMenuItemAt(rows, first.x + first.w, first.y + 1)).toBeNull();
    expect(playerMenuItemAt(rows, first.x + 1, first.y + first.h)).toBe('hero');
  });

  it('noteY', () => {
    const rows = layoutPlayerMenu(4);
    const last = rows[2]!;
    expect(noteY(rows)).toBe(last.y + last.h + 6 + 5);
    expect(noteY(rows)).toBe(62 + 3 * 28 + 11);
  });
});
