import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { TOUCH_STICK } from '../src/config/tuning';
import { boot, BUTTONS, buttonCss, openGame, pixelsAt, red, seedSettings, start } from './helpers';

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const ticks = (page: Page) => api(page, () => window.__PONCHO__!.ticks());
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
const settingsDrawn = (page: Page) => api(page, () => window.__PONCHO__!.settingsDrawn());
const settings = (page: Page) => api(page, () => window.__PONCHO__!.settings());
const sfxPlayed = (page: Page) => api(page, () => window.__PONCHO__!.sfxPlayed());
/** A landscape phone shows six of the eight rows and a desktop seven, the rest scrolled out of sight at the top of the list (GDD-UI-02, "Scrolling"). */
const shownRows = <T>(rows: T[], isMobile: boolean): T[] => rows.slice(0, isMobile ? 6 : 7);
const PALE = '#F1F3E3';
const GREY = '#B9A9B8';
const SAVE_KEY = 'poncho-siete-vidas';

/** A bare browser key event, like the pause specs, so the phone project takes the same path as the desktop one. */
const KEYS = {
  Escape: 27,
  Enter: 13,
  Space: 32,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
} as const;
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
/** Moves to a row of the open settings screen with Down and waits for it. */
async function chooseRow(page: Page, row: 'effects' | 'buttonOpacity' | 'layout' | 'movement' | 'shake' | 'back'): Promise<void> {
  const path = {
    effects: ['effects'],
    buttonOpacity: ['effects', 'language', 'buttonOpacity'],
    layout: ['effects', 'language', 'buttonOpacity', 'layout'],
    movement: ['effects', 'language', 'buttonOpacity', 'layout', 'movement'],
    shake: ['effects', 'language', 'buttonOpacity', 'layout', 'movement', 'shake'],
    back: ['effects', 'language', 'buttonOpacity', 'layout', 'movement', 'shake', 'back'],
  } as const;
  for (const want of path[row]) {
    await press(page, 'ArrowDown');
    await page.waitForFunction((r) => window.__PONCHO__!.settingsDrawn().chosen === r, want);
  }
}
/** Presses Left or Right and waits for the volume to be `value`. */
async function change(page: Page, key: 'ArrowLeft' | 'ArrowRight', row: 'master' | 'effects', value: number): Promise<void> {
  await press(page, key);
  await page.waitForFunction(([r, v]) => window.__PONCHO__!.settings()[r] === v, [row, value] as const);
}

// ---- Touch helpers ----
async function tapButton(page: Page, id: string): Promise<void> {
  const b = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((x) => x.id === id)!;
  await tapVirtual(page, b.x + b.w / 2, b.y + b.h / 2);
}
async function tapVirtual(page: Page, x: number, y: number): Promise<void> {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await page.touchscreen.tap(box.x + x * k, box.y + y * k);
}
/** Real touch events through the browser, so a finger can stay down across frames (L-032). Virtual px in. */
async function touchAt(page: Page, cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[]): Promise<void> {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type !== 'touchEnd' ? points.map((p) => ({ id: p.id, x: box.x + p.x * k, y: box.y + p.y * k })) : [] });
}
type Row = 'master' | 'effects' | 'language' | 'buttonOpacity' | 'layout' | 'movement' | 'shake' | 'back';
const settingsRow = async (page: Page, item: Row) => (await api(page, () => window.__PONCHO__!.settingsMenu())).find((r) => r.item === item)!;
/** Taps the left or right half of a settings row, in its vertical middle. */
async function tapHalf(page: Page, item: Row, side: 'left' | 'right'): Promise<void> {
  const r = await settingsRow(page, item);
  await tapVirtual(page, r.x + r.w * (side === 'left' ? 0.25 : 0.75), r.y + r.h / 2);
}
const scrollOf = (page: Page) => api(page, () => window.__PONCHO__!.settingsScroll());
/** Taps the middle of a scroll arrow's tap box, as a finger does (GDD-UI-02, "Scrolling"). */
async function tapArrow(page: Page, dir: 'above' | 'below'): Promise<void> {
  const a = (await scrollOf(page)).arrows.find((x) => x.dir === dir)!;
  await tapVirtual(page, a.tap.x + a.tap.w / 2, a.tap.y + a.tap.h / 2);
}
/** Taps the Settings row of the pause menu. */
async function tapPauseSettings(page: Page): Promise<void> {
  const r = (await api(page, () => window.__PONCHO__!.pauseMenu())).find((x) => x.item === 'settings')!;
  await tapVirtual(page, r.x + r.w / 2, r.y + r.h / 2);
}

test('GDD-UI-02 Settings from the pause menu: Down, Enter opens it on Master volume; Escape comes back with Settings chosen', async ({ page, isMobile }) => {
  await started(page);
  await openFromPause(page);
  const rows = await api(page, () => window.__PONCHO__!.settingsMenu());
  expect(await settingsDrawn(page)).toEqual({
    shown: true,
    title: 'Settings',
    prompt: '',
    from: 'pause',
    rows: shownRows(
      [
        { item: 'master', label: 'Master volume', value: 10, color: PALE },
        { item: 'effects', label: 'Effects volume', value: 10, color: GREY },
        { item: 'language', label: 'Language', value: 'English', color: GREY, valueX: 316 },
        { item: 'buttonOpacity', label: 'Button opacity', value: 'Medium', color: GREY, valueX: 316 },
        { item: 'layout', label: 'Layout', value: 'Standard', color: GREY, valueX: 316 },
        { item: 'movement', label: 'Movement', value: 'Stick', color: GREY, valueX: 316, valueY: isMobile ? 249 : 216 }, // the row's middle: 232 + 34 / 2 on a phone, 202 + 28 / 2 on a desktop
        { item: 'shake', label: 'Screen shake', value: 'On', color: GREY, valueX: 316 },
        { item: 'back', label: 'Back', value: null, color: GREY },
      ],
      isMobile,
    ),
    chosen: 'master',
  });
  expect(rows.map((r) => [r.item, r.x, r.y, r.w])).toEqual(
    shownRows([['master', 110, 62, 260], ['effects', 110, expect.any(Number), 260], ['language', 110, expect.any(Number), 260], ['buttonOpacity', 110, expect.any(Number), 260], ['layout', 110, expect.any(Number), 260], ['movement', 110, expect.any(Number), 260], ['shake', 110, expect.any(Number), 260], ['back', 110, expect.any(Number), 260]], isMobile),
  );
  expect((await api(page, () => window.__PONCHO__!.pauseDrawn())).shown).toBe(false); // it replaces the pause screen
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown);
  expect(await api(page, () => window.__PONCHO__!.pauseDrawn())).toMatchObject({ shown: true, menu: { chosen: 'settings' } });
  expect((await api(page, () => window.__PONCHO__!.playerPause())).paused).toBe(true);
  await press(page, 'Escape'); // a second Escape resumes
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
});

test('GDD-UI-02 Left and Right change the volume and the sound effects play at Master times Effects', async ({ page, isMobile }) => {
  await started(page);
  await openFromPause(page);
  expect(await sfxPlayed(page)).toEqual([]);
  await change(page, 'ArrowLeft', 'master', 9);
  await change(page, 'ArrowLeft', 'master', 8);
  await chooseRow(page, 'effects');
  for (const v of [9, 8, 7, 6, 5]) await change(page, 'ArrowLeft', 'effects', v);
  expect(await settingsDrawn(page)).toMatchObject({ rows: shownRows([{ value: 8, color: GREY }, { value: 5, color: PALE }, { value: 'English' }, { value: 'Medium' }, { value: 'Standard' }, { value: 'Stick' }, { value: 'On' }, { value: null }], isMobile), chosen: 'effects' });
  // One jump sound after each of the seven changes, at the volume it changed to.
  const played = await sfxPlayed(page);
  expect(played).toHaveLength(7);
  const want = [0.9, 0.8, 0.72, 0.64, 0.56, 0.48, 0.4];
  played.forEach((p, i) => {
    expect(p.key).toBe('sfx-jump');
    expect(p.volume).toBeCloseTo(want[i]!, 10);
  });
  expect(await api(page, () => window.__PONCHO__!.sfx())).toEqual(Array(7).fill('jump'));
  // Back to the level, and a real jump plays at the same volume.
  await press(page, 'Escape');
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  await frames(page);
  if (isMobile) await tapButton(page, 'jump');
  else await page.keyboard.press('Space', { delay: 60 });
  await page.waitForFunction(() => window.__PONCHO__!.sfxPlayed().length === 8);
  expect((await sfxPlayed(page))[7]).toMatchObject({ key: 'sfx-jump', rate: 1 });
  expect((await sfxPlayed(page))[7]!.volume).toBeCloseTo(0.4, 10);
});

