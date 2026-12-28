import { randomBytes } from 'node:crypto';
import { expect, test, type Page, type Route } from '@playwright/test';
import { privateKeyToAccount } from 'viem/accounts';
import { mapToTitle, openGame, openMap, quitToTitle, stepUntil, waitForResults } from './helpers';

// GDD-PRG-02, GDD-TEC-10, GDD-CHAIN-02: per-wallet browser save slots, per-world `worldSavedAt` timestamps, and `/api/v1/save` sync
// behind the `GDD-CHAIN-01` build switch. Every test generates fresh random wallet keys so runs never collide with `e2e/player.spec.ts`
// or across `--repeat-each=3`, and tests are split to stay well under 20 s on headless SwiftShader (L-118).
const SAVE_KEY = 'poncho-siete-vidas';
const NONE = '0'.repeat(50);

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);

function freshWallet(): { key: `0x${string}`; address: string } {
  const key = `0x${randomBytes(32).toString('hex')}` as const;
  return { key, address: privateKeyToAccount(key).address.toLowerCase() };
}

const walletKey = (address: string) => `${SAVE_KEY}:wallet:${address}`;

interface StoredSave {
  settings?: { language?: string };
  progress?: {
    tutorialPlayed?: boolean;
    worldLives?: Record<string, number>;
    worldAt?: Record<string, string>;
    worldSavedAt?: Record<string, number>;
  };
  levels?: Record<string, { hilos: string; medal: string | null; bestSteps: number | null; cleared: boolean }>;
  run?: { level: string; checkpoint: number; lives: number } | null;
}

async function readStorage(page: Page, key: string): Promise<StoredSave | null> {
  const raw = await page.evaluate((k) => localStorage.getItem(k), key);
  if (raw === null) return null;
  const parsed: StoredSave = JSON.parse(raw);
  return parsed;
}

async function openPlayerScreen(page: Page): Promise<void> {
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.chip.chosen);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
}

async function closePlayerScreen(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.playerDrawn()!.screen.shown && window.__PONCHO__!.playerDrawn()!.chip.chosen);
}

