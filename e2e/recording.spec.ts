import { expect, test, type Page } from '@playwright/test';
import { TOUCH_STICK } from '../src/config/tuning';
import { levelById } from '../src/levels/index';
import { readRecord, replay, type RunRecord } from '../src/sim/replay';
import { boot, BUTTONS, phase3Hit, resultsRowCentre, seedSettings, start, stepUntil, waitForResults } from './helpers';

// GDD-TEC-09: the scene writes a record of each run it plays (behind the switch, GDD-CHAIN-01; `src/chain/recording.ts`), and the record
// replays in this process to the state the page is in. Compared where the game is paused, with the record, the state's hash and the step
// count read in one `page.evaluate` (L-073). Things are timed in simulation steps (L-042).
const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const ticks = (page: Page) => api(page, () => window.__PONCHO__!.ticks());
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
/** Waits for `n` more steps than the scene had taken. */
const stepsMore = async (page: Page, n: number) => {
  const t = await ticks(page);
  await page.waitForFunction(([t0, k]) => window.__PONCHO__!.ticks() >= t0! + k!, [t, n]);
};
/** What the page says of the run: the record as text, the state's hash and the steps taken (all of the scene's life). */
const seen = (page: Page) =>
  api(page, () => {
    const d = window.__PONCHO__!;
    return { record: d.record(), hash: d.runHash(), ticks: d.ticks() };
  });

/** The record as read, and what Node's replay of it gives. */
function replayed(text: string | null): { record: RunRecord; steps: number; held: number; hashes: readonly string[] } {
  expect(text).not.toBeNull();
  const record = readRecord(text!, 100000);
  expect(record).not.toBeNull();
  const { hashes } = replay(record!, levelById(record!.header.level)!.level);
  return { record: record!, steps: record!.entries.filter((e) => !e.held).length, held: record!.entries.filter((e) => e.held).length, hashes };
}

/** Pauses the level with Escape and waits for the pause. */
async function pauseWithEscape(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused);
}

test('GDD-TEC-09 a level played by keys replays from the scene\'s record to the same state', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await start(page, false); // 0-1 the desktop way
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  await page.keyboard.down('ArrowRight');
  await stepsMore(page, 60);
  await page.keyboard.press('Space', { delay: 60 });
  await stepsMore(page, 10);
  // Paused with Right still down; a jump pressed while paused; the resume with both down.
  await pauseWithEscape(page);
  await page.keyboard.down('ArrowUp');
  await frames(page);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  await stepsMore(page, 5);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('ArrowRight');
  await page.waitForFunction(() => !window.__PONCHO__!.state().jumpWasHeld); // a step has seen the release (L-022)
  await stepsMore(page, 30);
  await pauseWithEscape(page);
  const now = await seen(page);
  const r = replayed(now.record);
  expect(r.record.header).toMatchObject({ start: 'start', level: '0-1', lives: 7, resume: null });
  expect(r.held).toBeGreaterThanOrEqual(1);
  expect(r.steps).toBe(now.ticks);
  expect(r.hashes.at(-1)).toBe(now.hash);
});

/** The centre of a touch button on the page, in CSS px (as `e2e/touch.spec.ts` finds it). */
async function buttonAt(page: Page, id: 'stick' | 'right' | 'jump' | 'pause'): Promise<{ x: number; y: number; id: number }> {
  const b = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((x) => x.id === id)!;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480; // CSS px per virtual px
  return { x: box.x + (b.x + b.w / 2) * k, y: box.y + (b.y + b.h / 2) * k, id: { stick: 1, right: 1, jump: 2, pause: 3 }[id] };
}