test('GDD-UI-02 a volume at its end plays and saves nothing', async ({ page }) => {
  await started(page);
  await openFromPause(page);
  await press(page, 'ArrowRight'); // master is at 10 already
  await frames(page);
  await frames(page);
  expect(await settings(page)).toEqual({ master: 10, effects: 10, language: 'en', buttonOpacity: 'medium', layout: 'standard', movement: 'stick', shake: 'on' });
  expect(await sfxPlayed(page)).toEqual([]);
  expect(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBeNull();
  // The Left after it moves the volume, so the quiet above was the clamp and not a missed key.
  await change(page, 'ArrowLeft', 'master', 9);
  expect(await sfxPlayed(page)).toHaveLength(1);
  // At 0, Left changes nothing either.
  for (let v = 8; v >= 0; v--) await change(page, 'ArrowLeft', 'master', v);
  const n = (await sfxPlayed(page)).length;
  await press(page, 'ArrowLeft');
  await frames(page);
  await frames(page);
  expect(await sfxPlayed(page)).toHaveLength(n);
  expect(await settings(page)).toEqual({ master: 0, effects: 10, language: 'en', buttonOpacity: 'medium', layout: 'standard', movement: 'stick', shake: 'on' });
});

test('GDD-PRG-02 the settings are kept after a reload', async ({ page, isMobile }) => {
  await started(page);
  await openFromPause(page);
  for (const v of [9, 8, 7]) await change(page, 'ArrowLeft', 'master', v);
  // The fields this rule is about, not the whole saved text, which grows with each part the save gets (L-054).
  const saved: unknown = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY))!);
  expect(saved).toMatchObject({ version: 1, settings: { master: 7, effects: 10, language: 'en' } });
  await page.reload();
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  expect(await settings(page)).toEqual({ master: 7, effects: 10, language: 'en', buttonOpacity: 'medium', layout: 'standard', movement: 'stick', shake: 'on' });
  // The bars show it too: open the screen from the title.
  await press(page, 'ArrowDown');
  await press(page, 'ArrowDown');
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  expect(await settingsDrawn(page)).toMatchObject({ from: 'title', rows: shownRows([{ value: 7 }, { value: 10 }, { value: 'English' }, { value: 'Medium' }, { value: 'Standard' }, { value: 'Stick' }, { value: 'On' }, { value: null }], isMobile) });
});

// ---- GDD-UI-02, GDD-CTL-03: the Button opacity row ----
const opacityRow = async (page: Page) => (await settingsDrawn(page)).rows.find((r) => r.item === 'buttonOpacity')!;
/** Waits for the Button opacity row to read `name`, with the touch controls drawn at `step` in the same frame (L-033). */
const opacityIs = (page: Page, name: string, step: string) =>
  page.waitForFunction(([n, o]) => window.__PONCHO__!.settingsDrawn().rows.find((r) => r.item === 'buttonOpacity')?.value === n && window.__PONCHO__!.touch().opacity === o, [name, step] as const);
const savedSettings = async (page: Page): Promise<unknown> => {
  const saved: { settings: unknown } = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY))!);
  return saved.settings;
};

test('GDD-UI-02 Button opacity: Right and Left step it, it is saved, and the touch buttons change', async ({ page, isMobile }) => {
  await started(page);
  await openFromPause(page);
  for (const want of ['effects', 'language', 'buttonOpacity'] as const) {
    await press(page, 'ArrowDown');
    await page.waitForFunction((r) => window.__PONCHO__!.settingsDrawn().chosen === r, want);
  }
  expect(await opacityRow(page)).toMatchObject({ label: 'Button opacity', value: 'Medium', color: PALE });
  // Every alpha the buttons were drawn with at Medium: the other steps scale each one, capped at 1 (GDD-CTL-03).
  const medium = (await api(page, () => window.__PONCHO__!.touch())).styleAlphas;
  const scaled = async (factor: number) => {
    const drawn = (await api(page, () => window.__PONCHO__!.touch())).styleAlphas;
    expect(drawn).toHaveLength(medium.length);
    drawn.forEach((a, i) => expect(a).toBeCloseTo(Math.min(1, medium[i]! * factor), 10));
  };
  if (isMobile) expect(medium.length).toBeGreaterThan(0);
  const sfxBefore = (await api(page, () => window.__PONCHO__!.sfx())).length;
  await press(page, 'ArrowRight');
  await opacityIs(page, 'High', 'high');
  expect(await savedSettings(page)).toMatchObject({ buttonOpacity: 'high' });
  if (isMobile) expect((await api(page, () => window.__PONCHO__!.touch())).alphas.idleOutline).toBeCloseTo(0.525, 10);
  if (isMobile) await scaled(1.5);
  await press(page, 'ArrowLeft');
  await opacityIs(page, 'Medium', 'medium');
  await press(page, 'ArrowLeft');
  await opacityIs(page, 'Low', 'low');
  expect(await savedSettings(page)).toMatchObject({ buttonOpacity: 'low' });
  if (isMobile) expect((await api(page, () => window.__PONCHO__!.touch())).alphas.idleOutline).toBeCloseTo(0.175, 10);
  if (isMobile) await scaled(0.5);
  // At Low, one more Left changes nothing; the Right after it does, so the quiet was the end and not a missed key.
  await press(page, 'ArrowLeft');
  await frames(page);
  await frames(page);
  await opacityIs(page, 'Low', 'low');
  await press(page, 'ArrowRight');
  await opacityIs(page, 'Medium', 'medium');
  expect(await api(page, () => window.__PONCHO__!.sfx())).toHaveLength(sfxBefore); // no change plays a sound
});

test('GDD-CTL-03 Button opacity scales the slide stick and the Fuego button too', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // The Fuego button is drawn only in Fuego: give Poncho Fuego.
  await started(page);
  await api(page, () => window.__PONCHO__!.setPower('fuego'));
  await page.waitForFunction(() => {
    const ids = window.__PONCHO__!.touch().buttons.map((b) => b.id);
    return ids.includes('stick') && ids.includes('fuego');
  });
  await openFromPause(page);
  for (const want of ['effects', 'language', 'buttonOpacity'] as const) {
    await press(page, 'ArrowDown');
    await page.waitForFunction((r) => window.__PONCHO__!.settingsDrawn().chosen === r, want);
  }
  // Read on the Button opacity row, where the move and action buttons are drawn as a preview; on Master volume only the pause button is
  // (GDD-CTL-03 "In the menus").
  const preview = await api(page, () => window.__PONCHO__!.touch());
  expect(preview.drawn).toEqual(expect.arrayContaining(['claw', 'fuego', 'jump', 'pause', 'stick']));
  expect(preview.drawn).toHaveLength(5);
  const medium = preview.styleAlphas;
  expect(medium.length).toBeGreaterThan(0);
  const scaled = async (factor: number) => {
    const drawn = (await api(page, () => window.__PONCHO__!.touch())).styleAlphas;
    expect(drawn).toHaveLength(medium.length);
    drawn.forEach((a, i) => expect(a).toBeCloseTo(Math.min(1, medium[i]! * factor), 10));
  };
  await press(page, 'ArrowRight');
  await opacityIs(page, 'High', 'high');
  await scaled(1.5);
  await press(page, 'ArrowLeft');
  await opacityIs(page, 'Medium', 'medium');
  await press(page, 'ArrowLeft');
  await opacityIs(page, 'Low', 'low');
  await scaled(0.5);
});

test("GDD-UI-02 on touch, tapping Button opacity's halves steps it down and up", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await tapHalf(page, 'buttonOpacity', 'left');
  await opacityIs(page, 'Low', 'low');
  expect(await settingsDrawn(page)).toMatchObject({ chosen: 'buttonOpacity' }); // a tap on the row chooses it
  await tapHalf(page, 'buttonOpacity', 'right');
  await opacityIs(page, 'Medium', 'medium');
  await tapHalf(page, 'buttonOpacity', 'right');
  await opacityIs(page, 'High', 'high');
  expect(await savedSettings(page)).toMatchObject({ buttonOpacity: 'high' });
});

