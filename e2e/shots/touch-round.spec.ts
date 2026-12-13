// Screenshots of the round touch buttons on the bars (GDD-CTL-03, "The second step") for visual review. Run with `npm run shots`; images land in
// shots/ (not committed). Phone only, every screen reached by taps (L-045), each shot taken after asserting the state it is named for (L-016).
import { expect, test, type CDPSession, type Page, type TestInfo } from '@playwright/test';
import { start } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: only lets the frame render before the picture; every state it shows is asserted before the call, in steps
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};

const touch = (page: Page) => page.evaluate(() => window.__PONCHO__!.touch());
/** A tap at a point in game px. */
const tap = async (page: Page, x: number, y: number) => {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await page.touchscreen.tap(box.x + x * k, box.y + y * k);
};
/** A touch button's place on the page, in CSS px: `fx` and `fy` are the shares of its box from its top left corner. */
const buttonPoint = async (page: Page, id: string, fx = 0.5, fy = 0.5) => {
  const b = (await touch(page)).buttons.find((x) => x.id === id)!;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  return { x: box.x + (b.x + b.w * fx) * k, y: box.y + (b.y + b.h * fy) * k };
};
const tapButton = async (page: Page, id: string) => {
  const b = (await touch(page)).buttons.find((x) => x.id === id)!;
  await tap(page, b.x + b.w / 2, b.y + b.h / 2);
};
/** A finger held down by the browser's own touch events, so it stays across frames (L-032). */
const fingerDown = (cdp: CDPSession, points: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
const fingerUp = (cdp: CDPSession) => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

/** Starts 0-1 the phone's way and waits for Poncho to stand on the ground. */
async function startLevel(page: Page): Promise<void> {
  await start(page, true, '/');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
}
/** Holds the right button until Poncho is 48 game px (three columns) on, lifts, and waits until he stands still on the ground. */
async function walkIn(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const x0 = (await page.evaluate(() => window.__PONCHO__!.state().x));
  await fingerDown(cdp, [{ ...(await buttonPoint(page, 'right')), id: 1 }]);
  await page.waitForFunction((x) => window.__PONCHO__!.state().x > x + 48, x0);
  await fingerUp(cdp);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx === 0 && window.__PONCHO__!.state().grounded && window.__PONCHO__!.touch().pressed.length === 0);
}
/** From play: the pause button, the pause menu's Settings row. */
async function openSettings(page: Page): Promise<void> {
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  const row = (await page.evaluate(() => window.__PONCHO__!.pauseMenu())).find((r) => r.item === 'settings')!;
  await tap(page, row.x + row.w / 2, row.y + row.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
}
/** On the settings screen: a tap on a half of a row. */
async function tapRow(page: Page, item: string, side: 'left' | 'right'): Promise<void> {
  const r = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((x) => x.item === item)!;
  await tap(page, r.x + r.w * (side === 'left' ? 0.25 : 0.75), r.y + r.h / 2);
}
/** On the settings screen: the down arrow until Back is the chosen row, then Back, and the pause button to resume. */
async function backToPlay(page: Page): Promise<void> {
  for (let i = 0; i < 6 && (await page.evaluate(() => window.__PONCHO__!.settingsDrawn().chosen)) !== 'back'; i++) {
    const before = await page.evaluate(() => window.__PONCHO__!.settingsDrawn().chosen);
    const down = (await page.evaluate(() => window.__PONCHO__!.settingsScroll())).arrows.find((a) => a.dir === 'below')!;
    await tap(page, down.tap.x + down.tap.w / 2, down.tap.y + down.tap.h / 2);
    await page.waitForFunction((c) => window.__PONCHO__!.settingsDrawn().chosen !== c, before);
  }
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'back');
  const back = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((x) => x.item === 'back')!;
  await tap(page, back.x + back.w / 2, back.y + back.h / 2);
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
}

test('GDD-CTL-03 touch round: 1 the start of 0-1, the first tip round the move pair', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await startLevel(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().highlighted === 'move');
  const t = await touch(page);
  expect(t.drawn).toEqual(['left', 'right', 'claw', 'jump', 'pause']);
  expect(await page.evaluate(() => window.__PONCHO__!.state().grounded)).toBe(true);
  await shot(page, info, 'touch-round-1-start');
});

test('GDD-CTL-03 touch round: 2 a finger held on Jump, Poncho in the air', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await startLevel(page);
  await walkIn(page);
  const cdp = await page.context().newCDPSession(page);
  await fingerDown(cdp, [{ ...(await buttonPoint(page, 'jump')), id: 2 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().pressed.includes('jump') && !window.__PONCHO__!.state().grounded);
  await page.evaluate(() => window.__PONCHO__!.pause(true)); // held in the air for the picture
  expect((await touch(page)).pressed).toContain('jump');
  expect(await page.evaluate(() => window.__PONCHO__!.state().grounded)).toBe(false);
  await shot(page, info, 'touch-round-2-jump-held');
  await fingerUp(cdp);
});

test('GDD-CTL-03 touch round: 3 in Fuego, the Fuego button drawn', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await startLevel(page);
  await walkIn(page);
  // The power is set by the debug hook, as the Fuego shots do: the chile is a piñata's second prize, far from the start of 0-1 (and no count shows).
  await page.evaluate(() => window.__PONCHO__!.setPower('fuego'));
  await page.waitForFunction(() => window.__PONCHO__!.touch().drawn.includes('fuego'));
  expect((await touch(page)).drawn).toEqual(['left', 'right', 'claw', 'fuego', 'jump', 'pause']);
  await shot(page, info, 'touch-round-3-fuego');
});

