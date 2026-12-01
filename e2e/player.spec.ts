import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { privateKeyToAccount } from 'viem/accounts';
import { layoutPlayerMenu } from '../src/chain/playerLayout';
import { DEV_WALLET_KEY } from '../src/chain/wallet';
import { boot, openGame, tapAt } from './helpers';

// GDD-UI-06, GDD-CHAIN-02: the player chip on the title and the player screen it opens, across guest, signingIn, wallet and noServer
// states (the switch is on in the playtests, GDD-CHAIN-01). Nothing runs on the title, so things wait on the drawn state and on frames,
// never on real time (L-042).
const DEV_ADDRESS = '0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A' as const;
const DEV_SHORT = '0x19e7\u2026ff2a';
const SECOND_KEY = '0x2222222222222222222222222222222222222222222222222222222222222222' as const;
const SECOND_SHORT = '0x1563\u20265508';

declare global {
  interface Window {
    __signTest?: { calls: number; message: string | null; resolve?: (sig: string) => void };
  }
}
const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const ticks = (page: Page) => api(page, () => window.__PONCHO__!.ticks());
const frames = (page: Page, n = 2) =>
  page.evaluate(async (count) => {
    for (let i = 0; i < count; i++) await new Promise((r) => requestAnimationFrame(() => r(null)));
  }, n);
const drawn = async (page: Page) => (await api(page, () => window.__PONCHO__!.playerDrawn()))!;
const titleDrawn = (page: Page) => api(page, () => window.__PONCHO__!.titleDrawn());
const GREYED = '#5c6178'; // RESULTS_MENU.greyed: the greyed "Next level" (GDD-UI-02), which the greyed wallet row is drawn in
const CHOSEN = '#fff3dc';
const PALE = '#9ba3c4';

/** Presses Up from the first row and waits for the chip to be chosen. */
async function chooseChip(page: Page, key = 'ArrowUp'): Promise<void> {
  await page.keyboard.press(key);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
}
/** From the title: the chip, then Enter, and waits for the screen. */
async function openScreen(page: Page): Promise<void> {
  await chooseChip(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
}
const closed = (page: Page) => page.waitForFunction(() => !window.__PONCHO__!.playerDrawn()!.screen.shown && window.__PONCHO__!.playerDrawn()!.chip.chosen);
const chosenRow = (page: Page, row: string) => page.waitForFunction((r) => window.__PONCHO__!.playerDrawn()!.screen.chosen === r, row);

/** Where the chip's middle is on the page, in CSS px. */
async function chipMiddle(page: Page): Promise<{ x: number; y: number }> {
  const box = (await drawn(page)).chip.box!;
  const canvas = (await page.locator('canvas').boundingBox())!;
  const k = canvas.width / 480; // CSS px per game px
  return { x: canvas.x + (box.x + box.w / 2) * k, y: canvas.y + (box.y + box.h / 2) * k };
}
/** A tap (touch) or click (mouse) on a point in game px. */
async function pressAt(page: Page, x: number, y: number, touch: boolean): Promise<void> {
  const canvas = (await page.locator('canvas').boundingBox())!;
  const k = canvas.width / 480;
  if (touch) await page.touchscreen.tap(canvas.x + x * k, canvas.y + y * k);
  else await page.mouse.click(canvas.x + x * k, canvas.y + y * k);
}
/** The middle of a player screen row in game px, laid out for the page's canvas. */
async function rowMiddle(page: Page, item: 'account' | 'hero' | 'back'): Promise<{ x: number; y: number }> {
  const canvas = (await page.locator('canvas').boundingBox())!;
  const row = layoutPlayerMenu(canvas.width / 480).find((r) => r.item === item)!;
  return { x: row.x + row.w / 2, y: row.y + row.h / 2 };
}

const SAVE_KEY = 'poncho-siete-vidas';
/** A saved game with a run in 0-1 (GDD-PRG-02), so the title opens on Continue. */
const seedRun = (page: Page) =>
  page.addInitScript(
    ([key, text]) => localStorage.setItem(key!, text!),
    [
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        settings: { master: 10, effects: 10, language: 'en' },
        progress: { tutorialPlayed: false },
        levels: {},
        run: { level: '0-1', checkpoint: 1, lives: 4, used: ['ofrenda:0-1-1', 'ofrenda:0-1-2'], hilos: `11${'0'.repeat(48)}`, clock: 1800 },
      }),
    ],
  );

