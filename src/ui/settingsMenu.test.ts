import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { figures } from '../../scripts/gdd-figures.mjs';
import { SETTINGS_MENU } from '../config/tuning';
import { SETTINGS_ROWS } from '../sim/settings';
import type { Box } from './safeArea';
import { languageValueX, layoutSettingsMenu, settingsTapAt, volumeBars } from './settingsMenu';
import { rowsThatFit, scrollFirst, shownSettingsRows } from './settingsScroll';
import { DEMO_STEPS, stickShown } from './slideStick';
import { SIXTEEN, WIDE, WIDE_NOTCH, drawnBounds, screenOf } from './touchFixtures';
import { layoutTouchButtons, type TouchScreen } from './touchLayout';
import { buttonsSvg, stickDrawing, svgElements } from './touchSvg';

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

/** The rows a screen shows, topmost first, with the list scrolled so that row `first` is its first (0: at its top; GDD-UI-02, "Scrolling"). They stand at the same places wherever the list is. */
const rowsShown = (screen: TouchScreen, first = 0) => {
  const all = layoutSettingsMenu(screen.k);
  return shownSettingsRows(all, first, rowsThatFit(all[0]!.h));
};

/** The first row a screen shows once the player has gone down the list from its top to `row`. */
const scrolledTo = (screen: TouchScreen, row: (typeof SETTINGS_ROWS)[number]) => scrollFirst(SETTINGS_ROWS.indexOf(row), 0, rowsShown(screen).length, SETTINGS_ROWS.length);

/** Which of the rows shown a box in game px lies over, by their places on the screen: 1 is the topmost. */
const under = (screen: TouchScreen, b: { x: number; y: number; w: number; h: number }): number[] =>
  rowsShown(screen).flatMap((r, i) => (r.x + r.w <= b.x || b.x + b.w <= r.x || r.y + r.h <= b.y || b.y + b.h <= r.y ? [] : [i + 1]));

/** The buttons of a layout and mode (Fuego shown) that lie over the settings rows on a screen, each with the places of those rows. */
const meetings = (screen: TouchScreen, layout: 'standard' | 'mirrored', mode: 'buttons' | 'stick'): Record<string, number[]> => {
  const out: Record<string, number[]> = {};
  for (const laid of layoutTouchButtons(screen, mode, true, layout)) {
    // What lies over the rows is what is drawn: the slide stick's idle drawing (`stickDrawing`) is smaller than its laid-out box.
    const b = laid.id === 'stick' ? { ...laid, ...stickDrawing(laid, screen.k) } : laid;
    const over = under(screen, b);
    if (over.length > 0) out[laid.id] = over;
  }
  return out;
};

/** Whether the named button of the standard layout, in the buttons mode, lies over a settings row on a screen (960 x 540 unless said) with these insets. */
const meets = (id: string, inset: Partial<Box>, width = 960, height = 540): boolean => id in meetings(screenOf(width, height, inset), 'standard', 'buttons');

/** Whether no button or stick of any layout and mode lies over a settings row, on a 16:9 picture `height` CSS px tall with a bar `bar` wide each side. */
const cleared = (height: number, bar: number): boolean => {
  const screen = screenOf((height * 16) / 9 + 2 * bar, height);
  return (['standard', 'mirrored'] as const).every((layout) => (['buttons', 'stick'] as const).every((mode) => Object.keys(meetings(screen, layout, mode)).length === 0));
};

/**
 * The slide stick's demonstration over the settings screen, with no finger on it: the steps its thumb is down on which it lies over a row, how far
 * across it is drawn on those steps (game px), and the steps its thumb is lifted, when the stick is drawn idle.
 */
