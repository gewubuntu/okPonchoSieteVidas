import { privateKeyToAccount, type PrivateKeyAccount } from 'viem/accounts';
import { createSiweMessage } from 'viem/siwe';
import { describe, expect, it } from 'vitest';
import { mockChain } from '../chain/mock';
import { resolveConfig } from '../config';
import { memoryStore } from '../store/memory';
import type { Store } from '../store/store';
import { loadTokenKey, type TokenKey } from '../tokens/key';
import { readToken } from '../tokens/token';
import { createApp, type AppDeps } from './app';
import { lineOf } from './boundary';

// 1795262400000; the next reset after it is at 1795305600000 (server/tokens/issue.test.ts).
const NOON = Date.parse('2026-11-21T12:00:00.000Z');
const RESET = 1795305600000;
const SITE = 'http://localhost:5173';
const API = 'http://api.invalid';
const ELSEWHERE = 'http://elsewhere.invalid';
const START = '/api/v1/tokens/start';
const CONTINUE = '/api/v1/tokens/continue';
const BEGIN = '/api/v1/tokens/begin';
const LIVES = '/api/v1/lives';
const JSON_TYPE = { 'content-type': 'application/json' };
const account = privateKeyToAccount(`0x${'11'.repeat(32)}`);
const stranger = privateKeyToAccount(`0x${'22'.repeat(32)}`);
const wallet = account.address.toLowerCase();
const PONCHO_BODY = '{"world":1,"hero":{"kind":"poncho"}}';

/** Each call gives `n` bytes all equal to the call's number. */
const counter = (): AppDeps['random'] => {
  let calls = 0;
  return (bytes) => Buffer.alloc(bytes, ++calls);
};

interface Fixture {
  readonly app: (request: Request) => Promise<Response>;
  readonly store: Store;
  readonly key: TokenKey;
}
function fixture(now: () => number = () => NOON): Fixture {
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
  };
  return { app: createApp(deps), store, key };
}

const postTo = (path: string, body: string, headers: Record<string, string> = {}): Request =>
  new Request(`${API}${path}`, { method: 'POST', body, headers: { ...JSON_TYPE, ...headers } });
const getFrom = (path: string, headers: Record<string, string> = {}): Request => new Request(`${API}${path}`, { headers });
const errorOf = async (response: Response): Promise<[number, string]> => {
  const answer: { error: string } = JSON.parse(await response.text());
  return [response.status, answer.error];
};

/** Signs `signer` in through the sign-in routes and gives the `name=value` cookie a browser sends back. */
async function signedIn(f: Fixture, signer: PrivateKeyAccount = account): Promise<string> {
  const asked: { nonce: string } = JSON.parse(await (await f.app(postTo('/api/v1/sign-in/nonce', '{}'))).text());
  const message = createSiweMessage({ address: signer.address, domain: 'localhost:5173', uri: SITE, chainId: 8453, nonce: asked.nonce, version: '1', issuedAt: new Date(NOON - 1000) });
  const response = await f.app(postTo('/api/v1/sign-in', JSON.stringify({ message, signature: await signer.signMessage({ message }) })));
  if (response.status !== 200) throw new Error(`the sign-in was refused: ${response.status}`);
  const [text = ''] = response.headers.getSetCookie();
  return text.split(';')[0] ?? '';
}
const start = (f: Fixture, cookie: string, body: string = PONCHO_BODY): Promise<Response> => f.app(postTo(START, body, { cookie }));
const startBody = (world: unknown, hero: unknown = { kind: 'poncho' }): string => JSON.stringify({ world, hero });
async function tokenOf(response: Response): Promise<string> {
  const answer: { token: string } = JSON.parse(await response.text());
  return answer.token;
}
const livesWith = async (f: Fixture, cookie: string): Promise<unknown> => (await f.app(getFrom(LIVES, { cookie }))).json();

describe('GDD-TEC-10 the token routes: a guest', () => {
  it.each([
    ['no cookie', undefined],
    ['a cookie of 43 characters that is no session', `poncho_session=${'A'.repeat(43)}`],
  ])('GDD-TEC-10 a guest gets no token and no count: %s', async (_name, cookie) => {
    const f = fixture();
    const headers: Record<string, string> = cookie === undefined ? {} : { cookie };
    const requests = [
      postTo(START, PONCHO_BODY, headers),
      postTo(CONTINUE, '{"world":1}', headers),
      postTo(BEGIN, '{"token":"x"}', headers),
      getFrom(LIVES, headers),
    ];
    for (const request of requests) expect(await errorOf(await f.app(request))).toEqual([403, 'not signed in']);
    expect(f.store.entries('wallet')).toEqual([]);
    expect(f.store.entries('token')).toEqual([]);
    expect(f.store.entries('attempt')).toEqual([]);
  });
});

