// GDD-TEC-10 ("The HTTP API"): the game's read of the game server's config, the first of the features behind the switch
// (GDD-CHAIN-01, `src/main.ts`). Nothing reads its fields yet.

/**
 * The one endpoint the client reads the server's config from (GDD-CHAIN-01, Conflict C13's recommended resolution, a placeholder). A
 * relative URL: the API is served from the game's own origin, ADR 0004's assumption (in the dev server by its proxy, `vite.config.ts`;
 * where the game server runs in production is not decided).
 */
export const CONFIG_PATH = '/api/v1/config';

const isPlainObject = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The config as the server answered it, or that it was not read. */
export type ServerConfigRead = { readonly ok: true; readonly config: Readonly<Record<string, unknown>> } | { readonly ok: false };

/**
 * Asks the server for its config. Not read (`ok: false`) when the fetch throws, the status is not 200, the body is not JSON, or the JSON
 * is not a plain object (null or an array). It never throws: a server out of reach never keeps the game from opening (GDD-TEC-10,
 * "When it cannot be reached"; a placeholder: that section is Proposed, and Conflict C14 leaves the clause recommended and not decided).
 */
export async function readServerConfig(fetchFn: (url: string) => Promise<Response>): Promise<ServerConfigRead> {
  try {
    const response = await fetchFn(CONFIG_PATH);
    if (response.status !== 200) return { ok: false };
    const body: unknown = await response.json();
    return isPlainObject(body) ? { ok: true, config: body } : { ok: false };
  } catch {
    return { ok: false };
  }
}

let last: ServerConfigRead | null = null;

/** The last read of the server's config; null until its answer is in. */
export const serverConfig = (): ServerConfigRead | null => last;

/** Reads the server's config and keeps the read for `serverConfig`. The game does not wait for it (`src/main.ts`). */
export async function loadServerConfig(fetchFn = (url: string): Promise<Response> => fetch(url)): Promise<void> {
  last = await readServerConfig(fetchFn);
}
