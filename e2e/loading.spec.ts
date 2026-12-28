import { expect, test, type Page, type Route } from '@playwright/test';
import { openGame, pickMapRow, twoFrames } from './helpers';

/** The page's loading screen: whether it is up, its lives lit and what it tells a screen reader. */
const screen = (page: Page) =>
  page.evaluate(() => {
    const el = document.getElementById('loading')!;
    return { up: getComputedStyle(el).display !== 'none', lit: el.querySelectorAll('i.lit').length, now: el.getAttribute('aria-valuenow') };
  });

/** Holds every request whose address matches back until `release`. The dev server's scripts ask for a file's address as `<file>?import`: end a file's pattern with `$`. */
async function holdBack(page: Page, pattern: RegExp) {
  const held: Route[] = [];
  let holding = true;
  await page.route(pattern, (route) => {
    if (holding) held.push(route);
    else void route.continue();
  });
  return {
    held,
    release: async () => {
      holding = false;
      await Promise.all(held.map((route) => route.continue()));
    },
  };
}

test('GDD-UI-02 the loading screen is up before the game is there, its lives light with the files, and the title takes its place', async ({ page }) => {
  const scripts = await holdBack(page, /\/src\/main\.ts/);
  const art = await holdBack(page, /\/props\/exit\.png$/);
  await page.goto('/?level=sandbox', { waitUntil: 'commit' });
  await page.waitForFunction(() => document.querySelectorAll('#loading i').length === 7);
  // Nothing of the game has run: no canvas, and the page's own lives at most.
  expect(await page.locator('canvas').count()).toBe(0);
  const early = await screen(page);
  expect(early.up).toBe(true);
  expect(early.lit).toBeGreaterThanOrEqual(1);
  expect(early.lit).toBeLessThanOrEqual(4);
  await scripts.release();
  // One sheet of the level's is missing: all but the last life are lit, and the screen stays.
  await expect.poll(() => screen(page)).toEqual({ up: true, lit: 6, now: '6' });
  await art.release();
  await page.waitForFunction(() => window.__PONCHO__?.titleDrawn().shown);
  await expect.poll(async () => (await screen(page)).up).toBe(false);
});

test('GDD-TEC-03 the title does not wait for the sounds, and a sound still on its way is left out', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const sounds = await holdBack(page, /\/audio\/sfx\/[\w-]+\.\w+$/);
  await page.goto('/?level=sandbox');
  // The playtests' hook comes with the sounds, so what is on the page tells here.
  await expect.poll(async () => (await screen(page)).up).toBe(false);
  expect(sounds.held.length).toBeGreaterThan(0);
  await page.keyboard.press('Enter');
  await twoFrames(page);
  await page.keyboard.press('Space', { delay: 60 });
  await twoFrames(page);
  await sounds.release();
  await page.waitForFunction(() => window.__PONCHO__?.sfxLoaded());
  // It was played on: the jump was asked for and not handed to the audio system.
  await page.waitForFunction(() => window.__PONCHO__!.sfx().includes('land'));
  expect(await page.evaluate(() => ({ asked: window.__PONCHO__!.sfx(), played: window.__PONCHO__!.sfxPlayed().filter((p) => p.key === 'sfx-jump') }))).toEqual({ asked: ['jump', 'land'], played: [] });
  expect(errors).toEqual([]);
});

test('GDD-UI-02, GDD-UI-07 "Map" before its art is in brings the loading screen up, never an empty one', async ({ page, isMobile }) => {
  const art = await holdBack(page, /\/(sierra|mercado)\/[\w-]+\.png$/);
  const errors = await openGame(page);
  await pickMapRow(page, isMobile);
  await page.waitForFunction(() => !document.getElementById('loading')!.hidden);
  expect((await screen(page)).lit).toBeLessThan(7);
  expect(await page.evaluate(() => window.__PONCHO_MAP__)).toBeUndefined();
  await art.release();
  await page.waitForFunction(() => window.__PONCHO_MAP__ !== undefined);
  await expect.poll(async () => (await screen(page)).up).toBe(false);
  expect(errors).toEqual([]);
});
