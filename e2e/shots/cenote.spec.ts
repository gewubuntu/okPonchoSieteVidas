// Screenshots of the cenote's first rooms (GDD-WLD-24, GDD-WLD-25, GDD-WLD-26, GDD-MOV-10) in their lab, lab-5c, for visual review: the crust at
// the cliff's foot, the dive's drop, the crust breaking, the flooded tunnel, the mirror room under water and at the top of the launch, and the
// open sky's dive. Run with `npm run shots`; images land in shots/ (not committed). Places come from `src/levels/lab5c.ts` (L-062).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { TILE } from '../../src/config/tuning';
import { LAB_5C_BALCONY_COL, LAB_5C_LAJA, LAB_5C_LEDGE, LAB_5C_POOLS } from '../../src/levels/lab5c';
import { start } from '../helpers';

const SURFACE = LAB_5C_POOLS[0].row0 * TILE;
const SKY = LAB_5C_POOLS[1].row0 * TILE;
const CRUST_Y = LAB_5C_LAJA.row * TILE;

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine here, only to let the paused frame render before the screenshot
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
/** Holds `jump` (and runs `move`) for `n` steps. */
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });

test('cenote', async ({ page, isMobile }, info) => {
  const errors = await start(page, isMobile, '/?level=lab-5c');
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
  await put(page, LAB_5C_BALCONY_COL * TILE, LAB_5C_LEDGE.row * TILE);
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
