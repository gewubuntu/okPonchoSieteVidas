import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { boot, BUTTONS, bootWithButtons, openGame, seedSettings } from './helpers';

// GDD-CTL-03 "Touch zones": a drawn button is a hint, and the zone around it is the button. Fingers are held with real touch events
// through the browser (CDP), so they stay down across frames (L-032). Time is counted in simulation steps (L-042).

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
const ticks = (page: Page) => api(page, () => window.__PONCHO__!.ticks());
/** Waits until `n` more simulation steps have run (L-042). */
async function steps(page: Page, n: number): Promise<void> {
  const t = await ticks(page);
  await page.waitForFunction((t0) => window.__PONCHO__!.ticks() >= t0, t + n);
}

type Id = 'left' | 'right' | 'jump' | 'claw' | 'stick' | 'pause';
/** Where things are on the page: the canvas's box, game px to CSS px, and each button's box in game px. */
async function page2(page: Page) {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480; // CSS px per game px
  const buttons = (await api(page, () => window.__PONCHO__!.touch())).buttons;
  const b = (id: Id) => buttons.find((x) => x.id === id)!;
  const css = (x: number, y: number) => ({ x: box.x + x * k, y: box.y + y * k });
  const centre = (id: Id) => css(b(id).x + b(id).w / 2, b(id).y + b(id).h / 2);
  return { box, k, b, css, centre };
}

/** Real touch events through the browser. `touchStart` and `touchMove` list every finger down after the event. */
const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[] = []) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : points });
/** Waits until the buttons drawn as pressed are exactly these. */
const pressedIs = (page: Page, ids: string[]) =>
  page.waitForFunction((want) => {
    const got: readonly string[] = window.__PONCHO__!.touch().pressed;
    return got.length === want.length && want.every((id) => got.includes(id));
  }, ids);
const claimsAre = (page: Page, claims: string[]) =>
  page.waitForFunction((want) => JSON.stringify(window.__PONCHO__!.touch().claims) === JSON.stringify(want), claims);
/** Open ground in the sandbox, as `e2e/touch.spec.ts` uses: room to run either way and nothing overhead. */
async function onOpenGround(page: Page): Promise<void> {
  await page.evaluate(() => window.__PONCHO__!.teleport(280, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
}

/**
 * Over the next `n` steps, read in the page on every frame (L-073): the largest number of buttons drawn as pressed, whether Poncho was ever
 * off the ground, his x at the start and at the end, and the claw's swings and phases seen.
 */
const watch = (page: Page, n: number) =>
  page.evaluate(
    (count) =>
      new Promise<{ pressed: number; airborne: boolean; x0: number; x1: number; swings: number; phases: string[] }>((done) => {
        const p = window.__PONCHO__!;
        const until = p.ticks() + count;
        const out = { pressed: 0, airborne: false, x0: p.state().x, x1: p.state().x, swings: p.swings(), phases: [] as string[] };
        const swings0 = p.swings();
        const tick = () => {
          out.pressed = Math.max(out.pressed, p.touch().pressed.length);
          if (!p.state().grounded) out.airborne = true;
          if (!out.phases.includes(p.claw())) out.phases.push(p.claw());
          out.x1 = p.state().x;
          out.swings = p.swings() - swings0;
          if (p.ticks() < until) requestAnimationFrame(tick);
          else done(out);
        };
        tick();
      }),
    n,
  );

test('GDD-CTL-03 touch zones: a finger on the bar left of the picture runs Poncho left', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const errors = await bootWithButtons(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { box, centre } = await page2(page);
  expect(box.x).toBeGreaterThan(0); // there is a bar
  await touch(cdp, 'touchStart', [{ x: box.x / 2, y: centre('left').y, id: 1 }]);
  await pressedIs(page, ['left']);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx < 0);
  await touch(cdp, 'touchEnd');
  await pressedIs(page, []);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx === 0);
  expect(errors).toEqual([]);
});

