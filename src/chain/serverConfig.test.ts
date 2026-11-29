import { describe, expect, it } from 'vitest';
import { loadServerConfig, readServerConfig, serverConfig } from './serverConfig';

/** A fetch that answers every URL with `body` and `status`, and keeps the URLs it was asked. */
const answering = (body: string, status = 200): ((url: string) => Promise<Response>) & { asked: string[] } => {
  const asked: string[] = [];
  const fetchFn = (url: string): Promise<Response> => {
    asked.push(url);
    return Promise.resolve(new Response(body, { status, headers: { 'content-type': 'application/json' } }));
  };
  return Object.assign(fetchFn, { asked });
};
const throwing = (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch'));
const CONFIG = '{"LEDGER":{"freePerDay":3},"now":5}';

describe('GDD-TEC-10 the game reads the server\'s config', () => {
  it('GDD-TEC-10 asks the one endpoint under the game\'s own origin', async () => {
    const fetchFn = answering(CONFIG);
    await readServerConfig(fetchFn);
    expect(fetchFn.asked).toEqual(['/api/v1/config']);
  });

  it('GDD-TEC-10 a JSON object answered 200 is the config', async () => {
    expect(await readServerConfig(answering(CONFIG))).toEqual({ ok: true, config: { LEDGER: { freePerDay: 3 }, now: 5 } });
  });

  it.each([
    ['a fetch that throws', throwing],
    ['status 500 with a JSON object', answering(CONFIG, 500)],
    ['status 404', answering('{"error":"no route"}', 404)],
    ['status 201 with a JSON object', answering(CONFIG, 201)],
    ['a 200 whose body is not json', answering('not json')],
    ['a 200 whose body is null', answering('null')],
    ['a 200 whose body is an array', answering('[]')],
    ['a 200 whose body is a string', answering('"x"')],
    ['a 200 whose body is a number', answering('7')],
  ])('GDD-TEC-10 not read: %s', async (_name, fetchFn) => {
    expect(await readServerConfig(fetchFn)).toEqual({ ok: false });
  });

  it('GDD-TEC-10 loadServerConfig keeps the answer, and nothing before it is in', async () => {
    expect(serverConfig()).toBeNull();
    await loadServerConfig(answering(CONFIG));
    expect(serverConfig()).toEqual({ ok: true, config: { LEDGER: { freePerDay: 3 }, now: 5 } });
    await loadServerConfig(throwing);
    expect(serverConfig()).toEqual({ ok: false });
  });
});
