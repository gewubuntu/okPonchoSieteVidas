import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { PONCHO_LOOKS } from '../src/ui/ponchoLooks';
import { boot, clearOfButtons, nearHex, phase3Hit, pixelsAt, readSheet, resultsRowCentre, spotsIn, start, stepUntil, waitForResults } from './helpers';

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
type Input = { move: number; jumpHeld: boolean };
const step = (page: Page, n: number, input: Input) => page.evaluate(({ k, i }) => window.__PONCHO__!.step(k, i), { k: n, i: input });
const hold: Input = { move: 0, jumpHeld: true };
const idle: Input = { move: 0, jumpHeld: false };

// Open sky over the spawn (columns 2 and 3 are clear down to the floor at y = 224): Poncho dropped from y = 100 falls 124 px.
const DROP = { x: 40, y: 100 };

// GDD-MOV-07, GDD-ART-04: spots of Poncho blue (#3F66B1) at least 2 game px square in glide0 where fall0 is clear (L-017).
const SHEET = readSheet('poncho.png');
const WING_SPOTS = spotsIn(SHEET, 48, 48, PONCHO_LOOKS.indexOf('glide0'), '#3F66B1', { size: 2, not: PONCHO_LOOKS.indexOf('fall0') });

test('GDD-MOV-07 holding jump while falling glides at 70 px/s in the wingsuit; letting go falls again', async ({ page }) => {
  const errors = await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await page.evaluate(() => window.__PONCHO__!.setPower('taco'));
  await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), DROP);
  await step(page, 4, hold); // falling at 93.75 px/s: faster than glide (70), fall0 (< 250), within jump buffer
  expect((await api(page, () => window.__PONCHO__!.state())).vy).toBeGreaterThan(70);
  expect(await api(page, () => window.__PONCHO__!.ponchoSprite().look)).toBe('fall0');
  expect(await api(page, () => window.__PONCHO__!.heldDrawn()?.look)).toBe('tacoHeld');
  await step(page, 2, hold); // 6 steps held (0.1 s jump buffer): vy 168.75, still fall0, not yet gliding (GDD-MOV-03)
  expect(await api(page, () => window.__PONCHO__!.state().gliding)).toBe(false);
  expect(await api(page, () => window.__PONCHO__!.glideDrawn())).toBe(false);
  expect(await api(page, () => window.__PONCHO__!.ponchoSprite().look)).toBe('fall0');

  // Glide step 1: wingsuit unfurl snap (glide0), held taco hidden, real blue wing pixel on canvas.
  await step(page, 1, hold);
  await frames(page);
  const s = await api(page, () => window.__PONCHO__!.state());
  expect(s).toMatchObject({ gliding: true, vy: 70, grounded: false });
  expect(await api(page, () => window.__PONCHO__!.glideDrawn())).toBe(true);
  const sp = await api(page, () => window.__PONCHO__!.ponchoSprite());
  expect(sp.look).toBe('glide0');
  expect(await api(page, () => window.__PONCHO__!.heldDrawn())).toBeNull();
  const clear = await clearOfButtons(page, WING_SPOTS.map((w) => ({ x: sp.centerX + w.dx, y: sp.bottom - 24 + w.dy })));
  expect(clear.length).toBeGreaterThan(0);
  const offset = { dx: clear[0]!.x - sp.centerX, dy: clear[0]!.y - (sp.bottom - 24) };
  const [wingPx] = await pixelsAt(page, [clear[0]!]);
  expect(nearHex(wingPx!, '#3F66B1', 28), JSON.stringify(wingPx)).toBe(true);

  // Full unfurl + wind-ripple cycle: step 4 -> glide0, step 5 -> glide1, step 13 -> glide2, step 21 -> glide1.
  await step(page, 3, hold);
  expect(await api(page, () => window.__PONCHO__!.ponchoSprite().look)).toBe('glide0');
  await step(page, 1, hold);
  expect(await api(page, () => window.__PONCHO__!.ponchoSprite().look)).toBe('glide1');
  await step(page, 8, hold);
  expect(await api(page, () => window.__PONCHO__!.ponchoSprite().look)).toBe('glide2');
  await step(page, 8, hold);
  expect(await api(page, () => window.__PONCHO__!.ponchoSprite().look)).toBe('glide1');

  // Release jump for 1 step: back to fall0 with held taco restored, and the wing spot shows sky again.
  await step(page, 1, idle);
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.state().gliding)).toBe(false);
  expect(await api(page, () => window.__PONCHO__!.glideDrawn())).toBe(false);
  const afterSp = await api(page, () => window.__PONCHO__!.ponchoSprite());
  expect(afterSp.look).toBe('fall0');
  expect(await api(page, () => window.__PONCHO__!.heldDrawn()?.look)).toBe('tacoHeld');
  const [afterPx] = await pixelsAt(page, [{ x: afterSp.centerX + offset.dx, y: afterSp.bottom - 24 + offset.dy }]);
  expect(nearHex(afterPx!, '#3F66B1', 28), JSON.stringify(afterPx)).toBe(false);
  expect(errors).toEqual([]);
});

