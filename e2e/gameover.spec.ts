import { expect, test, type Page } from '@playwright/test';
import { TOUCH_STICK } from '../src/config/tuning';
import { boot, nearHex, pixelsAt, stepUntil } from './helpers';

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
type Input = { move: number; jumpHeld: boolean };
const step = (page: Page, n: number, input: Input = { move: 0, jumpHeld: false }) => page.evaluate(({ k, i }) => window.__PONCHO__!.step(k, i), { k: n, i: input });
const drawn = (page: Page) => api(page, () => window.__PONCHO__!.gameOverDrawn());
// GDD-ART-07: the screen is the level dimmed half way toward the panel's colour, the panel (260 px wide, y 60 to 210), "Siete vidas
// gastadas", the seven lost lives (the life sheet's lost frame at twice its HUD size, 28 x 26 px, 27 px apart, centred together: the first's
// left at 145, their top at 118), "Game over" and a prompt line once a press would be taken.
const NIGHT = { r: 0x1d, g: 0x14, b: 0x28 };
const lifeLeft = (i: number) => 145 + i * 27;
// In the middle of a lost life: the 2 px of its dimmed edge along its base, and its dark inside.
const onEdge = (i: number) => ({ x: lifeLeft(i) + 14, y: 139 });
const inside = (i: number) => ({ x: lifeLeft(i) + 14, y: 134 });
const SEVEN = [0, 1, 2, 3, 4, 5, 6];
const floorTile = { x: 296, y: 248 }; // a floor tile past the pit, clear of the touch buttons (which stay on top)

/** Paused, with one life left, Poncho dropped into the pit: returns once the last life is lost. */
async function lastLife(page: Page): Promise<void> {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.__PONCHO__!.loseLife());
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 150));
  await stepUntil(page, { phase: 'respawning' }, 200);
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(0);
}

test('GDD-LIFE-05 the screen comes up when the wait after the last life ends, over the dimmed level', async ({ page }) => {
  await lastLife(page);
  await frames(page);
  const before = (await pixelsAt(page, [floorTile]))[0]!;
  await step(page, 47);
  await frames(page);
  expect((await drawn(page)).shown).toBe(false);
  await step(page, 1);
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('gameover');
  expect(await drawn(page)).toEqual({ shown: true, title: 'Siete vidas gastadas', subtitle: 'Game over', prompt: false, promptText: 'Press any button to Retry' });
  expect(await api(page, () => window.__PONCHO__!.bodyVisible())).toBe(false);
  const after = (await pixelsAt(page, [floorTile]))[0]!;
  // Dimmed half way: each channel midway between the lit floor's and the panel's colour.
  for (const c of ['r', 'g', 'b'] as const) expect(Math.abs(after[c] - (before[c] + NIGHT[c]) / 2), `${c}: ${JSON.stringify({ before, after })}`).toBeLessThanOrEqual(3);
});

test('GDD-LIFE-05 GDD-ART-07 it shows the seven lives lost', async ({ page }) => {
  await lastLife(page);
  await step(page, 48);
  await frames(page);
  for (const c of await pixelsAt(page, SEVEN.map(onEdge))) expect(nearHex(c, '#B9A9B8', 8), JSON.stringify(c)).toBe(true);
  for (const c of await pixelsAt(page, SEVEN.map(inside))) expect(nearHex(c, '#1D1428', 8), JSON.stringify(c)).toBe(true); // dark, not filled
  // Seven and no more: a place further either way is the bare panel.
  for (const c of await pixelsAt(page, [onEdge(-1), onEdge(7)])) expect(nearHex(c, '#1D1428', 8), JSON.stringify(c)).toBe(true);
});

test('GDD-LIFE-05 it waits for a press; the prompt and the press both start after 1.0 s', async ({ page }) => {
  await lastLife(page);
  await step(page, 48);
  await step(page, 59);
  await step(page, 1, { move: 0, jumpHeld: true }); // the 60th step: too early
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('gameover');
  expect((await drawn(page)).prompt).toBe(true); // a press from now on is taken
  await step(page, 300); // released, and nothing pressed: it stays
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('gameover');
  await step(page, 1, { move: 0, jumpHeld: true });
  await frames(page);
  expect(await drawn(page)).toMatchObject({ shown: false, prompt: false });
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(7);
  await step(page, 21); // the respawn flip
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('playing');
  expect(await api(page, () => window.__PONCHO__!.state())).toMatchObject({ x: 56, y: 224 });
});

test('GDD-LIFE-05 a real key press ends the screen: Space, or any other game button such as X', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.__PONCHO__!.loseLife());
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 150));
  await page.waitForFunction(() => window.__PONCHO__!.phase() === 'gameover');
  await page.waitForFunction(() => window.__PONCHO__!.gameOverDrawn().prompt);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__PONCHO__!.phase() === 'playing' && window.__PONCHO__!.lives() === 7);
  expect(await api(page, () => window.__PONCHO__!.hudFilled())).toBe(7);
});

test('GDD-LIFE-05 a tap on the touch Jump button ends the screen', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.__PONCHO__!.loseLife());
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 150));
  await page.waitForFunction(() => window.__PONCHO__!.gameOverDrawn().prompt);
  const b = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((x) => x.id === 'jump')!;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await page.touchscreen.tap(box.x + (b.x + b.w / 2) * k, box.y + (b.y + b.h / 2) * k);
  await page.waitForFunction(() => window.__PONCHO__!.phase() === 'playing' && window.__PONCHO__!.lives() === 7);
});

test('GDD-LIFE-05 GDD-CTL-03 a push of the slide stick ends the screen; the landing alone does not', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.__PONCHO__!.loseLife());
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 150));
  await page.waitForFunction(() => window.__PONCHO__!.gameOverDrawn().prompt);
  const b = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((x) => x.id === 'stick')!;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  const thumb = { x: box.x + (b.x + b.w / 2) * k, y: box.y + (b.y + b.h / 2) * k, id: 1 };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb] });
  const landed = await (await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move' && { ticks: window.__PONCHO__!.ticks() })).jsonValue();
  await page.waitForFunction((t) => window.__PONCHO__!.ticks() >= t + 20, landed ? landed.ticks : 0);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('gameover'); // 20 steps with the finger down: no press
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...thumb, x: thumb.x + TOUCH_STICK.fullCss }] });
  await page.waitForFunction(() => window.__PONCHO__!.phase() === 'playing' && window.__PONCHO__!.lives() === 7);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});

test('GDD-LIFE-05 with right held down, a press of left ends the screen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.__PONCHO__!.loseLife());
  await page.keyboard.down('ArrowRight');
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 150));
  await page.waitForFunction(() => window.__PONCHO__!.gameOverDrawn().prompt);
  await page.waitForTimeout(200);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('gameover'); // right, held throughout, is no press
  await page.keyboard.down('ArrowLeft');
  // It ends while left is still down: the press counts, not its release (left and right reach the sim before they cancel out).
  await page.waitForFunction(() => window.__PONCHO__!.phase() !== 'gameover', undefined, { timeout: 1000 });
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('ArrowRight');
});
