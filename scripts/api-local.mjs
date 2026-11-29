// GDD-TEC-10, GDD-CHAIN-01: the dev server passes `/api` on to the game server only for requests from this machine. Decided (user,
// 2026-11-29, Open Question 54 (g): "This machine only (Recommended)"); `vite.config.ts` quotes the option. Only the socket's address is
// read, never `X-Forwarded-For` or `Host`, which a client writes.

/** Any address of 127.0.0.0/8, as node writes an IPv4 address. */
const IPV4_LOOPBACK = /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
/** The prefix of an IPv4 address mapped into IPv6 (node's form for an IPv4 client of a dual-stack socket), in any case. */
const MAPPED = /^::ffff:/i;

/** Whether `address` is this machine's loopback: 127.x.y.z, `::1`, or 127.x.y.z mapped into IPv6. Anything else, a non-text included, is not. */
export function isLoopback(address) {
  if (typeof address !== 'string') return false;
  if (address === '::1') return true;
  return IPV4_LOOPBACK.test(MAPPED.test(address) ? address.slice('::ffff:'.length) : address);
}

const REFUSAL = JSON.stringify({ error: 'the API is reached from this machine only' });

/**
 * The Vite proxy's `bypass` for `/api`: undefined (the proxy goes on) for a request from this machine; any other is answered here, 403,
 * with the game server's two fixed headers. Vite 8 (`node_modules/vite/dist/node/chunks/node.js`, `viteProxyMiddleware`) takes a text
 * returned as the request's new URL and, the answer being ended, neither proxies it nor answers it again; `false` would write a 404 of
 * its own over it. So the request's own URL is returned, unchanged. Vite hands no response only for a WebSocket upgrade, which this
 * proxy does not take (no `ws`).
 */
export function apiGate(request, response) {
  if (isLoopback(request.socket.remoteAddress)) return undefined;
  response.writeHead(403, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(REFUSAL);
  return request.url;
}
