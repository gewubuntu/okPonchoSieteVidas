import { expect, test, type Page } from '@playwright/test';
import { textWidth } from '../src/ui/pixelFont';
import { boot, BUTTONS, flicks, nearHex, openGame, pixelsAt, seedSettings, start, stepUntil, tapAt } from './helpers';

// GDD-UI-05: the tutorial tips of 0-1. These open the game at "/", which plays 0-1. Things are timed in simulation steps (L-042):
// the game is paused with `pause(true)` and moved with `teleport` and `step`, except where the test is about real frames.
const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const frames = (page: Page, n = 2) => page.evaluate((k) => new Promise((r) => { let i = 0; const tick = () => (++i >= k ? r(null) : requestAnimationFrame(tick)); requestAnimationFrame(tick); }), n);
const tip = (page: Page) => api(page, () => window.__PONCHO__!.tip());

type Rect = { x: number; y: number; w: number; h: number };
const apart = (a: Rect, b: Rect) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

/** Pauses the simulation, puts Poncho on the floor at x and runs 13 steps, which is past a tip's fade in. */
async function standAt(page: Page, x: number): Promise<void> {
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await page.evaluate((px) => window.__PONCHO__!.teleport(px, 224), x);
  await page.evaluate(() => window.__PONCHO__!.step(13));
}

test('GDD-CTL-03 at Low Button opacity the tip outline round the touch buttons keeps its own alpha', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the desktop draws no touch buttons');
  // A save with Button opacity Low and the arrow buttons, as if set on the settings screen earlier (GDD-PRG-02).
  await seedSettings(page, { buttonOpacity: 'low', ...BUTTONS });
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1 && window.__PONCHO__!.touch().highlighted === 'move');
  const touch = await api(page, () => window.__PONCHO__!.touch());
  expect(touch.opacity).toBe('low'); // the buttons are drawn at half
  expect(touch.alphas.idleOutline).toBeCloseTo(0.175, 10);
  expect(touch.highlightAlpha).toBe(1); // the outline is not
});

test('GDD-CTL-03 the tip outline on the button layer is written again only when it changes', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the desktop draws no touch buttons');
  await seedSettings(page, BUTTONS); // outlined from the start
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1 && window.__PONCHO__!.touch().highlighted === 'move');
  // Paused, the tip's pulse stands still, so the outline's markup is the same on every frame: the element stays the one drawn first.
  await api(page, () => window.__PONCHO__!.pause(true));
  await frames(page, 3);
  expect(await api(page, () => document.querySelectorAll('svg.touch-buttons [data-layer="tip"] > [data-tip]').length)).toBe(1);
  await api(page, () => document.querySelector('svg.touch-buttons [data-tip]')!.setAttribute('data-seen', ''));
  await frames(page, 4);
  expect(await api(page, () => document.querySelector('svg.touch-buttons [data-tip]')!.hasAttribute('data-seen'))).toBe(true);
});

test('GDD-UI-05 the first tip shows at the start in the words of the device', async ({ page, isMobile }) => {
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1);
  const shown = await tip(page);
  expect(shown).toMatchObject({ index: 0, button: 'move', highlight: null });
  if (isMobile) {
    expect(shown).toMatchObject({ text: 'Slide left or right to run', device: 'touch' }); // the slide stick's words: it is the default (GDD-CTL-03)
  } else {
    expect(shown).toMatchObject({ text: 'Arrows or A/D to run', device: 'keyboard' });
    expect((await api(page, () => window.__PONCHO__!.touch())).highlighted).toBeNull(); // no touch buttons on a desktop
    // A mouse click is no touch: the words stay the keyboard's.
    await tapAt(page, 240, 60, false);
    await frames(page, 4);
    expect(await tip(page)).toMatchObject({ text: 'Arrows or A/D to run', device: 'keyboard' });
  }
});

test('GDD-UI-05 with the arrow buttons, the running tip says "Hold left or right to run" and outlines them', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the desktop draws no touch buttons');
  await seedSettings(page, BUTTONS); // picked on the Movement row (GDD-UI-02)
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1);
  expect(await tip(page)).toMatchObject({ index: 0, text: 'Hold left or right to run', device: 'touch', button: 'move' });
  expect((await api(page, () => window.__PONCHO__!.touch())).highlighted).toBe('move');
});

