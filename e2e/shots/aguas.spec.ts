// Screenshots of 5-3 (GDD-WLD-28, GDD-WLD-24, GDD-ENM-06, GDD-WLD-30) for visual review: the cloud stood on and gone through, the Anguila in the
// mist, warning, striking and breaking the crust, the drowned forest, the ark's bones and its rain, the flume's front and the well. Run with
// `npm run shots`; images land in shots/ (not committed). Places come from `src/levels/level5-3.ts` (L-062).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { TILE } from '../../src/config/tuning';
import { LEVEL_5_3_ANGUILAS, LEVEL_5_3_BAIT_BANK_ROW, LEVEL_5_3_FLOOR_ROW, LEVEL_5_3_FLUME_ROW, LEVEL_5_3_HIGH_ROW, LEVEL_5_3_LAST_ROW, LEVEL_5_3_SURFACE_ROW } from '../../src/levels/level5-3';
import { start } from '../helpers';

const SURFACE = LEVEL_5_3_SURFACE_ROW * TILE;

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine here, only to let the paused frame render before the screenshot
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
/** Holds `jump` (and runs `move`) for `n` steps. */
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });
/** From 50 px over the water at `x`: a dive in. */
const dive = async (page: Page, x: number, over = 50) => {
  await put(page, x, SURFACE - over);
  await go(page, 7);
  await go(page, 2, true);
};
/** Steps until the first Anguila (or number `which`) is in `phase`, or up to 2 steps on, 240 at most. */
const until = async (page: Page, which: number, phase: string) => {
  for (let i = 0; i < 80 && (await page.evaluate((w) => window.__PONCHO__!.cenote()!.eels[w], which)) !== phase; i++) await go(page, 3);
};
const open = async (page: Page, isMobile: boolean) => {
  const errors = await start(page, isMobile, '/?level=5-3');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('aguas', async ({ page, isMobile }, info) => {
  const errors = await open(page, isMobile);
  await put(page, 6 * TILE, LEVEL_5_3_FLOOR_ROW * TILE);
  await go(page, 60);
  await shot(page, info, 'aguas-1-start');
  await put(page, 20 * TILE, SURFACE + 10);
  await go(page, 160);
  await shot(page, info, 'aguas-2-on-the-cloud');
  await dive(page, 27 * TILE, 60);
  await go(page, 24);
  await shot(page, info, 'aguas-3-through');
  await go(page, 16, false, 1);
  await shot(page, info, 'aguas-4-under-the-wall');
  // The bait: he stands in the light while she comes.
  await put(page, 66.5 * TILE, SURFACE + 5 * TILE);
  await go(page, 36);
  await shot(page, info, 'aguas-5-line');
  await until(page, 0, 'whirl');
  await go(page, 9);
  await shot(page, info, 'aguas-6-whirl');
  await go(page, 14, false, -1);
  await until(page, 0, 'strike');
  await go(page, 4);
  await shot(page, info, 'aguas-7-strike');
  expect(errors).toEqual([]);
});

test('aguas, the forest', async ({ page, isMobile }, info) => {
  const errors = await open(page, isMobile);
  await dive(page, 88 * TILE);
  await go(page, 26, false, 1);
  await shot(page, info, 'aguas-8-forest');
  await go(page, 6, true, 1);
  await go(page, 14, false, 1);
  await shot(page, info, 'aguas-9-plunge');
  await put(page, 97 * TILE, SURFACE + 60);
  await go(page, 150);
  await shot(page, info, 'aguas-10-forest-light');
  expect(errors).toEqual([]);
});

test('aguas, the second half', async ({ page, isMobile }, info) => {
  const errors = await open(page, isMobile);
  await put(page, 105 * TILE, LEVEL_5_3_HIGH_ROW * TILE);
  await go(page, 54);
  await shot(page, info, 'aguas-11-bell');
  await go(page, 38);
  await shot(page, info, 'aguas-12-rain');
  await go(page, 60);
  await shot(page, info, 'aguas-13-regrown');
  await dive(page, 116 * TILE);
  await go(page, 30, false, 1);
  await shot(page, info, 'aguas-14-ark');
  await put(page, 131 * TILE, SURFACE + 9 * TILE);
  await go(page, 4);
  await shot(page, info, 'aguas-15-tusks');
  await put(page, LEVEL_5_3_ANGUILAS[1].x, SURFACE + 3 * TILE);
  await go(page, 60);
  await until(page, 1, 'whirl');
  await go(page, 24);
  await shot(page, info, 'aguas-16-ark-eel');
  await put(page, 145 * TILE, LEVEL_5_3_HIGH_ROW * TILE);
  await go(page, 60);
  await put(page, 153 * TILE, LEVEL_5_3_FLUME_ROW * TILE);
  await go(page, 40, false, 1);
  await shot(page, info, 'aguas-17-front');
  await put(page, 171.5 * TILE, 14 * TILE);
  await go(page, 122);
  await shot(page, info, 'aguas-18-islet');
  await put(page, 224 * TILE, 13 * TILE);
  await go(page, 60);
  await shot(page, info, 'aguas-19-wall');
  await put(page, 233 * TILE, LEVEL_5_3_FLUME_ROW * TILE + 6 * TILE);
  await go(page, 30);
  await shot(page, info, 'aguas-20-well');
  await put(page, 236.5 * TILE, LEVEL_5_3_LAST_ROW * TILE);
  await go(page, 60);
  await shot(page, info, 'aguas-21-exit');
  await put(page, 72 * TILE, LEVEL_5_3_BAIT_BANK_ROW * TILE);
  await go(page, 40);
  await shot(page, info, 'aguas-22-first-ofrenda');
  await put(page, 122.5 * TILE, 20 * TILE);
  await go(page, 40);
  await shot(page, info, 'aguas-23-secret');
  expect(errors).toEqual([]);
});
