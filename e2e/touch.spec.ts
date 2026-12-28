import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { TOUCH_STICK } from '../src/config/tuning';
import { boot, bootWithButtons, buttonCss, drawnGap, flicks, holdDemo, mapToTitle, nearHex, onMap, openGame, pixelsAt, resultsRowCentre, seedSettings, start, tapAt, waitForResults } from './helpers';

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
  expect(new Set(touch.buttons.map((b) => b.id))).toEqual(new Set(isMobile ? ['stick', 'jump', 'claw', 'pause'] : [])); // the slide stick is the default
  expect(touch.buttons).toHaveLength(isMobile ? 4 : 0);
});

test('GDD-CTL-03 every touch button is at least 48 CSS px on screen', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
  for (const id of ['left', 'right', 'jump', 'claw', 'pause'] as const) {
    const b = await buttonAt(page, id);
    expect(b.widthCss).toBeGreaterThanOrEqual(47.99); // 48 to the float's last digit
    expect(b.heightCss).toBeGreaterThanOrEqual(47.99);
  }
});

test('GDD-CTL-03 holding the right button runs Poncho right, and he stops when the finger lifts', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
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
  await bootWithButtons(page);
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
  await bootWithButtons(page);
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
  await bootWithButtons(page);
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
  await bootWithButtons(page);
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
  await bootWithButtons(page);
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
  await bootWithButtons(page);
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
 * GDD-CTL-03: the Movement row at Stick, saved (GDD-UI-02), by a player who has learned it (GDD-PRG-02), so no demonstration plays over what a
 * test reads (GDD-CTL-03).
 */
const STICK = { movement: 'stick', stickTaught: true } as const;

/**
 * GDD-CTL-03 "Slide stick": the stick's laid-out box, the picture on the page and the page's size, read before anything timed (L-042). A place
 * is game px from the canvas's top-left corner; a slide is CSS px, which `TOUCH_STICK` is in too, so a slide of n CSS px is n on the page.
 * `at(x, css, y)` is the finger's place on the page for game x `x` slid `css` CSS px right, on the stick's row unless `y` (game px) says another.
 * `heldY(y)` is the game px height the held stick is drawn at for a landing at game y `y`: the landing's height, but between `heldAbove.max` and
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
 * Waits until the stick's ring is drawn with its middle at game px `x` and `y` (within 0.5) and the game reads this `stick` (within 0.005), each
 * only if given, all on the same frame (L-033), and returns what that frame showed: the ring's middle, the whole drawing's size (101 x 28 CSS px
 * with no push: rails, chevrons and ring, the casing round them left out), the stick, the claims, the tip's outline and the demonstration's step.
 */
async function stickAt(page: Page, want: { x?: number; y?: number; stick?: number }) {
  const seen = await page.waitForFunction((w) => {
    const t = window.__PONCHO__!.touch();
    const body = t.drawnBoxes.find((b) => b.id === 'stick');
    const ring = t.ring;
    if (!body || !ring) return null;
    const got = { x: ring.x, y: ring.y, w: body.w, h: body.h, stick: t.stick, claims: [...t.claims], highlighted: t.highlighted, demo: t.demo };
    const fits = (w.x === undefined || Math.abs(got.x - w.x) < 0.5) && (w.y === undefined || Math.abs(got.y - w.y) < 0.5) && (w.stick === undefined || Math.abs(got.stick - w.stick) < 0.005);
    return fits ? got : null;
  }, want);
  return (await seen.jsonValue())!;
}

/** Where the middle of the stick's ring is on the page, in CSS px, with the canvas where it is now. */
const ringOnPage = (page: Page) =>
  page.evaluate(() => {
    const ring = window.__PONCHO__!.touch().ring!;
    const canvas = document.querySelector('canvas')!.getBoundingClientRect();
    return { x: canvas.left + (ring.x * canvas.width) / 480, y: canvas.top + (ring.y * canvas.height) / 270 };
  });
/** Expects the stick's ring at (`x`, `y`) on the page, each within 0.5 CSS px. */
async function expectRingOnPage(page: Page, x: number, y: number): Promise<void> {
  const at = await ringOnPage(page);
  expect(Math.abs(at.x - x)).toBeLessThan(0.5);
  expect(Math.abs(at.y - y)).toBeLessThan(0.5);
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

test('GDD-CTL-03 speeds: a walk at 24, half at 34 and full at 41 CSS px, none in the dead zone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const g = await stickGeometry(page);
  const landing = 150; // game px, mid-zone: the centre is where it lands, whatever the layout's box
  // A walk, half speed, full speed, a slide inside the dead zone and full speed to the left, in CSS px from the landing.
  const slides = [24, 34, TOUCH_STICK.fullCss, 13, -41];
  // All of them in one page loop with the page's own pointer events, so no speed pays a round trip however slow the frames are (L-073).
  const rounds = await page.evaluate(
    async ({ down, moves, deadCss }) => {
      const d = window.__PONCHO__!;
      const canvas = document.querySelector('canvas')!;
      const out: { claims: string; top: number }[] = [];
      for (const [i, move] of moves.entries()) {
        const send = (type: string, p: { x: number; y: number }) =>
          canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 9 + i, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y }));
        const teleported = d.ticks();
        d.teleport(280, 224);
        while (d.ticks() === teleported || !d.state().grounded) await new Promise((r) => requestAnimationFrame(r));
        send('pointerdown', down);
        await new Promise((r) => requestAnimationFrame(r)); // the game reads the landing before the slide
        send('pointermove', move.to);
        // A finger in the dead zone never moves the stick.
        const sign = Math.abs(move.css) < deadCss ? 0 : Math.sign(move.css);
        while (Math.sign(d.touch().stick) !== sign) await new Promise((r) => requestAnimationFrame(r));
        // His top speed the way the stick points (the largest either way with no push), over the next 18 steps: a longer run could take him
        // into the spikes at x 320 and read their knockback.
        const end = d.ticks() + 18;
        let top = 0;
        while (d.ticks() < end) {
          await new Promise((r) => requestAnimationFrame(r));
          const v = d.state().vx;
          if (sign === 0 ? Math.abs(v) > Math.abs(top) : sign * v > sign * top) top = v;
        }
        out.push({ claims: d.touch().claims.join(), top });
        send('pointerup', move.to);
        // The lift has been read before the next finger goes down.
        while (d.touch().stick !== 0 || d.state().vx !== 0) await new Promise((r) => requestAnimationFrame(r));
      }
      return out;
    },
    { down: g.at(landing), moves: slides.map((css) => ({ css, to: g.at(landing, css) })), deadCss: TOUCH_STICK.deadCss },
  );
  // Each was the move finger, the one that stays in the dead zone too.
  expect(rounds.map((r) => r.claims)).toEqual(slides.map(() => 'move'));
  expect(rounds.map((r) => r.top)).toEqual([
    expect.closeTo(32.1, 0), // a walk: 0.267578 of 120 px/s
    expect.closeTo(60, 0), // 0.49965 of full speed
    expect.closeTo(120, 0),
    expect.closeTo(0, 3), // inside the dead zone of 14
    expect.closeTo(-120, 0),
  ]);
});

