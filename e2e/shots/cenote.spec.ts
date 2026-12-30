// Screenshots of 5-1 (GDD-WLD-26: GDD-WLD-24, GDD-WLD-25, GDD-WLD-29, GDD-MOV-10) for visual review: the crust at the cliff's foot, the dive's
// drop, the crust breaking, the flooded tunnel, the mirror room under water and at the top of the launch, and the open sky's dive; then the
// straws, one breaking, the bat, the well with its three crusts, the current and the exit. Run with `npm run shots`; images land in shots/ (not committed). Places come from `src/levels/level5-1.ts` (L-062).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { TILE } from '../../src/config/tuning';
import { LEVEL_5_1_BALCONY_COL, LEVEL_5_1_LAJA, LEVEL_5_1_LAST_BANK, LEVEL_5_1_LEDGE, LEVEL_5_1_POOLS, LEVEL_5_1_SILLS } from '../../src/levels/level5-1';
import { start } from '../helpers';

const SURFACE = LEVEL_5_1_POOLS[0].row0 * TILE;
const SKY = LEVEL_5_1_POOLS[1].row0 * TILE;
const CRUST_Y = LEVEL_5_1_LAJA.row * TILE;

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine here, only to let the paused frame render before the screenshot
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
/** Holds `jump` (and runs `move`) for `n` steps. */
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });

test('cenote', async ({ page, isMobile }, info) => {
  const errors = await start(page, isMobile, '/?level=5-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await put(page, 28 * TILE, CRUST_Y);
  await go(page, 30);
  await shot(page, info, 'cenote-1-crust');
  // A jump onto the crust, a tap at its top, and the drop.
  await put(page, 33 * TILE, CRUST_Y);
  await go(page, 10);
  await go(page, 18, true);
  await go(page, 1);
  await go(page, 2, true);
  await go(page, 9);
  await shot(page, info, 'cenote-2-dive');
  await go(page, 4);
  await shot(page, info, 'cenote-3-crust-breaks');
  await go(page, 90);
  await go(page, 70, false, 1);
  await shot(page, info, 'cenote-4-tunnel');
  // The mirror room: sinking level with the twin, and the launch it gives.
  await put(page, 72.5 * TILE, SURFACE + 100);
  await go(page, 28);
  await shot(page, info, 'cenote-5-mirror-under');
  await go(page, 46, true);
  await shot(page, info, 'cenote-6-mirror-out');
  // The open sky: from the balcony down, and out again.
  await put(page, LEVEL_5_1_BALCONY_COL * TILE, LEVEL_5_1_LEDGE.row * TILE);
  await go(page, 40);
  await go(page, 12, false, 1);
  await shot(page, info, 'cenote-7-balcony');
  await put(page, 104 * TILE, SKY - 40);
  await go(page, 8);
  await go(page, 2, true);
  await go(page, 14);
  await shot(page, info, 'cenote-8-splash');
  await go(page, 20);
  await go(page, 40, true, 1);
  await shot(page, info, 'cenote-9-breach');
  expect(errors).toEqual([]);
});

test('cenote, the second half', async ({ page, isMobile }, info) => {
  const errors = await start(page, isMobile, '/?level=5-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  // From the far bank, the first straws and their sill; in the water, as deep as the hilos; and out onto the sill.
  await put(page, 134 * TILE, 21 * TILE);
  await go(page, 40);
  await shot(page, info, 'cenote-10-straws');
  await go(page, 12, false, 1);
  await go(page, 70, false, 1);
  await shot(page, info, 'cenote-11-straws-under');
  await go(page, 34, true, 1);
  await shot(page, info, 'cenote-12-straws-out');
  const [, , sill] = LEVEL_5_1_SILLS;
  await put(page, 163 * TILE, sill.row * TILE);
  await go(page, 60);
  await shot(page, info, 'cenote-14-bat');
  // The well: standing over it, then the dive through its crusts.
  await put(page, 178 * TILE, sill.row * TILE);
  await go(page, 40);
  await shot(page, info, 'cenote-15-well');
  await go(page, 16, true, 1);
  await go(page, 6, false, 1);
  await go(page, 2, true);
  await go(page, 22);
  await shot(page, info, 'cenote-16-well-dive');
  await go(page, 150);
  await shot(page, info, 'cenote-17-current');
  await put(page, (LEVEL_5_1_LAST_BANK.col0 + 1) * TILE, LEVEL_5_1_LAST_BANK.row * TILE);
  await go(page, 40);
  await shot(page, info, 'cenote-18-exit');
  // Too deep in the second pool: the straws break, and he is on his way back to the ofrenda.
  await put(page, 149 * TILE, SKY + 120);
  await go(page, 60);
  await go(page, 44, true);
  await shot(page, info, 'cenote-13-straws-break');
  expect(errors).toEqual([]);
});
