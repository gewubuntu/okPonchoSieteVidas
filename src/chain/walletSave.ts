// GDD-PRG-02, GDD-TEC-10 ("Progress saves"), GDD-CHAIN-02 (Open Question 53 (c), (e), (f)): per-wallet browser save slots and
// `/api/v1/save` sync behind the `GDD-CHAIN-01` build switch. Pure TypeScript, no Phaser, and zero top-level side-effectful calls
// so a production build with `PONCHO_CHAIN` unset drops this module completely (L-114).
import { LIVES_MAX } from '../config/tuning';
import { levelsToJson, mergeLevels, readSave, runToJson, SAVE_KEY, type LevelProgress, type SaveData } from '../sim/save';
import type { SessionFetch } from './wallet';

/** Game server progress save endpoint (GDD-CHAIN-01, Conflict C13 placeholder path matching `server/http/routes-save.ts`). */
export const SAVE_PATH = '/api/v1/save';

/**
 * Placeholder key infix for per-wallet browser slots (`${SAVE_KEY}:wallet:<lowercase-address>`).
 * Also in `MARKERS` of `scripts/switch-check.mjs` (in no text and no other marker, L-114).
 */
export const WALLET_SLOT_MARKER = ':wallet:';

/** Per-wallet browser slot contents: progress, levels, and local checkpoint run (settings stay browser-local in `SAVE_KEY`). */
export type WalletSlot = Omit<SaveData, 'settings'>;

export const EMPTY_WALLET_SLOT: WalletSlot = {
  tutorialPlayed: false,
  worldLives: {},
  worldAt: {},
  worldSavedAt: {},
  levels: {},
  run: null,
};

export interface WalletWorldRun {
  readonly lives: number;
  readonly at: string;
  readonly savedAt: number;
}

export interface ServerSave {
  readonly levels: Readonly<Record<string, LevelProgress>>;
  readonly worlds: Readonly<Record<string, WalletWorldRun>>;
}

export interface SaveShape {
  readonly levels: Readonly<Record<string, number>>;
  readonly worlds: Readonly<Record<string, readonly string[]>>;
}

export interface SaveStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const isPlainObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Placeholder (GDD-PRG-02, Open Question 53 (e)): per-wallet `localStorage` key under `SAVE_KEY`, lowercased. */
export const walletSaveKey = (wallet: string): string => `${SAVE_KEY}${WALLET_SLOT_MARKER}${wallet.toLowerCase()}`;

/** Serializes a wallet slot (version 1) without `settings`, which stay in `SAVE_KEY`. */
export const walletSlotText = (slot: WalletSlot): string =>
  JSON.stringify({
    version: 1,
    progress: {
      tutorialPlayed: slot.tutorialPlayed,
      worldLives: slot.worldLives,
      worldAt: slot.worldAt,
      worldSavedAt: slot.worldSavedAt,
    },
    levels: levelsToJson(slot.levels),
    run: runToJson(slot.run),
  });

/** Reads a serialized wallet slot safely (never throws), returning `EMPTY_WALLET_SLOT` on null/invalid JSON or wrong version. */
export function readWalletSlot(
  raw: string | null,
  hiloCounts: Readonly<Record<string, number>>,
  ofrendaCounts: Readonly<Record<string, number>>,
  worlds: readonly number[],
  worldLevelIds: Readonly<Record<string, readonly string[]>>,
): WalletSlot {
  if (raw === null) return EMPTY_WALLET_SLOT;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY_WALLET_SLOT;
  }
  // `version === 1` is enforced by `readSave` below (L-025).
  if (!isPlainObject(parsed)) return EMPTY_WALLET_SLOT;
  const { tutorialPlayed, worldLives, worldAt, worldSavedAt, levels, run } = readSave(
    JSON.stringify({ ...parsed, settings: {} }),
    'en',
    hiloCounts,
    ofrendaCounts,
    worlds,
    worldLevelIds,
  );
  return { tutorialPlayed, worldLives, worldAt, worldSavedAt, levels, run };
}

/**
 * GDD-TEC-10 ("Progress saves"): extracts the server-synced fields (`levels` and complete `worlds`) from a browser slot.
 * Placeholder: legacy browser saves with `worldLives[w]` and `worldAt[w]` but no `worldSavedAt[w]` send `savedAt: 0` so they survive
 * first sign-in into an empty server save and yield to any stamped run; incomplete world runs are omitted so `/api/v1/save` never rejects.
 */