test('GDD-UI-06 Up from the first row chooses the chip, Enter opens the player screen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  const errors = await openGame(page);
  // The chip is on the title, not chosen, with Start the chosen row.
  expect(await drawn(page)).toMatchObject({ chip: { shown: true, text: 'Guest', chosen: false, marker: false, faceShown: true }, screen: { shown: false, rows: [], chosen: null, noteShown: false, prompt: '' } });
  expect((await titleDrawn(page)).menu.chosen).toBe('start');
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  const chip = await drawn(page);
  expect(chip.chip).toMatchObject({ shown: true, chosen: true, marker: true });
  expect((await titleDrawn(page)).menu.chosen).toBe('chip');
  expect((await titleDrawn(page)).menu.markerY).toBe(chip.chip.box!.textY);
  expect((await titleDrawn(page)).shown).toBe(true);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  const screen = (await drawn(page)).screen;
  expect(screen.title).toBe('Player');
  expect(screen.rows.map((r) => r.label)).toEqual(['Connect wallet', 'Hero', 'Back']);
  expect(screen.rows.map((r) => r.item)).toEqual(['account', 'hero', 'back']);
  expect(screen.rows.map((r) => r.value)).toEqual([null, 'Poncho', null]);
  expect(screen.chosen).toBe('account');
  expect(screen.prompt).toBe('');
  // The title screen gives way to it, as it does to the settings screen, and the chip goes with it.
  expect((await titleDrawn(page)).shown).toBe(false);
  expect((await api(page, () => window.__PONCHO__!.settingsDrawn())).shown).toBe(false);
  // The chip is gone with the title screen: nothing of it is drawn, its marker and face included.
  expect((await drawn(page)).chip).toMatchObject({ shown: false, chosen: false, marker: false, faceShown: false, box: null });
  expect(screen.prompt).toBe('');
  expect(await ticks(page)).toBe(0); // no level started
  expect(errors).toEqual([]);
});

test('GDD-UI-06 Down and Up move on the player screen, Back leaves to the chip', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await openGame(page);
  await chooseChip(page, 'KeyW'); // W chooses like Up
  await page.keyboard.press('Space'); // Space picks like Enter
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  await page.keyboard.press('ArrowDown');
  await chosenRow(page, 'hero');
  await page.keyboard.press('KeyS');
  await chosenRow(page, 'back');
  await page.keyboard.press('ArrowDown'); // no wrap-around
  await page.keyboard.press('ArrowUp');
  await chosenRow(page, 'hero');
  await page.keyboard.press('ArrowUp');
  await chosenRow(page, 'account');
  await page.keyboard.press('ArrowUp'); // nor at the top
  await frames(page);
  expect((await drawn(page)).screen.chosen).toBe('account');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await chosenRow(page, 'back');
  await page.keyboard.press('ArrowDown');
  await frames(page);
  expect((await drawn(page)).screen.chosen).toBe('back');
  await page.keyboard.press('Enter');
  await closed(page);
  expect((await titleDrawn(page)).menu.chosen).toBe('chip');
  expect((await titleDrawn(page)).shown).toBe(true);
  expect(await ticks(page)).toBe(0);
  // It opens on its first row, every time.
  await page.keyboard.press('KeyZ'); // Z picks like Enter
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown && window.__PONCHO__!.playerDrawn()!.screen.chosen === 'account');
});

test('GDD-UI-06 Escape and P leave the player screen, Enter on Hero opens nothing', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await openGame(page);
  await openScreen(page);
  await page.keyboard.press('ArrowDown');
  await chosenRow(page, 'hero');
  await page.keyboard.press('Enter'); // Hero: hero select is not in the first wave
  await frames(page, 3);
  expect(await drawn(page)).toMatchObject({ screen: { shown: true, chosen: 'hero' } });
  expect(await ticks(page)).toBe(0);
  await page.keyboard.press('Escape');
  await closed(page);
  expect((await titleDrawn(page)).menu.chosen).toBe('chip');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  await page.keyboard.press('KeyP');
  await closed(page);
  expect(await ticks(page)).toBe(0);
});

test('GDD-UI-06 Down from the chip goes back to Start', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await openGame(page);
  await chooseChip(page);
  await page.keyboard.press('ArrowUp'); // Up on the chip stays
  await frames(page);
  expect((await titleDrawn(page)).menu.chosen).toBe('chip');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'start');
  expect((await drawn(page)).chip).toMatchObject({ shown: true, chosen: false, marker: false });
});

