import { describe, expect, it } from 'vitest';
import { SCREENS, screenOf } from './touchFixtures';
import { layoutTouchButtons } from './touchLayout';
import { layoutPauseMenu, layoutResultsMenu, layoutTitleMenu, pauseMenuItemAt, resultsMenuItemAt, titleMenuItemAt } from './pauseMenu';
import { RESULTS_MENU, UI_PANEL } from '../config/tuning';

describe('GDD-UI-02 pause menu rows', () => {
  it('three rows, Resume, Settings and Quit to title, 160 by 28, centred, the first at 136, each next right below', () => {
    expect(layoutPauseMenu(2)).toEqual([
      { item: 'resume', x: 160, y: 136, w: 160, h: 28 },
      { item: 'settings', x: 160, y: 164, w: 160, h: 28 },
      { item: 'quit', x: 160, y: 192, w: 160, h: 28 },
    ]);
  });

  it('on a small screen the rows grow to 48 CSS px', () => {
    // 270 CSS px tall: three rows of 48 from 136 down would end at 280, so they are raised until the panel's lower band, 21 px, ends at 270 (GDD-ART-07).
    expect(layoutPauseMenu(1).map((r) => [r.y, r.h])).toEqual([[105, 48], [153, 48], [201, 48]]);
    // 340 CSS px tall, a phone with its browser's bar showing: 136 + 3 x 39 + 21 is 274.
    expect(layoutPauseMenu(340 / 270).map((r) => [r.y, r.h])).toEqual([[132, 39], [171, 39], [210, 39]]);
    expect(layoutPauseMenu(48 / 40)[0]!.h).toBe(40);
    expect(layoutPauseMenu(1.44)[0]!.h).toBe(34); // ceil(33.33): 34 game px are at least 48 CSS px
    // The 844 x 390 phone: the canvas is fit to its height, 1.444 CSS px per game px.
    expect(layoutPauseMenu(390 / 270).map((r) => [r.y, r.h])).toEqual([[136, 34], [170, 34], [204, 34]]);
  });

  it('a point picks the row it is on, edges as the touch buttons', () => {
    const rows = layoutPauseMenu(2);
    expect(pauseMenuItemAt(rows, 160, 136)).toBe('resume');
    expect(pauseMenuItemAt(rows, 319, 163)).toBe('resume');
    expect(pauseMenuItemAt(rows, 320, 150)).toBeNull();
    expect(pauseMenuItemAt(rows, 200, 164)).toBe('settings');
    expect(pauseMenuItemAt(rows, 200, 191)).toBe('settings');
    expect(pauseMenuItemAt(rows, 200, 192)).toBe('quit');
    expect(pauseMenuItemAt(rows, 200, 219)).toBe('quit');
    expect(pauseMenuItemAt(rows, 200, 220)).toBeNull();
    expect(pauseMenuItemAt(rows, 159, 150)).toBeNull();
    expect(pauseMenuItemAt(rows, 200, 135)).toBeNull();
  });

  it('the rows never overlap the pause button, and stay below "Paused" and inside the screen', () => {
    // GDD-CTL-03 "In the menus": the move and action buttons are not drawn under the pause menu and press nothing while it is up, so the
    // pause button is the one that can meet a row.
    const screens = [...SCREENS, ...[1.1, 1.2, 1.44, 1.6, 2, 3].map((css) => [`16:9 at ${css}`, screenOf(css * 480, css * 270)] as const)];
    for (const [name, screen] of screens) {
      const rows = layoutPauseMenu(screen.k);
      for (const layout of ['standard', 'mirrored'] as const) {
        for (const mode of ['buttons', 'stick'] as const) {
          const pause = layoutTouchButtons(screen, mode, true, layout).find((b) => b.id === 'pause')!;
          for (const r of rows) {
            const apart = r.x + r.w <= pause.x || pause.x + pause.w <= r.x || r.y + r.h <= pause.y || pause.y + pause.h <= r.y;
            expect(apart, `${name} ${mode} ${layout}: ${r.item} row against the pause button`).toBe(true);
          }
        }
      }
      expect(rows[0]!.y, name).toBeLessThanOrEqual(136);
      if (screen.k * 270 >= 350) expect(rows[0]!.y, name).toBe(136); // raised only on a low screen
      for (const r of rows) expect(r.y + r.h, name).toBeLessThanOrEqual(249); // 21 px for the panel's lower band (GDD-ART-07)
    }
  });
});