test('GDD-PRG-02 Button opacity is kept after a reload', async ({ page }) => {
  await started(page);
  await openFromPause(page);
  await chooseRow(page, 'buttonOpacity');
  await press(page, 'ArrowRight');
  await opacityIs(page, 'High', 'high');
  await page.reload();
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  expect(await settings(page)).toMatchObject({ buttonOpacity: 'high' });
  await page.waitForFunction(() => window.__PONCHO__!.touch().opacity === 'high');
  await press(page, 'ArrowDown');
  await press(page, 'ArrowDown');
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  expect(await opacityRow(page)).toMatchObject({ value: 'High' });
});

// ---- GDD-UI-02, GDD-CTL-03: the Layout row ----
const layoutRow = async (page: Page) => (await settingsDrawn(page)).rows.find((r) => r.item === 'layout')!;
/** Waits for the Layout row to read `name`, with the touch controls laid out as `layout` in the same frame (L-033). */
const layoutIs = (page: Page, name: string, layout: string) =>
  page.waitForFunction(([n, l]) => window.__PONCHO__!.settingsDrawn().rows.find((r) => r.item === 'layout')?.value === n && window.__PONCHO__!.touch().layout === l, [name, layout] as const);
const touchState = (page: Page) => api(page, () => window.__PONCHO__!.touch());
const buttonOf = async (page: Page, id: string) => (await touchState(page)).buttons.find((b) => b.id === id)!;

test('GDD-UI-02 Layout: Right and Left step it, it is saved, and the touch buttons move', async ({ page, isMobile }) => {
  await started(page);
  await openFromPause(page);
  await chooseRow(page, 'layout');
  expect(await layoutRow(page)).toMatchObject({ label: 'Layout', value: 'Standard', color: PALE });
  const sfxBefore = (await api(page, () => window.__PONCHO__!.sfx())).length;
  const standard = (await touchState(page)).buttons;
  if (isMobile) {
    // GDD-CTL-03: Jump is 92 CSS px across and its centre 64 in from the safe area's right edge: its right edge is 18 in, at 844 - 18 on this phone.
    expect((await buttonCss(page, 'jump')).right).toBeCloseTo(826, 1);
  }
  await press(page, 'ArrowRight');
  await layoutIs(page, 'Mirrored', 'mirrored');
  expect(await savedSettings(page)).toMatchObject({ layout: 'mirrored' });
  if (isMobile) {
    // The buttons drawn over the settings screen have moved as the step was picked; pause has not.
    const mirrored = (await touchState(page)).buttons;
    expect((await buttonCss(page, 'jump')).left).toBeCloseTo(18, 1); // 64 in from the left edge, less its radius of 46
    expect(mirrored.find((b) => b.id === 'pause')).toEqual(standard.find((b) => b.id === 'pause'));
  } else {
    // A device without touch has no touch buttons, in either layout (GDD-CTL-03: they show only on devices that report touch).
    expect(standard).toEqual([]);
    expect(await touchState(page)).toMatchObject({ buttons: [], visible: false });
  }
  // At Mirrored, one more Right changes nothing; the Left after it does, so the quiet was the end and not a missed key.
  await press(page, 'ArrowRight');
  await frames(page);
  await frames(page);
  await layoutIs(page, 'Mirrored', 'mirrored');
  await press(page, 'ArrowLeft');
  await layoutIs(page, 'Standard', 'standard');
  expect(await savedSettings(page)).toMatchObject({ layout: 'standard' });
  if (isMobile) {
    expect((await buttonCss(page, 'jump')).right).toBeCloseTo(826, 1); // back at the right edge
  }
  await press(page, 'ArrowLeft');
  await frames(page);
  await frames(page);
  await layoutIs(page, 'Standard', 'standard');
  expect(await api(page, () => window.__PONCHO__!.sfx())).toHaveLength(sfxBefore); // no change plays a sound
  // Enter on the row does nothing.
  await press(page, 'Enter');
  await frames(page);
  await frames(page);
  expect(await settingsDrawn(page)).toMatchObject({ shown: true, chosen: 'layout' });
});

test("GDD-UI-02 on touch, tapping Layout's halves steps it down and up", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await tapHalf(page, 'layout', 'left');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'layout'); // a tap on the row chooses it
  await frames(page);
  await layoutIs(page, 'Standard', 'standard'); // and at Standard the left half changes nothing
  await tapHalf(page, 'layout', 'right');
  await layoutIs(page, 'Mirrored', 'mirrored');
  expect(await savedSettings(page)).toMatchObject({ layout: 'mirrored' });
  await tapHalf(page, 'layout', 'left');
  await layoutIs(page, 'Standard', 'standard');
  expect(await savedSettings(page)).toMatchObject({ layout: 'standard' });
});

test('GDD-PRG-02 Layout is kept after a reload', async ({ page }) => {
  await started(page);
  await openFromPause(page);
  await chooseRow(page, 'layout');
  await press(page, 'ArrowRight');
  await layoutIs(page, 'Mirrored', 'mirrored');
  await page.reload();
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  expect(await settings(page)).toMatchObject({ layout: 'mirrored' });
  await page.waitForFunction(() => window.__PONCHO__!.touch().layout === 'mirrored');
  await press(page, 'ArrowDown');
  await press(page, 'ArrowDown');
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  expect(await layoutRow(page)).toMatchObject({ value: 'Mirrored' });
});

test('GDD-PRG-02 something unreadable in the storage opens the game with the defaults', async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, '{"version":1,"settings":{"master":4,"effects":99}}'), SAVE_KEY);
  await openGame(page);
  expect(await settings(page)).toEqual({ master: 4, effects: 10, language: 'en', buttonOpacity: 'medium', layout: 'standard', movement: 'stick', shake: 'on' });
});

test('GDD-PRG-02 with storage refused the game plays with defaults and no error', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new Error('storage refused');
    };
    Storage.prototype.setItem = () => {
      throw new Error('storage refused');
    };
  });
  const errors = await boot(page);
  expect(await settings(page)).toEqual({ master: 10, effects: 10, language: 'en', buttonOpacity: 'medium', layout: 'standard', movement: 'stick', shake: 'on' });
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await openFromPause(page);
  await change(page, 'ArrowLeft', 'master', 9); // this visit's settings still work
  await page.waitForFunction(() => window.__PONCHO__!.sfxPlayed().length === 1);
  await frames(page);
  expect(errors).toEqual([]);
});

test('GDD-UI-02 on touch, tapping a volume row\'s halves lowers and raises it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await tapHalf(page, 'master', 'left');
  await page.waitForFunction(() => window.__PONCHO__!.settings().master === 9);
  await tapHalf(page, 'master', 'left');
  await page.waitForFunction(() => window.__PONCHO__!.settings().master === 8);
  await tapHalf(page, 'master', 'right');
  await page.waitForFunction(() => window.__PONCHO__!.settings().master === 9);
  // A tap on another volume row chooses it.
  await tapHalf(page, 'effects', 'left');
  await page.waitForFunction(() => window.__PONCHO__!.settings().effects === 9);
  expect(await settingsDrawn(page)).toMatchObject({ chosen: 'effects', rows: shownRows([{ value: 9 }, { value: 9 }, { value: 'English' }, { value: 'Medium' }, { value: 'Standard' }, { value: 'Stick' }, { value: 'On' }, { value: null }], isMobile) });
});

test('GDD-UI-02 on touch, the down arrow brings Back into view row by row, and a tap on it leaves', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  // Back is two rows out of sight on the phone: each tap on the down arrow brings one row into view and chooses it, and a tap on Back leaves.
  await tapArrow(page, 'below');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'shake');
  await tapArrow(page, 'below');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'back');
  await tapHalf(page, 'back', 'right');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown);
  expect(await api(page, () => window.__PONCHO__!.pauseDrawn())).toMatchObject({ shown: true, menu: { chosen: 'settings' } });
  expect((await api(page, () => window.__PONCHO__!.playerPause())).paused).toBe(true);
});