async function signInWithKey(page: Page, key: `0x${string}`): Promise<void> {
  await page.evaluate((k) => window.__PONCHO__!.setWalletSigner(k), key);
  await openPlayerScreen(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
}

async function clearCurrentLevel(page: Page, x = 2780, y = 224): Promise<void> {
  await api(page, () => window.__PONCHO__!.pause(true));
  await page.evaluate(([px, py]) => window.__PONCHO__!.teleport(px!, py!), [x, y]);
  await stepUntil(page, { phase: 'clear' }, 30);
  await api(page, () => window.__PONCHO__!.step(61));
  await waitForResults(page);
}

test('GDD-PRG-02 GDD-CHAIN-02 GDD-TEC-10 Sign-in merges guest progress to /api/v1/save, writes per-wallet slot leaving guest untouched, and in-session clear syncs wallet slot only', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const walletA = freshWallet();
  const t1 = 1_700_000_000_000;
  await page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        settings: { master: 10, effects: 10, language: 'en' },
        progress: { tutorialPlayed: true, worldLives: { '1': 5 }, worldAt: { '1': '1-2' }, worldSavedAt: { '1': t1 } },
        levels: { '1-1': { hilos: NONE, medal: 'bronze', bestSteps: 900, cleared: true } },
        run: null,
      }),
    ],
  );

  const savePosts: { levels: Record<string, unknown>; worlds: Record<string, { lives: number; at: string; savedAt: number }> }[] = [];
  page.on('request', (req) => {
    if (req.method() === 'POST' && new URL(req.url()).pathname === '/api/v1/save') {
      const body: (typeof savePosts)[number] = req.postDataJSON();
      savePosts.push(body);
    }
  });

  const errors = await openGame(page, '/');
  const authSaveRes = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, walletA.key);
  expect((await authSaveRes).status()).toBe(200);

  expect(savePosts).toHaveLength(1);
  expect(savePosts[0]).toMatchObject({
    levels: { '1-1': { cleared: true, bestSteps: 900 } },
    worlds: { '1': { lives: 5, at: '1-2', savedAt: t1 } },
  });

  const slotAfterSignIn = await readStorage(page, walletKey(walletA.address));
  expect(slotAfterSignIn?.levels?.['1-1']).toMatchObject({ cleared: true, bestSteps: 900 });
  const guestAfterSignIn = await readStorage(page, SAVE_KEY);
  expect(Object.keys(guestAfterSignIn?.levels ?? {})).toEqual(['1-1']);

  await closePlayerScreen(page);
  // Start 1-2 with carried 5 lives.
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'start');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.level() === '1-2' && window.__PONCHO__!.ticks() > 2);
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(5);

  // Mutate guest localStorage to add 0-1 cleared: in-session clear must sync ONLY wallet A slot (never merge guest!).
  await page.evaluate(
    ([key, none]) => {
      const data: StoredSave = JSON.parse(localStorage.getItem(key!)!);
      data.levels = { ...data.levels, '0-1': { hilos: none!, medal: 'bronze', bestSteps: 500, cleared: true } };
      localStorage.setItem(key!, JSON.stringify(data));
    },
    [SAVE_KEY, NONE],
  );

  const clearSaveRes = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await clearCurrentLevel(page);
  expect((await clearSaveRes).status()).toBe(200);

  expect(savePosts).toHaveLength(2);
  expect(savePosts[1]!.levels['1-2']).toMatchObject({ cleared: true });
  expect(savePosts[1]!.levels['0-1']).toBeUndefined();
  expect(savePosts[1]!.worlds['1']).toMatchObject({ lives: 5, at: '1-3' });
  expect(savePosts[1]!.worlds['1']!.savedAt).toBeGreaterThan(t1);

  const slotAfterClear = await readStorage(page, walletKey(walletA.address));
  expect(slotAfterClear?.levels?.['1-2']).toMatchObject({ cleared: true });
  expect(slotAfterClear?.progress?.worldSavedAt?.['1']).toBeGreaterThan(t1);

  // Guest save must still have no 1-2!
  const guestAfterClear = await readStorage(page, SAVE_KEY);
  expect(guestAfterClear?.levels?.['1-2']).toBeUndefined();

  // Picking Retry from the clear screen while signed in enters 1-2 directly (`opensTitle: false`) and must preserve the 5 carried lives
  // rather than resetting to LIVES_MAX because `worldAt['1']` is now '1-3' (GDD-LIFE-05, GDD-UI-02).
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.clearDrawn().menu.chosen === 'retry');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.phase() === 'playing' && window.__PONCHO__!.level() === '1-2' && window.__PONCHO__!.ticks() > 2);
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(5);
  expect(errors).toEqual([]);
});