test('GDD-CTL-03 touch zones: a finger on the bar right of the picture jumps', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { box, centre } = await page2(page);
  const right = page.viewportSize()!.width;
  const edge = box.x + box.width;
  expect(right).toBeGreaterThan(edge); // there is a bar
  await touch(cdp, 'touchStart', [{ x: (edge + right) / 2, y: centre('jump').y, id: 1 }]);
  await pressedIs(page, ['jump']);
  await page.waitForFunction(() => !window.__PONCHO__!.state().grounded);
  await touch(cdp, 'touchEnd');
});

test('GDD-CTL-03 touch zones: a finger in the gap between Left and Right and one in the strip under Left both press', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
  const cdp = await page.context().newCDPSession(page);
  const { b, css } = await page2(page);
  const left = b('left');
  const line = (left.x + left.w + b('right').x) / 2;
  await touch(cdp, 'touchStart', [{ ...css(line + 1, left.y + left.h / 2), id: 1 }]);
  await pressedIs(page, ['right']);
  await touch(cdp, 'touchEnd');
  await pressedIs(page, []);
  await touch(cdp, 'touchStart', [{ ...css(left.x + left.w / 2, left.y + left.h + 3), id: 2 }]);
  await pressedIs(page, ['left']);
  await touch(cdp, 'touchEnd');
});

test('GDD-CTL-03 touch zones: sliding from Left across the line to Right turns Poncho without lifting', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { centre } = await page2(page);
  await touch(cdp, 'touchStart', [{ ...centre('left'), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx < 0);
  await touch(cdp, 'touchMove', [{ ...centre('right'), id: 1 }]);
  await pressedIs(page, ['right']);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx > 0);
  expect((await api(page, () => window.__PONCHO__!.touch())).claims).toEqual(['move']);
  await touch(cdp, 'touchEnd');
});

test('GDD-CTL-03 touch zones: a finger that slides off Jump keeps Jump held', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { box, b, centre, k } = await page2(page);
  const jump = centre('jump');
  await touch(cdp, 'touchStart', [{ ...jump, id: 1 }]);
  await pressedIs(page, ['jump']);
  await touch(cdp, 'touchMove', [{ x: jump.x, y: box.y + b('jump').y * k - 40, id: 1 }]); // 40 CSS px above Jump's box
  await frames(page);
  expect((await api(page, () => window.__PONCHO__!.touch())).pressed).toEqual(['jump']);
  await touch(cdp, 'touchMove', [{ x: box.x + box.width / 2, y: box.y + 4, id: 1 }]); // the picture's middle, at the top
  await frames(page);
  const now = await api(page, () => window.__PONCHO__!.touch());
  expect(now.pressed).toEqual(['jump']);
  expect(now.claims).toEqual(['jump']);
  await touch(cdp, 'touchEnd');
});

test('GDD-CTL-03 touch zones: a finger that slides from Jump onto Claw does not swing the claw', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { centre } = await page2(page);
  await touch(cdp, 'touchStart', [{ ...centre('jump'), id: 1 }]);
  await pressedIs(page, ['jump']);
  await touch(cdp, 'touchMove', [{ ...centre('claw'), id: 1 }]);
  const seen = await watch(page, 30);
  expect(seen.swings).toBe(0);
  expect(seen.phases).toEqual(['idle']);
  expect((await api(page, () => window.__PONCHO__!.touch())).pressed).toEqual(['jump']);
  await touch(cdp, 'touchEnd');
});

test('GDD-CTL-03 touch zones: the nearest button wins: above Jump is Jump, left of Claw is Claw', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { b, css } = await page2(page);
  const [jump, claw] = [b('jump'), b('claw')];
  await touch(cdp, 'touchStart', [{ ...css(jump.x + jump.w / 2, jump.y - 30), id: 1 }]);
  await pressedIs(page, ['jump']);
  await touch(cdp, 'touchEnd');
  await pressedIs(page, []);
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded && !window.__PONCHO__!.state().jumpWasHeld); // a step saw the release (L-022)
  const swings = await api(page, () => window.__PONCHO__!.swings());
  await touch(cdp, 'touchStart', [{ ...css(claw.x - 30, claw.y + claw.h / 2), id: 2 }]);
  await pressedIs(page, ['claw']);
  await page.waitForFunction((n) => window.__PONCHO__!.swings() === n + 1, swings);
  await touch(cdp, 'touchEnd');
});