for (const control of ['slide stick', 'arrow buttons'] as const) {
  test(`GDD-TEC-09 GDD-CTL-03 a level played by touch with the ${control} replays from the scene's record, a pause with fingers down included`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch device only');
    const stick = control === 'slide stick';
    if (!stick) await seedSettings(page, BUTTONS);
    await start(page, true); // 0-1 the phone way
    await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
    const [thumb, jump, pause] = [await buttonAt(page, stick ? 'stick' : 'right'), await buttonAt(page, 'jump'), await buttonAt(page, 'pause')];
    // Right held: the Right button, or the slide stick at full speed, where the thumb is `fullCss` right of its landing (GDD-CTL-03).
    const right = stick ? { ...thumb, x: thumb.x + TOUCH_STICK.fullCss } : thumb;
    // Real fingers held across frames (L-032): a touchStart or a touchMove lists every finger down, a touchEnd the fingers that lift. Right held, then
    // Jump added.
    const cdp = await page.context().newCDPSession(page);
    const touches = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await touches('touchStart', [thumb]);
    if (stick) {
      // A walk first, a push part of the way, which no key and no button gives.
      await touches('touchMove', [{ ...thumb, x: thumb.x + 24 }]);
      await stepsMore(page, 20);
      await touches('touchMove', [right]);
    }
    await stepsMore(page, 40);
    await touches('touchStart', [right, jump]);
    await stepsMore(page, 5);
    // The pause button tapped with Right and Jump still down, and tapped again to resume: both are marked held as the pause ends.
    await touches('touchStart', [right, jump, pause]);
    await touches('touchEnd', [pause]);
    await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused);
    await frames(page);
    await touches('touchStart', [right, jump, pause]);
    await touches('touchEnd', [pause]);
    await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
    await stepsMore(page, 5);
    await touches('touchEnd', []);
    await page.waitForFunction(() => !window.__PONCHO__!.state().jumpWasHeld); // a step has seen the release (L-022)
    await stepsMore(page, 20);
    await api(page, () => window.__PONCHO__!.pause(true));
    const now = await seen(page);
    const r = replayed(now.record);
    expect(r.record.header).toMatchObject({ start: 'start', level: '0-1', lives: 7, resume: null });
    expect(r.held).toBeGreaterThanOrEqual(1);
    const moves = r.record.entries.filter((e) => !e.held).map((e) => e.input.move);
    expect(moves).toContain(1); // Right was read from the touch controls
    expect(moves.some((m) => m > 0 && m < 1)).toBe(stick); // and the stick's walk as it was pushed
    expect(r.steps).toBe(now.ticks);
    expect(r.hashes.at(-1)).toBe(now.hash);
  });
}

test('GDD-TEC-09 Quit to title begins a new record', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await boot(page, '/?level=1-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await pauseWithEscape(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.chosen === 'quit');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().shown);
  // No step runs on the title: the steps so far are the first run's, and the new record has none yet.
  const atTitle = await seen(page);
  expect(atTitle.ticks).toBeGreaterThan(10);
  expect(replayed(atTitle.record).steps).toBe(0);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
  await stepsMore(page, 20);
  await api(page, () => window.__PONCHO__!.pause(true));
  const now = await seen(page);
  const r = replayed(now.record);
  expect(r.record.header).toMatchObject({ start: 'start', level: '1-1', lives: 7 });
  expect(r.steps).toBe(now.ticks - atTitle.ticks);
  expect(r.steps).toBeLessThan(now.ticks);
  expect(r.steps).toBeGreaterThanOrEqual(20);
  expect(r.hashes.at(-1)).toBe(now.hash);
});

/**
 * Saves a run at 0-1's first ofrenda (x 376, on the floor at y 224), reloads the page at `path`, picks "Continue" and plays on a little;
 * returns what the paused page says. With `/` the title is over 1-1 once the tutorial has started and Continue starts 0-1 as a scene of
 * its own; with `/?level=0-1` the title is over 0-1 and Continue resumes in the same scene.
 */
async function continued(page: Page, path: string): Promise<ReturnType<typeof seen>> {
  await boot(page, path);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => {
    window.__PONCHO__!.pause(true);
    window.__PONCHO__!.teleport(376, 224);
    window.__PONCHO__!.step(1);
  });
  expect(await api(page, () => window.__PONCHO__!.savedRun())).toMatchObject({ level: '0-1', checkpoint: 0 });
  await page.reload();
  await page.waitForFunction(() => window.__PONCHO__ !== undefined && window.__PONCHO__.titleDrawn().shown);
  expect((await api(page, () => window.__PONCHO__!.titleDrawn())).menu.chosen).toBe('continue');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.level() === '0-1' && !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.phase() === 'playing');
  await stepsMore(page, 10);
  await api(page, () => window.__PONCHO__!.pause(true));
  return seen(page);
}