const demonstrated = (screen: TouchScreen, layout: 'standard' | 'mirrored') => {
  const buttons = layoutTouchButtons(screen, 'stick', false, layout);
  const track = buttons.find((b) => b.id === 'stick')!;
  const out = { met: [] as string[], from: Infinity, to: -Infinity, lifted: [] as number[] };
  for (let demo = 0; demo < DEMO_STEPS; demo++) {
    const stick = stickShown(track, screen, layout === 'mirrored', { live: false, held: null, stick: 0, demo });
    if (stick === null) {
      out.lifted.push(demo);
      continue;
    }
    const { markup } = buttonsSvg({ buttons, origin: { left: 0, top: 0 }, k: screen.k, drawn: { pause: false, controls: 'preview' }, pressed: new Set(), stick, rest: false, opacity: 'medium' });
    const bounds = drawnBounds(svgElements(markup).filter((e) => e.id === 'stick'));
    const [x, y, right, bottom] = [bounds.x0 / screen.k, bounds.y0 / screen.k, bounds.x1 / screen.k, bounds.y1 / screen.k];
    out.from = Math.min(out.from, x);
    out.to = Math.max(out.to, right);
    const over = under(screen, { x, y, w: right - x, h: bottom - y });
    if (over.length > 0) out.met.push(`step ${demo}: rows ${over.join(', ')}`);
  }
  return out;
};