test('GDD-CTL-03 the slide stick appears under the thumb, a landing does not move him, and he steers from it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  const errors = await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224)); // open floor to run along either way, clear of the spikes at x 320
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const landing = 150; // game px on the stick's row
  // At rest the ring is at the laid-out box's centre. The drawn box is the whole drawing but for its casing: 2 * (41 + 6 + 7 / 2) = 101 CSS px
  // across, to the chevrons' tips, and the ring's 28 down (`TOUCH_STICK`: `fullCss`, `chevronIdle`, `ringD`).
  expect(await stickAt(page, { x: g.rest.x, y: g.rest.y, stick: 0 })).toMatchObject({ w: expect.closeTo(101 / g.k, 1), h: expect.closeTo(28 / g.k, 1) });

  await fingers(cdp, 'touchStart', [{ ...g.at(landing), id: 1 }]);
  const landed = await stickAt(page, { x: landing, y: g.heldY(g.row) });
  expect(landed.claims).toEqual(['move']);
  expect(landed.stick).toBe(0); // a landing is no push
  expect(await topSpeed(page, 0)).toBe(0); // and he stands where he is

  // 34 CSS px right of the landing: half speed (0.49965); the centre stays where the finger landed.
  await slide(cdp, [{ ...g.at(landing, 34), id: 1 }]);
  expect((await stickAt(page, { x: landing, y: g.heldY(g.row), stick: 0.49965 })).stick).toBeCloseTo(0.49965, 3);
  expect(await topSpeed(page, 1)).toBeCloseTo(60, 0);

  // 41 CSS px: full speed.
  await slide(cdp, [{ ...g.at(landing, TOUCH_STICK.fullCss), id: 1 }]);
  expect((await stickAt(page, { x: landing, stick: 1 })).stick).toBe(1);
  expect(await topSpeed(page, 1)).toBeCloseTo(120, 0);

  // Back to the landing: stick 0.
  await slide(cdp, [{ ...g.at(landing), id: 1 }]);
  expect((await stickAt(page, { x: landing, stick: 0 })).stick).toBe(0);

  // Lifted: the ring is back at the laid-out box's centre, in x and in y.
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 0);
  await stickAt(page, { x: g.rest.x, y: g.rest.y, stick: 0 });
  expect(errors).toEqual([]);
});

test('GDD-CTL-03 pushed past full speed the centre follows, so a turn takes at most 89 CSS px, and easing back by 10 keeps full speed', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const landing = 150;
  const to = (css: number) => slide(cdp, [{ ...g.at(landing, css), id: 1 }]);
  await fingers(cdp, 'touchStart', [{ ...g.at(landing), id: 1 }]);
  await stickAt(page, { x: landing, stick: 0 });
  // Slid 80 CSS px right in strokes of 10: the centre follows, staying `leashCss` (48) behind the finger, so it ends 32 right of the landing.
  // Full speed is read at 50 before the last strokes, on which the stick stays 1 and only the centre moves.
  for (let css = 10; css <= 50; css += 10) await to(css);
  await stickAt(page, { stick: 1 });
  for (let css = 60; css <= 80; css += 10) await to(css);
  const centre = landing + (80 - TOUCH_STICK.leashCss) / g.k;
  expect((await stickAt(page, { x: centre, stick: 1 })).stick).toBe(1);
  // Eased back to 70, 38 from the centre: still full speed, which is kept until 3 nearer than 41.
  await to(70);
  await framesLater(page, 3);
  expect((await stickAt(page, { x: centre })).stick).toBe(1);
  // To 69, 37 from the centre: under full speed.
  await to(69);
  expect((await stickAt(page, { x: centre, stick: 0.6498 })).stick).toBeCloseTo(0.6498, 3);
  // Back to the landing: 32 CSS px left of the centre (not no push, the centre having stayed at the landing).
  await to(0);
  expect((await stickAt(page, { x: centre, stick: -0.39955 })).stick).toBeCloseTo(-0.39955, 3);
  // 8 CSS px past the landing, 40 left of the centre.
  await to(-8);
  expect((await stickAt(page, { x: centre, stick: -0.79995 })).stick).toBeCloseTo(-0.79995, 3);
  // 9 past it, 41 left of the centre and 89 from where the finger turned: full speed left, the centre not having moved on the way.
  await to(-9);
  expect((await stickAt(page, { x: centre, stick: -1 })).stick).toBe(-1);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 a slide inside the finger\'s first frame steers', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const g = await stickGeometry(page);
  const landing = 150;
  // The finger lands and slides 41 CSS px in one task, so no frame reads it in between: the first read that sees it finds it already full right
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
  await seedSettings(page, { layout: 'mirrored', ...STICK });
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
  // 41 CSS px left of the landing (inward, in this layout): full stick left, and Poncho runs left.
  await slide(cdp, [{ ...g.at(landing, -TOUCH_STICK.fullCss), id: 1 }]);
  await stickAt(page, { x: landing, stick: -1 });
  await page.waitForFunction(() => window.__PONCHO__!.state().vx < 0);
  await fingers(cdp, 'touchEnd', []);
});