test('GDD-UI-06 Down from the chip goes back to Continue with a saved run', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await seedRun(page);
  await openGame(page, '/');
  expect((await titleDrawn(page)).menu.chosen).toBe('continue');
  await chooseChip(page);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'continue');
  expect((await drawn(page)).chip.chosen).toBe(false);
});

test('GDD-UI-06 A tap on the chip opens the player screen, a tap on Back leaves, a tap off the rows does nothing', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const errors = await openGame(page);
  const at = await chipMiddle(page);
  await page.touchscreen.tap(at.x, at.y);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  expect(await drawn(page)).toMatchObject({ screen: { shown: true, chosen: 'account' } });
  await frames(page, 3);
  expect(await ticks(page)).toBe(0); // the tap on the chip starts no level
  expect((await api(page, () => window.__PONCHO__!.touch())).visible).toBe(false);
  // A tap off every row (below the three) does nothing: the screen stays and the choice with it.
  await pressAt(page, 240, 250, true);
  await frames(page, 3);
  expect(await drawn(page)).toMatchObject({ screen: { shown: true, chosen: 'account' } });
  expect(await ticks(page)).toBe(0);
  // A tap on a row chooses it and opens nothing.
  const hero = await rowMiddle(page, 'hero');
  await pressAt(page, hero.x, hero.y, true);
  await chosenRow(page, 'hero');
  const back = await rowMiddle(page, 'back');
  await pressAt(page, back.x, back.y, true);
  await closed(page);
  expect((await titleDrawn(page)).menu.chosen).toBe('chip');
  expect(await ticks(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('GDD-UI-06 A click on the chip opens it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse test');
  await openGame(page);
  const at = await chipMiddle(page);
  await page.mouse.click(at.x, at.y);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  expect(await ticks(page)).toBe(0);
  expect((await titleDrawn(page)).shown).toBe(false);
});

test('GDD-UI-06 GDD-CTL-03 On a phone a tap just above the drawn chip still opens it: its tap area is 48 CSS px high', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const errors = await openGame(page);
  const box = (await drawn(page)).chip.box!;
  const canvas = (await page.locator('canvas').boundingBox())!;
  const k = canvas.width / 480; // CSS px per game px
  // The tap area is 48 CSS px about the box's middle, so it reaches (48 / k - h) / 2 game px above the drawn box: 6.6 on this phone.
  const reach = (48 / k - box.h) / 2;
  expect(reach).toBeGreaterThan(4);
  await page.touchscreen.tap(canvas.x + (box.x + box.w / 2) * k, canvas.y + (box.y - 4) * k);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  expect(await ticks(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('GDD-UI-06 A click off the chip starts the level and opens no player screen', async ({ page, isMobile }) => {
  await openGame(page);
  await tapAt(page, 240, 60, isMobile); // off the chip and every row: a tap anywhere starts the level (GDD-UI-02)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 0);
  expect((await drawn(page)).screen.shown).toBe(false);
  expect((await titleDrawn(page)).shown).toBe(false);
});

// ---- The gamepad: the fake pad of e2e/gamepad.spec.ts, each press held a few frames because it is polled once a frame ----
// (`window.__pad` is declared by e2e/gamepad.spec.ts for the whole program.)
const SOUTH = 0;
const START = 9;
const UP = 12;
const DOWN = 13;
async function withPad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad = { id: 'fake', index: 0, connected: true, mapping: 'standard', timestamp: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes: [0, 0, 0, 0] };
    window.__pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad], configurable: true });
  });
}
const press = (page: Page, i: number, down: boolean) =>
  page.evaluate(([b, d]) => {
    const button = window.__pad!.buttons[b]!;
    button.pressed = d;
    button.value = d ? 1 : 0;
  }, [i, down] as const);
/** A press of a few frames and its release. */
async function tap(page: Page, i: number): Promise<void> {
  await press(page, i, true);
  await frames(page, 4);
  await press(page, i, false);
  await frames(page, 4);
}