test('GDD-UI-02 a tap off the rows on the settings screen does nothing', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await tapVirtual(page, 60, 120);
  await tapVirtual(page, 420, 120);
  await frames(page);
  await page.waitForTimeout(200);
  expect(await settingsDrawn(page)).toMatchObject({ shown: true, from: 'pause', chosen: 'master' });
  expect((await api(page, () => window.__PONCHO__!.playerPause()))).toMatchObject({ paused: true, settings: 'master' });
  expect(await settings(page)).toEqual({ master: 10, effects: 10, language: 'en', buttonOpacity: 'medium', layout: 'standard', movement: 'stick', shake: 'on' });
});

test('GDD-UI-02 a finger pressed on the settings screen is held back after the resume', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' });
  await started(page);
  const cdp = await page.context().newCDPSession(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  const x0 = (await api(page, () => window.__PONCHO__!.state())).x;
  // On the Button opacity row's left half, inside the move zone the slide stick reads (x < 240, y >= 90, GDD-CTL-03).
  const row = await settingsRow(page, 'buttonOpacity');
  expect(row.y).toBeGreaterThanOrEqual(135);
  await touchAt(page, cdp, 'touchStart', [{ x: 150, y: row.y + row.h / 2, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.settings().buttonOpacity === 'low'); // it was a tap on the row
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown);
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  const t = await ticks(page);
  await page.waitForFunction((t0) => window.__PONCHO__!.ticks() > t0 + 20, t);
  expect((await api(page, () => window.__PONCHO__!.state())).x).toBe(x0); // 20 steps with the finger down, none moved him
  expect((await api(page, () => window.__PONCHO__!.touch())).stick).toBe(0);
  await touchAt(page, cdp, 'touchEnd', []);
});

test('GDD-UI-02 Settings from the title: Down, Enter opens it, Left does not start the level, Back returns with Settings chosen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await openGame(page);
  await press(page, 'ArrowDown'); // Start, Map, Settings: two Downs
  await press(page, 'ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'settings');
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  expect(await settingsDrawn(page)).toMatchObject({ from: 'title', chosen: 'master', rows: shownRows([{ value: 10 }, { value: 10 }, { value: 'English' }, { value: 'Medium' }, { value: 'Standard' }, { value: 'Stick' }, { value: 'On' }, { value: null }], isMobile) });
  expect((await api(page, () => window.__PONCHO__!.titleDrawn())).shown).toBe(false); // it replaces the title screen
  await page.keyboard.press('ArrowLeft'); // the game's Left button, which starts nothing here
  await page.waitForFunction(() => window.__PONCHO__!.settings().master === 9);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.settings().master === 10);
  await page.keyboard.press('KeyX'); // nor does claw
  await page.waitForTimeout(250);
  expect(await ticks(page)).toBe(0);
  expect((await settingsDrawn(page)).shown).toBe(true);
  // Back with Left held since the settings screen: no start. A new press of Left then does.
  await chooseRow(page, 'back');
  await page.keyboard.down('ArrowLeft');
  await frames(page); // a frame on the settings screen sees it held
  await frames(page);
  await press(page, 'Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown);
  expect(await api(page, () => window.__PONCHO__!.titleDrawn())).toMatchObject({ shown: true, menu: { chosen: 'settings' } });
  await page.waitForTimeout(250);
  expect((await api(page, () => window.__PONCHO__!.titleDrawn())).shown).toBe(true);
  expect(await ticks(page)).toBe(0);
  await page.keyboard.up('ArrowLeft');
  await frames(page);
  await frames(page);
  await page.keyboard.press('ArrowLeft'); // a new press starts the level
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
});

test('GDD-UI-02 on touch, a tap on the title\'s Settings row opens settings and does not start the level', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await openGame(page);
  const before = (await api(page, () => window.__PONCHO__!.touch())).mode;
  const row = (await api(page, () => window.__PONCHO__!.titleMenu())).find((r) => r.item === 'settings')!;
  // The row lies in the move zone the slide stick reads (x 160 to 240 of it, y above 90, GDD-CTL-03).
  expect(row.y).toBeGreaterThan(135);
  await tapVirtual(page, row.x + row.w / 2, row.y + row.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await page.waitForTimeout(250);
  expect(await settingsDrawn(page)).toMatchObject({ from: 'title', chosen: 'master' });
  expect(await ticks(page)).toBe(0);
  // Back with a tap (two taps on the down arrow bring it into view first), then a finger held on the row across several frames.
  await tapArrow(page, 'below');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'shake');
  await tapArrow(page, 'below');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'back');
  await tapHalf(page, 'back', 'left');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown);
  expect(await api(page, () => window.__PONCHO__!.titleDrawn())).toMatchObject({ shown: true, menu: { chosen: 'settings' } });
  const cdp = await page.context().newCDPSession(page);
  await touchAt(page, cdp, 'touchStart', [{ x: 170, y: row.y + row.h / 2, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await page.waitForTimeout(300);
  expect(await ticks(page)).toBe(0);
  expect(await settingsDrawn(page)).toMatchObject({ shown: true, from: 'title' });
  expect((await api(page, () => window.__PONCHO__!.touch())).mode).toBe(before);
  await touchAt(page, cdp, 'touchEnd', []);
  await page.waitForTimeout(150);
  expect((await api(page, () => window.__PONCHO__!.touch())).mode).toBe(before);
  expect(await ticks(page)).toBe(0);
});

test('GDD-UI-02 on touch in slide-stick mode, a finger held on the title\'s Settings row steers nothing and the hidden buttons press nothing', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { movement: 'stick' }); // the choice the player saved (GDD-UI-02, the Movement row)
  await openGame(page);
  expect((await api(page, () => window.__PONCHO__!.touch())).mode).toBe('stick');
  const row = (await api(page, () => window.__PONCHO__!.titleMenu())).find((r) => r.item === 'settings')!;
  const cdp = await page.context().newCDPSession(page);
  // Inside the move zone the stick reads (x < 240, y >= 90, GDD-CTL-03), at the far left of the Settings row, off the track's centre.
  await touchAt(page, cdp, 'touchStart', [{ x: row.x + 4, y: row.y + row.h / 2, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await page.waitForTimeout(300);
  expect(await api(page, () => window.__PONCHO__!.touch())).toMatchObject({ mode: 'stick', stick: 0, pressed: [] });
  expect(await ticks(page)).toBe(0);
  await touchAt(page, cdp, 'touchEnd', []);
});

// L-023: an overlay is checked for what it must dim and for what it must leave alone. The second life triangle on the HUD (x 21 to 31,
// y 8 to 17) is red in its fill; a floor tile right of the spawn, clear of the touch buttons, is left of the settings panel (x 100 to 380)
// and right of the slide stick (x 6 to 90).
const hudTriangle = { x: 26, y: 14 };
const floorTile = { x: 94, y: 248 };
type Rgb = { r: number; g: number; b: number };
/** GDD-ART-07: the level behind a panel is dimmed half way toward the panel's colour, #1D1428: how far a pixel is from that. */
const offDim = (lit: Rgb, dim: Rgb) => Math.max(Math.abs(dim.r - (lit.r + 0x1d) / 2), Math.abs(dim.g - (lit.g + 0x14) / 2), Math.abs(dim.b - (lit.b + 0x28) / 2));
/** The rows of pixels the lives (left of the panel's bands, which start at x 95) and the hilo counter (right of them) are drawn on, and a spot of the same sky with neither. */
const hudRows = [9, 10, 11, 12, 13, 14, 15, 16].flatMap((y) => [...Array.from({ length: 44 }, (_, i) => ({ x: 8 + 2 * i, y })), ...Array.from({ length: 30 }, (_, i) => ({ x: 420 + 2 * i, y }))]);
const sky = { x: 400, y: 14 };

test('GDD-UI-02 opened from the pause menu the settings screen dims the level and lies under the HUD', async ({ page }) => {
  await started(page);
  await frames(page);
  const lit = (await pixelsAt(page, [floorTile, hudTriangle])) as { r: number; g: number; b: number }[];
  await openFromPause(page);
  await page.waitForTimeout(150);
  const [floor, hud] = await pixelsAt(page, [floorTile, hudTriangle]);
  expect(offDim(lit[0]!, floor!), `${JSON.stringify(lit[0])} dimmed to ${JSON.stringify(floor)}`).toBeLessThanOrEqual(3);
  expect(red(hud!)).toBeGreaterThan(red(lit[1]!) * 0.9); // the HUD shows through unchanged
});

test('GDD-ART-07 opened from the title menu the settings screen dims the level, which shows no HUD there', async ({ page }) => {
  await openGame(page);
  await frames(page);
  const lit = (await pixelsAt(page, [floorTile]))[0]!; // the title has no veil
  await press(page, 'ArrowDown');
  await press(page, 'ArrowDown');
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await page.waitForTimeout(150);
  const [floor, plain, ...rows] = await pixelsAt(page, [floorTile, sky, ...hudRows]);
  expect(offDim(lit, floor!), `${JSON.stringify(lit)} dimmed to ${JSON.stringify(floor)}`).toBeLessThanOrEqual(3);
  // Every pixel of the two HUD rows is the sky's: no triangle, no spool and no digit.
  const off = rows.flatMap((c, i) => (Math.max(Math.abs(c.r - plain!.r), Math.abs(c.g - plain!.g), Math.abs(c.b - plain!.b)) > 12 ? [{ ...hudRows[i]!, ...c }] : []));
  expect(off).toEqual([]);
});

/** The most a pixel's channel is off a '#RRGGBB' colour. */
const offHex = (c: Rgb, hex: string) => Math.max(...[c.r, c.g, c.b].map((v, i) => Math.abs(v - parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16))));

// GDD-ART-07: a volume's bars are in its row's colour, the empty ones outlined: greyed, and on the chosen row's red plate crimson.
test('GDD-ART-07 the volume bars are drawn in the row\'s colour and the empty ones outlined', async ({ page, isMobile }) => {
  await seedSettings(page, { master: 8, effects: 5 });
  await openGame(page);
  await press(page, 'ArrowDown');
  await press(page, 'ArrowDown');
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await frames(page);
  const rows = await api(page, () => window.__PONCHO__!.settingsMenu());
  // The bars of a volume row: 10 of them, 5 x 10 px with 2 px between, the last ending 20 px inside the row's right edge.
  const bar = (row: number, i: number) => ({ x: rows[row]!.x + rows[row]!.w - 20 - 68 + i * 7, y: Math.round(rows[row]!.y + (rows[row]!.h - 10) / 2) });
  const middle = (row: number, i: number) => ({ x: bar(row, i).x + 2.5, y: bar(row, i).y + 5 });
  const seen = await pixelsAt(page, [middle(0, 7), middle(0, 8), middle(1, 4), middle(1, 5)]);
  const want = ['#F1F3E3', '#D23F42', '#B9A9B8', '#2D1E39']; // Master chosen: filled cream, empty the red plate; Effects: filled dimmed, empty the dark plate
  expect(seen.map((c, i) => offHex(c, want[i]!) <= 12), JSON.stringify(seen)).toEqual([true, true, true, true]);
  // The outline is 1 game px: read on the desktop's screen only, where it is more than 2 px wide (L-017).
  if (isMobile) return;
  const edges = await pixelsAt(page, [{ x: bar(0, 8).x + 0.5, y: bar(0, 8).y + 5 }, { x: bar(1, 5).x + 0.5, y: bar(1, 5).y + 5 }]);
  expect([offHex(edges[0]!, '#823241') <= 12, offHex(edges[1]!, '#7D6E86') <= 12], JSON.stringify(edges)).toEqual([true, true]);
});

test('GDD-UI-02 a phone turned upright on the settings screen asks to turn sideways and keeps the chosen row', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  await openFromPause(page);
  await chooseRow(page, 'effects');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().prompt === 'Turn your device sideways');
  expect(await settingsDrawn(page)).toMatchObject({ shown: true, rows: [], chosen: null });
  // Upright, a key and a tap on the old row place do nothing.
  await press(page, 'ArrowLeft');
  await press(page, 'ArrowDown');
  await frames(page);
  expect(await settings(page)).toEqual({ master: 10, effects: 10, language: 'en', buttonOpacity: 'medium', layout: 'standard', movement: 'stick', shake: 'on' });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().prompt === '' && window.__PONCHO__!.settingsDrawn().chosen !== null);
  expect(await settingsDrawn(page)).toMatchObject({ chosen: 'effects', from: 'pause' });
});

