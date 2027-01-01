import { expect, test, type Page } from '@playwright/test';
import { LIVES_MAX, TEJEDORA, TILE } from '../src/config/tuning';
import { LEVEL_4_2, LEVEL_4_2_BANK_ROW, LEVEL_4_2_RIVER, LEVEL_4_2_WATER_ROW } from '../src/levels/level4-2';
import { boot } from './helpers';

// GDD-WLD-22, GDD-WLD-05, GDD-ENM-05: 4-2 in the real game, on both screens: the river that takes him, the Pejelagarto's rings and leap and the
// Tejedora's thread, drawn and heard. The rules are unit-tested in `src/sim/`, and the level is played from start to exit in
// `src/levels/level4-2.test.ts`. What takes many steps is stepped inside the page: one call to it each step is too slow on a busy runner.
const lives = (page: Page) => page.evaluate(() => window.__PONCHO__!.lives());
const sounds = (page: Page) => page.evaluate(() => [...window.__PONCHO__!.sfx()] as string[]);
const paused = async (page: Page) => {
  const errors = await boot(page, '/?level=4-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};
/** Steps, he standing still, until enemy `e` is in `phase`, then `n` more. */
const until = (page: Page, e: number, phase: string, n = 0) =>
  page.evaluate(
    (p) => {
      const game = window.__PONCHO__!;
      const idle = { move: 0, jumpHeld: false };
      for (let i = 0; i < 400 && game.enemies()[p.e]!.phase !== p.phase; i++) game.step(1, idle);
      if (p.n > 0) game.step(p.n, idle);
      return game.enemies()[p.e]!;
    },
    { e, phase, n },
  );

test('GDD-WLD-05 the river splashes as he falls in, and takes a life', async ({ page }) => {
  const errors = await paused(page);
  const middle = ((LEVEL_4_2_RIVER[1]!.col0 + LEVEL_4_2_RIVER[1]!.col1) / 2) * TILE;
  const seen = await page.evaluate(
    (p) => {
      const game = window.__PONCHO__!;
      game.teleport(p.x, p.y);
      const fx = new Set<string>();
      for (let i = 0; i < 90; i++) {
        game.step(1, { move: 0, jumpHeld: false });
        for (const kind of game.selva()!.fx) fx.add(kind);
      }
      return [...fx];
    },
    { x: middle + 3 * TILE, y: (LEVEL_4_2_WATER_ROW - 1) * TILE },
  );
  expect(seen).toContain('splash');
  expect(await sounds(page)).toContain('splash');
  expect(await lives(page)).toBe(LIVES_MAX - 1);
  expect(errors).toEqual([]);
});

test('GDD-ENM-05 the Pejelagarto bubbles in its rings, leaps out of the water and costs a life at its top', async ({ page }) => {
  const errors = await paused(page);
  await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x: 51 * TILE, y: LEVEL_4_2_BANK_ROW * TILE });
  await until(page, 0, 'under');
  await until(page, 0, 'rings', 2);
  expect(await sounds(page)).toContain('bubbles');
  await until(page, 0, 'leap', 2);
  expect(await sounds(page)).toContain('breach');
  expect(await page.evaluate(() => window.__PONCHO__!.selva()!.fx)).toContain('out');
  const top = await until(page, 0, 'leap', 40);
  expect(await lives(page)).toBe(LIVES_MAX);
  expect(top.y).toBeLessThan((LEVEL_4_2_WATER_ROW - 2) * TILE);
  await page.evaluate((p) => (window.__PONCHO__!.teleport(p.x, p.y), window.__PONCHO__!.step(2, { move: 0, jumpHeld: false })), { x: top.x, y: top.y + 12 });
  expect(await lives(page)).toBe(LIVES_MAX - 1);
  expect(errors).toEqual([]);
});

test('GDD-ENM-05 the Tejedora\'s thread quivers, is heard and drawn, and she comes down it', async ({ page }) => {
  const errors = await paused(page);
  const first = LEVEL_4_2.enemies.findIndex((e) => e.kind === 'tejedora');
  const weaver = LEVEL_4_2.enemies[first]!;
  const thread = () => page.evaluate(() => window.__PONCHO__!.selva()!.threads[0]!);
  expect(await thread()).toBe(0);
  // On the block under her, in the columns she watches and beside her.
  await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x: weaver.x - 2 * TILE, y: 13 * TILE });
  await until(page, first, 'quiver', 3);
  expect(await sounds(page)).toContain('quiver');
  expect(await thread()).toBeGreaterThan(0);
  await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x: weaver.x - 6 * TILE, y: LEVEL_4_2_BANK_ROW * TILE });
  const hanging = await until(page, first, 'hang', 2);
  expect(hanging.y).toBe(weaver.y + TEJEDORA.height / 2 + weaver.ry!);
  expect(await thread()).toBeGreaterThanOrEqual(weaver.ry!);
  expect(await lives(page)).toBe(LIVES_MAX);
  expect(errors).toEqual([]);
});
