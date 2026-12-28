// Screenshots of the world map for visual review (GDD-UI-07). Run with `npm run shots`; images land in shots/ (not committed). The saves are seeded
// before the page loads, since the pictures show games far on; the map is opened from the title the device's way (L-045).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { MAP_SAVES, openGame, openMap, seedMapSave, twoFrames, walkTo } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForFunction(() => !window.__PONCHO_MAP__!.moving().walking && window.__PONCHO_MAP__!.moving().stageX === 0);
  await twoFrames(page);
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};

/** Opens the map over a saved game. */
const map = async (page: Page, isMobile: boolean, which: keyof typeof MAP_SAVES, language = 'en') => {
  await seedMapSave(page, which, { language });
  await openGame(page, '/');
  await openMap(page, isMobile);
};

test('GDD-UI-07 the map of a new game: 1-1 open, the rest locked', async ({ page, isMobile }, info) => {
  await map(page, isMobile, 'start');
  await shot(page, info, 'map-new-game');
});

test('GDD-UI-07 the map of a game in the Mercado, with the lives left', async ({ page, isMobile }, info) => {
  await map(page, isMobile, 'middle');
  expect((await page.evaluate(() => window.__PONCHO_MAP__!.panel())).lives).toBe(5);
  await shot(page, info, 'map-current-game');
});

/** A run saved at 2-2's second ofrenda with 3 lives, where the game of `MAP_SAVES.middle` stands. */
const RUN = { level: '2-2', checkpoint: 1, lives: 3, livesIn: 5, used: ['ofrenda:2-2-1', 'ofrenda:2-2-2'], hilos: '1'.repeat(17) + '0'.repeat(33), clock: 1800 };

for (const [language, word, name] of [['en', 'Continue', 'map-continue'], ['es', 'Continuar', 'map-continue-es']] as const)
  test(`GDD-UI-07 the map with a run saved where the game stands: ${language}`, async ({ page, isMobile }, info) => {
    test.skip(language === 'es' && !isMobile, 'the longest word, on the phone');
    const text = JSON.stringify({ version: 1, settings: { language }, ...MAP_SAVES.middle, run: RUN });
    await page.addInitScript(([key, value]) => localStorage.getItem(key!) ?? localStorage.setItem(key!, value!), ['poncho-siete-vidas', text]);
    await openGame(page, '/');
    await openMap(page, isMobile);
    expect(await page.evaluate(() => window.__PONCHO_MAP__!.panel())).toMatchObject({ play: word, lives: 3 });
    await shot(page, info, name);
  });

test('GDD-UI-07 a cleared level of the Desierto chosen: Replay', async ({ page, isMobile }, info) => {
  await map(page, isMobile, 'middle');
  await walkTo(page, '1-2', 'ArrowLeft');
  await shot(page, info, 'map-replay');
});

test('GDD-UI-07 a boss beaten, in the Sierra', async ({ page, isMobile }, info) => {
  await map(page, isMobile, 'finished');
  await walkTo(page, '3-4', 'ArrowRight');
  await shot(page, info, 'map-boss-beaten');
});

for (const language of ['es', 'de'])
  test(`GDD-UI-07 the map's panel at its widest: ${language}`, async ({ page, isMobile }, info) => {
    await map(page, isMobile, 'finished', language);
    await walkTo(page, '2-4', 'ArrowLeft');
    await shot(page, info, `map-${language}`);
  });

test('GDD-UI-07 the map while one world gives way to the next', async ({ page, isMobile }, info) => {
  await map(page, isMobile, 'finished');
  // Held within the page, on the first frame that shows both worlds: a slide lasts less than a round trip where the frames are slow (L-042).
  // A slide no frame caught half way is played again, up and down in turn.
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const d = window.__PONCHO_MAP__!;
        let up = false;
        const look = () => {
          const by = Math.abs(d.moving().stageX);
          if (by > 0 && by <= 380) {
            d.hold(true);
            done();
            return;
          }
          if (by === 0) {
            up = !up;
            window.dispatchEvent(new KeyboardEvent('keydown', { keyCode: up ? 38 : 40, bubbles: true }));
          }
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
  );
  await twoFrames(page);
  await page.screenshot({ path: `shots/map-slide-${info.project.name.replace('shots-', '')}.png` });
});

test('GDD-UI-07 the map on an upright phone', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await map(page, isMobile, 'middle');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => window.__PONCHO_MAP__!.panel().prompt !== null);
  await shot(page, info, 'map-portrait');
});
