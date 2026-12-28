import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { TOUCH_STICK } from '../src/config/tuning';
import { boot, BUTTONS, pixelsAt, resultsRowCentre, seedSettings, start, stepUntil, waitForResults } from './helpers';

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
type Input = { move: number; jumpHeld: boolean };
const step = (page: Page, n: number, input: Input) => page.evaluate(({ k, i }) => window.__PONCHO__!.step(k, i), { k: n, i: input });
type Colour = { r: number; g: number; b: number };
const cream = (c: Colour) => c.r > 220 && c.g > 210 && c.b > 180; // the claw marks, fff3dc
const idle: Input = { move: 0, jumpHeld: false };
const toward: Input = { move: -1, jumpHeld: false };

// The level's left edge is a wall the full height of the screen. Poncho's box is 12 px wide, so flush against it his feet
// are at x = 6. From y = 100 he falls 124 px to the floor at y = 224.
const WALL = { x: 6, y: 100 };

test('GDD-MOV-08 pressing toward the wall while falling slides at 60 px/s with claw marks on the wall side; jump kicks away', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), WALL);
  await step(page, 10, idle); // falling faster than the slide
  expect((await api(page, () => window.__PONCHO__!.state())).vy).toBeGreaterThan(60);
  await step(page, 1, toward);
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.state())).toMatchObject({ clinging: true, vy: 60, x: 6 });
  expect(await api(page, () => window.__PONCHO__!.clingDrawn())).toBe(-1);
  // The marks slant down the left half of the body, from 4 px left of its centre line toward it: the top one from 6 to 3 px
  // above the centre, the middle one from 2 above to 1 below. Sampled halfway along each, clear of the pale feet strip at
  // the bottom; the same points mirrored onto the right half must stay the red body.
  const { x, y } = await api(page, () => window.__PONCHO__!.bodyPose());
  const mid = y - 7;
  const near = await pixelsAt(page, [{ x: x - 2.5, y: mid - 4.5 }, { x: x - 2.5, y: mid - 0.5 }]);
  const far = await pixelsAt(page, [{ x: x + 2.5, y: mid - 4.5 }, { x: x + 2.5, y: mid - 0.5 }]);
  expect(near.filter(cream).length, JSON.stringify(near)).toBeGreaterThanOrEqual(1);
  expect(far.filter(cream).length, JSON.stringify(far)).toBe(0);
  // Jump kicks away from the wall, up and to the right, and the marks are gone.
  await step(page, 1, { move: -1, jumpHeld: true });
  await frames(page);
  const kicked = await api(page, () => window.__PONCHO__!.state());
  expect(kicked.vx).toBe(130);
  expect(kicked.vy).toBeLessThan(-300);
  expect(await api(page, () => window.__PONCHO__!.clingDrawn())).toBe(0);
});

test('GDD-MOV-08 sliding down the pit wall loses the life, and the respawn flip shows no claw marks', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  // The pit is x 224 to 272; its left side is solid from y = 224 down, so flush against it his feet are at x = 230.
  await page.evaluate(() => window.__PONCHO__!.teleport(230, 232));
  await stepUntil(page, { phaseNot: 'playing' }, 300, toward);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('respawning');
  expect(await api(page, () => window.__PONCHO__!.state().clinging)).toBe(true); // he was clinging when the life was lost
  // Nothing held, so the wait is not skipped (GDD-LIFE-02) and the flip plays.
  await stepUntil(page, { bodyVisible: true }, 60, idle);
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('respawning');
  expect(await api(page, () => window.__PONCHO__!.bodyVisible())).toBe(true);
  expect(await api(page, () => window.__PONCHO__!.clingDrawn())).toBe(0);
});

test('GDD-MOV-08 real keys: hold left against the wall, then Space kicks off it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), WALL);
  await page.keyboard.down('ArrowLeft');
  await page.waitForFunction(() => window.__PONCHO__!.state().clinging === true && window.__PONCHO__!.state().vy === 60);
  // With this 60 ms press the kick moves away from the wall and up for only about 9 steps (the jump cut shortens the rise,
  // and the held Left turns him back once the kick's lock ends), so the wait starts polling before the press, not after it
  // returns: on a slow runner the press's hold and its round trip could outlast that window (L-042).
  const kicked = page.waitForFunction(() => window.__PONCHO__!.state().vx > 0 && window.__PONCHO__!.state().vy < 0);
  await page.keyboard.press('Space', { delay: 60 });
  await kicked;
  await page.keyboard.up('ArrowLeft');
});

/** Real touch events through the browser, so a button can be held while another is tapped. */
const fingers = async (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : points });

for (const control of ['slide stick', 'left button'] as const) {
  test(`GDD-MOV-08 touch: hold left against the wall with the ${control}, then a Jump tap kicks off it`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch device only');
    if (control === 'left button') await seedSettings(page, BUTTONS);
    await boot(page);
    await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
    const buttons = (await api(page, () => window.__PONCHO__!.touch())).buttons;
    const box = (await page.locator('canvas').boundingBox())!;
    const k = box.width / 480;
    const at = (id: string) => {
      const b = buttons.find((x) => x.id === id)!;
      return { x: box.x + (b.x + b.w / 2) * k, y: box.y + (b.y + b.h / 2) * k };
    };
    // On the button's middle, or landed on the stick's and slid left to full speed (GDD-CTL-03).
    const landing = { ...at(control === 'left button' ? 'left' : 'stick'), id: 1 };
    const held = control === 'left button' ? landing : { ...landing, x: landing.x - TOUCH_STICK.fullCss };
    const cdp = await page.context().newCDPSession(page);
    // Left is held, and seen to be, before he is put by the wall: the fall there takes 27 steps, and a push sent after it was read 21 to 29
    // steps in, on a slow machine after he had landed (L-042).
    await fingers(cdp, 'touchStart', [landing]);
    if (control === 'slide stick') await fingers(cdp, 'touchMove', [held]);
    await page.waitForFunction(() => window.__PONCHO__!.state().vx < 0);
    await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), WALL);
    await page.waitForFunction(() => window.__PONCHO__!.state().clinging === true);
    // The wait polls from before the touch, as in the real-keys test above (L-042).
    const kicked = page.waitForFunction(() => window.__PONCHO__!.state().vx > 0 && window.__PONCHO__!.state().vy < 0);
    await fingers(cdp, 'touchStart', [held, { ...at('jump'), id: 2 }]);
    await kicked;
    await fingers(cdp, 'touchEnd', []);
  });
}