describe('GDD-TEC-10 POST /api/v1/tokens/start', () => {
  it('GDD-TEC-10 POST /api/v1/tokens/start gives the session\'s wallet a token and takes a life', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const response = await start(f, cookie);
    expect(response.status).toBe(200);
    const answer: { token: string } = JSON.parse(await response.text());
    expect(answer).toEqual({ token: answer.token, startBy: NOON + 600000, cost: 'free' });
    expect(readToken(answer.token, f.key.publicKey)).toMatchObject({ player: wallet, world: 1, hero: { kind: 'poncho' } });
    expect(await livesWith(f, cookie)).toEqual({ free: 2, bought: 0, resetAt: RESET });
  });

  it('GDD-TEC-10 POST /api/v1/tokens/start takes the player from the session, whatever the body says', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const body = JSON.stringify({ world: 1, hero: { kind: 'poncho' }, player: `0x${'cd'.repeat(20)}` });
    expect(await errorOf(await start(f, cookie, body))).toEqual([400, 'the body has other fields']);
    expect(f.store.entries('token')).toEqual([]);
  });

  it.each([
    ['null', null],
    ['text', 'poncho'],
    ['a list', []],
    ['an empty object', {}],
    ['another kind', { kind: 'cat' }],
    ['Poncho with a token ID', { kind: 'poncho', tokenId: '1' }],
    ['a Pal with no token ID', { kind: 'pal' }],
    ['a Pal with a number for its token ID', { kind: 'pal', tokenId: 42 }],
    ['a Pal with an empty token ID', { kind: 'pal', tokenId: '' }],
    ['a Pal with 79 digits', { kind: 'pal', tokenId: '1'.repeat(79) }],
    ['a Pal with a space in its token ID', { kind: 'pal', tokenId: '4 2' }],
    ['a Pal with another field', { kind: 'pal', tokenId: '42', x: 1 }],
  ])('GDD-TEC-10 POST /api/v1/tokens/start refuses a hero: %s', async (_name, hero) => {
    const f = fixture();
    const cookie = await signedIn(f);
    expect(await errorOf(await start(f, cookie, startBody(1, hero)))).toEqual([400, 'not a hero']);
    expect(f.store.entries('token')).toEqual([]);
  });

  it('GDD-TEC-10 POST /api/v1/tokens/start hands a Pal of 78 digits on to be checked', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    expect(await errorOf(await start(f, cookie, startBody(1, { kind: 'pal', tokenId: '1'.repeat(78) })))).toEqual([403, 'the Pal is not this wallet\'s']);
  });

  it.each([
    ['world as text', '1', 400],
    ['world null', null, 400],
    ['world a list', [1], 400],
    ['world 0', 0, 403],
    ['world 8', 8, 403],
    ['world 1.5', 1.5, 403],
  ])('GDD-TEC-10 POST /api/v1/tokens/start refuses a world: %s', async (_name, world, status) => {
    const f = fixture();
    const cookie = await signedIn(f);
    expect(await errorOf(await start(f, cookie, startBody(world)))).toEqual([status, 'world is not one of the seven']);
    expect(f.store.entries('token')).toEqual([]);
  });

  it('GDD-TEC-10 POST /api/v1/tokens/start with no life left answers the time of the reset', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    for (const world of [1, 2, 3]) expect((await start(f, cookie, startBody(world))).status).toBe(200);
    const response = await start(f, cookie, startBody(4));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'no ledger life left', resetAt: RESET });
  });

  it('GDD-TEC-10 POST /api/v1/tokens/start asked twice answers the same token', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const first = await tokenOf(await start(f, cookie));
    expect(await tokenOf(await start(f, cookie))).toBe(first);
    expect(await livesWith(f, cookie)).toEqual({ free: 2, bought: 0, resetAt: RESET });
  });
});

describe('GDD-TEC-10 POST /api/v1/tokens/begin', () => {
  it('GDD-TEC-10 POST /api/v1/tokens/begin starts the token once, for its own wallet', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const token = await tokenOf(await start(f, cookie));
    const payload = readToken(token, f.key.publicKey);
    const begun = await f.app(postTo(BEGIN, JSON.stringify({ token }), { cookie }));
    expect(begun.status).toBe(200);
    expect(await begun.json()).toEqual({ world: 1, hero: { kind: 'poncho' }, seed: payload?.seed });
    expect(await errorOf(await f.app(postTo(BEGIN, JSON.stringify({ token }), { cookie })))).toEqual([403, 'already started']);
    const other = await signedIn(f, stranger);
    expect(await errorOf(await f.app(postTo(BEGIN, JSON.stringify({ token }), { cookie: other })))).toEqual([403, 'not this wallet\'s token']);
  });

  it.each([
    ['a number', 7],
    ['null', null],
    ['two parts that are no token', 'x.y'],
    ['empty text', ''],
  ])('GDD-TEC-10 POST /api/v1/tokens/begin refuses what is not a token: %s', async (_name, token) => {
    const f = fixture();
    const cookie = await signedIn(f);
    expect(await errorOf(await f.app(postTo(BEGIN, JSON.stringify({ token }), { cookie })))).toEqual([403, 'not a token']);
  });
});

