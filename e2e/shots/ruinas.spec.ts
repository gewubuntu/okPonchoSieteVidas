// Screenshots of 4-1 (GDD-WLD-21, GDD-WLD-31, GDD-WLD-32, GDD-ENM-05) for visual review: each room with Poncho in it, as he meets it. Run with
// `npm run shots`; images land in shots/ (not committed). Places come from `src/levels/level4-1.ts` (L-062).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { TILE } from '../../src/config/tuning';
import { LEVEL_4_1_DEEP_ROW, LEVEL_4_1_GROUND_ROW } from '../../src/levels/level4-1';
import { start } from '../helpers';

const GROUND = LEVEL_4_1_GROUND_ROW * TILE;
const DEEP = LEVEL_4_1_DEEP_ROW * TILE;

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine here, only to let the paused frame render before the screenshot
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
const go = (page: Page, n: number, move = 0, jumpHeld = false) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
/** Poncho put down with his feet at (`col`, `y`), and the camera given `settle` steps to come to him. */
const put = async (page: Page, col: number, y: number, settle = 90) => {
  await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x: col * TILE, y });
  await go(page, settle);
};
/** On until Rana `i` is in `phase`. */
const until = async (page: Page, i: number, phase: string) => {
  for (let n = 0; n < 320 && !(await page.evaluate((p) => window.__PONCHO__!.enemies()[p.i]!.phase === p.phase, { i, phase })); n++) await go(page, 1);
};

const begin = async (page: Page, isMobile: boolean) => {
  const errors = await start(page, isMobile, '/?level=4-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('ruinas', async ({ page, isMobile }, info) => {
  const errors = await begin(page, isMobile);
  await put(page, 10, GROUND);
  await shot(page, info, 'ruinas-1-start');
  await put(page, 24.4, DEEP);
  await shot(page, info, 'ruinas-2-well');
  await put(page, 45, GROUND);
  await go(page, 1, 1, true);
  await go(page, 24, 1, true);
  await go(page, 8, 1);
  await shot(page, info, 'ruinas-3-lone-wall');
  await put(page, 63.5, GROUND);
  await shot(page, info, 'ruinas-4-loose-stones');
  await put(page, 62.4, 13 * TILE, 1);
  await go(page, 17, -1);
  await shot(page, info, 'ruinas-5-stones-wake');
  await go(page, 18, 1, true);
  await shot(page, info, 'ruinas-6-stones-gone');
  await put(page, 77.4, 14 * TILE);
  await shot(page, info, 'ruinas-7-thorns');
  expect(errors).toEqual([]);
});

test('ruinas, the second half', async ({ page, isMobile }, info) => {
  const errors = await begin(page, isMobile);
  await put(page, 94, GROUND);
  await until(page, 0, 'sleep');
  await shot(page, info, 'ruinas-8-court-asleep');
  await until(page, 0, 'awake');
  await go(page, 2);
  await shot(page, info, 'ruinas-9-court-awake');
  await until(page, 0, 'hop');
  await go(page, 14);
  await shot(page, info, 'ruinas-10-court-hop');
  await put(page, 119.5, GROUND);
  await shot(page, info, 'ruinas-11-her-chimney');
  await put(page, 130, 12 * TILE, 8);
  await shot(page, info, 'ruinas-12-way-down');
  await put(page, 138, DEEP);
  await shot(page, info, 'ruinas-13-pit');
  await put(page, 143.5, DEEP);
  await shot(page, info, 'ruinas-13b-pit-edge');
  await put(page, 173.4, DEEP);
  await shot(page, info, 'ruinas-14-tower-foot');
  await put(page, 196, 6 * TILE);
  await shot(page, info, 'ruinas-15-exit');
  expect(errors).toEqual([]);
});
