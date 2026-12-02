import { afterEach, describe, expect, it, vi } from 'vitest';
import { isHex, recoverMessageAddress } from 'viem';
import { createSiweMessage, parseSiweMessage } from 'viem/siwe';
import {
  BASE_CHAIN_ID,
  createFakeWallet,
  DEV_WALLET_KEY,
  isWalletAddress,
  loadWalletSession,
  NONCE_PATH,
  readWalletSession,
  resetWalletForTest,
  SESSION_PATH,
  setWalletSigner,
  shortAddress,
  SIGN_IN_PATH,
  SIGN_OUT_PATH,
  signInWallet,
  signOutWallet,
  startWalletSignIn,
  startWalletSignOut,
  walletEpoch,
  walletSession,
  type SessionFetch,
  type WalletSigner,
} from './wallet';

const SECOND_KEY = `0x${'22'.repeat(32)}` as const;
const DEV_ADDRESS_CHECKSUM = '0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A';
const DEV_ADDRESS = DEV_ADDRESS_CHECKSUM.toLowerCase();
const SECOND_ADDRESS_CHECKSUM = '0x1563915e194D8CfBA1943570603F7606A3115508';
const SECOND_ADDRESS = SECOND_ADDRESS_CHECKSUM.toLowerCase();
const SITE = { domain: 'poncho.example', uri: 'https://poncho.example' } as const;
const FIXED_NOW = 1_700_000_000_000;

const jsonResponse = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const okNonce = () => jsonResponse(200, { nonce: 'abcdef0123456789' });

const afterNonce = (respond: () => Promise<Response>): SessionFetch => async (url) => (url === NONCE_PATH ? okNonce() : respond());

function parseBody(init?: RequestInit): { message: string; signature: `0x${string}` } {
  const raw = typeof init?.body === 'string' ? init.body : '';
  const data: unknown = JSON.parse(raw);
  if (typeof data !== 'object' || data === null) throw new Error('expected JSON object body');
  const rawMessage = 'message' in data ? data.message : undefined;
  const rawSignature = 'signature' in data ? data.signature : undefined;
  const message = typeof rawMessage === 'string' ? rawMessage : '';
  const signature: `0x${string}` = typeof rawSignature === 'string' && isHex(rawSignature) ? rawSignature : '0x';
  return { message, signature };
}

