import { describe, expect, it } from 'vitest';
import { SETTINGS_MENU } from '../config/tuning';
import type { Box } from './safeArea';
import { languageValueX, layoutSettingsMenu, settingsTapAt, volumeBars } from './settingsMenu';
import { WIDE, WIDE_NOTCH, screenOf } from './touchFixtures';
import { layoutTouchButtons, type TouchScreen } from './touchLayout';
import { stickDrawing } from './touchSvg';

describe('GDD-UI-02 settings rows', () => {
  it('GDD-UI-02 the settings screen has eight rows of 28 px from 62 px down, Movement the sixth', () => {
    const rows = layoutSettingsMenu(2);
    expect(rows).toEqual([
      { item: 'master', x: 110, y: 62, w: 260, h: 28 },
      { item: 'effects', x: 110, y: 90, w: 260, h: 28 },
      { item: 'language', x: 110, y: 118, w: 260, h: 28 },
      { item: 'buttonOpacity', x: 110, y: 146, w: 260, h: 28 },
      { item: 'layout', x: 110, y: 174, w: 260, h: 28 },
      { item: 'movement', x: 110, y: 202, w: 260, h: 28 },
      { item: 'shake', x: 110, y: 230, w: 260, h: 28 },
      { item: 'back', x: 110, y: 258, w: 260, h: 28 },
    ]);
    expect(rows.find((r) => r.item === 'movement')!.y).toBe(202);
    expect(rows[7]!.y + rows[7]!.h).toBe(286);
  });

  it('on a small screen the rows grow to 48 CSS px', () => {
    expect(layoutSettingsMenu(390 / 270).map((r) => [r.item, r.y, r.h])).toEqual([['master', 62, 34], ['effects', 96, 34], ['language', 130, 34], ['buttonOpacity', 164, 34], ['layout', 198, 34], ['movement', 232, 34], ['shake', 266, 34], ['back', 300, 34]]);
    expect(layoutSettingsMenu(1).map((r) => [r.y, r.h])).toEqual([[62, 48], [110, 48], [158, 48], [206, 48], [254, 48], [302, 48], [350, 48], [398, 48]]);
  });
});

describe('GDD-UI-02 a tap on a settings row picks its half', () => {
  const rows = layoutSettingsMenu(2);

  it('the left half up to the middle, the right half from it, and nothing outside', () => {
    expect(settingsTapAt(rows, 110, 66)).toEqual({ row: 'master', side: 'left' });
    expect(settingsTapAt(rows, 239.9, 66)).toEqual({ row: 'master', side: 'left' });
    expect(settingsTapAt(rows, 240, 66)).toEqual({ row: 'master', side: 'right' });
    expect(settingsTapAt(rows, 369.9, 66)).toEqual({ row: 'master', side: 'right' });
    expect(settingsTapAt(rows, 370, 66)).toBeNull();
    expect(settingsTapAt(rows, 109.9, 66)).toBeNull();
  });

  it('the row is the one under the point, its top edge in and its bottom edge out', () => {
    expect(settingsTapAt(rows, 200, 90)).toEqual({ row: 'effects', side: 'left' });
    expect(settingsTapAt(rows, 300, 117.9)).toEqual({ row: 'effects', side: 'right' });
    expect(settingsTapAt(rows, 300, 118)).toEqual({ row: 'language', side: 'right' });
    expect(settingsTapAt(rows, 300, 146)).toEqual({ row: 'buttonOpacity', side: 'right' });
    expect(settingsTapAt(rows, 300, 174)).toEqual({ row: 'layout', side: 'right' });
    expect(settingsTapAt(rows, 200, 174)).toEqual({ row: 'layout', side: 'left' });
    expect(settingsTapAt(rows, 300, 202)).toEqual({ row: 'movement', side: 'right' });
    expect(settingsTapAt(rows, 200, 202)).toEqual({ row: 'movement', side: 'left' });
    expect(settingsTapAt(rows, 300, 230)).toEqual({ row: 'shake', side: 'right' });
    expect(settingsTapAt(rows, 300, 258)).toEqual({ row: 'back', side: 'right' });
    expect(settingsTapAt(rows, 200, 61.9)).toBeNull();
    expect(settingsTapAt(rows, 200, 286)).toBeNull();
  });
});

