import { describe, expect, it } from 'vitest';
import { activationOf, catchUp } from '../chain/listener';
import { mockChain } from '../chain/mock';
import type { DevTools } from './app';
import { lineOf } from './boundary';
import { account, errorOf, fixture, getFrom, NOON, postTo, signedIn, SITE } from './test-fixture';

const RESET = 1795305600000;
const ELSEWHERE = 'http://elsewhere.invalid';
const LIVES_BOUGHT = '/api/v1/dev/lives-bought';
const ACTIVATED = '/api/v1/dev/activated';
const OWNER = '/api/v1/dev/owner';
const MINE = '/api/v1/dev/mine';
const CLOCK = '/api/v1/dev/clock';
/** The signed-in account's wallet, as the server keeps it (lowercased), and its spelling in capitals. */
const A = account.address.toLowerCase();
const A_UPPER = `0x${A.slice(2).toUpperCase()}`;
/** The mock's hash of its `n`th transaction. */
const txHash = (n: number): string => `0x${n.toString(16).padStart(64, '0')}`;
/** 100 years of 365.25 days, in ms: the most the clock is moved in all. */
const CENTURY = 3155760000000;

/** The app with dev tools on a mock it keeps, its clock NOON plus the offset the clock route moves, from `offset`. */
function devFixture(offset = 0) {
  const chain = mockChain();
  let moved = offset;
  const dev: DevTools = { chain, advance: (ms) => (moved += ms) };
  const f = fixture(() => NOON + moved, { chain, dev });
  return { ...f, chain, offset: () => moved };
}
type DevFixture = ReturnType<typeof devFixture>;
const post = (f: DevFixture, path: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> => f.app(postTo(path, JSON.stringify(body), headers));
const answerOf = async (response: Response): Promise<[number, unknown]> => [response.status, await response.json()];
const wallet = (f: DevFixture, key: string): unknown => {
  const row = f.store.get('wallet', key);
  return row === undefined ? undefined : JSON.parse(row);
};
/** What the mock holds after one more block is sealed: every event emitted so far. */
const emitted = async (f: DevFixture) => {
  f.chain.mine(1);
  return f.chain.events(0, 100);
};

describe('GDD-CHAIN-03 POST /api/v1/dev/lives-bought', () => {
  it('GDD-CHAIN-03 a purchase emitted, mined and read credits the buyer', async () => {
    const f = devFixture();
    expect(await answerOf(await post(f, LIVES_BOUGHT, { buyer: A, n: 2 }))).toEqual([200, { block: 1, logIndex: 0, txHash: txHash(1) }]);
    expect(await answerOf(await post(f, MINE, { blocks: 4 }))).toEqual([200, { head: 4 }]);
    const result = await catchUp(f.chain, f.store, 3);
    expect(result.applied).toHaveLength(1);
    expect(wallet(f, A)).toMatchObject({ bought: 2 });
    const cookie = await signedIn(f);
    expect(await (await f.app(getFrom('/api/v1/lives', { cookie }))).json()).toEqual({ free: 3, bought: 2, resetAt: RESET });
  });

  it('GDD-CHAIN-03 a purchase is read once 3 blocks follow it, and one emitted after a read is read later', async () => {
    const f = devFixture();
    await post(f, LIVES_BOUGHT, { buyer: A, n: 2 }); // block 1
    expect(await answerOf(await post(f, MINE, { blocks: 3 }))).toEqual([200, { head: 3 }]);
    // With no cursor the listener reads from block 0: safe 3 - 3 = 0 reads the empty genesis block alone.
    expect(await catchUp(f.chain, f.store, 3)).toMatchObject({ from: 0, to: 0, applied: [] });
    await post(f, MINE, { blocks: 1 }); // head 4, safe 1
    expect((await catchUp(f.chain, f.store, 3)).applied).toHaveLength(1);
    expect(await answerOf(await post(f, LIVES_BOUGHT, { buyer: A, n: 1 }))).toEqual([200, { block: 5, logIndex: 0, txHash: txHash(2) }]);
    await post(f, MINE, { blocks: 1 }); // head 5, safe 2
    expect(await catchUp(f.chain, f.store, 3)).toMatchObject({ to: 2, applied: [] });
    await post(f, MINE, { blocks: 3 }); // head 8, safe 5
    expect((await catchUp(f.chain, f.store, 3)).applied).toHaveLength(1);
    expect(wallet(f, A)).toMatchObject({ bought: 3 });
  });

  it('GDD-CHAIN-03 a purchase\'s buyer is one wallet however it is cased', async () => {
    const f = devFixture();
    expect((await post(f, LIVES_BOUGHT, { buyer: A_UPPER, n: 2 })).status).toBe(200);
    await post(f, LIVES_BOUGHT, { buyer: A, n: 1 });
    await post(f, MINE, { blocks: 4 });
    // The event names the buyer as normalised, so whatever reads the chain meets one wallet.
    expect((await f.chain.events(1, 1)).map((e) => (e.kind === 'LivesBought' ? e.buyer : null))).toEqual([A, A]);
    await catchUp(f.chain, f.store, 3);
    expect(wallet(f, A)).toMatchObject({ bought: 3 });
    expect(f.store.get('wallet', A_UPPER)).toBeUndefined();
  });

  it.each([
    ['buyer too short', { buyer: '0x12', n: 2 }, 'not an address'],
    ['buyer a number', { buyer: 7, n: 2 }, 'not an address'],
    ['buyer null', { buyer: null, n: 2 }, 'not an address'],
    ['buyer of 41 digits', { buyer: `0x${'a'.repeat(41)}`, n: 2 }, 'not an address'],
    ['buyer in a list', { buyer: [A], n: 2 }, 'not an address'],
    ['n zero', { buyer: A, n: 0 }, 'n is not a whole number from 1 to 1000'],
    ['n over the most', { buyer: A, n: 1001 }, 'n is not a whole number from 1 to 1000'],
    ['n a fraction', { buyer: A, n: 1.5 }, 'n is not a whole number from 1 to 1000'],
    ['n as text', { buyer: A, n: '2' }, 'n is not a whole number from 1 to 1000'],
    ['n null', { buyer: A, n: null }, 'n is not a whole number from 1 to 1000'],
    ['n negative', { buyer: A, n: -1 }, 'n is not a whole number from 1 to 1000'],
  ])('GDD-TEC-10 dev lives-bought refuses: %s', async (_name, body, reason) => {
    const f = devFixture();
    expect(await errorOf(await post(f, LIVES_BOUGHT, body))).toEqual([400, reason]);
    expect(await emitted(f)).toEqual([]);
  });

  it.each([
    ['n the least', 1],
    ['n the most', 1000],
  ])('GDD-TEC-10 dev lives-bought takes: %s', async (_name, n) => {
    const f = devFixture();
    expect((await post(f, LIVES_BOUGHT, { buyer: A, n })).status).toBe(200);
    expect((await emitted(f)).map((e) => (e.kind === 'LivesBought' ? e.n : null))).toEqual([n]);
  });
});

describe('GDD-CHAIN-04 POST /api/v1/dev/activated', () => {
  it('GDD-CHAIN-04 an activation emitted, mined and read is the Pal\'s for that season', async () => {
    const f = devFixture();
    expect(await answerOf(await post(f, ACTIVATED, { tokenId: '042', owner: A, season: 4 }))).toEqual([200, { block: 1, logIndex: 0, txHash: txHash(1) }]);
    await post(f, MINE, { blocks: 4 });
    expect((await catchUp(f.chain, f.store, 3)).applied).toHaveLength(1);
    expect(activationOf(f.store, '42', 4)).toEqual({ owner: A, block: 1 });
    expect(activationOf(f.store, '42', 3)).toBeNull();
  });

  it.each([
    ['tokenId of 79 digits', { tokenId: '1'.repeat(79), owner: A, season: 4 }, 'not a token ID'],
    ['tokenId empty', { tokenId: '', owner: A, season: 4 }, 'not a token ID'],
    ['tokenId with a letter', { tokenId: '4a', owner: A, season: 4 }, 'not a token ID'],
    ['tokenId a number', { tokenId: 42, owner: A, season: 4 }, 'not a token ID'],
    ['owner no address', { tokenId: '42', owner: '0x12', season: 4 }, 'not an address'],
    ['season zero', { tokenId: '42', owner: A, season: 0 }, 'season is not a whole number from 1 to 1000000'],
    ['season over the most', { tokenId: '42', owner: A, season: 1000001 }, 'season is not a whole number from 1 to 1000000'],
    ['season a fraction', { tokenId: '42', owner: A, season: 1.5 }, 'season is not a whole number from 1 to 1000000'],
    ['season as text', { tokenId: '42', owner: A, season: '4' }, 'season is not a whole number from 1 to 1000000'],
  ])('GDD-TEC-10 dev activated refuses: %s', async (_name, body, reason) => {
    const f = devFixture();
    expect(await errorOf(await post(f, ACTIVATED, body))).toEqual([400, reason]);
    expect(await emitted(f)).toEqual([]);
  });

  it.each([
    ['tokenId of 78 digits', { tokenId: '1'.repeat(78), owner: A, season: 4 }],
    ['season the least', { tokenId: '42', owner: A, season: 1 }],
    ['season the most', { tokenId: '42', owner: A, season: 1000000 }],
  ])('GDD-TEC-10 dev activated takes: %s', async (_name, body) => {
    const f = devFixture();
    expect((await post(f, ACTIVATED, body)).status).toBe(200);
    expect((await emitted(f)).map((e) => (e.kind === 'Activated' ? [e.tokenId, e.owner, e.season] : null))).toEqual([[body.tokenId, A, body.season]]);
  });
});

describe('GDD-TEC-10 POST /api/v1/dev/owner', () => {
  it('GDD-TEC-10 dev owner sets and clears a Pal\'s owner', async () => {
    const f = devFixture();
    expect(await answerOf(await post(f, OWNER, { tokenId: '042', owner: A_UPPER }))).toEqual([200, {}]);
    // The mock keeps the owner as it is given, and the route gives it the address as normalised.
    expect(await f.chain.ownerOf('42')).toBe(A);
    expect(await answerOf(await post(f, OWNER, { tokenId: '42', owner: null }))).toEqual([200, {}]);
    expect(await f.chain.ownerOf('42')).toBeNull();
  });

  it.each([
    ['tokenId no token', { tokenId: '4a', owner: A }, [400, 'not a token ID']],
    ['tokenId a number', { tokenId: 42, owner: A }, [400, 'not a token ID']],
    ['owner a number', { tokenId: '42', owner: 7 }, [400, 'not an address']],
    ['owner missing', { tokenId: '42' }, [400, 'the body has other fields']],
    ['owner null as text', { tokenId: '42', owner: 'null' }, [400, 'not an address']],
  ])('GDD-TEC-10 dev owner refuses: %s', async (_name, body, refusal) => {
    const f = devFixture();
    f.chain.setOwner('42', A);
    expect(await errorOf(await post(f, OWNER, body))).toEqual(refusal);
    expect(await f.chain.ownerOf('42')).toBe(A);
  });
});

describe('GDD-TEC-10 POST /api/v1/dev/mine', () => {
  it.each([
    ['blocks zero', 0],
    ['blocks over the most', 1001],
    ['blocks a fraction', 1.5],
    ['blocks as text', '4'],
    ['blocks null', null],
  ])('GDD-TEC-10 dev mine refuses: %s', async (_name, blocks) => {
    const f = devFixture();
    expect(await errorOf(await post(f, MINE, { blocks }))).toEqual([400, 'blocks is not a whole number from 1 to 1000']);
    expect(await f.chain.head()).toBe(0);
  });

  it('GDD-TEC-10 dev mine takes 1 and 1000 and moves the head by exactly that', async () => {
    const f = devFixture();
    expect(await answerOf(await post(f, MINE, { blocks: 1 }))).toEqual([200, { head: 1 }]);
    expect(await answerOf(await post(f, MINE, { blocks: 1000 }))).toEqual([200, { head: 1001 }]);
    expect(await f.chain.head()).toBe(1001);
  });
});

describe('GDD-TEC-10 POST /api/v1/dev/clock', () => {
  it('GDD-TEC-10 dev clock moves the server\'s time forward', async () => {
    const f = devFixture();
    const cookie = await signedIn(f);
    const started: { token: string; startBy: number } = JSON.parse(await (await f.app(postTo('/api/v1/tokens/start', '{"world":1,"hero":{"kind":"poncho"}}', { cookie }))).text());
    expect(started.startBy).toBe(NOON + 600000);
    expect(await answerOf(await post(f, CLOCK, { advance: 600001 }))).toEqual([200, { offset: 600001, now: NOON + 600001 }]);
    const config: { now: number } = JSON.parse(await (await f.app(getFrom('/api/v1/config'))).text());
    expect(config.now).toBe(NOON + 600001);
    expect(await errorOf(await f.app(postTo('/api/v1/tokens/begin', JSON.stringify({ token: started.token }), { cookie })))).toEqual([403, 'expired']);
  });

  it('GDD-TEC-10 dev clock moved to a token\'s last moment still lets it begin', async () => {
    const f = devFixture();
    const cookie = await signedIn(f);
    const started: { token: string } = JSON.parse(await (await f.app(postTo('/api/v1/tokens/start', '{"world":1,"hero":{"kind":"poncho"}}', { cookie }))).text());
    expect(await answerOf(await post(f, CLOCK, { advance: 600000 }))).toEqual([200, { offset: 600000, now: NOON + 600000 }]);
    expect((await f.app(postTo('/api/v1/tokens/begin', JSON.stringify({ token: started.token }), { cookie }))).status).toBe(200);
  });

  it.each([
    ['advance zero', 0],
    ['advance negative', -1],
    ['advance a fraction', 1.5],
    ['advance as text', '1'],
    ['advance over 366 days', 31622400001],
  ])('GDD-TEC-10 dev clock refuses: %s', async (_name, advance) => {
    const f = devFixture();
    expect(await errorOf(await post(f, CLOCK, { advance }))).toEqual([400, 'advance is not a whole number of milliseconds from 1 to 31622400000']);
    expect(f.offset()).toBe(0);
  });

  it.each([
    ['advance the least', 1],
    ['advance 366 days', 31622400000],
  ])('GDD-TEC-10 dev clock takes: %s', async (_name, advance) => {
    const f = devFixture();
    expect(await answerOf(await post(f, CLOCK, { advance }))).toEqual([200, { offset: advance, now: NOON + advance }]);
    expect(f.offset()).toBe(advance);
  });

  it('GDD-TEC-10 dev clock refuses a move past 100 years in all, and takes one that lands on them', async () => {
    // 99 moves of 366 days: 3130617600000; the next may be 25142400000 at most.
    const near = 99 * 31622400000;
    expect(near).toBe(3130617600000);
    const f = devFixture(near);
    expect(await errorOf(await post(f, CLOCK, { advance: 25142400001 }))).toEqual([400, 'the clock is moved 100 years at most']);
    expect(f.offset()).toBe(near);
    expect(await answerOf(await post(f, CLOCK, { advance: 25142400000 }))).toEqual([200, { offset: CENTURY, now: NOON + near + 25142400000 }]);
    expect(await errorOf(await post(f, CLOCK, { advance: 1 }))).toEqual([400, 'the clock is moved 100 years at most']);
    expect(f.offset()).toBe(CENTURY);
  });
});

/** A valid body for each dev route. */
const VALID: readonly (readonly [string, object])[] = [
  [LIVES_BOUGHT, { buyer: A, n: 2 }],
  [ACTIVATED, { tokenId: '42', owner: A, season: 4 }],
  [OWNER, { tokenId: '42', owner: A }],
  [MINE, { blocks: 1 }],
  [CLOCK, { advance: 1 }],
];

describe('GDD-TEC-10 the dev routes in the table', () => {
  it('GDD-TEC-10 the dev routes are under the Origin rule and need no session', async () => {
    const f = devFixture();
    for (const [path, body] of VALID) expect(await errorOf(await post(f, path, body, { origin: ELSEWHERE }))).toEqual([403, 'not from the game\'s site']);
    expect(f.offset()).toBe(0);
    expect(await f.chain.ownerOf('42')).toBeNull();
    expect(await f.chain.head()).toBe(0);
    expect(await emitted(f)).toEqual([]);
    // With no cookie, and with the site's origin or none, each is taken.
    for (const [path, body] of VALID) expect((await post(f, path, body, { origin: SITE })).status).toBe(200);
    for (const [path, body] of VALID) expect((await post(f, path, body)).status).toBe(200);
  });

  it('GDD-TEC-10 without dev tools the dev routes are no routes', async () => {
    const f = fixture();
    for (const [path, body] of VALID) {
      const response = await f.app(postTo(path, JSON.stringify(body)));
      expect(await errorOf(response.clone())).toEqual([404, 'no such route']);
      expect(lineOf(response)).toEqual({ method: 'POST', route: '(none)', status: 404 });
    }
  });

  it('GDD-TEC-10 each dev route leaves its line and nothing of what was sent', async () => {
    const f = devFixture();
    const lines = [];
    for (const [path, body] of VALID) lines.push(lineOf(await post(f, path, body)));
    expect(lines).toEqual(VALID.map(([path]) => ({ method: 'POST', route: path, status: 200 })));
    expect(JSON.stringify(lines)).not.toContain(A.slice(2));
  });
});