test('GDD-PRG-02 GDD-CHAIN-02 Checkpoint, settings, and game over while signed in isolate wallet slot from guest', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const walletA = freshWallet();
  const savePosts: { levels: Record<string, { hilos: string; cleared: boolean }>; worlds: Record<string, { lives: number; at: string; savedAt: number }> }[] = [];
  page.on('request', (req) => {
    if (req.method() === 'POST' && new URL(req.url()).pathname === '/api/v1/save') {
      const body: (typeof savePosts)[number] = req.postDataJSON();
      savePosts.push(body);
    }
  });

  const errors = await openGame(page, '/?level=1-1');
  const authSaveRes = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, walletA.key);
  expect((await authSaveRes).status()).toBe(200);
  expect(savePosts).toHaveLength(1);

  await closePlayerScreen(page);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'start');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.ticks() > 2);

  // 1. Activate 1-1 first ofrenda (col 45 -> x = 728, y = 224): writes run to wallet slot only, never guest, and sends no /api/v1/save.
  await api(page, () => window.__PONCHO__!.pause(true));
  await api(page, () => {
    window.__PONCHO__!.teleport(728, 224);
    window.__PONCHO__!.step(1);
  });
  const slotAtCheckpoint = await readStorage(page, walletKey(walletA.address));
  expect(slotAtCheckpoint?.run).toMatchObject({ level: '1-1', checkpoint: 0 });
  expect(await readStorage(page, SAVE_KEY)).toBeNull();
  expect(savePosts).toHaveLength(1);

  // 2. Change Language to es in Pause -> Settings: updates guest SAVE_KEY settings without leaking wallet progress/run.
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.chosen === 'settings');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'language');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.settings().language === 'es');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.pauseDrawn().shown);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.__PONCHO__!.pauseDrawn().shown);

  const guestAfterSettings = await readStorage(page, SAVE_KEY);
  expect(guestAfterSettings?.settings?.language).toBe('es');
  expect(Object.keys(guestAfterSettings?.levels ?? {})).toEqual([]);
  expect(guestAfterSettings?.run).toBeNull();

  // 3. Collect 1-1 first hilo (x = 40, y = 224), lose down to 1 life, then hit spikes (x = 632, y = 224) for game over.
  const goSaveRes = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await api(page, () => {
    window.__PONCHO__!.teleport(40, 224);
    window.__PONCHO__!.step(1);
    while (window.__PONCHO__!.lives() > 1) window.__PONCHO__!.loseLife();
    window.__PONCHO__!.teleport(632, 224);
  });
  await stepUntil(page, { phase: 'respawning' }, 30);
  await stepUntil(page, { phase: 'gameover' }, 60);
  expect((await goSaveRes).status()).toBe(200);

  expect(savePosts).toHaveLength(2);
  expect(savePosts[1]!.levels['1-1']).toMatchObject({ hilos: `1${'0'.repeat(49)}`, cleared: false });
  expect(savePosts[1]!.worlds['1']).toMatchObject({ lives: 0, at: '1-1' });
  expect(savePosts[1]!.worlds['1']!.savedAt).toBeGreaterThan(0);

  const slotAfterGameOver = await readStorage(page, walletKey(walletA.address));
  expect(slotAfterGameOver?.run).toBeNull();
  expect(slotAfterGameOver?.levels?.['1-1']).toMatchObject({ hilos: `1${'0'.repeat(49)}`, cleared: false });
  const guestAfterGameOver = await readStorage(page, SAVE_KEY);
  expect(Object.keys(guestAfterGameOver?.levels ?? {})).toEqual([]);
  expect(guestAfterGameOver?.run).toBeNull();
  expect(errors).toEqual([]);
});

test('GDD-PRG-02 GDD-CHAIN-02 Sign-out reverts to guest save and second wallet never inherits first wallet', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const walletA = freshWallet();
  const walletB = freshWallet();
  await page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        settings: { master: 10, effects: 10, language: 'en' },
        progress: { tutorialPlayed: true },
        levels: { '1-1': { hilos: NONE, medal: 'bronze', bestSteps: 900, cleared: true } },
        run: null,
      }),
    ],
  );

  const errors = await openGame(page, '/?level=1-2');
  const authA = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, walletA.key);
  expect((await authA).status()).toBe(200);
  await closePlayerScreen(page);

  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'start');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.ticks() > 2);

  const clearA = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await clearCurrentLevel(page);
  expect((await clearA).status()).toBe(200);

  await quitToTitle(page);
  await openPlayerScreen(page);
  await page.keyboard.press('Enter'); // Sign out
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'guest');

  // Reverted to guest save: only 1-1, NOT Wallet A's 1-2; Wallet A slot stays in localStorage.
  const guestProg = await api(page, () => window.__PONCHO__!.progress());
  expect(guestProg['1-1']?.cleared).toBe(true);
  expect(guestProg['1-2']).toBeUndefined();
  expect((await readStorage(page, walletKey(walletA.address)))?.levels?.['1-2']).toMatchObject({ cleared: true });

  // Swap to Wallet B and sign in: gets guest's 1-1, NEVER Wallet A's 1-2.
  await page.evaluate((k) => window.__PONCHO__!.setWalletSigner(k), walletB.key);
  const authB = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  expect((await authB).status()).toBe(200);

  const progB = await api(page, () => window.__PONCHO__!.progress());
  expect(progB['1-1']?.cleared).toBe(true);
  expect(progB['1-2']).toBeUndefined();
  expect(errors).toEqual([]);
});

