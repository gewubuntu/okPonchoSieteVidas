import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { TOUCH_STICK } from '../src/config/tuning';
import { boot, buttonCss, drawnGap, openGame, pixelsAt, resultsRowCentre, seedSettings, start, tapAt, waitForResults } from './helpers';

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);

/** Where the centre of a touch button is on the page, in CSS px. */
async function buttonAt(page: Page, id: 'left' | 'right' | 'jump' | 'claw' | 'stick' | 'pause') {
  const b = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((x) => x.id === id)!;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480; // CSS px per virtual px
  return { x: box.x + (b.x + b.w / 2) * k, y: box.y + (b.y + b.h / 2) * k, widthCss: b.w * k, heightCss: b.h * k };
}

/** Real touch events through the browser, so several fingers can be held down at once. */
const fingers = async (cdp: CDPSession, type: 'touchStart' | 'touchEnd' | 'touchCancel', points: { x: number; y: number; id: number }[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? points : [] });

test('GDD-CTL-03 touch buttons show on a touch device and not on a desktop', async ({ page, isMobile }) => {
  await boot(page);
  const touch = await api(page, () => window.__PONCHO__!.touch());
  expect(touch.visible).toBe(isMobile);
  expect(new Set(touch.buttons.map((b) => b.id))).toEqual(new Set(isMobile ? ['left', 'right', 'jump', 'claw', 'pause'] : []));
  expect(touch.buttons).toHaveLength(isMobile ? 5 : 0);
});

test('GDD-CTL-03 every touch button is at least 48 CSS px on screen', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  for (const id of ['left', 'right', 'jump', 'claw', 'pause'] as const) {
    const b = await buttonAt(page, id);
    expect(b.widthCss).toBeGreaterThanOrEqual(47.99); // 48 to the float's last digit
    expect(b.heightCss).toBeGreaterThanOrEqual(47.99);
  }
});

test('GDD-CTL-03 holding the right button runs Poncho right, and he stops when the finger lifts', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  const cdp = await page.context().newCDPSession(page);
  const right = await buttonAt(page, 'right');
  await fingers(cdp, 'touchStart', [{ x: right.x, y: right.y, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.state().x > 90);
  expect(await api(page, () => window.__PONCHO__!.touch().pressed)).toEqual(['right']);
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx === 0);
  expect(await api(page, () => window.__PONCHO__!.touch().pressed)).toEqual([]);
});

test('GDD-CTL-03 moving and jumping at the same time works with two fingers', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.evaluate(() => window.__PONCHO__!.teleport(280, 224)); // open ground: no platform overhead to bump his head
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const right = await buttonAt(page, 'right');
  const jump = await buttonAt(page, 'jump');
  await fingers(cdp, 'touchStart', [
    { x: right.x, y: right.y, id: 1 },
    { x: jump.x, y: jump.y, id: 2 },
  ]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().pressed.length === 2);
  await page.waitForFunction(() => !window.__PONCHO__!.state().grounded);
  await page.waitForFunction(() => window.__PONCHO__!.state().vy > 0); // held through the top of the jump: a full jump
  expect((await api(page, () => window.__PONCHO__!.state())).x).toBeGreaterThan(290);
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  expect(await api(page, () => window.__PONCHO__!.peakRise())).toBeGreaterThan(50); // a full jump is about 56 px (GDD-MOV-02)
});

test('GDD-CMB-02 a finger on the claw button swings the claw, together with moving', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.evaluate(() => window.__PONCHO__!.teleport(280, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const claw = await buttonAt(page, 'claw');
  const right = await buttonAt(page, 'right');
  const before = await api(page, () => window.__PONCHO__!.swings());
  await fingers(cdp, 'touchStart', [
    { x: claw.x, y: claw.y, id: 1 },
    { x: right.x, y: right.y, id: 2 },
  ]);
  // The swing counter, not the claw's phase: the swing and its cooldown last about 20 steps, which a slow runner's polls can miss (L-042).
  await page.waitForFunction((n) => window.__PONCHO__!.swings() === n + 1, before);
  expect(await api(page, () => window.__PONCHO__!.touch().pressed)).toEqual(expect.arrayContaining(['claw', 'right']));
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 a cancelled touch (a call or a system gesture) releases the buttons', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  const cdp = await page.context().newCDPSession(page);
  const right = await buttonAt(page, 'right');
  await fingers(cdp, 'touchStart', [{ x: right.x, y: right.y, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().pressed.length === 1);
  await fingers(cdp, 'touchCancel', []);
  await page.waitForFunction(() => window.__PONCHO__!.touch().pressed.length === 0);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx === 0);
});

test('GDD-CTL-03 a finger slid from Left to Right swaps the pressed button on the drawing', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  const cdp = await page.context().newCDPSession(page);
  const [left, right] = [await buttonAt(page, 'left'), await buttonAt(page, 'right')];
  await fingers(cdp, 'touchStart', [{ x: left.x, y: left.y, id: 1 }]);
  await page.waitForFunction(() => JSON.stringify(window.__PONCHO__!.touch().pressed) === '["left"]');
  // One button for another: the set is as big as before, so only a redraw for a different member shows it (the drawing is written when the set changes).
  await slide(cdp, [{ x: right.x, y: right.y, id: 1 }]);
  await page.waitForFunction(() => JSON.stringify(window.__PONCHO__!.touch().pressed) === '["right"]');
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.touch().pressed.length === 0);
});