test("GDD-CTL-03 mirrored, the reach outward is measured from the page's right edge", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { layout: 'mirrored', ...STICK });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick' && window.__PONCHO__!.touch().layout === 'mirrored');
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  // 45 CSS px from the page's right edge, on the bar right of the picture (75.7 wide on this phone). Measured from the page's edge (the glass) full
  // speed outward comes at 0.8 * 45 = 36 and the dead zone stays 14, so 34 right is 0.72715. Measured from the picture's right edge, the bar's
  // inner edge, the landing would be beyond it, full speed at the least (6) and 34 would read 1; with the whole reach, 0.49965.
  const bar = g.view.width - (g.box.x + g.box.width);
  expect(bar).toBeGreaterThan(45);
  const landing = { x: g.view.width - 45, y: g.at(0).y };
  const centre = (landing.x - g.box.x) / g.k;
  await fingers(cdp, 'touchStart', [{ ...landing, id: 1 }]);
  // With no push the drawing is 96 CSS px wide: 5 shorter on the side toward the edge, where full speed comes at 36.
  expect((await stickAt(page, { x: centre, stick: 0 })).w).toBeCloseTo(96 / g.k, 1);
  await slide(cdp, [{ x: landing.x + 34, y: landing.y, id: 1 }]);
  expect((await stickAt(page, { x: centre, stick: 0.72715 })).stick).toBeCloseTo(0.72715, 3);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 mirrored, the reach outward is measured from the glass, not the safe area\'s edge', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const cdp = await page.context().newCDPSession(page);
  await insetsTo(cdp, { right: 47 }); // before the game starts (L-023): the safe area's right edge is 797, the glass's 844
  await seedSettings(page, { layout: 'mirrored', ...STICK });
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick' && window.__PONCHO__!.touch().layout === 'mirrored');
  const g = await stickGeometry(page);
  // The screen the frame compares with is worked out as the layout's is, from the glass: with a right inset it is laid out once, not again every frame.
  const laid = (await touchState(page)).layouts;
  await framesLater(page, 3);
  expect((await touchState(page)).layouts).toBe(laid);
  // 45 CSS px from the page's right edge: 2 out in the inset strip. From the glass full speed outward comes at 0.8 * 45 = 36 with a dead zone of 14,
  // so 34 right is 0.72715; from the safe area's edge, which the landing is beyond, it would come at the least (6) and 34 would read 1.
  const landing = { x: g.view.width - 45, y: g.at(0).y };
  expect(landing.x - (g.view.width - 47)).toBe(2); // 2 CSS px beyond the safe area's right edge (797)
  await fingers(cdp, 'touchStart', [{ ...landing, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move'); // on the stick's side: right of the action buttons
  const centre = (landing.x - g.box.x) / g.k;
  expect((await stickAt(page, { x: centre, stick: 0 })).claims).toEqual(['move']);
  await slide(cdp, [{ x: landing.x + 34, y: landing.y, id: 1 }]);
  expect((await stickAt(page, { x: centre, stick: 0.72715 })).stick).toBeCloseTo(0.72715, 3);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 a held stick keeps its centre, its height and its push on the glass when the picture is resized', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // 844 x 360: k 4/3, canvas.left 102. 844 x 390: k 13/9, canvas.left 75. A game px point is not on the same place of the glass in the two.
  await page.setViewportSize({ width: 844, height: 360 });
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  // A held stick is drawn at this height on both screens: page y 263 to 320 on the first, 293 to 350 on the second.
  const landing = { x: 130, y: 300 };
  await fingers(cdp, 'touchStart', [{ ...landing, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await slide(cdp, [{ x: 164, y: landing.y, id: 1 }]);
  expect((await stickAt(page, { stick: 0.49965 })).stick).toBeCloseTo(0.49965, 3);
  await expectRingOnPage(page, landing.x, landing.y);
  const layouts = (await touchState(page)).layouts;
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction((n) => window.__PONCHO__!.touch().layouts > n && document.querySelector('canvas')!.getBoundingClientRect().width > 690, layouts);
  // No event from the finger: the stick keeps its push, its place across the glass and its height on it.
  await framesLater(page, 3);
  expect((await touchState(page)).stick).toBeCloseTo(0.49965, 3);
  await expectRingOnPage(page, landing.x, landing.y);
  // The same finger slides back to 1 CSS px right of the landing: inside the dead zone, so no push, and the ring stays.
  await slide(cdp, [{ x: 131, y: landing.y, id: 1 }]);
  expect((await stickAt(page, { stick: 0 })).stick).toBe(0);
  await expectRingOnPage(page, landing.x, landing.y);
  // Then 34 CSS px right of the landing again.
  await slide(cdp, [{ x: 164, y: landing.y, id: 1 }]);
  expect((await stickAt(page, { stick: 0.49965 })).stick).toBeCloseTo(0.49965, 3);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 the follow reads every coalesced sample of a move', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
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
  // hitch reports it. The centre follows to 52 right at the sample at 100 (past the leash of 48); read from the last sample alone it would
  // be at 7, the finger 48 from it, which is full speed. From the centre 52, the push is 3 CSS px: inside the dead zone, 0.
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
    return { stick: t.stick, x: t.ring!.x };
  });
  expect(seen.stick).toBe(0);
  expect(Math.abs(seen.x - (landing + 52 / g.k))).toBeLessThan(0.5);
  await page.evaluate((p) => document.querySelector('canvas')!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, pointerId: 77, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y })), at(55));
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 0);
});