/** A saved game past the tutorial with these levels, World 1's run at `at`. */
const savedAt = (levels: object, at: string) => JSON.stringify({ version: 1, settings: { master: 10, effects: 10, language: 'en' }, progress: { tutorialPlayed: true, worldAt: { '1': at }, worldLives: { '1': 6 } }, levels, run: null });

test('GDD-UI-07 GDD-CHAIN-02 the map shows the save in use: the wallet\'s own once signed in, and the guest\'s after signing out', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const wallet = freshWallet();
  const cleared = { hilos: NONE, medal: 'bronze', bestSteps: 900, cleared: true };
  await page.addInitScript(
    (saves) => {
      for (const [key, text] of saves) if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [
      [SAVE_KEY, savedAt({ '1-1': cleared }, '1-2')],
      [walletKey(wallet.address), savedAt({ '1-1': cleared, '1-2': cleared }, '1-3')],
    ],
  );
  await openGame(page, '/');
  await openMap(page, false);
  expect(await page.evaluate(() => window.__PONCHO_MAP__!.state())).toMatchObject({ at: '1-2', open: ['0-1', '1-1', '1-2'] });
  await mapToTitle(page);
  const synced = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, wallet.key);
  expect((await synced).status()).toBe(200);
  await closePlayerScreen(page);
  await openMap(page, false);
  expect(await page.evaluate(() => window.__PONCHO_MAP__!.state())).toMatchObject({ at: '1-3', open: ['0-1', '1-1', '1-2', '1-3'], game: '1-3' });
  await mapToTitle(page);
  await openPlayerScreen(page);
  await page.keyboard.press('Enter'); // Sign out
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'guest');
  await closePlayerScreen(page);
  await openMap(page, false);
  expect(await page.evaluate(() => window.__PONCHO_MAP__!.state())).toMatchObject({ at: '1-2', open: ['0-1', '1-1', '1-2'] });
});

test('GDD-UI-07 GDD-CHAIN-02 a save that arrives from the server while the map is open shows on it, Poncho staying where he is', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const wallet = freshWallet();
  const cleared = { hilos: NONE, medal: 'bronze', bestSteps: 900, cleared: true };
  await page.addInitScript(([key, text]) => localStorage.getItem(key!) ?? localStorage.setItem(key!, text!), [SAVE_KEY, savedAt({ '1-1': cleared }, '1-2')]);
  await openGame(page, '/');
  const synced = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, wallet.key);
  expect((await synced).status()).toBe(200);
  // Another device clears 1-2 with this wallet.
  const other = await page.request.post('/api/v1/save', { data: { levels: { '1-2': cleared }, worlds: { '1': { lives: 4, at: '1-3', savedAt: Date.now() - 1000 } } } });
  expect(other.status()).toBe(200);
  // A new visit, the server's answer held back until the map is open: until then the game is the browser's own save.
  const held: Route[] = [];
  await page.route('**/api/v1/save', (route) => {
    held.push(route);
  });
  await page.reload();
  await page.waitForFunction(() => window.__PONCHO__?.titleDrawn().shown === true);
  await expect.poll(() => held.length).toBe(1);
  await openMap(page, false);
  expect(await page.evaluate(() => window.__PONCHO_MAP__!.state())).toMatchObject({ at: '1-2', open: ['0-1', '1-1', '1-2'], game: '1-2' });
  await held[0]!.continue();
  await page.waitForFunction(() => window.__PONCHO_MAP__!.state().game === '1-3');
  expect(await page.evaluate(() => ({ ...window.__PONCHO_MAP__!.state(), flag: window.__PONCHO_MAP__!.stage().flag, play: window.__PONCHO_MAP__!.panel().play }))).toMatchObject({ at: '1-2', open: ['0-1', '1-1', '1-2', '1-3'], flag: '1-3', play: 'Replay' });
});

