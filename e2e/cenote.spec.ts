import { expect, test, type Page } from '@playwright/test';
import { TILE } from '../src/config/tuning';
import { LAB_5C_LAJA, LAB_5C_POOLS } from '../src/levels/lab5c';
import { boot, pixelsAt, start, twoFrames } from './helpers';

// GDD-WLD-26: the first rooms of 5-1 in the real game, on both screens: the dive through the crust, the water, and what is drawn and heard of
// them. The rules themselves are unit-tested in `src/sim/dive.test.ts`, `water.test.ts`, `laja.test.ts` and `src/levels/lab5c.test.ts`.
const LAB = '/?level=lab-5c';
const CRUST_X = 32.5 * TILE;
const CRUST_Y = LAB_5C_LAJA.row * TILE;
const SURFACE = LAB_5C_POOLS[1].row0 * TILE;
const OPEN_X = 104 * TILE;

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
/** The next step on which `sfx` holds this sound, at most `max` steps on. */
const until = (page: Page, sound: string, max: number, jumpHeld = false) =>
  page.evaluate(
    (p) => {
      const d = window.__PONCHO__!;
      const had = d.sfx().filter((s) => s === p.sound).length;
      for (let i = 1; i <= p.max; i++) {
        d.step(1, { move: 0, jumpHeld: p.jumpHeld });
        if (d.sfx().filter((s) => s === p.sound).length > had) return i;
      }
      return -1;
    },
    { sound, max, jumpHeld },
  );
const paused = async (page: Page) => {
  const errors = await boot(page, LAB);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('GDD-WLD-25, GDD-MOV-10 the crust holds him as he walks and jumps on it, and a dive goes through it into the water', async ({ page }) => {
  const errors = await paused(page);
  await put(page, CRUST_X, CRUST_Y);
  await go(page, 20);
  expect(await api(page, () => window.__PONCHO__!.state())).toMatchObject({ grounded: true, y: CRUST_Y });
  await go(page, 14, true); // a jump, held
  await go(page, 60);
  expect(await api(page, () => window.__PONCHO__!.state())).toMatchObject({ grounded: true, y: CRUST_Y });
  expect((await api(page, () => window.__PONCHO__!.cenote()))!.crusts).toEqual([true]);
  await go(page, 18, true);
  await go(page, 1);
  await go(page, 2, true); // the tap
  expect(await until(page, 'dive', 3)).toBeGreaterThan(0);
  await go(page, 6);
  expect(await api(page, () => ({ look: window.__PONCHO__!.ponchoSprite().look, lines: window.__PONCHO__!.cenote()!.diveLines > 0 }))).toEqual({ look: 'flip4', lines: true });
  expect(await until(page, 'crust', 20)).toBeGreaterThan(0);
  expect((await api(page, () => window.__PONCHO__!.cenote()))!.crusts).toEqual([false]);
  await go(page, 12);
  expect((await api(page, () => window.__PONCHO__!.state())).swimming).toBe(true);
  expect(errors).toEqual([]);
});

test('GDD-WLD-24 jump held under water opens his poncho and throws him out higher than a jump goes, the claw stays in, and he is seen in the water', async ({ page }) => {
  const errors = await paused(page);
  await put(page, OPEN_X, SURFACE - 100);
  await go(page, 8);
  await go(page, 2, true);
  expect(await until(page, 'splash', 40)).toBeGreaterThan(0);
  expect((await api(page, () => window.__PONCHO__!.cenote()))!.fx).toContain('splash');
  await go(page, 24);
  const swings = await api(page, () => window.__PONCHO__!.swings());
  await page.evaluate(() => window.__PONCHO__!.step(3, { move: 0, jumpHeld: false, claw: true }));
  expect(await api(page, () => window.__PONCHO__!.swings())).toBe(swings);
  const under = await api(page, () => window.__PONCHO__!.state());
  expect(under.swimming).toBe(true);
  await go(page, 6, true);
  const drawn = await api(page, () => window.__PONCHO__!.ponchoSprite());
  expect(drawn.look).toMatch(/^glide/);
  // The water beside him on the real picture: teal, neither the night nor the backdrop.
  await twoFrames(page);
  const view = await api(page, () => window.__PONCHO__!.camera());
  const [water] = await pixelsAt(page, [{ x: drawn.centerX - view.viewX + 60, y: drawn.bottom - view.viewY - 24 }]);
  expect(water!.b, JSON.stringify(water)).toBeGreaterThan(water!.r + 40);
  expect(water!.g, JSON.stringify(water)).toBeGreaterThan(water!.r + 40);
  expect(await until(page, 'breach', 60, true)).toBeGreaterThan(0);
  const top = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let y = Infinity;
    for (let i = 0; i < 90; i++) {
      d.step(1, { move: 0, jumpHeld: true });
      y = Math.min(y, d.state().y);
    }
    return y;
  });
  // GDD-WLD-24: a jump from the surface is a hop of 2.5 tiles; this dive throws him over four.
  expect((SURFACE - top) / TILE).toBeGreaterThan(4);
  expect(errors).toEqual([]);
});

test('GDD-WLD-24 played live: a tap over the pool dives, and the button held brings him up and out', async ({ page, isMobile }) => {
  const errors = await start(page, isMobile, LAB);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await put(page, OPEN_X, SURFACE - 160);
  await page.keyboard.press('Space', { delay: 20 });
  await page.waitForFunction(() => window.__PONCHO__!.state().swimming === true);
  await page.keyboard.down('Space');
  await page.waitForFunction(() => window.__PONCHO__!.sfx().includes('breach'));
  await page.keyboard.up('Space');
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(7);
  expect(errors).toEqual([]);
});