test('GDD-CTL-03 the stick still steers where the browser has no coalesced samples', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // A page that is not a secure context (the dev server opened on a phone over plain http) has no `getCoalescedEvents`.
  await page.addInitScript(() => {
    delete (PointerEvent.prototype as { getCoalescedEvents?: unknown }).getCoalescedEvents;
  });
  await seedSettings(page, STICK);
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
  // 34 CSS px right of the landing: half speed.
  await slide(cdp, [{ x: landing.x + 34, y: landing.y, id: 1 }]);
  expect((await stickAt(page, { stick: 0.49965 })).stick).toBeCloseTo(0.49965, 3);
  await fingers(cdp, 'touchEnd', []);
  expect(errors).toEqual([]);
});

test('GDD-CTL-03 when the first steering finger lifts, the next takes over with no push', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const [first, second] = [123, 204];
  const y = g.heldY(g.row);
  await fingers(cdp, 'touchStart', [{ ...g.at(first), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  // The first finger pushes, so the stick is its own, and keeps it while it rests back at its landing.
  await slide(cdp, [{ ...g.at(first, 34), id: 1 }]);
  expect((await stickAt(page, { x: first, y, stick: 0.49965 })).stick).toBeCloseTo(0.49965, 3);
  await slide(cdp, [{ ...g.at(first), id: 1 }]);
  await stickAt(page, { x: first, y, stick: 0 });
  await fingers(cdp, 'touchStart', [
    { ...g.at(first), id: 1 },
    { ...g.at(second), id: 2 },
  ]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move,move');
  // The second finger slides 30 CSS px right: it neither steers nor moves the centre.
  await slide(cdp, [
    { ...g.at(first), id: 1 },
    { ...g.at(second, 30), id: 2 },
  ]);
  await framesLater(page, 3); // the frames that read both fingers where they are
  const both = await stickAt(page, { x: first, y });
  expect(both.stick).toBe(0);
  expect(both.claims).toEqual(['move', 'move']);
  // The first lifts (a `touchEnd` lists the point that lifts): the second takes over with the centre where it is now, so no push, not the 0.338
  // that 30 CSS px from its landing would read.
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ ...g.at(first), id: 1 }] });
  const after = await stickAt(page, { x: second + 30 / g.k, y });
  expect(after.stick).toBe(0);
  expect(after.claims).toEqual(['move']);
  // Then 41 CSS px right of that place: full.
  await slide(cdp, [{ ...g.at(second, 30 + TOUCH_STICK.fullCss), id: 2 }]);
  expect((await stickAt(page, { x: second + 30 / g.k, stick: 1 })).stick).toBe(1);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 the held stick moves to its new row when the screen is resized', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // A 16:9 screen with no bars, resized to a 4:3 one of the same width: a game px is as big on both, so the held centre's x is the same before and
  // after and the next read draws nothing again unless the stick's height changed; only that can put it on the new row.
  await page.setViewportSize({ width: 800, height: 450 });
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const cdp = await page.context().newCDPSession(page);
  const before = await stickGeometry(page);
  const landing = 150;
  const high = 100; // game px: higher than the stick goes, so its height is `heldAbove.max` above the screen's bottom edge on either screen
  expect(before.heldY(high)).toBeCloseTo((before.view.height - TOUCH_STICK.heldAbove.max) / before.k, 6);
  await fingers(cdp, 'touchStart', [{ ...before.at(landing, 0, high), id: 1 }]);
  await stickAt(page, { x: landing, y: before.heldY(high) });
  const layouts = (await api(page, () => window.__PONCHO__!.touch())).layouts;
  await page.setViewportSize({ width: 800, height: 600 });
  await page.waitForFunction((n) => window.__PONCHO__!.touch().layouts > n, layouts);
  const after = await stickGeometry(page);
  expect(after.k).toBeCloseTo(before.k, 9);
  expect(after.rest.y).toBeGreaterThan(before.rest.y + 10); // the new rest row is another one: the picture is lower, on a bar above and below
  // The finger is still down, where it landed on the glass: the ring is 97 CSS px above the new screen bottom, 600 - 97 = 503 on the page.
  const drawn = await stickAt(page, { x: landing, y: (after.view.height - TOUCH_STICK.heldAbove.max - after.box.y) / after.k });
  expect(drawn.y).toBeCloseTo((503 - after.box.y) / after.k, 5);
  await fingers(cdp, 'touchEnd', []);
});

