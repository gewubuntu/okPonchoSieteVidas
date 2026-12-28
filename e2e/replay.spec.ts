import { expect, test, type Page } from '@playwright/test';
import { LEVEL_1_3 } from '../src/levels/level1-3';
import { leaveForMap, mapToTitle, openGame, openMap, stepUntil, twoFrames, waitForResults, walkTo } from './helpers';

// GDD-PRG-02 ("Replays"): a level picked on the world map other than the current game's has seven lives and leaves the current game alone
// (GDD-LIFE-05, GDD-UI-02). These replay 1-1 and 1-2, whose exits are at x 2780 (y 224), whose spikes are at column 39 (x 632) and whose
// first ofrenda of 1-2 is at x 760, over a current game at 1-3. Things are timed in simulation steps (L-042).
const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const SAVE_KEY = 'poncho-siete-vidas';
const NONE = '0'.repeat(50);
/** A hilos text of 50 characters with a `1` at each index given. */
const hilosAt = (...indexes: number[]): string => Array.from(NONE, (_, i) => (indexes.includes(i) ? '1' : '0')).join('');

interface Entry {
  hilos: string;
  medal: string | null;
  bestSteps: number | null;
  cleared: boolean;
}
interface Saved {
  progress: { tutorialPlayed: boolean; worldLives: Record<string, number>; worldAt: Record<string, string>; worldSavedAt: Record<string, number> };
  levels: Record<string, Entry>;
  run: { level: string; checkpoint: number; lives: number; livesIn: number; used: string[]; hilos: string; clock: number } | null;
}
const CLEARED: Entry = { hilos: NONE, medal: 'bronze', bestSteps: 20000, cleared: true };

/** 0-1, 1-1 and 1-2 cleared, and the current game at 1-3: World 1 keeps 5 lives, and a saved run waits at its first ofrenda with 4. */
const GAME: Saved = {
  progress: { tutorialPlayed: true, worldLives: { '1': 5 }, worldAt: { '1': '1-3' }, worldSavedAt: { '1': 1000 } },
  levels: { '0-1': CLEARED, '1-1': CLEARED, '1-2': CLEARED },
  run: { level: '1-3', checkpoint: 0, lives: 4, livesIn: 5, used: [`ofrenda:${LEVEL_1_3.ofrendas[0]!.id}`], hilos: NONE, clock: 1800 },
};
/** The same with the game back at 1-1 after a game over, and no saved run: past 1-2 the map is locked. */
const GAME_BACK: Saved = { ...GAME, progress: { ...GAME.progress, worldLives: { '1': 0 }, worldAt: { '1': '1-1' } }, run: null };

/** Saves a game before the page loads (only if nothing is saved yet, so a reload keeps what the game wrote). */
const seed = (page: Page, game: Saved) =>
  page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [SAVE_KEY, JSON.stringify({ version: 1, settings: { master: 10, effects: 10, language: 'en' }, ...game })],
  );
const stored = async (page: Page): Promise<Saved> => {
  const text = await api(page, () => localStorage.getItem('poncho-siete-vidas'));
  const data: Saved = JSON.parse(text!);
  return data;
};
/** The current game of `game` as it was, in the storage and in the scene: the world's lives, place and time, and the saved run. */
async function untouched(page: Page, game: Saved = GAME): Promise<void> {
  const { progress, run } = await stored(page);
  expect(progress.worldLives).toEqual(game.progress.worldLives);
  expect(progress.worldAt).toEqual(game.progress.worldAt);
  expect(progress.worldSavedAt).toEqual(game.progress.worldSavedAt);
  expect(run).toEqual(game.run);
  const inScene = await api(page, () => window.__PONCHO__!.savedRun());
  if (game.run === null) expect(inScene).toBeNull();
  else expect(inScene).toMatchObject({ level: '1-3', checkpoint: 0, lives: 4, clock: 1800 });
}
/** Poncho in 1-3 as `GAME`'s saved run has him: at its first ofrenda with 4 lives, the clock going on, the run still saved. */
async function goneOn(page: Page): Promise<void> {
  const { x, y } = LEVEL_1_3.ofrendas[0]!;
  expect(await api(page, () => window.__PONCHO__!.state())).toMatchObject({ x, y });
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(4);
  expect(await api(page, () => window.__PONCHO__!.clock())).toBeGreaterThanOrEqual(1800);
  expect((await stored(page)).run).toEqual(GAME.run);
}