test('GDD-CTL-03 keyboard and touch work together: a held key and a button add up', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  const cdp = await page.context().newCDPSession(page);
  const right = await buttonAt(page, 'right');
  await page.keyboard.down('ArrowLeft'); // pushes left against the left level edge...
  await fingers(cdp, 'touchStart', [{ x: right.x, y: right.y, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().pressed.length === 1);
  const before = (await api(page, () => window.__PONCHO__!.state())).x;
  await page.waitForTimeout(400);
  // ...while the right button pushes right: the two cancel out, so he stays put (a button alone would run right).
  expect(Math.abs((await api(page, () => window.__PONCHO__!.state())).x - before)).toBeLessThan(2);
  await page.keyboard.up('ArrowLeft');
  await page.waitForFunction((x) => window.__PONCHO__!.state().x > x + 20, before); // now only the button: he runs right
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 the buttons are laid out again, and stay at least 48 CSS px, when the screen is resized', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  const before = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((b) => b.id === 'left')!.w;
  await page.setViewportSize({ width: 360, height: 200 }); // a very small landscape screen
  await page.waitForFunction((w) => window.__PONCHO__!.touch().buttons.find((b) => b.id === 'left')!.w > w, before);
  for (const id of ['left', 'right', 'jump', 'claw', 'pause'] as const) {
    const b = await buttonAt(page, id);
    expect(b.widthCss).toBeGreaterThanOrEqual(47.99); // 48 to the float's last digit
    expect(b.heightCss).toBeGreaterThanOrEqual(47.99);
  }
});

/** A finger slides to a point (CSS px): `touchMove` lists every finger down after the event. */
const slide = (cdp: CDPSession, points: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points });

/**
 * GDD-CTL-03 "Slide stick": the stick's laid-out box, the picture on the page and the page's size, read before anything timed (L-042). A place
 * is game px from the canvas's top-left corner; a slide is CSS px, which `TOUCH_STICK` is in too, so a slide of n CSS px is n on the page.
 * `at(x, css, y)` is the finger's place on the page for game x `x` slid `css` CSS px right, on the stick's row unless `y` (game px) says another.
 * `heldY(y)` is the game px height the held rail is drawn at for a landing at game y `y`: the landing's height, but between `heldAbove.max` and
 * `heldAbove.min` CSS px above the screen's bottom edge. The phone has no safe-area inset, so the row is not raised and the screen's edges are the page's.
 */
async function stickGeometry(page: Page) {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480; // CSS px per game px
  const track = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((b) => b.id === 'stick')!;
  const view = page.viewportSize()!;
  const row = track.y + track.h / 2;
  return {
    box,
    k,
    view,
    row,
    rest: { x: track.x + track.w / 2, y: row },
    at: (x: number, css = 0, y = row) => ({ x: box.x + x * k + css, y: box.y + y * k }),
    heldY: (y: number) => (Math.min(view.height - TOUCH_STICK.heldAbove.min, Math.max(view.height - TOUCH_STICK.heldAbove.max, box.y + y * k)) - box.y) / k,
  };
}

/**
 * Waits until the stick's drawing (its rail, ring and chevrons, so 122 x 24 CSS px) is centred at game px `x` and `y` (within 0.5) and the game
 * reads this `stick` (within 0.005), each only if given, all on the same frame (L-033), and returns what that frame showed: the drawing's
 * centre and size, the stick, the claims and the tip's outline.
 */
async function stickAt(page: Page, want: { x?: number; y?: number; stick?: number }) {
  const seen = await page.waitForFunction((w) => {
    const t = window.__PONCHO__!.touch();
    const body = t.drawnBoxes.find((b) => b.id === 'stick');
    if (!body) return null;
    const got = { x: body.x + body.w / 2, y: body.y + body.h / 2, w: body.w, h: body.h, stick: t.stick, claims: [...t.claims], highlighted: t.highlighted };
    const fits = (w.x === undefined || Math.abs(got.x - w.x) < 0.5) && (w.y === undefined || Math.abs(got.y - w.y) < 0.5) && (w.stick === undefined || Math.abs(got.stick - w.stick) < 0.005);
    return fits ? got : null;
  }, want);
  return (await seen.jsonValue())!;
}

/** His top speed the way `sign` points over the next 18 steps (0: the largest either way), sampled on every frame in the page (L-042, L-073). */
const topSpeed = (page: Page, sign: number) =>
  page.evaluate(
    (s) =>
      new Promise<number>((done) => {
        const p = window.__PONCHO__!;
        const until = p.ticks() + 18;
        let top = 0;
        const tick = () => {
          const v = p.state().vx;
          if (s === 0 ? Math.abs(v) > Math.abs(top) : s * v > s * top) top = v;
          if (p.ticks() < until) requestAnimationFrame(tick);
          else done(top);
        };
        tick();
      }),
    sign,
  );

test('GDD-CTL-03 speeds: half at 34, full at 50 CSS px, none in the dead zone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' }); // the Movement row at Stick, saved (GDD-UI-02)
  await boot(page);
  const cdp = await page.context().newCDPSession(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const g = await stickGeometry(page);
  const landing = 150; // game px, mid-zone: the centre is where it lands, whatever the layout's box
  let finger = 1;
  const speedAt = async (css: number, steers = true) => {
    await page.evaluate(() => window.__PONCHO__!.teleport(280, 224));
    await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
    // A new finger each time, so the browser never takes it for the last one moved (slow frames can put a lift and the next
    // touch in one frame). It lands, is read as the move finger, then slides `css` CSS px from where it landed.
    await fingers(cdp, 'touchStart', [{ ...g.at(landing), id: finger }]);
    await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
    await slide(cdp, [{ ...g.at(landing, css), id: finger++ }]);
    // A finger in the dead zone never moves the stick.
    if (steers) await page.waitForFunction((sign) => Math.sign(window.__PONCHO__!.touch().stick) === sign, Math.sign(css));
    // His top speed the way the stick points, over the next 18 steps: a late poll could otherwise run him on into the spikes at x 320 and read their knockback.
    const vx = await topSpeed(page, steers ? Math.sign(css) : 0);
    await fingers(cdp, 'touchEnd', []);
    // The lift has been read before the next finger goes down.
    await page.waitForFunction(() => window.__PONCHO__!.touch().stick === 0 && window.__PONCHO__!.state().vx === 0);
    return vx;
  };
  expect(await speedAt(34)).toBeCloseTo(60, 0); // (34 - 18) / (50 - 18) = 0.5 of full speed
  expect(await speedAt(50)).toBeCloseTo(120, 0);
  expect(await speedAt(TOUCH_STICK.deadCss, false)).toBeCloseTo(0, 3); // the dead zone's edge
  expect(await speedAt(-50)).toBeCloseTo(-120, 0);
});