test("GDD-CTL-03 the tip's outline is not drawn while a finger holds the stick", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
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

test('GDD-CTL-03 a finger that only rests does not keep the stick from the thumb', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const [palm, thumb] = [123, 204];
  const y = g.heldY(g.row);
  await fingers(cdp, 'touchStart', [{ ...g.at(palm), id: 1 }]);
  expect((await stickAt(page, { x: palm, y })).stick).toBe(0);
  // Another finger lands: no one pushes, so the stick is under the newest.
  await fingers(cdp, 'touchStart', [
    { ...g.at(palm), id: 1 },
    { ...g.at(thumb), id: 2 },
  ]);
  expect((await stickAt(page, { x: thumb, y })).stick).toBe(0);
  // It slides with the first still down, and steers.
  await slide(cdp, [
    { ...g.at(palm), id: 1 },
    { ...g.at(thumb, TOUCH_STICK.fullCss), id: 2 },
  ]);
  const seen = await stickAt(page, { x: thumb, y, stick: 1 });
  expect(seen.stick).toBe(1);
  expect(seen.claims).toEqual(['move', 'move']);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 a finger that slides on Jump does not take the stick from the thumb', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const jump = await buttonAt(page, 'jump');
  // A finger lands on Jump and slides 41 CSS px, on the stick's side a full push: it holds Jump alone, and the stick stays at rest.
  const slid = { x: jump.x - TOUCH_STICK.fullCss, y: jump.y, id: 1 };
  await fingers(cdp, 'touchStart', [{ x: jump.x, y: jump.y, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'jump');
  await slide(cdp, [slid]);
  await framesLater(page, 3);
  expect((await stickAt(page, { x: g.rest.x, y: g.rest.y })).stick).toBe(0);
  // The thumb lands with it still down, and steers.
  const landing = 150;
  await fingers(cdp, 'touchStart', [slid, { ...g.at(landing), id: 2 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'jump,move');
  await slide(cdp, [slid, { ...g.at(landing, TOUCH_STICK.fullCss), id: 2 }]);
  expect((await stickAt(page, { x: landing, stick: 1 })).claims).toEqual(['jump', 'move']);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 the stick and Jump work at the same time', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const jump = await buttonAt(page, 'jump');
  const landing = 150;
  await fingers(cdp, 'touchStart', [{ ...g.at(landing), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await slide(cdp, [{ ...g.at(landing, TOUCH_STICK.fullCss), id: 1 }]);
  expect((await stickAt(page, { stick: 1 })).stick).toBe(1);
  await fingers(cdp, 'touchStart', [
    { ...g.at(landing, TOUCH_STICK.fullCss), id: 1 },
    { x: jump.x, y: jump.y, id: 2 },
  ]);
  const both = await page.waitForFunction(() => {
    const d = window.__PONCHO__!;
    const t = d.touch();
    const s = d.state();
    return t.pressed.length > 0 && !s.grounded ? { pressed: [...t.pressed], stick: t.stick, vx: s.vx } : null;
  });
  const seen = (await both.jsonValue())!;
  expect(seen.pressed).toEqual(['jump']);
  expect(seen.stick).toBe(1);
  expect(seen.vx).toBeGreaterThan(0);
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 the buttons are drawn again only when what they show changes', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  const jump = await buttonAt(page, 'jump');
  const landing = 150;
  await fingers(cdp, 'touchStart', [{ ...g.at(landing), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  const thumb = { ...g.at(landing, TOUCH_STICK.fullCss), id: 1 };
  await slide(cdp, [thumb]);
  await stickAt(page, { x: landing, stick: 1 });
  await fingers(cdp, 'touchStart', [thumb, { x: jump.x, y: jump.y, id: 2 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().pressed.join() === 'jump');
  // Both fingers stay still: the drawing on the page is the same one ten frames later. A draw puts new elements in its place.
  const later = await page.evaluate(async () => {
    const drawn = [...document.querySelectorAll('g[data-id]')];
    for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
    const t = window.__PONCHO__!.touch();
    return { drawn: drawn.length, kept: drawn.filter((el) => el.isConnected).length, stick: t.stick, pressed: [...t.pressed] };
  });
  expect(later.drawn).toBeGreaterThan(0);
  expect(later).toEqual({ drawn: later.drawn, kept: later.drawn, stick: 1, pressed: ['jump'] });
  await fingers(cdp, 'touchEnd', []);
});

test('GDD-CTL-03 a finger that lands as the page moves the picture has the stick under it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  // L-133: the picture moves on the page and the finger lands in the same task, before any frame has laid the buttons out again.
  await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')!;
    canvas.style.transform = 'translateX(30px)';
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: 300, clientY: 310 }));
    for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
  });
  await expectRingOnPage(page, 300, 310);
  const seen = await touchState(page);
  expect(seen.claims).toEqual(['move']);
  expect(seen.stick).toBe(0);
  await page.evaluate(() => document.querySelector('canvas')!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: 300, clientY: 310 })));
});

test('GDD-CTL-03 a landing close to the glass edge draws with no error in the console', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  const errors = await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  // From 18 CSS px off the page's edge full speed outward comes at 14.4, 0.4 past the ring; from 20 at 16. A shape drawn with a negative size is
  // an error in the browser's console.
  let finger = 1;
  for (const x of [18, 20]) {
    const landing = { x, y: g.at(0).y };
    await fingers(cdp, 'touchStart', [{ ...landing, id: finger }]);
    await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
    await slide(cdp, [{ x: landing.x - 10, y: landing.y, id: finger++ }]);
    await page.waitForFunction(() => window.__PONCHO__!.touch().stick < 0);
    await framesLater(page, 3);
    await fingers(cdp, 'touchEnd', []);
    await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 0 && window.__PONCHO__!.touch().stick === 0);
  }
  expect(errors).toEqual([]);
});

/** What the recorder of the next test keeps of a frame: the frame's own time, the demonstration's step, what Poncho does and where the ring is. */
type DemoFrame = { ts: number; demo: number | null; stick: number; vx: number; x: number; ring: { x: number; y: number } };
/** Whether a ring is at (`x`, `y`) in game px, each within 0.5. */
const ringIs = (ring: { x: number; y: number }, x: number, y: number) => Math.abs(ring.x - x) < 0.5 && Math.abs(ring.y - y) < 0.5;

test('GDD-CTL-03 until it is learned the slide stick shows how it is used, and Poncho does not move by it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await openGame(page);
  expect((await touchState(page)).demo).toBeNull(); // not on the title
  await tapAt(page, 240, 60, true);
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
  const g = await stickGeometry(page);
  // Every frame until a whole cycle has gone by, the slide to the right in it from somewhere in its stretch on, or 700 steps.
  const seen = await page.evaluate(
    () =>
      new Promise<DemoFrame[]>((done) => {
        const d = window.__PONCHO__!;
        const out: DemoFrame[] = [];
        const until = d.ticks() + 700;
        let sawRight = false;
        const tick = (ts: number) => {
          const t = d.touch();
          const s = d.state();
          const last = out.at(-1)?.demo ?? null;
          out.push({ ts, demo: t.demo, stick: t.stick, vx: s.vx, x: s.x, ring: { ...t.ring! } });
          if (t.demo !== null && t.demo >= 18 && t.demo <= 113) sawRight = true;
          const wrapped = t.demo !== null && last !== null && t.demo < last && last >= 160;
          if ((wrapped && sawRight) || d.ticks() >= until) done(out);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  for (const f of seen) expect({ demo: f.demo === null, stick: f.stick, vx: f.vx, x: f.x }).toEqual({ demo: false, stick: 0, vx: 0, x: seen[0]!.x });
  const right = seen.filter((f) => f.demo! >= 18 && f.demo! <= 113);
  const left = seen.filter((f) => f.demo! >= 126 && f.demo! <= 201);
  expect(right.length).toBeGreaterThan(0);
  expect(left.length).toBeGreaterThan(0);
  // The slide to the right at the stick's place; to the left 160 CSS px further in and 20 higher.
  expect(right.filter((f) => !ringIs(f.ring, g.rest.x, g.rest.y))).toEqual([]);
  expect(left.filter((f) => !ringIs(f.ring, g.rest.x + 160 / g.k, g.rest.y - 20 / g.k))).toEqual([]);
  // Its speed, 60 steps a second: the steps gone by over the time gone by, from the first frame of the slide to the last of its cycle.
  const from = seen.indexOf(right[0]!);
  let to = from;
  while (to + 1 < seen.length && seen[to + 1]!.demo! >= seen[to]!.demo!) to++;
  const rate = (seen[to]!.demo! - seen[from]!.demo!) / (((seen[to]!.ts - seen[from]!.ts) * 60) / 1000);
  expect(rate).toBeGreaterThan(0.75);
  expect(rate).toBeLessThan(1.25);
  // A pause ends it, from its first frame on.
  const pause = await buttonAt(page, 'pause');
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    const out: (number | null)[] = [];
    window.__pausedDemo = out;
    let frame = 0;
    const tick = () => {
      if (d.playerPause().paused) out.push(d.touch().demo);
      if (out.length < 6 && ++frame < 900) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.touchscreen.tap(pause.x, pause.y);
  await page.waitForFunction(() => window.__pausedDemo!.length >= 6);
  expect(await page.evaluate(() => window.__pausedDemo)).toEqual([null, null, null, null, null, null]);
});

test('GDD-CTL-03 the demonstration plays under a finger that only rests, and its push ends it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await start(page, isMobile, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const g = await stickGeometry(page);
  const landing = 150;
  // The landing, the push, the return and the lift in one page loop with the page's own pointer events, so the push is seen on one frame alone
  // and teaches nothing, however slow the frames are: a learned stick would have no demonstration, whatever the finger does (L-042).
  const seen = await page.evaluate(
    async ({ down, out }) => {
      const d = window.__PONCHO__!;
      const canvas = document.querySelector('canvas')!;
      const send = (type: string, p: { x: number; y: number }) =>
        canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y }));
      const next = async () => {
        await new Promise((r) => requestAnimationFrame(r));
        const t = d.touch();
        return { demo: t.demo, stick: t.stick, claims: t.claims.join(), ring: t.ring!.x };
      };
      // The first frame that `is`, or the 600th read (the assertions then fail).
      const until = async (is: (f: Awaited<ReturnType<typeof next>>) => boolean) => {
        let f = await next();
        for (let i = 1; !is(f) && i < 600; i++) f = await next();
        return f;
      };
      send('pointerdown', down);
      const resting = [await until((f) => f.demo !== null), await until((f) => f.demo !== null && f.demo >= 20 && f.demo <= 110)] as const;
      send('pointermove', out);
      const push = await until((f) => f.stick !== 0);
      send('pointermove', down);
      const after: Awaited<ReturnType<typeof next>>[] = [];
      for (let i = 0; i < 10; i++) after.push(await next());
      send('pointerup', down);
      const lifted = await until((f) => f.demo !== null);
      return { resting, push, after, lifted };
    },
    { down: g.at(landing), out: g.at(landing, 24) },
  );
  // It rests: the demonstration plays, under the finger, and goes on.
  for (const f of seen.resting) {
    expect(f.claims).toBe('move');
    expect(Math.abs(f.ring - landing)).toBeLessThan(0.5);
    expect(f.stick).toBe(0);
    expect(f.demo).not.toBeNull();
  }
  expect(seen.resting[1].demo).toBeGreaterThanOrEqual(20);
  expect(seen.resting[1].demo).toBeLessThanOrEqual(110);
  // It slides 24: a walk, and the demonstration ends.
  expect(Math.abs(seen.push.stick - 0.267578)).toBeLessThan(0.005);
  expect(seen.push.demo).toBeNull();
  // Back to its landing: no push, and no demonstration while the finger is down.
  expect(seen.after.map((f) => ({ demo: f.demo, stick: f.stick, claims: f.claims }))).toEqual(Array.from({ length: 10 }, () => ({ demo: null, stick: 0, claims: 'move' })));
  // Lifted, it starts again: the push has not taught the stick.
  expect(seen.lifted.demo).toBe(0);
});

test('GDD-CTL-03 after a push and a lift the demonstration plays again from its start', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await start(page, isMobile, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const g = await stickGeometry(page);
  await page.waitForFunction(() => (window.__PONCHO__!.touch().demo ?? 0) >= 30);
  const seen = await flicks(page, g.at(150), g.at(150, 24), [7, 12, 5]);
  expect(seen.filter((f) => f.stick !== 0 && f.demo !== null)).toEqual([]);
  // The frames on which the demonstration comes back after a frame without it: once after each lift, each at its first step.
  const back = seen.filter((f, i) => i > 0 && f.demo !== null && seen[i - 1]!.demo === null).map((f) => f.demo);
  expect(back).toEqual([0, 0, 0]);
});

/** The part of the saved game (GDD-PRG-02) the learned stick is kept in. */
type StoredStick = { settings: { stickTaught?: boolean } };
/** Whether the settings as saved say the stick is learned. */
const savedTaught = (page: Page) =>
  page.evaluate(() => {
    const saved: StoredStick = JSON.parse(localStorage.getItem('poncho-siete-vidas')!);
    return saved.settings.stickTaught === true;
  });
/** The demonstration's step on every frame of the next `n` steps, read in the page (L-073). */
const demoOver = (page: Page, n: number) =>
  page.evaluate(
    (count) =>
      new Promise<(number | null)[]>((done) => {
        const d = window.__PONCHO__!;
        const until = d.ticks() + count;
        const out: (number | null)[] = [];
        const tick = () => {
          out.push(d.touch().demo);
          if (d.ticks() < until) requestAnimationFrame(tick);
          else done(out);
        };
        requestAnimationFrame(tick);
      }),
    n,
  );

test('GDD-CTL-03 steering teaches the slide stick: no demonstration from then on, after a reload too, and it is saved once', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // The save is put there only when there is none, so the reload keeps what the game saved; every write of the storage is counted.
  await page.addInitScript(([key, text]) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, text);
  }, ['poncho-siete-vidas', JSON.stringify({ version: 1, settings: { movement: 'stick' } })] as const);
  await page.addInitScript(() => {
    window.__sets = 0;
    const write: (this: Storage, key: string, value: string) => void = Reflect.get(Storage.prototype, 'setItem');
    Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
      window.__sets!++;
      write.call(this, key, value);
    };
  });
  await start(page, isMobile, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await page.evaluate(() => window.__PONCHO__!.teleport(40, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded && window.__PONCHO__!.touch().demo !== null);
  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  await fingers(cdp, 'touchStart', [{ ...g.at(150), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  const full = page.waitForFunction(() => {
    if (window.__PONCHO__!.touch().stick !== 1) return null;
    const saved: StoredStick = JSON.parse(localStorage.getItem('poncho-siete-vidas')!);
    return { taught: saved.settings.stickTaught === true };
  });
  await slide(cdp, [{ ...g.at(150, TOUCH_STICK.fullCss), id: 1 }]);
  expect((await (await full).jsonValue())!.taught).toBe(false); // not on the first push
  // The finger stays until the game has saved that the stick is learned.
  const learned = await page.waitForFunction(() => {
    const saved: StoredStick = JSON.parse(localStorage.getItem('poncho-siete-vidas')!);
    return saved.settings.stickTaught === true ? { sets: window.__sets! } : null;
  });
  const { sets } = (await learned.jsonValue())!;
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 0);
  expect((await demoOver(page, 30)).filter((d) => d !== null)).toEqual([]);
  expect(await page.evaluate(() => window.__sets)).toBe(sets); // saved once
  await page.waitForFunction(() => window.__PONCHO__!.touch().faded);

  await page.reload();
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  await tapAt(page, 240, 60, true);
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
  expect((await demoOver(page, 30)).filter((d) => d !== null)).toEqual([]);
  expect(await savedTaught(page)).toBe(true);
  await page.waitForFunction(() => window.__PONCHO__!.touch().faded);
});

/** What the recorder of the fading test keeps of a frame. */
type FadeFrame = { title: boolean; faded: boolean; claims: number; alphas: number[] };

test('GDD-CTL-03 once learned, the idle slide stick fades in play and is bright under a finger', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, STICK);
  await openGame(page);
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    const out: FadeFrame[] = [];
    window.__fadeFrames = out;
    const tick = () => {
      const t = d.touch();
      out.push({ title: d.titleDrawn().shown, faded: t.faded, claims: t.claims.length, alphas: [...t.styleAlphas] });
      if (out.length < 3000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.waitForFunction(() => window.__fadeFrames!.length > 2);
  await tapAt(page, 240, 60, true);
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.touch().faded);
  const read = () => page.evaluate(() => window.__fadeFrames!);
  const before = await read();
  const first = before.findIndex((f) => !f.title);
  expect(first).toBeGreaterThan(0);
  for (const f of before.slice(0, first + 1)) expect(f.faded).toBe(false);
  expect(before.find((f) => f.faded)!.alphas).not.toEqual(before[first]!.alphas);

  const cdp = await page.context().newCDPSession(page);
  const g = await stickGeometry(page);
  await fingers(cdp, 'touchStart', [{ ...g.at(150), id: 1 }]);
  await page.waitForFunction(() => window.__fadeFrames!.at(-1)!.claims === 1);
  await framesLater(page, 3);
  const held = (await read()).filter((f) => f.claims === 1);
  expect(held.length).toBeGreaterThan(1);
  expect(held.filter((f) => f.faded)).toEqual([]); // from the frame of its claim on
  const from = (await read()).length;
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction((n) => window.__fadeFrames!.slice(n).some((f) => f.claims === 0 && f.faded), from);
  const lifted = (await read()).slice(from).filter((f) => f.claims === 0);
  expect(lifted[0]!.faded).toBe(false);
});

test('GDD-CTL-03 a key stops the demonstration, and a stick not learned never fades', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await start(page, isMobile, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.touch().demo !== null);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.touch().demo === null);
  const seen = await page.evaluate(
    () =>
      new Promise<{ demo: number | null; faded: boolean }[]>((done) => {
        const d = window.__PONCHO__!;
        const until = d.ticks() + 80;
        const out: { demo: number | null; faded: boolean }[] = [];
        const tick = () => {
          const t = d.touch();
          out.push({ demo: t.demo, faded: t.faded });
          if (d.ticks() < until) requestAnimationFrame(tick);
          else done(out);
        };
        tick();
      }),
  );
  expect(seen.filter((f) => f.demo !== null || f.faded)).toEqual([]);
});

