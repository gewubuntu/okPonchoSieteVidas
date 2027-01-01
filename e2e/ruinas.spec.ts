import { expect, test, type Page } from '@playwright/test';
import { LIVES_MAX, TILE } from '../src/config/tuning';
import { LEVEL_4_1, LEVEL_4_1_GROUND_ROW, LEVEL_4_1_THORNS } from '../src/levels/level4-1';
import { boot } from './helpers';

// GDD-WLD-21, GDD-WLD-31, GDD-WLD-32, GDD-ENM-05: 4-1 in the real game, on both screens: the loose stones his claws wake, the thorns on a wall
// and the Rana, drawn and heard. The rules are unit-tested in `src/sim/`, and the level is played from start to exit in
// `src/levels/level4-1.test.ts`.
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });
const go = (page: Page, n: number, move = 0, jumpHeld = false) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const lives = (page: Page) => page.evaluate(() => window.__PONCHO__!.lives());
const sounds = (page: Page) => page.evaluate(() => [...window.__PONCHO__!.sfx()] as string[]);
const props = (page: Page) => page.evaluate(() => window.__PONCHO__!.props2());
const paused = async (page: Page) => {
  const errors = await boot(page, '/?level=4-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('GDD-WLD-31 the stones he clings to rattle, flash and go, and come back; those of the other wall stay', async ({ page }) => {
  const errors = await paused(page);
  await put(page, 62.4 * TILE, 13 * TILE);
  await go(page, 8, -1);
  const held = LEVEL_4_1.crumbles.findIndex((c) => c.col === 61 && c.row === 12);
  const across = LEVEL_4_1.crumbles.findIndex((c) => c.col === 66 && c.row === 12);
  const woken = (await props(page)).crumbles;
  expect(woken[held]!.texture).toBe('selva:things');
  expect(await sounds(page)).toContain('sillar');
  await go(page, 32, 1);
  const gone = (await props(page)).crumbles;
  expect([gone[held]!.visible, gone[across]!.visible]).toEqual([false, true]);
  await go(page, 122);
  expect((await props(page)).crumbles[held]!.visible).toBe(true);
  expect(await lives(page)).toBe(LIVES_MAX);
  expect(errors).toEqual([]);
});

test('GDD-WLD-32 the vine is drawn on its walls and on the floor, and holding on to it costs a life', async ({ page }) => {
  const errors = await paused(page);
  const { spikes } = await props(page);
  expect(spikes.map((s) => s.look)).toEqual(LEVEL_4_1.spikes.map((s) => (s.side === undefined ? 'thornFloor' : 'thornWall')));
  const [left] = LEVEL_4_1_THORNS;
  await put(page, left.col * TILE + 7, (left.row0 + 2) * TILE);
  await go(page, 3, left.side);
  expect(await lives(page)).toBe(LIVES_MAX - 1);
  expect(errors).toEqual([]);
});

test('GDD-ENM-05 the Rana croaks as she wakes, asleep she lets him by and awake she costs a life', async ({ page }) => {
  const errors = await paused(page);
  // All in the page: a call for each step was too slow for a busy runner.
  const on = (want: string) =>
    page.evaluate((w) => {
      for (let n = 0; n < 320 && window.__PONCHO__!.enemies()[0]!.phase !== w; n++) window.__PONCHO__!.step(1, { move: 0, jumpHeld: false });
    }, want);
  await put(page, 94 * TILE, LEVEL_4_1_GROUND_ROW * TILE);
  await on('hop');
  await on('sleep');
  const her = await page.evaluate(() => window.__PONCHO__!.enemies()[0]!);
  await put(page, her.x, her.y + 20);
  await go(page, 2);
  expect(await lives(page)).toBe(LIVES_MAX);
  await put(page, 94 * TILE, LEVEL_4_1_GROUND_ROW * TILE);
  await on('awake');
  expect(await sounds(page)).toContain('croak');
  await put(page, her.x, her.y + 20);
  await go(page, 2);
  expect(await lives(page)).toBe(LIVES_MAX - 1);
  expect(errors).toEqual([]);
});