const echoFetch: SessionFetch = async (url, init) => {
  if (url === NONCE_PATH) return okNonce();
  const { message } = parseBody(init);
  return jsonResponse(200, { wallet: parseSiweMessage(message).address });
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(() => {
  resetWalletForTest();
});

describe('GDD-CHAIN-02 wallet sign-in and session', () => {
  it('GDD-CHAIN-02 validates 40-hex-char wallet addresses', () => {
    expect(isWalletAddress(`0x${'a'.repeat(40)}`)).toBe(true);
    expect(isWalletAddress(`0x${'A'.repeat(40)}`)).toBe(true);
    expect(isWalletAddress(DEV_ADDRESS_CHECKSUM)).toBe(true);
    expect(isWalletAddress(`0x${'a'.repeat(39)}`)).toBe(false);
    expect(isWalletAddress(`0x${'a'.repeat(41)}`)).toBe(false);
    expect(isWalletAddress('')).toBe(false);
    expect(isWalletAddress(` 0x${'a'.repeat(40)}`)).toBe(false);
    expect(isWalletAddress(`0x${'a'.repeat(40)} `)).toBe(false);
    expect(isWalletAddress(`0x${'g'.repeat(40)}`)).toBe(false);
    expect(isWalletAddress(null)).toBe(false);
    expect(isWalletAddress(undefined)).toBe(false);
    expect(isWalletAddress(42)).toBe(false);
    expect(isWalletAddress({})).toBe(false);
    expect(isWalletAddress({ toString: () => `0x${'a'.repeat(40)}` })).toBe(false);
  });

  it('GDD-UI-06 formats a short wallet address', () => {
    expect(shortAddress(DEV_ADDRESS)).toBe('0x19e7\u2026ff2a');
    expect(shortAddress(SECOND_ADDRESS)).toBe('0x1563\u20265508');
  });

  it('GDD-CHAIN-02 reads wallet session or guest or failure', async () => {
    const calls: string[] = [];
    const okGuest = await readWalletSession(async (url) => {
      calls.push(url);
      return jsonResponse(200, { wallet: null });
    });
    expect(calls).toEqual([SESSION_PATH]);
    expect(okGuest).toEqual({ ok: true, wallet: null });

    const okWallet = await readWalletSession(async () => jsonResponse(200, { wallet: DEV_ADDRESS_CHECKSUM }));
    expect(okWallet).toEqual({ ok: true, wallet: DEV_ADDRESS });

    expect(await readWalletSession(async () => jsonResponse(500, { wallet: null }))).toEqual({ ok: false });
    expect(await readWalletSession(async () => jsonResponse(500, { wallet: DEV_ADDRESS }))).toEqual({ ok: false });
    expect(await readWalletSession(async () => new Response('not json', { status: 200 }))).toEqual({ ok: false });
    expect(await readWalletSession(async () => jsonResponse(200, null))).toEqual({ ok: false });
    expect(await readWalletSession(async () => jsonResponse(200, []))).toEqual({ ok: false });
    expect(await readWalletSession(async () => jsonResponse(200, { wallet: 'not-an-address' }))).toEqual({ ok: false });
    expect(await readWalletSession(async () => jsonResponse(200, { wallet: 123 }))).toEqual({ ok: false });
    expect(await readWalletSession(async () => jsonResponse(200, {}))).toEqual({ ok: false });
    expect(
      await readWalletSession(async () => {
        throw new Error('network down');
      }),
    ).toEqual({ ok: false });
  });

  it('GDD-CHAIN-02 signs a real SIWE message accepted by the server', async () => {
    const signer = createFakeWallet(DEV_WALLET_KEY);
    expect(signer.address).toBe(DEV_ADDRESS_CHECKSUM);
    expect(createFakeWallet().address).toBe(DEV_ADDRESS_CHECKSUM);
    expect(createFakeWallet(SECOND_KEY).address).toBe(SECOND_ADDRESS_CHECKSUM);

    const seen: { url: string; method?: string; contentType?: string; body?: string }[] = [];
    const nonce = '0123456789abcdef0123456789abcdef';
    const fetchFn: SessionFetch = async (url, init) => {
      const headers = new Headers(init?.headers);
      seen.push({
        url,
        ...(init?.method !== undefined ? { method: init.method } : {}),
        ...(headers.get('content-type') !== null ? { contentType: headers.get('content-type')! } : {}),
        ...(typeof init?.body === 'string' ? { body: init.body } : {}),
      });
      if (url === NONCE_PATH) return jsonResponse(200, { nonce });
      if (url === SIGN_IN_PATH) {
        const payload = parseBody(init);
        const parsed = parseSiweMessage(payload.message);
        if (parsed.chainId !== BASE_CHAIN_ID) return jsonResponse(403, { error: 'not on Base' });
        expect(parsed.domain).toBe(SITE.domain);
        expect(parsed.uri).toBe(SITE.uri);
        expect(parsed.nonce).toBe(nonce);
        expect(parsed.version).toBe('1');
        expect(parsed.address).toBe(DEV_ADDRESS_CHECKSUM);
        expect(parsed.issuedAt?.getTime()).toBe(FIXED_NOW);
        expect(
          createSiweMessage({
            ...parsed,
            address: parsed.address!,
            chainId: parsed.chainId,
            domain: parsed.domain!,
            nonce: parsed.nonce!,
            uri: parsed.uri!,
            version: '1',
          }),
        ).toBe(payload.message);
        const recovered = await recoverMessageAddress({ message: payload.message, signature: payload.signature });
        expect(recovered).toBe(DEV_ADDRESS_CHECKSUM);
        return jsonResponse(200, { wallet: DEV_ADDRESS_CHECKSUM });
      }
      return jsonResponse(404, {});
    };

    const signed = await signInWallet({ fetchFn, signer, site: SITE, now: () => FIXED_NOW });
    expect(signed).toEqual({ ok: true, wallet: DEV_ADDRESS });
    expect(seen).toEqual([
      { url: NONCE_PATH, method: 'POST', contentType: 'application/json', body: '{}' },
      { url: SIGN_IN_PATH, method: 'POST', contentType: 'application/json', body: seen[1]!.body },
    ]);
  });

  it('GDD-CHAIN-02 returns failure when nonce or sign-in fails', async () => {
    const signer = createFakeWallet();

    // Nonce failures
    expect(
      await signInWallet({
        fetchFn: async () => {
          throw new Error('offline');
        },
        signer,
        site: SITE,
      }),
    ).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: async () => jsonResponse(500, { nonce: 'abcdef0123456789' }), signer, site: SITE })).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: async () => new Response('bad', { status: 200 }), signer, site: SITE })).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: async () => jsonResponse(200, null), signer, site: SITE })).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: async () => jsonResponse(200, []), signer, site: SITE })).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: async () => jsonResponse(200, { nonce: 123 }), signer, site: SITE })).toEqual({ ok: false });
    // 8-digit numeric nonce would pass viem's createSiweMessage if typeof nonce !== 'string' were missing.
    expect(await signInWallet({ fetchFn: afterNonce(async () => jsonResponse(200, { wallet: DEV_ADDRESS })), signer, site: SITE })).toEqual({ ok: true, wallet: DEV_ADDRESS });
    expect(
      await signInWallet({
        fetchFn: async (url) => (url === NONCE_PATH ? jsonResponse(200, { nonce: 12345678 }) : jsonResponse(200, { wallet: DEV_ADDRESS })),
        signer,
        site: SITE,
      }),
    ).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: async () => jsonResponse(200, { nonce: '' }), signer, site: SITE })).toEqual({ ok: false });

    // Signer cancels / throws
    const cancelling: WalletSigner = {
      address: signer.address,
      signMessage: async () => {
        throw new Error('User rejected');
      },
    };
    expect(await signInWallet({ fetchFn: async () => okNonce(), signer: cancelling, site: SITE })).toEqual({ ok: false });

    // Sign-in POST failures
    expect(
      await signInWallet({
        fetchFn: afterNonce(async () => {
          throw new Error('reset');
        }),
        signer,
        site: SITE,
      }),
    ).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: afterNonce(async () => jsonResponse(403, { wallet: DEV_ADDRESS })), signer, site: SITE })).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: afterNonce(async () => new Response('bad', { status: 200 })), signer, site: SITE })).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: afterNonce(async () => jsonResponse(200, null)), signer, site: SITE })).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: afterNonce(async () => jsonResponse(200, [])), signer, site: SITE })).toEqual({ ok: false });
    expect(await signInWallet({ fetchFn: afterNonce(async () => jsonResponse(200, { wallet: 'bad' })), signer, site: SITE })).toEqual({ ok: false });
  });

  it('GDD-CHAIN-02 signs out via POST /api/v1/sign-out', async () => {
    let sent: { url: string; method?: string; contentType?: string; body?: string } | null = null;
    const ok = await signOutWallet(async (url, init) => {
      const headers = new Headers(init?.headers);
      sent = {
        url,
        ...(init?.method !== undefined ? { method: init.method } : {}),
        ...(headers.get('content-type') !== null ? { contentType: headers.get('content-type')! } : {}),
        ...(typeof init?.body === 'string' ? { body: init.body } : {}),
      };
      return jsonResponse(200, {});
    });
    expect(ok).toBe(true);
    expect(sent).toEqual({ url: SIGN_OUT_PATH, method: 'POST', contentType: 'application/json', body: '{}' });
    expect(await signOutWallet(async () => jsonResponse(500, {}))).toBe(false);
    expect(
      await signOutWallet(async () => {
        throw new Error('offline');
      }),
    ).toBe(false);
  });

  it('GDD-CHAIN-02 stale boot session restore does not overwrite active sign-in', async () => {
    const bootRes = deferred<Response>();
    const signInRes = deferred<Response>();
    const bootDone = loadWalletSession(() => bootRes.promise);

    const signInDone = startWalletSignIn({
      site: SITE,
      fetchFn: async (url) => (url === NONCE_PATH ? okNonce() : signInRes.promise),
    });
    expect(walletSession()).toEqual({ status: 'signingIn' });

    // Stale boot restore resolves after sign-in began: must not clobber signingIn.
    bootRes.resolve(jsonResponse(200, { wallet: null }));
    await bootDone;
    expect(walletSession()).toEqual({ status: 'signingIn' });

    signInRes.resolve(jsonResponse(200, { wallet: DEV_ADDRESS }));
    await signInDone;
    expect(walletSession()).toEqual({ status: 'wallet', wallet: DEV_ADDRESS });
  });

  it('GDD-CHAIN-02 ignores a second sign-in while signing in', async () => {
    const nonceRes = deferred<Response>();
    let calls = 0;
    const fetchFn: SessionFetch = async (url) => {
      calls++;
      if (url === NONCE_PATH) return nonceRes.promise;
      return jsonResponse(200, { wallet: DEV_ADDRESS });
    };

    const first = startWalletSignIn({ fetchFn, site: SITE });
    expect(walletSession()).toEqual({ status: 'signingIn' });
    await startWalletSignIn({ fetchFn, site: SITE });
    expect(calls).toBe(1);

    nonceRes.resolve(okNonce());
    await first;
    expect(walletSession()).toEqual({ status: 'wallet', wallet: DEV_ADDRESS });
    expect(calls).toBe(2);

    // Also ignored when already signed in.
    await startWalletSignIn({ fetchFn, site: SITE });
    expect(calls).toBe(2);
  });

  it('GDD-CHAIN-02 waits for sign-out response before leaving wallet state', async () => {
    let guestCalls = 0;
    // Sign-out from fresh guest state does nothing.
    await startWalletSignOut(async () => {
      guestCalls++;
      return jsonResponse(200, {});
    });
    expect(guestCalls).toBe(0);

    await loadWalletSession(async () => jsonResponse(200, { wallet: DEV_ADDRESS }));
    expect(walletSession()).toEqual({ status: 'wallet', wallet: DEV_ADDRESS });

    const outRes = deferred<Response>();
    let calls = 0;
    const fetchFn: SessionFetch = () => {
      calls++;
      return outRes.promise;
    };

    const signingOut = startWalletSignOut(fetchFn);
    expect(walletSession()).toEqual({ status: 'wallet', wallet: DEV_ADDRESS });
    // Second sign-out while pending is ignored.
    await startWalletSignOut(fetchFn);
    expect(calls).toBe(1);

    outRes.resolve(jsonResponse(200, {}));
    await signingOut;
    expect(walletSession()).toEqual({ status: 'guest' });

    // Sign-out while already guest does nothing.
    await startWalletSignOut(fetchFn);
    expect(calls).toBe(1);

    // If the server drops mid-visit, sign-out still leaves guest.
    await loadWalletSession(async () => jsonResponse(200, { wallet: DEV_ADDRESS }));
    await startWalletSignOut(async () => {
      throw new Error('dropped');
    });
    expect(walletSession()).toEqual({ status: 'guest' });
  });

  it('GDD-CHAIN-02 stale sign-in or sign-out does not overwrite a newer session epoch', async () => {
    // Stale sign-in superseded by resetWalletForTest() does not write wallet state.
    const signInRes = deferred<Response>();
    const pendingSignIn = startWalletSignIn({
      site: SITE,
      fetchFn: async (url) => (url === NONCE_PATH ? okNonce() : signInRes.promise),
    });
    resetWalletForTest();
    signInRes.resolve(jsonResponse(200, { wallet: DEV_ADDRESS }));
    await pendingSignIn;
    expect(walletSession()).toEqual({ status: 'guest' });

    // Stale sign-out superseded by a fresh session restore does not clear the newer wallet or wedge future sign-outs.
    await loadWalletSession(async () => jsonResponse(200, { wallet: DEV_ADDRESS }));
    const signOutRes = deferred<Response>();
    const pendingSignOut = startWalletSignOut(() => signOutRes.promise);
    await loadWalletSession(async () => jsonResponse(200, { wallet: SECOND_ADDRESS }));
    signOutRes.resolve(jsonResponse(200, {}));
    await pendingSignOut;
    expect(walletSession()).toEqual({ status: 'wallet', wallet: SECOND_ADDRESS });

    let nextSignOutCalls = 0;
    await startWalletSignOut(async () => {
      nextSignOutCalls++;
      return jsonResponse(200, {});
    });
    expect(nextSignOutCalls).toBe(1);
    expect(walletSession()).toEqual({ status: 'guest' });

    // Starting a new sign-out while an older superseded sign-out is still pending still deduplicates the active one even after the stale one settles.
    await loadWalletSession(async () => jsonResponse(200, { wallet: DEV_ADDRESS }));
    const staleRes = deferred<Response>();
    const staleSignOut = startWalletSignOut(() => staleRes.promise);
    await loadWalletSession(async () => jsonResponse(200, { wallet: SECOND_ADDRESS }));
    const activeRes = deferred<Response>();
    let activeCalls = 0;
    const activeSignOut = startWalletSignOut(() => {
      activeCalls++;
      return activeRes.promise;
    });
    staleRes.resolve(jsonResponse(200, {}));
    await staleSignOut;
    expect(walletSession()).toEqual({ status: 'wallet', wallet: SECOND_ADDRESS });
    await startWalletSignOut(() => {
      activeCalls++;
      return activeRes.promise;
    });
    expect(activeCalls).toBe(1);
    activeRes.resolve(jsonResponse(200, {}));
    await activeSignOut;
    expect(walletSession()).toEqual({ status: 'guest' });
  });

  it('GDD-CHAIN-02 loadWalletSession, setWalletSigner, and cancel return to guest', async () => {
    await loadWalletSession(async () => jsonResponse(200, { wallet: DEV_ADDRESS_CHECKSUM }));
    expect(walletSession()).toEqual({ status: 'wallet', wallet: DEV_ADDRESS });

    await loadWalletSession(async () => jsonResponse(200, { wallet: null }));
    expect(walletSession()).toEqual({ status: 'guest' });

    await loadWalletSession(async () => jsonResponse(500, {}));
    expect(walletSession()).toEqual({ status: 'guest' });

    setWalletSigner(SECOND_KEY);
    await startWalletSignIn({ fetchFn: echoFetch, site: SITE });
    expect(walletSession()).toEqual({ status: 'wallet', wallet: SECOND_ADDRESS });

    resetWalletForTest();
    setWalletSigner({
      address: DEV_ADDRESS_CHECKSUM,
      signMessage: async () => {
        throw new Error('cancelled');
      },
    });
    await startWalletSignIn({ fetchFn: echoFetch, site: SITE });
    expect(walletSession()).toEqual({ status: 'guest' });

    setWalletSigner(null);
    await startWalletSignIn({ fetchFn: echoFetch, site: SITE });
    expect(walletSession()).toEqual({ status: 'wallet', wallet: DEV_ADDRESS });
  });

  it('GDD-CHAIN-02 loadWalletSession awaits onRestore before flipping to wallet and drops stale restore if epoch advances', async () => {
    const syncGate = deferred<void>();
    const calls: string[] = [];
    const restoring = loadWalletSession(
      async () => jsonResponse(200, { wallet: DEV_ADDRESS_CHECKSUM }),
      async (wallet) => {
        calls.push(wallet);
        await syncGate.promise;
      },
    );
    await vi.waitFor(() => expect(calls).toEqual([DEV_ADDRESS]));
    expect(walletSession()).toEqual({ status: 'guest' });

    syncGate.resolve();
    await restoring;
    expect(walletSession()).toEqual({ status: 'wallet', wallet: DEV_ADDRESS });

    // If epoch advances while onRestore is pending, completion must not overwrite newer session and isStillActive flips false.
    resetWalletForTest();
    const staleGate = deferred<void>();
    let staleEntered = false;
    let restoreActiveBefore = false;
    let restoreActiveAfter = true;
    const staleRestore = loadWalletSession(
      async () => jsonResponse(200, { wallet: DEV_ADDRESS }),
      async (_wallet, _fetchFn, isStillActive) => {
        staleEntered = true;
        restoreActiveBefore = isStillActive();
        await staleGate.promise;
        restoreActiveAfter = isStillActive();
      },
    );
    await vi.waitFor(() => expect(staleEntered).toBe(true));
    expect(restoreActiveBefore).toBe(true);
    await loadWalletSession(async () => jsonResponse(200, { wallet: SECOND_ADDRESS }));
    expect(walletSession()).toEqual({ status: 'wallet', wallet: SECOND_ADDRESS });
    staleGate.resolve();
    await staleRestore;
    expect(restoreActiveAfter).toBe(false);
    expect(walletSession()).toEqual({ status: 'wallet', wallet: SECOND_ADDRESS });

    // If onRestore throws, session restore still completes cleanly.
    resetWalletForTest();
    await loadWalletSession(
      async () => jsonResponse(200, { wallet: DEV_ADDRESS }),
      async () => {
        throw new Error('sync boom');
      },
    );
    expect(walletSession()).toEqual({ status: 'wallet', wallet: DEV_ADDRESS });
  });

  it('GDD-CHAIN-02 startWalletSignIn stays signingIn while onSignedIn runs, flips to wallet after, drops stale completion, and does not wedge if onSignedIn throws', async () => {
    const syncGate = deferred<void>();
    const seen: string[] = [];
    const signing = startWalletSignIn({
      site: SITE,
      fetchFn: echoFetch,
      onSignedIn: async (wallet, _fetchFn, isStillActive) => {
        expect(isStillActive()).toBe(true);
        seen.push(wallet);
        await syncGate.promise;
      },
    });
    expect(walletSession()).toEqual({ status: 'signingIn' });
    await vi.waitFor(() => expect(seen).toEqual([DEV_ADDRESS]));
    expect(walletSession()).toEqual({ status: 'signingIn' });

    syncGate.resolve();
    await signing;
    expect(walletSession()).toEqual({ status: 'wallet', wallet: DEV_ADDRESS });

    // Stale completion after epoch advances must not overwrite newer session, and isStillActive flips false.
    resetWalletForTest();
    const staleGate = deferred<void>();
    let staleStarted = false;
    let signInActiveBefore = false;
    let signInActiveAfter = true;
    const staleSign = startWalletSignIn({
      site: SITE,
      fetchFn: echoFetch,
      onSignedIn: async (_wallet, _fetchFn, isStillActive) => {
        staleStarted = true;
        signInActiveBefore = isStillActive();
        await staleGate.promise;
        signInActiveAfter = isStillActive();
      },
    });
    await vi.waitFor(() => expect(staleStarted).toBe(true));
    expect(signInActiveBefore).toBe(true);
    await loadWalletSession(async () => jsonResponse(200, { wallet: SECOND_ADDRESS }));
    expect(walletSession()).toEqual({ status: 'wallet', wallet: SECOND_ADDRESS });
    staleGate.resolve();
    await staleSign;
    expect(signInActiveAfter).toBe(false);
    expect(walletSession()).toEqual({ status: 'wallet', wallet: SECOND_ADDRESS });

    // Throwing onSignedIn does not wedge signingIn.
    resetWalletForTest();
    await startWalletSignIn({
      site: SITE,
      fetchFn: echoFetch,
      onSignedIn: async () => {
        throw new Error('sync failed');
      },
    });
    expect(walletSession()).toEqual({ status: 'wallet', wallet: DEV_ADDRESS });
  });

  it('GDD-CHAIN-02 walletEpoch increments on each auth transition', async () => {
    const e0 = walletEpoch();
    await loadWalletSession(async () => jsonResponse(200, { wallet: null }));
    const e1 = walletEpoch();
    expect(e1).toBe(e0 + 1);
    await startWalletSignIn({ site: SITE, fetchFn: echoFetch });
    const e2 = walletEpoch();
    expect(e2).toBe(e1 + 1);
    await startWalletSignOut(async () => jsonResponse(200, {}));
    const e3 = walletEpoch();
    expect(e3).toBe(e2 + 1);
  });
});