// ---- GDD-CTL-03: the mirrored layout in play ----
test('GDD-CTL-03 mirrored: the jump button on the left jumps and the left/right buttons on the right run', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { layout: 'mirrored', ...BUTTONS });
  await start(page, true, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const right = await buttonOf(page, 'right');
  expect((await touchState(page)).layout).toBe('mirrored');
  expect((await buttonCss(page, 'jump')).left).toBeCloseTo(18, 1); // bottom-left
  expect(right.x).toBeGreaterThan(240); // bottom-right
  const x0 = (await api(page, () => window.__PONCHO__!.state())).x;
  await touchAt(page, cdp, 'touchStart', [{ x: right.x + right.w / 2, y: right.y + right.h / 2, id: 1 }]);
  await page.waitForFunction((x) => window.__PONCHO__!.state().x > x + 8, x0); // held for several frames, he runs right
  expect((await touchState(page)).pressed).toEqual(['right']);
  await touchAt(page, cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx === 0);
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  await tapButton(page, 'jump');
  await page.waitForFunction(() => !window.__PONCHO__!.state().grounded);
});

test('GDD-CTL-03 mirrored slide stick steers from its track on the right, and a finger left of the middle, in the action zone, does not steer', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { layout: 'mirrored', movement: 'stick' });
  await start(page, true, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  const cdp = await page.context().newCDPSession(page);
  const touch = await touchState(page);
  expect([touch.layout, touch.mode]).toEqual(['mirrored', 'stick']);
  const track = touch.buttons.find((b) => b.id === 'stick')!;
  expect(track.x + track.w / 2).toBeGreaterThan(240);
  // A finger landing at the track's right end reads no push (the centre is where it landed), and sliding `fullCss` CSS px right of it, toward the
  // screen's edge, steers right for several frames.
  const x0 = (await api(page, () => window.__PONCHO__!.state())).x;
  const landing = { x: track.x + track.w - 2, y: track.y + track.h / 2, id: 1 };
  await touchAt(page, cdp, 'touchStart', [landing]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.join() === 'move');
  const t1 = await ticks(page);
  await page.waitForFunction((t0) => window.__PONCHO__!.ticks() > t0 + 10, t1);
  expect((await touchState(page)).stick).toBe(0);
  expect((await api(page, () => window.__PONCHO__!.state())).x).toBe(x0);
  await touchAt(page, cdp, 'touchMove', [{ ...landing, x: landing.x + TOUCH_STICK.fullCss / ((await page.locator('canvas').boundingBox())!.width / 480) }]);
  await page.waitForFunction((x) => window.__PONCHO__!.state().x > x + 8, x0);
  expect((await touchState(page)).stick).toBeGreaterThan(0);
  await touchAt(page, cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.state().vx === 0);
  // A finger left of the middle, on no button, is in the action zone (GDD-CTL-03 "Touch zones"): it claims Claw, whose box starts 4 px under it, and steers nothing.
  const spot = { x: 100, y: 220 };
  for (const b of touch.buttons) expect(spot.x >= b.x && spot.x < b.x + b.w && spot.y >= b.y && spot.y < b.y + b.h, `(100, 220) is on ${b.id}`).toBe(false);
  const x1 = (await api(page, () => window.__PONCHO__!.state())).x;
  await touchAt(page, cdp, 'touchStart', [{ ...spot, id: 1 }]);
  const t = await ticks(page);
  await page.waitForFunction((t0) => window.__PONCHO__!.ticks() > t0 + 20, t);
  expect((await api(page, () => window.__PONCHO__!.state())).x).toBe(x1);
  expect((await touchState(page)).stick).toBe(0);
  expect((await touchState(page)).claims).toEqual(['claw']);
  await touchAt(page, cdp, 'touchEnd', []);
});

