import { expect, test, type Page } from '@playwright/test';
import { BOSS_BAR, RONCA } from '../src/config/tuning';
import { LEVEL_5_4 } from '../src/levels/level5-4';
import type { RoncaState } from '../src/sim/ronca';
import { boot } from './helpers';

// GDD-BOS-06: La Ronca in the real game, on both screens: her fall and its waves, a ring in each of the phases, the pool she drinks and gives back, the
// arena breaking and the raft, and what is drawn and heard of them. Her rules are unit-tested in `src/sim/ronca.test.ts`, and the whole fight is won
// in `src/levels/level5-4.test.ts`.
const DEF = LEVEL_5_4.ronca!;

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
const set = (page: Page, hits: number, more: Partial<RoncaState> = {}) => page.evaluate((p) => window.__PONCHO__!.setRonca(p.hits, p.more), { hits, more });
const bell = async (page: Page) => (await api(page, () => window.__PONCHO__!.ronca()))!;
const drawn = async (page: Page) => (await api(page, () => window.__PONCHO__!.roncaDrawn()))!;
const sounds = (page: Page) => api(page, () => [...window.__PONCHO__!.sfx()] as string[]);
const lives = (page: Page) => api(page, () => window.__PONCHO__!.lives());
const phase = (page: Page) => api(page, () => window.__PONCHO__!.phase());
const paused = async (page: Page) => {
  const errors = await boot(page, '/?level=5-4');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('GDD-BOS-06, GDD-UI-01 she rattles, falls and sends her waves over the banks; her bar is at the bottom of the screen', async ({ page }) => {
  const errors = await paused(page);
  await page.waitForFunction(() => window.__PONCHO__!.bossBar().pips === 3);
  expect(await api(page, () => window.__PONCHO__!.bossBar())).toMatchObject({ shown: true, name: 'La Ronca', nameY: BOSS_BAR.lowY, pips: 3, outlines: 0 });
  await set(page, 0);
  await go(page, RONCA.slideSteps + RONCA.telegraphSteps[0] + RONCA.fallSteps + 4);
  expect((await bell(page)).mode).toBe('wind');
  await expect.poll(async () => (await drawn(page)).waves).toBeGreaterThan(0);
  expect(await sounds(page)).toEqual(expect.arrayContaining(['rattle', 'bellFall']));
  expect(await lives(page)).toBe(7);
  // He stands where he started, on the bank, and the wave runs over it.
  await go(page, 60);
  expect(await lives(page)).toBe(6);
  await go(page, 200);
  expect(await phase(page)).toBe('playing');
  expect(errors).toEqual([]);
});

test('GDD-BOS-06, GDD-LIFE-02 the toll that takes a life is heard, and its rings run out over him while he waits', async ({ page }) => {
  const errors = await paused(page);
  await set(page, 0, { mode: 'tremble', age: RONCA.telegraphSteps[0] - 2 });
  await put(page, 48, 112);
  const before = (await sounds(page)).length;
  for (let i = 0; i < 4 && (await phase(page)) === 'playing'; i++) await go(page, 1);
  expect(await phase(page)).toBe('respawning');
  expect(await lives(page)).toBe(6);
  expect((await sounds(page)).slice(before)).toContain('toll');
  expect(await bell(page)).toMatchObject({ mode: 'toll', age: 0 });
  await go(page, 8);
  await expect.poll(async () => (await drawn(page)).toll).toBeGreaterThan(0);
  const lit = (await drawn(page)).toll;
  await go(page, RONCA.tollSteps);
  await expect.poll(async () => (await drawn(page)).toll).toBe(0);
  expect(lit).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('GDD-BOS-06 a launch from the bottom of the pool rings her, and she drinks it half empty', async ({ page }) => {
  const errors = await paused(page);
  await set(page, 0, { mode: 'dazed', age: 0 });
  await put(page, DEF.x, 250);
  await go(page, 24, true);
  await expect.poll(async () => (await drawn(page)).hot).toBe(true);
  await go(page, 8, true);
  expect(await sounds(page)).toContain('ringCracked');
  expect(await bell(page)).toMatchObject({ hits: 1, mode: 'hurt' });
  await page.waitForFunction(() => window.__PONCHO__!.bossBar().pips === 2 && window.__PONCHO__!.bossBar().outlines === 1);
  await go(page, RONCA.hurtSteps + RONCA.drinkSteps);
  expect((await bell(page)).surface).toBe(DEF.low);
  await expect.poll(async () => (await drawn(page)).surface).toBe(DEF.low);
  // Too shallow now: the same launch does not reach her.
  await set(page, 1, { mode: 'low', y: DEF.low + RONCA.slumpUnder });
  await put(page, 200, 250);
  await go(page, 40, true);
  expect((await bell(page)).hits).toBe(1);
  expect(await lives(page)).toBe(7);
  expect(errors).toEqual([]);
});

test('GDD-BOS-06 a dive onto her crown tips her, the pool comes back, and he rings her in it', async ({ page }) => {
  const errors = await paused(page);
  await set(page, 1, { mode: 'slump', age: 0, y: DEF.low + RONCA.slumpUnder });
  await put(page, DEF.x, 70);
  await go(page, 1);
  await go(page, 2, true);
  await go(page, 40);
  expect((await bell(page)).mode).toBe('pour');
  expect(await sounds(page)).toContain('pour');
  await go(page, RONCA.pourSteps);
  expect(await bell(page)).toMatchObject({ mode: 'open', surface: DEF.pool.row0 * 16 });
  await put(page, DEF.x, 250);
  await go(page, 34, true);
  expect(await bell(page)).toMatchObject({ hits: 2 });
  expect(await sounds(page)).toContain('ringHoarse');
  const rock = () => api(page, () => window.__PONCHO__!.scenery().rock);
  await expect.poll(async () => (await drawn(page)).banks).toBe(true);
  await expect.poll(rock).toBe('cenote:rock-campanario');
  await go(page, RONCA.hurtSteps + RONCA.breakAtSteps + 2, true);
  await expect.poll(async () => (await drawn(page)).banks).toBe(false);
  await expect.poll(rock).toBe('cenote:rock-open-campanario'); // the picture without them (GDD-ART-06)
  expect(errors).toEqual([]);
});

test('GDD-BOS-06 phase 3: a second dive in the salt rings her pure, the third ring in a row is the fight, and he is carried up to the clear screen', async ({ page }) => {
  const errors = await paused(page);
  // A life lost here puts him on the raft, and she waits for him.
  await set(page, 2, { mode: 'bar', age: 50, turn: 1, raft: null });
  await put(page, 380, 170);
  await go(page, 60);
  await expect.poll(async () => (await drawn(page)).cloud).not.toBeNull();
  await put(page, 380, 170);
  await go(page, 200);
  expect(await lives(page)).toBe(6);
  expect(await phase(page)).toBe('playing');
  expect(await bell(page)).toMatchObject({ hits: 2, mode: 'wait', raft: 0, peal: 0 });
  // Over the water, a tap; in the salt, a tap; then held to the top: the ring that ends the fight.
  await set(page, 2, { mode: 'bar', age: 20, turn: 1, raft: null, peal: 2 });
  await put(page, DEF.x, 60);
  for (const [n, held] of [[1, false], [2, true], [30, false], [2, true], [4, false], [30, true]] as const) await go(page, n, held);
  expect(await bell(page)).toMatchObject({ hits: 3, peal: 3, mode: 'defeated' });
  expect(await sounds(page)).toContain('ringPure:0');
  await page.waitForFunction(() => window.__PONCHO__!.bossBar().pips === 0 && window.__PONCHO__!.bossBar().outlines === 3);
  await go(page, 90);
  expect(await phase(page)).toBe('clear');
  expect(errors).toEqual([]);
});
