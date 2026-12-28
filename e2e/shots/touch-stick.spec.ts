// Screenshots of the slide stick (GDD-CTL-03, "Slide stick" under "The second step") for visual review. Run with `npm run shots`; images land in
// shots/ (not committed). Phone only, every screen reached by taps (L-045), each shot taken after asserting the state it is named for (L-016). The
// stick is what the game opens with; where no demonstration is wanted, the save of a player who has learned it (`stickTaught`) is seeded (GDD-PRG-02).
import { expect, test, type CDPSession, type Page, type TestInfo } from '@playwright/test';
import { holdDemo, seedSettings, start } from '../helpers';

test.use({ deviceScaleFactor: 2 }); // the stick's lines as sharp as a phone draws them

const LEARNED = { stickTaught: true };

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: only lets the frame render before the picture; every state it shows is asserted before the call, and most are held
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
const touch = (page: Page) => page.evaluate(() => window.__PONCHO__!.touch());
const tap = async (page: Page, x: number, y: number) => {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await page.touchscreen.tap(box.x + x * k, box.y + y * k);
};
/** Starts 0-1 the phone's way and waits for Poncho to stand on the ground. */
async function startLevel(page: Page): Promise<void> {
  await start(page, true, '/');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
}
/** Where the picture is on the page and the stick's row: `at(gx, css)` is the finger's place for game x `gx` slid `css` CSS px right of it, on that row. */
async function places(page: Page) {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  const track = (await touch(page)).buttons.find((b) => b.id === 'stick')!;
  const row = box.y + (track.y + track.h / 2) * k;
  return { box, k, row, rest: { x: box.x + (track.x + track.w / 2) * k, y: row }, at: (gx: number, css = 0) => ({ x: box.x + gx * k + css, y: row }) };
}
/** Where the stick's ring is drawn on the page, in CSS px. */
const ring = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector('canvas')!.getBoundingClientRect();
    const r = window.__PONCHO__!.touch().ring!;
    return { x: c.left + (r.x * c.width) / 480, y: c.top + (r.y * c.height) / 270 };
  });
/** A finger that lands at `from` and slides to `to` (CSS px), held down by the browser's own touch events (L-032); the game is held on the first frame the stick reads `push`. */
async function thumb(page: Page, cdp: CDPSession, from: { x: number; y: number }, to: { x: number; y: number }, push: number): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] });
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...to, id: 1 }] });
  await page.waitForFunction((p) => {
    const on = Math.abs(window.__PONCHO__!.touch().stick - p) < 0.005;
    if (on) window.__PONCHO__!.pause(true);
    return on;
  }, push);
}

test('GDD-CTL-03 touch stick: 1 the start of 0-1, the running tip and the demonstration at full speed', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await startLevel(page);
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1);
  const demo = await holdDemo(page, 72, 113);
  expect(await touch(page)).toMatchObject({ demo, stick: 0, claims: [], highlighted: null });
  expect(await page.evaluate(() => window.__PONCHO__!.tip())).toMatchObject({ text: 'Slide left or right to run', device: 'touch' });
  await shot(page, info, 'touch-stick-1-demonstration');
});

test('GDD-CTL-03 touch stick: 2 the demonstration of the other way, wherever the thumb lands', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await startLevel(page);
  const g = await places(page);
  await holdDemo(page, 160, 201);
  const r = await ring(page);
  expect([r.x - g.rest.x, r.y - g.rest.y].map(Math.round)).toEqual([160, -20]); // 160 CSS px further in and 20 higher
  await shot(page, info, 'touch-stick-2-demonstration-left');
});

test('GDD-CTL-03 touch stick: 3 a walk, the thumb 24 CSS px from where it landed', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, LEARNED);
  await startLevel(page);
  const g = await places(page);
  await thumb(page, await page.context().newCDPSession(page), g.at(120), g.at(120, 24), 0.2676);
  expect((await ring(page)).x).toBeCloseTo(g.at(120).x, 0);
  await shot(page, info, 'touch-stick-3-walk');
});

test('GDD-CTL-03 touch stick: 4 full speed, the thumb far out and the stick following it', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, LEARNED);
  await startLevel(page);
  const g = await places(page);
  await thumb(page, await page.context().newCDPSession(page), g.at(120), g.at(120, 80), 1);
  expect((await ring(page)).x).toBeCloseTo(g.at(120, 32).x, 0); // 48 CSS px behind the thumb
  await shot(page, info, 'touch-stick-4-full');
});

