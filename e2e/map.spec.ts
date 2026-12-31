import { expect, test, type Page } from '@playwright/test';
import { WORLD_MAP } from '../src/config/tuning';
import { layoutStops, pennantX } from '../src/ui/mapLayout';
import { mapToTitle, onMap, openGame, openMap, seedMapSave, tapAt, twoFrames, walkTo } from './helpers';

// GDD-UI-07: the world map in the real game. What is open and what a press does is unit-tested (`src/levels/worldMap.test.ts`), the places and
// the walk too; these check that keys, touch, mouse and the save reach them, and that what is picked plays. The replays' own rules are in
// `e2e/replay.spec.ts`, the gamepad in `e2e/gamepad.spec.ts`, presses shorter than a frame in `e2e/subframe.spec.ts`.
const map = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const state = (page: Page) => map(page, () => window.__PONCHO_MAP__!.state());
const standsAt = (page: Page, id: string) => page.waitForFunction((want) => window.__PONCHO_MAP__!.state().at === want && !window.__PONCHO_MAP__!.moving().walking && window.__PONCHO_MAP__!.moving().stageX === 0, id);
const plays = (page: Page, id: string) => page.waitForFunction((want) => window.__PONCHO__?.level() === want && !window.__PONCHO__.titleDrawn().shown && window.__PONCHO__.ticks() > 2, id);
/** The highest point Poncho reaches over the next `n` steps. */
const topOver = (page: Page, n: number) =>
  page.evaluate(
    (count) =>
      new Promise<number>((done) => {
        const from = window.__PONCHO__!.ticks();
        let top = Infinity;
        const look = () => {
          top = Math.min(top, window.__PONCHO__!.state().y);
          if (window.__PONCHO__!.ticks() >= from + count) done(top);
          else requestAnimationFrame(look);
        };
        look();
      }),
    n,
  );
const middleOf = (plate: { x: number; y: number; w: number; h: number }) => ({ x: plate.x + plate.w / 2, y: plate.y + plate.h / 2 });
const press = async (page: Page, isMobile: boolean, at: { x: number; y: number }) => {
  await tapAt(page, at.x, at.y, isMobile);
  await twoFrames(page);
};
const onStop = (world: number, id: string) => {
  const s = layoutStops(world).find((one) => one.id === id)!;
  return { x: s.stand, y: s.top };
};
const onPennant = (world: number) => ({ x: pennantX(world) + WORLD_MAP.pennant.w / 2, y: WORLD_MAP.pennant.top + 6 });

test('GDD-UI-07 the map opens where the current game stands, with its lives, and Enter plays it, the press held', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await seedMapSave(page, 'middle');
  const errors = await openGame(page, '/');
  await openMap(page, false);
  expect(await state(page)).toEqual({ at: '2-2', world: 2, open: ['0-1', '1-1', '1-2', '1-3', '1-4', '2-1', '2-2'], worlds: [1, 2], game: '2-2' });
  expect(await map(page, () => window.__PONCHO_MAP__!.panel())).toMatchObject({ lives: 5, play: 'Play', back: 'Back', prompt: null });
  expect(await map(page, () => window.__PONCHO_MAP__!.stage())).toMatchObject({ world: 2, flag: '2-2' });
  await page.keyboard.down('Space');
  await plays(page, '2-2');
  await page.keyboard.down('Space'); // an auto-repeat
  const { y } = await page.evaluate(() => window.__PONCHO__!.state());
  expect(await topOver(page, 40)).toBe(y); // no jump
  await page.keyboard.up('Space');
  expect(await page.evaluate(() => window.__PONCHO__!.lives())).toBe(5);
  expect(await page.evaluate(() => window.__PONCHO_MAP__)).toBeUndefined();
  expect(errors).toEqual([]);
});