test('GDD-CTL-03 mirrored: a finger held on the Layout row, in the mirrored move zone, steers nothing after Back and the resume', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { layout: 'mirrored', movement: 'stick' });
  await start(page, true, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded && window.__PONCHO__!.touch().mode === 'stick');
  const cdp = await page.context().newCDPSession(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  const x0 = (await api(page, () => window.__PONCHO__!.state())).x;
  // On the Layout row's right half, inside the move zone the mirrored slide stick reads (x >= 240, y >= 90, GDD-CTL-03). The stick's centre is
  // where the finger landed and a landing is no push, so after the resume the finger slides `fullCss` CSS px left of it: a stick that read it would
  // steer left at full speed (L-035). Mirrored is the last step: the right half moves nothing.
  const row = await settingsRow(page, 'layout');
  const finger = { x: row.x + row.w * 0.75, y: row.y + row.h / 2 };
  expect(finger.x).toBeGreaterThanOrEqual(240);
  expect(finger.y).toBeGreaterThanOrEqual(135);
  await touchAt(page, cdp, 'touchStart', [{ ...finger, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'layout'); // it was a tap on the row
  expect(await settings(page)).toMatchObject({ layout: 'mirrored' });
  await press(page, 'Escape'); // Back to the pause menu
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown);
  // The resume: a second finger on the pause button, the first still down.
  const pause = await buttonOf(page, 'pause');
  await touchAt(page, cdp, 'touchStart', [{ ...finger, id: 1 }, { x: pause.x + pause.w / 2, y: pause.y + pause.h / 2, id: 2 }]);
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  // The held finger slides `fullCss` CSS px to the left of where it landed (still on the picture): from there a stick would read it at full speed.
  const full = TOUCH_STICK.fullCss / ((await page.locator('canvas').boundingBox())!.width / 480);
  await touchAt(page, cdp, 'touchMove', [{ ...finger, x: finger.x - full, id: 1 }, { x: pause.x + pause.w / 2, y: pause.y + pause.h / 2, id: 2 }]);
  const t = await ticks(page);
  await page.waitForFunction((t0) => window.__PONCHO__!.ticks() > t0 + 20, t);
  expect((await api(page, () => window.__PONCHO__!.state())).x).toBe(x0); // 20 steps with the finger down, none moved him
  expect((await touchState(page)).stick).toBe(0);
  expect((await touchState(page)).claims).toEqual(['move', 'pause']); // the held finger is a move finger, held back since the pause
  await touchAt(page, cdp, 'touchEnd', []);
});

// ---- GDD-UI-02, GDD-CTL-03, GDD-PRG-02: the Movement row ----
test("GDD-UI-02 Movement: Left on the row puts the arrow buttons in the slide stick's place at once and saves it, and Right brings the stick back", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  await openFromPause(page);
  await chooseRow(page, 'movement');
  const touch = await touchState(page);
  expect(touch.mode).toBe('stick'); // the default (GDD-CTL-03)
  expect(touch.buttons.map((b) => b.id)).toContain('stick');
  for (const id of ['left', 'right', 'mode']) expect(touch.buttons.map((b): string => b.id)).not.toContain(id);
  // The value as its text object holds it (L-010): shown, pale on the chosen row, on the row's middle line, 232 + 34 / 2 = 249 on the phone.
  expect((await settingsDrawn(page)).rows.find((r) => r.item === 'movement')).toMatchObject({ label: 'Movement', value: 'Stick', color: PALE, valueX: 316, valueY: 249 });
  // The touch controls, the row's value and the save change together, read in one frame (L-033); beside Buttons the save says it was picked (GDD-PRG-02).
  const shows = (want: { mode: string; value: string }) =>
    page.waitForFunction(([w, key]) => {
      const t = window.__PONCHO__!.touch();
      const ids = t.buttons.map((b): string => b.id);
      const moves = w.mode === 'stick' ? ids.includes('stick') && !ids.includes('left') && !ids.includes('right') : ids.includes('left') && ids.includes('right') && !ids.includes('stick');
      const text = localStorage.getItem(key);
      const parsed: { settings?: { movement?: unknown; buttonsPicked?: unknown } } | null = text === null ? null : JSON.parse(text);
      const saved = parsed?.settings?.movement === w.mode && parsed?.settings?.buttonsPicked === (w.mode === 'buttons' ? true : undefined);
      const row = window.__PONCHO__!.settingsDrawn().rows.find((r) => r.item === 'movement');
      return t.mode === w.mode && moves && !ids.includes('mode') && row?.value === w.value && row.color === '#F1F3E3' && row.valueY === 249 && saved;
    }, [want, SAVE_KEY] as const);
  await press(page, 'ArrowLeft');
  await shows({ mode: 'buttons', value: 'Buttons' });
  await press(page, 'ArrowRight');
  await shows({ mode: 'stick', value: 'Stick' });
  // With another row chosen the value is the grey of an unchosen row.
  await press(page, 'ArrowUp');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'layout');
  expect((await settingsDrawn(page)).rows.find((r) => r.item === 'movement')).toMatchObject({ value: 'Stick', color: GREY, valueY: 249 });
});

// The Movement row chosen and pale, the touch controls and the save, read in one frame (L-033).
const movementShows = (page: Page, mode: string) =>
  page.waitForFunction(([m, key]) => {
    const d = window.__PONCHO__!;
    const ids = d.touch().buttons.map((b): string => b.id);
    const moves = m === 'stick' ? ids.includes('stick') && !ids.includes('left') && !ids.includes('right') : ids.includes('left') && ids.includes('right') && !ids.includes('stick');
    const text = localStorage.getItem(key);
    const parsed: { settings?: { movement?: unknown } } | null = text === null ? null : JSON.parse(text);
    const row = d.settingsDrawn().rows.find((r) => r.item === 'movement');
    return d.settingsDrawn().chosen === 'movement' && row?.color === '#F1F3E3' && d.touch().mode === m && moves && parsed?.settings?.movement === m;
  }, [mode, SAVE_KEY] as const);

test("GDD-UI-02 Movement: a tap on the row's left half chooses Buttons, and chooses the row", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await started(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'master');
  await tapHalf(page, 'movement', 'left');
  await movementShows(page, 'buttons');
  // At Buttons the left half asks for the step before the first: no wrap-around.
  await tapHalf(page, 'movement', 'left');
  await frames(page);
  await frames(page);
  await movementShows(page, 'buttons');
});

test("GDD-UI-02 Movement: a tap on the row's right half chooses Stick, and chooses the row", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, BUTTONS);
  await started(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'master');
  await tapHalf(page, 'movement', 'right');
  await movementShows(page, 'stick');
  // Nor past Stick, the last.
  await tapHalf(page, 'movement', 'right');
  await frames(page);
  await frames(page);
  await movementShows(page, 'stick');
});

test('GDD-UI-02 Movement: a finger that went down on the row is held back after the resume until it lifts', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, BUTTONS); // so that the finger's tap on the row's right half changes it
  await started(page);
  await openFromPause(page);
  const cdp = await page.context().newCDPSession(page);
  // Three quarters along the Movement row, on its middle line: right of the middle, the action side, on no drawn box, nearest Claw (GDD-CTL-03).
  const row = await settingsRow(page, 'movement');
  const finger = { x: row.x + row.w * 0.75, y: row.y + row.h / 2, id: 1 };
  expect(finger).toMatchObject({ x: 305, y: 249 });
  await touchAt(page, cdp, 'touchStart', [finger]);
  await page.waitForFunction(() => window.__PONCHO__!.settings().movement === 'stick' && window.__PONCHO__!.touch().mode === 'stick'); // it was a tap on the row
  for (const b of (await touchState(page)).buttons) expect(finger.x >= b.x && finger.x < b.x + b.w && finger.y >= b.y && finger.y < b.y + b.h, `the finger is on ${b.id}`).toBe(false);
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown);
  await press(page, 'Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  // Every frame of the next 10 after the resume, and at least 10 steps (L-073): nothing pressed, the stick at rest, no jump and no swing.
  const seen = await page.evaluate(
    () =>
      new Promise<{ pressed: number; stick: number; airborne: boolean; swings: number }>((done) => {
        const p = window.__PONCHO__!;
        const t0 = p.ticks();
        const swings0 = p.swings();
        const out = { pressed: 0, stick: 0, airborne: false, swings: 0 };
        let n = 0;
        const tick = () => {
          out.pressed = Math.max(out.pressed, p.touch().pressed.length);
          out.stick = Math.max(out.stick, Math.abs(p.touch().stick));
          out.airborne ||= !p.state().grounded;
          out.swings = p.swings() - swings0;
          n++;
          if (n < 10 || p.ticks() < t0 + 10) requestAnimationFrame(tick);
          else done(out);
        };
        tick();
      }),
  );
  expect(seen).toEqual({ pressed: 0, stick: 0, airborne: false, swings: 0 });
  // Lifted and put down again at the same place, it is a new press: Claw, the button its place claims.
  await touchAt(page, cdp, 'touchEnd', []);
  await page.waitForFunction(() => window.__PONCHO__!.touch().claims.length === 0);
  await touchAt(page, cdp, 'touchStart', [finger]);
  await page.waitForFunction(() => window.__PONCHO__!.touch().pressed.join() === 'claw' && window.__PONCHO__!.touch().claims.join() === 'claw');
  await touchAt(page, cdp, 'touchEnd', []);
});

