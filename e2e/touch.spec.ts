import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { boot } from './helpers';

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);

/** Where the centre of a touch button is on the page, in CSS px. */
async function buttonAt(page: Page, id: 'left' | 'right' | 'jump' | 'claw' | 'stick' | 'mode' | 'pause') {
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
  expect(new Set(touch.buttons.map((b) => b.id))).toEqual(new Set(isMobile ? ['left', 'right', 'jump', 'claw', 'mode', 'pause'] : []));
  expect(touch.buttons).toHaveLength(isMobile ? 6 : 0);
});

test('GDD-CTL-03 every touch button is at least 48 CSS px on screen', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  for (const id of ['left', 'right', 'jump', 'claw', 'mode', 'pause'] as const) {
    const b = await buttonAt(page, id);
    expect(b.widthCss).toBeGreaterThanOrEqual(48);
    expect(b.heightCss).toBeGreaterThanOrEqual(48);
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
  for (const id of ['left', 'right', 'jump', 'claw', 'mode', 'pause'] as const) {
    const b = await buttonAt(page, id);
    expect(b.widthCss).toBeGreaterThanOrEqual(48);
    expect(b.heightCss).toBeGreaterThanOrEqual(48);
  }
});

/** Taps the mode switch with a real touch and waits for the zone to change. */
async function switchTo(page: Page, cdp: CDPSession, mode: 'buttons' | 'stick') {
  const sw = await buttonAt(page, 'mode');
  await fingers(cdp, 'touchStart', [{ x: sw.x, y: sw.y, id: 9 }]);
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction((m) => window.__PONCHO__!.touch().mode === m, mode);
}

test('GDD-CTL-03 the mode switch swaps the buttons for the slide stick and back, and the choice survives a reload', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  const cdp = await page.context().newCDPSession(page);
  expect((await api(page, () => window.__PONCHO__!.touch())).mode).toBe('buttons');
  await switchTo(page, cdp, 'stick');
  expect(new Set((await api(page, () => window.__PONCHO__!.touch())).buttons.map((b) => b.id))).toEqual(new Set(['stick', 'jump', 'claw', 'mode', 'pause']));
  await page.reload();
  await boot(page);
  expect((await api(page, () => window.__PONCHO__!.touch())).mode).toBe('stick');
  await switchTo(page, cdp, 'buttons');
  expect(new Set((await api(page, () => window.__PONCHO__!.touch())).buttons.map((b) => b.id))).toEqual(new Set(['left', 'right', 'jump', 'claw', 'mode', 'pause']));
});

test('GDD-CTL-03 sliding the finger right of the stick centre runs right, slower near the centre than at the end', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  const cdp = await page.context().newCDPSession(page);
  await switchTo(page, cdp, 'stick');
  const track = await buttonAt(page, 'stick');
  let finger = 1;
  const speedAt = async (frac: number, steers = true) => {
    await page.evaluate(() => window.__PONCHO__!.teleport(280, 224));
    await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
    // A new finger each time, so the browser never takes it for the last one moved (slow frames can put a lift and the next
    // touch in one frame).
    await fingers(cdp, 'touchStart', [{ x: track.x + frac * (track.widthCss / 2), y: track.y, id: finger++ }]);
    // Counted in simulation steps from the frame the stick reads this finger, however slow the frames (L-042): 0.3 s is long
    // enough to reach that stick position's top speed. A finger in the dead zone never moves the stick.
    if (steers) await page.waitForFunction((sign) => Math.sign(window.__PONCHO__!.touch().stick) === sign, Math.sign(frac));
    // His top speed the way the stick points, over the next 18 steps, sampled on every frame in the page: a late poll could
    // otherwise run him on into the spikes at x 320 and read their knockback.
    const vx = await page.evaluate(
      (sign) =>
        new Promise<number>((done) => {
          const p = window.__PONCHO__!;
          const until = p.ticks() + 18;
          let top = 0;
          const tick = () => {
            const v = p.state().vx;
            if (sign === 0 ? Math.abs(v) > Math.abs(top) : sign * v > sign * top) top = v;
            if (p.ticks() < until) requestAnimationFrame(tick);
            else done(top);
          };
          tick();
        }),
      steers ? Math.sign(frac) : 0,
    );
    await fingers(cdp, 'touchEnd', []);
    // The lift has been read before the next finger goes down.
    await page.waitForFunction(() => window.__PONCHO__!.touch().stick === 0 && window.__PONCHO__!.state().vx === 0);
    return vx;
  };
  const slow = await speedAt(0.6); // 0.5 of full speed (dead zone 0.2)
  const full = await speedAt(1);
  expect(slow).toBeCloseTo(60, 0);
  expect(full).toBeCloseTo(120, 0);
  expect(await speedAt(0.1, false)).toBe(0); // inside the dead zone
  expect(await speedAt(-1)).toBeCloseTo(-120, 0);
});

test('GDD-CTL-03 a finger that slides from the stick onto the mode switch does not flip the mode', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  const cdp = await page.context().newCDPSession(page);
  await switchTo(page, cdp, 'stick');
  const track = await buttonAt(page, 'stick');
  const sw = await buttonAt(page, 'mode');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: track.x, y: track.y, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sw.x, y: sw.y, id: 1 }] });
  await page.waitForTimeout(300);
  expect((await api(page, () => window.__PONCHO__!.touch())).mode).toBe('stick');
  await fingers(cdp, 'touchEnd', []);
  // and a finger that stays on the switch flips it once, not every frame
  await fingers(cdp, 'touchStart', [{ x: sw.x, y: sw.y, id: 2 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'buttons');
  await page.waitForTimeout(300);
  expect((await api(page, () => window.__PONCHO__!.touch())).mode).toBe('buttons');
  await fingers(cdp, 'touchEnd', []);
});