export function slotToServerSave(
  slot: Pick<WalletSlot, 'levels' | 'worldLives' | 'worldAt' | 'worldSavedAt'>,
  shape: SaveShape,
): ServerSave {
  const levels: Record<string, LevelProgress> = {};
  for (const [id, p] of Object.entries(slot.levels)) {
    if (!Object.hasOwn(shape.levels, id)) continue;
    if (p.hilos.length !== shape.levels[id]) continue;
    if (p.bestSteps !== null && (!Number.isSafeInteger(p.bestSteps) || p.bestSteps < 1)) continue;
    levels[id] = p;
  }
  const worlds: Record<string, WalletWorldRun> = {};
  for (const [w, ids] of Object.entries(shape.worlds)) {
    const lives = Object.hasOwn(slot.worldLives, w) ? slot.worldLives[w] : undefined;
    const at = Object.hasOwn(slot.worldAt, w) ? slot.worldAt[w] : undefined;
    if (typeof lives !== 'number' || !Number.isInteger(lives) || lives < 0 || lives > LIVES_MAX) continue;
    if (typeof at !== 'string' || !ids.includes(at)) continue;
    const rawStamp = Object.hasOwn(slot.worldSavedAt, w) ? slot.worldSavedAt[w] : undefined;
    const savedAt = typeof rawStamp === 'number' && Number.isSafeInteger(rawStamp) && rawStamp >= 0 ? rawStamp : 0;
    worlds[w] = { lives, at, savedAt };
  }
  return { levels, worlds };
}

/** GDD-TEC-10: merges `incoming` into `base` (levels via `mergeLevels`, world runs by strictly newer `savedAt` so `base` wins ties). */
export function mergeServerSaves(base: ServerSave, incoming: ServerSave): ServerSave {
  const worlds: Record<string, WalletWorldRun> = { ...base.worlds };
  for (const [w, run] of Object.entries(incoming.worlds)) {
    const was = base.worlds[w];
    if (was === undefined || run.savedAt > was.savedAt) worlds[w] = run;
  }
  return { levels: mergeLevels(base.levels, incoming.levels), worlds };
}

/**
 * Applies a server save onto a local wallet slot: merges levels best-of-both, preserves local checkpoint `run`, lets server tie-breaking
 * win on equal `savedAt` while preserving newer in-flight local world runs (`curAt > run.savedAt`), and infers `tutorialPlayed: true`
 * when the merged wallet save holds any level or world progress so a new device launches into the wallet's progress (Open Question 53 (e) placeholder).
 */
export function applyServerSave(slot: WalletSlot, server: ServerSave): WalletSlot {
  const levels = mergeLevels(slot.levels, server.levels);
  const worldLives: Record<string, number> = { ...slot.worldLives };
  const worldAt: Record<string, string> = { ...slot.worldAt };
  const worldSavedAt: Record<string, number> = { ...slot.worldSavedAt };
  for (const [w, run] of Object.entries(server.worlds)) {
    const curAt = worldSavedAt[w];
    if (worldLives[w] === undefined || worldAt[w] === undefined || curAt === undefined || run.savedAt >= curAt) {
      worldLives[w] = run.lives;
      worldAt[w] = run.at;
      worldSavedAt[w] = run.savedAt;
    }
  }
  const tutorialPlayed = slot.tutorialPlayed || Object.keys(levels).length > 0 || Object.keys(worldAt).length > 0;
  return { tutorialPlayed, worldLives, worldAt, worldSavedAt, levels, run: slot.run };
}