test('GDD-CTL-03 the slide stick appears under the thumb, a landing does not move him, and he steers from it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  const errors = await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224)); // open floor to run along either way, clear of the spikes at x 320
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const landing = 150; // game px on the stick's row
  // At rest the rail is drawn at the laid-out box's centre.
  // The drawn box is the whole drawing, rail, ring and chevrons: 2 * (56 + 10 / 2) = 122 CSS px across and the ring's or a chevron's 24 down (`stickDrawing`).
  expect(await stickAt(page, { x: g.rest.x, y: g.rest.y, stick: 0 })).toMatchObject({ w: expect.closeTo(122 / g.k, 1), h: expect.closeTo(24 / g.k, 1) });

  await fingers(cdp, 'touchStart', [{ ...g.at(landing), id: 1 }]);
  const landed = await stickAt(page, { x: landing, y: g.heldY(g.row) });
  expect(landed.claims).toEqual(['move']);
  expect(landed.stick).toBe(0); // a landing is no push
  expect(await topSpeed(page, 0)).toBe(0); // and he stands where he is

  // 34 CSS px right of the landing: (34 - 18) / 32 = 0.5, half speed; the centre stays where the finger landed.
  await slide(cdp, [{ ...g.at(landing, 34), id: 1 }]);
  expect((await stickAt(page, { x: landing, y: g.heldY(g.row), stick: 0.5 })).stick).toBeCloseTo(0.5, 2);
  expect(await topSpeed(page, 1)).toBeCloseTo(60, 0);

  // 50 CSS px: full speed.
  await slide(cdp, [{ ...g.at(landing, TOUCH_STICK.fullCss), id: 1 }]);
  await stickAt(page, { x: landing, stick: 1 });
  expect(await topSpeed(page, 1)).toBeCloseTo(120, 0);

  // Back to the landing: stick 0.
  await slide(cdp, [{ ...g.at(landing), id: 1 }]);
  await stickAt(page, { x: landing, stick: 0 });

  // Lifted: the rail is back at the laid-out box's centre, in x and in y.
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 0);
  await stickAt(page, { x: g.rest.x, y: g.rest.y, stick: 0 });
  expect(errors).toEqual([]);
});

test('GDD-CTL-03 pushed past full speed the centre follows, so a turn is always 110 CSS px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const landing = 150;
  await fingers(cdp, 'touchStart', [{ ...g.at(landing), id: 1 }]);
  await stickAt(page, { x: landing, stick: 0 });
  // Slid 100 CSS px right in strokes of 10: the centre follows, staying `leashCss` (60) behind the finger, so it ends 40 right of the landing.
  for (let css = 10; css <= 100; css += 10) await slide(cdp, [{ ...g.at(landing, css), id: 1 }]);
  const centre = landing + (100 - TOUCH_STICK.leashCss) / g.k;
  expect((await stickAt(page, { x: centre, stick: 1 })).stick).toBe(1);
  // Back to the landing: 40 CSS px left of the centre, (40 - 18) / 32 = 0.6875 of full speed left (not -0.5, the centre having stayed at the landing).
  await slide(cdp, [{ ...g.at(landing), id: 1 }]);
  expect((await stickAt(page, { x: centre, stick: -0.6875 })).stick).toBeCloseTo(-0.6875, 3);
  // 10 CSS px past the landing, 50 left of the centre and 110 from where the finger turned: full speed left, the centre not having moved on the way.
  await slide(cdp, [{ ...g.at(landing, -10), id: 1 }]);
  await stickAt(page, { x: centre, stick: -1 });
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 a slide inside the finger\'s first frame steers', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const g = await stickGeometry(page);
  const landing = 150;
  // The finger lands and slides 50 CSS px in one task, so no frame reads it in between: the first read that sees it finds it already full right
  // of its landing, and the stick reads 1 (a finger that is new at a read steers from its landing, it is not put at its place; GDD-CTL-03).
  await page.evaluate(
    ({ down, move }) => {
      const target = document.querySelector('canvas')!;
      for (const [type, p] of [['pointerdown', down], ['pointermove', move]] as const) {
        target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y }));
      }
    },
    { down: g.at(landing), move: g.at(landing, TOUCH_STICK.fullCss) },
  );
  const seen = await stickAt(page, { x: landing, stick: 1 });
  expect(seen.claims).toEqual(['move']);
  await page.evaluate((p) => document.querySelector('canvas')!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y })), g.at(landing, TOUCH_STICK.fullCss));
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 0);
});

test('GDD-CTL-03 the slide stick, mirrored, appears under the thumb', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { layout: 'mirrored', movement: 'stick' });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick' && window.__PONCHO__!.touch().layout === 'mirrored');
  await page.evaluate(() => window.__PONCHO__!.teleport(280, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  expect(g.rest.x).toBeGreaterThan(240); // the stick is on the right
  const landing = 330;
  await fingers(cdp, 'touchStart', [{ ...g.at(landing), id: 1 }]);
  const landed = await stickAt(page, { x: landing, y: g.heldY(g.row) });
  expect(landed.stick).toBe(0);
  // 50 CSS px left of the landing (inward, in this layout): full stick left, and Poncho runs left.
  await slide(cdp, [{ ...g.at(landing, -TOUCH_STICK.fullCss), id: 1 }]);
  await stickAt(page, { x: landing, stick: -1 });
  await page.waitForFunction(() => window.__PONCHO__!.state().vx < 0);
  await fingers(cdp, 'touchEnd', []);
});

