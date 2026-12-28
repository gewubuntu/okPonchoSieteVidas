import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { SETTINGS_ROWS, type SettingsRow } from '../src/sim/settings';
import { boot, buttonCss, BUTTONS, mapToTitle, onMap, openGame, pixelsAt, resultsRowCentre, seedSettings, start, stepUntil, waitForResults } from './helpers';

// GDD-CTL-03 "In the menus": while a menu is open the move and action touch buttons are not drawn and the pause button stays; the settings
// screen draws them as an idle preview while a row that changes them is chosen. Only the phone draws touch buttons. Fingers are held with
// real touch events through the browser (CDP), so they stay down across frames (L-032). Time is counted in simulation steps (L-042).

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
const ticks = (page: Page) => api(page, () => window.__PONCHO__!.ticks());
/** Waits until `n` more simulation steps have run (L-042). */
async function steps(page: Page, n: number): Promise<void> {
  const t = await ticks(page);
  await page.waitForFunction((t0) => window.__PONCHO__!.ticks() >= t0, t + n);
}

/** The touch controls of the sandbox on the phone in play, sorted: the slide stick, the action buttons and the pause button (no Fuego in Base). */
const PLAY = ['claw', 'jump', 'pause', 'stick'];
/** The same for a player who picked Buttons on the Movement row (`BUTTONS`). */
const PLAY_BUTTONS = ['claw', 'jump', 'left', 'pause', 'right'];
/** A list of button ids in a fixed order, to compare with no regard to the layout's. */
const sorted = (ids: readonly string[]): string[] => {
  const out = [...ids];
  out.sort();
  return out;
};

/** A bare browser key event, as `e2e/settings.spec.ts` sends, so the phone project takes the same path as the desktop one. */
const KEYS = { Escape: 27, ArrowUp: 38, ArrowRight: 39, ArrowLeft: 37, ArrowDown: 40, Enter: 13 } as const;
async function press(page: Page, code: keyof typeof KEYS): Promise<void> {
  await page.evaluate(([c, k]) => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, keyCode: k, bubbles: true })), [code, KEYS[code]] as const);
}
const started = async (page: Page) => {
  const errors = await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  return errors;
};
/** Pauses with Escape, chooses Settings and opens it. */
async function openFromPause(page: Page): Promise<void> {
  await press(page, 'Escape');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  await press(page, 'ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.chosen === 'settings');
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
}
/** Moves down the open settings screen with Down to `row`, waiting for each row on the way. */
async function chooseRow(page: Page, row: SettingsRow): Promise<void> {
  const from = SETTINGS_ROWS.indexOf((await api(page, () => window.__PONCHO__!.settingsDrawn())).chosen!);
  for (const want of SETTINGS_ROWS.slice(from + 1, SETTINGS_ROWS.indexOf(row) + 1)) {
    await press(page, 'ArrowDown');
    await page.waitForFunction((r) => window.__PONCHO__!.settingsDrawn().chosen === r, want);
  }
}
/** The chosen settings row and the touch buttons drawn, read in one frame (L-033), once `row` is chosen. */
const rowAndDrawn = async (page: Page, row: SettingsRow) =>
  (
    await page.waitForFunction((r) => {
      const d = window.__PONCHO__!;
      return d.settingsDrawn().chosen === r && { chosen: d.settingsDrawn().chosen, drawn: [...d.touch().drawn] };
    }, row)
  )
    .jsonValue()
    .then((got) => got && { ...got, drawn: sorted(got.drawn) });

type Id = 'left' | 'right' | 'jump' | 'claw' | 'stick' | 'pause';
/** Where things are on the page: the canvas's box, game px to CSS px, and each button's box in game px. */
async function geometry(page: Page) {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480; // CSS px per game px
  const buttons = (await api(page, () => window.__PONCHO__!.touch())).buttons;
  const b = (id: Id) => buttons.find((x) => x.id === id)!;
  const css = (x: number, y: number) => ({ x: box.x + x * k, y: box.y + y * k });
  const centre = (id: Id) => css(b(id).x + b(id).w / 2, b(id).y + b(id).h / 2);
  return { box, k, b, css, centre };
}
/** Real touch events through the browser. `touchStart` lists every finger down after the event. CSS px. */
const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[] = []) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : points });
/** How bright a pixel is: its three channels added. */
const sum = (c: { r: number; g: number; b: number }) => c.r + c.g + c.b;
const tapAtCss = (page: Page, p: { x: number; y: number }) => page.touchscreen.tap(p.x, p.y);
/** Waits until the buttons drawn as pressed are exactly these. */
const pressedIs = (page: Page, ids: string[]) =>
  page.waitForFunction((want) => {
    const got: readonly string[] = window.__PONCHO__!.touch().pressed;
    return got.length === want.length && want.every((id) => got.includes(id));
  }, ids);