test('GDD-PRG-02 GDD-CHAIN-02 New browser with cleared storage restores wallet progress on sign-in and skips tutorial', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const walletA = freshWallet();
  const errors = await openGame(page, '/?level=1-2');
  const auth1 = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, walletA.key);
  expect((await auth1).status()).toBe(200);

  const seedClear = await page.request.post('/api/v1/save', {
    data: {
      levels: { '1-2': { hilos: NONE, medal: 'bronze', bestSteps: 900, cleared: true } },
      worlds: { '1': { lives: 7, at: '1-3', savedAt: 1_700_000_000_000 } },
    },
  });
  expect(seedClear.status()).toBe(200);

  // Brand-new device: clear localStorage and session cookie, open `/`.
  await page.evaluate(() => localStorage.clear());
  await page.context().clearCookies();
  await page.goto('/');
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);

  const auth2 = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, walletA.key);
  expect((await auth2).status()).toBe(200);

  const restoredProg = await api(page, () => window.__PONCHO__!.progress());
  expect(restoredProg['1-2']?.cleared).toBe(true);
  const restoredSlot = await readStorage(page, walletKey(walletA.address));
  expect(restoredSlot?.progress?.worldAt?.['1']).toBe('1-3');

  // Start launches 1-3 directly (skips tutorial 0-1).
  await closePlayerScreen(page);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'start');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.level() === '1-3' && window.__PONCHO__!.ticks() > 2);
  expect(errors.filter((e) => !e.startsWith('WebSocket connection'))).toEqual([]);
});

test('GDD-PRG-02 GDD-CHAIN-02 Offline on boot plays from guest save and never reads wallet slot', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const walletA = freshWallet();
  await page.addInitScript(
    ([gKey, gText, wKey, wText]) => {
      localStorage.setItem(gKey!, gText!);
      localStorage.setItem(wKey!, wText!);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        settings: { master: 10, effects: 10, language: 'en' },
        progress: { tutorialPlayed: true },
        levels: { '1-1': { hilos: NONE, medal: 'bronze', bestSteps: 900, cleared: true } },
        run: null,
      }),
      walletKey(walletA.address),
      JSON.stringify({
        version: 1,
        progress: { tutorialPlayed: true },
        levels: { '1-2': { hilos: NONE, medal: 'silver', bestSteps: 700, cleared: true } },
        run: null,
      }),
    ],
  );
  await page.route('**/api/v1/**', (route) => route.abort());
  await openGame(page, '/');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'noServer');
  const prog = await api(page, () => window.__PONCHO__!.progress());
  expect(prog['1-1']?.cleared).toBe(true);
  expect(prog['1-2']).toBeUndefined();
});

test('GDD-PRG-02 GDD-CHAIN-02 Boot session restore activates wallet save and mid-visit server drop keeps using wallet slot', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const walletA = freshWallet();
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await openGame(page, '/?level=1-1');
  const auth1 = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, walletA.key);
  expect((await auth1).status()).toBe(200);

  const seedClear = await page.request.post('/api/v1/save', {
    data: {
      levels: { '1-1': { hilos: NONE, medal: 'bronze', bestSteps: 900, cleared: true } },
      worlds: { '1': { lives: 7, at: '1-2', savedAt: 1_700_000_000_000 } },
    },
  });
  expect(seedClear.status()).toBe(200);

  // Reload on `/`: boot session restore activates Wallet A with 1-1 cleared (and no prompt).
  const restoreSave = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await page.goto('/');
  expect((await restoreSave).status()).toBe(200);
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet' && window.__PONCHO__!.progress()['1-1']?.cleared === true);

  // Server drops mid-visit! Start launches 1-2, clear 1-2 -> keeps using Wallet A slot with zero page errors.
  await page.route('**/api/v1/save', (route) => route.abort());
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.level() === '1-2' && window.__PONCHO__!.ticks() > 2);
  await clearCurrentLevel(page);

  expect((await api(page, () => window.__PONCHO__!.playerDrawn()))!.state).toBe('wallet');
  const slotAfterDrop = await readStorage(page, walletKey(walletA.address));
  expect(slotAfterDrop?.levels?.['1-2']).toMatchObject({ cleared: true });
  expect(await readStorage(page, SAVE_KEY)).toBeNull();
  expect(pageErrors).toEqual([]);
});

