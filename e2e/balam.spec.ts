import { expect, test, type Page } from '@playwright/test';
import { BALAM, BOSS_BAR } from '../src/config/tuning';
import type { BalamState } from '../src/sim/balam';
import { boot } from './helpers';

// GDD-BOS-05: Balam in the real game, on both screens: his growl, his mark and his claws, a hit in each of the phases and what it breaks, the breath and
// the rosettes, and what is drawn and heard of them. His rules are unit-tested in `src/sim/balam.test.ts`, and the whole fight is won in
// `src/levels/level4-4.test.ts`.
const FLOOR = 240;
const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const set = (page: Page, hits: number, more: Partial<BalamState> = {}) => page.evaluate((p) => window.__PONCHO__!.setBalam(p.hits, p.more), { hits, more });
const jaguar = async (page: Page) => (await api(page, () => window.__PONCHO__!.balam()))!;
const drawn = async (page: Page) => (await api(page, () => window.__PONCHO__!.balamDrawn()))!;
const sounds = (page: Page) => api(page, () => [...window.__PONCHO__!.sfx()] as string[]);
const lives = (page: Page) => api(page, () => window.__PONCHO__!.lives());
const phase = (page: Page) => api(page, () => window.__PONCHO__!.phase());
const paused = async (page: Page) => {
  const errors = await boot(page, '/?level=4-4');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};
/** Stuck at (`x`, `y`) in `attack`, and Poncho dropped on him from over his top. */
const dropOn = async (page: Page, hits: number, attack: BalamState['attack'], x: number, y: number, more: Partial<BalamState> = {}) => {
  await set(page, hits, { mode: 'stuck', attack, x, y, from: { x, y }, to: { x, y }, ...more });
  await put(page, x, y - (attack === 'slash' || attack === 'vine' ? BALAM.tall.height : BALAM.height) - 12);
  await go(page, 12);
};

test('GDD-BOS-05, GDD-UI-01 he wakes in his niche, prowls, growls at a hold, marks the wall and sticks in it; his bar is at the top', async ({ page }) => {
  const errors = await paused(page);
  await page.waitForFunction(() => window.__PONCHO__!.bossBar().pips === 3);
  expect(await api(page, () => window.__PONCHO__!.bossBar())).toMatchObject({ shown: true, name: 'Balam', nameY: BOSS_BAR.nameY, pips: 3, outlines: 0 });
  await set(page, 0);
  await expect.poll(async () => (await drawn(page)).look).toBe('stone');
  await go(page, BALAM.wakeSteps + 2);
  expect((await jaguar(page)).mode).toBe('prowl');
  // Poncho holds on to the left wall: 0.5 s, and he growls.
  await put(page, 22, 100);
  await go(page, 1, false, -1);
  await go(page, BALAM.holdSteps + 8, false, -1);
  expect(await jaguar(page)).toMatchObject({ mode: 'crouch', attack: 'slash', face: -1 });
  await expect.poll(async () => (await drawn(page)).mark).toBeGreaterThan(0);
  expect(await sounds(page)).toContain('growl');
  // Across to the pillar before he lands.
  await go(page, 1, true, -1);
  await go(page, BALAM.crouchSteps + BALAM.leapSteps - 7, true, 1);
  expect(await jaguar(page)).toMatchObject({ mode: 'stuck', x: 32 });
  await expect.poll(async () => { const d = await drawn(page); return [d.look.startsWith('wall'), d.flip, d.open > 0, d.mark > 0]; }).toEqual([true, true, true, true]);
  expect(await sounds(page)).toContain('clawsIn');
  // He comes down to the floor, his claws still in the wall, and a jump from the floor lands on him.
  await put(page, 90, FLOOR);
  await go(page, BALAM.hangSteps + BALAM.dropSteps);
  expect(await jaguar(page)).toMatchObject({ mode: 'stuck', x: 16 + BALAM.wallGap, y: FLOOR });
  await expect.poll(async () => { const d = await drawn(page); return [d.look.startsWith('dig'), d.flip, d.open > 0, d.mark]; }).toEqual([true, true, true, 0]);
  await go(page, 20, true, -1);
  await go(page, 24, false);
  expect((await jaguar(page)).hits).toBe(1);
  expect(await lives(page)).toBe(7);
  expect(errors).toEqual([]);
});