/** Open ground in the sandbox, as `e2e/touch.spec.ts` uses: room to run either way and nothing overhead. */
async function onOpenGround(page: Page): Promise<void> {
  await page.evaluate(() => window.__PONCHO__!.teleport(280, 224));
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
}

/** What one frame of the game's own loop left drawn by the touch controls. */
type Seen = {
  paused: boolean;
  drawn: string[];
  pressed: string[];
  claims: string[];
  highlighted: string | null;
  highlightAlpha: number;
  pressedOutline: number;
  stick: number;
  styleAlphas: number[];
  /** The middle of the slide stick's ring as drawn (game px), null with no stick drawn, and the step of its demonstration's cycle, null while it does not play. */
  ring: { x: number; y: number } | null;
  demo: number | null;
};
declare global {
  interface Window {
    __menuFrames?: Seen[];
  }
}
/**
 * Over the next `n` frames, what the touch controls drew in each, read in the page (L-073). A callback queued for the next frame after the
 * game's own is run after the game's update in that frame, so each reading is that frame's.
 */
const watch = (page: Page, n: number) =>
  page.evaluate(
    (count) =>
      new Promise<Seen[]>((done) => {
        const d = window.__PONCHO__!;
        const out: Seen[] = [];
        const tick = () => {
          const t = d.touch();
          out.push({ paused: d.playerPause().paused, drawn: [...t.drawn], pressed: [...t.pressed], claims: [...t.claims], highlighted: t.highlighted, highlightAlpha: t.highlightAlpha, pressedOutline: t.alphas.pressedOutline, stick: t.stick, styleAlphas: [...t.styleAlphas], ring: t.ring, demo: t.demo });
          if (out.length < count) requestAnimationFrame(tick);
          else done(out);
        };
        requestAnimationFrame(tick);
      }),
    n,
  ).then((seen) => seen.map((f) => ({ ...f, drawn: sorted(f.drawn) })));
/**
 * Starts reading every frame into `window.__menuFrames`, as `watch` does, until a paused frame and 3 more are read, or 900 frames: a test
 * that starts it, then pauses from outside the page, finds the first paused frame however long the round trips took.
 */