test('GDD-CTL-03 touch zones: the upper third and a finger on an element laid over the page press nothing', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
  const cdp = await page.context().newCDPSession(page);
  const { css, centre } = await page2(page);
  await touch(cdp, 'touchStart', [{ ...css(120, 60), id: 1 }]);
  await claimsAre(page, ['none']);
  await frames(page);
  expect((await api(page, () => window.__PONCHO__!.touch())).pressed).toEqual([]);
  await touch(cdp, 'touchEnd');
  await claimsAre(page, []);
  // A window laid over the bottom-left quarter of the page, above the canvas.
  await page.evaluate(() => {
    const div = document.createElement('div');
    div.id = 'over';
    div.style.cssText = 'position:fixed;left:0;bottom:0;width:50vw;height:50vh;z-index:10;background:rgba(0,0,0,0.2)';
    document.body.appendChild(div);
  });
  await touch(cdp, 'touchStart', [{ ...centre('left'), id: 2 }]);
  await frames(page);
  const over = await api(page, () => window.__PONCHO__!.touch());
  expect(over.claims).toEqual([]);
  expect(over.pressed).toEqual([]);
  await touch(cdp, 'touchEnd');
  await page.evaluate(() => document.getElementById('over')!.remove());
  await touch(cdp, 'touchStart', [{ ...centre('left'), id: 3 }]);
  await pressedIs(page, ['left']);
  await touch(cdp, 'touchEnd');
});

test("GDD-CTL-03 touch zones: a finger on the page beside the game's own element still presses", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
  const cdp = await page.context().newCDPSession(page);
  const y = (await page2(page)).centre('left').y;
  const under = () => page.evaluate((at) => document.elementFromPoint(20, at)!.tagName, y);
  // The game's element drawn in from the left edge, as where a browser's own bars leave part of the page bare: first the body is there.
  await page.evaluate(() => (document.getElementById('game')!.style.left = '60px'));
  expect(await under()).toBe('BODY');
  await touch(cdp, 'touchStart', [{ x: 20, y, id: 1 }]);
  await pressedIs(page, ['left']);
  await touch(cdp, 'touchEnd');
  await pressedIs(page, []);
  // Then, with the body shorter than the page, the page's root element.
  await page.evaluate(() => (document.body.style.height = '10px'));
  expect(await under()).toBe('HTML');
  await touch(cdp, 'touchStart', [{ x: 20, y, id: 2 }]);
  await pressedIs(page, ['left']);
  await touch(cdp, 'touchEnd');
  await pressedIs(page, []);
});

test('GDD-CTL-03 touch zones: a finger whose lift the browser never reported stops pressing when the next first finger goes down', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { centre } = await page2(page);
  // A finger goes down on Left, and no up or cancel follows: a pointer event alone, as the page sees a touch whose end is lost.
  await page.evaluate(({ x, y }) => {
    const init = { bubbles: true, cancelable: true, composed: true, pointerId: 50, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y };
    document.querySelector('canvas')!.dispatchEvent(new PointerEvent('pointerdown', init));
  }, centre('left'));
  await pressedIs(page, ['left']);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx < 0);
  // The next touch is the browser's first finger again: only it presses.
  await touch(cdp, 'touchStart', [{ ...centre('jump'), id: 1 }]);
  await pressedIs(page, ['jump']);
  await claimsAre(page, ['jump']);
  // A second finger beside it is no first finger, and drops nothing.
  await touch(cdp, 'touchStart', [{ ...centre('jump'), id: 1 }, { ...centre('right'), id: 2 }]);
  await pressedIs(page, ['jump', 'right']);
  await claimsAre(page, ['jump', 'move']);
  // Nor is a mouse press, though a mouse is always its kind's first pointer: here in the upper third, where it claims nothing.
  const { css } = await page2(page);
  const up = css(240, 40);
  await page.mouse.move(up.x, up.y);
  await page.mouse.down();
  await claimsAre(page, ['jump', 'move', 'none']);
  await page.mouse.up();
  await claimsAre(page, ['jump', 'move']);
  await touch(cdp, 'touchEnd');
  await pressedIs(page, []);
});