test("GDD-CTL-03 touch stick: 5 landed 40 CSS px from the screen's edge, full speed left", async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, LEARNED);
  await startLevel(page);
  const g = await places(page);
  await page.evaluate(() => window.__PONCHO__!.teleport(150, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  await thumb(page, await page.context().newCDPSession(page), { x: 40, y: g.row }, { x: 6, y: g.row }, -1); // full speed comes 32 out here
  expect((await ring(page)).x).toBeCloseTo(40, 0);
  await shot(page, info, 'touch-stick-5-edge');
});

test('GDD-CTL-03 touch stick: 6 learned and idle: bright at the start, faded a second later', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, LEARNED);
  await start(page, true, '/');
  await page.evaluate(() => window.__PONCHO__!.pause(true)); // before the second is over
  expect(await touch(page)).toMatchObject({ demo: null, faded: false, claims: [] });
  await shot(page, info, 'touch-stick-6-idle');
  await page.evaluate(() => window.__PONCHO__!.pause(false));
  await page.waitForFunction(() => window.__PONCHO__!.touch().faded && window.__PONCHO__!.tip().alpha === 1);
  expect(await touch(page)).toMatchObject({ demo: null, highlighted: 'move', claims: [] });
  await shot(page, info, 'touch-stick-7-faded');
});

test('GDD-CTL-03 touch stick: 8 the mirrored layout, half speed left', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { ...LEARNED, layout: 'mirrored' });
  await startLevel(page);
  const g = await places(page);
  expect(g.rest.x).toBeGreaterThan(422); // the right half of the screen
  await page.evaluate(() => window.__PONCHO__!.teleport(150, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  await thumb(page, await page.context().newCDPSession(page), g.at(380), g.at(380, -34), -0.49965);
  await shot(page, info, 'touch-stick-8-mirrored');
});

test('GDD-CTL-03 touch stick: 9 the settings screen, the Movement row chosen and its demonstration', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, LEARNED);
  await startLevel(page);
  const pause = (await touch(page)).buttons.find((b) => b.id === 'pause')!;
  await tap(page, pause.x + pause.w / 2, pause.y + pause.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  const settings = (await page.evaluate(() => window.__PONCHO__!.pauseMenu())).find((x) => x.item === 'settings')!;
  await tap(page, settings.x + settings.w / 2, settings.y + settings.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  const row = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((x) => x.item === 'movement')!;
  await tap(page, row.x + row.w * 0.75, row.y + row.h / 2); // its right half: at Stick, the last step, it only chooses the row
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'movement');
  await holdDemo(page, 72, 113);
  expect((await touch(page)).drawn).toEqual(['stick', 'claw', 'jump', 'pause']);
  await shot(page, info, 'touch-stick-9-settings');
});

test('GDD-CTL-03 touch stick: 10 a 16:9 screen with no bars, half speed', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 640, height: 360 });
  await seedSettings(page, LEARNED);
  await startLevel(page);
  const g = await places(page);
  await thumb(page, await page.context().newCDPSession(page), g.at(90), g.at(90, 34), 0.49965);
  await shot(page, info, 'touch-stick-10-sixteen-nine');
});

test('GDD-CTL-03 touch stick: 11 Button opacity at Low, half speed', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { ...LEARNED, buttonOpacity: 'low' });
  await startLevel(page);
  const g = await places(page);
  await thumb(page, await page.context().newCDPSession(page), g.at(120), g.at(120, 34), 0.49965);
  expect((await touch(page)).opacity).toBe('low');
  await shot(page, info, 'touch-stick-11-low');
});

test('GDD-CTL-03 GDD-PRG-02 touch stick: 12 a player with a save from before the stick was the default, in 1-1', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  // The tutorial played, so Start plays 1-1 (GDD-UI-02), and Buttons, as a save from before GDD 0.14.19 said wherever Stick had not been picked.
  await page.addInitScript(
    ([key, text]) => localStorage.setItem(key!, text!),
    ['poncho-siete-vidas', '{"version":1,"settings":{"master":10,"effects":10,"language":"en","buttonOpacity":"medium","layout":"standard","movement":"buttons","shake":"on"},"progress":{"tutorialPlayed":true}}'],
  );
  await startLevel(page);
  const demo = await holdDemo(page, 72, 113);
  expect(await touch(page)).toMatchObject({ mode: 'stick', demo, stick: 0, claims: [] });
  expect(await page.evaluate(() => window.__PONCHO__!.level())).toBe('1-1');
  await shot(page, info, 'touch-stick-12-old-save');
});