test("GDD-CTL-03 mirrored, the reach outward is measured from the page's right edge", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { layout: 'mirrored', movement: 'stick' });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick' && window.__PONCHO__!.touch().layout === 'mirrored');
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  // 60 CSS px from the page's right edge, on the bar right of the picture (75.3 wide on this phone). Measured from the page's edge (the glass) the
  // reach outward is full at 50 with a dead zone of 18, so 34 right is 0.5; measured from the picture's right edge, the bar's inner edge, the centre
  // would be 15.3 beyond it, the reach the least (24, dead zone 8.64), and 34 would read full (1).
  const bar = g.view.width - (g.box.x + g.box.width);
  expect(bar).toBeGreaterThan(60);
  const landing = { x: g.view.width - 60, y: g.at(0).y };
  const centre = (landing.x - g.box.x) / g.k;
  await fingers(cdp, 'touchStart', [{ ...landing, id: 1 }]);
  await stickAt(page, { x: centre, stick: 0 });
  await slide(cdp, [{ x: landing.x + 34, y: landing.y, id: 1 }]);
  expect((await stickAt(page, { x: centre, stick: 0.5 })).stick).toBeCloseTo(0.5, 2);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 mirrored, the reach outward is measured from the glass, not the safe area\'s edge', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const cdp = await page.context().newCDPSession(page);
  await insetsTo(cdp, { right: 47 }); // before the game starts (L-023): the safe area's right edge is 797, the glass's 844
  await seedSettings(page, { layout: 'mirrored', movement: 'stick' });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick' && window.__PONCHO__!.touch().layout === 'mirrored');
  const g = await stickGeometry(page);
  // The screen the frame compares with is worked out as the layout's is, from the glass: with a right inset it is laid out once, not again every frame.
  const laid = (await touchState(page)).layouts;
  await framesLater(page, 3);
  expect((await touchState(page)).layouts).toBe(laid);
  // 60 CSS px from the page's right edge: 13 inside the inset strip's inner edge. From the glass the reach outward is full at min(50, 60 - 4) = 50
  // with a dead zone of 18, so 34 right is 0.5; from the safe area's edge it would be 13, full at 24 with a dead zone of 8.64, and 34 would read 1.
  const landing = { x: g.view.width - 60, y: g.at(0).y };
  expect(g.view.width - 47 - landing.x).toBe(13); // 13 CSS px inside the safe area's right edge (797)
  await fingers(cdp, 'touchStart', [{ ...landing, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move'); // on the stick's side: right of the action buttons
  const centre = (landing.x - g.box.x) / g.k;
  expect((await stickAt(page, { x: centre, stick: 0 })).claims).toEqual(['move']);
  await slide(cdp, [{ x: landing.x + 34, y: landing.y, id: 1 }]);
  expect((await stickAt(page, { x: centre, stick: 0.5 })).stick).toBeCloseTo(0.5, 2);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 a held stick keeps its centre on the glass when the picture is resized', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // 844 x 360: k 4/3, canvas.left 102. 844 x 390: k 13/9, canvas.left 75.33. A game px point is not on the same place of the glass in the two.
  await page.setViewportSize({ width: 844, height: 360 });
  await seedSettings(page, { movement: 'stick' });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const track = (await touchState(page)).buttons.find((b) => b.id === 'stick')!;
  // The finger lands 30 CSS px right of the stick box's left edge, on its row.
  const landing = g.at(track.x, 30);
  await fingers(cdp, 'touchStart', [{ ...landing, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await stickAt(page, { x: (landing.x - g.box.x) / g.k, stick: 0 });
  const layouts = (await touchState(page)).layouts;
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction((n) => window.__PONCHO__!.touch().layouts > n && document.querySelector('canvas')!.getBoundingClientRect().width > 690, layouts);
  // The same finger slides 1 CSS px right: inside the dead zone, so no push, and the rail's centre is where the finger landed on the glass.
  await slide(cdp, [{ x: landing.x + 1, y: landing.y, id: 1 }]);
  await framesLater(page, 3);
  const seen = await page.evaluate(() => {
    const t = window.__PONCHO__!.touch();
    const body = t.drawnBoxes.find((b) => b.id === 'stick')!;
    const canvas = document.querySelector('canvas')!.getBoundingClientRect();
    return { stick: t.stick, centre: canvas.left + (body.x + body.w / 2) * (canvas.width / 480), k: canvas.width / 480 };
  });
  expect(seen.k).toBeCloseTo(390 / 270, 3); // the new picture
  expect(seen.stick).toBe(0);
  expect(Math.abs(seen.centre - landing.x)).toBeLessThan(1.5);
  // Then 34 CSS px right of the landing: (34 - 18) / 32 = 0.5.
  await slide(cdp, [{ x: landing.x + 34, y: landing.y, id: 1 }]);
  expect((await stickAt(page, { stick: 0.5 })).stick).toBeCloseTo(0.5, 2);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 the follow reads every coalesced sample of a move', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const g = await stickGeometry(page);
  const landing = 150;
  const at = (css: number) => g.at(landing, css);
  // This browser must keep a `coalescedEvents` init for `getCoalescedEvents()`, or the test below would pass either way.
  expect(
    await page.evaluate(() => new PointerEvent('pointermove', { coalescedEvents: [1, 2].map((x) => new PointerEvent('pointermove', { pointerId: 77, pointerType: 'touch', clientX: x })) }).getCoalescedEvents().length),
  ).toBe(2);
  // One move event that stands for a whole stroke: out to 100 CSS px right of the landing and back to 55, as a frame-aligned touch move after a
  // hitch reports it. The centre follows to 40 right at the sample at 100 (past the leash of 60); read from the last sample alone it would
  // still be at the landing and 55 would read full speed. From the centre 40, the push is 15 CSS px: inside the dead zone, 0.
  await page.evaluate(
    ({ down, far, back }) => {
      const target = document.querySelector('canvas')!;
      const [d, f, b] = [down, far, back].map((p) => ({ bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: 'touch' as const, isPrimary: true, clientX: p.x, clientY: p.y }));
      target.dispatchEvent(new PointerEvent('pointerdown', d));
      target.dispatchEvent(new PointerEvent('pointermove', { ...b, coalescedEvents: [new PointerEvent('pointermove', f), new PointerEvent('pointermove', b)] }));
    },
    { down: at(0), far: at(100), back: at(55) },
  );
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await framesLater(page, 3);
  const seen = await page.evaluate(() => {
    const t = window.__PONCHO__!.touch();
    const body = t.drawnBoxes.find((b) => b.id === 'stick')!;
    return { stick: t.stick, x: body.x + body.w / 2 };
  });
  expect(seen.stick).toBe(0);
  expect(Math.abs(seen.x - (landing + 40 / g.k))).toBeLessThan(0.5);
  await page.evaluate((p) => document.querySelector('canvas')!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, pointerId: 77, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y })), at(55));
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 0);
});