test('GDD-CTL-03 touch zones: a first finger on a window laid over the page also ends a finger whose lift was never reported', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { centre } = await page2(page);
  await page.evaluate(({ x, y }) => {
    const init = { bubbles: true, cancelable: true, composed: true, pointerId: 50, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y };
    document.querySelector('canvas')!.dispatchEvent(new PointerEvent('pointerdown', init));
  }, centre('left'));
  await pressedIs(page, ['left']);
  // A window over the right half of the page: the next first finger goes down on it, anywhere on the page but not on the game.
  await page.evaluate(() => {
    const div = document.createElement('div');
    div.style.cssText = 'position:fixed;right:0;top:0;width:50vw;height:100vh;z-index:10;background:rgba(0,0,0,0.2)';
    document.body.appendChild(div);
  });
  await touch(cdp, 'touchStart', [{ ...centre('jump'), id: 1 }]);
  await pressedIs(page, []);
  await claimsAre(page, []);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx === 0);
  await touch(cdp, 'touchEnd');
});

test('GDD-CTL-03 touch zones: a finger that goes down in a zone on the title screen presses nothing until it lifts', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, BUTTONS);
  await openGame(page);
  const cdp = await page.context().newCDPSession(page);
  const { css } = await page2(page);
  const at = { x: 120, y: 200 };
  const rows = await api(page, () => window.__PONCHO__!.titleMenu());
  for (const r of rows) expect(at.x >= r.x && at.x < r.x + r.w && at.y >= r.y && at.y < r.y + r.h, r.item).toBe(false);
  await touch(cdp, 'touchStart', [{ ...css(at.x, at.y), id: 1 }]); // the tap starts the level
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
  const seen = await watch(page, 30);
  expect(seen.pressed).toBe(0);
  expect(seen.x1).toBe(seen.x0);
  await touch(cdp, 'touchEnd');
  await steps(page, 2);
  // Down again at the same place, right of the line between Left and Right: a press of Right.
  await touch(cdp, 'touchStart', [{ ...css(at.x, at.y), id: 2 }]);
  await pressedIs(page, ['right']);
  await page.waitForFunction((x0) => window.__PONCHO__!.state().x > x0 + 4, seen.x1);
  await touch(cdp, 'touchEnd');
});

test('GDD-CTL-03 touch zones: a finger that goes down in a zone while paused resumes and is held back, and one held since before the pause keeps running', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { box, css, centre } = await page2(page);
  await touch(cdp, 'touchStart', [{ x: box.x / 2, y: centre('left').y, id: 1 }]); // the left bar
  await page.waitForFunction(() => window.__PONCHO__!.state().vx < 0);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused);
  const atPause = (await api(page, () => window.__PONCHO__!.state())).x;
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  await pressedIs(page, ['left']);
  await page.waitForFunction((x0) => window.__PONCHO__!.state().x < x0 - 4 && window.__PONCHO__!.state().vx < 0, atPause);
  await touch(cdp, 'touchEnd');
  await page.waitForFunction(() => window.__PONCHO__!.state().vx === 0 && window.__PONCHO__!.state().grounded);

  // A second finger, in the action zone and off the pause menu's rows, resumes and is held back.
  const at = { x: 400, y: 120 };
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused);
  const rows = await api(page, () => window.__PONCHO__!.pauseMenu());
  for (const r of rows) expect(at.x >= r.x && at.x < r.x + r.w && at.y >= r.y && at.y < r.y + r.h, r.item).toBe(false);
  await touch(cdp, 'touchStart', [{ ...css(at.x, at.y), id: 2 }]);
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  const claims = (await api(page, () => window.__PONCHO__!.touch())).claims;
  expect(['jump', 'claw']).toContain(claims[0]);
  const seen = await watch(page, 30);
  expect(seen.airborne).toBe(false);
  expect(seen.swings).toBe(0);
  expect(seen.pressed).toBe(0);
  await touch(cdp, 'touchEnd');
  await steps(page, 2);
  await touch(cdp, 'touchStart', [{ ...css(at.x, at.y), id: 3 }]);
  await pressedIs(page, [claims[0]!]);
  await touch(cdp, 'touchEnd');
});