/** What the game opens with on the Movement row (GDD-UI-02): the touch controls' mode, whether the stick and the two arrow buttons are laid out, and the row's value on the settings screen. */
async function movementOnOpening(page: Page): Promise<{ mode: string; stick: boolean; left: boolean; right: boolean; value: unknown }> {
  await started(page);
  await frames(page);
  const touch = await touchState(page);
  const ids = touch.buttons.map((b): string => b.id);
  await openFromPause(page);
  const value = (await settingsDrawn(page)).rows.find((r) => r.item === 'movement')!.value;
  return { mode: touch.mode, stick: ids.includes('stick'), left: ids.includes('left'), right: ids.includes('right'), value };
}
const OPENS_WITH_STICK = { mode: 'stick', stick: true, left: false, right: false, value: 'Stick' };

test("GDD-UI-02 GDD-CTL-03 Movement: a first visit opens with the slide stick, and the old switch's saved choice is not read", async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  // No save, and the key the old mode switch kept its choice in.
  await page.addInitScript((key) => {
    localStorage.removeItem(key);
    localStorage.setItem('poncho.touchMode', 'buttons');
  }, SAVE_KEY);
  expect(await movementOnOpening(page)).toEqual(OPENS_WITH_STICK);
  expect(await page.evaluate(() => localStorage.getItem('poncho.touchMode'))).toBe('buttons'); // still there, untouched
});

test('GDD-PRG-02 Movement: a save from before the slide stick was the default, whose Buttons was never picked, opens with the stick', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await seedSettings(page, { master: 4, movement: 'buttons' }); // as a save from before GDD 0.14.19 said wherever Stick had not been picked
  expect(await movementOnOpening(page)).toEqual(OPENS_WITH_STICK);
  expect(await settings(page)).toMatchObject({ master: 4, movement: 'stick' }); // the rest of the save is read
});

// Two tests, one reload each, so each stays well inside the 30 s limit on a slow runner (L-118): the second starts from the first's save.
for (const [key, want, value] of [['ArrowLeft', 'buttons', 'Buttons'], ['ArrowRight', 'stick', 'Stick']] as const) {
  test(`GDD-PRG-02 Movement: ${value} picked on the row${want === 'stick' ? ', after Buttons was,' : ''} is kept after a reload`, async ({ page, isMobile }) => {
    // The first test's save, put there once: `seedSettings` would put it back on the reload.
    if (want === 'stick') {
      await page.addInitScript(([slot, text]) => {
        if (localStorage.getItem(slot) === null) localStorage.setItem(slot, text);
      }, ['poncho-siete-vidas', JSON.stringify({ version: 1, settings: BUTTONS })] as const);
    }
    await started(page);
    expect(await settings(page)).toMatchObject({ movement: want === 'stick' ? 'buttons' : 'stick' });
    await openFromPause(page);
    await chooseRow(page, 'movement');
    await press(page, key);
    await page.waitForFunction((m) => window.__PONCHO__!.settings().movement === m, want);
    await page.reload();
    await page.waitForFunction(() => window.__PONCHO__ !== undefined);
    expect(await settings(page)).toMatchObject({ movement: want });
    if (isMobile) await page.waitForFunction((m) => window.__PONCHO__!.touch().mode === m, want);
    // The row shows it too, on the settings screen opened from the title.
    await press(page, 'ArrowDown');
    await press(page, 'ArrowDown');
    await press(page, 'Enter');
    await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
    expect((await settingsDrawn(page)).rows.find((r) => r.item === 'movement')).toMatchObject({ value });
    // Back to the title, and into the level.
    await press(page, 'Escape');
    await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().shown);
    await press(page, 'ArrowUp');
    await press(page, 'ArrowUp');
    await press(page, 'Enter');
    await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  });
}

// ---- GDD-UI-02, GDD-PRG-02: the Screen shake row ----
const shakeRow = async (page: Page) => (await settingsDrawn(page)).rows.find((r) => r.item === 'shake')!;

test('GDD-UI-02 the Screen shake row: Right switches it to Off, and it is saved', async ({ page }) => {
  await started(page);
  await openFromPause(page);
  expect(await settings(page)).toMatchObject({ shake: 'on' });
  await chooseRow(page, 'shake');
  expect(await shakeRow(page)).toMatchObject({ label: 'Screen shake', value: 'On', color: PALE, valueX: 316 });
  await press(page, 'Enter'); // Enter on the row does nothing
  await press(page, 'ArrowLeft'); // On is the first step: no wrap-around
  await frames(page);
  await frames(page);
  expect(await settings(page)).toMatchObject({ shake: 'on' });
  expect(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)).toBeNull(); // nothing changed, nothing saved
  await press(page, 'ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.settings().shake === 'off' && window.__PONCHO__!.settingsDrawn().rows.find((r) => r.item === 'shake')?.value === 'Off');
  await press(page, 'ArrowRight'); // Off is the last step: no wrap-around
  await frames(page);
  await frames(page);
  expect(await settings(page)).toMatchObject({ shake: 'off' });
  expect(await sfxPlayed(page)).toEqual([]); // a change of Screen shake plays no sound
  expect(await savedSettings(page)).toMatchObject({ shake: 'off' });
});

test('GDD-UI-02 the Screen shake row: the game opens with a saved Off, and Left switches it back to On', async ({ page }) => {
  await seedSettings(page, { shake: 'off' });
  await openGame(page);
  expect(await settings(page)).toMatchObject({ shake: 'off' });
  // The row shows it too: open the screen from the title and go down to the row.
  await press(page, 'ArrowDown');
  await press(page, 'ArrowDown');
  await press(page, 'Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await chooseRow(page, 'shake');
  expect(await shakeRow(page)).toMatchObject({ value: 'Off', color: PALE });
  await press(page, 'ArrowLeft');
  await page.waitForFunction(() => window.__PONCHO__!.settings().shake === 'on');
  expect(await savedSettings(page)).toMatchObject({ shake: 'on' });
});

test('GDD-UI-02 on a desktop seven of the eight rows show, and Down to Back scrolls the list by one row', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a desktop screen');
  await started(page);
  await openFromPause(page);
  const rows = await api(page, () => window.__PONCHO__!.settingsMenu());
  expect(rows.map((r) => r.item)).toEqual(['master', 'effects', 'language', 'buttonOpacity', 'layout', 'movement', 'shake']);
  expect(rows.map((r) => r.y)).toEqual([62, 90, 118, 146, 174, 202, 230]);
  const top = await scrollOf(page);
  expect(top).toMatchObject({ first: 0, fit: 7 });
  expect(top.arrows.map((a) => a.dir)).toEqual(['below']);
  await chooseRow(page, 'back');
  // The list, the arrows and the drawn rows change together in one frame (L-033).
  await page.waitForFunction(() => {
    const s = window.__PONCHO__!.settingsScroll();
    const menu = window.__PONCHO__!.settingsMenu();
    return s.first === 1 && s.arrows.map((a) => a.dir).join() === 'above' && window.__PONCHO__!.settingsDrawn().rows.map((r) => r.item).join() === 'effects,language,buttonOpacity,layout,movement,shake,back' && menu[0]!.item === 'effects' && menu[0]!.y === 62 && menu[6]!.item === 'back' && menu[6]!.y === 230;
  });
  expect((await settingsDrawn(page)).rows).toHaveLength(7);
});