/** Validates an untrusted JSON response from `POST /api/v1/save` strictly against `shape` (matching `server/saves.ts`). Never throws. */
export function readServerSaveResponse(body: unknown, shape: SaveShape): ServerSave | null {
  if (!isPlainObject(body)) return null;
  const rawLevels = body['levels'];
  const rawWorlds = body['worlds'];
  if (!isPlainObject(rawLevels) || !isPlainObject(rawWorlds)) return null;

  const levels: Record<string, LevelProgress> = {};
  for (const [id, entry] of Object.entries(rawLevels)) {
    if (!Object.hasOwn(shape.levels, id)) return null;
    if (!isPlainObject(entry) || Object.keys(entry).length !== 4) return null;
    const { hilos, medal, bestSteps, cleared } = entry;
    if (typeof hilos !== 'string' || hilos.length !== shape.levels[id] || !/^[01]*$/.test(hilos)) return null;
    if (medal !== null && medal !== 'bronze' && medal !== 'silver' && medal !== 'gold') return null;
    if (bestSteps !== null && (typeof bestSteps !== 'number' || !Number.isSafeInteger(bestSteps) || bestSteps < 1)) return null;
    if (typeof cleared !== 'boolean') return null;
    levels[id] = { hilos: Array.from(hilos, (c) => c === '1'), medal, bestSteps, cleared };
  }

  const worlds: Record<string, WalletWorldRun> = {};
  for (const [w, entry] of Object.entries(rawWorlds)) {
    if (!Object.hasOwn(shape.worlds, w)) return null;
    if (!isPlainObject(entry) || Object.keys(entry).length !== 3) return null;
    const { lives, at, savedAt } = entry;
    if (typeof lives !== 'number' || !Number.isInteger(lives) || lives < 0 || lives > LIVES_MAX) return null;
    if (typeof at !== 'string' || !shape.worlds[w]!.includes(at)) return null;
    if (typeof savedAt !== 'number' || !Number.isSafeInteger(savedAt) || savedAt < 0) return null;
    worlds[w] = { lives, at, savedAt };
  }

  return { levels, worlds };
}

/** Posts a `ServerSave` to `POST /api/v1/save` and validates the merged response. Never throws. */
export async function postWalletSave(
  fetchFn: SessionFetch,
  save: ServerSave,
  shape: SaveShape,
): Promise<{ ok: true; save: ServerSave } | { ok: false }> {
  try {
    const response = await fetchFn(SAVE_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ levels: levelsToJson(save.levels), worlds: save.worlds }),
    });
    if (response.status !== 200) return { ok: false };
    const body: unknown = await response.json();
    const parsed = readServerSaveResponse(body, shape);
    return parsed === null ? { ok: false } : { ok: true, save: parsed };
  } catch {
    return { ok: false };
  }
}

// Plain literal module state: zero top-level calls so the bundler drops this module when `CHAIN_FEATURES` is false (L-114).
let revision = 0;
let walletCache: Record<string, WalletSlot> = {};
let guestFallbackGetter: (() => WalletSlot | null) | null = null;

/** Monotonic counter bumped whenever a wallet sync writes a merged slot. */
export const walletSaveRevision = (): number => revision;

/** Registers a getter for in-visit guest progress (for when `localStorage` is refused). */
export function registerGuestFallback(getter: (() => WalletSlot | null) | null): void {
  guestFallbackGetter = getter;
}

/** Resets module cache and revision between unit tests. */
export function resetWalletSavesForTest(): void {
  revision = 0;
  walletCache = {};
  guestFallbackGetter = null;
}