const recordUntilPaused = (page: Page) =>
  page.evaluate(() => {
    const d = window.__PONCHO__!;
    const out: Seen[] = [];
    window.__menuFrames = out;
    let after = 0;
    const tick = () => {
      const t = d.touch();
      const paused = d.playerPause().paused;
      out.push({ paused, drawn: [...t.drawn], pressed: [...t.pressed], claims: [...t.claims], highlighted: t.highlighted, highlightAlpha: t.highlightAlpha, pressedOutline: t.alphas.pressedOutline, stick: t.stick, styleAlphas: [...t.styleAlphas], ring: t.ring, demo: t.demo });
      if (paused) after++;
      if (after < 4 && out.length < 900) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

test('GDD-CTL-03 in the menus: a pause leaves the pause button alone drawn, and the resume brings the buttons back', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const errors = await started(page);
  const read = () =>
    api(page, () => {
      const d = window.__PONCHO__!;
      const t = d.touch();
      const h = d.hudHilos();
      return { paused: d.playerPause().paused, drawn: [...t.drawn], visible: t.visible, buttons: t.buttons, hilos: { right: h.right, top: h.top, iconX: h.iconX } };
    });
  const before = await read();
  expect(before).toMatchObject({ paused: false, visible: true });
  expect(sorted(before.drawn)).toEqual(PLAY);
  const pause = (await geometry(page)).centre('pause');
  await tapAtCss(page, pause);
  // On the paused frame: the pause button alone drawn and shown, every button laid out where it was, the hilo counter by the pause button where it was.
  const paused = await (
    await page.waitForFunction(() => {
      const d = window.__PONCHO__!;
      if (!d.playerPause().paused) return false;
      const t = d.touch();
      const h = d.hudHilos();
      return { drawn: [...t.drawn], visible: t.visible, buttons: t.buttons, hilos: { right: h.right, top: h.top, iconX: h.iconX } };
    })
  ).jsonValue();
  expect(paused).toEqual({ drawn: ['pause'], visible: true, buttons: before.buttons, hilos: before.hilos });
  // Escape resumes (no finger whose lift redraws the buttons): all of them again on the frame the pause ends.
  await press(page, 'Escape');
  const resumed = await (
    await page.waitForFunction(() => {
      const d = window.__PONCHO__!;
      return !d.playerPause().paused && { drawn: [...d.touch().drawn], visible: d.touch().visible };
    })
  ).jsonValue();
  expect(resumed && { ...resumed, drawn: sorted(resumed.drawn) }).toEqual({ drawn: PLAY, visible: true });
  expect(errors).toEqual([]);
});

test('GDD-CTL-03 in the menus: the arrow buttons and the Fuego button go too', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, BUTTONS); // picked on the Movement row (GDD-UI-02)
  await started(page);
  await api(page, () => window.__PONCHO__!.setPower('fuego'));
  await page.waitForFunction(() => window.__PONCHO__!.touch().drawn.includes('fuego'));
  expect(sorted((await api(page, () => window.__PONCHO__!.touch())).drawn)).toEqual(['claw', 'fuego', 'jump', 'left', 'pause', 'right']);
  await press(page, 'Escape');
  const paused = await (await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused && [...window.__PONCHO__!.touch().drawn])).jsonValue();
  expect(paused).toEqual(['pause']);
});

test('GDD-CTL-03 in the menus: the settings screen previews the buttons on its three button rows only', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  await openFromPause(page);
  // GDD-CTL-03 "Preview": Button opacity, Layout and Movement draw the move and action buttons; the other five rows the pause button alone.
  const want: Record<SettingsRow, string[]> = {
    master: ['pause'],
    effects: ['pause'],
    language: ['pause'],
    buttonOpacity: PLAY,
    layout: PLAY,
    movement: PLAY,
    shake: ['pause'],
    back: ['pause'],
  };
  for (const row of ['master', 'effects', 'language'] as const) {
    await chooseRow(page, row);
    expect(await rowAndDrawn(page, row)).toEqual({ chosen: row, drawn: want[row] });
  }
  // Button opacity: drawn, and changed as the step is picked (every alpha scaled from Medium's, capped at 1).
  await chooseRow(page, 'buttonOpacity');
  expect(await rowAndDrawn(page, 'buttonOpacity')).toEqual({ chosen: 'buttonOpacity', drawn: want.buttonOpacity });
  const medium = (await api(page, () => window.__PONCHO__!.touch())).styleAlphas;
  expect(medium.length).toBeGreaterThan(0);
  await press(page, 'ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.touch().opacity === 'high');
  const high = await api(page, () => window.__PONCHO__!.touch());
  expect(sorted(high.drawn)).toEqual(PLAY);
  expect(high.styleAlphas).toHaveLength(medium.length);
  high.styleAlphas.forEach((a, i) => expect(a).toBeCloseTo(Math.min(1, medium[i]! * 1.5), 10));
  await press(page, 'ArrowLeft');
  await page.waitForFunction(() => window.__PONCHO__!.touch().opacity === 'medium');
  // Layout: drawn, and at their mirrored places once it is Mirrored (Jump bottom-left); the pause button stays.
  await chooseRow(page, 'layout');
  expect(await rowAndDrawn(page, 'layout')).toEqual({ chosen: 'layout', drawn: want.layout });
  const standard = (await api(page, () => window.__PONCHO__!.touch())).buttons;
  await press(page, 'ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.touch().layout === 'mirrored');
  const mirrored = await api(page, () => window.__PONCHO__!.touch());
  expect(sorted(mirrored.drawn)).toEqual(PLAY);
  expect((await buttonCss(page, 'jump')).left).toBeCloseTo(18, 1); // 64 in from the left edge, less its radius of 46 (GDD-CTL-03)
  expect(mirrored.buttons.find((b) => b.id === 'jump')).not.toEqual(standard.find((b) => b.id === 'jump'));
  expect(mirrored.buttons.find((b) => b.id === 'pause')).toEqual(standard.find((b) => b.id === 'pause'));
  // Movement: drawn, with the arrow buttons in the slide stick's place once it is Buttons.
  await chooseRow(page, 'movement');
  expect(await rowAndDrawn(page, 'movement')).toEqual({ chosen: 'movement', drawn: want.movement });
  await press(page, 'ArrowLeft');
  const arrows = await (await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'buttons' && [...window.__PONCHO__!.touch().drawn])).jsonValue();
  expect(arrows && sorted(arrows)).toEqual(PLAY_BUTTONS);
  for (const row of ['shake', 'back'] as const) {
    await chooseRow(page, row);
    expect(await rowAndDrawn(page, row)).toEqual({ chosen: row, drawn: want[row] });
  }
});

