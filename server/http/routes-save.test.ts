import { privateKeyToAccount } from 'viem/accounts';
import { describe, expect, it } from 'vitest';
import { account, errorOf, fixture, NOON, postTo, signedIn, type Fixture } from './test-fixture';

const SAVE = '/api/v1/save';
const ELSEWHERE = 'http://elsewhere.invalid';
const wallet = account.address.toLowerCase();
const second = privateKeyToAccount(`0x${'22'.repeat(32)}`);

const H = (s: string): string => s.padEnd(50, '0');
const lv = (o: Record<string, unknown> = {}): Record<string, unknown> => ({ hilos: H(''), medal: null, bestSteps: null, cleared: false, ...o });
const run = (o: Record<string, unknown> = {}): Record<string, unknown> => ({ lives: 3, at: '1-2', savedAt: NOON - 2000, ...o });
const sync = (f: Fixture, cookie: string, levels: unknown, worlds: unknown): Promise<Response> => f.app(postTo(SAVE, JSON.stringify({ levels, worlds }), { cookie }));
const answerOf = async (response: Response): Promise<{ levels: Record<string, unknown>; worlds: Record<string, unknown> }> => {
  expect(response.status).toBe(200);
  return JSON.parse(await response.text());
};
const rowOf = (f: Fixture, key: string = wallet): string | undefined => f.store.get('save', key);

describe('GDD-TEC-10 POST /api/v1/save: a guest', () => {
  it.each([
    ['no cookie', {}],
    ['a cookie of 43 characters that is no session', { cookie: `poncho_session=${'A'.repeat(43)}` }],
  ])('GDD-TEC-10 a guest\'s save is refused and nothing is kept: %s', async (_name, headers) => {
    const f = fixture();
    expect(await errorOf(await f.app(postTo(SAVE, '{"levels":{},"worlds":{}}', headers)))).toEqual([403, 'not signed in']);
    expect(f.store.entries('save')).toEqual([]);
  });
});

describe('GDD-TEC-10 POST /api/v1/save', () => {
  it('GDD-TEC-10 a sync answers the merged save and keeps it', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const levels = { '1-1': lv({ hilos: H('1'), medal: 'bronze', bestSteps: 900, cleared: true }) };
    const worlds = { '1': run() };
    expect(await answerOf(await sync(f, cookie, levels, worlds))).toEqual({ levels, worlds });
    expect(f.store.entries('save').map(([key]) => key)).toEqual([wallet]);
    expect(JSON.parse(rowOf(f) ?? 'null')).toEqual({ levels, worlds });
  });

  it('GDD-TEC-10 a second sync merges into the first, best of both', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    await sync(f, cookie, { '1-1': lv({ hilos: H('1'), medal: 'bronze', bestSteps: 900, cleared: true }) }, {});
    const answer = await answerOf(await sync(f, cookie, { '1-1': lv({ hilos: H('01'), medal: 'gold', bestSteps: 1200, cleared: false }), '1-2': lv({ cleared: true }) }, {}));
    expect(answer.levels['1-1']).toEqual({ hilos: H('11'), medal: 'gold', bestSteps: 900, cleared: true });
    expect(answer.levels['1-2']).toEqual(lv({ cleared: true }));
    expect(JSON.parse(rowOf(f) ?? 'null')).toEqual(answer);
  });

  it('GDD-TEC-10 Open Question 53 (e) an empty first sync uses up nothing', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    expect(await answerOf(await sync(f, cookie, {}, {}))).toEqual({ levels: {}, worlds: {} });
    const answer = await answerOf(await sync(f, cookie, { '1-1': lv({ cleared: true }) }, {}));
    expect(answer.levels['1-1']).toEqual(lv({ cleared: true }));
  });

  it('GDD-TEC-10 a sync with nothing new answers the kept save', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const first = await answerOf(await sync(f, cookie, { '1-1': lv({ medal: 'silver', bestSteps: 800, cleared: true }) }, { '2': run({ at: '2-1' }) }));
    expect(await answerOf(await sync(f, cookie, {}, {}))).toEqual(first);
  });

  it('GDD-TEC-10 two wallets\' saves are kept apart', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const other = await signedIn(f, second);
    await sync(f, cookie, { '1-1': lv({ cleared: true }) }, {});
    expect(await answerOf(await sync(f, other, {}, {}))).toEqual({ levels: {}, worlds: {} });
    expect(f.store.entries('save').map(([key]) => key).toSorted()).toEqual([wallet, second.address.toLowerCase()].toSorted());
    expect(JSON.parse(rowOf(f) ?? 'null').levels['1-1']).toEqual(lv({ cleared: true }));
  });

  it('GDD-TEC-10 a world\'s run stamped after the server\'s time is not taken', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    await sync(f, cookie, {}, { '1': run({ lives: 3, savedAt: NOON - 1000 }) });
    const after = await answerOf(await sync(f, cookie, {}, { '1': run({ lives: 6, savedAt: NOON + 1 }) }));
    expect(after.worlds['1']).toMatchObject({ lives: 3 });
    // A stamp exactly the server's time is taken.
    const at = await answerOf(await sync(f, cookie, {}, { '1': run({ lives: 6, savedAt: NOON }) }));
    expect(at.worlds['1']).toMatchObject({ lives: 6, savedAt: NOON });
  });

  it('GDD-TEC-10 a refused save changes nothing', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    await sync(f, cookie, { '1-1': lv({ cleared: true }) }, {});
    const before = rowOf(f);
    expect(await errorOf(await sync(f, cookie, { '1-1': lv({ hilos: '0'.repeat(49) }) }, {}))).toEqual([400, 'a level\'s progress does not read']);
    expect(rowOf(f)).toBe(before);
  });

  it('GDD-TEC-10 a body with another field is refused', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const response = await f.app(postTo(SAVE, '{"levels":{},"worlds":{},"x":1}', { cookie }));
    expect(response.status).toBe(400);
    expect(f.store.entries('save')).toEqual([]);
  });

  it('GDD-TEC-10 a sync from another origin is refused', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    const response = await f.app(postTo(SAVE, '{"levels":{},"worlds":{}}', { cookie, origin: ELSEWHERE }));
    expect(response.status).toBe(403);
    expect(f.store.entries('save')).toEqual([]);
  });

  it('GDD-TEC-10 a stored save that does not read answers 500 and is left as it was', async () => {
    const f = fixture();
    const cookie = await signedIn(f);
    f.store.put('save', wallet, '{');
    expect(await errorOf(await sync(f, cookie, {}, {}))).toEqual([500, 'server error']);
    expect(rowOf(f)).toBe('{');
  });
});
