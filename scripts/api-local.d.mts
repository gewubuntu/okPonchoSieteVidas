// GDD-TEC-10: the types of `api-local.mjs`, for `vite.config.ts`.
import type { IncomingMessage, ServerResponse } from 'node:http';

export declare function isLoopback(address: unknown): boolean;
/** `response` is undefined only for a WebSocket upgrade, which the `/api` proxy does not take. */
export declare function apiGate(request: IncomingMessage, response: ServerResponse | undefined): string | undefined;