test('GDD-CTL-03 the stick still steers where the browser has no coalesced samples', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // A page that is not a secure context (the dev server opened on a phone over plain http) has no `getCoalescedEvents`.
  await page.addInitScript(() => {
    delete (PointerEvent.prototype as { getCoalescedEvents?: unknown }).getCoalescedEvents;
  });
  await seedSettings(page, { movement: 'stick' });
  const errors = await boot(page);
  expect(await page.evaluate(() => typeof PointerEvent.prototype.getCoalescedEvents)).toBe('undefined');
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const landing = g.at(150, 0);
  await fingers(cdp, 'touchStart', [{ ...landing, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  // 34 CSS px right of the landing: (34 - 18) / 32 = 0.5.
  await slide(cdp, [{ x: landing.x + 34, y: landing.y, id: 1 }]);
  expect((await stickAt(page, { stick: 0.5 })).stick).toBeCloseTo(0.5, 2);
  await fingers(cdp, 'touchEnd', []);
  expect(errors).toEqual([]);
});

test('GDD-CTL-03 when the first steering finger lifts, the next takes over with no push', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const [first, second] = [120, 200];
  const y = g.heldY(g.row);
  await fingers(cdp, 'touchStart', [{ ...g.at(first), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await fingers(cdp, 'touchStart', [
    { ...g.at(first), id: 1 },
    { ...g.at(second), id: 2 },
  ]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move,move');
  // The second finger slides 30 CSS px right: it neither steers nor moves the centre; the first finger holds the stick, unmoved.
  await slide(cdp, [
    { ...g.at(first), id: 1 },
    { ...g.at(second, 30), id: 2 },
  ]);
  await framesLater(page, 3); // the frames that read both fingers where they are
  const both = await stickAt(page, { x: first, y, stick: 0 });
  expect(both.claims).toEqual(['move', 'move']);
  // The first lifts (a `touchEnd` lists the point that lifts): the second takes over with the centre where it is now, so no push, not the 0.375
  // that 30 CSS px from its landing would read.
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ ...g.at(first), id: 1 }] });
  const after = await stickAt(page, { x: second + 30 / g.k, y, stick: 0 });
  expect(after.claims).toEqual(['move']);
  // Then 50 CSS px right of that place: full.
  await slide(cdp, [{ ...g.at(second, 30 + TOUCH_STICK.fullCss), id: 2 }]);
  await stickAt(page, { x: second + 30 / g.k, stick: 1 });
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 the held stick moves to its new row when the screen is resized', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // A 16:9 screen with no bars, resized to a 4:3 one of the same width: a game px is as big on both, so the held centre's x is the same before and
  // after and the next read draws nothing again unless the rail's height changed; only that can put the rail on the new row.
  await page.setViewportSize({ width: 800, height: 450 });
  await seedSettings(page, { movement: 'stick' });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const cdp = await page.context().newCDPSession(page);
  const before = await stickGeometry(page);
  const landing = 150;
  const high = 100; // game px: higher than the rail goes, so its height is `heldAbove.max` above the screen's bottom edge on either screen
  expect(before.heldY(high)).toBeCloseTo((before.view.height - TOUCH_STICK.heldAbove.max) / before.k, 6);
  await fingers(cdp, 'touchStart', [{ ...before.at(landing, 0, high), id: 1 }]);
  await stickAt(page, { x: landing, y: before.heldY(high) });
  const layouts = (await api(page, () => window.__PONCHO__!.touch())).layouts;
  await page.setViewportSize({ width: 800, height: 600 });
  await page.waitForFunction((n) => window.__PONCHO__!.touch().layouts > n, layouts);
  const after = await stickGeometry(page);
  expect(after.k).toBeCloseTo(before.k, 9);
  expect(after.rest.y).toBeGreaterThan(before.rest.y + 10); // the new rest row is another one: the picture is lower, on a bar above and below
  // The finger is still down, where it landed in the picture's px: the rail is 100 CSS px above the new screen bottom, 600 - 100 on the page.
  const drawn = await stickAt(page, { x: landing, y: (after.view.height - TOUCH_STICK.heldAbove.max - after.box.y) / after.k });
  expect(drawn.y).toBeCloseTo((500 - after.box.y) / after.k, 5);
  await fingers(cdp, 'touchEnd', []);
});

test("GDD-CTL-03 the tip's outline is not drawn while a finger holds the stick", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await start(page, isMobile); // 0-1, whose first tip outlines the move control (GDD-UI-05)
  const cdp = await page.context().newCDPSession(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const g = await stickGeometry(page);
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1 && window.__PONCHO__!.touch().highlighted === 'move' && window.__PONCHO__!.touch().highlightAlpha > 0);
  await fingers(cdp, 'touchStart', [{ ...g.at(150), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move' && window.__PONCHO__!.touch().highlighted === null);
  expect((await api(page, () => window.__PONCHO__!.touch())).highlightAlpha).toBe(0);
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.touch().highlighted === 'move' && window.__PONCHO__!.touch().highlightAlpha > 0);
});

// GDD-CTL-03 safe-area insets

/** Makes the browser report these safe-area insets (CSS px) as `env(safe-area-inset-*)`; `{}` clears them. */
const insetsTo = (cdp: CDPSession, insets: { left?: number; right?: number; top?: number; bottom?: number }) =>
  cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
const touchState = (page: Page) => api(page, () => window.__PONCHO__!.touch());
/** The buttons are placed from the safe area's edges in CSS px (`TOUCH_ROUND`, GDD-CTL-03): this button's centre and size on the page, in CSS px, to a tenth. */
async function expectButton(page: Page, id: 'left' | 'right' | 'jump' | 'claw' | 'pause', x: number, y: number, size: number): Promise<void> {
  const b = await buttonAt(page, id);
  expect([id, b.x, b.y, b.widthCss, b.heightCss].map((v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v))).toEqual([id, x, y, size, size]);
}
/** Waits until these buttons' centres are at these places on the page (CSS px, within 0.05), all read on the same frame (L-033). */
const waitCentres = (page: Page, want: Record<string, readonly [number, number]>) =>
  page.waitForFunction((places) => {
    const c = document.querySelector('canvas')!.getBoundingClientRect();
    const k = c.width / 480;
    const t = window.__PONCHO__!.touch();
    return Object.entries(places).every(([id, [x, y]]) => {
      const b = t.buttons.find((box) => box.id === id);
      return b !== undefined && Math.abs(c.left + (b.x + b.w / 2) * k - x) < 0.05 && Math.abs(c.top + (b.y + b.h / 2) * k - y) < 0.05;
    });
  }, want);
/** Waits for this many more simulation steps (L-042). */
async function framesLater(page: Page, n: number): Promise<void> {
  const t0 = await api(page, () => window.__PONCHO__!.ticks());
  await page.waitForFunction((t) => window.__PONCHO__!.ticks() > t, t0 + n);
}

test('GDD-CTL-03 safe area: a level started with a bottom inset has its buttons clear of it, and a finger presses them there', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const cdp = await page.context().newCDPSession(page);
  await insetsTo(cdp, { left: 47, right: 47, top: 0, bottom: 21 }); // before the game starts: it starts in that state (L-023)
  const errors = await boot(page);
  const touch = await touchState(page);
  expect(touch.insets).toEqual({ left: 0, right: 0, top: 0, bottom: 15 });
  // The safe area is 47 to 797 across and 0 to 369 down (844 x 390): the buttons are placed from its side and top edges, in CSS px.
  // Jump is 64 in from the right edge, Claw 157 in and 8 higher, Left and Right 58 and 146 in from the left edge (all from `TOUCH_ROUND`),
  // and the pause button 12 in from the right edge and 10 down from the top. The row is 74 up from the screen's bottom edge (390 - 74 = 316),
  // the 21 px inset ignored while Jump stays clear of it: Jump's bottom is 316 + 46 = 362, 7 above the safe area's bottom.
  await expectButton(page, 'jump', 733, 316, 92);
  await expectButton(page, 'claw', 640, 308, 70);
  await expectButton(page, 'left', 105, 316, 76);
  await expectButton(page, 'right', 193, 316, 76);
  await expectButton(page, 'pause', 761, 34, 48);
  await page.evaluate(() => window.__PONCHO__!.teleport(280, 224)); // open ground, as the two-finger test
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const jump = await buttonAt(page, 'jump');
  await fingers(cdp, 'touchStart', [{ x: jump.x, y: jump.y, id: 1 }]);
  await page.waitForFunction(() => !window.__PONCHO__!.state().grounded);
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  await page.waitForFunction(() => !window.__PONCHO__!.state().jumpWasHeld); // a step has seen the release (L-022)
  // Game (446, 256) is below Jump's circle, in the inset strip: the touch zones reach over it (GDD-CTL-03 "Touch zones"), and Jump is the
  // nearest button there, so it presses Jump.
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await fingers(cdp, 'touchStart', [{ x: box.x + 446 * k, y: box.y + 256 * k, id: 2 }]);
  await page.waitForFunction(() => JSON.stringify(window.__PONCHO__!.touch().pressed) === '["jump"]');
  await page.waitForFunction(() => !window.__PONCHO__!.state().grounded);
  await fingers(cdp, 'touchEnd', []);
  expect(errors).toEqual([]);
});

test('GDD-CTL-03 safe area: a bottom inset deeper than 28 px raises the row to keep Jump inside the safe area', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const cdp = await page.context().newCDPSession(page);
  await insetsTo(cdp, { bottom: 40 }); // before the game starts (L-023)
  const errors = await boot(page);
  // The safe area ends at 390 - 40 = 350: Jump's circle (radius 46) is raised to end there, so its centre is 304; 74 up from the screen's
  // bottom would be 316, which reaches 12 px into the inset.
  await expectButton(page, 'jump', 780, 304, 92); // no side inset: 64 in from the right edge (844)
  await expectButton(page, 'left', 58, 304, 76);
  expect(errors).toEqual([]);
});