test('GDD-MOV-07, GDD-ART-04 unpaused glide animates glide1 and glide2 with Chile Fantasma glow matching each frame', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard unpaused test');
  const errors = await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  await page.evaluate((x) => {
    const d = window.__PONCHO__!;
    d.setPower('taco');
    d.teleport(x, -200);
    d.setFantasma(120);
  }, DROP.x);
  await page.keyboard.down('Space');
  // L-033: read glideDrawn, sprite look, hidden held item, and matching glow copy frame in one waitForFunction.
  await page.waitForFunction(() => {
    const d = window.__PONCHO__!;
    const sp = d.ponchoSprite();
    const glow = d.glowDrawn();
    return d.glideDrawn()
      && sp.look.startsWith('glide')
      && d.heldDrawn() === null
      && glow.look !== null
      && glow.copies[0]!.frame === sp.frame;
  });
  // L-021: collect live rendered frames until both glide1 and glide2 have been drawn while gliding.
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as Window & { glideSeen?: string[] }).glideSeen = seen;
    const note = () => {
      const d = window.__PONCHO__!;
      if (d.glideDrawn()) seen.push(d.ponchoSprite().look);
      if (!(seen.includes('glide1') && seen.includes('glide2')) && !d.state().grounded) requestAnimationFrame(note);
    };
    requestAnimationFrame(note);
  });
  await page.waitForFunction(() => {
    const seen = (window as Window & { glideSeen?: string[] }).glideSeen ?? [];
    return seen.includes('glide1') && seen.includes('glide2');
  });
  await page.keyboard.up('Space');
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.glideDrawn())).toBe(false);
  expect(errors).toEqual([]);
});

test('GDD-MOV-07 a real held jump key (Space, Z, W or Up) glides a fall to the floor, and he stands without the poncho', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  for (const key of ['Space', 'KeyZ', 'KeyW', 'ArrowUp']) {
    await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), DROP);
    await page.keyboard.down(key);
    await page.waitForFunction(() => window.__PONCHO__!.glideDrawn() && window.__PONCHO__!.state().vy === 70);
    await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
    await page.keyboard.up(key);
    await frames(page);
    expect(await api(page, () => window.__PONCHO__!.glideDrawn()), key).toBe(false);
  }
});

test('GDD-MOV-07 gliding into the pit loses the life, and the respawn flip shows no spread poncho', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 150)); // over the pit
  // One step at a time until the life is lost, in one call: each call waits for a frame, and slow frames (L-042) made a call per step
  // outlast the test's time.
  await page.evaluate((input) => {
    const p = window.__PONCHO__!;
    for (let i = 0; i < 600 && p.phase() === 'playing'; i++) p.step(1, input);
  }, hold);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('respawning');
  expect(await api(page, () => window.__PONCHO__!.state().gliding)).toBe(true); // he was gliding when the life was lost
  // Nothing held, so the wait is not skipped (GDD-LIFE-02) and the flip plays: hidden at first, then shown dropping in.
  await page.evaluate((input) => {
    const p = window.__PONCHO__!;
    for (let i = 0; i < 60 && !p.bodyVisible(); i++) p.step(1, input);
  }, idle);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('respawning');
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.bodyVisible())).toBe(true); // in the flip
  expect(await api(page, () => window.__PONCHO__!.glideDrawn())).toBe(false);
});

/** Real touch events through the browser, so the jump button can be held. */
const fingers = async (cdp: CDPSession, type: 'touchStart' | 'touchEnd', points: { x: number; y: number; id: number }[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? points : [] });

