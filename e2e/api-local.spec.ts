import { networkInterfaces } from 'node:os';
import { expect, test } from '@playwright/test';

// GDD-TEC-10, Open Question 54 (g) (user, 2026-11-29: "This machine only"): the dev server opens the game to the network, and passes
// `/api` on to the game server only for requests from this machine (`scripts/api-local.mjs`, `vite.config.ts`). A request this machine
// sends to its own network address comes from that address, not from loopback, so it stands for another machine on the network here.

test('GDD-TEC-10 the API through the dev server is for this machine only', async ({ request, baseURL }) => {
  const address = Object.values(networkInterfaces()).flatMap((list) => list ?? []).find((entry) => !entry.internal && entry.family === 'IPv4')?.address;
  // L-105: with no such address the test would prove nothing, so it fails rather than passes.
  expect(address, 'this machine has no non-internal IPv4 address to reach the dev server from').toBeDefined();
  const port = new URL(String(baseURL)).port;
  const there = `http://${address}:${port}`;
  expect((await request.get(`${there}/`)).status()).toBe(200);
  const refused = await request.get(`${there}/api/v1/config`);
  expect(refused.status()).toBe(403);
  expect(await refused.text()).toBe('{"error":"the API is reached from this machine only"}');
  expect((await request.get(`http://127.0.0.1:${port}/api/v1/config`)).status()).toBe(200);
});