test('GDD-UI-06 The gamepad: Up chooses the chip, south opens, start leaves', async ({ page, isMobile }) => {
  test.skip(isMobile, 'gamepad test');
  await withPad(page);
  await openGame(page);
  await tap(page, UP);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  await tap(page, SOUTH);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  expect(await ticks(page)).toBe(0); // south picks, and starts nothing
  await tap(page, DOWN);
  await chosenRow(page, 'hero');
  await tap(page, START);
  await closed(page);
  expect(await ticks(page)).toBe(0);
  // The stick pushed up is Up too: from Start it chooses the chip again after Down.
  await tap(page, DOWN);
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'start');
  await page.evaluate(() => {
    window.__pad!.axes[1] = -1;
  });
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  await page.evaluate(() => {
    window.__pad!.axes[1] = 0;
  });
});

test('GDD-UI-06 With no game server Connect wallet is greyed and a line says why', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await page.route('**/api/v1/config', (r) => r.fulfill({ status: 500 }));
  const errors = await openGame(page);
  await openScreen(page);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.noteShown);
  let screen = (await drawn(page)).screen;
  expect(screen.note).toBe('Game server out of reach');
  // Wallet is the chosen row on opening, and a greyed row chosen is drawn in the chosen colour (as the results menu's "Next level"): the
  // hero row is not greyed. Then Down: the wallet row left is drawn greyed, the hero row, chosen, is not.
  expect(screen.rows.map((r) => r.color)).toEqual([CHOSEN, PALE, PALE]);
  await page.keyboard.press('ArrowDown');
  await chosenRow(page, 'hero');
  screen = (await drawn(page)).screen;
  expect(screen.rows.map((r) => r.color)).toEqual([GREYED, CHOSEN, PALE]);
  await page.keyboard.press('ArrowDown');
  await chosenRow(page, 'back');
  screen = (await drawn(page)).screen;
  expect(screen.rows.map((r) => r.color)).toEqual([GREYED, PALE, CHOSEN]);
  expect(screen.noteShown).toBe(true);
  // Closed, the line goes with the screen (the read has come: it was shown).
  await page.keyboard.press('Escape');
  await closed(page);
  expect((await drawn(page)).screen).toMatchObject({ shown: false, note: '', noteShown: false, rows: [] });
  // The server answering: no line, and the wallet row is not greyed.
  await page.unroute('**/api/v1/config');
  const answered = page.waitForResponse('**/api/v1/config');
  await page.goto('/?level=sandbox');
  expect((await answered).status()).toBe(200);
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  await openScreen(page);
  await page.keyboard.press('ArrowDown');
  await chosenRow(page, 'hero');
  await frames(page, 3);
  screen = (await drawn(page)).screen;
  expect(screen.noteShown).toBe(false);
  expect(screen.note).toBe('');
  expect(screen.rows.map((r) => r.color)).toEqual([PALE, CHOSEN, PALE]);
  expect(errors.filter((e) => !e.includes('500'))).toEqual([]);
});

test('GDD-UI-06 The texts follow the Language row', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await openGame(page);
  const settingsLanguageRow = async () => {
    for (const key of ['ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown']) await page.keyboard.press(key);
    await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'language');
  };
  await settingsLanguageRow();
  // The settings screen takes the title's place: the title screen and the chip are hidden while it is open.
  expect((await titleDrawn(page)).shown).toBe(false);
  expect((await drawn(page)).chip).toMatchObject({ shown: false, marker: false, faceShown: false });
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.settings().language === 'es');
  await page.keyboard.press('Escape'); // back to the title, Settings chosen
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.titleDrawn().shown);
  // The chip is drawn in Spanish the frame the title is back (it is not chosen yet).
  expect((await drawn(page)).chip).toMatchObject({ shown: true, text: 'Invitado', chosen: false });
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  let screen = (await drawn(page)).screen;
  expect(screen.title).toBe('Jugador');
  expect(screen.rows.map((r) => r.label)).toEqual(['Conectar billetera', 'Héroe', 'Volver']);
  expect(screen.rows[1]!.value).toBe('Poncho');
  await page.keyboard.press('Escape');
  await closed(page);
  // German: back to Settings by Down, and change again.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'settings');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'language');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.settings().language === 'de');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.titleDrawn().shown);
  expect((await drawn(page)).chip.text).toBe('Gast');
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  screen = (await drawn(page)).screen;
  expect(screen.title).toBe('Spieler');
  expect(screen.rows.map((r) => r.label)).toEqual(['Wallet verbinden', 'Held', 'Zurück']);
});