function safeGetItem(storage: SaveStorage | null, key: string): string | null {
  if (storage === null) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

/** Reads `wallet`'s browser slot from the in-memory visit cache or `storage` (survives storage refusal). */
export function readWalletSlotCached(
  wallet: string,
  storage: SaveStorage | null,
  hiloCounts: Readonly<Record<string, number>>,
  ofrendaCounts: Readonly<Record<string, number>>,
  worlds: readonly number[],
  worldLevelIds: Readonly<Record<string, readonly string[]>>,
): WalletSlot {
  const addr = wallet.toLowerCase();
  if (Object.hasOwn(walletCache, addr)) return walletCache[addr]!;
  return readWalletSlot(safeGetItem(storage, walletSaveKey(addr)), hiloCounts, ofrendaCounts, worlds, worldLevelIds);
}

/** Writes `slot` to `wallet`'s own cache entry and `localStorage` slot only (never touches guest `SAVE_KEY`). */
export function saveWalletSlotLocal(wallet: string, slot: WalletSlot, storage: SaveStorage | null): void {
  const addr = wallet.toLowerCase();
  walletCache[addr] = slot;
  if (storage === null) return;
  try {
    storage.setItem(walletSaveKey(addr), walletSlotText(slot));
  } catch {
    // storage refused: per-wallet cache keeps the slot for this visit
  }
}

/**
 * GDD-PRG-02, GDD-TEC-10, GDD-CHAIN-02 (Open Question 53 (c), (e), (f)): on sign-in or boot session restore, merges the guest save
 * with `wallet`'s browser slot, posts to `/api/v1/save`, writes the merged result to `wallet`'s browser slot only (leaving guest
 * `SAVE_KEY` untouched), and bumps `walletSaveRevision`. Falls back to the local merge if the server is unreachable.
 */
export async function syncWalletOnAuth(deps: {
  wallet: string;
  fetchFn: SessionFetch;
  storage: SaveStorage | null;
  shape: SaveShape;
  ofrendas: Readonly<Record<string, number>>;
  worlds: readonly number[];
  guestOverride?: WalletSlot | null;
  isStillActive?: () => boolean;
}): Promise<WalletSlot | null> {
  const storedGuest = readSave(
    safeGetItem(deps.storage, SAVE_KEY),
    'en',
    deps.shape.levels,
    deps.ofrendas,
    deps.worlds,
    deps.shape.worlds,
  );
  const fallback = deps.guestOverride ?? guestFallbackGetter?.() ?? null;
  const guestSlot: WalletSlot = fallback
    ? {
        tutorialPlayed: storedGuest.tutorialPlayed || fallback.tutorialPlayed,
        worldLives: { ...storedGuest.worldLives, ...fallback.worldLives },
        worldAt: { ...storedGuest.worldAt, ...fallback.worldAt },
        worldSavedAt: { ...storedGuest.worldSavedAt, ...fallback.worldSavedAt },
        levels: mergeLevels(storedGuest.levels, fallback.levels),
        run: fallback.run ?? storedGuest.run,
      }
    : {
        tutorialPlayed: storedGuest.tutorialPlayed,
        worldLives: storedGuest.worldLives,
        worldAt: storedGuest.worldAt,
        worldSavedAt: storedGuest.worldSavedAt,
        levels: storedGuest.levels,
        run: storedGuest.run,
      };
  const walletSlot = readWalletSlotCached(
    deps.wallet,
    deps.storage,
    deps.shape.levels,
    deps.ofrendas,
    deps.worlds,
    deps.shape.worlds,
  );
  const localMerged = mergeServerSaves(slotToServerSave(walletSlot, deps.shape), slotToServerSave(guestSlot, deps.shape));
  const res = await postWalletSave(deps.fetchFn, localMerged, deps.shape);
  if (deps.isStillActive && !deps.isStillActive()) return null;
  const addr = deps.wallet.toLowerCase();
  const latest = Object.hasOwn(walletCache, addr) ? walletCache[addr]! : walletSlot;
  let next: WalletSlot = { ...latest, tutorialPlayed: latest.tutorialPlayed || guestSlot.tutorialPlayed };
  next = applyServerSave(next, localMerged);
  if (res.ok) next = applyServerSave(next, res.save);
  saveWalletSlotLocal(deps.wallet, next, deps.storage);
  revision++;
  return next;
}

/**
 * GDD-PRG-02, GDD-TEC-10, GDD-CHAIN-02 (Open Question 53 (f)): on in-session level clear or game over, posts ONLY `deps.slot`
 * (never merges the guest save), merges any server answer into the latest cached slot without clobbering newer in-flight local writes,
 * and drops stale responses if `isStillActive` is false (e.g. after sign-out).
 */
export async function syncWalletInSession(deps: {
  wallet: string;
  slot: WalletSlot;
  fetchFn: SessionFetch;
  storage: SaveStorage | null;
  shape: SaveShape;
  isStillActive?: () => boolean;
}): Promise<WalletSlot | null> {
  const res = await postWalletSave(deps.fetchFn, slotToServerSave(deps.slot, deps.shape), deps.shape);
  if (!res.ok || (deps.isStillActive && !deps.isStillActive())) return null;
  const addr = deps.wallet.toLowerCase();
  const latest = Object.hasOwn(walletCache, addr) ? walletCache[addr]! : deps.slot;
  const merged = applyServerSave(latest, res.save);
  saveWalletSlotLocal(deps.wallet, merged, deps.storage);
  revision++;
  return merged;
}
