// Screenshots of 4-3 (GDD-WLD-23, GDD-WLD-20, GDD-ENM-05) for visual review: each room with Poncho in it, as he meets it. Run with `npm run shots`;
// images land in shots/ (not committed). Places come from `src/levels/level4-3.ts` (L-062).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { TILE } from '../../src/config/tuning';
import { LEVEL_4_3_ROW, LEVEL_4_3_SECRET } from '../../src/levels/level4-3';
import { start } from '../helpers';

const ROW = LEVEL_4_3_ROW;

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine here, only to let the paused frame render before the screenshot
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
const go = (page: Page, n: number, move = 0, jumpHeld = false) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
/** Poncho put down with his feet on `row` at `col`, and the camera given `settle` steps to come to him. */
const put = async (page: Page, col: number, row: number, settle = 90) => {
  await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x: col * TILE, y: row * TILE });
  await go(page, settle);
};
/** Poncho let fall at (`col`, `row`) with jump held for `n` steps. */
const soar = async (page: Page, col: number, row: number, n: number) => {
  await put(page, col, row, 1);
  await go(page, n, 0, true);
};
/** Poncho hanging on vine `i`, `k` steps into its swing, the camera come to him. */
const hang = (page: Page, i: number, k: number) =>
  page.evaluate((p) => {
    const game = window.__PONCHO__!;
    const { anchor, length } = game.lianas()[p.i]!;
    // The camera cuts to where he will hang.
    game.teleport(anchor.x, anchor.y + length + 32);
    game.hangOn(p.i, 0, 1);
    game.step(30, { move: 0, jumpHeld: false });
    game.hangOn(p.i, p.k, 1);
    game.step(1, { move: 0, jumpHeld: false });
  }, { i, k });

const begin = async (page: Page, isMobile: boolean) => {
  const errors = await start(page, isMobile, '/?level=4-3');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('piramide', async ({ page, isMobile }, info) => {
  const errors = await begin(page, isMobile);
  await put(page, 12, ROW.court);
  await shot(page, info, 'piramide-1-breathing-floor');
  await put(page, 18, ROW.court, 50);
  await go(page, 62, 0, true);
  await shot(page, info, 'piramide-2-it-lifts-him');
  await put(page, 30.9, 30);
  await shot(page, info, 'piramide-3-monkey');
  await put(page, 45, ROW.terrace, 60);
  await shot(page, info, 'piramide-4-throat');
  await soar(page, 48.3, 33, 30);
  await shot(page, info, 'piramide-5-in-the-throat');
  await put(page, LEVEL_4_3_SECRET.col + 0.5, LEVEL_4_3_SECRET.row);
  await shot(page, info, 'piramide-6-secret');
  await put(page, 58, ROW.hall);
  await shot(page, info, 'piramide-7-hall');
  expect(errors).toEqual([]);
});

test('piramide, the second half', async ({ page, isMobile }, info) => {
  const errors = await begin(page, isMobile);
  await hang(page, 2, 12);
  await shot(page, info, 'piramide-8-heart');
  await soar(page, 87, 10, 30);
  await shot(page, info, 'piramide-9-heart-air');
  await put(page, 98, ROW.last);
  await shot(page, info, 'piramide-10-well-top');
  await soar(page, 99.5, 12, 30);
  await shot(page, info, 'piramide-11-well');
  await put(page, 115, ROW.well);
  await shot(page, info, 'piramide-12-wall-before-the-air');
  await put(page, 118.3, ROW.well, 1);
  await soar(page, 121.5, 20, 30);
  await shot(page, info, 'piramide-13-tower');
  await put(page, 132, ROW.crown);
  await shot(page, info, 'piramide-14-crown');
  expect(errors).toEqual([]);
});