/**
 * The slide stick's rest box centre and the picture on the page, read before anything timed: `at(gx, css)` is the finger's place for game x `gx` slid
 * `css` CSS px right of it, on the stick's row (a slide is CSS px, as `TOUCH_STICK` is, GDD-CTL-03 "Slide stick").
 */
async function stickPlaces(page: Page) {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  const track = (await touch(page)).buttons.find((x) => x.id === 'stick')!;
  const row = track.y + track.h / 2;
  return { box, k, rest: track.x + track.w / 2, at: (gx: number, css = 0) => ({ x: box.x + gx * k + css, y: box.y + row * k }) };
}
/** A finger goes to a point (CSS px): `touchMove` lists every finger down after the event. */
const fingerMove = (cdp: CDPSession, points: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points });
/** The slide stick's drawing (rail, ring and chevrons): its centre in game px and what the game reads, in one frame (L-033), once the stick reads `want` (within 0.005). */
const stickDrawnAt = async (page: Page, want: number) => {
  const read = await page.waitForFunction((w) => {
    const t = window.__PONCHO__!.touch();
    const body = t.drawnBoxes.find((b) => b.id === 'stick')!;
    return Math.abs(t.stick - w) < 0.005 ? { centre: body.x + body.w / 2, stick: t.stick } : null;
  }, want);
  return (await read.jsonValue())!;
};
/** The Movement row at Stick (and the Layout row at `layout`) by taps on the settings rows, then back to play. */
async function stickByTaps(page: Page, layout: 'standard' | 'mirrored'): Promise<void> {
  await startLevel(page);
  await openSettings(page);
  if (layout === 'mirrored') {
    await tapRow(page, 'layout', 'right');
    await page.waitForFunction(() => window.__PONCHO__!.touch().layout === 'mirrored');
  }
  await tapRow(page, 'movement', 'right');
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await backToPlay(page);
  expect((await touch(page)).drawn).toEqual(['stick', 'claw', 'jump', 'pause']);
}