test('GDD-CTL-03 the debug pause holds the demonstration on its step', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await start(page, isMobile, '/?level=sandbox');
  const at = await holdDemo(page, 72, 112);
  const later = await page.evaluate(async () => {
    for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
    return window.__PONCHO__!.touch().demo;
  });
  expect(later).toBe(at);
  await page.evaluate(() => window.__PONCHO__!.pause(false));
  await page.waitForFunction((was) => window.__PONCHO__!.touch().demo !== null && window.__PONCHO__!.touch().demo !== was, at);
});

declare global {
  interface Window {
    /** The demonstration's step on each paused frame, the writes of the storage, and the frames of the fading test. */
    __pausedDemo?: (number | null)[];
    __sets?: number;
    __fadeFrames?: FadeFrame[];
  }
}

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
  const errors = await bootWithButtons(page);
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
  const errors = await bootWithButtons(page);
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
  await bootWithButtons(page);

  // 800 x 450 and no insets: Left and Right 58 and 146 in from the left edge, Jump 64 and Claw 157 in from the right, the row 74 up from the bottom.
  await waitCentres(page, { left: [58, 376], right: [146, 376], claw: [643, 368], jump: [736, 376], pause: [764, 34] });

  // GDD-UI-01: the HUD without a notch: the first life's sprite 2 px left of and 2.5 above its box at (8, 8).
  const hud = () => api(page, () => ({ life: window.__PONCHO__!.hudOutlines()[0]!, hilos: window.__PONCHO__!.hudHilos() }));
  expect(await hud()).toMatchObject({ life: { x: 6, y: 5.5 }, hilos: { top: 9 } });

  await insetsTo(cdp, { left: 40 }); // 24 game px
  // A 40 px inset on the left moves the pair in by 40 CSS px, and nothing on the right.
  await page.waitForFunction(() => window.__PONCHO__!.touch().insets.left === 24);
  await waitCentres(page, { left: [98, 376], right: [186, 376], claw: [643, 368], jump: [736, 376], pause: [764, 34] });
  // GDD-UI-01: the lives move in by the left inset, the hilo counter stays.
  expect(await hud()).toMatchObject({ life: { x: 30, y: 5.5 }, hilos: { top: 9 } });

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
  // GDD-UI-01: the lives and the hilo counter move down by the top inset.
  expect(await hud()).toMatchObject({ life: { x: 6, y: 23.5 }, hilos: { top: 27 } });
  const pause = await buttonAt(page, 'pause');
  await page.touchscreen.tap(pause.x, pause.y);
  await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused);
  await page.touchscreen.tap(pause.x, pause.y); // and it resumes
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);

  await insetsTo(cdp, {});
  await waitCentres(page, { left: [58, 376], right: [146, 376], claw: [643, 368], jump: [736, 376], pause: [764, 34] });
});