test('GDD-CTL-03 in the menus: the preview is drawn idle under a finger', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  const cdp = await page.context().newCDPSession(page);
  const { box, centre } = await geometry(page);
  const right = page.viewportSize()!.width;
  expect(right).toBeGreaterThan(box.x + box.width); // there is a bar right of the picture
  // On the bar right of the picture, level with Jump: the action zone, off every row and arrow of the settings screen (they lie on the picture).
  const at = { x: (box.x + box.width + right) / 2, y: centre('jump').y };
  await openFromPause(page);
  await chooseRow(page, 'layout');
  expect(await rowAndDrawn(page, 'layout')).toEqual({ chosen: 'layout', drawn: PLAY });
  await touch(cdp, 'touchStart', [{ ...at, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 1);
  const seen = await watch(page, 10);
  for (const s of seen) {
    expect(s).toMatchObject({ paused: true, drawn: PLAY, claims: ['jump'], pressed: [], pressedOutline: 0 });
  }
  expect((await api(page, () => window.__PONCHO__!.settingsDrawn())).chosen).toBe('layout'); // the finger is on no row
  // Control: in play the same place held lights Jump. Back, the resume (the finger is held back), a lift and the finger down again.
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown);
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  await touch(cdp, 'touchEnd');
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 0);
  await steps(page, 2);
  await touch(cdp, 'touchStart', [{ ...at, id: 2 }]);
  await pressedIs(page, ['jump']);
  expect((await api(page, () => window.__PONCHO__!.touch())).alphas.pressedOutline).toBeGreaterThan(0);
  await touch(cdp, 'touchEnd');
});

test('GDD-CTL-03 in the menus: an upright phone hides the preview', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  await openFromPause(page);
  await chooseRow(page, 'layout');
  expect(await rowAndDrawn(page, 'layout')).toEqual({ chosen: 'layout', drawn: PLAY });
  await page.setViewportSize({ width: 390, height: 844 });
  const upright = await (await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().prompt === 'Turn your device sideways' && [...window.__PONCHO__!.touch().drawn])).jsonValue();
  expect(upright).toEqual(['pause']);
  await page.setViewportSize({ width: 844, height: 390 });
  expect(await rowAndDrawn(page, 'layout')).toEqual({ chosen: 'layout', drawn: PLAY });
});

test('GDD-CTL-03 in the menus: a finger held through the pause keeps pressing though its button is not drawn', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, BUTTONS);
  await started(page);
  await onOpenGround(page);
  const cdp = await page.context().newCDPSession(page);
  const { centre } = await geometry(page);
  await touch(cdp, 'touchStart', [{ ...centre('right'), id: 1 }]);
  await pressedIs(page, ['right']);
  await press(page, 'Escape');
  const paused = await (await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused && { drawn: [...window.__PONCHO__!.touch().drawn], claims: [...window.__PONCHO__!.touch().claims] })).jsonValue();
  expect(paused).toEqual({ drawn: ['pause'], claims: ['move'] });
  const x0 = (await api(page, () => window.__PONCHO__!.state())).x;
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  await pressedIs(page, ['right']);
  await page.waitForFunction((x) => window.__PONCHO__!.state().x > x + 4, x0);
  await touch(cdp, 'touchEnd');
});