test('GDD-CTL-03 touch round: 4 the slide stick held under the thumb, steering left', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await stickByTaps(page, 'standard');
  const cdp = await page.context().newCDPSession(page);
  const g = await stickPlaces(page);
  await fingerDown(cdp, [{ ...g.at(150), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await fingerMove(cdp, [{ ...g.at(150, -34), id: 1 }]); // 34 CSS px left: half speed
  const seen = await stickDrawnAt(page, -0.5);
  expect(seen.centre).toBeCloseTo(150, 0); // the rail under where the finger landed
  expect(seen.stick).toBeCloseTo(-0.5, 2);
  await shot(page, info, 'touch-round-4-stick');
  await fingerUp(cdp);
});

test("GDD-CTL-03 touch round: 4b the slide stick held on the bar, landed and slid to the page's edge", async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await stickByTaps(page, 'standard');
  const cdp = await page.context().newCDPSession(page);
  const g = await stickPlaces(page);
  expect(g.box.x).toBeGreaterThan(40); // a bar left of the picture: CSS 40 is on it
  const landing = (40 - g.box.x) / g.k;
  await fingerDown(cdp, [{ x: 40, y: g.at(0).y, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await fingerMove(cdp, [{ x: 4, y: g.at(0).y, id: 1 }]); // 36 CSS px outward, 4 from the page's edge: full speed (40 from the edge, so full at 36)
  const seen = await stickDrawnAt(page, -1);
  expect(seen.centre).toBeCloseTo(landing, 0); // the rail's centre is the landing, on the bar, not held back from the edge
  expect(seen.stick).toBeCloseTo(-1, 3);
  await shot(page, info, 'touch-round-4b-stick-edge');
  await fingerUp(cdp);
});

test('GDD-CTL-03 touch round: 4c the slide stick past full speed, its centre following', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await stickByTaps(page, 'standard');
  const cdp = await page.context().newCDPSession(page);
  const g = await stickPlaces(page);
  await fingerDown(cdp, [{ ...g.at(150), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await fingerMove(cdp, [{ ...g.at(150, 100), id: 1 }]); // the centre follows on the event itself, so the first frame that reads full speed has it moved
  const seen = await stickDrawnAt(page, 1);
  expect(seen.centre).toBeCloseTo(150 + 40 / g.k, 0); // 100 CSS px slid, the centre 60 behind the finger: 40 CSS px right of the landing
  expect(seen.stick).toBe(1);
  await shot(page, info, 'touch-round-4c-stick-follow');
  await fingerUp(cdp);
});

test('GDD-CTL-03 touch round: 5 the mirrored layout in play', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await startLevel(page);
  await openSettings(page);
  await tapRow(page, 'layout', 'right');
  await page.waitForFunction(() => window.__PONCHO__!.touch().layout === 'mirrored');
  await backToPlay(page);
  const t = await touch(page);
  expect(t.layout).toBe('mirrored');
  expect(t.drawn).toEqual(['left', 'right', 'claw', 'jump', 'pause']);
  await shot(page, info, 'touch-round-5-mirrored');
});

test('GDD-CTL-03 touch round: 6 the pause menu, the pause button drawn alone', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await startLevel(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  expect((await touch(page)).drawn).toEqual(['pause']);
  await shot(page, info, 'touch-round-6-pause');
});

test('GDD-CTL-03 touch round: 6 the mirrored slide stick held under the thumb', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await stickByTaps(page, 'mirrored');
  expect((await touch(page)).layout).toBe('mirrored');
  const cdp = await page.context().newCDPSession(page);
  const g = await stickPlaces(page);
  expect(g.rest).toBeGreaterThan(240); // the stick is on the right
  await fingerDown(cdp, [{ ...g.at(330), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await fingerMove(cdp, [{ ...g.at(330, 34), id: 1 }]); // 34 CSS px right (outward here): half speed
  const seen = await stickDrawnAt(page, 0.5);
  expect(seen.centre).toBeCloseTo(330, 0);
  expect(seen.stick).toBeCloseTo(0.5, 2);
  await shot(page, info, 'touch-round-6-stick-mirrored');
  await fingerUp(cdp);
});

test('GDD-CTL-03 touch round: 7 the settings screen in Fuego, the Layout row chosen, the buttons as a preview', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await startLevel(page);
  await page.evaluate(() => window.__PONCHO__!.setPower('fuego')); // as shot 3
  await page.waitForFunction(() => window.__PONCHO__!.touch().drawn.includes('fuego'));
  await openSettings(page);
  await tapRow(page, 'layout', 'left'); // chooses the row and changes nothing at Standard
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'layout');
  const drawn = (await touch(page)).drawn;
  expect(drawn).toEqual(expect.arrayContaining(['left', 'right', 'fuego', 'claw', 'jump', 'pause']));
  await shot(page, info, 'touch-round-7-settings-preview');
});

test('GDD-CTL-03 touch round: 8 a 16:9 screen with no bars, in play', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 640, height: 360 });
  await startLevel(page);
  await walkIn(page);
  const canvas = (await page.locator('canvas').boundingBox())!;
  expect([canvas.x, canvas.y, canvas.width, canvas.height]).toEqual([0, 0, 640, 360]);
  expect((await touch(page)).drawn).toEqual(['left', 'right', 'claw', 'jump', 'pause']);
  await shot(page, info, 'touch-round-8-sixteen-nine');
});

test('GDD-CTL-03 touch round: 9 a 16:9 screen, the settings preview with the Layout row chosen', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 640, height: 360 });
  await startLevel(page);
  await openSettings(page);
  await tapRow(page, 'layout', 'left');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'layout');
  expect((await touch(page)).drawn).toEqual(['left', 'right', 'claw', 'jump', 'pause']);
  await shot(page, info, 'touch-round-9-sixteen-nine-preview');
});

/** A translucent magenta strip over each non-zero inset (CSS px) of the viewport, so the reviewer sees where the safe area ends. A page overlay only, not game code. */
const markInsets = (page: Page, insets: { left?: number; right?: number; top?: number; bottom?: number }) =>
  page.evaluate((i) => {
    const strips = [
      [i.left, 'left:0;top:0;bottom:0;width'],
      [i.right, 'right:0;top:0;bottom:0;width'],
      [i.top, 'left:0;right:0;top:0;height'],
      [i.bottom, 'left:0;right:0;bottom:0;height'],
    ] as const;
    for (const [css, place] of strips) {
      if (!css) continue;
      const d = document.createElement('div');
      d.style.cssText = `position:fixed;pointer-events:none;background:rgba(255,0,255,0.35);z-index:10;${place}:${css}px`;
      document.body.appendChild(d);
    }
  }, insets);

test('GDD-CTL-03 touch round: 10 a notch, the buttons kept clear of the safe area', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  const cdp = await page.context().newCDPSession(page);
  const iphone = { left: 47, right: 47, top: 0, bottom: 21 };
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: iphone }); // before the game starts, as it starts in that state (L-023)
  await startLevel(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().insets.bottom === 15);
  await markInsets(page, iphone);
  expect((await touch(page)).insets).toEqual({ left: 0, right: 0, top: 0, bottom: 15 });
  await shot(page, info, 'touch-round-10-notch');
});

test('GDD-CTL-03 touch round: 11 a tablet with bars above and below, in play', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 1024, height: 768 });
  await startLevel(page);
  const canvas = (await page.locator('canvas').boundingBox())!;
  expect([canvas.x, canvas.y, canvas.width, canvas.height]).toEqual([0, 96, 1024, 576]); // bars of 96 CSS px above and below
  expect((await touch(page)).drawn).toEqual(['left', 'right', 'claw', 'jump', 'pause']);
  await shot(page, info, 'touch-round-11-tablet');
});
