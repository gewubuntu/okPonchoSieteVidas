import { expect, test, type Page } from '@playwright/test';
import { generatePrivateKey, privateKeyToAccount, type PrivateKeyAccount } from 'viem/accounts';
import { createSiweMessage } from 'viem/siwe';
import { boot } from './helpers';

// GDD-CHAIN-01: the dev server builds the game with the switch on, and passes `/api` to the game server Playwright starts beside it
// (`playwright.config.ts`, `vite.config.ts`).

/** A request from the page to the game's own origin: its status and its JSON answer. */
const ask = (page: Page, method: 'GET' | 'POST', path: string, body?: object) =>
  page.evaluate(
    async ([m, p, b]) => {
      const init: RequestInit = { method: m };
      if (m === 'POST') init.headers = { 'content-type': 'application/json' };
      if (b !== null) init.body = JSON.stringify(b);
      const response = await fetch(p, init);
      const json: Record<string, unknown> = await response.json();
      return { status: response.status, json };
    },
    [method, path, method === 'POST' ? (body ?? {}) : null] as const,
  );

test('GDD-CHAIN-01 with the switch on the game asks the server\'s config through its own origin and opens', async ({ page }) => {
  const answered = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/config');
  const errors = await boot(page);
  const response = await answered;
  expect(response.status()).toBe(200);
  expect(new URL(response.url()).origin).toBe(new URL(page.url()).origin);
  const config: { CHAIN: { mode: string } } = await response.json();
  expect(config.CHAIN.mode).toBe('mock');
  expect(errors).toEqual([]);
});

test('GDD-TEC-10 with the server out of reach the game still opens', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
  const errors = await boot(page);
  // The browser's own line for the aborted request is not the game's.
  expect(errors.filter((e) => !e.startsWith('Failed to load resource'))).toEqual([]);
});

test('GDD-TEC-10 with a server that never answers the game still opens: it does not wait for the config', async ({ page }) => {
  // The request is left hanging for the whole test: a game that waited for its answer would never reach the title.
  await page.route('**/api/**', () => {});
  const errors = await boot(page);
  expect(errors).toEqual([]);
});

/** Signs `account` in from the page, through the game's origin, as the game's own sign-in will. */
async function signIn(page: Page, account: PrivateKeyAccount): Promise<void> {
  const asked = await ask(page, 'POST', '/api/v1/sign-in/nonce');
  expect(asked.status).toBe(200);
  const at = new URL(page.url());
  const message = createSiweMessage({
    address: account.address,
    domain: at.host,
    uri: at.origin,
    chainId: 8453,
    nonce: String(asked.json['nonce']),
    version: '1',
    issuedAt: new Date(Date.now() - 1000),
  });
  const signature = await account.signMessage({ message });
  expect((await ask(page, 'POST', '/api/v1/sign-in', { message, signature })).status).toBe(200);
}

test('GDD-TEC-10 a session\'s cookie is kept by the browser and read back through the game\'s origin', async ({ page }) => {
  await boot(page);
  const account = privateKeyToAccount(`0x${'11'.repeat(32)}`);
  await signIn(page, account);
  expect((await ask(page, 'GET', '/api/v1/session')).json).toEqual({ wallet: account.address.toLowerCase() });
  // HttpOnly: the page's own script never sees the secret.
  expect(await page.evaluate(() => document.cookie)).not.toContain('poncho_session');
  const kept = (await page.context().cookies()).filter((c) => c.name === 'poncho_session');
  expect(kept).toHaveLength(1);
  expect(kept[0]).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/api', secure: false });

  expect((await ask(page, 'POST', '/api/v1/sign-out')).status).toBe(200);
  expect((await ask(page, 'GET', '/api/v1/session')).json).toEqual({ wallet: null });
  expect((await page.context().cookies()).filter((c) => c.name === 'poncho_session')).toEqual([]);
});

test('GDD-CHAIN-03 a purchase on the mock chain reaches the wallet\'s lives through the listener', async ({ page }) => {
  await boot(page);
  // A key of this run's own: the server is shared by every test of the run (both projects, and a server a local run reuses), so no
  // other purchase or ledger meets this wallet's.
  const account = privateKeyToAccount(generatePrivateKey());
  await signIn(page, account);
  expect((await ask(page, 'GET', '/api/v1/lives')).json).toMatchObject({ bought: 0 });
  expect((await ask(page, 'POST', '/api/v1/dev/lives-bought', { buyer: account.address, n: 2 })).status).toBe(200);
  // The mock's confirmations are 3: four blocks sealed leave three after the event's.
  expect((await ask(page, 'POST', '/api/v1/dev/mine', { blocks: 4 })).status).toBe(200);
  // The listener's timer runs every 1 s; nothing but it reads the chain in the server.
  await expect.poll(async () => (await ask(page, 'GET', '/api/v1/lives')).json['bought'], { timeout: 10_000 }).toBe(2);
});