test("GDD-CTL-03 in the menus: the title's settings screen previews the buttons above it, pressing nothing", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, BUTTONS); // Right's triangle is read below
  await openGame(page);
  const row = (await api(page, () => window.__PONCHO__!.titleMenu())).find((x) => x.item === 'settings')!;
  const { css, b } = await geometry(page);
  const s = css(row.x + row.w / 2, row.y + row.h / 2);
  await tapAtCss(page, s);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.settingsDrawn().chosen === 'master');
  expect(await api(page, () => window.__PONCHO__!.settingsDrawn())).toMatchObject({ from: 'title' });
  expect(await api(page, () => window.__PONCHO__!.touch())).toMatchObject({ visible: false, drawn: [] });
  // Two points of Right's circle, which lies on the picture, where the screen's veil is (Jump is on the bar beside it), clear of its 1 px outline
  // (L-017): inside its triangle (pointing right, r = 0.22 of the diameter), a little left of its middle, and on its fill left of the triangle.
  const jump = b('jump');
  const right = b('right');
  const r = right.w * 0.22;
  const icon = { x: right.x + right.w / 2 - r * 0.4, y: right.y + right.h / 2 };
  const fill = { x: right.x + right.w / 2 - r * 1.6, y: right.y + right.h / 2 };
  const [iconOff, fillOff] = await pixelsAt(page, [icon, fill]);
  await chooseRow(page, 'buttonOpacity');
  const shown = await api(page, () => window.__PONCHO__!.touch());
  expect(shown.visible).toBe(true);
  expect(sorted(shown.drawn)).toEqual(['claw', 'jump', 'left', 'right']);
  await frames(page);
  const [iconOn, fillOn] = await pixelsAt(page, [icon, fill]);
  // Above the screen's dark veil the pale triangle is far brighter than the veil it covers; under the veil it would show through dimmed.
  expect(sum(iconOn!) - sum(iconOff!)).toBeGreaterThan(200);
  expect(fillOn).not.toEqual(fillOff);
  // A finger held on Jump's box presses nothing and starts nothing: the title's settings screen stays, no step runs.
  const cdp = await page.context().newCDPSession(page);
  await touch(cdp, 'touchStart', [{ ...css(jump.x + jump.w / 2, jump.y + jump.h / 2), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 1);
  const seen = await watch(page, 10);
  for (const f of seen) expect(f).toMatchObject({ pressed: [], drawn: ['claw', 'jump', 'left', 'right'] });
  expect(await api(page, () => window.__PONCHO__!.settingsDrawn())).toMatchObject({ shown: true, from: 'title', chosen: 'buttonOpacity' });
  expect(await ticks(page)).toBe(0);
  await touch(cdp, 'touchEnd');
  await press(page, 'ArrowUp');
  const language = await (await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'language' && window.__PONCHO__!.touch())).jsonValue();
  expect(language).toMatchObject({ visible: false, drawn: [] });
});

test('GDD-CTL-03 in the menus: the buttons go on the frame the results menu shows', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // 0-1 by its address, Poncho put in front of its exit as the clear-screen tests do, then the steps run one by one (L-042).
  await boot(page, '/?level=0-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await page.evaluate(() => window.__PONCHO__!.teleport(1400, 224));
  expect(await stepUntil(page, { phase: 'clear' }, 30)).toBeLessThan(30);
  // Each step, then the frame that draws it: the clear screen's lines and menu and the buttons, read together (L-033).
  const seen = await page.evaluate(async () => {
    const d = window.__PONCHO__!;
    const out: { shown: boolean; menu: boolean; drawn: string[] }[] = [];
    for (let i = 0; i < 90 && !out.some((f) => f.menu); i++) {
      d.step(1);
      await new Promise((r) => requestAnimationFrame(r));
      const c = d.clearDrawn();
      out.push({ shown: c.shown, menu: c.menu.shown, drawn: [...d.touch().drawn] });
    }
    return out;
  }).then((got) => got.map((f) => ({ ...f, drawn: sorted(f.drawn) })));
  const first = seen.findIndex((f) => f.menu);
  expect(first).toBeGreaterThan(30);
  for (const f of seen.slice(0, first)) expect(f).toEqual({ shown: true, menu: false, drawn: PLAY });
  expect(seen[first]).toEqual({ shown: true, menu: true, drawn: ['pause'] });
});

