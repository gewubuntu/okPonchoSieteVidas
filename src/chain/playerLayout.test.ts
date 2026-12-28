import { describe, expect, it } from 'vitest';
import { PLAYER_CHIP, PLAYER_MENU } from '../config/tuning';
import { textWidth } from '../ui/pixelFont';
import { layoutSettingsMenu } from '../ui/settingsMenu';
import { chipAt, chipBox, layoutPlayerMenu, noteY, playerMenuItemAt } from './playerLayout';
import { CHAIN_TEXT } from './text';
import { shortAddress } from './wallet';

describe('GDD-UI-06 the chip and the player screen laid out', () => {
  it('the placeholder numbers', () => {
    expect(PLAYER_CHIP).toEqual({ left: 16, top: 27, cloth: 19, point: { w: 8, h: 4 }, padX: 7, minWidth: 64, textTop: 8, thread: { top: 17, in: 7 }, tapCssPx: 48 });
    expect(PLAYER_MENU).toEqual({ noteGap: 6 });
  });

  it('chipBox', () => {
    // 29 + 2 * 7 = 43, under the least width 64; h = 19 + 4; the capitals' middle 12 px under the cloth's top.
    expect(chipBox(29)).toEqual({ x: 16, y: 27, w: 64, h: 23, textY: 39 });
    // The width is a whole number of 8 px points: 64 at 50 (64 / 8), one more at 51 (65 / 8).
    expect(chipBox(50).w).toBe(64);
    expect(chipBox(51).w).toBe(72);
    expect(chipBox(58).w).toBe(72);
    expect(chipBox(59).w).toBe(80);
    expect(chipBox(69).w).toBe(88);
    expect(chipBox(90).w).toBe(104);
    expect(chipBox(0).w).toBe(64);
  });

  it('chipBox moves right by the left inset and down by the top inset', () => {
    // x = 16 + 12, y = 27 + 3, textY = 39 + 3; the size is the same.
    expect(chipBox(29, { left: 12, top: 3, right: 0, bottom: 0 })).toEqual({ x: 28, y: 30, w: 64, h: 23, textY: 42 });
  });

  it('chipAt edges', () => {
    // At 4 CSS px per game px 48 CSS px are 12 game px, under the box both ways: the tap area is the box, x 16 to 80 and y 27 to 50.
    const box = chipBox(29);
    expect(chipAt(box, 16, 27, 4)).toBe(true);
    expect(chipAt(box, 79, 49, 4)).toBe(true);
    expect(chipAt(box, 80, 27, 4)).toBe(false);
    expect(chipAt(box, 16, 50, 4)).toBe(false);
    expect(chipAt(box, 15, 27, 4)).toBe(false);
    expect(chipAt(box, 16, 26, 4)).toBe(false);
  });

  it('GDD-CTL-03 the chip is tapped in at least 48 CSS px each way', () => {
    // At 1.6 CSS px per game px 48 CSS px are 30 game px: the 23 px box (y 27 to 50) is read from y 23.5 to 53.5, about its middle 38.5;
    // the box is wider than 30 px, so its width stays.
    const box = chipBox(29);
    expect(chipAt(box, 20, 23.5, 1.6)).toBe(true);
    expect(chipAt(box, 20, 23.4, 1.6)).toBe(false);
    expect(chipAt(box, 20, 53.4, 1.6)).toBe(true);
    expect(chipAt(box, 20, 53.5, 1.6)).toBe(false);
    expect(chipAt(box, 15, 38, 1.6)).toBe(false);
    // At 0.5 CSS px per game px 48 CSS px are 96 game px, over the box both ways: about its middle x 48, from x 0 to 96.
    expect(chipAt(box, 0, 38, 0.5)).toBe(true);
    expect(chipAt(box, -0.1, 38, 0.5)).toBe(false);
    expect(chipAt(box, 95.9, 38, 0.5)).toBe(true);
    expect(chipAt(box, 96, 38, 0.5)).toBe(false);
  });

  it('every label the chip shows fits its tag', () => {
    const address = shortAddress('0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A');
    const labels = Object.values(CHAIN_TEXT).flatMap((t) => [t.guest, t.signingIn, address]);
    expect(labels).toHaveLength(9);
    for (const label of labels) {
      const { w } = chipBox(textWidth(label));
      expect(w % 8, label).toBe(0);
      expect(w, label).toBeGreaterThanOrEqual(textWidth(label) + 14);
    }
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
