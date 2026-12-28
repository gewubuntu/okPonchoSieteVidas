// Screenshots of the touch buttons in the menus (GDD-CTL-03 "In the menus") for visual review. Run with `npm run shots`; images land in
// shots/ (not committed). Only the phone draws touch buttons, and it reaches every screen by taps (L-045).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { holdDemo, openGame, start, waitForResults } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine, the picture stands still
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
const tap = async (page: Page, x: number, y: number) => {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await page.touchscreen.tap(box.x + x * k, box.y + y * k);
};
const tapPause = async (page: Page) => {
  const b = (await page.evaluate(() => window.__PONCHO__!.touch())).buttons.find((x) => x.id === 'pause')!;
  await tap(page, b.x + b.w / 2, b.y + b.h / 2);
};
/** A tap on a settings row, `at` of the way along it: its left half steps back (or only chooses the row at its first step), its right half on. */
const tapRow = async (page: Page, item: string, at: number) => {
  const r = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((x) => x.item === item)!;
  await tap(page, r.x + r.w * at, r.y + r.h / 2);
};
const chosen = (page: Page, row: string) => page.waitForFunction((r) => window.__PONCHO__!.settingsDrawn().chosen === r, row);
/** The ids of the touch buttons as drawn, sorted. */
const drawn = async (page: Page) => {
  const ids = [...(await page.evaluate(() => window.__PONCHO__!.touch())).drawn];
  ids.sort();
  return ids;
};

test('GDD-CTL-03 in the menus: the pause menu and the settings screen with its button rows, from the pause', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'the desktop draws no touch buttons');
  await start(page, isMobile, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  expect(await drawn(page)).toEqual(['claw', 'jump', 'pause', 'stick']);
  await shot(page, info, 'menus-1-play');

  await tapPause(page);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown && window.__PONCHO__!.touch().drawn.length === 1);
  expect(await drawn(page)).toEqual(['pause']);
  await shot(page, info, 'menus-2-pause');

  const settings = (await page.evaluate(() => window.__PONCHO__!.pauseMenu())).find((x) => x.item === 'settings')!;
  await tap(page, settings.x + settings.w / 2, settings.y + settings.h / 2);
  await chosen(page, 'master');
  expect(await drawn(page)).toEqual(['pause']);
  await shot(page, info, 'menus-3-settings-master');

  await tapRow(page, 'buttonOpacity', 0.75);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'buttonOpacity' && window.__PONCHO__!.touch().opacity === 'high');
  expect(await drawn(page)).toEqual(['claw', 'jump', 'pause', 'stick']);
  await shot(page, info, 'menus-4-settings-opacity-high');

  await tapRow(page, 'layout', 0.75);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'layout' && window.__PONCHO__!.touch().layout === 'mirrored');
  expect(await drawn(page)).toEqual(['claw', 'jump', 'pause', 'stick']);
  await shot(page, info, 'menus-5-settings-layout-mirrored');

  await tapRow(page, 'movement', 0.75); // at Stick its right half only chooses the row
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'movement' && window.__PONCHO__!.touch().mode === 'stick');
  expect(await drawn(page)).toEqual(['claw', 'jump', 'pause', 'stick']);
  await holdDemo(page, 72, 113); // the row plays the stick's demonstration (GDD-CTL-03 "Preview"): held at full speed
  await shot(page, info, 'menus-6-settings-movement-stick');
});

test('GDD-CTL-03 in the menus: the settings screen opened from the title previews the buttons on the Layout row', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'the desktop draws no touch buttons');
  await openGame(page);
  const row = (await page.evaluate(() => window.__PONCHO__!.titleMenu())).find((x) => x.item === 'settings')!;
  await tap(page, row.x + row.w / 2, row.y + row.h / 2);
  await chosen(page, 'master');
  expect(await page.evaluate(() => window.__PONCHO__!.settingsDrawn())).toMatchObject({ shown: true, from: 'title' });
  expect(await drawn(page)).toEqual([]);
  await shot(page, info, 'menus-7-title-settings-master');
  await tapRow(page, 'layout', 0.25); // at Standard its left half only chooses the row
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'layout' && window.__PONCHO__!.touch().drawn.length === 3);
  expect(await page.evaluate(() => window.__PONCHO__!.touch())).toMatchObject({ visible: true, layout: 'standard' });
  expect(await drawn(page)).toEqual(['claw', 'jump', 'stick']);
  await shot(page, info, 'menus-8-title-settings-layout');
});

test('GDD-CTL-03 in the menus: the level clear screen before and with its results menu', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'the desktop draws no touch buttons');
  await start(page, isMobile, '/?level=0-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  // Two seconds of play, then to the exit (the shortcut every clear-screen shot takes).
  await page.evaluate(() => window.__PONCHO__!.step(120));
  await page.evaluate(() => window.__PONCHO__!.teleport(1400, 224));
  await page.evaluate(() => window.__PONCHO__!.step(1));
  expect(await page.evaluate(() => window.__PONCHO__!.phase())).toBe('clear');
  await page.evaluate(() => window.__PONCHO__!.step(30));
  await page.waitForFunction(() => window.__PONCHO__!.clearDrawn().lines >= 1 && window.__PONCHO__!.touch().drawn.length === 4);
  await shot(page, info, 'menus-9-clear-before-menu');
  await page.evaluate(() => window.__PONCHO__!.step(30));
  await waitForResults(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().drawn.length === 1);
  expect(await drawn(page)).toEqual(['pause']);
  await shot(page, info, 'menus-10-results');
});