test('GDD-UI-01 safe area: the boss bar and the tip\'s plate move down by the top inset', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 800, height: 450 });
  const cdp = await page.context().newCDPSession(page);
  await boot(page, '/?level=1-4');
  const bar = () => api(page, () => window.__PONCHO__!.bossBar());
  expect(await bar()).toMatchObject({ shown: true, nameY: 10, pipTop: 18, pips: 3 });
  await insetsTo(cdp, { top: 30 }); // 18 game px
  await page.waitForFunction(() => window.__PONCHO__!.touch().insets.top === 18);
  expect(await bar()).toMatchObject({ shown: true, nameY: 28, pipTop: 36, pips: 3 });

  await boot(page, '/'); // 0-1's first tip, with the inset still there
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1);
  expect((await api(page, () => window.__PONCHO__!.tip())).box.y).toBe(44);
  await insetsTo(cdp, {});
  await page.waitForFunction(() => window.__PONCHO__!.touch().insets.top === 0);
  expect((await api(page, () => window.__PONCHO__!.tip())).box.y).toBe(26);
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
test('GDD-CTL-03 one button layer on the page after the next level, and none on the map until a level is back', async ({ page, isMobile }) => {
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
  // The pause menu's Map row, by taps: the map has no buttons, and the title it goes back to has one layer.
  const pause = await buttonAt(page, 'pause');
  await page.touchscreen.tap(pause.x, pause.y);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  const map = (await api(page, () => window.__PONCHO__!.pauseMenu())).find((r) => r.item === 'map')!;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await page.touchscreen.tap(box.x + (map.x + map.w / 2) * k, box.y + (map.y + map.h / 2) * k);
  await onMap(page);
  expect(await layers()).toBe(0);
  await mapToTitle(page);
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
  expect(layer).toEqual({ pointer: 'none', aria: 'true', position: 'fixed', zIndex: '1', groups: ['buttons', 'tip'], drawn: ['stick', 'claw', 'jump', 'pause'] });
});

test('GDD-CTL-03 the buttons are drawn where they were laid out on a screen with bars above and below the picture', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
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
  // The cream icon at alpha 0.6 is lighter than the bar on every channel. The bar there is the dark weave of the bars beside the picture
  // (GDD-ART-07), past their serape edge: the page's night (#1D1428) or the weave's tone (#2A1C38).
  expect(lit!.r - plain!.r).toBeGreaterThanOrEqual(40);
  expect(lit!.g - plain!.g).toBeGreaterThanOrEqual(40);
  expect(lit!.b - plain!.b).toBeGreaterThanOrEqual(40);
  expect(nearHex(plain!, '#1D1428', 3) || nearHex(plain!, '#2A1C38', 3), JSON.stringify(plain)).toBe(true);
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
  await bootWithButtons(page);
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
