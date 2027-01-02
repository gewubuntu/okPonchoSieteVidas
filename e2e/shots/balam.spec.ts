// Screenshots of 4-4 (GDD-BOS-05) for visual review: Balam's plinth, his growl and the mark he leaves, his claws stuck in a wall, in a liana and in the hall's
// floor, what his hits break, the breath of phase 3 and his rosettes, and his defeat. Run with `npm run shots`; images land in shots/ (not committed).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import type { BalamState } from '../../src/sim/balam';
import { start } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine here, only to let the paused frame render before the screenshot
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
/** Him in phase `hits + 1` as `more` says, Poncho at (`x`, `y`), then `n` steps holding `jump` and running `move`. */
const pose = (page: Page, hits: number, more: Partial<BalamState>, x: number, y: number, n: number, jumpHeld = false, move = 0) =>
  page.evaluate((p) => {
    const g = window.__PONCHO__!;
    g.setBalam(p.hits, p.more);
    g.teleport(p.x, p.y);
    g.step(p.n, { move: p.move, jumpHeld: p.jumpHeld });
  }, { hits, more, x, y, n, jumpHeld, move });
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const open = async (page: Page, isMobile: boolean) => {
  const errors = await start(page, isMobile, '/?level=4-4');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};
const FLOOR = 240;
/** A leap from (`x`, the floor) to (`tx`, `ty`). */
const leap = (x: number, tx: number, ty: number): Partial<BalamState> => ({ x, y: FLOOR, from: { x, y: FLOOR }, to: { x: tx, y: ty }, dir: tx < x ? -1 : 1 });

test('balam, phase 1', async ({ page, isMobile }, info) => {
  const errors = await open(page, isMobile);
  await pose(page, 0, {}, 136, FLOOR, 20);
  await shot(page, info, 'balam-1-stone');
  await pose(page, 0, { mode: 'prowl', age: 0, x: 300 }, 90, 130, 24, false, 1);
  await shot(page, info, 'balam-2-prowl');
  await pose(page, 0, { mode: 'crouch', age: 2, attack: 'slash', face: -1, over: 128, ...leap(260, 32, 190) }, 22, 90, 22, false, -1);
  await shot(page, info, 'balam-3-mark');
  await pose(page, 0, { mode: 'leap', age: 4, attack: 'slash', face: -1, over: 128, ...leap(260, 32, 190) }, 60, 90, 14, true, 1);
  await shot(page, info, 'balam-4-leap');
  await pose(page, 0, { mode: 'stuck', age: 10, attack: 'slash', face: -1, ...leap(260, 32, 190), x: 32, y: 190 }, 90, 70, 20, false, 1);
  await shot(page, info, 'balam-5-stuck');
  await pose(page, 0, { mode: 'stuck', age: 60, attack: 'slash', face: -1, ...leap(260, 32, 190), x: 44, y: FLOOR }, 96, FLOOR, 2);
  await go(page, 20, true, -1);
  await shot(page, info, 'balam-5b-low');
  await pose(page, 0, { mode: 'crouch', age: 2, attack: 'roar', over: 128, ...leap(100, 240, FLOOR) }, 90, 90, 22, false, 1);
  await shot(page, info, 'balam-6-roar-mark');
  await pose(page, 0, { mode: 'stuck', age: 40, attack: 'roar', ...leap(100, 240, FLOOR), x: 240 }, 190, 130, 22, true, 0);
  await shot(page, info, 'balam-7-roar');
  expect(errors).toEqual([]);
});

test('balam, phase 2', async ({ page, isMobile }, info) => {
  const errors = await open(page, isMobile);
  await pose(page, 1, { mode: 'hurt', age: 28, attack: 'slash', face: -1, from: { x: 32, y: 190 }, to: { x: 336, y: FLOOR } }, 120, 150, 12, true);
  await shot(page, info, 'balam-8-pillars');
  await go(page, 12, true);
  await shot(page, info, 'balam-9-vines');
  await pose(page, 1, { mode: 'crouch', age: 2, attack: 'vine', vine: 0, over: 190, ...leap(330, 136, 218) }, 240, 190, 22);
  await shot(page, info, 'balam-10-vine-mark');
  await pose(page, 1, { mode: 'stuck', age: 10, attack: 'vine', vine: 0, ...leap(330, 136, 218), x: 136, y: 218 }, 240, 190, 30);
  await shot(page, info, 'balam-11-vine-stuck');
  await pose(page, 1, { mode: 'stuck', age: 60, attack: 'vine', vine: 0, ...leap(330, 136, 218), x: 136, y: FLOOR }, 200, FLOOR, 2);
  await go(page, 20, true, -1);
  await shot(page, info, 'balam-11b-vine-low');
  expect(errors).toEqual([]);
});

test('balam, phase 3', async ({ page, isMobile }, info) => {
  const errors = await open(page, isMobile);
  await pose(page, 2, { mode: 'hurt', age: 28, attack: 'vine', from: { x: 136, y: 218 }, to: { x: 336, y: FLOOR } }, 180, 150, 14, true);
  await shot(page, info, 'balam-12-floor');
  await pose(page, 2, { mode: 'prowl', x: 380, missed: ['wall'] }, 240, 180, 30, true);
  await shot(page, info, 'balam-13-breath');
  await pose(page, 2, { mode: 'crouch', age: 2, attack: 'air', over: 130, missed: ['wall'], ...leap(360, 120, FLOOR) }, 240, 180, 24, true);
  await shot(page, info, 'balam-14-air-mark');
  await pose(page, 2, { mode: 'stuck', age: 60, attack: 'spent', missed: ['wall', 'vine', 'air'], ...leap(120, 184, FLOOR), x: 184 }, 240, 140, 24, true);
  await shot(page, info, 'balam-15-spent');
  await pose(page, 2, { mode: 'defeated', hits: 3, age: 0, from: { x: 192, y: FLOOR }, to: { x: 336, y: FLOOR }, x: 192, y: FLOOR }, 200, 150, 50, true);
  await shot(page, info, 'balam-16-calm');
  expect(errors).toEqual([]);
});