test('GDD-MOV-07 holding the touch Jump button glides too', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  // The slow setup comes before he is dropped (L-042).
  const b = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((x) => x.id === 'jump')!;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  const cdp = await page.context().newCDPSession(page);
  // From high above the level, so the fall lasts seconds and the finger, which takes a round trip to go down, is down well before he lands.
  await page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x: DROP.x, y: -1500 });
  await fingers(cdp, 'touchStart', [{ x: box.x + (b.x + b.w / 2) * k, y: box.y + (b.y + b.h / 2) * k, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.glideDrawn() && window.__PONCHO__!.state().vy === 70);
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => !window.__PONCHO__!.state().gliding);
});

// GDD-PRG-01: a save with 2-4 cleared, as `e2e/progress.spec.ts` writes one (2-4 has no hilos, so its text is empty).
const SAVE_KEY = 'poncho-siete-vidas';
const CLEARED_24 = JSON.stringify({ version: 1, settings: { master: 10, effects: 10, language: 'en' }, progress: { tutorialPlayed: true }, levels: { '2-4': { hilos: '', medal: 'gold', bestSteps: 5000, cleared: true } } });

/** From 1-1's spawn, jump held for up to 60 steps: the first step he glides on (1 to 60), or 0 when he never does. One round trip (L-073). */
const glideStepFromSpawn = async (page: Page, isMobile: boolean) => {
  await start(page, isMobile, '/?level=1-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5 && window.__PONCHO__!.state().grounded);
  return page.evaluate((input) => {
    const p = window.__PONCHO__!;
    p.pause(true);
    for (let i = 1; i <= 60; i++) {
      p.step(1, input);
      if (p.state().gliding === true) return i;
    }
    return 0;
  }, hold);
};

test('GDD-PRG-01 with 2-4 cleared in the save the glide works in 1-1; without it it does not', async ({ page, isMobile }) => {
  // A fresh save: the jump never glides.
  expect(await glideStepFromSpawn(page, isMobile)).toBe(0);
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.glideDrawn())).toBe(false);
  // 2-4 cleared in the save, and the page opened again: the glide opens at the top of the same jump.
  await page.evaluate(([key, text]) => localStorage.setItem(key!, text!), [SAVE_KEY, CLEARED_24]);
  expect(await glideStepFromSpawn(page, isMobile)).toBeGreaterThan(0);
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.glideDrawn())).toBe(true);
});

/** From where he stands, jump held for up to 60 steps: the first step he glides on (1 to 60), or 0 when he never does. One round trip (L-073). */
const glideStepHere = (page: Page) =>
  page.evaluate((input) => {
    const p = window.__PONCHO__!;
    p.pause(true);
    for (let i = 1; i <= 60; i++) {
      p.step(1, input);
      if (p.state().gliding === true) return i;
    }
    return 0;
  }, hold);

test('GDD-PRG-01 where storage is refused, clearing 2-4 unlocks the glide for the rest of the visit (L-049)', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new Error('storage refused'); };
    Storage.prototype.setItem = () => { throw new Error('storage refused'); };
  });
  await boot(page, '/?level=2-4');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5 && window.__PONCHO__!.state().grounded);
  // Before the clear: no glide in the arena.
  expect(await glideStepHere(page)).toBe(0);
  // La Estrella set to her last phase and beaten (GDD-BOS-03), the level cleared, and Retry picked on its results menu: a new scene of 2-4.
  await api(page, () => window.__PONCHO__!.setEstrella(2));
  expect(await phase3Hit(page)).toBe(3);
  await stepUntil(page, { phase: 'clear' }, 70);
  await api(page, () => window.__PONCHO__!.step(61));
  await waitForResults(page);
  await api(page, () => window.__PONCHO__!.pause(false));
  const row = await resultsRowCentre(page, 'retry');
  if (isMobile) await page.touchscreen.tap(row.x, row.y);
  else await page.mouse.click(row.x, row.y);
  await page.waitForFunction(() => window.__PONCHO__!.level() === '2-4' && window.__PONCHO__!.phase() === 'playing' && window.__PONCHO__!.ticks() > 5 && window.__PONCHO__!.state().grounded);
  // Nothing could be saved, yet this visit's clear unlocks the glide: the same jump glides.
  expect(await glideStepHere(page)).toBeGreaterThan(0);
});
