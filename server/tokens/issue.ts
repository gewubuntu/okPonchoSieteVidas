// GDD-TEC-10, "Start tokens": the server issues one only if the player has a ledger life left, and takes that life as it issues the token
// (which life: GDD-LIFE-06, "Order"). A token starts one attempt and is refused a second time.
// Not built, each undecided: a guest's token (Open Question 53 (a)), a league token (Open Question 57). A token asked for and never started
// keeps its life, and while it can still be started it is handed back (the user's answer to Open Question 52 (f), at `issueStart`).
// The player is the wallet as given: the routes take it from the session (server/http/routes-tokens.ts).
import type { KeyObject } from 'node:crypto';
import { canonicalToken, isTokenId, normalAddress, type ChainSource } from '../chain/chain';
import { activationOf } from '../chain/listener';
import type { ServerConfig } from '../config';
import { EMPTY_WALLET, freeLeft, ledgerDay, nextResetMs, takeLife, type PalLedger, type WalletLedger } from '../ledger';
import { seasonAt } from '../season';
import type { Store } from '../store/store';
import { readToken, signToken, type Hero, type StartToken } from './token';

export interface TokenDeps {
  readonly store: Store;
  readonly chain: ChainSource;
  readonly config: ServerConfig;
  readonly privateKey: KeyObject;
  readonly sim: string; // the simulation version (GDD-TEC-09)
  readonly random: (bytes: number) => Buffer;
}
export type Issued =
  | { readonly ok: true; readonly token: string; readonly payload: StartToken }
  | { readonly ok: false; readonly reason: string; readonly resetAt?: number };
export type Started = { readonly ok: true; readonly payload: StartToken } | { readonly ok: false; readonly reason: string };

/** What the store keeps of each token issued, by the token's ID: its text and payload too, so the same token can be handed back. */
interface TokenRow {
  status: 'issued' | 'started';
  readonly player: string;
  readonly world: number;
  readonly hero: Hero;
  readonly startBy: number;
  continuedBy: string | null;
  readonly text: string;
  readonly payload: StartToken;
}
/**
 * Each wallet's running attempt, by its lowercased address. The user's decision (2026-11-29, "Server finds it"): "The server keeps one
 * small row per wallet pointing at its running attempt." `pending[slot]`: the ID of the wallet's last start token issued for that slot (never a next world's token), read
 * only while that token is not started; `started[world]`: the ID of its last started token of that world. Placeholder (Open Question
 * 54 (d)): what is kept grows by this row and by each token's text and payload.
 */
interface AttemptRow { readonly pending: Record<string, string>; readonly started: Record<string, string> }

const refuse = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });
const rowOf = (store: Store, id: string): TokenRow | null => {
  const text = store.get('token', id);
  return text === undefined ? null : JSON.parse(text);
};
/** A missing row reads as both empty. */
const attemptOf = (store: Store, player: string): AttemptRow => {
  const text = store.get('attempt', player);
  return text === undefined ? { pending: {}, started: {} } : JSON.parse(text);
};
/** A world and a hero: `<world>|poncho`, or `<world>|pal:<canonical token ID>`. A Pal's slot holds no season. */
const slotOf = (world: number, hero: Hero): string => `${world}|${hero.kind === 'pal' ? `pal:${hero.tokenId}` : 'poncho'}`;
const seasonOf = (hero: Hero): number | null => (hero.kind === 'pal' ? hero.season : null);
/** The token as it was issued, handed back. */
const handBack = (row: TokenRow): Issued => ({ ok: true, token: row.text, payload: row.payload });
/** A whole number a client sent; anything else, of any type, is not. */
const isWhole = (value: unknown): value is number => Number.isSafeInteger(value);

/** Placeholder: 16 random bytes as 32 lowercase hex digits for the ID, a random unsigned 32-bit whole number for the seed (nothing in the simulation reads it yet, GDD-TEC-09). */
function build(deps: TokenDeps, store: Store, nowMs: number, startWithin: number, fields: Pick<StartToken, 'player' | 'hero' | 'world' | 'cost' | 'after'>): Issued {
  const payload: StartToken = {
    v: 1,
    id: deps.random(16).toString('hex'),
    ...fields,
    seed: deps.random(4).readUInt32BE(0),
    sim: deps.sim,
    // GDD-TEC-10: the time of issue is the server's and is never read by the simulation.
    issuedAt: nowMs,
    // Placeholder (Open Question 54 (e)): START_TOKEN.startWithin is in seconds, and starting is allowed while now <= startBy.
    startBy: nowMs + startWithin * 1000,
  };
  if (store.get('token', payload.id) !== undefined) throw new Error('a token with this ID exists already');
  const token = signToken(payload, deps.privateKey);
  const row: TokenRow = { status: 'issued', player: payload.player, world: payload.world, hero: payload.hero, startBy: payload.startBy, continuedBy: null, text: token, payload };
  store.put('token', payload.id, JSON.stringify(row));
  // Only a start token is kept as pending: a next world's token is found through the token before it (`continuedBy`), and written here
  // it would take the place of a start token not yet started, whose wallet would then pay a second life (found by phase D3's probes).
  if (payload.after === null) {
    const attempt = attemptOf(store, payload.player);
    attempt.pending[slotOf(payload.world, payload.hero)] = payload.id;
    store.put('attempt', payload.player, JSON.stringify(attempt));
  }
  return { ok: true, token, payload };
}