test('GDD-UI-05 with the slide stick learned, the running tip outlines it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the slide stick is a touch control');
  await seedSettings(page, { stickTaught: true }); // learned (GDD-CTL-03), so no demonstration plays: the outline is there
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1);
  expect(await tip(page)).toMatchObject({ index: 0, text: 'Slide left or right to run', device: 'touch', button: 'move' });
  expect((await api(page, () => window.__PONCHO__!.touch())).highlighted).toBe('move');
});

test('GDD-UI-05 with the slide stick not learned, the running tip has no outline while the demonstration plays', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the slide stick is a touch control');
  await start(page, isMobile); // 0-1, whose first tip outlines the move control
  // The tip and the touch buttons read on one frame (L-033).
  const shown = await page.waitForFunction(() => {
    const tipNow = window.__PONCHO__!.tip();
    const t = window.__PONCHO__!.touch();
    return tipNow.alpha === 1 && t.demo !== null ? { text: tipNow.text, device: tipNow.device, button: tipNow.button, highlighted: t.highlighted, highlightAlpha: t.highlightAlpha } : null;
  });
  expect(await shown.jsonValue()).toEqual({ text: 'Slide left or right to run', device: 'touch', button: 'move', highlighted: null, highlightAlpha: 0 });
  // Two short pushes, the demonstration coming back after each lift: the outline never flashes in between (L-033).
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  const track = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((b) => b.id === 'stick')!;
  const down = { x: box.x + 150 * k, y: box.y + (track.y + track.h / 2) * k };
  const seen = await flicks(page, down, { x: down.x + 24, y: down.y }, [6, 6]);
  expect(seen.filter((f) => f.stick !== 0).length).toBeGreaterThan(0);
  expect(seen.filter((f) => f.highlighted !== null)).toEqual([]);
});

test('GDD-UI-05 a key press switches the words to the keyboard', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a phone starts on touch');
  await seedSettings(page, BUTTONS); // outlined from the start, so the key has an outline to end
  await start(page, true);
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1 && window.__PONCHO__!.touch().highlighted === 'move');
  expect((await tip(page)).device).toBe('touch');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.tip().device === 'keyboard' && window.__PONCHO__!.tip().text === 'Arrows or A/D to run');
  // The touch buttons are outlined only while touch is the device used last.
  await page.waitForFunction(() => window.__PONCHO__!.touch().highlighted === null);
});

test('GDD-UI-05 the wall tip and its outline', async ({ page }) => {
  await boot(page, '/');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await standAt(page, 150);
  expect(await tip(page)).toMatchObject({ index: 1, alpha: 1, highlight: { x: 174, y: 190, w: 36, h: 36 }, button: 'jump' });
  expect((await tip(page)).box.y).toBe(26);
  // The outline is halfway through its 48-step pulse every 12 steps in: it has grown 2 px * (1 - cos(2 pi steps / 48)) / 2, and the page's steps are the pulse's.
  const { grow } = await tip(page);
  const steps = await api(page, () => window.__PONCHO__!.ticks());
  expect(grow).toBeCloseTo(1 - Math.cos((2 * Math.PI * steps) / 48), 6);
});