describe('GDD-CTL-03 the settings rows and the round touch buttons', () => {
  // The buttons are drawn above the rows only in the preview (GDD-CTL-03 "In the menus"); these are the figures for it. The main session
  // puts them in the GDD. Rows are x 110..370; the buttons are measured on 16:9 canvases limited by their height, k = height / 270.

  it('GDD-CTL-03 on a plain 16:9 phone (640 x 360, k 4/3) Right, Claw and Fuego lie over the last two of the five rows shown, the stick too; Jump and Left do not', () => {
    // Rows 36 px tall: 62 + 5 x 36 = 242 fits, a sixth would end at 278. The fourth is y 170..206 and the fifth 206..242.
    const screen = screenOf(640, 360);
    expect(rowsShown(screen).map((r) => [r.y, r.h])).toEqual([[62, 36], [98, 36], [134, 36], [170, 36], [206, 36]]);
    expect(meetings(screen, 'standard', 'buttons')).toEqual({ right: [4, 5], claw: [4, 5], fuego: [4, 5] });
    // The stick as drawn, 108.5 x 35 CSS px round its box's centre (GDD-CTL-03 "Slide stick").
    expect(meetings(screen, 'standard', 'stick')).toEqual({ stick: [4, 5], claw: [4, 5], fuego: [4, 5] });
    expect(meetings(screen, 'mirrored', 'stick')).toEqual({ stick: [4, 5], claw: [4, 5], fuego: [4, 5] });
    // Mirrored, Left takes Right's place on the rows' side, and Claw and Fuego stay on theirs.
    expect(meetings(screen, 'mirrored', 'buttons')).toEqual({ left: [4, 5], claw: [4, 5], fuego: [4, 5] });
  });

  it('GDD-CTL-03 Fuego clears the rows from a bar of 268 / k - 110 game px: 158 CSS px at k 1, 121.33 at 4/3, 109.11 at 13/9, 84.67 at 5/3, 48 at 2', () => {
    // Fuego's outer edge is 268 CSS px from the safe edge, the rows' edge is at x 370: the last button to leave the rows. Each side bar, less its
    // side inset (the buttons are placed from the safe area's edge), must be at least that wide.
    for (const [height, bar] of [[270, 158], [360, 121.3333], [390, 109.1111], [450, 84.6667], [540, 48]] as const) {
      expect(cleared(height, bar - 0.01), `height ${height}, bar ${bar} - 0.01`).toBe(false);
      expect(cleared(height, bar + 0.01), `height ${height}, bar ${bar} + 0.01`).toBe(true);
    }
    // The 844 x 390 phone, bars of 75.33 CSS px, does not clear them: Fuego alone lies over the last three of the six rows shown.
    expect(cleared(390, 75.3333)).toBe(false);
    expect(rowsShown(WIDE)).toHaveLength(6);
    expect(meetings(WIDE, 'standard', 'buttons')).toEqual({ fuego: [4, 5, 6] });
  });

  it('GDD-CTL-03 on the 844 x 390 phone with 47 px side insets and a 21 px bottom inset Claw and Fuego lie over the last three of the six rows shown, in every layout and mode', () => {
    // The buttons are placed from the safe area's side edges, so a side inset brings them in by its depth even where the bar is wider than it.
    // The row ignores the 21 px bottom inset (GDD-CTL-03, "Ignore the inset"), 21 CSS px lower than it was: Claw and Fuego now reach the sixth row too.
    for (const layout of ['standard', 'mirrored'] as const) {
      for (const mode of ['buttons', 'stick'] as const) {
        expect(meetings(WIDE_NOTCH, layout, mode), `${layout} ${mode}`).toEqual({ claw: [4, 5, 6], fuego: [4, 5, 6] });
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

  it("GDD-CTL-03 the stick's demonstration on the Movement row lies over no settings row as long as its thumb is down", () => {
    for (const layout of ['standard', 'mirrored'] as const) {
      const small = demonstrated(SIXTEEN, layout);
      expect(small.met, layout).toEqual([]);
      const [left, right] = layout === 'standard' ? [10.875, 106.125] : [373.875, 469.125];
      expect([small.from, small.to], layout).toEqual([expect.closeTo(left, 3), expect.closeTo(right, 3)]);
      // Lifted, 12 steps after each slide, the stick is drawn idle at its own place, over the rows the test above names.
      expect(small.lifted, layout).toEqual([114, 202].flatMap((from) => [...Array(12).keys()].map((i) => from + i)));
      expect(demonstrated(screenOf(960, 540), layout).met, layout).toEqual([]);
      // A side inset with no bar beside the picture brings it in over them.
      expect(demonstrated(screenOf(640, 360, { left: 47, right: 47 }), layout).met.length, layout).toBeGreaterThan(0);
      expect(demonstrated(WIDE_NOTCH, layout).met, layout).toEqual([]);
    }
  });

  it('GDD-CTL-03 the figures of the settings preview in the GDD are the ones the layouts give', () => {
    // The paragraph "Over the settings rows": each sentence stands in the GDD once, and its figures are tried on the layouts.
    const gdd = readFileSync(new URL('../../docs/GDD.md', import.meta.url), 'utf8');
    const layouts = ['standard', 'mirrored'] as const;
    const modes = ['buttons', 'stick'] as const;
    /** The names of the rows at these places, with the list scrolled so that row `first` is its first. */
    const named = (screen: TouchScreen, places: number[], first = 0) => places.map((place) => rowsShown(screen, first)[place - 1]!.item);

    const phone = figures(gdd, 'On a 16:9 phone with no bars (# x # CSS px), where five rows are shown, Right (or Left in the mirrored layout), Claw and Fuego lie over the ends of the fourth and fifth rows shown: "Button opacity" and "Layout" with the list at its top, "Layout" and "Movement" once it has scrolled down to "Movement" (GDD-UI-02, "Scrolling");');
    expect(phone).not.toBeNull();
    const [width, height] = phone!;
    const screen = screenOf(width!, height!);
    expect(rowsShown(screen)).toHaveLength(5);
    expect(meetings(screen, 'standard', 'buttons')).toEqual({ right: [4, 5], claw: [4, 5], fuego: [4, 5] });
    expect(meetings(screen, 'mirrored', 'buttons')).toEqual({ left: [4, 5], claw: [4, 5], fuego: [4, 5] });
    expect(named(screen, [4, 5])).toEqual(['buttonOpacity', 'layout']);
    expect(named(screen, [4, 5], scrolledTo(screen, 'movement'))).toEqual(['layout', 'movement']);

    const stick = figures(gdd, 'so does the slide stick\'s idle drawing (its ring, rails and chevrons with their casing, # x # CSS px round its box\'s centre), in either layout, while its demonstration, which plays there while the "Movement" row is chosen, lies over no row as long as its thumb is down;');
    expect(stick).not.toBeNull();
    for (const layout of layouts) {
      const area = stickDrawing(layoutTouchButtons(screen, 'stick', false, layout).find((b) => b.id === 'stick')!, screen.k);
      expect([area.w * screen.k, area.h * screen.k]).toEqual(stick!.map((v) => expect.closeTo(v, 9)));
      expect(meetings(screen, layout, 'stick').stick).toEqual([4, 5]);
      expect(demonstrated(screen, layout).met).toEqual([]);
    }

    // "Demonstration": from which height on it is clear of the rows, with no bars and no insets.
    const least = figures(gdd, 'so that as long as its thumb is down it is clear of the rows on every picture at least # CSS px tall, unless a side inset reaches past the bar into the picture');
    expect(least).not.toBeNull();
    const clearAt = (h: number) => layouts.every((layout) => demonstrated(screenOf((h * 16) / 9, h), layout).met.length === 0);
    expect([-1, 0, 1, 40, 200].map((more) => clearAt(least![0]! + more))).toEqual([false, true, true, true, true]);

    const wide = figures(gdd, 'on the # x # phone, with bars # CSS px wide, where six rows are shown, Fuego alone, over the ends of the fourth to the sixth ("Button opacity", "Layout" and "Movement" with the list at its top), and on that phone with the landscape iPhone\'s insets (# CSS px at each side and # at the bottom) Claw and Fuego, over the same three');
    expect(wide).not.toBeNull();
    const [w, h, bars, side, bottom] = wide!;
    const phoneWide = screenOf(w!, h!);
    expect(Math.round((w! - (h! * 16) / 9) / 2)).toBe(bars);
    expect(rowsShown(phoneWide)).toHaveLength(6);
    expect(named(phoneWide, [4, 5, 6])).toEqual(['buttonOpacity', 'layout', 'movement']);
    for (const layout of layouts) {
      for (const mode of modes) {
        expect(meetings(phoneWide, layout, mode), `${layout} ${mode}`).toEqual({ fuego: [4, 5, 6] });
        expect(meetings(screenOf(w!, h!, { left: side!, right: side!, bottom: bottom! }), layout, mode), `${layout} ${mode}`).toEqual({ claw: [4, 5, 6], fuego: [4, 5, 6] });
      }
    }

    const clear = figures(gdd, 'clears them once each side bar is at least # CSS px less the picture\'s # px beside the rows: # CSS px on a # x # CSS px screen, # at # CSS px tall, # at #, # at # and # at #;');
    expect(clear).not.toBeNull();
    const [reach, beside, firstBar, firstWidth, firstHeight, ...rest] = clear!;
    expect(beside).toBe(layoutSettingsMenu(1)[0]!.x);
    expect(firstWidth).toBeCloseTo((firstHeight! * 16) / 9, 9);
    expect(rest).toHaveLength(8);
    const pairs = [[firstBar!, firstHeight!], ...[0, 2, 4, 6].map((i) => [rest[i]!, rest[i + 1]!])];
    for (const [bar, tall] of pairs) {
      // The least bar that clears every row, found by halving.
      let [meeting, clearing] = [0, 300];
      for (let i = 0; i < 30; i++) {
        const middle = (meeting + clearing) / 2;
        if (cleared(tall!, middle)) clearing = middle;
        else meeting = middle;
      }
      expect(Math.round(clearing), `height ${tall}`).toBe(bar);
      expect(clearing, `height ${tall}`).toBeCloseTo(reach! - (beside! * tall!) / 270, 2);
    }

    const inset = figures(gdd, 'On a # x # screen with no bars a side inset brings Right over the rows from # CSS px and Claw from # (measured from the layouts');
    expect(inset).not.toBeNull();
    const [deskWidth, deskHeight, right, claw] = inset!;
    expect(meets('right', { left: right! - 0.01 }, deskWidth, deskHeight)).toBe(false);
    expect(meets('right', { left: right! + 0.01 }, deskWidth, deskHeight)).toBe(true);
    expect(meets('claw', { right: claw! - 0.01 }, deskWidth, deskHeight)).toBe(false);
    expect(meets('claw', { right: claw! + 0.01 }, deskWidth, deskHeight)).toBe(true);
  });
});
