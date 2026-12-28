// Screenshots of the player chip and the player screen (GDD-UI-06) for visual review. Run with `npm run shots`; images land in shots/ (not
// committed). Each screen is reached the device's way: Up and Enter on a desktop, a tap on a phone (the gate's `phone-shots-by-touch`).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { layoutPlayerMenu } from '../../src/chain/playerLayout';
import { openGame, tapAt } from '../helpers';

const DEV_ADDRESS = '0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A' as const;
const DEV_SHORT = '0x19e7\u2026ff2a';
const GREYED = '#7D6E86';

/** Two frames pass in the page, so the picture shows the state asserted just before (L-042: frames, not real time). */
const frames = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(() => r(null)));
  });
const shot = async (page: Page, info: TestInfo, name: string) => {
  await frames(page);
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
const drawn = async (page: Page) => (await page.evaluate(() => window.__PONCHO__!.playerDrawn()))!;

/** The chip's middle in game px. */
async function chipPoint(page: Page): Promise<{ x: number; y: number }> {
  const box = (await drawn(page)).chip.box!;
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}
/** The middle of a player screen row in game px, laid out for the page's canvas. */
async function rowPoint(page: Page, item: 'account' | 'hero' | 'back'): Promise<{ x: number; y: number }> {
  const canvas = (await page.locator('canvas').boundingBox())!;
  const row = layoutPlayerMenu(canvas.width / 480).find((r) => r.item === item)!;
  return { x: row.x + row.w / 2, y: row.y + row.h / 2 };
}
/** Opens the player screen: Up and Enter on a desktop, a tap on the chip on a phone. */
async function openScreen(page: Page, isMobile: boolean): Promise<void> {
  if (isMobile) {
    const at = await chipPoint(page);
    await tapAt(page, at.x, at.y, true);
  } else {
    await page.keyboard.press('ArrowUp');
    await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
    await page.keyboard.press('Enter');
  }
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
}
/** Picks the `account` row the device's way (Enter on desktop, tap on phone). */
async function pickAccount(page: Page, isMobile: boolean): Promise<void> {
  if (isMobile) {
    const at = await rowPoint(page, 'account');
    await tapAt(page, at.x, at.y, true);
  } else {
    await page.keyboard.press('Enter');
  }
}
/** Leaves the player screen back to the title the device's way (Escape on desktop, tap on Back on phone). */
async function leaveScreen(page: Page, isMobile: boolean): Promise<void> {
  if (isMobile) {
    const at = await rowPoint(page, 'back');
    await tapAt(page, at.x, at.y, true);
  } else {
    await page.keyboard.press('Escape');
  }
  await page.waitForFunction(() => !window.__PONCHO__!.playerDrawn()!.screen.shown && window.__PONCHO__!.playerDrawn()!.chip.shown);
}
/** Switches the game to Spanish from the title the device's way, returning to the title screen. */
async function switchToSpanish(page: Page, isMobile: boolean): Promise<void> {
  if (isMobile) {
    const rows = await page.evaluate(() => window.__PONCHO__!.titleMenu());
    const settings = rows.find((r) => r.item === 'settings')!;
    await tapAt(page, settings.x + settings.w / 2, settings.y + settings.h / 2, true);
    await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
    const language = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((r) => r.item === 'language')!;
    await tapAt(page, language.x + language.w - 8, language.y + language.h / 2, true); // the ">" at its right
    await page.waitForFunction(() => window.__PONCHO__!.settings().language === 'es');
    // Back is scrolled out of the list on a phone: a tap on the arrow at the title's right scrolls it in (a few taps, bounded).
    for (let i = 0; i < 4 && !(await page.evaluate(() => window.__PONCHO__!.settingsMenu())).some((r) => r.item === 'back'); i++) {
      const arrow = (await page.evaluate(() => window.__PONCHO__!.settingsScroll())).arrows.find((a) => a.dir === 'below')!;
      await tapAt(page, arrow.x + arrow.w / 2, arrow.y + arrow.h / 2, true);
      await frames(page);
    }
    const back = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((r) => r.item === 'back')!;
    await tapAt(page, back.x + back.w / 2, back.y + back.h / 2, true);
    await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.titleDrawn().shown);
  } else {
    for (const key of ['ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(key);
    await page.waitForFunction(() => window.__PONCHO__!.settings().language === 'es');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.titleDrawn().shown);
    for (const key of ['ArrowUp', 'ArrowUp']) await page.keyboard.press(key); // Settings back to Start; `openScreen` presses the third Up, to the chip
    await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'start');
  }
}

test('GDD-UI-06 the title with the player chip, not chosen', async ({ page }, info) => {
  await openGame(page);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.shown);
  expect(await drawn(page)).toMatchObject({ chip: { shown: true, text: 'Guest', chosen: false }, screen: { shown: false } });
  expect((await page.evaluate(() => window.__PONCHO__!.titleDrawn())).menu.chosen).toBe('start');
  await shot(page, info, 'title-chip');
});

test('GDD-UI-06 the title with the player chip chosen', async ({ page, isMobile }, info) => {
  test.skip(isMobile, 'a phone has no Up key: the chip is reached by a tap, which opens the screen');
  await openGame(page);
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  expect(await drawn(page)).toMatchObject({ chip: { shown: true, chosen: true }, screen: { shown: false } });
  expect((await page.evaluate(() => window.__PONCHO__!.titleDrawn())).menu.chosen).toBe('chip');
  await shot(page, info, 'title-chip-chosen');
});