/** The record of a run resumed from 0-1's first ofrenda: from the saved state, and replaying to the page's state. */
function checkResumed(now: { record: string | null; hash: string; ticks: number }): void {
  const r = replayed(now.record);
  expect(r.record.header).toMatchObject({ start: 'resume', level: '0-1', lives: 7, hilos: '0'.repeat(50), resume: { checkpoint: 0, lives: 7, used: ['ofrenda:0-1-1'] } });
  expect(r.record.header.resume).not.toHaveProperty('level');
  expect(r.steps).toBe(now.ticks);
  expect(r.steps).toBeGreaterThan(22); // the flip in, and ten steps more
  expect(r.hashes.at(-1)).toBe(now.hash);
}

test('GDD-TEC-09 a run resumed by Continue is recorded from its saved state', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  checkResumed(await continued(page, '/?level=0-1')); // the title over 0-1: the scene resumes in place
});

test('GDD-TEC-09 Continue from the title over another level is recorded from its saved state', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  checkResumed(await continued(page, '/')); // the title over 1-1 once the tutorial has started: 0-1 is a scene of its own
});

test('GDD-TEC-09 the restart\'s flip is recorded', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await boot(page, '/?level=1-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await api(page, () => window.__PONCHO__!.pause(true));
  for (let i = 0; i < 6; i++) await api(page, () => window.__PONCHO__!.loseLife());
  // The last life, lost on the spikes at x 632; the press on the Siete vidas gastadas screen restarts the world at 1-1, a scene of its own.
  await api(page, () => window.__PONCHO__!.teleport(632, 224));
  await stepUntil(page, { phase: 'respawning' }, 30);
  await stepUntil(page, { phase: 'gameover' }, 60);
  await api(page, () => window.__PONCHO__!.step(61));
  await api(page, () => window.__PONCHO__!.step(1, { move: 0, jumpHeld: true }));
  await page.waitForFunction(() => window.__PONCHO__!.level() === '1-1' && window.__PONCHO__!.phase() === 'playing');
  await stepsMore(page, 10);
  await api(page, () => window.__PONCHO__!.pause(true));
  const now = await seen(page);
  const r = replayed(now.record);
  expect(r.record.header).toMatchObject({ start: 'restart', level: '1-1', lives: 7, resume: null });
  expect(r.steps).toBe(now.ticks);
  expect(r.hashes.at(-1)).toBe(now.hash);
});

test('GDD-TEC-09 the abilities unlocked by progress are in the header, and the record replays with them', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  // 2-4 cleared unlocks the glide in every level (GDD-PRG-01).
  const levels = { '2-4': { hilos: '', medal: null, bestSteps: null, cleared: true } };
  await page.addInitScript(
    ([key, text]) => localStorage.setItem(key!, text!),
    ['poncho-siete-vidas', JSON.stringify({ version: 1, settings: { master: 10, effects: 10, language: 'en' }, progress: { tutorialPlayed: true }, levels, run: null })],
  );
  await boot(page, '/?level=1-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await api(page, () => window.__PONCHO__!.pause(true));
  const now = await seen(page);
  const r = replayed(now.record);
  expect(r.record.header).toMatchObject({ start: 'start', level: '1-2', abilities: { glide: true } });
  expect(r.hashes.at(-1)).toBe(now.hash);
});

test('GDD-PRG-01 with 2-4 and 3-4 cleared the header has the glide and the wall cling, and the record replays with them', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  // 2-4 cleared unlocks the glide and 3-4 the wall cling, each in every level (GDD-PRG-01).
  const cleared = { hilos: '', medal: null, bestSteps: null, cleared: true };
  const levels = { '2-4': cleared, '3-4': cleared };
  await page.addInitScript(
    ([key, text]) => localStorage.setItem(key!, text!),
    ['poncho-siete-vidas', JSON.stringify({ version: 1, settings: { master: 10, effects: 10, language: 'en' }, progress: { tutorialPlayed: true }, levels, run: null })],
  );
  await boot(page, '/?level=1-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await api(page, () => window.__PONCHO__!.pause(true));
  const now = await seen(page);
  const r = replayed(now.record);
  expect(r.record.header).toMatchObject({ start: 'start', level: '1-2' });
  expect(r.record.header.abilities).toEqual({ glide: true, wallCling: true });
  expect(r.hashes.at(-1)).toBe(now.hash);
});