test('GDD-CTL-03 safe area: the buttons move in the frames after the insets change, and back', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 800, height: 450 }); // a 16:9 screen: no bars, 800 / 480 CSS px per game px
  const cdp = await page.context().newCDPSession(page);
  await boot(page);

  // 800 x 450 and no insets: Left and Right 58 and 146 in from the left edge, Jump 64 and Claw 157 in from the right, the row 74 up from the bottom.
  await waitCentres(page, { left: [58, 376], right: [146, 376], claw: [643, 368], jump: [736, 376], pause: [764, 34] });

  await insetsTo(cdp, { left: 40 }); // 24 game px
  // A 40 px inset on the left moves the pair in by 40 CSS px, and nothing on the right.
  await page.waitForFunction(() => window.__PONCHO__!.touch().insets.left === 24);
  await waitCentres(page, { left: [98, 376], right: [186, 376], claw: [643, 368], jump: [736, 376], pause: [764, 34] });

  await insetsTo(cdp, { right: 40 });
  // L-033: from the first frame the moved buttons show, the hilo counter already ends 6 px left of the moved pause button (GDD-UI-01).
  const first = await page.waitForFunction(() => {
    const t = window.__PONCHO__!.touch();
    if (t.insets.right !== 24) return null;
    return { counter: window.__PONCHO__!.hudHilos().right, pause: t.buttons.find((b) => b.id === 'pause')!.x };
  });
  const placed = (await first.jsonValue())!;
  expect(placed.pause).toBeCloseTo(420, 5); // 760 - 12 - 48 = 700 CSS px
  expect(placed.counter).toBeCloseTo(414, 5);
  await page.waitForFunction(() => {
    const t = window.__PONCHO__!.touch();
    return t.insets.right === 24 && t.insets.left === 0;
  });
  // The action side comes in by 40 CSS px, the pair is back at the edge.
  await waitCentres(page, { left: [58, 376], right: [146, 376], claw: [603, 368], jump: [696, 376], pause: [724, 34] });
  expect((await api(page, () => window.__PONCHO__!.hudHilos())).right).toBeCloseTo(414, 5); // 6 left of the pause button (GDD-UI-01)

  await insetsTo(cdp, { top: 30 }); // 18 game px
  await waitCentres(page, { pause: [764, 64], jump: [736, 376] });
  const pause = await buttonAt(page, 'pause');
  await page.touchscreen.tap(pause.x, pause.y);
  await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused);
  await page.touchscreen.tap(pause.x, pause.y); // and it resumes
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);

  await insetsTo(cdp, {});
  await waitCentres(page, { left: [58, 376], right: [146, 376], claw: [643, 368], jump: [736, 376], pause: [764, 34] });
});