describe('GDD-LIFE-06 POST /api/v1/tokens/continue', () => {
  it('GDD-LIFE-06 POST /api/v1/tokens/continue gives the next world at no cost', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const token = await tokenOf(await start(f, cookie));
    expect(await errorOf(await f.app(postTo(CONTINUE, '{"world":1}', { cookie })))).toEqual([403, 'no started token for that world']);
    expect((await f.app(postTo(BEGIN, JSON.stringify({ token }), { cookie }))).status).toBe(200);
    const response = await f.app(postTo(CONTINUE, '{"world":1}', { cookie }));
    expect(response.status).toBe(200);
    const answer: { token: string; cost: string } = JSON.parse(await response.text());
    expect(answer.cost).toBe('none');
    expect(readToken(answer.token, f.key.publicKey)?.world).toBe(2);
    expect(await livesWith(f, cookie)).toEqual({ free: 2, bought: 0, resetAt: RESET });
  });

  it('GDD-LIFE-06 the routes give the server clock on: a token begins at its last moment and not after, and the next one counts from its own ask', async () => {
    let now = NOON;
    const f = fixture(() => now);
    const cookie = await signedIn(f);
    const first = await tokenOf(await start(f, cookie));
    const late = await tokenOf(await start(f, cookie, startBody(2)));
    now = NOON + 600000;
    expect((await f.app(postTo(BEGIN, JSON.stringify({ token: first }), { cookie }))).status).toBe(200);
    const next: { startBy: number } = JSON.parse(await (await f.app(postTo(CONTINUE, '{"world":1}', { cookie }))).text());
    expect(next.startBy).toBe(NOON + 600000 + 600000);
    now = NOON + 600001;
    expect(await errorOf(await f.app(postTo(BEGIN, JSON.stringify({ token: late }), { cookie })))).toEqual([403, 'expired']);
  });

  it('GDD-LIFE-06 POST /api/v1/tokens/continue answers 400 to a world that is no number', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    for (const world of ['1', null, [1], true]) {
      expect(await errorOf(await f.app(postTo(CONTINUE, JSON.stringify({ world }), { cookie })))).toEqual([400, 'world is not one of the seven']);
    }
    expect(await errorOf(await f.app(postTo(CONTINUE, '{"world":9}', { cookie })))).toEqual([403, 'no world after it']);
  });
});

describe('GDD-TEC-10 the token routes in the table', () => {
  it('GDD-TEC-10 the token routes in the table: their methods, the Origin rule and no cookie set', async () => {
    const f = fixture();
    for (const path of [START, CONTINUE, BEGIN]) {
      const response = await f.app(getFrom(path));
      expect(response.status).toBe(405);
      expect(response.headers.get('allow')).toBe('POST');
    }
    const posted = await f.app(postTo(LIVES, '{}'));
    expect(posted.status).toBe(405);
    expect(posted.headers.get('allow')).toBe('GET');

    const cookie = await signedIn(f);
    for (const [path, body] of [[START, PONCHO_BODY], [CONTINUE, '{"world":1}'], [BEGIN, '{"token":"x"}']] as const) {
      expect(await errorOf(await f.app(postTo(path, body, { cookie, origin: ELSEWHERE })))).toEqual([403, 'not from the game\'s site']);
    }
    expect(await livesWith(f, cookie)).toEqual({ free: 3, bought: 0, resetAt: RESET });

    const started = await start(f, cookie);
    const token = await tokenOf(started.clone());
    const answers = [
      started,
      await f.app(postTo(BEGIN, JSON.stringify({ token }), { cookie })),
      await f.app(postTo(CONTINUE, '{"world":1}', { cookie })),
      await f.app(getFrom(LIVES, { cookie })),
    ];
    expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200, 200]);
    for (const answer of answers) expect(answer.headers.getSetCookie()).toEqual([]);
  });

  it('GDD-TEC-10 each token route leaves its line and nothing of the token', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const started = await start(f, cookie);
    const token = await tokenOf(started.clone());
    const lines = [
      lineOf(started),
      lineOf(await f.app(postTo(BEGIN, JSON.stringify({ token }), { cookie }))),
      lineOf(await f.app(postTo(CONTINUE, '{"world":1}', { cookie }))),
      lineOf(await f.app(getFrom(LIVES, { cookie }))),
    ];
    expect(lines).toEqual([
      { method: 'POST', route: START, status: 200 },
      { method: 'POST', route: BEGIN, status: 200 },
      { method: 'POST', route: CONTINUE, status: 200 },
      { method: 'GET', route: LIVES, status: 200 },
    ]);
  });
});
