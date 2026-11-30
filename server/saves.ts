// GDD-TEC-10 ("Progress saves"), Open Question 53 (c) and (e) as the user decided them: a wallet's server save is the best of every browser
// progress it was sent (per level the hilos, the best medal, the best time and cleared, as the game's own `mergeLevels` keeps them; per
// world the lives and the level reached of the run saved last, by the device's own stamp, which the server never takes later than its own
// time). Nothing is "used up": a first save is a merge into an empty one. Pure: the time is handed in, nothing here reads a store or a request.
// Placeholders (the main session's choice; no decision names them):
//   - the shape of what is sent and kept: per level `{ hilos: text of 0 and 1, medal, bestSteps, cleared }`, per world `{ lives, at, savedAt }`;
//   - a sent world's run stamped later than the server's time is left out of the merge, not refused: the server's own run of that world, if any, stays;
//   - of two runs of one world stamped the same, the kept one stays, so the order the syncs arrive in decides a tie (the merge of world runs is
//     not commutative there; the levels' merge is);
//   - the client is trusted for what it sends (GDD-TEC-10 "What the server trusts": in Phase 1 a campaign result is what the client reports; Open Question 54 (b) is open).
import { LIVES_MAX } from '../src/config/tuning';
import { SAVED_LEVELS, SAVED_WORLD_LEVELS } from '../src/levels/index';
import { mergeLevels, type LevelProgress } from '../src/sim/save';
import type { Medal } from '../src/sim/results';

/** One world's run in progress as the server keeps it: the lives, the level reached (one of that world's), and the device's time of its save, in ms. */
export interface WorldRun { readonly lives: number; readonly at: string; readonly savedAt: number }
export interface WalletSave { readonly levels: Readonly<Record<string, LevelProgress>>; readonly worlds: Readonly<Record<string, WorldRun>> }
/** What a save is read against: the hilo count of each saved level, by id, and the level ids of each saved world, by the world's number as text. */
export interface SaveShape { readonly levels: Readonly<Record<string, number>>; readonly worlds: Readonly<Record<string, readonly string[]>> }
export const GAME_SAVE: SaveShape = { levels: SAVED_LEVELS, worlds: SAVED_WORLD_LEVELS };
export const EMPTY_SAVE: WalletSave = { levels: {}, worlds: {} };
export type SaveRead = { readonly ok: true; readonly save: WalletSave } | { readonly ok: false; readonly reason: string };
/** Each refusal's reason, as the route answers it: a contract with the client, not words on screen. */
export const SAVE_REASON = {
  levels: 'levels is not an object',
  worlds: 'worlds is not an object',
  noLevel: 'a level the game does not save',
  level: "a level's progress does not read",
  noWorld: 'a world the game does not save',
  world: "a world's run does not read",
} as const;

// The same one-line check as `isRecord` in http/boundary.ts, kept here so this file stays free of http/.
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

type Part<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly reason: string };
const fail = (reason: string): { readonly ok: false; readonly reason: string } => ({ ok: false, reason });

/** One level's entry as sent, read against its hilo count; null: it does not read. An entry is exactly the four keys, so each is read below as present. */
function readLevel(entry: unknown, count: number): LevelProgress | null {
  if (!isRecord(entry) || Object.keys(entry).length !== 4) return null;
  const { hilos, medal, bestSteps, cleared } = entry;
  if (typeof hilos !== 'string' || hilos.length !== count || !/^[01]*$/.test(hilos)) return null;
  if (medal !== null && medal !== 'bronze' && medal !== 'silver' && medal !== 'gold') return null;
  // The `typeof` tests below narrow the type; `Number.isSafeInteger` and `Number.isInteger` are false for what is no number.
  if (bestSteps !== null && !(typeof bestSteps === 'number' && Number.isSafeInteger(bestSteps) && bestSteps >= 1)) return null;
  if (cleared !== true && cleared !== false) return null;
  return { hilos: hilos.split('').map((flag) => flag === '1'), medal, bestSteps, cleared };
}