test('GDD-CTL-03 safe area: the buttons are laid out again only when the insets change, by one probe', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const cdp = await page.context().newCDPSession(page);
  await boot(page);
  const n = (await touchState(page)).layouts;
  await framesLater(page, 10);
  expect((await touchState(page)).layouts).toBe(n);
  await insetsTo(cdp, { bottom: 21 });
  await page.waitForFunction((count) => {
    const t = window.__PONCHO__!.touch();
    return t.layouts === count + 1 && t.insets.bottom === 15;
  }, n);
  await framesLater(page, 10);
  expect((await touchState(page)).layouts).toBe(n + 1);
  expect(await page.evaluate(() => document.querySelectorAll('[data-safe-area]').length)).toBe(1);
});

test('GDD-CTL-03 safe area: a desktop draws no touch buttons whatever the insets', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  const cdp = await page.context().newCDPSession(page);
  await boot(page);
  await insetsTo(cdp, { left: 40, bottom: 40 });
  await framesLater(page, 10);
  const touch = await touchState(page);
  expect(touch.buttons).toEqual([]);
  expect(touch.visible).toBe(false);
});

// GDD-CTL-03: the buttons are drawn on an SVG layer over the page, made with the controls and removed with the scene.
test('GDD-CTL-03 one button layer on the page after the next level and after a quit to the title', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const layers = () => api(page, () => document.querySelectorAll('svg.touch-buttons').length);
  await boot(page, '/');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  expect(await layers()).toBe(1);
  // The level's exit: the results menu, and a tap on its Next level row starts 1-1 in a fresh scene (the old one is destroyed, not shut down).
  await page.evaluate(() => window.__PONCHO__!.teleport(1400, 224));
  await waitForResults(page);
  const next = await resultsRowCentre(page, 'next');
  await page.touchscreen.tap(next.x, next.y);
  await page.waitForFunction(() => window.__PONCHO__!.level() === '1-1' && window.__PONCHO__!.phase() === 'playing' && !window.__PONCHO__!.titleDrawn().shown);
  expect(await layers()).toBe(1);
  // The pause menu's Quit to title row, by taps: the title shows, with no layer left over.
  const pause = await buttonAt(page, 'pause');
  await page.touchscreen.tap(pause.x, pause.y);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  const quit = (await api(page, () => window.__PONCHO__!.pauseMenu())).find((r) => r.item === 'quit')!;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await page.touchscreen.tap(box.x + (quit.x + quit.w / 2) * k, box.y + (quit.y + quit.h / 2) * k);
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().shown);
  expect(await layers()).toBe(1);
});

test('GDD-CTL-03 the button layer is hidden on the title screen and shown in play', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await openGame(page);
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().shown);
  expect(await api(page, () => window.__PONCHO__!.touch().visible)).toBe(false);
  expect(await api(page, () => document.querySelector<SVGElement>('svg.touch-buttons')!.style.display)).toBe('none');
  await tapAt(page, 240, 60, true); // off the menu rows: starts the level
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
  expect(await api(page, () => window.__PONCHO__!.touch().visible)).toBe(true);
  expect(await api(page, () => document.querySelector<SVGElement>('svg.touch-buttons')!.style.display)).toBe('');
  // The layer takes no pointer events (a finger on it reaches the canvas or the page below), is hidden from assistive technology, and holds
  // the buttons' group, with one group for each button drawn, and the tip's.
  const layer = await api(page, () => {
    const svg = document.querySelector('svg.touch-buttons')!;
    return {
      pointer: getComputedStyle(svg).pointerEvents,
      aria: svg.getAttribute('aria-hidden'),
      position: getComputedStyle(svg).position,
      zIndex: getComputedStyle(svg).zIndex,
      groups: [...svg.children].map((g) => g.getAttribute('data-layer')),
      drawn: [...svg.querySelectorAll('[data-layer="buttons"] > g')].map((g) => g.getAttribute('data-id')),
    };
  });
  expect(layer).toEqual({ pointer: 'none', aria: 'true', position: 'fixed', zIndex: '1', groups: ['buttons', 'tip'], drawn: ['left', 'right', 'claw', 'jump', 'pause'] });
});

test('GDD-CTL-03 the buttons are drawn where they were laid out on a screen with bars above and below the picture', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  const layouts = (await api(page, () => window.__PONCHO__!.touch())).layouts;
  await page.setViewportSize({ width: 800, height: 600 }); // a 4:3 screen: the picture is 800 x 450 with 75 CSS px of bar above and below
  await page.waitForFunction((n) => window.__PONCHO__!.touch().layouts > n, layouts);
  const canvas = (await page.locator('canvas').boundingBox())!;
  expect([canvas.x, canvas.y, canvas.width, canvas.height]).toEqual([0, 75, 800, 450]);
  const touch = await api(page, () => window.__PONCHO__!.touch());
  expect(touch.drawnBoxes.map((b) => b.id)).toEqual(['left', 'right', 'claw', 'jump', 'pause']);
  expect(drawnGap(touch)).toBeLessThan(0.01);
  // On the page: the row 74 up from the bottom of the 600 px viewport, 526, on the bar below the picture's bottom edge (525).
  expect((await buttonAt(page, 'jump')).y).toBeCloseTo(526, 1);
});

// ---- GDD-CTL-03 "The second step": the round buttons on the bars beside the picture ----

