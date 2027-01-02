// Screenshots of 5-2 (GDD-WLD-27, GDD-ENM-06, GDD-WLD-24, GDD-WLD-25) for visual review: the spring, the lid asleep and ridden, the window and
// its drip, she who hears warning, rushing and through the wall, the cathedral dark and lit, the last room and the ledge. Run with
// `npm run shots`; images land in shots/ (not committed). Places come from `src/levels/level5-2.ts` (L-062).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { TILE } from '../../src/config/tuning';
import { LEVEL_5_2_FLOOR_ROW, LEVEL_5_2_GALLERY, LEVEL_5_2_JICOTEAS, LEVEL_5_2_LAST_BANK, LEVEL_5_2_LEDGE, LEVEL_5_2_SURFACE_ROW } from '../../src/levels/level5-2';
import { start } from '../helpers';

const FLOOR = LEVEL_5_2_FLOOR_ROW * TILE;
const SURFACE = LEVEL_5_2_SURFACE_ROW * TILE;

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine here, only to let the paused frame render before the screenshot
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
/** Holds `jump` (and runs `move`) for `n` steps. */
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });
/** From in the air: a tap, which dives. */
const dive = async (page: Page) => {
  await go(page, 7);
  await go(page, 2, true);
};

test('dormido', async ({ page, isMobile }, info) => {
  const errors = await start(page, isMobile, '/?level=5-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await put(page, 9 * TILE, FLOOR);
  await go(page, 40);
  await shot(page, info, 'dormido-1-spring');
  await put(page, 14 * TILE, SURFACE - 60);
  await dive(page);
  await go(page, 45, false, 1);
  await shot(page, info, 'dormido-2-under-the-grille');
  await put(page, 38 * TILE, FLOOR);
  await go(page, 60);
  await shot(page, info, 'dormido-3-lid');
  await put(page, LEVEL_5_2_JICOTEAS[0].x, SURFACE - 50);
  await dive(page);
  await go(page, 24);
  await shot(page, info, 'dormido-4-ridden');
  await go(page, 34);
  await shot(page, info, 'dormido-5-way-on');
  await put(page, 65 * TILE, 11 * TILE);
  await go(page, 60);
  // On until a drip is about to fall and the Dama is home or resting, then into her rush.
  for (let i = 0; i < 300 && !(await page.evaluate(() => window.__PONCHO__!.cenote()!.damas[0] === 'hears')); i++) await go(page, 2);
  await go(page, 14);
  await shot(page, info, 'dormido-6-window-hears');
  await go(page, 30);
  await shot(page, info, 'dormido-7-window-rush');
  await put(page, 79 * TILE, FLOOR);
  await go(page, 60);
  await shot(page, info, 'dormido-8-who-hears');
  await put(page, 93.5 * TILE, SURFACE - 50);
  await dive(page);
  await go(page, 26);
  await shot(page, info, 'dormido-9-heard');
  await go(page, 40, true);
  await shot(page, info, 'dormido-10-rush');
  await go(page, 22, true, -1);
  await shot(page, info, 'dormido-11-wall-breaks');
  expect(errors).toEqual([]);
});

test('dormido, the second half', async ({ page, isMobile }, info) => {
  const errors = await start(page, isMobile, '/?level=5-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await put(page, 108 * TILE, FLOOR);
  await go(page, 60);
  await shot(page, info, 'dormido-12-hall-dark');
  await put(page, 121 * TILE, SURFACE - 40);
  await dive(page);
  await go(page, 24);
  await shot(page, info, 'dormido-13-hall-lit');
  await put(page, 133 * TILE, SURFACE + 9 * TILE);
  await go(page, 30, true);
  await shot(page, info, 'dormido-14-shaft');
  await put(page, 146 * TILE, LEVEL_5_2_GALLERY.row * TILE);
  await go(page, 60);
  await shot(page, info, 'dormido-15-gallery');
  await put(page, 172 * TILE, SURFACE + 16);
  await go(page, 60, true, 1);
  await shot(page, info, 'dormido-16-over-her');
  await put(page, 188 * TILE, SURFACE + 16);
  await go(page, 50, true);
  await shot(page, info, 'dormido-17-second-lid');
  await put(page, LEVEL_5_2_JICOTEAS[1].x, SURFACE - 50);
  await dive(page);
  await go(page, 62);
  await shot(page, info, 'dormido-18-under-the-roots');
  await put(page, 185 * TILE, LEVEL_5_2_LEDGE.row * TILE);
  await go(page, 60);
  await shot(page, info, 'dormido-19-ledge');
  await put(page, LEVEL_5_2_LAST_BANK.col0 * TILE + 40, LEVEL_5_2_LAST_BANK.row * TILE);
  await go(page, 60);
  await shot(page, info, 'dormido-20-exit');
  expect(errors).toEqual([]);
});