/** Waits until the level is playing in a scene of `level` that has run a few steps. */
const playingIn = (page: Page, level: string) => page.waitForFunction((l) => window.__PONCHO__?.level() === l && window.__PONCHO__.phase() === 'playing' && window.__PONCHO__.ticks() > 2, level);
/** From the title: "Map", `key` until Poncho's stop is `id`, Enter, and the level played with the debug pause on. */
async function replayOf(page: Page, id: string, key: 'ArrowLeft' | 'ArrowRight' = 'ArrowLeft'): Promise<void> {
  await openGame(page, '/');
  await openMap(page, false);
  await walkTo(page, id, key);
  await page.keyboard.press('Enter');
  await playingIn(page, id);
  await api(page, () => window.__PONCHO__!.pause(true));
}
/** From a paused game: puts Poncho on the floor at `x` and takes one step, so a pickup there is touched. */
const walkOnto = (page: Page, x: number) =>
  page.evaluate((px) => {
    window.__PONCHO__!.teleport(px, 224);
    window.__PONCHO__!.step(1);
  }, x);
const loseLives = (page: Page, n: number) =>
  page.evaluate((count) => {
    for (let i = 0; i < count; i++) window.__PONCHO__!.loseLife();
  }, n);
/** To the exit and its clear screen with the results menu up (the menu takes keys while the debug pause is on). */
async function toExit(page: Page): Promise<void> {
  await api(page, () => window.__PONCHO__!.pause(true));
  await api(page, () => window.__PONCHO__!.teleport(2780, 224));
  await stepUntil(page, { phase: 'clear' }, 30);
  await api(page, () => window.__PONCHO__!.step(61));
  await waitForResults(page);
}
/** From a paused game with one life left: onto the spikes at x 632, the last life lost, and the Siete vidas gastadas screen up. */
async function outOfLives(page: Page): Promise<void> {
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(1);
  await api(page, () => window.__PONCHO__!.teleport(632, 224));
  await stepUntil(page, { phase: 'respawning' }, 30);
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(0);
  await stepUntil(page, { phase: 'gameover' }, 60);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('gameover');
}
/** On the screen: 61 steps (past its 1.0 s lockout), then one step with jump pressed, all in one task so the next frame cannot replace the scene in between. */
async function pressThrough(page: Page): Promise<{ phase: string; level: string }> {
  await api(page, () => window.__PONCHO__!.step(61));
  return page.evaluate(() => {
    window.__PONCHO__!.step(1, { move: 0, jumpHeld: true });
    return { phase: window.__PONCHO__!.phase(), level: window.__PONCHO__!.level() };
  });
}
test('GDD-UI-07, GDD-PRG-02 Continue on the map goes on from the last ofrenda', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await seed(page, GAME);
  await openGame(page, '/');
  await openMap(page, false);
  expect(await api(page, () => window.__PONCHO_MAP__!.panel())).toMatchObject({ play: 'Continue', lives: 4 });
  await page.keyboard.press('Enter');
  await playingIn(page, '1-3');
  await goneOn(page);
});

test('GDD-PRG-02 Next level after a replay goes on with the saved run where that level has one', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await seed(page, GAME);
  await replayOf(page, '1-2');
  await toExit(page);
  await page.keyboard.press('Enter', { delay: 30 }); // Next level
  await playingIn(page, '1-3');
  await goneOn(page);
});

test('GDD-PRG-02 a replay starts with seven lives and its clear keeps its hilos, medal and time but leaves the current game alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await seed(page, GAME);
  await replayOf(page, '1-2');
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(7);
  expect(await api(page, () => window.__PONCHO__!.state())).toMatchObject({ x: 56, y: 224 });
  for (const x of [72, 88, 104]) await walkOnto(page, x);
  await loseLives(page, 1);
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(6);
  await toExit(page);
  const two = (await stored(page)).levels['1-2']!;
  // The three walked onto (the exit's own hilo is taken on the way out too).
  expect(two.hilos.slice(0, 3)).toBe('111');
  expect(two.cleared).toBe(true);
  expect(two.bestSteps).toBeLessThan(20000);
  await untouched(page);
});