test('GDD-UI-07 the arrows walk Poncho from stop to stop, on into the world before and no further than what is open', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await seedMapSave(page, 'middle');
  await openGame(page, '/');
  await openMap(page, false);
  const stops = layoutStops(1);
  const from = await map(page, () => window.__PONCHO_MAP__!.poncho());
  expect(from).toMatchObject({ x: stops[1]!.stand, y: stops[1]!.top, shown: true });
  // 2-3 is locked: Right does nothing.
  await page.keyboard.press('ArrowRight');
  await twoFrames(page);
  expect(await state(page)).toMatchObject({ at: '2-2' });
  // One stop left: every frame of the walk, from the press on, is between the two, turned left, and some of them are over both (the hop).
  const way = await page.evaluate(
    () =>
      new Promise<{ x: number; y: number; left: boolean }[]>((done) => {
        const seen: { x: number; y: number; left: boolean }[] = [];
        const look = () => {
          const { x, y, left } = window.__PONCHO_MAP__!.poncho();
          if (window.__PONCHO_MAP__!.moving().walking) seen.push({ x, y, left });
          else if (seen.length > 0) return done(seen);
          requestAnimationFrame(look);
        };
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft', keyCode: 37, bubbles: true }));
        requestAnimationFrame(look);
      }),
  );
  for (const p of way) {
    expect(p.left).toBe(true);
    expect(p.x).toBeGreaterThanOrEqual(stops[0]!.stand);
    expect(p.x).toBeLessThanOrEqual(stops[1]!.stand);
  }
  await standsAt(page, '2-1');
  expect(await map(page, () => window.__PONCHO_MAP__!.poncho())).toMatchObject({ x: stops[0]!.stand, y: stops[0]!.top });
  expect((await map(page, () => window.__PONCHO_MAP__!.panel())).play).toBe('Replay');
  // Past the world's first stop: the last one of the world before.
  await walkTo(page, '1-4', 'ArrowLeft');
  expect(await map(page, () => ({ world: window.__PONCHO_MAP__!.header().world, stage: window.__PONCHO_MAP__!.stage().world, hilos: window.__PONCHO_MAP__!.panel().hilos }))).toEqual({ world: 'Desierto', stage: 1, hilos: null });
  // Down is the next open world, the stop the game stands at; the Sierra is locked, so Down again does nothing.
  await page.keyboard.press('ArrowDown');
  await standsAt(page, '2-2');
  await page.keyboard.press('ArrowDown');
  await twoFrames(page);
  expect(await state(page)).toMatchObject({ at: '2-2', world: 2 });
  await page.keyboard.press('ArrowUp');
  await twoFrames(page);
  expect((await state(page)).world).toBe(1);
});

test('GDD-UI-07 a tap or a click on a stop, a pennant and Play', async ({ page, isMobile }) => {
  await seedMapSave(page, 'middle');
  const errors = await openGame(page, '/');
  await openMap(page, isMobile);
  // Locked: the Sierra's pennant and 2-3.
  await press(page, isMobile, onPennant(2));
  await press(page, isMobile, onStop(1, '2-3'));
  expect(await state(page)).toMatchObject({ at: '2-2', world: 2 });
  await press(page, isMobile, onPennant(0));
  await standsAt(page, '0-1');
  await press(page, isMobile, onStop(0, '1-3'));
  await standsAt(page, '1-3');
  // Play's plate plays the stop he stands at.
  await press(page, isMobile, middleOf(WORLD_MAP.play));
  await plays(page, '1-3');
  expect(await page.evaluate(() => window.__PONCHO__!.lives())).toBe(7);
  expect(errors).toEqual([]);
});

// Split from the test above so each stays well inside the 30 s limit on a slow runner (L-118).
test('GDD-UI-07 a tap or a click on Back leads to the title and starts nothing there', async ({ page, isMobile }) => {
  await seedMapSave(page, 'middle');
  const errors = await openGame(page, '/');
  await openMap(page, isMobile);
  await press(page, isMobile, middleOf(WORLD_MAP.back));
  await page.waitForFunction(() => window.__PONCHO_MAP__ === undefined && window.__PONCHO__?.titleDrawn().shown === true);
  await twoFrames(page);
  expect(await page.evaluate(() => ({ shown: window.__PONCHO__!.titleDrawn().shown, level: window.__PONCHO__!.level(), ticks: window.__PONCHO__!.ticks() }))).toEqual({ shown: true, level: '2-2', ticks: 0 });
  expect(errors).toEqual([]);
});