test('GDD-UI-02 on a landscape phone the settings list scrolls: Down to Back shows it and the up arrow, and hides Master and Effects volume', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a landscape phone');
  await started(page);
  await openFromPause(page);
  // At the top: six rows of 34 px, Master volume first, Screen shake and Back hidden, only the down arrow, on the title's line (y 44), 8 px inside the rows' right edge.
  expect((await api(page, () => window.__PONCHO__!.settingsMenu())).map((r) => [r.item, r.y, r.h])).toEqual([['master', 62, 34], ['effects', 96, 34], ['language', 130, 34], ['buttonOpacity', 164, 34], ['layout', 198, 34], ['movement', 232, 34]]);
  const top = await scrollOf(page);
  expect(top).toMatchObject({ first: 0, fit: 6, labels: ['master', 'effects', 'language', 'buttonOpacity', 'layout', 'movement'] });
  expect(top.arrows.map((a) => a.dir)).toEqual(['below']);
  expect(top.arrows[0]).toMatchObject({ x: 358, y: 41.5, w: 8, h: 5 });
  await chooseRow(page, 'back');
  // The list, the arrows and the drawn rows change together in one frame (L-033).
  await page.waitForFunction(() => {
    const s = window.__PONCHO__!.settingsScroll();
    const drawn = window.__PONCHO__!.settingsDrawn();
    const menu = window.__PONCHO__!.settingsMenu();
    return s.first === 2 && s.arrows.map((a) => a.dir).join() === 'above' && s.labels.join() === 'language,buttonOpacity,layout,movement,shake,back' && drawn.rows.map((r) => r.item).join() === 'language,buttonOpacity,layout,movement,shake,back' && menu[0]!.item === 'language' && menu[0]!.y === 62 && menu[5]!.item === 'back' && menu[5]!.y === 232;
  });
  expect((await scrollOf(page)).arrows[0]).toMatchObject({ x: 114, y: 41.5, w: 8, h: 5 });
  expect(await settingsDrawn(page)).toMatchObject({ chosen: 'back' });
  // Up to Screen shake and on up to Language do not scroll; Effects volume scrolls one row back, with both arrows; Master volume brings the list back to its top.
  for (let i = 0; i < 5; i++) await press(page, 'ArrowUp');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'language' && window.__PONCHO__!.settingsScroll().first === 2);
  await press(page, 'ArrowUp');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'effects' && window.__PONCHO__!.settingsScroll().first === 1 && window.__PONCHO__!.settingsScroll().arrows.map((a) => a.dir).join() === 'above,below');
  await press(page, 'ArrowUp');
  await page.waitForFunction(() => {
    const s = window.__PONCHO__!.settingsScroll();
    return window.__PONCHO__!.settingsDrawn().chosen === 'master' && s.first === 0 && s.arrows.map((a) => a.dir).join() === 'below' && window.__PONCHO__!.settingsMenu()[0]!.item === 'master';
  });
});

test('GDD-UI-02 on a landscape phone a tap on the down arrow scrolls one row and chooses Screen shake', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a landscape phone');
  await started(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  const arrow = (await scrollOf(page)).arrows.find((a) => a.dir === 'below')!;
  // L-032: no touch control reads a finger on the arrow's tap box (the pause button, top right, is the nearest).
  const buttons = (await api(page, () => window.__PONCHO__!.touch())).buttons;
  for (const b of buttons) {
    const apart = b.x + b.w <= arrow.tap.x || arrow.tap.x + arrow.tap.w <= b.x || b.y + b.h <= arrow.tap.y || arrow.tap.y + arrow.tap.h <= b.y;
    expect(apart, `${b.id} is clear of the arrow`).toBe(true);
  }
  // A held finger, several frames (L-032), on the arrow: the list scrolls once, Screen shake is chosen, and nothing else opens or resumes.
  const cdp = await page.context().newCDPSession(page);
  await touchAt(page, cdp, 'touchStart', [{ x: arrow.tap.x + arrow.tap.w / 2, y: arrow.tap.y + arrow.tap.h / 2, id: 1 }]);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'shake' && window.__PONCHO__!.settingsScroll().first === 1);
  for (let i = 0; i < 6; i++) await frames(page);
  expect(await scrollOf(page)).toMatchObject({ first: 1 });
  expect((await scrollOf(page)).arrows.map((a) => a.dir)).toEqual(['above', 'below']); // Back is still hidden below
  expect(await settingsDrawn(page)).toMatchObject({ shown: true, from: 'pause', chosen: 'shake' });
  expect(await api(page, () => window.__PONCHO__!.playerPause())).toMatchObject({ paused: true, settings: 'shake' });
  expect((await api(page, () => window.__PONCHO__!.pauseDrawn())).shown).toBe(false);
  await touchAt(page, cdp, 'touchEnd', []);
  for (let i = 0; i < 3; i++) await frames(page);
  expect(await api(page, () => window.__PONCHO__!.playerPause())).toMatchObject({ paused: true, settings: 'shake' });
  expect(await scrollOf(page)).toMatchObject({ first: 1 });
});

// Split from the test above so each stays well inside the 30 s limit on a slow runner (L-118): this one starts scrolled by a tap.
test('GDD-UI-02 on a landscape phone a scrolled list is tapped where it is shown and scrolls back up', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a landscape phone');
  await started(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await tapArrow(page, 'below');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'shake' && window.__PONCHO__!.settingsScroll().first === 1);
  // A tap on a row shown is matched at its shown place: the first row drawn (y 62) is Effects volume now, not Master volume.
  await tapHalf(page, 'effects', 'left');
  await page.waitForFunction(() => window.__PONCHO__!.settings().effects === 9);
  expect(await settings(page)).toMatchObject({ master: 10, effects: 9 });
  expect(await settingsDrawn(page)).toMatchObject({ chosen: 'effects' });
  // The up arrow moves the list back one row and chooses the row that comes into view: Master volume.
  await tapArrow(page, 'above');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'master' && window.__PONCHO__!.settingsScroll().first === 0);
  expect((await scrollOf(page)).arrows.map((a) => a.dir)).toEqual(['below']);
});

// Split from the test above (L-118).
test('GDD-UI-02 on a landscape phone a scrolled list left by a tap on Back opens again at its top', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a landscape phone');
  await started(page);
  await tapButton(page, 'pause');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  // A tap on Back, reached with two taps on the arrow, leaves; reopened, the list is at its top with Master volume chosen.
  await tapArrow(page, 'below');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'shake');
  await tapArrow(page, 'below');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'back' && window.__PONCHO__!.settingsScroll().first === 2);
  await tapHalf(page, 'back', 'right');
  // Closed, the list is at its top (read with the screen's visibility in one frame, L-033).
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.settingsScroll().first === 0);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  expect(await settingsDrawn(page)).toMatchObject({ chosen: 'master' });
  expect(await scrollOf(page)).toMatchObject({ first: 0 });
  expect((await api(page, () => window.__PONCHO__!.settingsMenu()))[0]).toMatchObject({ item: 'master', y: 62 });
});

test('GDD-UI-02 on a landscape phone turned upright the settings list hides its arrows and keeps its scroll', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a landscape phone');
  await started(page);
  await openFromPause(page);
  await chooseRow(page, 'back');
  await page.waitForFunction(() => window.__PONCHO__!.settingsScroll().first === 2);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().prompt === 'Turn your device sideways' && window.__PONCHO__!.settingsScroll().arrows.length === 0);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => {
    const s = window.__PONCHO__!.settingsScroll();
    return window.__PONCHO__!.settingsDrawn().chosen === 'back' && s.first === 2 && s.arrows.map((a) => a.dir).join() === 'above';
  });
});

test('GDD-UI-02 on a landscape phone turned upright and back with Movement chosen the list stays at its top', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a landscape phone');
  await started(page);
  await openFromPause(page);
  await chooseRow(page, 'movement'); // the last row shown with the list at its top
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'movement' && window.__PONCHO__!.settingsScroll().first === 0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().prompt === 'Turn your device sideways' && window.__PONCHO__!.settingsScroll().first === 0);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => {
    const s = window.__PONCHO__!.settingsScroll();
    return window.__PONCHO__!.settingsDrawn().prompt === '' && window.__PONCHO__!.settingsDrawn().chosen === 'movement' && s.first === 0 && s.arrows.map((a) => a.dir).join() === 'below';
  });
});
