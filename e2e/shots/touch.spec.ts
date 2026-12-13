// Screenshots of the touch controls for visual review. Run with `npm run shots`; images land in shots/ (not committed).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { boot, start } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // let the frame render
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};

test('GDD-CTL-03 touch: buttons idle, then right and jump held', async ({ page, isMobile }, info) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await shot(page, info, 'touch-idle');
  if (!isMobile) return; // the desktop shows no buttons; the idle picture is the evidence
  const b = async (id: string) => {
    const btn = (await page.evaluate(() => window.__PONCHO__!.touch())).buttons.find((x) => x.id === id)!;
    const box = (await page.locator('canvas').boundingBox())!;
    const k = box.width / 480;
    return { x: box.x + (btn.x + btn.w / 2) * k, y: box.y + (btn.y + btn.h / 2) * k };
  };
  await page.evaluate(() => window.__PONCHO__!.teleport(290, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const [right, jump] = [await b('right'), await b('jump')];
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ ...right, id: 1 }, { ...jump, id: 2 }],
  });
  await page.waitForFunction(() => window.__PONCHO__!.touch().pressed.length === 2 && !window.__PONCHO__!.state().grounded);
  await shot(page, info, 'touch-right-and-jump');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});

test('GDD-CTL-03 touch: slide stick idle, then pushed right with jump held', async ({ page, isMobile }, info) => {
  if (!isMobile) return; // no touch buttons on the desktop
  // Started, and the Movement row set to Stick, by touch as a phone player does (L-045): the pause button, the pause menu's Settings row,
  // the row's right half, Back (two taps on the down arrow bring it into view) and the pause button again to resume.
  await start(page, isMobile, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const tap = async (x: number, y: number) => {
    const box = (await page.locator('canvas').boundingBox())!;
    const k = box.width / 480;
    await page.touchscreen.tap(box.x + x * k, box.y + y * k);
  };
  const at = async (id: string, fx = 0.5, fy = 0.5) => {
    const btn = (await page.evaluate(() => window.__PONCHO__!.touch())).buttons.find((x) => x.id === id)!;
    const box = (await page.locator('canvas').boundingBox())!;
    const k = box.width / 480;
    return { x: box.x + (btn.x + btn.w * fx) * k, y: box.y + (btn.y + btn.h * fy) * k };
  };
  const pause = (await page.evaluate(() => window.__PONCHO__!.touch())).buttons.find((x) => x.id === 'pause')!;
  await tap(pause.x + pause.w / 2, pause.y + pause.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  const settings = (await page.evaluate(() => window.__PONCHO__!.pauseMenu())).find((x) => x.item === 'settings')!;
  await tap(settings.x + settings.w / 2, settings.y + settings.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  const row = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((x) => x.item === 'movement')!;
  await tap(row.x + row.w * 0.75, row.y + row.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const down = (await page.evaluate(() => window.__PONCHO__!.settingsScroll())).arrows.find((a) => a.dir === 'below')!;
  await tap(down.tap.x + down.tap.w / 2, down.tap.y + down.tap.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'shake');
  await tap(down.tap.x + down.tap.w / 2, down.tap.y + down.tap.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'back');
  const back = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((x) => x.item === 'back')!;
  await tap(back.x + back.w / 2, back.y + back.h / 2);
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.pauseDrawn().menu.shown);
  await tap(pause.x + pause.w / 2, pause.y + pause.h / 2);
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  await shot(page, info, 'touch-stick-idle');
  await page.evaluate(() => window.__PONCHO__!.teleport(290, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  // The stick is held under the thumb where it landed (GDD-CTL-03): the finger lands at the rest track's centre with Jump, then slides right by the half-track.
  const [thumb, jump] = [await at('stick'), await at('jump')];
  const half = (await page.evaluate(() => window.__PONCHO__!.touch())).buttons.find((x) => x.id === 'stick')!.w / 2;
  const kCss = (await page.locator('canvas').boundingBox())!.width / 480;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...thumb, id: 1 }, { ...jump, id: 2 }] });
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move,jump');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...thumb, x: thumb.x + half * kCss, id: 1 }, { ...jump, id: 2 }] });
  await page.waitForFunction(() => window.__PONCHO__!.touch().stick > 0.5 && !window.__PONCHO__!.state().grounded);
  await shot(page, info, 'touch-stick-right-and-jump');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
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

test('GDD-CTL-03 touch: the buttons kept clear of the safe-area insets', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'the desktop draws no touch buttons');
  const cdp = await page.context().newCDPSession(page);
  const touch = () => page.evaluate(() => window.__PONCHO__!.touch());

  // An iPhone in landscape: the side insets lie in the letterbox bars, the home indicator reaches into the canvas.
  const iphone = { left: 47, right: 47, top: 0, bottom: 21 };
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: iphone });
  await start(page, isMobile, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded && window.__PONCHO__!.touch().insets.bottom === 15);
  await markInsets(page, iphone);
  const jump = (await touch()).buttons.find((b) => b.id === 'jump')!;
  const canvas = (await page.locator('canvas').boundingBox())!;
  // GDD-CTL-03: Jump's centre is 74 CSS px above the screen's bottom edge (the inset is ignored) and its radius 46: its bottom is at 390 - 74 + 46 = 362,
  // 7 above the safe area's bottom (369).
  expect(canvas.y + (jump.y + jump.h) * (canvas.width / 480)).toBeCloseTo(362, 1);
  expect((await touch()).insets.bottom).toBe(15);
  await shot(page, info, 'touch-safe-area-1-iphone');

  // A 16:9 phone with a cutout on the left: the inset reaches into the canvas, so the left buttons move in. A new page load
  // (the overlay goes with it), the override set before the level starts.
  await page.setViewportSize({ width: 800, height: 450 });
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 40 } });
  await start(page, isMobile, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded && window.__PONCHO__!.touch().insets.left === 24);
  await markInsets(page, { left: 40 });
  const left = (await touch()).buttons.find((b) => b.id === 'left')!;
  const box = (await page.locator('canvas').boundingBox())!;
  // The centre of Left is 58 CSS px in from the safe area's left edge, which a 40 px cutout puts at 40: 98 from the screen's edge.
  expect(box.x + (left.x + left.w / 2) * (box.width / 480)).toBeCloseTo(98, 1);
  expect((await touch()).insets.left).toBe(24);
  await shot(page, info, 'touch-safe-area-2-cutout-left');
});