test("GDD-UI-05: a tip's outline round a touch button is not drawn while the buttons are not", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // 0-1's first tip, started by a tap so touch is the device used last; every press here is a tap, which keeps it so. With the arrow buttons,
  // which are outlined from the start (the slide stick is not while its demonstration plays).
  await seedSettings(page, BUTTONS);
  await start(page, isMobile, '/?level=0-1');
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1 && window.__PONCHO__!.touch().highlighted === 'move');
  const { centre } = await geometry(page);
  await recordUntilPaused(page);
  await tapAtCss(page, centre('pause'));
  await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused && (window.__menuFrames ?? []).filter((f) => f.paused).length >= 4);
  const frames0 = (await api(page, () => window.__menuFrames!)).map((f) => ({ ...f, drawn: sorted(f.drawn) }));
  const firstPaused = frames0.find((f) => f.paused)!;
  // The first paused frame: the pause button alone, and no outline round the buttons that are not drawn (L-033).
  expect(firstPaused).toMatchObject({ drawn: ['pause'], highlighted: null, highlightAlpha: 0 });
  expect(frames0.filter((f) => !f.paused).at(-1)).toMatchObject({ drawn: PLAY_BUTTONS, highlighted: 'move' }); // the frame before
  // The settings screen's Layout row: the buttons as a preview, still with no outline (a tap on its left half at Standard only chooses it).
  const settingsRow = (await api(page, () => window.__PONCHO__!.pauseMenu())).find((x) => x.item === 'settings')!;
  const { css } = await geometry(page);
  await tapAtCss(page, css(settingsRow.x + settingsRow.w / 2, settingsRow.y + settingsRow.h / 2));
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  const layout = (await api(page, () => window.__PONCHO__!.settingsMenu())).find((x) => x.item === 'layout')!;
  await tapAtCss(page, css(layout.x + layout.w * 0.25, layout.y + layout.h / 2));
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'layout');
  const preview = await api(page, () => window.__PONCHO__!.touch());
  expect(sorted(preview.drawn)).toEqual(PLAY_BUTTONS);
  expect(preview.highlighted).toBeNull();
  expect((await api(page, () => window.__PONCHO__!.tip())).device).toBe('touch');
  // Back to the pause menu and on by the pause button: the outline again.
  await tapAtCss(page, centre('pause'));
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapAtCss(page, centre('pause'));
  const resumed = await (await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused && window.__PONCHO__!.touch().highlighted)).jsonValue();
  expect(resumed).toBe('move');
});