// GDD-PRG-01: a save with 3-4 cleared, as `CLEARED_24` in `e2e/glide.spec.ts` (3-4 has no hilos, so its text is empty).
const SAVE_KEY = 'poncho-siete-vidas';
const CLEARED_34 = JSON.stringify({ version: 1, settings: { master: 10, effects: 10, language: 'en' }, progress: { tutorialPlayed: true }, levels: { '3-4': { hilos: '', medal: 'gold', bestSteps: 5000, cleared: true } } });

/**
 * Paused, Poncho put at `at` beside the level's left edge, 10 steps falling and 1 pressing toward the edge: his state then, and the claw
 * marks drawn after a frame. One round trip for the steps (L-073).
 */
const towardLeftEdge = async (page: Page, at: { x: number; y: number }) => {
  const state = await page.evaluate(
    ({ p, fall, press }) => {
      const d = window.__PONCHO__!;
      d.pause(true);
      d.teleport(p.x, p.y);
      d.step(10, fall);
      d.step(1, press);
      return d.state();
    },
    { p: at, fall: idle, press: toward },
  );
  await frames(page);
  return { state, drawn: await api(page, () => window.__PONCHO__!.clingDrawn()) };
};

test('GDD-PRG-01 with 3-4 cleared in the save the wall cling works in 1-1; without it it does not', async ({ page, isMobile }) => {
  // A fresh save: pressing toward 1-1's left edge while falling does not cling, and no marks are drawn.
  await start(page, isMobile, '/?level=1-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5 && window.__PONCHO__!.state().grounded);
  const fresh = await towardLeftEdge(page, WALL);
  expect(fresh.state.clinging).not.toBe(true);
  expect(fresh.drawn).toBe(0);
  // 3-4 cleared in the save, and the page opened again: the same steps slide down the edge with the marks on its side, and jump kicks away.
  await page.evaluate(([key, text]) => localStorage.setItem(key!, text!), [SAVE_KEY, CLEARED_34]);
  await start(page, isMobile, '/?level=1-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5 && window.__PONCHO__!.state().grounded);
  const cleared = await towardLeftEdge(page, WALL);
  expect(cleared.state).toMatchObject({ clinging: true, vy: 60, x: 6 });
  expect(cleared.drawn).toBe(-1);
  await step(page, 1, { move: -1, jumpHeld: true });
  expect((await api(page, () => window.__PONCHO__!.state())).vx).toBe(130);
});

// 3-4's left wall: the crumbling perch fills x 0 to 64, y 96 to 112 (`LEVEL_3_4_PERCHES`), so `WALL` would put his 32 px body inside it;
// from y = 160 he falls clear under it, 64 px over the floor at y = 224.
const SHED_WALL = { x: 6, y: 160 };

test('GDD-PRG-01 where storage is refused, clearing 3-4 unlocks the wall cling for the rest of the visit (L-049)', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new Error('storage refused'); };
    Storage.prototype.setItem = () => { throw new Error('storage refused'); };
  });
  await boot(page, '/?level=3-4');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5 && window.__PONCHO__!.state().grounded);
  // Before the clear: no cling at the shed's left wall.
  const before = await towardLeftEdge(page, SHED_WALL);
  expect(before.state.clinging).not.toBe(true);
  expect(before.drawn).toBe(0);
  // Back on home, where he stands through her defeat in `e2e/catorce.spec.ts`: from her phase 3, a cart set rolling on step 143 breaks on her
  // roof 55 steps later (GDD-BOS-04), the level clears 1.0 s after, and Retry is picked on its results menu: a new scene of 3-4.
  const hits = await api(page, () => {
    const d = window.__PONCHO__!;
    d.teleport(240, 160);
    d.setCatorce(2);
    d.step(143);
    d.setCart(0, 'rolling', 16);
    for (let n = 0; n < 100 && d.catorce()!.hits < 3; n++) d.step(1);
    return d.catorce()!.hits;
  });
  expect(hits).toBe(3);
  await stepUntil(page, { phase: 'clear' }, 70);
  await api(page, () => window.__PONCHO__!.step(61));
  await waitForResults(page);
  await api(page, () => window.__PONCHO__!.pause(false));
  const row = await resultsRowCentre(page, 'retry');
  if (isMobile) await page.touchscreen.tap(row.x, row.y);
  else await page.mouse.click(row.x, row.y);
  await page.waitForFunction(() => window.__PONCHO__!.level() === '3-4' && window.__PONCHO__!.phase() === 'playing' && window.__PONCHO__!.ticks() > 5 && window.__PONCHO__!.state().grounded);
  // Nothing could be saved, yet this visit's clear unlocks the wall cling: the same steps, right after the scene starts (she waits at the right
  // stop before her first telegraph), slide down the wall.
  const after = await towardLeftEdge(page, SHED_WALL);
  expect(after.state).toMatchObject({ clinging: true, vy: 60, x: 6 });
  expect(after.drawn).toBe(-1);
});