test('GDD-UI-07 upright the panel gives way to the prompt and nothing can be picked until the phone is sideways again', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedMapSave(page, 'middle');
  await openGame(page, '/');
  await openMap(page, true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => window.__PONCHO_MAP__!.panel().prompt === 'Turn your device sideways' && document.querySelector('canvas')!.getBoundingClientRect().width === 390);
  expect(await map(page, () => window.__PONCHO_MAP__!.panel())).toMatchObject({ name: null, play: null, back: null, lives: null });
  await press(page, true, onStop(1, '2-1'));
  await press(page, true, middleOf(WORLD_MAP.play));
  await page.keyboard.press('Escape');
  await twoFrames(page);
  expect(await page.evaluate(() => window.__PONCHO_MAP__?.state().at)).toBe('2-2');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => window.__PONCHO_MAP__!.panel().prompt === null && document.querySelector('canvas')!.getBoundingClientRect().width > 600);
  await press(page, true, onStop(1, '2-1'));
  await standsAt(page, '2-1');
});

test('GDD-UI-07, GDD-UI-03 with reduced motion Poncho and the worlds change place at once', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedMapSave(page, 'middle');
  await openGame(page, '/');
  await openMap(page, false);
  /** What each of the ten frames from a press on shows. */
  const framesFrom = (keyCode: number) =>
    page.evaluate(
      (code) =>
        new Promise<{ x: number; stageX: number; world: number }[]>((done) => {
          const out: { x: number; stageX: number; world: number }[] = [];
          window.dispatchEvent(new KeyboardEvent('keydown', { keyCode: code, bubbles: true }));
          const look = () => {
            out.push({ x: window.__PONCHO_MAP__!.poncho().x, stageX: window.__PONCHO_MAP__!.moving().stageX, world: window.__PONCHO_MAP__!.stage().world });
            if (out.length >= 10) done(out);
            else requestAnimationFrame(look);
          };
          requestAnimationFrame(look);
        }),
      keyCode,
    );
  // Left, a walk to the stop before: he is at one of the two on every frame, never between, and at the new one at the end.
  const [to, from] = layoutStops(1);
  const walk = await framesFrom(37);
  for (const s of walk) expect([from!.stand, to!.stand]).toContain(s.x);
  expect(walk.at(-1)).toMatchObject({ world: 2, x: to!.stand });
  // Up, the world before: never half in.
  const change = await framesFrom(38);
  for (const s of change) expect(s.stageX).toBe(0);
  expect(change.at(-1)).toMatchObject({ world: 1, x: layoutStops(0)[0]!.stand });
});

test('GDD-UI-07 what is played shows on the map the next time, and a new game opens on 0-1', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await openGame(page, '/');
  await openMap(page, false);
  expect(await state(page)).toMatchObject({ at: '0-1', open: ['0-1'], worlds: [1], game: '0-1' });
  expect(await map(page, () => window.__PONCHO_MAP__!.panel())).toMatchObject({ name: '0-1  Tutorial', hilos: '0/50', time: '-:--', medal: null, play: 'Play' });
  await page.keyboard.press('Enter');
  await plays(page, '0-1');
  // His first three hilos and the exit: cleared, so 1-1 is open and the game stands there.
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.teleport(1400, 224);
    for (let i = 0; i < 40 && d.phase() !== 'clear'; i++) d.step(1);
    d.step(61);
    d.pause(false);
  });
  await page.waitForFunction(() => window.__PONCHO__!.clearDrawn().menu.shown);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.clearDrawn().menu.chosen === 'map');
  await page.keyboard.press('Enter');
  await onMap(page);
  expect(await state(page)).toMatchObject({ at: '1-1', open: ['0-1', '1-1'], game: '1-1' });
  await walkTo(page, '0-1', 'ArrowLeft');
  const card = await map(page, () => window.__PONCHO_MAP__!.panel());
  expect(card.play).toBe('Replay');
  expect(card.medal).not.toBeNull();
  expect(card.time).toMatch(/^0:\d\d$/);
  expect((await map(page, () => window.__PONCHO_MAP__!.stage())).stops[0]).toMatchObject({ id: '0-1', open: true, medal: 'bronze' });
  await mapToTitle(page);
});