// GDD-CTL-03 safe-area insets

/** Makes the browser report these safe-area insets (CSS px) as `env(safe-area-inset-*)`; `{}` clears them. */
const insetsTo = (cdp: CDPSession, insets: { left?: number; right?: number; top?: number; bottom?: number }) =>
  cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
const touchState = (page: Page) => api(page, () => window.__PONCHO__!.touch());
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
  const at = (id: string) => touch.buttons.find((b) => b.id === id);
  expect(at('jump')).toMatchObject({ x: 418, y: 193, w: 56, h: 56 });
  expect(at('left')).toMatchObject({ x: 6, y: 209, w: 40, h: 40 });
  expect(at('right')).toMatchObject({ x: 50, y: 209, w: 40, h: 40 });
  expect(at('claw')).toMatchObject({ x: 374, y: 209, w: 40, h: 40 });
  expect(at('mode')).toMatchObject({ x: 6, y: 165, w: 40, h: 40 });
  expect(at('pause')).toMatchObject({ x: 440, y: 6, w: 34, h: 34 });
  await page.evaluate(() => window.__PONCHO__!.teleport(280, 224)); // open ground, as the two-finger test
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const jump = await buttonAt(page, 'jump');
  await fingers(cdp, 'touchStart', [{ x: jump.x, y: jump.y, id: 1 }]);
  await page.waitForFunction(() => !window.__PONCHO__!.state().grounded);
  await fingers(cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  await page.waitForFunction(() => !window.__PONCHO__!.state().jumpWasHeld); // a step has seen the release (L-022)
  // Game (446, 256) is inside where the jump button was and below where it is now, in the inset strip: the touch zones reach over it
  // (GDD-CTL-03 "Touch zones"), and Jump is the nearest button there, so it presses Jump.
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await fingers(cdp, 'touchStart', [{ x: box.x + 446 * k, y: box.y + 256 * k, id: 2 }]);
  await page.waitForFunction(() => JSON.stringify(window.__PONCHO__!.touch().pressed) === '["jump"]');
  await page.waitForFunction(() => !window.__PONCHO__!.state().grounded);
  await fingers(cdp, 'touchEnd', []);
  expect(errors).toEqual([]);
});

test('GDD-CTL-03 safe area: the buttons move in the frames after the insets change, and back', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 800, height: 450 }); // a 16:9 screen: no bars, 800 / 480 CSS px per game px
  const cdp = await page.context().newCDPSession(page);
  await boot(page);
  const box = (id: string) => api(page, () => window.__PONCHO__!.touch()).then((t) => t.buttons.find((b) => b.id === id)!);

  await insetsTo(cdp, { left: 40 }); // 24 game px
  await page.waitForFunction(() => {
    const t = window.__PONCHO__!.touch();
    return t.insets.left === 24 && t.buttons.find((b) => b.id === 'left')!.x === 30;
  });
  expect([(await box('mode')).x, (await box('claw')).x, (await box('jump')).x]).toEqual([30, 374, 418]);

  await insetsTo(cdp, { right: 40 });
  // L-033: from the first frame the moved buttons show, the hilo counter already ends 6 px left of the moved pause button (GDD-UI-01).
  const first = await page.waitForFunction(() => {
    const t = window.__PONCHO__!.touch();
    if (t.insets.right !== 24) return null;
    return { counter: window.__PONCHO__!.hudHilos().right, pause: t.buttons.find((b) => b.id === 'pause')!.x };
  });
  expect(await first.jsonValue()).toEqual({ counter: 415, pause: 421 });
  await page.waitForFunction(() => {
    const t = window.__PONCHO__!.touch();
    return t.insets.right === 24 && t.insets.left === 0 && t.buttons.find((b) => b.id === 'left')!.x === 6;
  });
  expect([(await box('jump')).x, (await box('claw')).x, (await box('pause')).x]).toEqual([394, 350, 421]);
  expect((await api(page, () => window.__PONCHO__!.hudHilos())).right).toBe(415); // 6 left of the pause button (GDD-UI-01)

  await insetsTo(cdp, { top: 30 }); // 18 game px
  await page.waitForFunction(() => {
    const p = window.__PONCHO__!.touch().buttons.find((b) => b.id === 'pause')!;
    return p.y === 24 && p.x === 445;
  });
  const pause = await box('pause');
  const canvas = (await page.locator('canvas').boundingBox())!;
  const k = canvas.width / 480;
  await page.touchscreen.tap(canvas.x + (pause.x + pause.w / 2) * k, canvas.y + (pause.y + pause.h / 2) * k);
  await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused);
  await page.touchscreen.tap(canvas.x + (pause.x + pause.w / 2) * k, canvas.y + (pause.y + pause.h / 2) * k); // and it resumes
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);

  await insetsTo(cdp, {});
  await page.waitForFunction(() => {
    const b = window.__PONCHO__!.touch().buttons;
    const at = (id: string) => b.find((x) => x.id === id)!;
    return at('jump').x === 418 && at('jump').y === 208 && at('left').x === 6 && at('left').y === 224 && at('pause').x === 445 && at('pause').y === 6;
  });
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
