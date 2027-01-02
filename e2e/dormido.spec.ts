import { expect, test, type Page } from '@playwright/test';
import { TILE } from '../src/config/tuning';
import { LEVEL_5_2_DAMAS, LEVEL_5_2_JICOTEAS, LEVEL_5_2_LAST_BANK, LEVEL_5_2_SURFACE_ROW } from '../src/levels/level5-2';
import { boot } from './helpers';

// GDD-WLD-27, GDD-ENM-06: 5-2 in the real game, on both screens: the ride on the Jicotea, the Dama who breaks the wall, the drips, the hall a
// splash lights and the exit, and what is drawn and heard of them. The rules themselves are unit-tested in `src/sim/` (`jicotea`, `dama`,
// `laja`, `water`), and the level is played from start to exit in `src/levels/level5-2.test.ts`.
const SURFACE = LEVEL_5_2_SURFACE_ROW * TILE;

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const cenote = async (page: Page) => (await api(page, () => window.__PONCHO__!.cenote()))!;
const sounds = (page: Page) => api(page, () => [...window.__PONCHO__!.sfx()] as string[]);
/** Put down over the water at `x` and into it with a dive. */
const diveAt = async (page: Page, x: number, over: number) => {
  await put(page, x, SURFACE - over);
  await go(page, 7);
  await go(page, 2, true);
};
const paused = async (page: Page) => {
  const errors = await boot(page, '/?level=5-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('GDD-ENM-06 he stands on the sleeping Jicotea, and a dive rides her down with a knock and up again, thrown out', async ({ page }) => {
  const errors = await paused(page);
  const [turtle] = LEVEL_5_2_JICOTEAS;
  await put(page, turtle.x, SURFACE - 20);
  await go(page, 40);
  expect((await api(page, () => window.__PONCHO__!.state())).grounded).toBe(true);
  expect((await cenote(page)).jicoteas).toEqual([0, 0]);
  await diveAt(page, turtle.x, 50);
  await go(page, 30);
  const down = await api(page, () => ({ y: window.__PONCHO__!.state().y, look: window.__PONCHO__!.ponchoSprite().look }));
  expect(down.look).toBe('land');
  expect(down.y).toBeGreaterThan(SURFACE + 5 * TILE);
  expect(await sounds(page)).toEqual(expect.arrayContaining(['dive', 'shell']));
  await go(page, 85);
  expect((await cenote(page)).jicoteas).toEqual([0, 0]);
  expect((await api(page, () => window.__PONCHO__!.state())).y).toBeLessThan(SURFACE - 4 * TILE);
  expect(errors).toEqual([]);
});

test('GDD-ENM-06, GDD-WLD-25 a splash by the wall has the Dama warn, rush and break it, and her touch costs a life', async ({ page }) => {
  const errors = await paused(page);
  await diveAt(page, 93.5 * TILE, 50);
  await go(page, 14);
  expect((await cenote(page)).damas[1]).toBe('hears');
  expect(await sounds(page)).toEqual(expect.arrayContaining(['splash', 'feelers']));
  expect((await cenote(page)).walls).toEqual([true]);
  await go(page, 20);
  await go(page, 65, true);
  const after = await cenote(page);
  expect(after.walls).toEqual([false]);
  expect(after.fx).toContain('rubble');
  expect(await sounds(page)).toContain('crust');
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(7);
  // The last room's Dama, at home: afloat he is over her, down in her lane he touches her.
  await put(page, LEVEL_5_2_DAMAS[2].x, SURFACE + 16);
  await go(page, 60, true);
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(7);
  await put(page, LEVEL_5_2_DAMAS[2].x, LEVEL_5_2_DAMAS[2].y + 16);
  await go(page, 3);
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(6);
  expect(errors).toEqual([]);
});

test('GDD-ENM-06 the window: the drips fall by themselves, and the Dama under the walkway goes for them while he stands safe over her', async ({ page }) => {
  const errors = await paused(page);
  await put(page, 66 * TILE, 11 * TILE);
  // 500 steps, looked at every 10 of them, in one round trip (L-042).
  const { seen, fewest } = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    const all = new Set<string>();
    let least = Infinity;
    for (let i = 0; i < 50; i++) {
      d.step(10, { move: 0, jumpHeld: false });
      const c = d.cenote()!;
      for (const what of [c.damas[0]!, ...c.fx]) all.add(what);
      least = Math.min(least, c.creatures);
    }
    return { seen: [...all], fewest: least };
  });
  expect(fewest).toBeGreaterThan(0);
  expect(seen).toEqual(expect.arrayContaining(['hears', 'rush', 'rest', 'drip']));
  expect(await sounds(page)).toEqual(expect.arrayContaining(['drip', 'feelers']));
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(7);
  expect(errors).toEqual([]);
});

test('GDD-WLD-27 a splash lights the root cathedral for a moment', async ({ page }) => {
  const errors = await paused(page);
  await put(page, 108 * TILE, 13 * TILE);
  await go(page, 30);
  const [dark] = (await cenote(page)).halls;
  expect(dark).toBeGreaterThan(0.4);
  await diveAt(page, 121 * TILE, 40);
  await go(page, 24);
  expect((await cenote(page)).halls).toEqual([0]);
  await go(page, 150);
  expect((await cenote(page)).halls).toEqual([dark]);
  expect(errors).toEqual([]);
});

test('GDD-WLD-27 its exit clears the level', async ({ page }) => {
  const errors = await paused(page);
  await put(page, (LEVEL_5_2_LAST_BANK.col0 + 4) * TILE, LEVEL_5_2_LAST_BANK.row * TILE);
  await go(page, 60, false, 1);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('clear');
  expect(errors).toEqual([]);
});
