// GDD-CHAIN-02, GDD-TEC-10 ("Wallet sessions"): client-side wallet sign-in (SIWE), session restore on boot, sign-out, and the first-wave
// built-in dev fake wallet (Decided, user, 2026-12-01: "Single built-in dev fake wallet (signs real SIWE via viem; tests can swap accounts
// or simulate cancel/failure)"). Pure TypeScript, no Phaser, and zero top-level side effects so a production build with `PONCHO_CHAIN`
// unset drops this module and `viem` completely (GDD-CHAIN-01, L-114).
import { privateKeyToAccount } from 'viem/accounts';
import { createSiweMessage } from 'viem/siwe';

/** Game server session endpoints (GDD-CHAIN-01, Conflict C13 placeholder paths matching `server/http/routes-session.ts`). */
export const SESSION_PATH = '/api/v1/session';
// `sign-in/nonce` is in no text and no other marker, so `npm run switch:check` looks for it to see this module in a bundle (L-114).
export const NONCE_PATH = '/api/v1/sign-in/nonce';
export const SIGN_IN_PATH = '/api/v1/sign-in';
export const SIGN_OUT_PATH = '/api/v1/sign-out';
/** Base mainnet chain ID (matches `server/config.ts`, Conflict C13 placeholder). */
export const BASE_CHAIN_ID = 8453;
/** Placeholder default private key for the built-in first-wave dev fake wallet (GDD-CHAIN-02). */
export const DEV_WALLET_KEY = '0x1111111111111111111111111111111111111111111111111111111111111111' as const;

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

const isPlainObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export type WalletSession =
  | { readonly status: 'guest' }
  | { readonly status: 'signingIn' }
  | { readonly status: 'wallet'; readonly wallet: string };

export interface WalletSigner {
  readonly address: `0x${string}`;
  signMessage(message: string): Promise<string>;
}

export interface SignInSite {
  readonly domain: string;
  readonly uri: string;
}

export type SessionFetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Whether `value` is a 40-hex-character Ethereum address (`0x` + 40 hex digits). */
export const isWalletAddress = (value: unknown): value is string => typeof value === 'string' && ADDRESS_RE.test(value);

/** GDD-UI-06 (placeholder format: first 6 chars, …, last 4 chars): the wallet's short address on the player chip and player screen (`0x1234…abcd`). */
export const shortAddress = (address: string): string => `${address.slice(0, 6)}\u2026${address.slice(-4)}`;

/** Creates the built-in dev fake wallet lazily inside the function (zero top-level calls, L-114). */
export function createFakeWallet(privateKey: `0x${string}` = DEV_WALLET_KEY): WalletSigner {
  const account = privateKeyToAccount(privateKey);
  return { address: account.address, signMessage: (message) => account.signMessage({ message }) };
}

/** Reads the active wallet session from `GET /api/v1/session`. Never throws. */
export async function readWalletSession(fetchFn: SessionFetch): Promise<{ ok: true; wallet: string | null } | { ok: false }> {
  try {
    const response = await fetchFn(SESSION_PATH);
    if (response.status !== 200) return { ok: false };
    const body: unknown = await response.json();
    if (!isPlainObject(body)) return { ok: false };
    if (body['wallet'] === null) return { ok: true, wallet: null };
    if (isWalletAddress(body['wallet'])) return { ok: true, wallet: body['wallet'].toLowerCase() };
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

/** Runs the full SIWE sign-in flow: nonce -> SIWE message -> sign -> verify. Never throws. */
export async function signInWallet(deps: {
  fetchFn: SessionFetch;
  signer: WalletSigner;
  site: SignInSite;
  now?: () => number;
}): Promise<{ ok: true; wallet: string } | { ok: false }> {
  try {
    const nonceResponse = await deps.fetchFn(NONCE_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    if (nonceResponse.status !== 200) return { ok: false };
    const nonceBody: unknown = await nonceResponse.json();
    if (!isPlainObject(nonceBody)) return { ok: false };
    const nonce = nonceBody['nonce'];
    // Non-empty (>= 8 alphanumeric) nonce is enforced by viem's createSiweMessage inside this try/catch (L-025).
    if (typeof nonce !== 'string') return { ok: false };

    const message = createSiweMessage({
      address: deps.signer.address,
      domain: deps.site.domain,
      uri: deps.site.uri,
      chainId: BASE_CHAIN_ID,
      nonce,
      version: '1',
      issuedAt: new Date((deps.now ?? Date.now)()),
    });
    const signature = await deps.signer.signMessage(message);

    const signInResponse = await deps.fetchFn(SIGN_IN_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message, signature }),
    });
    if (signInResponse.status !== 200) return { ok: false };
    const signInBody: unknown = await signInResponse.json();
    if (!isPlainObject(signInBody) || !isWalletAddress(signInBody['wallet'])) return { ok: false };
    return { ok: true, wallet: signInBody['wallet'].toLowerCase() };
  } catch {
    return { ok: false };
  }
}