describe('GDD-UI-02 title menu rows', () => {
  it('GDD-UI-02 three rows, Start, Tutorial and Settings, 160 by 28, centred, the first at 112', () => {
    expect(layoutTitleMenu(2, false)).toEqual([
      { item: 'start', x: 160, y: 112, w: 160, h: 28 },
      { item: 'tutorial', x: 160, y: 140, w: 160, h: 28 },
      { item: 'settings', x: 160, y: 168, w: 160, h: 28 },
    ]);
  });

  it('GDD-UI-02 with a saved run a Continue row comes first, four rows from 112 down', () => {
    expect(layoutTitleMenu(2, true)).toEqual([
      { item: 'continue', x: 160, y: 112, w: 160, h: 28 },
      { item: 'start', x: 160, y: 140, w: 160, h: 28 },
      { item: 'tutorial', x: 160, y: 168, w: 160, h: 28 },
      { item: 'settings', x: 160, y: 196, w: 160, h: 28 },
    ]);
  });

  it('GDD-UI-02 on a landscape phone the four title rows grow to 34 px and end at 248, above the screen\'s bottom', () => {
    const rows = layoutTitleMenu(390 / 270, true);
    expect(rows.map((r) => [r.y, r.h])).toEqual([[112, 34], [146, 34], [180, 34], [214, 34]]);
    const last = rows[3]!;
    expect(last.y + last.h).toBe(248);
    expect(last.y + last.h).toBeLessThanOrEqual(270);
    expect(layoutTitleMenu(390 / 270, false).map((r) => [r.y, r.h])).toEqual([[112, 34], [146, 34], [180, 34]]);
  });

  it('on a small screen the rows grow to 48 CSS px', () => {
    expect(layoutTitleMenu(1, false).map((r) => [r.y, r.h])).toEqual([[112, 48], [160, 48], [208, 48]]);
    expect(layoutTitleMenu(1, true).map((r) => [r.y, r.h])).toEqual([[112, 48], [160, 48], [208, 48], [256, 48]]);
  });

  it('a point picks the row it is on, edges as the touch buttons', () => {
    const rows = layoutTitleMenu(2, false);
    expect(titleMenuItemAt(rows, 160, 112)).toBe('start');
    expect(titleMenuItemAt(rows, 319, 139)).toBe('start');
    expect(titleMenuItemAt(rows, 320, 120)).toBeNull();
    expect(titleMenuItemAt(rows, 159, 120)).toBeNull();
    expect(titleMenuItemAt(rows, 200, 111)).toBeNull();
    expect(titleMenuItemAt(rows, 200, 140)).toBe('tutorial');
    expect(titleMenuItemAt(rows, 200, 167)).toBe('tutorial');
    expect(titleMenuItemAt(rows, 200, 168)).toBe('settings');
    expect(titleMenuItemAt(rows, 200, 195)).toBe('settings');
    expect(titleMenuItemAt(rows, 200, 196)).toBeNull();
  });

  it('GDD-UI-02 a point on the Continue row picks continue; without a saved run that place is off the rows', () => {
    expect(titleMenuItemAt(layoutTitleMenu(2, true), 200, 112)).toBe('continue');
    expect(titleMenuItemAt(layoutTitleMenu(2, true), 200, 139)).toBe('continue');
    expect(titleMenuItemAt(layoutTitleMenu(2, true), 200, 140)).toBe('start');
    expect(titleMenuItemAt(layoutTitleMenu(2, true), 200, 223)).toBe('settings');
    expect(titleMenuItemAt(layoutTitleMenu(2, true), 200, 224)).toBeNull();
    expect(titleMenuItemAt(layoutTitleMenu(2, false), 200, 112)).toBe('start');
  });

  it('titleMenuItemAt finds \'tutorial\' in its row', () => {
    expect(titleMenuItemAt(layoutTitleMenu(390 / 270, false), 240, 160)).toBe('tutorial');
  });
});

describe('GDD-UI-02 results menu rows', () => {
  it('GDD-UI-02 three rows, Next level, Retry and Quit to title, 160 by 28, centred, the first at 141', () => {
    expect(layoutResultsMenu(2)).toEqual([
      { item: 'next', x: 160, y: 141, w: 160, h: 28 },
      { item: 'retry', x: 160, y: 169, w: 160, h: 28 },
      { item: 'quit', x: 160, y: 197, w: 160, h: 28 },
    ]);
  });

  it('GDD-ART-07 the results rows move with the panel, and are tapped where they are', () => {
    expect(layoutResultsMenu(2, -111).map((r) => [r.x, r.y])).toEqual([[49, 141], [49, 169], [49, 197]]);
    expect(layoutResultsMenu(2, 8).map((r) => r.x)).toEqual([168, 168, 168]);
    const shifted = layoutResultsMenu(2, -111);
    // A row's middle where it would be unshifted is off the shifted rows.
    expect(resultsMenuItemAt(shifted, 240, 155)).toBeNull();
    expect(resultsMenuItemAt(shifted, 129, 155)).toBe('next');
  });

  it('GDD-UI-02 on a landscape phone the three results rows grow to 34 px and end above the screen\'s bottom', () => {
    const rows = layoutResultsMenu(390 / 270);
    expect(rows.map((r) => [r.y, r.h])).toEqual([[141, 34], [175, 34], [209, 34]]);
    expect(rows[2]!.y + rows[2]!.h).toBeLessThanOrEqual(270);
    // 340 CSS px tall: 141 + 3 x 39 + 21 is 279, so they are raised by 9; at 270 by 36, the panel's own top, so it just fits.
    expect(layoutResultsMenu(340 / 270).map((r) => [r.y, r.h])).toEqual([[132, 39], [171, 39], [210, 39]]);
    expect(layoutResultsMenu(1).map((r) => [r.y, r.h])).toEqual([[105, 48], [153, 48], [201, 48]]);
    expect(RESULTS_MENU.top - 105).toBe(UI_PANEL.results.top);
  });

  it('GDD-UI-02 a point picks the results row it is on, edges as the touch buttons', () => {
    const rows = layoutResultsMenu(2);
    expect(resultsMenuItemAt(rows, 160, 141)).toBe('next');
    expect(resultsMenuItemAt(rows, 319, 168)).toBe('next');
    expect(resultsMenuItemAt(rows, 320, 150)).toBeNull();
    expect(resultsMenuItemAt(rows, 159, 150)).toBeNull();
    expect(resultsMenuItemAt(rows, 200, 140)).toBeNull();
    expect(resultsMenuItemAt(rows, 200, 169)).toBe('retry');
    expect(resultsMenuItemAt(rows, 200, 196)).toBe('retry');
    expect(resultsMenuItemAt(rows, 200, 197)).toBe('quit');
    expect(resultsMenuItemAt(rows, 200, 224)).toBe('quit');
    expect(resultsMenuItemAt(rows, 200, 225)).toBeNull();
  });
});