/** One world's entry as sent, read against that world's level ids; null: it does not read. */
function readRun(entry: unknown, ids: readonly string[]): WorldRun | null {
  if (!isRecord(entry) || Object.keys(entry).length !== 3) return null;
  // As in `readLevel`, the `typeof` tests narrow the type: `Number.isInteger` and the others are false for what is no number, and `includes` for no text.
  const { lives, at, savedAt } = entry;
  if (typeof lives !== 'number' || !Number.isInteger(lives) || lives < 0 || lives > LIVES_MAX) return null;
  if (typeof at !== 'string' || !ids.includes(at)) return null;
  if (typeof savedAt !== 'number' || !Number.isSafeInteger(savedAt) || savedAt < 0) return null;
  return { lives, at, savedAt };
}

function readLevels(levels: Record<string, unknown>, shape: SaveShape): Part<Record<string, LevelProgress>> {
  const read: [string, LevelProgress][] = [];
  for (const [key, entry] of Object.entries(levels)) {
    // `hasOwn`, never `in`: a key such as 'toString' or '__proto__' is no level.
    const count = Object.hasOwn(shape.levels, key) ? shape.levels[key] : undefined;
    if (count === undefined) return fail(SAVE_REASON.noLevel);
    const progress = readLevel(entry, count);
    if (progress === null) return fail(SAVE_REASON.level);
    read.push([key, progress]);
  }
  return { ok: true, value: Object.fromEntries(read) };
}

function readWorlds(worlds: Record<string, unknown>, shape: SaveShape, now: number): Part<Record<string, WorldRun>> {
  const read: [string, WorldRun][] = [];
  for (const [key, entry] of Object.entries(worlds)) {
    const ids = Object.hasOwn(shape.worlds, key) ? shape.worlds[key] : undefined;
    if (ids === undefined) return fail(SAVE_REASON.noWorld);
    const run = readRun(entry, ids);
    if (run === null) return fail(SAVE_REASON.world);
    // Placeholder: a run stamped later than the server's time is left out, not refused.
    if (run.savedAt > now) continue;
    read.push([key, run]);
  }
  return { ok: true, value: Object.fromEntries(read) };
}

/**
 * What a client sent as its browser's progress, read against `shape`; `now` is the server's time, in ms. `levels` and `worlds` are
 * unknown (L-102): a level or a world the game does not save, or an entry that does not read, refuses the whole save, levels before worlds.
 */
export function readSent(levels: unknown, worlds: unknown, shape: SaveShape, now: number): SaveRead {
  if (!isRecord(levels)) return fail(SAVE_REASON.levels);
  if (!isRecord(worlds)) return fail(SAVE_REASON.worlds);
  const readLevelsPart = readLevels(levels, shape);
  if (!readLevelsPart.ok) return readLevelsPart;
  const readWorldsPart = readWorlds(worlds, shape, now);
  if (!readWorldsPart.ok) return readWorldsPart;
  return { ok: true, save: { levels: readLevelsPart.value, worlds: readWorldsPart.value } };
}

/** `sent` merged into `kept`: the levels as the game's `mergeLevels` does; of a world in both, the run stamped later (the kept one if the stamps are equal). */
export function mergeSaves(kept: WalletSave, sent: WalletSave): WalletSave {
  const worlds: Record<string, WorldRun> = { ...kept.worlds };
  for (const [key, run] of Object.entries(sent.worlds)) {
    const was = kept.worlds[key];
    if (was === undefined || run.savedAt > was.savedAt) worlds[key] = run;
  }
  return { levels: mergeLevels(kept.levels, sent.levels), worlds };
}

/** The save as JSON text: the shape `readSent` reads (hilos as a text of 0 and 1), as the route answers it and the store keeps it. */
export function saveJson(save: WalletSave): { levels: Record<string, { hilos: string; medal: Medal | null; bestSteps: number | null; cleared: boolean }>; worlds: Record<string, WorldRun> } {
  return {
    levels: Object.fromEntries(Object.entries(save.levels).map(([id, p]) => [id, { hilos: p.hilos.map((flag) => (flag ? '1' : '0')).join(''), medal: p.medal, bestSteps: p.bestSteps, cleared: p.cleared }])),
    worlds: { ...save.worlds },
  };
}

/** A stored row: read by `readSent` with no time bound; one that does not read throws (the route answers 500), with no client text in the error. */
export function readStored(text: string, shape: SaveShape): WalletSave {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('a stored save does not read');
  }
  if (!isRecord(parsed) || Object.keys(parsed).length !== 2) throw new Error('a stored save does not read');
  const read = readSent(parsed['levels'], parsed['worlds'], shape, Number.POSITIVE_INFINITY);
  if (!read.ok) throw new Error('a stored save does not read');
  return read.save;
}