describe('GDD-UI-02 volume bars', () => {
  const row = { item: 'master', x: 110, y: 62, w: 260, h: 28 } as const;

  it('ten bars 5 px wide and 2 px apart, the last ending 20 px inside the row, 10 px tall and centred in it', () => {
    const bars = volumeBars(row, 3);
    expect(bars).toHaveLength(10);
    expect(bars[0]).toMatchObject({ x: 282, y: 71, w: 5, h: 10 });
    expect(bars[1]!.x).toBe(289);
    expect(bars[9]).toMatchObject({ x: 345, w: 5 });
    expect(bars[9]!.x + bars[9]!.w).toBe(350);
  });

  it('as many bars filled as the value, the first ones', () => {
    expect(volumeBars(row, 3).map((b) => b.filled)).toEqual([true, true, true, false, false, false, false, false, false, false]);
    expect(volumeBars(row, 0).some((b) => b.filled)).toBe(false);
    expect(volumeBars(row, 10).every((b) => b.filled)).toBe(true);
  });

  it('they are centred in a taller row', () => {
    expect(volumeBars({ ...row, y: 130, h: 34 }, 5)[0]!.y).toBe(142);
  });
});

describe('GDD-UI-02 settings menu with the language row', () => {
  it('eight rows, language third, Button opacity fourth, Layout fifth, Movement sixth, Screen shake seventh', () => {
    const rows = layoutSettingsMenu(2);
    expect(rows.map((r) => r.item)).toEqual(['master', 'effects', 'language', 'buttonOpacity', 'layout', 'movement', 'shake', 'back']);
    expect(rows[2]!.y).toBe(118);
    expect(rows[3]!.y).toBe(146);
    expect(rows[4]!.y).toBe(174);
    expect(rows[5]!.y).toBe(202);
    expect(rows[6]!.y).toBe(230);
    expect(rows[7]!.y).toBe(258);
    expect(rows.every((r) => r.x === 110 && r.w === 260 && r.h === 28)).toBe(true);
  });

  it('on a landscape phone the rows grow to 34 px, so six of the eight end at 266', () => {
    const rows = layoutSettingsMenu(390 / 270);
    expect(rows.every((r) => r.h === 34)).toBe(true);
    expect(rows[0]!.y).toBe(62);
    expect(rows[2]!.y).toBe(130);
    expect(rows[5]!.y).toBe(232);
    expect(rows[5]!.y + rows[5]!.h).toBe(266);
  });

  it('the language name is centred where the bars are', () => {
    const row = layoutSettingsMenu(2)[2]!;
    expect(languageValueX(row)).toBe(316);
    const bars = volumeBars(row, 0);
    expect(languageValueX(row)).toBe((bars[0]!.x + bars[9]!.x + bars[9]!.w) / 2);
    // It follows the row.
    expect(languageValueX({ ...row, x: 100 })).toBe(306);
  });

  it('on a desktop the first seven rows end at 258 and the eighth at 286', () => {
    const rows = layoutSettingsMenu(2);
    expect(rows[6]!.y + rows[6]!.h).toBe(258);
    expect(rows[7]!.y + rows[7]!.h).toBe(286);
  });

  it("a tap on the language row's halves", () => {
    const rows = layoutSettingsMenu(2);
    expect(settingsTapAt(rows, 239, 126)).toEqual({ row: 'language', side: 'left' });
    expect(settingsTapAt(rows, 240, 126)).toEqual({ row: 'language', side: 'right' });
  });
});

describe('GDD-UI-02 the settings title makes room for the sixth row', () => {
  it('the title stands at 44, above the first row at 62', () => {
    expect(SETTINGS_MENU.titleY).toBe(44);
    expect(SETTINGS_MENU.top).toBe(62);
    expect(layoutSettingsMenu(2)[0]!.y).toBe(62);
  });
});

/** The rows the settings screen is drawn with on a screen, and the buttons of a layout and mode (Fuego shown) that lie over each of them. */
const meetings = (screen: TouchScreen, layout: 'standard' | 'mirrored', mode: 'buttons' | 'stick'): Record<string, string[]> => {
  const rows = layoutSettingsMenu(screen.k);
  const out: Record<string, string[]> = {};
  for (const laid of layoutTouchButtons(screen, mode, true, layout)) {
    // What lies over the rows is what is drawn: the slide stick's rail, ring and chevrons reach past its laid-out box's rail (`stickDrawing`).
    const b = laid.id === 'stick' ? { ...laid, ...stickDrawing(laid, screen.k) } : laid;
    const over = rows.filter((r) => !(r.x + r.w <= b.x || b.x + b.w <= r.x || r.y + r.h <= b.y || b.y + b.h <= r.y)).map((r) => r.item);
    if (over.length > 0) out[laid.id] = over;
  }
  return out;
};

/** Whether the named button of the standard layout, in the buttons mode, lies over a settings row on a 960 x 540 screen with these insets. */
const meets = (id: string, inset: Partial<Box>): boolean => id in meetings(screenOf(960, 540, inset), 'standard', 'buttons');