test("GDD-CTL-03 touch zones: in stick mode a finger landing on the bar does not move him; sliding toward the page's edge runs", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick', stickTaught: true }); // the Movement row at Stick, saved (GDD-UI-02), and learned (GDD-CTL-03)
  await boot(page);
  const cdp = await page.context().newCDPSession(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await onOpenGround(page);
  const { box, b, css } = await page2(page);
  const row = b('stick').y + b('stick').h / 2;
  // On the bar 40 CSS px from the page's left edge (no inset, so the safe edge is the page's): the stick's centre is the landing. From the glass
  // the landing is 40 from the edge, so full speed outward comes at 0.8 * 40 = 32 and the dead zone stays 14 (GDD-CTL-03 "Slide stick").
  expect(box.x).toBeGreaterThan(40); // there is a bar left of the picture, wider than that
  const at = { x: 40, y: css(0, row).y };
  await touch(cdp, 'touchStart', [{ ...at, id: 1 }]);
  await claimsAre(page, ['move']);
  // The landing reads as no push, wherever it is: the first build ran him left at once from here. Every frame of the next 10 steps, read in the page.
  const still = await page.evaluate(
    () =>
      new Promise<{ stick: number; vx: number; pressed: number }>((done) => {
        const p = window.__PONCHO__!;
        const until = p.ticks() + 10;
        const out = { stick: 0, vx: 0, pressed: 0 };
        const tick = () => {
          out.stick = Math.max(out.stick, Math.abs(p.touch().stick));
          out.vx = Math.max(out.vx, Math.abs(p.state().vx));
          out.pressed = Math.max(out.pressed, p.touch().pressed.length);
          if (p.ticks() < until) requestAnimationFrame(tick);
          else done(out);
        };
        tick();
      }),
  );
  expect(still).toEqual({ stick: 0, vx: 0, pressed: 0 });
  // Slid to 9 CSS px from the edge, 31 outward: 17 of the 18 from the dead zone to full speed.
  await touch(cdp, 'touchMove', [{ x: 9, y: at.y, id: 1 }]);
  const near = await page.waitForFunction(() => {
    const push = window.__PONCHO__!.touch().stick;
    return push !== 0 ? { push } : null;
  });
  expect((await near.jsonValue())!.push).toBeCloseTo(-0.774925, 3);
  // Slid to 8, 32 outward: full speed left.
  await touch(cdp, 'touchMove', [{ x: 8, y: at.y, id: 1 }]);
  await page.waitForFunction(() => Math.abs(window.__PONCHO__!.touch().stick + 1) < 1e-6 && window.__PONCHO__!.state().vx < 0); // 32 of 32, to the float's last digits
  // Back to the landing: the stick is 0 again.
  await touch(cdp, 'touchMove', [{ ...at, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().stick === 0);
  await touch(cdp, 'touchEnd');
});

test('GDD-CTL-03 touch zones: a finger where the mode switch was runs Poncho left', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await bootWithButtons(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { b, css } = await page2(page);
  // The middle of the box the mode switch had until 0.14.10: as large as Left, a gap of 4 px above it (GDD-CTL-03). It is in the move zone now.
  const left = b('left');
  const at = css(left.x + left.w / 2, left.y - 4 - left.h / 2);
  const x0 = (await api(page, () => window.__PONCHO__!.state())).x;
  await touch(cdp, 'touchStart', [{ ...at, id: 1 }]);
  await claimsAre(page, ['move']);
  await pressedIs(page, ['left']);
  await page.waitForFunction((x) => window.__PONCHO__!.state().x < x - 8, x0); // held for several frames, he runs left
  await touch(cdp, 'touchEnd');
  await pressedIs(page, []);
});