test('GDD-BOS-05 the first hit brings the pillars down and the lianas out; the second breaks the floor, and the air rises', async ({ page }) => {
  const errors = await paused(page);
  await set(page, 0);
  await expect.poll(async () => { const d = await drawn(page); return [d.pillars, d.vent]; }).toEqual([true, false]);
  await dropOn(page, 0, 'slash', 32, 200);
  expect(await jaguar(page)).toMatchObject({ hits: 1, mode: 'hurt' });
  await page.waitForFunction(() => window.__PONCHO__!.bossBar().pips === 2 && window.__PONCHO__!.bossBar().outlines === 1);
  await go(page, BALAM.breakAtSteps);
  await expect.poll(async () => (await drawn(page)).pillars).toBe(false);
  await go(page, BALAM.hurtSteps);
  expect((await sounds(page)).filter((s) => s === 'rubble')).toHaveLength(1);
  // A liana to hang from, where none was.
  await put(page, 128, 190);
  await go(page, 12, false, 1);
  expect((await api(page, () => window.__PONCHO__!.state())).liana).toBe(0);
  await dropOn(page, 1, 'vine', 240, 218, { vine: 1 });
  expect(await jaguar(page)).toMatchObject({ hits: 2, mode: 'hurt' });
  await go(page, BALAM.breakAtSteps);
  await expect.poll(async () => (await drawn(page)).vent).toBe(true);
  // The breath carries him up.
  await put(page, 240, 200);
  await go(page, 60, true);
  expect((await api(page, () => window.__PONCHO__!.state())).y).toBeLessThan(180);
  expect(errors).toEqual([]);
});

test('GDD-BOS-05 phase 3: three rosettes, one fewer for each miss; the drop on him at the vent\'s edge wins the level', async ({ page }) => {
  const errors = await paused(page);
  await put(page, 240, 120);
  await set(page, 2, { mode: 'prowl', x: 400 });
  await expect.poll(async () => (await drawn(page)).rosettes).toBe(3);
  await set(page, 2, { mode: 'prowl', x: 400, missed: ['wall', 'vine'] });
  await expect.poll(async () => (await drawn(page)).rosettes).toBe(1);
  await dropOn(page, 2, 'spent', 184, FLOOR, { missed: ['wall', 'vine', 'air'] });
  expect(await jaguar(page)).toMatchObject({ hits: 3, mode: 'defeated' });
  await go(page, 50);
  await expect.poll(async () => (await drawn(page)).look).toBe('calm');
  expect(await sounds(page)).toContain('purr');
  await go(page, BALAM.defeatSteps);
  expect(await phase(page)).toBe('clear');
  expect(await lives(page)).toBe(7);
  expect(errors).toEqual([]);
});

test('GDD-BOS-05, GDD-BOS-01 the roar\'s stones take a life, and the phase starts again with his hits kept', async ({ page }) => {
  const errors = await paused(page);
  await set(page, 0, { mode: 'stuck', attack: 'roar', x: 240, y: FLOOR, age: 20 });
  await put(page, 25, 150);
  await expect.poll(async () => { const d = await drawn(page); return [d.roar > 0, d.stones > 0]; }).toEqual([true, true]);
  for (let i = 0; i < 12 && (await phase(page)) === 'playing'; i++) await go(page, 5);
  expect([await phase(page), await lives(page)]).toEqual(['respawning', 6]);
  for (let i = 0; i < 40 && (await phase(page)) !== 'playing'; i++) await go(page, 5);
  expect(await jaguar(page)).toMatchObject({ hits: 0, mode: 'wake', x: 336 });
  expect(errors).toEqual([]);
});