describe('GDD-CTL-03 the settings rows and the round touch buttons', () => {
  // The buttons are drawn above the rows only in the preview (GDD-CTL-03 "In the menus"); these are the figures for it. The main session
  // puts them in the GDD. Rows are x 110..370; the buttons are measured on 16:9 canvases limited by their height, k = height / 270.

  it('GDD-CTL-03 on a plain 16:9 phone (640 x 360, k 4/3) Right, Claw and Fuego meet the rows, the stick too, but not Movement; Jump and Left do not', () => {
    const screen = screenOf(640, 360);
    expect(meetings(screen, 'standard', 'buttons')).toEqual({
      right: ['buttonOpacity', 'layout', 'movement'],
      claw: ['buttonOpacity', 'layout'],
      fuego: ['buttonOpacity', 'layout'],
    });
    // The stick as drawn (122 x 24 CSS px round its box's centre, GDD-CTL-03 "Slide stick") lies over the Button opacity and Layout rows, not Movement.
    const stick = {
      stick: ['buttonOpacity', 'layout'],
      claw: ['buttonOpacity', 'layout'],
      fuego: ['buttonOpacity', 'layout'],
    };
    expect(meetings(screen, 'standard', 'stick')).toEqual(stick);
    expect(meetings(screen, 'mirrored', 'stick')).toEqual(stick);
    // Mirrored, Left takes Right's place on the rows' side, and Claw and Fuego stay on theirs.
    expect(meetings(screen, 'mirrored', 'buttons')).toEqual({
      left: ['buttonOpacity', 'layout', 'movement'],
      claw: ['buttonOpacity', 'layout'],
      fuego: ['buttonOpacity', 'layout'],
    });
  });

  it('GDD-CTL-03 Fuego clears the rows from a bar of 268 / k - 110 game px: 158 CSS px at k 1, 121.33 at 4/3, 109.11 at 13/9, 84.67 at 5/3, 48 at 2', () => {
    // Fuego's outer edge is 268 CSS px from the safe edge, the rows' edge is at x 370: the last button to leave the rows. Each side bar, less its
    // side inset (the buttons are placed from the safe area's edge), must be at least that wide.
    const cleared = (height: number, bar: number) => {
      const screen = screenOf((height * 16) / 9 + 2 * bar, height);
      return (['standard', 'mirrored'] as const).every((layout) => (['buttons', 'stick'] as const).every((mode) => Object.keys(meetings(screen, layout, mode)).length === 0));
    };
    for (const [height, bar] of [[270, 158], [360, 121.3333], [390, 109.1111], [450, 84.6667], [540, 48]] as const) {
      expect(cleared(height, bar - 0.01), `height ${height}, bar ${bar} - 0.01`).toBe(false);
      expect(cleared(height, bar + 0.01), `height ${height}, bar ${bar} + 0.01`).toBe(true);
    }
    // The 844 x 390 phone, bars of 75.33 CSS px, does not clear them: only Fuego meets the Button opacity, Layout and Movement rows.
    expect(cleared(390, 75.3333)).toBe(false);
    expect(Object.keys(meetings(WIDE, 'standard', 'buttons'))).toEqual(['fuego']);
    expect(meetings(WIDE, 'standard', 'buttons').fuego).toEqual(['buttonOpacity', 'layout', 'movement']);
  });

  it('GDD-CTL-03 on the 844 x 390 phone with 47 px side insets and a 21 px bottom inset Claw and Fuego meet the Button opacity, Layout and Movement rows, in every layout and mode', () => {
    // The buttons are placed from the safe area's side edges, so a side inset brings them in by its depth even where the bar is wider than it.
    // The row ignores the 21 px bottom inset (GDD-CTL-03, "Ignore the inset"), 21 CSS px lower than it was: Claw and Fuego now reach the Movement row too.
    for (const layout of ['standard', 'mirrored'] as const) {
      for (const mode of ['buttons', 'stick'] as const) {
        expect(meetings(WIDE_NOTCH, layout, mode), `${layout} ${mode}`).toEqual({ claw: ['buttonOpacity', 'layout', 'movement'], fuego: ['buttonOpacity', 'layout', 'movement'] });
      }
    }
  });

  it('GDD-CTL-03 on a 960 x 540 screen (k 2) a side inset brings Right over the rows from 36 CSS px on the move side and Claw from 28 on the action side', () => {
    expect(meets('right', {})).toBe(false);
    expect(meets('right', { left: 35.99 })).toBe(false);
    expect(meets('right', { left: 36.01 })).toBe(true);
    expect(meets('claw', {})).toBe(false);
    expect(meets('claw', { right: 27.99 })).toBe(false);
    expect(meets('claw', { right: 28.01 })).toBe(true);
    expect(meets('jump', { right: 40 })).toBe(false);
  });
});
