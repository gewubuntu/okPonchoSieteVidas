// Screenshots of 5-4 (GDD-BOS-06) for visual review: La Ronca on her beam and each of her attacks, the drunk pool, her slump and the water she pours
// out, the arena breaking, the bar of phase 3, the raft and her defeat. Run with `npm run shots`; images land in shots/ (not committed).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import type { RoncaState } from '../../src/sim/ronca';
import { start } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine here, only to let the paused frame render before the screenshot
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
/** She in phase `hits + 1` as `more` says, Poncho at (`x`, `y`), then `n` steps holding `jump` and running `move`. */
const pose = (page: Page, hits: number, more: Partial<RoncaState>, x: number, y: number, n: number, jumpHeld = false, move = 0) =>
  page.evaluate((p) => {
    const g = window.__PONCHO__!;
    g.setRonca(p.hits, p.more);
    g.teleport(p.x, p.y);
    g.step(p.n, { move: p.move, jumpHeld: p.jumpHeld });
  }, { hits, more, x, y, n, jumpHeld, move });
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const open = async (page: Page, isMobile: boolean) => {
  const errors = await start(page, isMobile, '/?level=5-4');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('ronca, phase 1', async ({ page, isMobile }, info) => {
  const errors = await open(page, isMobile);
  await pose(page, 0, {}, 48, 112, 30);
  await shot(page, info, 'ronca-1-start');
  await pose(page, 0, { mode: 'rattle', age: 4 }, 300, 100, 18, true);
  await shot(page, info, 'ronca-2-rattle');
  await pose(page, 0, { mode: 'fall', age: 0 }, 340, 200, 24);
  await shot(page, info, 'ronca-3-waves');
  await pose(page, 0, { mode: 'tremble', age: 0 }, 330, 190, 24, true);
  await shot(page, info, 'ronca-4-tremble');
  await pose(page, 0, { mode: 'toll', age: 0 }, 300, 60, 8, true);
  await shot(page, info, 'ronca-5-toll');
  await pose(page, 0, { mode: 'sip', y: 128, age: 0 }, 300, 220, 40);
  await shot(page, info, 'ronca-6-sip');
  // Coming up fast enough: her lip glows; then the ring.
  await pose(page, 0, { mode: 'dazed', age: 0 }, 240, 254, 26, true);
  await shot(page, info, 'ronca-7-hot');
  await go(page, 7, true);
  await shot(page, info, 'ronca-8-ring');
  expect(errors).toEqual([]);
});

test('ronca, phase 2', async ({ page, isMobile }, info) => {
  const errors = await open(page, isMobile);
  await pose(page, 1, { mode: 'drink', surface: 128, age: 0 }, 60, 112, 62);
  await shot(page, info, 'ronca-9-drink');
  await pose(page, 1, { mode: 'fall', age: 0, turn: 1 }, 74, 112, 40);
  await shot(page, info, 'ronca-10-low');
  await pose(page, 1, { mode: 'slump', y: 200, age: 10 }, 190, 100, 14, true, 1);
  await shot(page, info, 'ronca-11-slump');
  await pose(page, 1, { mode: 'pour', y: 200, age: 0 }, 300, 100, 20, true);
  await shot(page, info, 'ronca-12-pour');
  await pose(page, 1, { mode: 'open', surface: 128, age: 0 }, 240, 240, 20);
  await shot(page, info, 'ronca-13-open');
  expect(errors).toEqual([]);
});

test('ronca, phase 3', async ({ page, isMobile }, info) => {
  const errors = await open(page, isMobile);
  await pose(page, 2, { mode: 'break', raft: null, age: 0 }, 48, 112, 26);
  await shot(page, info, 'ronca-14-cracks');
  await pose(page, 2, { mode: 'break', raft: null, age: 29 }, 240, 100, 26, true);
  await shot(page, info, 'ronca-15-break');
  await pose(page, 2, {}, 144, 124, 10);
  await shot(page, info, 'ronca-16-raft');
  await pose(page, 2, { mode: 'bar', raft: null, age: 25, turn: 2, peal: 1 }, 240, 200, 18);
  await shot(page, info, 'ronca-17-breath');
  await pose(page, 2, { mode: 'bar', raft: null, age: 44, turn: 2, peal: 2 }, 240, 230, 7);
  await shot(page, info, 'ronca-18-boil');
  await pose(page, 2, { mode: 'bar', raft: null, age: 0, turn: 2, peal: 2 }, 262, 92, 9, true);
  await shot(page, info, 'ronca-19-toll');
  await pose(page, 2, { mode: 'defeated', hits: 3, raft: null, age: 0, peal: 3 }, 262, 140, 50);
  await shot(page, info, 'ronca-20-home');
  expect(errors).toEqual([]);
});