test('GDD-UI-06 A game button pressed while the player screen is open starts nothing, nor while held after it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  const errors = await openGame(page);
  await openScreen(page);
  await page.keyboard.down('ArrowRight'); // a game button, and "menuRight" on the screen, which does nothing there
  await frames(page, 3);
  expect(await ticks(page)).toBe(0);
  expect((await drawn(page)).screen.shown).toBe(true);
  await page.keyboard.press('Escape');
  await closed(page);
  await frames(page, 6); // held through the close: no new press
  expect(await ticks(page)).toBe(0);
  expect((await titleDrawn(page)).shown).toBe(true);
  await page.keyboard.up('ArrowRight');
  await frames(page, 6); // the title has seen it up
  expect((await titleDrawn(page)).shown).toBe(true);
  await page.keyboard.press('ArrowRight'); // a new press starts the level
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.ticks() > 0);
  // In play the chip and the screen are gone, and a click where the chip was does nothing (no error from a chip that is not there).
  expect(await drawn(page)).toMatchObject({ chip: { shown: false, marker: false, faceShown: false, box: null }, screen: { shown: false } });
  await page.mouse.click(20, 16);
  await frames(page, 3);
  expect((await drawn(page)).screen.shown).toBe(false);
  expect(errors).toEqual([]);
});

test('GDD-UI-06 Upright the chip and the player screen are hidden', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const errors = await openGame(page);
  const at = await chipMiddle(page);
  await page.touchscreen.tap(at.x, at.y);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.prompt === 'Turn your device sideways');
  expect((await drawn(page)).screen).toMatchObject({ shown: true, rows: [], chosen: null, note: '', noteShown: false });
  expect((await drawn(page)).chip).toMatchObject({ shown: false, box: null, marker: false, faceShown: false });
  // Sideways again: the rows are back, on the row it was on.
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.rows.length === 3);
  expect((await drawn(page)).screen).toMatchObject({ shown: true, prompt: '', chosen: 'account' });
  // The screen closed by Back, and turned upright again: the chip is hidden and nothing started.
  const back = await rowMiddle(page, 'back');
  await pressAt(page, back.x, back.y, true);
  await closed(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().prompt === 'Turn your device sideways');
  expect((await drawn(page)).chip).toMatchObject({ shown: false, box: null, marker: false, faceShown: false });
  expect((await drawn(page)).screen).toMatchObject({ shown: false, prompt: '', rows: [], chosen: null });
  expect(await ticks(page)).toBe(0);
  expect(errors).toEqual([]);
});

const insetsTo = (cdp: CDPSession, insets: { left?: number; right?: number; top?: number; bottom?: number }) => cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });

test('GDD-UI-06 On a phone with a notch the chip keeps clear of it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 800, height: 450 }); // a 16:9 screen: no bars, 800 / 480 CSS px per game px
  const cdp = await page.context().newCDPSession(page);
  await insetsTo(cdp, { left: 40, top: 0 }); // before the game opens: it starts in that state (L-023); 40 CSS px are 24 game px
  const errors = await openGame(page);
  await page.waitForFunction(() => window.__PONCHO__!.touch().insets.left === 24);
  // Read in one callback: the chip is placed by the insets of the frame (L-033).
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.box!.x === 16 + window.__PONCHO__!.touch().insets.left);
  let chip = (await drawn(page)).chip.box!;
  expect(chip).toMatchObject({ x: 40, y: 22, faceX: 42, textX: 62 });
  // A top inset moves it down (30 CSS px are 18 game px), and clearing them puts it back.
  await insetsTo(cdp, { left: 40, top: 30 });
  await page.waitForFunction(() => window.__PONCHO__!.touch().insets.top === 18 && window.__PONCHO__!.playerDrawn()!.chip.box!.y === 22 + 18);
  chip = (await drawn(page)).chip.box!;
  expect(chip).toMatchObject({ x: 40, y: 40, faceY: 42, textY: 50 });
  // A tap on the chip where it is now opens the screen.
  const at = await chipMiddle(page);
  await page.touchscreen.tap(at.x, at.y);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  await page.keyboard.press('Escape');
  await closed(page);
  await insetsTo(cdp, {});
  await page.waitForFunction(() => window.__PONCHO__!.touch().insets.left === 0 && window.__PONCHO__!.playerDrawn()!.chip.box!.x === 16 && window.__PONCHO__!.playerDrawn()!.chip.box!.y === 22);
  expect(errors).toEqual([]);
});

/** Pauses the level with Escape and quits to the title: Down, Down, Enter on "Quit to title". */
async function quitToTitle(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.chosen === 'quit');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().shown);
}