/** A point on the page (CSS px) as the game px the pixel and tap helpers take (from the canvas's top-left corner). */
async function cssToGame(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  return { x: (x - box.x) / k, y: (y - box.y) / k };
}

test('GDD-CTL-03 on a wide phone Jump is drawn on the bar right of the picture', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  // The canvas's rectangle and Jump's circle, read together (the picture's edges are not whole CSS px).
  const { canvas } = await api(page, () => {
    const c = document.querySelector('canvas')!.getBoundingClientRect();
    return { canvas: { left: c.left, right: c.right } };
  });
  const jump = await buttonCss(page, 'jump');
  const cx = (jump.left + jump.right) / 2;
  const cy = (jump.top + jump.bottom) / 2;
  // 844 x 390: the picture is 693.33 wide, put 75 in from the left (its margin is a whole number of CSS px) so it ends at 768.33, and Jump's circle (r 46) is centred 64 in from the right edge, 74 up from the bottom.
  expect([canvas.left, canvas.right]).toEqual([expect.closeTo(75, 1), expect.closeTo(768.33, 1)]);
  expect([cx, cy]).toEqual([expect.closeTo(780, 1), expect.closeTo(316, 1)]);
  expect(cx).toBeGreaterThan(canvas.right);
  // The up triangle's centroid is a third of its radius (92 * 0.22 = 20.24) under the centre, well inside the icon (L-017); (cx, 150) is bar no button covers.
  const icon = await cssToGame(page, cx, cy + 20.24 / 3);
  const bar = await cssToGame(page, cx, 150);
  const [lit, plain] = await pixelsAt(page, [icon, bar]);
  // The cream icon at alpha 0.6 is lighter than the bar on every channel, which is the page's background (#1b2036).
  expect(lit!.r - plain!.r).toBeGreaterThanOrEqual(40);
  expect(lit!.g - plain!.g).toBeGreaterThanOrEqual(40);
  expect(lit!.b - plain!.b).toBeGreaterThanOrEqual(40);
  for (const [i, v] of [plain!.r, plain!.g, plain!.b].entries()) expect(Math.abs(v - [0x1b, 0x20, 0x36][i]!)).toBeLessThanOrEqual(3);
});

test('GDD-CTL-03 a finger held on the bar inside the Jump circle presses Jump and Poncho jumps', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.evaluate(() => window.__PONCHO__!.teleport(280, 224)); // open ground, as the two-finger test
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  // The steps from the frame that first reads the press to the frame that first sees him off the ground, counted on every frame in the page,
  // however long the finger takes to arrive (L-042).
  const watch = page.evaluate(
    () =>
      new Promise<{ steps: number; pressed: readonly string[] }>((done) => {
        const p = window.__PONCHO__!;
        let from = -1;
        const frame = () => {
          if (from < 0 && p.touch().pressed.includes('jump')) from = p.ticks();
          if (from >= 0 && !p.state().grounded) done({ steps: p.ticks() - from, pressed: p.touch().pressed });
          else requestAnimationFrame(frame);
        };
        frame();
      }),
  );
  // CSS (800, 316) is 20 from Jump's centre (780, 316), inside its radius of 46, and right of the picture's edge (768.33): on the bar.
  await fingers(cdp, 'touchStart', [{ x: 800, y: 316, id: 1 }]);
  const jumped = await watch;
  expect(jumped.pressed).toContain('jump');
  expect(jumped.steps).toBeLessThanOrEqual(10);
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  await page.waitForFunction(() => !window.__PONCHO__!.state().jumpWasHeld); // a step has seen the release (L-022)
});

test('GDD-CTL-03 a finger held on the left bar inside the Left circle presses Left and Poncho moves left', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.evaluate(() => window.__PONCHO__!.teleport(280, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const before = await api(page, () => ({ x: window.__PONCHO__!.state().x, ticks: window.__PONCHO__!.ticks() }));
  // Left's circle is centred at (58, 316) with r 38: (24, 316) is 34 away, inside it, and left of the picture's edge (75): on the bar.
  await fingers(cdp, 'touchStart', [{ x: 24, y: 316, id: 1 }]);
  const moved = await page.waitForFunction((b) => {
    const p = window.__PONCHO__!;
    return p.ticks() >= b.ticks + 20 ? { x: p.state().x, pressed: p.touch().pressed } : null;
  }, before);
  const after = (await moved.jsonValue())!;
  expect(after.pressed).toContain('left');
  expect(after.x).toBeLessThan(before.x);
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx === 0);
});

test('GDD-CTL-03 the mirrored layout draws Jump on the left bar', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  // By taps, as a player does: the pause button, the pause menu's Settings row, then the Layout row (the left half chooses it, the right half steps it).
  const tapGame = async (x: number, y: number) => {
    const box = (await page.locator('canvas').boundingBox())!;
    const k = box.width / 480;
    await page.touchscreen.tap(box.x + x * k, box.y + y * k);
  };
  const pause = await buttonAt(page, 'pause');
  await page.touchscreen.tap(pause.x, pause.y);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  const row = (await api(page, () => window.__PONCHO__!.pauseMenu())).find((r) => r.item === 'settings')!;
  await tapGame(row.x + row.w / 2, row.y + row.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  const layout = (await api(page, () => window.__PONCHO__!.settingsMenu())).find((r) => r.item === 'layout')!;
  await tapGame(layout.x + layout.w * 0.75, layout.y + layout.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().rows.find((r) => r.item === 'layout')?.value === 'Mirrored' && window.__PONCHO__!.touch().layout === 'mirrored');
  // Jump's centre is 64 in from the left edge, (64, 316), left of the picture's left edge (75).
  const jump = await buttonCss(page, 'jump');
  const canvasLeft = await api(page, () => document.querySelector('canvas')!.getBoundingClientRect().left);
  expect([(jump.left + jump.right) / 2, (jump.top + jump.bottom) / 2]).toEqual([expect.closeTo(64, 1), expect.closeTo(316, 1)]);
  expect(canvasLeft).toBeCloseTo(75, 1);
  expect((jump.left + jump.right) / 2).toBeLessThan(canvasLeft);
});