test('GDD-PRG-02 GDD-UI-02 Title Continue row updates live on sign-in and sign-out', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const walletA = freshWallet();
  await page.addInitScript(
    ([key, text]) => localStorage.setItem(key!, text!),
    [
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        settings: { master: 10, effects: 10, language: 'en' },
        progress: { tutorialPlayed: false },
        levels: {},
        run: { level: '0-1', checkpoint: 1, lives: 4, used: ['ofrenda:0-1-1', 'ofrenda:0-1-2'], hilos: NONE, clock: 1200 },
      }),
    ],
  );
  const errors = await openGame(page, '/');
  expect((await api(page, () => window.__PONCHO__!.titleDrawn())).menu.items[0]).toBe('Continue');

  const authRes = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, walletA.key);
  expect((await authRes).status()).toBe(200);
  await closePlayerScreen(page);
  expect((await api(page, () => window.__PONCHO__!.titleDrawn())).menu.items[0]).toBe('Start');

  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.screen.shown);
  await page.keyboard.press('Enter'); // Sign out
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'guest');
  await closePlayerScreen(page);
  expect((await api(page, () => window.__PONCHO__!.titleDrawn())).menu.items[0]).toBe('Continue');
  expect(errors).toEqual([]);
});

test('GDD-PRG-02 GDD-UI-02 Boot restore uses wallet lives even when guest and wallet share the opening level', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const walletA = freshWallet();
  const t1 = 1_700_000_000_000;
  const t2 = 1_700_000_005_000;
  await page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        settings: { master: 10, effects: 10, language: 'en' },
        progress: { tutorialPlayed: true, worldLives: { '1': 5 }, worldAt: { '1': '1-2' }, worldSavedAt: { '1': t1 } },
        levels: { '1-1': { hilos: NONE, medal: 'bronze', bestSteps: 900, cleared: true } },
        run: null,
      }),
    ],
  );

  await openGame(page, '/');
  const authRes = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, walletA.key);
  expect((await authRes).status()).toBe(200);

  // Server holds a newer World 1 run on the same opening level (1-2) with 3 lives instead of guest's 5.
  const seedServer = await page.request.post('/api/v1/save', {
    data: {
      levels: { '1-1': { hilos: NONE, medal: 'bronze', bestSteps: 900, cleared: true } },
      worlds: { '1': { lives: 3, at: '1-2', savedAt: t2 } },
    },
  });
  expect(seedServer.status()).toBe(200);

  const restoreSave = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await page.goto('/');
  expect((await restoreSave).status()).toBe(200);
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  await page.waitForFunction(() => window.__PONCHO__!.playerDrawn()!.state === 'wallet');
  expect(await api(page, () => window.__PONCHO__!.level())).toBe('1-2');
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(3);

  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.level() === '1-2' && window.__PONCHO__!.ticks() > 2);
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(3);
});

test('GDD-PRG-02 GDD-TEC-10 In-session save response pulls server-merged progress into PlayScene while activeWallet is unchanged', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop wallet-save test');
  const walletA = freshWallet();
  const errors = await openGame(page, '/?level=1-1');
  const authRes = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await signInWithKey(page, walletA.key);
  expect((await authRes).status()).toBe(200);
  await closePlayerScreen(page);

  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'start');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.ticks() > 2);

  // Another device for the same wallet saves 1-3 cleared on the server while this browser is mid-level.
  const otherDevice = await page.request.post('/api/v1/save', {
    data: {
      levels: { '1-3': { hilos: NONE, medal: 'gold', bestSteps: 700, cleared: true } },
      worlds: {},
    },
  });
  expect(otherDevice.status()).toBe(200);
  expect((await api(page, () => window.__PONCHO__!.progress()))['1-3']).toBeUndefined();

  // Clearing 1-1 posts /api/v1/save; server returns merged 1-1 + 1-3 and bumps walletSaveRevision while activeWallet stays Wallet A.
  const clearSave = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/v1/save');
  await clearCurrentLevel(page);
  expect((await clearSave).status()).toBe(200);

  await page.waitForFunction(() => window.__PONCHO__!.progress()['1-3']?.cleared === true);
  expect((await api(page, () => window.__PONCHO__!.progress()))['1-3']).toMatchObject({ cleared: true, medal: 'gold', bestSteps: 700 });
  expect(errors).toEqual([]);
});