test('GDD-PRG-02 a checkpoint reached in a replay leaves the saved run alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await seed(page, GAME);
  await replayOf(page, '1-2');
  await walkOnto(page, 760);
  // The checkpoint did move: the ofrenda is drawn as used (by the next frame).
  await page.waitForFunction(() => window.__PONCHO__!.ofrendas()[0]!.used);
  await untouched(page);
  await leaveForMap(page);
  expect(await api(page, () => window.__PONCHO_MAP__!.state())).toMatchObject({ at: '1-2', game: '1-3' });
  await mapToTitle(page);
  await untouched(page);
  expect((await api(page, () => window.__PONCHO__!.titleDrawn())).menu.chosen).toBe('continue');
  await page.keyboard.press('Enter');
  await playingIn(page, '1-3');
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(4);
});

test('GDD-PRG-02 out of lives in a replay, its hilos are kept, the current game is left alone and the same level starts again as a replay', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await seed(page, GAME);
  await replayOf(page, '1-2');
  for (const x of [72, 88]) await walkOnto(page, x);
  await loseLives(page, 6);
  await outOfLives(page);
  expect((await stored(page)).levels['1-2']).toMatchObject({ hilos: hilosAt(0, 1), medal: 'bronze', bestSteps: 20000, cleared: true });
  await untouched(page);
  // The same scene restarts at once, not 1-1.
  expect(await pressThrough(page)).toEqual({ phase: 'respawning', level: '1-2' });
  await stepUntil(page, { phase: 'playing' }, 60);
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(7);
  expect(await api(page, () => window.__PONCHO__!.state())).toMatchObject({ x: 56, y: 224 });
  // Still a replay: neither its checkpoint nor its clear touches the current game.
  await walkOnto(page, 760);
  await toExit(page);
  await untouched(page);
});

test('GDD-PRG-02 Retry after a replay is a replay again with seven lives', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await seed(page, GAME);
  await replayOf(page, '1-2');
  await loseLives(page, 2);
  await toExit(page);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.clearDrawn().menu.chosen === 'retry');
  await page.keyboard.press('Enter', { delay: 30 });
  await playingIn(page, '1-2');
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(7);
  await toExit(page);
  await untouched(page);
});

test('GDD-PRG-02 Next level after a replay plays the map\'s next stop: a replay, then the current game with its lives, which moves on', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  // No saved run: with one in 1-3 the last "Next level" would go on with it.
  const game: Saved = { ...GAME, run: null };
  await seed(page, game);
  await replayOf(page, '1-1');
  await loseLives(page, 2);
  await toExit(page);
  await page.keyboard.press('Enter', { delay: 30 }); // Next level
  await playingIn(page, '1-2');
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(7);
  await toExit(page);
  // So 1-2 was a replay too.
  await untouched(page, game);
  await page.keyboard.press('Enter', { delay: 30 }); // Next level
  await playingIn(page, '1-3');
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(5);
  await api(page, () => window.__PONCHO__!.pause(true));
  const { x, y } = LEVEL_1_3.ofrendas[0]!;
  await page.evaluate(([px, py]) => {
    window.__PONCHO__!.teleport(px!, py!);
    window.__PONCHO__!.step(1);
  }, [x, y]);
  // The current game: its checkpoint is saved.
  const { run } = await stored(page);
  expect(run).toMatchObject({ level: '1-3', livesIn: 5 });
  expect(run!.clock).not.toBe(1800);
});

test('GDD-UI-02, GDD-PRG-02 after a replay whose next level the map keeps locked, Next level is greyed out', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await seed(page, GAME_BACK);
  await replayOf(page, '1-2', 'ArrowRight');
  await toExit(page);
  expect((await api(page, () => window.__PONCHO__!.clearDrawn())).menu.chosen).toBe('retry');
  await page.keyboard.press('ArrowUp');
  await twoFrames(page);
  expect((await api(page, () => window.__PONCHO__!.clearDrawn())).menu.chosen).toBe('retry');
  const { progress } = await stored(page);
  expect(progress.worldAt).toEqual({ '1': '1-1' });
  expect(progress.worldLives).toEqual({ '1': 0 });
});
