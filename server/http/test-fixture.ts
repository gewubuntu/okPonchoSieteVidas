// The fixture the route tests share (routes-tokens.test.ts, routes-dev.test.ts): the app on a memory store and the mock chain, with the
// clock a test gives it, and the requests a browser on the game's site sends. Test code only: nothing the server runs imports it.
import { privateKeyToAccount, type PrivateKeyAccount } from 'viem/accounts';
import { createSiweMessage } from 'viem/siwe';
import { mockChain } from '../chain/mock';
import { resolveConfig } from '../config';
import { memoryStore } from '../store/memory';
import type { Store } from '../store/store';
import { loadTokenKey, type TokenKey } from '../tokens/key';
import { createApp, type AppDeps } from './app';

// 1795262400000; the next reset after it is at 1795305600000 (server/tokens/issue.test.ts).
export const NOON = Date.parse('2026-11-21T12:00:00.000Z');
export const SITE = 'http://localhost:5173';
export const API = 'http://api.invalid';
const JSON_TYPE = { 'content-type': 'application/json' };
export const account = privateKeyToAccount(`0x${'11'.repeat(32)}`);

/** Each call gives `n` bytes all equal to the call's number. */
export const counter = (): AppDeps['random'] => {
  let calls = 0;
  return (bytes) => Buffer.alloc(bytes, ++calls);
};

export interface Fixture {
  readonly app: (request: Request) => Promise<Response>;
  readonly store: Store;
  readonly key: TokenKey;
}
/** The app's deps on a memory store and a mock chain, with `now` as its clock; `over` replaces any of them. */
export function fixture(now: () => number = () => NOON, over: Partial<AppDeps> = {}): Fixture {
  const store = memoryStore();
  const { config } = resolveConfig({});
  if (config === null) throw new Error('the starting config does not read');
  const key = loadTokenKey(undefined, 'mock');
  const deps: AppDeps = {
    store,
    chain: mockChain(),
    config,
    key,
    site: { origin: SITE, domain: 'localhost:5173', uri: SITE },
    clock: { now },
    random: counter(),
    sim: 'test',
    ...over,
  };
  return { app: createApp(deps), store: deps.store, key: deps.key };
}

export const postTo = (path: string, body: string, headers: Record<string, string> = {}): Request =>
  new Request(`${API}${path}`, { method: 'POST', body, headers: { ...JSON_TYPE, ...headers } });
export const getFrom = (path: string, headers: Record<string, string> = {}): Request => new Request(`${API}${path}`, { headers });
export const errorOf = async (response: Response): Promise<[number, string]> => {
  const answer: { error: string } = JSON.parse(await response.text());
  return [response.status, answer.error];
};

/** Signs `signer` in through the sign-in routes and gives the `name=value` cookie a browser sends back. */
export async function signedIn(f: Pick<Fixture, 'app'>, signer: PrivateKeyAccount = account): Promise<string> {
  const asked: { nonce: string } = JSON.parse(await (await f.app(postTo('/api/v1/sign-in/nonce', '{}'))).text());
  const message = createSiweMessage({ address: signer.address, domain: 'localhost:5173', uri: SITE, chainId: 8453, nonce: asked.nonce, version: '1', issuedAt: new Date(NOON - 1000) });
  const response = await f.app(postTo('/api/v1/sign-in', JSON.stringify({ message, signature: await signer.signMessage({ message }) })));
  if (response.status !== 200) throw new Error(`the sign-in was refused: ${response.status}`);
  const [text = ''] = response.headers.getSetCookie();
  return text.split(';')[0] ?? '';
}
