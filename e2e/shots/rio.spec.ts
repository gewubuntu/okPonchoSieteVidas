// Screenshots of 4-2 (GDD-WLD-22, GDD-WLD-05, GDD-ENM-05) for visual review: each room with Poncho in it, as he meets it. Run with `npm run shots`;
// images land in shots/ (not committed). Places come from `src/levels/level4-2.ts` (L-062).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { TILE } from '../../src/config/tuning';
import { LEVEL_4_2_BANK_ROW, LEVEL_4_2_SECRET } from '../../src/levels/level4-2';
import { start } from '../helpers';

const BANK = LEVEL_4_2_BANK_ROW * TILE;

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
/** Poncho hanging on vine `i`, `k` steps into its swing, the camera come to him; then on, hanging, until enemy `e` is `n` steps into `phase`. */
const hang = async (page: Page, i: number, k: number, wait?: { e: number; phase: string; n: number }) => {
  await page.evaluate((p) => {
    const game = window.__PONCHO__!;
    const still = { move: 0, jumpHeld: false };
    const { anchor, length } = game.lianas()[p.i]!;
    // The camera cuts to where he will hang.
    game.teleport(anchor.x, anchor.y + length + 32);
    game.hangOn(p.i, 0, 1);
    game.step(30, still);
    for (let n = 0; p.wait && n < 400 && game.enemies()[p.wait.e]!.phase !== p.wait.phase; n++) game.step(1, still);
    if (p.wait) game.step(p.wait.n, still);
    game.hangOn(p.i, p.k, 1);
    game.step(1, still);
  }, { i, k, wait });
};

const begin = async (page: Page, isMobile: boolean) => {
  const errors = await start(page, isMobile, '/?level=4-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('rio', async ({ page, isMobile }, info) => {
  const errors = await begin(page, isMobile);
  await put(page, 10, BANK);
  await shot(page, info, 'rio-1-start');
  await hang(page, 1, 20);
  await shot(page, info, 'rio-2-high-bank');
  await hang(page, 2, 8, { e: 0, phase: 'rings', n: 14 });
  await shot(page, info, 'rio-3-rings');
  await hang(page, 2, 14, { e: 0, phase: 'leap', n: 34 });
  await shot(page, info, 'rio-4-leap');
  await put(page, 68.2, 13 * TILE, 20);
  await shot(page, info, 'rio-5-thread-quivers');
  await put(page, 65.6, BANK, 62);
  await shot(page, info, 'rio-6-weaver-hangs');
  await hang(page, 4, 22, { e: 1, phase: 'leap', n: 40 });
  await shot(page, info, 'rio-7-four-vines');
  await put(page, LEVEL_4_2_SECRET.col + 0.5, (LEVEL_4_2_SECRET.row - 3) * TILE, 40);
  await shot(page, info, 'rio-8-secret');
  expect(errors).toEqual([]);
});

test('rio, the second half', async ({ page, isMobile }, info) => {
  const errors = await begin(page, isMobile);
  await hang(page, 7, 20);
  await shot(page, info, 'rio-9-court');
  await put(page, 120.6, 9 * TILE, 1);
  await go(page, 12, 1);
  await shot(page, info, 'rio-10-court-wall');
  await hang(page, 8, 78);
  await shot(page, info, 'rio-11-court-back-swing');
  await hang(page, 10, 24);
  await shot(page, info, 'rio-12-mirror');
  await hang(page, 13, 20);
  await shot(page, info, 'rio-13-rapids');
  await put(page, 191.2, 5 * TILE);
  await shot(page, info, 'rio-14-wall-top');
  await page.evaluate(() => {
    for (let n = 0; n < 400 && window.__PONCHO__!.enemies()[3]!.phase !== 'rings'; n++) window.__PONCHO__!.step(1, { move: 0, jumpHeld: false });
  });
  await go(page, 10);
  await go(page, 34, 1);
  await go(page, 40, 1, true);
  await shot(page, info, 'rio-15-last-glide');
  await put(page, 207.6, BANK, 58);
  await shot(page, info, 'rio-16-last-weaver');
  await put(page, 150.5, 14 * TILE, 1);
  await go(page, 14);
  await shot(page, info, 'rio-17-falls-in');
  expect(errors).toEqual([]);
});