/** Signs out via `POST /api/v1/sign-out`. Never throws. */
export async function signOutWallet(fetchFn: SessionFetch): Promise<boolean> {
  try {
    const response = await fetchFn(SIGN_OUT_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    return response.status === 200;
  } catch {
    return false;
  }
}

let current: WalletSession = { status: 'guest' };
let epoch = 0;
let signOutToken: number | null = null;
let signerOverride: WalletSigner | null = null;

/** The current wallet session state for `PlayerView` and `PlayScene`. */
export const walletSession = (): WalletSession => current;

/** Current auth epoch counter so in-session async work can detect sign-out or superseding auth transitions. */
export const walletEpoch = (): number => epoch;

/** Dev/test hook to swap accounts, simulate cancel/failure, or reset to the default dev fake wallet (`null`). */
export function setWalletSigner(signer: WalletSigner | `0x${string}` | null): void {
  if (signer === null) signerOverride = null;
  else if (typeof signer === 'string') signerOverride = createFakeWallet(signer);
  else signerOverride = signer;
}

/** Resets module singleton state between unit tests. */
export function resetWalletForTest(): void {
  current = { status: 'guest' };
  epoch++;
  signOutToken = null;
  signerOverride = null;
}

/** Restores a returning player's session on boot with no prompt (GDD-CHAIN-02). Stale answers never overwrite newer actions. */
export async function loadWalletSession(
  fetchFn: SessionFetch = (url, init) => fetch(url, init),
  onRestore?: (wallet: string, fetchFn: SessionFetch, isStillActive: () => boolean) => Promise<void>,
): Promise<void> {
  const token = ++epoch;
  const read = await readWalletSession(fetchFn);
  if (token !== epoch) return;
  if (read.ok && read.wallet !== null) {
    if (onRestore) {
      try {
        await onRestore(read.wallet, fetchFn, () => token === epoch);
      } catch {
        // sync error must not block session restore
      }
    }
    if (token !== epoch) return;
    current = { status: 'wallet', wallet: read.wallet };
  } else {
    current = { status: 'guest' };
  }
}

/**
 * Starts SIWE sign-in from guest state. Sets `signingIn` synchronously before the first `await` so the same frame's `drawTitle()` renders
 * it immediately (L-033). Cancel or failure returns cleanly to `guest` with no error (GDD-CHAIN-02).
 */
export async function startWalletSignIn(deps: {
  site: SignInSite;
  fetchFn?: SessionFetch;
  signer?: WalletSigner;
  now?: () => number;
  onSignedIn?: (wallet: string, fetchFn: SessionFetch, isStillActive: () => boolean) => Promise<void>;
}): Promise<void> {
  if (current.status !== 'guest') return;
  const token = ++epoch;
  current = { status: 'signingIn' };
  const fetchFn = deps.fetchFn ?? ((url, init) => fetch(url, init));
  const signer = deps.signer ?? signerOverride ?? createFakeWallet();
  const result = await signInWallet({ fetchFn, signer, site: deps.site, ...(deps.now ? { now: deps.now } : {}) });
  if (token !== epoch) return;
  if (result.ok) {
    if (deps.onSignedIn) {
      try {
        await deps.onSignedIn(result.wallet, fetchFn, () => token === epoch);
      } catch {
        // sync error must not wedge signingIn
      }
    }
    if (token !== epoch) return;
    current = { status: 'wallet', wallet: result.wallet };
  } else {
    current = { status: 'guest' };
  }
}

/**
 * Signs out from wallet state, waiting for `POST /api/v1/sign-out` (and its cookie clear) before becoming `guest` so a reload right
 * after cannot race the server (L-105). Still leaves `guest` if the server dropped mid-visit. In-flight deduplication tracks the current
 * epoch token so a superseding session restore never wedges future sign-outs.
 */
export async function startWalletSignOut(fetchFn: SessionFetch = (url, init) => fetch(url, init)): Promise<void> {
  if (current.status !== 'wallet' || signOutToken === epoch) return;
  const token = ++epoch;
  signOutToken = token;
  try {
    await signOutWallet(fetchFn);
  } finally {
    if (token === epoch) {
      current = { status: 'guest' };
    }
  }
}
