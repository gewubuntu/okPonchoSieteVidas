import { describe, expect, it } from 'vitest';
import { apiGate, isLoopback } from './api-local.mjs';

const REFUSAL = '{"error":"the API is reached from this machine only"}';

/** A request as node's server hands it to the proxy: the socket's address, the headers a client wrote, and the URL. */
const requestFrom = (remoteAddress, headers = {}) => ({ socket: { remoteAddress }, headers, url: '/api/v1/config' });

/** A response that keeps every call made on it. */
function fakeResponse() {
  const calls = [];
  const record = (name) => (...args) => {
    calls.push([name, ...args]);
  };
  return { calls, writeHead: record('writeHead'), setHeader: record('setHeader'), write: record('write'), end: record('end') };
}

describe('GDD-TEC-10 the dev server passes the API on to this machine only', () => {
  it.each([
    ['the usual one', '127.0.0.1'],
    ['another of 127', '127.0.0.53'],
    ['the last of 127', '127.255.255.255'],
    ['IPv6 one', '::1'],
    ['mapped in lowercase', '::ffff:127.0.0.1'],
    ['mapped in capitals', '::FFFF:127.0.0.1'],
  ])('GDD-TEC-10 loopback addresses: %s', (_name, address) => {
    expect(isLoopback(address)).toBe(true);
  });

  it.each([
    ['a private IPv4', '192.168.1.20'],
    ['another private IPv4', '10.0.0.5'],
    ['a mapped private IPv4', '::ffff:192.168.1.20'],
    ['first octet 128', '128.0.0.1'],
    ['a digit before 127', '1127.0.0.1'],
    ['a fifth part', '127.0.0.1.5'],
    ['three parts', '127.0.0'],
    ['a letter before', 'x127.0.0.1'],
    ['a letter after', '127.0.0.1x'],
    ['IPv6 two', '::2'],
    ['IPv6 one and a letter', '::1x'],
    ['link local', 'fe80::1'],
    ['empty text', ''],
    ['undefined', undefined],
    ['null', null],
    ['a number', 2130706433],
    ['a name', 'localhost'],
    ['a list holding one', ['127.0.0.1']],
  ])('GDD-TEC-10 other addresses are not this machine: %s', (_name, address) => {
    expect(isLoopback(address)).toBe(false);
  });

  it('GDD-TEC-10 the gate lets this machine through', () => {
    const response = fakeResponse();
    expect(apiGate(requestFrom('127.0.0.1'), response)).toBeUndefined();
    expect(response.calls).toEqual([]);
  });

  it('GDD-TEC-10 the gate answers 403 to another machine and does not pass it on', () => {
    const request = requestFrom('192.168.1.20');
    const response = fakeResponse();
    // Vite 8's proxy takes a text as the request's new URL and, its answer being ended, neither proxies it nor answers it again.
    expect(apiGate(request, response)).toBe('/api/v1/config');
    expect(response.calls).toEqual([
      ['writeHead', 403, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }],
      ['end', REFUSAL],
    ]);
  });

  it('GDD-TEC-10 the gate reads the socket, not a header a client writes', () => {
    const refused = fakeResponse();
    expect(apiGate(requestFrom('192.168.1.20', { 'x-forwarded-for': '127.0.0.1', host: 'localhost:5173' }), refused)).toBe('/api/v1/config');
    expect(refused.calls.map(([name, status]) => [name, name === 'writeHead' ? status : undefined])).toEqual([['writeHead', 403], ['end', undefined]]);
    const passed = fakeResponse();
    expect(apiGate(requestFrom('127.0.0.1', { 'x-forwarded-for': '192.168.1.20' }), passed)).toBeUndefined();
    expect(passed.calls).toEqual([]);
  });
});