function startWithinOf(config: ServerConfig): number {
  const { startWithin } = config.START_TOKEN;
  if (startWithin === null) throw new Error('START_TOKEN.startWithin is not set');
  return startWithin;
}

/** A token for the first world of a run of seven, or for any world a player starts afresh; it takes a ledger life. */
export async function issueStart(
  deps: TokenDeps,
  request: { player: string; hero: { kind: 'poncho' } | { kind: 'pal'; tokenId: string }; world: number },
  nowMs: number,
): Promise<Issued> {
  const { store, chain, config } = deps;
  const startWithin = startWithinOf(config);
  const player = normalAddress(request.player);
  if (player === null) return refuse('player is not an address');
  // GDD-LIFE-06: a run of seven in one of the seven worlds; the tutorial, world 0, never needs a token.
  const { world } = request;
  if (!Number.isSafeInteger(world) || world < 1 || world > 7) return refuse('world is not one of the seven');
  let hero: Hero = { kind: 'poncho' };
  let palId = '';
  if (request.hero.kind === 'pal') {
    if (!isTokenId(request.hero.tokenId)) return refuse('tokenId is not a token ID');
    palId = canonicalToken(request.hero.tokenId);
    // GDD-CHAIN-04: that the wallet owns the Pal is checked as the start token is issued. Decided (user, 2026-11-26, Open Question 54 (c)):
    // the owner is read from the collection as a token is asked for, its transfers are not followed, and a Pal counts only for the wallet that holds it.
    const owner = await chain.ownerOf(palId);
    if (normalAddress(owner ?? '') !== player) return refuse('the Pal is not this wallet\'s');
    // Only a Pal needs the season: a Poncho token is issued with SEASON.firstStartUtc unset.
    const { firstStartUtc, months } = config.SEASON;
    if (firstStartUtc === null) throw new Error('SEASON.firstStartUtc is not set');
    const season = seasonAt(nowMs, firstStartUtc, months);
    if (season === null) return refuse('no season is running');
    hero = { kind: 'pal', tokenId: palId, season };
  }
  return store.transaction((): Issued => {
    // GDD-CHAIN-04: that the Pal is activated for the running season is checked as the start token is issued.
    // An activation follows the Pal to a new owner within its season, so it is read for the token, whoever activated it (Decided, user, 2026-11-26, Open Question 55 (b)).
    if (hero.kind === 'pal' && activationOf(store, palId, hero.season) === null) return refuse('the Pal is not activated this season');
    // The user's decision (2026-11-29, Open Question 52 (f), "Hand back the same token"): "While a wallet holds an unstarted, unexpired
    // token for that world and hero, asking again returns that same token and takes no second life. A lost answer costs nothing; a token
    // left to expire (10 minutes on the mock) still costs its life." Placeholders, not asked of the user: a Pal's token of a season that has
    // ended since is not handed back, and the Pal's owner and activation are checked first, so a wallet its Pal has left is refused.
    const pendingId = attemptOf(store, player).pending[slotOf(world, hero)];
    const pending = pendingId === undefined ? null : rowOf(store, pendingId);
    if (pending !== null && pending.status === 'issued' && nowMs <= pending.startBy && seasonOf(pending.hero) === seasonOf(hero)) return handBack(pending);
    const walletRow = store.get('wallet', player);
    const wallet: WalletLedger = walletRow === undefined ? EMPTY_WALLET : JSON.parse(walletRow);
    let pal: PalLedger | null = null;
    if (hero.kind === 'pal') {
      const palRow = store.get('pal', palId);
      pal = palRow === undefined ? { day: 0, used: 0 } : JSON.parse(palRow);
    }
    const took = takeLife(wallet, pal, nowMs, config.LEDGER);
    if (!took.ok) return { ok: false, reason: 'no ledger life left', resetAt: took.resetAt };
    store.put('wallet', player, JSON.stringify(took.wallet));
    if (took.pal !== null) store.put('pal', palId, JSON.stringify(took.pal));
    return build(deps, store, nowMs, startWithin, { player, hero, world, cost: took.took, after: null });
  });
}