test('GDD-UI-06 the player screen of a guest', async ({ page, isMobile }, info) => {
  await openGame(page);
  await openScreen(page, isMobile);
  const { screen } = await drawn(page);
  expect(screen).toMatchObject({ shown: true, title: 'Player', chosen: 'account', noteShown: false });
  expect(screen.rows.map((r) => r.label)).toEqual(['Connect wallet', 'Hero', 'Back']);
  await shot(page, info, 'player-guest');
});

test('GDD-UI-06 the player screen with no game server', async ({ page, isMobile }, info) => {
  await page.route('**/api/v1/config', (r) => r.fulfill({ status: 500 }));
  await openGame(page);
  await openScreen(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.noteShown);
  const { screen } = await drawn(page);
  expect(screen).toMatchObject({ shown: true, note: 'Game server out of reach', noteShown: true });
  await shot(page, info, 'player-no-server');
});

test('GDD-UI-06 the player screen in Spanish', async ({ page, isMobile }, info) => {
  await openGame(page);
  await switchToSpanish(page, isMobile);
  await openScreen(page, isMobile);
  const { screen } = await drawn(page);
  expect(screen).toMatchObject({ shown: true, title: 'Jugador', chosen: 'account' });
  expect(screen.rows.map((r) => r.label)).toEqual(['Conectar billetera', 'Héroe', 'Volver']);
  await shot(page, info, 'player-es');
});

test('GDD-UI-06 GDD-CHAIN-02 the title with the signed-in wallet on the player chip', async ({ page, isMobile }, info) => {
  await openGame(page);
  await openScreen(page, isMobile);
  await pickAccount(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  await leaveScreen(page, isMobile);
  expect(await drawn(page)).toMatchObject({ state: 'wallet', chip: { shown: true, text: DEV_SHORT }, screen: { shown: false } });
  await shot(page, info, 'title-chip-wallet');
});

test('GDD-UI-06 GDD-CHAIN-02 the player screen signed in as a wallet', async ({ page, isMobile }, info) => {
  await openGame(page);
  await openScreen(page, isMobile);
  await pickAccount(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  const { state, screen } = await drawn(page);
  expect(state).toBe('wallet');
  expect(screen).toMatchObject({ shown: true, title: 'Player', chosen: 'account', noteShown: false });
  expect(screen.rows.map((r) => [r.label, r.value])).toEqual([
    ['Sign out', DEV_SHORT],
    ['Hero', 'Poncho'],
    ['Back', null],
  ]);
  await shot(page, info, 'player-wallet');
});

test('GDD-UI-06 GDD-CHAIN-02 the player screen signed in as a wallet in Spanish', async ({ page, isMobile }, info) => {
  await openGame(page);
  await switchToSpanish(page, isMobile);
  await openScreen(page, isMobile);
  await pickAccount(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  const { state, screen } = await drawn(page);
  expect(state).toBe('wallet');
  expect(screen).toMatchObject({ shown: true, title: 'Jugador', chosen: 'account', noteShown: false });
  expect(screen.rows.map((r) => [r.label, r.value])).toEqual([
    ['Cerrar sesión', DEV_SHORT],
    ['Héroe', 'Poncho'],
    ['Volver', null],
  ]);
  await shot(page, info, 'player-wallet-es');
});

test('GDD-UI-06 GDD-CHAIN-02 the player screen while signing in', async ({ page, isMobile }, info) => {
  await openGame(page);
  await page.evaluate((address) => {
    window.__PONCHO__!.setWalletSigner({
      address,
      signMessage: () => new Promise<string>(() => {}),
    });
  }, DEV_ADDRESS);
  await openScreen(page, isMobile);
  await pickAccount(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'signingIn');
  // Move selection to Hero so the greyed `Signing in…` row and the absence of the no-server note are both clearly visible.
  if (isMobile) {
    const hero = await rowPoint(page, 'hero');
    await tapAt(page, hero.x, hero.y, true);
  } else {
    await page.keyboard.press('ArrowDown');
  }
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.chosen === 'hero');
  const { state, screen } = await drawn(page);
  expect(state).toBe('signingIn');
  expect(screen).toMatchObject({ shown: true, chosen: 'hero', noteShown: false, note: '' });
  expect(screen.rows[0]).toEqual({ item: 'account', label: 'Signing in\u2026', value: null, color: GREYED });
  await shot(page, info, 'player-signing-in');
});

test('GDD-UI-06 the title while signing in, in Spanish', async ({ page, isMobile }, info) => {
  await openGame(page);
  await switchToSpanish(page, isMobile);
  await page.evaluate((address) => {
    window.__PONCHO__!.setWalletSigner({
      address,
      signMessage: () => new Promise<string>(() => {}),
    });
  }, DEV_ADDRESS);
  await openScreen(page, isMobile);
  await pickAccount(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'signingIn');
  await leaveScreen(page, isMobile);
  // The widest label the tag shows.
  expect(await drawn(page)).toMatchObject({ state: 'signingIn', chip: { shown: true, text: 'Iniciando sesión\u2026' }, screen: { shown: false } });
  await shot(page, info, 'title-chip-signing-es');
});