test('GDD-TEC-09 a clear of 2-4 and Quit to title in the same scene: the header keeps the abilities the level was built with', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  // A fresh save: 2-4 is built with no glide. Its clear unlocks the glide in the progress (GDD-PRG-01), but Quit to title on its results
  // menu starts the next run of 2-4 in this scene (`backToTitle`), on the level as built, so the new record's header has no glide.
  await boot(page, '/?level=2-4');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5 && window.__PONCHO__!.state().grounded);
  await api(page, () => window.__PONCHO__!.pause(true));
  await api(page, () => window.__PONCHO__!.setEstrella(2));
  expect(await phase3Hit(page)).toBe(3);
  await stepUntil(page, { phase: 'clear' }, 70);
  await api(page, () => window.__PONCHO__!.step(61));
  await waitForResults(page);
  await api(page, () => window.__PONCHO__!.pause(false));
  const row = await resultsRowCentre(page, 'quit');
  await page.mouse.click(row.x, row.y);
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.level() === '2-4');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.phase() === 'playing');
  await stepsMore(page, 20);
  await api(page, () => window.__PONCHO__!.pause(true));
  const now = await seen(page);
  const r = replayed(now.record);
  expect(r.record.header).toMatchObject({ start: 'start', level: '2-4' });
  expect(r.record.header.abilities).toEqual({});
  expect(r.hashes.at(-1)).toBe(now.hash);
});

// ---- A dev change spoils the record ----

/** A dev key or test hook that changes the run outside a step: where it is played, and how it is done. */
const CHANGERS: { name: string; path: string; change: (page: Page) => Promise<void> }[] = [
  { name: 'the L key', path: '/?level=sandbox', change: (page) => page.keyboard.down('l') },
  { name: 'the O key', path: '/?level=sandbox', change: (page) => page.keyboard.down('o') },
  { name: 'the V key', path: '/?level=sandbox', change: (page) => page.keyboard.down('v') },
  { name: 'the hook loseLife', path: '/?level=sandbox', change: (page) => api(page, () => window.__PONCHO__!.loseLife()) },
  { name: 'the hook activateOfrenda', path: '/?level=sandbox', change: (page) => api(page, () => window.__PONCHO__!.activateOfrenda('rec')) },
  { name: 'the hook setPower', path: '/?level=sandbox', change: (page) => api(page, () => window.__PONCHO__!.setPower('fuego')) },
  { name: 'the hook setFantasma', path: '/?level=sandbox', change: (page) => api(page, () => window.__PONCHO__!.setFantasma(300)) },
  { name: 'the hook teleport', path: '/?level=sandbox', change: (page) => api(page, () => window.__PONCHO__!.teleport(120, 224)) },
  { name: 'the hook setBoss', path: '/?level=1-4', change: (page) => api(page, () => window.__PONCHO__!.setBoss(1)) },
  { name: 'the hook setEstrella', path: '/?level=2-4', change: (page) => api(page, () => window.__PONCHO__!.setEstrella(1)) },
  { name: 'the hook setCatorce', path: '/?level=3-4', change: (page) => api(page, () => window.__PONCHO__!.setCatorce(0)) },
  { name: 'the hook setCart', path: '/?level=3-4', change: (page) => api(page, () => window.__PONCHO__!.setCart(0, 'rolling', 16)) },
];

for (const { name, path, change } of CHANGERS) {
  test(`GDD-TEC-09 a dev change to the run spoils the record: ${name}`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard test');
    await boot(page, path);
    await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
    expect(typeof (await api(page, () => window.__PONCHO__!.record()))).toBe('string');
    await change(page);
    await page.waitForFunction(() => window.__PONCHO__!.record() === null);
    await page.keyboard.up('l');
    await page.keyboard.up('o');
    await page.keyboard.up('v');
  });
}

test('GDD-TEC-09 a hook that changes nothing does not spoil', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await boot(page, '/?level=0-1'); // no boss here
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await api(page, () => window.__PONCHO__!.setBoss(1));
  await frames(page);
  expect(typeof (await api(page, () => window.__PONCHO__!.record()))).toBe('string');
});