test('GDD-UI-06 After Quit to title in the same scene the chip is still chosen by Up', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  // /?level=0-1 keeps the scene: "Start" still plays 0-1 (`backToTitle` finds the same entry).
  await boot(page, '/?level=0-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await quitToTitle(page);
  expect(await api(page, () => window.__PONCHO__!.level())).toBe('0-1');
  await chooseChip(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
});

test('GDD-UI-06 After Quit to title into a new scene the chip is still chosen by Up', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  // From `/` the tutorial 0-1 has started, so "Start" now plays 1-1: `backToTitle` replaces the scene with a fresh one (L-109).
  await boot(page, '/');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await quitToTitle(page);
  await page.waitForFunction(() => window.__PONCHO__!.level() === '1-1');
  await chooseChip(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
});

/** Installs a deferred wallet signer on the page so tests can observe `signingIn` before resolving. */
async function installDeferredSigner(page: Page): Promise<void> {
  await page.evaluate((address) => {
    const state: NonNullable<Window['__signTest']> = { calls: 0, message: null };
    window.__signTest = state;
    window.__PONCHO__!.setWalletSigner({
      address,
      signMessage: (message: string) => {
        state.calls++;
        state.message = message;
        return new Promise<string>((resolve) => {
          state.resolve = resolve;
        });
      },
    });
  }, DEV_ADDRESS);
}

/** Switches the Language setting one step right from the title (with chip or Start chosen). */
async function stepLanguageRight(page: Page, target: 'es' | 'de'): Promise<void> {
  // Navigate down to Settings from either chip or Start.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'settings');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'language');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction((lang) => window.__PONCHO__!.settings().language === lang, target);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.titleDrawn().shown);
}

test('GDD-UI-06 GDD-CHAIN-02 Connect wallet signs in via SIWE, updates player screen and chip, and restores across reload with no prompt', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  const errors = await openGame(page);
  await openScreen(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  const signedIn = await drawn(page);
  expect(signedIn.state).toBe('wallet');
  expect(signedIn.screen.rows[0]).toEqual({ item: 'account', label: 'Sign out', value: DEV_SHORT, color: CHOSEN });
  expect(signedIn.screen.noteShown).toBe(false);
  expect(await ticks(page)).toBe(0);

  await page.keyboard.press('Escape');
  await closed(page);
  expect((await drawn(page)).chip).toMatchObject({ shown: true, text: DEV_SHORT, chosen: true });
  const cookies = (await page.context().cookies()).filter((c) => c.name === 'poncho_session');
  expect(cookies).toHaveLength(1);
  expect(cookies[0]).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/api' });

  // Reload restores the wallet session on the chip with no prompt and no level started.
  await page.reload();
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  await page.waitForFunction((short) => window.__PONCHO__!.playerDrawn()!.state === 'wallet' && window.__PONCHO__!.playerDrawn()!.chip.text === short, DEV_SHORT);
  expect(await ticks(page)).toBe(0);
  expect((await titleDrawn(page)).shown).toBe(true);
  expect((await drawn(page)).screen.shown).toBe(false);
  // Reloading in dev can abort Vite's HMR WebSocket mid-handshake; no game error may appear.
  expect(errors.filter((e) => !e.startsWith('WebSocket connection'))).toEqual([]);
});

test('GDD-UI-06 GDD-CHAIN-02 Sign out clears the wallet address, chip, and cookie, and stays guest across reload', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  const errors = await openGame(page);
  await openScreen(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Sign out', value: DEV_SHORT });

  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'guest' && window.__PONCHO__!.playerDrawn()!.screen.rows[0]?.label === 'Connect wallet');
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Connect wallet', value: null });
  await page.keyboard.press('Escape');
  await closed(page);
  expect((await drawn(page)).chip.text).toBe('Guest');

  // Reload stays guest and the session cookie is gone.
  const sessionAnswered = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/session');
  await page.reload();
  expect((await sessionAnswered).status()).toBe(200);
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  await frames(page, 3);
  expect(await drawn(page)).toMatchObject({ state: 'guest', chip: { shown: true, text: 'Guest' } });
  expect((await page.context().cookies()).filter((c) => c.name === 'poncho_session')).toEqual([]);
  // Reloading in dev can abort Vite's HMR WebSocket mid-handshake; no game error may appear.
  expect(errors.filter((e) => !e.startsWith('WebSocket connection'))).toEqual([]);
});