test('GDD-CTL-03 in the menus: the pause button is drawn pressed while the finger that paused holds it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  const cdp = await page.context().newCDPSession(page);
  const { centre } = await geometry(page);
  await touch(cdp, 'touchStart', [{ ...centre('pause'), id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused);
  const seen = await watch(page, 10);
  for (const s of seen) expect(s).toMatchObject({ paused: true, claims: ['pause'], pressed: ['pause'], drawn: ['pause'] });
  await touch(cdp, 'touchEnd');
  await pressedIs(page, []);
});

test("GDD-CTL-03 in the menus: the slide stick's preview is drawn idle under a finger", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick', stickTaught: true }); // the Movement row at Stick, saved (GDD-UI-02), and learned (GDD-CTL-03)
  await started(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const cdp = await page.context().newCDPSession(page);
  const { box, k, b, css } = await geometry(page);
  expect(box.x).toBeGreaterThan(10); // there is a bar left of the picture
  // On the bar left of the picture, 10 CSS px from the page's edge, level with the stick's box: the move zone, off every row and arrow. The finger
  // slides 34 CSS px inward, where the reach is whole, so the stick reads 0.49965 (GDD-CTL-03 "Slide stick"), the preview or not. The row is Layout:
  // on Movement the demonstration plays.
  const track = b('stick');
  const rest = { x: track.x + track.w / 2, y: track.y + track.h / 2 };
  const landing = (10 - box.x) / k;
  const at = css(landing, rest.y);
  await openFromPause(page);
  await chooseRow(page, 'layout');
  const idle = await (
    await page.waitForFunction(() => {
      const t = window.__PONCHO__!.touch();
      return window.__PONCHO__!.settingsDrawn().chosen === 'layout' && t.drawn.includes('stick') && t.claims.length === 0 && [...t.styleAlphas];
    })
  ).jsonValue();
  await touch(cdp, 'touchStart', [{ ...at, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await touch(cdp, 'touchMove', [{ x: at.x + 34, y: at.y, id: 1 }]);
  await page.waitForFunction(() => Math.abs(window.__PONCHO__!.touch().stick - 0.49965) < 0.005);
  const seen = await watch(page, 10);
  for (const s of seen) {
    expect(s).toMatchObject({ paused: true, claims: ['move'], pressed: [], demo: null });
    expect(s.stick).toBeCloseTo(0.49965, 3);
    expect(s.styleAlphas).toEqual(idle);
    // Idle, at rest: the ring is at the laid-out box's centre, not held under the finger.
    expect(Math.abs(s.ring!.x - rest.x)).toBeLessThan(0.5);
    expect(Math.abs(s.ring!.y - rest.y)).toBeLessThan(0.5);
  }
  // Control: in play the same landing holds the stick under the finger, at the landing (nothing keeps it off the page's edge: its centre is where
  // the finger went down, left of the picture), and lights it. Back, the resume (the finger is held back), a lift and the finger down again.
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown);
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  await touch(cdp, 'touchEnd');
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 0 && window.__PONCHO__!.touch().stick === 0);
  await steps(page, 2);
  await touch(cdp, 'touchStart', [{ ...at, id: 2 }]);
  const live = (await (
    await page.waitForFunction(
      (w) => {
        const t = window.__PONCHO__!.touch();
        const ring = t.ring!;
        return t.claims.join() === 'move' && Math.abs(ring.x - w.x) < 0.5 && Math.abs(ring.y - w.y) < 0.5 ? { styleAlphas: [...t.styleAlphas], x: ring.x } : null;
      },
      { x: landing, y: rest.y }, // the landing's height is the box's: inside the held stick's range, so unclamped
    )
  ).jsonValue())!;
  expect(live.x).toBeLessThan(-0.5); // on the bar, left of the picture
  expect(live.styleAlphas).not.toEqual(idle);
  await touch(cdp, 'touchEnd');
});

/** The ring, the buttons drawn, the claims, what is pressed and the push, read on one frame on which the chosen row is `row`, the demonstration plays and its step is from `from` to `to` (L-033). */
const demoOnRow = async (page: Page, row: SettingsRow, from = 0, to = 213) =>
  (await (
    await page.waitForFunction(
      ([r, a, b]) => {
        const d = window.__PONCHO__!;
        const t = d.touch();
        return d.settingsDrawn().chosen === r && t.demo !== null && t.demo >= a && t.demo <= b ? { ring: t.ring!, drawn: [...t.drawn], claims: [...t.claims], pressed: [...t.pressed], stick: t.stick } : null;
      },
      [row, from, to] as const,
    )
  ).jsonValue())!;
/** Expects the ring at (`x`, `y`) in game px, each within 0.5. */
const ringAt = (ring: { x: number; y: number }, x: number, y: number) => {
  expect(Math.abs(ring.x - x)).toBeLessThan(0.5);
  expect(Math.abs(ring.y - y)).toBeLessThan(0.5);
};
/** Records on every frame from here on the move control's mode, the demonstration's step and the buttons drawn (L-073). */
const recordModes = (page: Page) =>
  page.evaluate(() => {
    const d = window.__PONCHO__!;
    const out: { mode: string; demo: number | null; drawn: string[] }[] = [];
    window.__modeFrames = out;
    const tick = () => {
      const t = d.touch();
      out.push({ mode: t.mode, demo: t.demo, drawn: [...t.drawn] });
      if (out.length < 900) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

test("GDD-CTL-03 in the menus: the Movement row plays the slide stick's demonstration, learned or not", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick', stickTaught: true });
  await started(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const { k, b } = await geometry(page);
  const track = b('stick');
  const rest = { x: track.x + track.w / 2, y: track.y + track.h / 2 };
  await openFromPause(page);
  await chooseRow(page, 'layout');
  const layout = await (
    await page.waitForFunction(() => {
      const d = window.__PONCHO__!;
      const t = d.touch();
      return d.settingsDrawn().chosen === 'layout' && t.drawn.includes('stick') ? { ring: t.ring!, demo: t.demo } : null;
    })
  ).jsonValue();
  expect(layout!.demo).toBeNull();
  ringAt(layout!.ring, rest.x, rest.y);
  await chooseRow(page, 'movement');
  // Both slides, 24 CSS px nearer the screen's edge than the stick's place, on its row, and Poncho's input is not touched.
  for (const [from, to] of [[72, 113], [160, 201]] as const) {
    const seen = await demoOnRow(page, 'movement', from, to);
    ringAt(seen.ring, rest.x - 24 / k, rest.y);
    expect(seen.pressed).toEqual([]);
    expect(seen.stick).toBe(0);
  }
  // Left, to Buttons: gone from the first frame with the buttons.
  await recordModes(page);
  await press(page, 'ArrowLeft');
  await page.waitForFunction(() => window.__modeFrames!.some((f) => f.mode === 'buttons'));
  const buttons = (await api(page, () => window.__modeFrames!)).find((f) => f.mode === 'buttons')!;
  expect(buttons.demo).toBeNull();
  expect(buttons.drawn).toEqual(expect.arrayContaining(['left', 'right']));
  await press(page, 'ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick' && window.__PONCHO__!.touch().demo !== null);
  await chooseRow(page, 'shake');
  const shake = await (await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'shake' && { demo: window.__PONCHO__!.touch().demo })).jsonValue();
  expect(shake && shake.demo).toBeNull();
});

test("GDD-CTL-03 in the menus: a finger kept down through the pause does not stop the Movement row's demonstration", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick', stickTaught: true });
  await started(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const cdp = await page.context().newCDPSession(page);
  const { k, b, css } = await geometry(page);
  const track = b('stick');
  const rest = { x: track.x + track.w / 2, y: track.y + track.h / 2 };
  const at = css(150, rest.y);
  await touch(cdp, 'touchStart', [{ ...at, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  await touch(cdp, 'touchMove', [{ x: at.x + 41, y: at.y, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().stick === 1);
  await openFromPause(page);
  await chooseRow(page, 'movement');
  const seen = await demoOnRow(page, 'movement');
  expect(seen.claims).toEqual(['move']);
  ringAt(seen.ring, rest.x - 24 / k, rest.y); // at its place, not under the finger
  await touch(cdp, 'touchEnd');
});

test("GDD-CTL-03 in the menus: the title's Movement row plays the demonstration too", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick', stickTaught: true });
  await openGame(page);
  expect((await api(page, () => window.__PONCHO__!.touch())).demo).toBeNull();
  const row = (await api(page, () => window.__PONCHO__!.titleMenu())).find((x) => x.item === 'settings')!;
  const { css } = await geometry(page);
  await tapAtCss(page, css(row.x + row.w / 2, row.y + row.h / 2));
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.settingsDrawn().chosen === 'master');
  await chooseRow(page, 'movement');
  const seen = await demoOnRow(page, 'movement');
  expect(sorted(seen.drawn)).toEqual(['claw', 'jump', 'stick']);
  const { k, b } = await geometry(page);
  const track = b('stick');
  ringAt(seen.ring, track.x + track.w / 2 - 24 / k, track.y + track.h / 2);
  expect(await ticks(page)).toBe(0);
  await press(page, 'ArrowUp');
  const layout = await (await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'layout' && { demo: window.__PONCHO__!.touch().demo })).jsonValue();
  expect(layout && layout.demo).toBeNull();
});

declare global {
  interface Window {
    __modeFrames?: { mode: string; demo: number | null; drawn: string[] }[];
  }
}

test('GDD-CTL-03 in the menus: Map on the results menu takes the pause button away, and the title has none', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page, '/?level=0-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.teleport(1400, 224));
  await page.waitForFunction(() => window.__PONCHO__!.phase() === 'clear');
  await waitForResults(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().drawn.join() === 'pause');
  await tapAtCss(page, await resultsRowCentre(page, 'map'));
  await onMap(page);
  expect(await page.locator('svg.touch-buttons').count()).toBe(0);
  await mapToTitle(page);
  const title = await (
    await page.waitForFunction(() => {
      const d = window.__PONCHO__!;
      return d.titleDrawn().shown && { visible: d.touch().visible, drawn: [...d.touch().drawn], level: d.level() };
    })
  ).jsonValue();
  expect(title).toMatchObject({ visible: false, drawn: [], level: '0-1' });
});
