import { expect, test, type Page } from '@playwright/test';
import { TILE } from '../src/config/tuning';
import { LEVEL_5_3_HIGH_ROW, LEVEL_5_3_LAST_ROW, LEVEL_5_3_SALTS, LEVEL_5_3_SURFACE_ROW, LEVEL_5_3_WALL } from '../src/levels/level5-3';
import { boot } from './helpers';

// GDD-WLD-28, GDD-WLD-24, GDD-WLD-30, GDD-ENM-06: 5-3 in the real game, on both screens: the cloud he stands on and a dive goes through, the tap in
// the salt, the Anguila who breaks the crust, the bell and its rain, and the exit, and what is drawn and heard of them. The rules themselves are
// unit-tested in `src/sim/` (`water`, `anguila`, `lluvia`), and the level is played from start to exit in `src/levels/level5-3.test.ts`.
const SURFACE = LEVEL_5_3_SURFACE_ROW * TILE;
/** The false floor's cloud. */
const CLOUD = LEVEL_5_3_SALTS[0].row0 * TILE;

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const cenote = async (page: Page) => (await api(page, () => window.__PONCHO__!.cenote()))!;
const sounds = (page: Page) => api(page, () => [...window.__PONCHO__!.sfx()] as string[]);
const lives = (page: Page) => api(page, () => window.__PONCHO__!.lives());
const at = (page: Page) => api(page, () => window.__PONCHO__!.state());
const paused = async (page: Page) => {
  const errors = await boot(page, '/?level=5-3');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('GDD-WLD-24 he stands on the cloud, a dive goes through it and under the wall, and a tap in the salt dives again', async ({ page }) => {
  const errors = await paused(page);
  await put(page, 20 * TILE, SURFACE + 10);
  await go(page, 200);
  const on = await at(page);
  expect(on.y).toBeGreaterThan(CLOUD);
  expect(on.y).toBeLessThan(CLOUD + 1.5 * TILE);
  expect((await cenote(page)).mist).toBeGreaterThan(50);
  expect(await sounds(page)).not.toContain('cloud');
  // From over the water by the wall: down through both, and right under the wall's foot.
  await put(page, 27 * TILE, SURFACE - 60);
  await go(page, 7);
  await go(page, 2, true);
  await go(page, 26);
  expect(await sounds(page)).toEqual(expect.arrayContaining(['splash', 'cloud']));
  expect((await cenote(page)).fx).toContain('mist');
  await go(page, 4, true, 1);
  await go(page, 55, false, 1);
  expect(await sounds(page)).toContain('plunge');
  expect((await at(page)).x).toBeGreaterThan((LEVEL_5_3_WALL.col1 + 1) * TILE);
  expect(await lives(page)).toBe(7);
  expect(errors).toEqual([]);
});

test('GDD-ENM-06, GDD-WLD-25 the Anguila comes to who stands still, the mist whirls, and her strike breaks the crust over him who steps aside', async ({ page }) => {
  const errors = await paused(page);
  await put(page, 66.5 * TILE, SURFACE + 5 * TILE);
  expect((await cenote(page)).crusts[0]).toBe(true);
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    for (let i = 0; i < 160 && d.cenote()!.eels[0] !== 'whirl'; i++) d.step(1, { move: 0, jumpHeld: false });
  });
  expect((await cenote(page)).eels[0]).toBe('whirl');
  await go(page, 40, false, -1);
  expect((await cenote(page)).eels[0]).not.toBe('whirl');
  expect((await cenote(page)).crusts[0]).toBe(false);
  expect(await sounds(page)).toEqual(expect.arrayContaining(['whirl', 'eel', 'crust']));
  expect(await lives(page)).toBe(7);
  // Who stays where he is, she hits.
  await go(page, 300);
  expect(await lives(page)).toBe(6);
  expect(errors).toEqual([]);
});

test('GDD-WLD-30 the bell tolls three times and the straws rain: seen from the bank, harmless under water, a hit afloat', async ({ page }) => {
  const errors = await paused(page);
  await put(page, 108 * TILE, LEVEL_5_3_HIGH_ROW * TILE);
  await go(page, 76);
  expect((await sounds(page)).filter((s) => s === 'toll')).toHaveLength(3);
  expect(await sounds(page)).toContain('rain');
  await go(page, 300);
  expect((await cenote(page)).rain).toBeGreaterThan(20);
  expect(await lives(page)).toBe(7);
  await put(page, 116 * TILE, SURFACE + 3 * TILE);
  await go(page, 300);
  expect(await lives(page)).toBe(7);
  // Held open he comes up and floats, his hat in the rain.
  await go(page, 320, true);
  expect(await lives(page)).toBe(6);
  expect(errors).toEqual([]);
});

test('GDD-WLD-28 the exit on the last bank clears the level', async ({ page }) => {
  const errors = await paused(page);
  await put(page, 236.5 * TILE, LEVEL_5_3_LAST_ROW * TILE);
  await go(page, 40, false, 1);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('clear');
  expect(errors).toEqual([]);
});