test('GDD-UI-06 GDD-CHAIN-02 Touch tap on Connect wallet signs in and tap on Sign out signs out', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  const errors = await openGame(page);
  const chip = await chipMiddle(page);
  await page.touchscreen.tap(chip.x, chip.y);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  const account = await rowMiddle(page, 'account');
  await pressAt(page, account.x, account.y, true);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Sign out', value: DEV_SHORT });

  const back = await rowMiddle(page, 'back');
  await pressAt(page, back.x, back.y, true);
  await closed(page);
  expect((await drawn(page)).chip.text).toBe(DEV_SHORT);

  const chipWallet = await chipMiddle(page);
  await page.touchscreen.tap(chipWallet.x, chipWallet.y);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  await pressAt(page, account.x, account.y, true);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'guest');
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Connect wallet', value: null });
  await pressAt(page, back.x, back.y, true);
  await closed(page);
  expect((await drawn(page)).chip.text).toBe('Guest');
  expect(await ticks(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('GDD-UI-06 GDD-CHAIN-02 Gamepad south picks Connect wallet and Sign out', async ({ page, isMobile }) => {
  test.skip(isMobile, 'gamepad test');
  await withPad(page);
  const errors = await openGame(page);
  await tap(page, UP);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  await tap(page, SOUTH);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  await tap(page, SOUTH);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Sign out', value: DEV_SHORT });
  await tap(page, SOUTH);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'guest');
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Connect wallet', value: null });
  expect(await ticks(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('GDD-UI-06 GDD-CHAIN-02 Signing in state greys the row with no no-server note, shows on the chip, ignores a second pick, and runs on the very first frame', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  const errors = await openGame(page);
  await installDeferredSigner(page);
  await openScreen(page);
  await page.keyboard.press('Enter');

  // Read state, row, and note in one waitForFunction so the very first frame entering `signingIn` is verified (L-033).
  const firstFrame = await page.waitForFunction(() => {
    const d = window.__PONCHO__!.playerDrawn()!;
    return d.state === 'signingIn'
      ? { state: d.state, row0: d.screen.rows[0] ?? null, noteShown: d.screen.noteShown, note: d.screen.note }
      : null;
  });
  expect(await firstFrame.jsonValue()).toEqual({
    state: 'signingIn',
    row0: { item: 'account', label: 'Signing in\u2026', value: null, color: CHOSEN },
    noteShown: false,
    note: '',
  });

  await page.waitForFunction(() => window.__signTest?.calls === 1 && window.__signTest.message !== null);

  // Move off the row: `Signing in…` is drawn greyed, with no no-server note.
  await page.keyboard.press('ArrowDown');
  await chosenRow(page, 'hero');
  const offRow = (await drawn(page)).screen;
  expect(offRow.rows[0]).toEqual({ item: 'account', label: 'Signing in\u2026', value: null, color: GREYED });
  expect(offRow.noteShown).toBe(false);
  expect(offRow.note).toBe('');

  // Return and pick again: ignored, signer call count stays 1.
  await page.keyboard.press('ArrowUp');
  await chosenRow(page, 'account');
  await page.keyboard.press('Enter');
  await frames(page, 3);
  expect(await page.evaluate(() => window.__signTest?.calls)).toBe(1);

  // Leave screen: chip shows `Signing in…`.
  await page.keyboard.press('Escape');
  await closed(page);
  expect((await drawn(page)).chip.text).toBe('Signing in\u2026');

  // Resolve signature with real viem dev wallet: transitions cleanly to `wallet` on the chip.
  const message = await page.evaluate(() => window.__signTest!.message!);
  const signature = await privateKeyToAccount(DEV_WALLET_KEY).signMessage({ message });
  await page.evaluate((sig) => window.__signTest!.resolve!(sig), signature);
  await page.waitForFunction((short) => window.__PONCHO__!.playerDrawn()!.state === 'wallet' && window.__PONCHO__!.playerDrawn()!.chip.text === short, DEV_SHORT);
  expect(errors).toEqual([]);
});

test('GDD-UI-06 GDD-CHAIN-02 Cancelled or failed sign-in returns to guest with no error, and tests can swap accounts', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  const errors = await openGame(page);
  await openScreen(page);

  // (a) Cancelled signature returns cleanly to guest with no page errors.
  await page.evaluate((address) => {
    window.__PONCHO__!.setWalletSigner({
      address,
      signMessage: () => Promise.reject(new Error('User rejected')),
    });
  }, DEV_ADDRESS);
  const cancelNonce = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/sign-in/nonce');
  await page.keyboard.press('Enter');
  await cancelNonce;
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'guest' && window.__PONCHO__!.playerDrawn()!.screen.rows[0]?.label === 'Connect wallet');
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Connect wallet', value: null });
  expect(errors).toEqual([]);

  // (b) Server 403 on sign-in returns cleanly to guest.
  await page.evaluate(() => window.__PONCHO__!.setWalletSigner(null));
  await page.route('**/api/v1/sign-in', (r) => r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'denied' }) }));
  const failedSignIn = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/sign-in');
  await page.keyboard.press('Enter');
  expect((await failedSignIn).status()).toBe(403);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'guest' && window.__PONCHO__!.playerDrawn()!.screen.rows[0]?.label === 'Connect wallet');

  // (c) Swap to a second dev account and sign in.
  await page.unroute('**/api/v1/sign-in');
  await page.evaluate((key) => window.__PONCHO__!.setWalletSigner(key), SECOND_KEY);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Sign out', value: SECOND_SHORT });
  await page.keyboard.press('Escape');
  await closed(page);
  expect((await drawn(page)).chip.text).toBe(SECOND_SHORT);
  expect(errors.filter((e) => !e.includes('403'))).toEqual([]);
});