/**
 * GDD-TEC-10, GDD-LIFE-06: a run that clears its world goes on into the next world under a token issued at no cost, whatever the ledger holds.
 * The client is trusted for the clear (Phase 1, "What the server trusts"). GDD-CHAIN-04: an attempt under way keeps its Pal to its end,
 * across a sale or the season's turn too, so the hero is copied and neither the Pal nor the ledger is read. Placeholder: that is GDD-CHAIN-04's recommended
 * reading while Open Question 55 (c) is open; the other checks again at every level started.
 */
export function issueContinue(deps: TokenDeps, request: { player: string; world: unknown }, nowMs: number): Issued {
  const { store } = deps;
  const startWithin = startWithinOf(deps.config);
  const player = normalAddress(request.player);
  if (player === null) return refuse('player is not an address');
  // `world` is the world the run cleared, as the client says it.
  const { world } = request;
  if (!isWhole(world) || world < 1) return refuse('world is not one of the seven');
  if (world > 6) return refuse('no world after it');
  return store.transaction((): Issued => {
    // The user's decision (2026-11-29, "Server finds it"): "The game only says which world it cleared; the server looks up that wallet's
    // started, not yet continued token for it. Works across browsers and after cleared storage."
    const beforeId = attemptOf(store, player).started[String(world)];
    const before = beforeId === undefined ? null : rowOf(store, beforeId);
    if (before === null) return refuse('no started token for that world');
    // `started` names only a token startAttempt started, of this wallet and of this world, so its status, its player and its world need no check (L-025).
    const next = before.continuedBy === null ? null : rowOf(store, before.continuedBy);
    if (next !== null) {
      if (next.status === 'started') return refuse('already continued');
      // Placeholder: the user's rule for a token never started (Open Question 52 (f)) carried to the no-cost token: handed back while it can start.
      if (nowMs <= next.startBy) return handBack(next);
      // Placeholder: one that ran out unstarted cost nothing, and the run must not lose its next world to a lost answer, so a new one takes its place.
      // Its row goes, so a clock set back cannot leave two tokens to start for one cleared world (found by phase D3's probes).
      store.delete('token', next.payload.id);
    }
    const issued = build(deps, store, nowMs, startWithin, { player, hero: before.hero, world: world + 1, cost: 'none', after: before.payload.id });
    if (issued.ok) store.put('token', before.payload.id, JSON.stringify({ ...before, continuedBy: issued.payload.id }));
    return issued;
  });
}

/**
 * Starts the attempt a token is for, once: a token is refused a second time, and after START_TOKEN.startWithin has passed. `text` is what
 * a client sent; `player` is the wallet starting it, lowercased as `sessionOf` gives it, and only the token's own wallet starts it.
 */
export function startAttempt(store: Store, publicKey: KeyObject, text: unknown, nowMs: number, player: string): Started {
  if (typeof text !== 'string') return refuse('not a token');
  const payload = readToken(text, publicKey);
  if (payload === null) return refuse('not a token');
  return store.transaction((): Started => {
    const row = rowOf(store, payload.id);
    if (row === null) return refuse('no such token');
    if (row.player !== player) return refuse('not this wallet\'s token');
    if (row.status === 'started') return refuse('already started');
    if (nowMs > row.startBy) return refuse('expired');
    store.put('token', payload.id, JSON.stringify({ ...row, status: 'started' }));
    // The token stays in `pending` until its slot's next one: the hand-back's status check passes over a started token, so taking it out
    // here changed nothing (L-025).
    const attempt = attemptOf(store, row.player);
    attempt.started[String(row.world)] = payload.id;
    store.put('attempt', row.player, JSON.stringify(attempt));
    return { ok: true, payload };
  });
}

/**
 * GDD-LIFE-06, GDD-UI-06: the wallet's own free lives left today, its bought lives and the time of the next reset. `player` is lowercased,
 * as `sessionOf` gives it. A Pal's count is not served: hero select is outside the first wave.
 */
export function livesOf(store: Store, config: ServerConfig, player: string, nowMs: number): { free: number; bought: number; resetAt: number } {
  const { freePerDay, resetUtc } = config.LEDGER;
  const text = store.get('wallet', player);
  const wallet: WalletLedger = text === undefined ? EMPTY_WALLET : JSON.parse(text);
  return { free: freeLeft(wallet, ledgerDay(nowMs, resetUtc), freePerDay), bought: wallet.bought, resetAt: nextResetMs(nowMs, resetUtc) };
}