test('GDD-UI-05 the Alacrán tip goes for good once it is defeated', async ({ page }) => {
  await boot(page, '/?level=0-1'); // by its address, so quitting to the title brings 0-1 back, not 1-1 (GDD-UI-02)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  // Drop onto the first Alacrán from above until it is defeated (the stomp).
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    for (let i = 0; i < 40 && d.enemies()[0]!.alive; i++) {
      if (i % 12 === 0) d.teleport(d.enemies()[0]!.x + 3, 200);
      d.step(1);
    }
  });
  expect(await api(page, () => window.__PONCHO__!.enemies()[0]!.alive)).toBe(false);
  await page.evaluate(() => window.__PONCHO__!.teleport(470, 224));
  await page.evaluate(() => window.__PONCHO__!.step(20));
  expect(await tip(page)).toMatchObject({ index: null, alpha: 0 });
  expect((await api(page, () => window.__PONCHO__!.tipsDone()))[4]).toBe(true);
  // A lost life, in the first 3-tile gap: the Alacrán is alive again, and the tip stays gone.
  await page.evaluate(() => window.__PONCHO__!.teleport(872, 230));
  await stepUntil(page, { phase: 'respawning' }, 100);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('respawning');
  await page.evaluate(() => window.__PONCHO__!.step(48));
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('playing');
  expect(await api(page, () => window.__PONCHO__!.enemies()[0]!.alive)).toBe(true);
  await page.evaluate(() => window.__PONCHO__!.teleport(470, 224));
  await page.evaluate(() => window.__PONCHO__!.step(20));
  expect(await tip(page)).toMatchObject({ index: null, alpha: 0 });
  // Quit to the title with a tip showing, and start again: a fresh run, no tip left over on the title, and the tip is back in the pen.
  await page.evaluate(() => window.__PONCHO__!.teleport(150, 224));
  await page.evaluate(() => window.__PONCHO__!.step(13));
  expect(await tip(page)).toMatchObject({ index: 1, alpha: 1 });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  for (const want of ['settings', 'quit'] as const) {
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction((w) => window.__PONCHO__!.pauseDrawn().menu.chosen === w, want);
  }
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().shown);
  expect((await api(page, () => window.__PONCHO__!.tipsDone())).some(Boolean)).toBe(false);
  await frames(page, 3);
  expect(await tip(page)).toMatchObject({ index: null, alpha: 0 });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
  await page.evaluate(() => window.__PONCHO__!.teleport(470, 224));
  await page.evaluate(() => window.__PONCHO__!.step(13));
  expect(await tip(page)).toMatchObject({ index: 4, alpha: 1 });
});

test('GDD-UI-05 the tip fades while the game runs', async ({ page }) => {
  await boot(page, '/');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  // Real frames, nothing paused (L-021): from tip 1's stretch to tip 3's, on the floor between the two gaps. The teleport and the
  // sampling are one task, so the first frame sampled is the first after the teleport. Each sample is the steps run so far and the tip's
  // opacity as drawn, so what is checked is how the picture follows the steps (a frame takes up to 5 of them), not how many frames come.
  const samples = await page.evaluate(async () => {
    const d = window.__PONCHO__!;
    d.teleport(290, 224);
    const seen: { ticks: number; alpha: number }[] = [];
    for (let i = 0; i < 200 && seen.at(-1)?.alpha !== 1; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      const t = d.tip();
      if (t.index === 2) seen.push({ ticks: d.ticks(), alpha: t.alpha });
    }
    return seen;
  });
  expect(samples.length).toBeGreaterThanOrEqual(3); // 12 steps of fade, at most 5 a frame
  expect(samples[0]!.alpha).toBeLessThan(1);
  expect(samples.at(-1)!.alpha).toBe(1);
  // The fade is 1/12 a step from the step the tip became the one shown: every sample's opacity is the steps since then over 12, up to 1.
  const began = samples[0]!.ticks - samples[0]!.alpha * 12;
  for (const s of samples) expect(s.alpha, JSON.stringify(s)).toBeCloseTo(Math.min(1, (s.ticks - began) / 12), 6);
  expect(new Set(samples.map((s) => s.alpha)).size).toBeGreaterThanOrEqual(3);
});

test('GDD-UI-05 the tutorial draws no placeholder lines and the sandbox does', async ({ page }) => {
  await openGame(page, '/');
  expect(await api(page, () => window.__PONCHO__!.placeholderLines())).toBe(false);
  await openGame(page);
  expect(await api(page, () => window.__PONCHO__!.placeholderLines())).toBe(true);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 30);
  expect(await tip(page)).toMatchObject({ index: null, alpha: 0 });
});

test('GDD-UI-05 the tip box sits under the HUD and clear of the pause button', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await start(page, true);
  await standAt(page, 150);
  const { box, index } = await tip(page);
  expect(index).toBe(1);
  const touch = await api(page, () => window.__PONCHO__!.touch());
  const pause = touch.buttons.find((b) => b.id === 'pause')!;
  expect(apart(box, pause)).toBe(true);
  // The hilo counter: the 12 px spool left of its text, from y 7 12 px down; the lives' sprites span x 6 to 101, y 5.5 to 18.5 (GDD-ART-07).
  const counter = await api(page, () => window.__PONCHO__!.hudHilos());
  expect(apart(box, { x: counter.iconX - 6, y: 7, w: counter.right - counter.iconX + 6, h: 12 })).toBe(true);
  expect(apart(box, { x: 6, y: 5.5, w: 95, h: 13 })).toBe(true);
  expect(box.y).toBeGreaterThanOrEqual(26);
});