test('GDD-UI-06 GDD-CHAIN-02 With no game server picking Connect wallet starts no sign-in', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await page.route('**/api/v1/config', (r) => r.fulfill({ status: 500 }));
  let nonceCalls = 0;
  await page.route('**/api/v1/sign-in/nonce', (r) => {
    nonceCalls++;
    return r.continue();
  });
  await openGame(page);
  await openScreen(page);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.noteShown);
  await page.keyboard.press('Enter');
  await frames(page, 4);
  expect((await drawn(page)).state).toBe('noServer');
  expect(nonceCalls).toBe(0);
});

test('GDD-UI-06 Wallet and signing-in labels follow the Language row', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  const errors = await openGame(page);
  await openScreen(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  await page.keyboard.press('Escape');
  await closed(page);

  await stepLanguageRight(page, 'es');
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Cerrar sesión', value: DEV_SHORT });
  await page.keyboard.press('Escape');
  await closed(page);
  expect((await drawn(page)).chip.text).toBe(DEV_SHORT);

  await stepLanguageRight(page, 'de');
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Abmelden', value: DEV_SHORT });

  // Sign out, switch back to Spanish (de -> en -> es), and check `signingIn` label on row and chip.
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'guest');
  await page.keyboard.press('Escape');
  await closed(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'settings');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'language');
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => window.__PONCHO__!.settings().language === 'es');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.titleDrawn().shown);

  await installDeferredSigner(page);
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'signingIn');
  expect((await drawn(page)).screen.rows[0]).toMatchObject({ item: 'account', label: 'Iniciando sesión\u2026', value: null });
  await page.keyboard.press('Escape');
  await closed(page);
  expect((await drawn(page)).chip.text).toBe('Iniciando sesión\u2026');
  expect(errors).toEqual([]);
});

test('GDD-UI-06 After Quit to title in the same scene the signed-in wallet stays on the chip', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  // Same-scene path: `/?level=0-1` keeps the scene in `backToTitle` (L-109).
  await openGame(page, '/?level=0-1');
  await openScreen(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  await page.keyboard.press('Escape');
  await closed(page);
  expect((await drawn(page)).chip.text).toBe(DEV_SHORT);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'start');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await quitToTitle(page);
  expect(await api(page, () => window.__PONCHO__!.level())).toBe('0-1');
  expect(await drawn(page)).toMatchObject({ state: 'wallet', chip: { shown: true, text: DEV_SHORT } });
});

test('GDD-UI-06 After Quit to title into a new scene the signed-in wallet stays on the chip', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  // New-scene path: `/` starts 0-1 and `backToTitle` replaces the scene with 1-1 (L-109).
  await openGame(page, '/');
  await openScreen(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  await page.keyboard.press('Escape');
  await closed(page);
  expect((await drawn(page)).chip.text).toBe(DEV_SHORT);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'start');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await quitToTitle(page);
  await page.waitForFunction(() => window.__PONCHO__!.level() === '1-1');
  expect(await drawn(page)).toMatchObject({ state: 'wallet', chip: { shown: true, text: DEV_SHORT } });
});