/** The box of a tip `lines` lines tall whose widest line is `line` (GDD-ART-07): 8 px past the text each side, 4 px above and below its capitals, 12 px a line. */
const plate = (line: string, lines: number) => ({ x: 240 - textWidth(line) / 2 - 8, y: 26, w: textWidth(line) + 16, h: 16 + 12 * (lines - 1) });

test('GDD-ART-07 the tip is a dark plate with a red strip at each end, and its highlight cream', async ({ page, isMobile }) => {
  await start(page, isMobile); // by a tap on a phone, so the words are the device's (GDD-UI-05)
  await standAt(page, 150);
  await frames(page);
  const shown = await tip(page);
  const words = isMobile ? 'Tap the jump button. Hold it to jump higher' : 'Space to jump. Hold it to jump higher';
  expect(shown.text).toBe(words);
  expect(shown.box).toEqual(plate(words, 1));
  const { x, w } = shown.box;
  // The strips, 4 px wide inside the ends, at their middles; the night between a strip and the text, and above the capitals.
  const [left, right, night, above] = await pixelsAt(page, [{ x: x + 2, y: 34 }, { x: x + w - 2, y: 34 }, { x: x + 6.5, y: 34 }, { x: 240, y: 28 }]);
  for (const c of [left, right]) expect(nearHex(c!, '#D23F42', 8), JSON.stringify(c)).toBe(true);
  // Opaque at the fade's end: the night itself, nothing of the sky through it.
  for (const c of [night, above]) expect(nearHex(c!, '#1D1428', 8), JSON.stringify(c)).toBe(true);
  // The arrow over the outline, its tip 6 px above it and both moved by the pulse: cream, 4 px above its tip, where it is 4 px wide.
  const arrow = { x: shown.highlight!.x + shown.highlight!.w / 2, y: shown.highlight!.y - 2 * shown.grow - 6 - 4 };
  const [head] = await pixelsAt(page, [arrow]);
  expect(nearHex(head!, '#F1F3E3', 8), JSON.stringify(head)).toBe(true);
  if (!isMobile) {
    // The ink lines 1 px wide, too thin to sample on the phone (L-017): outside each strip, the box's edge, and between strip and night.
    const lines = await pixelsAt(page, [{ x: x - 0.5, y: 34 }, { x: x + 4.5, y: 34 }, { x: x + w - 4.5, y: 34 }, { x: x + w + 0.5, y: 34 }, { x: 240, y: 26.5 }]);
    for (const c of lines) expect(nearHex(c, '#070509', 8), JSON.stringify(c)).toBe(true);
  }
});

test('GDD-ART-07 a two-line tip has a plate 28 px tall', async ({ page }) => {
  await boot(page, '/');
  await standAt(page, 360);
  const shown = await tip(page);
  expect(shown).toMatchObject({ index: 3, alpha: 1, text: 'Ofrendas are checkpoints. The first touch gives back a life' });
  // The lines as even as they come: "The" stays on the first (GDD-UI-05).
  expect(shown.box).toEqual(plate('Ofrendas are checkpoints. The', 2));
});

test('GDD-UI-05 a gamepad button switches the words to the pad', async ({ page }) => {
  await page.addInitScript(() => {
    const pad = { id: 'fake', index: 0, connected: true, mapping: 'standard', timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes: [0, 0, 0, 0] };
    window.__pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad], configurable: true });
  });
  await boot(page, '/');
  await standAt(page, 150);
  await page.waitForFunction(() => window.__PONCHO__!.tip().text === 'Space to jump. Hold it to jump higher');
  await page.evaluate(() => {
    window.__pad!.buttons[4]!.pressed = true; // a shoulder button: any button counts
  });
  await page.waitForFunction(() => window.__PONCHO__!.tip().device === 'pad' && window.__PONCHO__!.tip().text === 'Bottom button to jump. Hold it to jump higher');
});
