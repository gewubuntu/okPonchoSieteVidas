import { afterEach, describe, expect, it } from 'vitest';
import { SAVE_KEY, saveText, type LevelProgress, type SavedRun } from '../sim/save';
import { DEFAULT_SETTINGS } from '../sim/settings';
import type { SessionFetch } from './wallet';
import {
  applyServerSave,
  EMPTY_WALLET_SLOT,
  mergeServerSaves,
  postWalletSave,
  readServerSaveResponse,
  readWalletSlot,
  readWalletSlotCached,
  registerGuestFallback,
  resetWalletSavesForTest,
  SAVE_PATH,
  saveWalletSlotLocal,
  slotToServerSave,
  syncWalletInSession,
  syncWalletOnAuth,
  WALLET_SLOT_MARKER,
  walletSaveKey,
  walletSaveRevision,
  walletSlotText,
  type SaveShape,
  type SaveStorage,
  type ServerSave,
  type WalletSlot,
} from './walletSave';

const ADDR_A_MIXED = '0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A';
const ADDR_A = ADDR_A_MIXED.toLowerCase();
const ADDR_B = '0x1563915e194d8cfba1943570603f7606a3115508';

const SHAPE: SaveShape = {
  levels: { '0-1': 3, '1-1': 3, '1-2': 3, '1-3': 3 },
  worlds: { '1': ['1-1', '1-2', '1-3'], '2': ['2-1', '2-2'] },
};
const OFRENDAS: Readonly<Record<string, number>> = { '0-1': 2, '1-1': 2, '1-2': 2, '1-3': 2 };
const WORLDS: readonly number[] = [1, 2];

const LP_11_A: LevelProgress = { hilos: [true, false, true], medal: 'silver', bestSteps: 900, cleared: true };
const LP_11_B: LevelProgress = { hilos: [false, true, false], medal: 'gold', bestSteps: 700, cleared: true };
const LP_12: LevelProgress = { hilos: [true, true, false], medal: 'bronze', bestSteps: 800, cleared: true };
const LP_13: LevelProgress = { hilos: [false, false, true], medal: null, bestSteps: null, cleared: false };
const RUN_11: SavedRun = { level: '1-1', checkpoint: 1, lives: 5, livesIn: 7, used: ['ofrenda:1-1-1'], hilos: [true, false, false], clock: 1200 };

const jsonResponse = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const parseBody = (init?: RequestInit): unknown => JSON.parse(typeof init?.body === 'string' ? init.body : '');
const levelEntry = (over: Record<string, unknown> = {}) => ({ hilos: '101', medal: 'silver', bestSteps: 600, cleared: true, ...over });
const worldEntry = (over: Record<string, unknown> = {}) => ({ lives: 5, at: '1-2', savedAt: 1000, ...over });

function memoryStorage(): SaveStorage & { readonly map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

function refusingStorage(): SaveStorage {
  return {
    getItem: () => {
      throw new Error('storage refused');
    },
    setItem: () => {
      throw new Error('storage refused');
    },
  };
}

function guestText(slot: Partial<WalletSlot>): string {
  return saveText({
    settings: DEFAULT_SETTINGS,
    tutorialPlayed: slot.tutorialPlayed ?? false,
    worldLives: slot.worldLives ?? {},
    worldAt: slot.worldAt ?? {},
    worldSavedAt: slot.worldSavedAt ?? {},
    levels: slot.levels ?? {},
    run: slot.run ?? null,
  });
}

afterEach(() => {
  resetWalletSavesForTest();
});

describe('GDD-PRG-02 GDD-CHAIN-02 wallet saves', () => {
  it('GDD-PRG-02 GDD-CHAIN-02 walletSaveKey lowercases the wallet address under SAVE_KEY', () => {
    expect(WALLET_SLOT_MARKER).toBe(':wallet:');
    expect(walletSaveKey(ADDR_A_MIXED)).toBe(`${SAVE_KEY}:wallet:${ADDR_A}`);
    expect(walletSaveKey(ADDR_A)).toBe(`${SAVE_KEY}:wallet:${ADDR_A}`);
  });

  it('GDD-PRG-02 GDD-CHAIN-02 walletSlotText and readWalletSlot round-trip progress, levels, worldSavedAt and run without storing settings, and drop invalid JSON/version', () => {
    const slot: WalletSlot = {
      tutorialPlayed: true,
      worldLives: { '1': 5 },
      worldAt: { '1': '1-2' },
      worldSavedAt: { '1': 1_700_000_000_000 },
      levels: { '1-1': LP_11_A },
      run: RUN_11,
    };
    const raw = walletSlotText(slot);
    expect(JSON.parse(raw)).not.toHaveProperty('settings');
    expect(readWalletSlot(raw, SHAPE.levels, OFRENDAS, WORLDS, SHAPE.worlds)).toEqual(slot);

    for (const bad of [null, '', '{', '42', 'null', '[]', '{"version":2}', '{"progress":{"tutorialPlayed":true}}']) {
      expect(readWalletSlot(bad, SHAPE.levels, OFRENDAS, WORLDS, SHAPE.worlds), String(bad)).toEqual(EMPTY_WALLET_SLOT);
    }
  });

  it('GDD-TEC-10 slotToServerSave filters saved levels/worlds, defaults unstamped legacy world runs to savedAt 0, and omits incomplete world runs', () => {
    const slot: WalletSlot = {
      tutorialPlayed: true,
      worldLives: { '1': 4, '2': 6, '9': 5 },
      worldAt: { '1': '1-2', '9': '9-1' },
      worldSavedAt: { '1': 2000 },
      levels: {
        '1-1': LP_11_A,
        sandbox: LP_12,
        '1-2': { hilos: [true], medal: 'bronze', bestSteps: 100, cleared: true }, // wrong hilo length
        '1-3': { hilos: [false, false, false], medal: 'bronze', bestSteps: 0, cleared: true }, // invalid bestSteps
      },
      run: RUN_11,
    };
    const server = slotToServerSave(slot, SHAPE);
    expect(server).toEqual({
      levels: { '1-1': LP_11_A },
      worlds: { '1': { lives: 4, at: '1-2', savedAt: 2000 } },
    });

    // Legacy unstamped run (worldLives + worldAt without worldSavedAt) sends savedAt: 0.
    const legacy = slotToServerSave(
      {
        levels: {},
        worldLives: { '1': 4, '2': 8 }, // world 2 lives=8 out of range -> omitted
        worldAt: { '1': '1-2', '2': '2-1' },
        worldSavedAt: {},
      },
      SHAPE,
    );
    expect(legacy).toEqual({
      levels: {},
      worlds: { '1': { lives: 4, at: '1-2', savedAt: 0 } },
    });

    // Boundary lives 0 and 7, bestSteps = 1 and null, non-integer lives/bestSteps/stamp dropped or defaulted to 0.
    const bounds = slotToServerSave(
      {
        levels: {
          '0-1': { hilos: [false, false, false], medal: 'bronze', bestSteps: 1, cleared: true },
          '1-1': LP_13, // bestSteps: null
          '1-2': { hilos: [false, false, false], medal: 'bronze', bestSteps: 1.5, cleared: true }, // non-safe-integer
        },
        worldLives: { '1': 0, '2': 7 },
        worldAt: { '1': '1-1', '2': '2-2' },
        worldSavedAt: { '1': -5, '2': 1.5 },
      },
      SHAPE,
    );
    expect(bounds.levels).toEqual({
      '0-1': { hilos: [false, false, false], medal: 'bronze', bestSteps: 1, cleared: true },
      '1-1': LP_13,
    });
    expect(bounds.worlds).toEqual({
      '1': { lives: 0, at: '1-1', savedAt: 0 },
      '2': { lives: 7, at: '2-2', savedAt: 0 },
    });

    // Missing worldLives, float lives, or unknown worldAt omits world run.
    const incomplete = slotToServerSave(
      {
        levels: {},
        worldLives: { '1': -1, '2': 2.5 },
        worldAt: { '1': '1-1', '2': '2-1' },
        worldSavedAt: { '1': 100, '2': 100 },
      },
      SHAPE,
    );
    expect(incomplete.worlds).toEqual({});

    const badAt = slotToServerSave(
      {
        levels: {},
        worldLives: { '1': 3 },
        worldAt: { '1': '2-1' },
        worldSavedAt: { '1': 100 },
      },
      SHAPE,
    );
    expect(badAt.worlds).toEqual({});
  });

  it('GDD-TEC-10 mergeServerSaves merges levels best-of-both and picks strictly newer world run (base wins tie)', () => {
    const base: ServerSave = {
      levels: { '1-1': LP_11_A },
      worlds: { '1': { lives: 5, at: '1-2', savedAt: 1000 } },
    };
    const tieIncoming: ServerSave = {
      levels: { '1-1': LP_11_B, '1-2': LP_12 },
      worlds: { '1': { lives: 3, at: '1-3', savedAt: 1000 }, '2': { lives: 6, at: '2-2', savedAt: 500 } },
    };
    const tied = mergeServerSaves(base, tieIncoming);
    expect(tied.levels).toEqual({
      '1-1': { hilos: [true, true, true], medal: 'gold', bestSteps: 700, cleared: true },
      '1-2': LP_12,
    });
    expect(tied.worlds['1']).toEqual({ lives: 5, at: '1-2', savedAt: 1000 });
    expect(tied.worlds['2']).toEqual({ lives: 6, at: '2-2', savedAt: 500 });

    const newerIncoming: ServerSave = {
      levels: {},
      worlds: { '1': { lives: 3, at: '1-3', savedAt: 1001 } },
    };
    const newer = mergeServerSaves(base, newerIncoming);
    expect(newer.worlds['1']).toEqual({ lives: 3, at: '1-3', savedAt: 1001 });
  });

  it('GDD-TEC-10 applyServerSave merges levels, lets server win on equal savedAt, preserves newer local world run, preserves local checkpoint run, and sets tutorialPlayed when wallet has progress', () => {
    // Equal savedAt: server tie-break wins; local checkpoint run is preserved.
    const localEqual: WalletSlot = {
      tutorialPlayed: false,
      worldLives: { '1': 3 },
      worldAt: { '1': '1-3' },
      worldSavedAt: { '1': 1000 },
      levels: { '1-1': LP_11_A },
      run: RUN_11,
    };
    const fromServer: ServerSave = {
      levels: { '1-1': LP_11_B },
      worlds: { '1': { lives: 5, at: '1-2', savedAt: 1000 } },
    };
    const applied = applyServerSave(localEqual, fromServer);
    expect(applied).toEqual({
      tutorialPlayed: true,
      worldLives: { '1': 5 },
      worldAt: { '1': '1-2' },
      worldSavedAt: { '1': 1000 },
      levels: { '1-1': { hilos: [true, true, true], medal: 'gold', bestSteps: 700, cleared: true } },
      run: RUN_11,
    });

    // Newer local world run is preserved over older server response.
    const localNewer: WalletSlot = {
      tutorialPlayed: true,
      worldLives: { '1': 2 },
      worldAt: { '1': '1-3' },
      worldSavedAt: { '1': 1001 },
      levels: {},
      run: null,
    };
    const keptLocal = applyServerSave(localNewer, fromServer);
    expect(keptLocal.worldLives).toEqual({ '1': 2 });
    expect(keptLocal.worldAt).toEqual({ '1': '1-3' });
    expect(keptLocal.worldSavedAt).toEqual({ '1': 1001 });

    // New device with empty slot infers tutorialPlayed from either levels or worlds; empty server leaves it false; existing tutorialPlayed stays true.
    expect(applyServerSave(EMPTY_WALLET_SLOT, { levels: {}, worlds: {} }).tutorialPlayed).toBe(false);
    expect(applyServerSave({ ...EMPTY_WALLET_SLOT, tutorialPlayed: true }, { levels: {}, worlds: {} }).tutorialPlayed).toBe(true);
    expect(applyServerSave(EMPTY_WALLET_SLOT, { levels: { '1-1': LP_11_A }, worlds: {} }).tutorialPlayed).toBe(true);
    expect(applyServerSave(EMPTY_WALLET_SLOT, { levels: {}, worlds: { '1': { lives: 5, at: '1-2', savedAt: 0 } } }).tutorialPlayed).toBe(true);

    // Incomplete local world entries (missing worldLives, missing worldAt, or missing worldSavedAt) accept server's complete world run even with older stamp.
    const missingLives = applyServerSave({ ...EMPTY_WALLET_SLOT, worldAt: { '1': '1-3' }, worldSavedAt: { '1': 9999 } }, fromServer);
    expect(missingLives.worldLives).toEqual({ '1': 5 });
    const missingAt = applyServerSave({ ...EMPTY_WALLET_SLOT, worldLives: { '1': 2 }, worldSavedAt: { '1': 9999 } }, fromServer);
    expect(missingAt.worldAt).toEqual({ '1': '1-2' });
    const missingStamp = applyServerSave({ ...EMPTY_WALLET_SLOT, worldLives: { '1': 2 }, worldAt: { '1': '1-3' } }, fromServer);
    expect(missingStamp.worldAt).toEqual({ '1': '1-2' });
    expect(missingStamp.worldSavedAt).toEqual({ '1': 1000 });
  });

  it('GDD-TEC-10 readServerSaveResponse accepts valid payload and rejects malformed shapes, non-text/wrong-type fields, extra keys, bad hilos/medal/bestSteps/lives/at/savedAt, and unknown ids', () => {
    const validBody = {
      levels: {
        '1-1': { hilos: '101', medal: 'silver', bestSteps: 600, cleared: true },
        '1-2': { hilos: '000', medal: null, bestSteps: null, cleared: false },
      },
      worlds: {
        '1': { lives: 5, at: '1-2', savedAt: 1000 },
        '2': { lives: 0, at: '2-1', savedAt: 0 },
      },
    };
    expect(readServerSaveResponse(validBody, SHAPE)).toEqual({
      levels: {
        '1-1': { hilos: [true, false, true], medal: 'silver', bestSteps: 600, cleared: true },
        '1-2': { hilos: [false, false, false], medal: null, bestSteps: null, cleared: false },
      },
      worlds: {
        '1': { lives: 5, at: '1-2', savedAt: 1000 },
        '2': { lives: 0, at: '2-1', savedAt: 0 },
      },
    });
    // Boundary values: lives = 7, bestSteps = 1, bronze/gold medals, empty objects.
    expect(
      readServerSaveResponse(
        {
          levels: { '1-1': { hilos: '111', medal: 'gold', bestSteps: 1, cleared: true }, '1-2': { hilos: '000', medal: 'bronze', bestSteps: 5, cleared: true } },
          worlds: { '1': { lives: 7, at: '1-1', savedAt: Number.MAX_SAFE_INTEGER } },
        },
        SHAPE,
      ),
    ).not.toBeNull();
    expect(readServerSaveResponse({ levels: {}, worlds: {} }, SHAPE)).toEqual({ levels: {}, worlds: {} });

    const invalidBodies: unknown[] = [
      null,
      'text',
      42,
      [],
      { levels: [], worlds: {} },
      { levels: {}, worlds: null },
      { levels: {}, worlds: [] },
      { levels: { '9-9': levelEntry() }, worlds: {} },
      { levels: { toString: levelEntry() }, worlds: {} },
      { levels: { '1-1': null }, worlds: {} },
      { levels: { '1-1': [] }, worlds: {} },
      { levels: { '1-1': { ...levelEntry(), extra: 1 } }, worlds: {} },
      { levels: { '1-1': levelEntry({ hilos: 101 }) }, worlds: {} },
      { levels: { '1-1': levelEntry({ hilos: { length: 3, toString: () => '101' } }) }, worlds: {} },
      { levels: { '1-1': levelEntry({ hilos: '10' }) }, worlds: {} },
      { levels: { '1-1': levelEntry({ hilos: '102' }) }, worlds: {} },
      { levels: { '1-1': levelEntry({ medal: 'platinum' }) }, worlds: {} },
      { levels: { '1-1': levelEntry({ bestSteps: 0 }) }, worlds: {} },
      { levels: { '1-1': levelEntry({ bestSteps: -1 }) }, worlds: {} },
      { levels: { '1-1': levelEntry({ bestSteps: 1.5 }) }, worlds: {} },
      { levels: { '1-1': levelEntry({ bestSteps: Number.MAX_SAFE_INTEGER + 1 }) }, worlds: {} },
      { levels: { '1-1': levelEntry({ bestSteps: '600' }) }, worlds: {} },
      { levels: { '1-1': levelEntry({ cleared: 'true' }) }, worlds: {} },
      { levels: {}, worlds: { '9': worldEntry() } },
      { levels: {}, worlds: { '1': null } },
      { levels: {}, worlds: { '1': [] } },
      { levels: {}, worlds: { '1': { ...worldEntry(), extra: 1 } } },
      { levels: {}, worlds: { '1': worldEntry({ lives: -1 }) } },
      { levels: {}, worlds: { '1': worldEntry({ lives: 8 }) } },
      { levels: {}, worlds: { '1': worldEntry({ lives: 2.5 }) } },
      { levels: {}, worlds: { '1': worldEntry({ lives: '5' }) } },
      { levels: {}, worlds: { '1': worldEntry({ at: '2-1' }) } },
      { levels: {}, worlds: { '1': worldEntry({ at: 1 }) } },
      { levels: {}, worlds: { '1': worldEntry({ savedAt: -1 }) } },
      { levels: {}, worlds: { '1': worldEntry({ savedAt: 1.5 }) } },
      { levels: {}, worlds: { '1': worldEntry({ savedAt: Number.MAX_SAFE_INTEGER + 1 }) } },
      { levels: {}, worlds: { '1': worldEntry({ savedAt: '1000' }) } },
    ];
    for (const bad of invalidBodies) {
      expect(readServerSaveResponse(bad, SHAPE), JSON.stringify(bad)).toBeNull();
    }
  });

  it('GDD-TEC-10 postWalletSave sends POST /api/v1/save with expected JSON and handles 200, non-200, malformed JSON, and network throw', async () => {
    const save: ServerSave = {
      levels: { '1-1': LP_11_A },
      worlds: { '1': { lives: 5, at: '1-2', savedAt: 1000 } },
    };
    const seen: { url: string; method?: string; contentType?: string; body?: string }[] = [];
    const okFetch: SessionFetch = async (url, init) => {
      const headers = new Headers(init?.headers);
      seen.push({
        url,
        ...(init?.method !== undefined ? { method: init.method } : {}),
        ...(headers.get('content-type') !== null ? { contentType: headers.get('content-type')! } : {}),
        ...(typeof init?.body === 'string' ? { body: init.body } : {}),
      });
      return jsonResponse(200, {
        levels: { '1-1': { hilos: '111', medal: 'gold', bestSteps: 700, cleared: true } },
        worlds: { '1': { lives: 5, at: '1-2', savedAt: 1000 } },
      });
    };

    const ok = await postWalletSave(okFetch, save, SHAPE);
    expect(ok).toEqual({
      ok: true,
      save: {
        levels: { '1-1': { hilos: [true, true, true], medal: 'gold', bestSteps: 700, cleared: true } },
        worlds: { '1': { lives: 5, at: '1-2', savedAt: 1000 } },
      },
    });
    expect(seen).toEqual([
      {
        url: SAVE_PATH,
        method: 'POST',
        contentType: 'application/json',
        body: JSON.stringify({
          levels: { '1-1': { hilos: '101', medal: 'silver', bestSteps: 900, cleared: true } },
          worlds: { '1': { lives: 5, at: '1-2', savedAt: 1000 } },
        }),
      },
    ]);

    expect(await postWalletSave(async () => jsonResponse(403, { levels: {}, worlds: {} }), save, SHAPE)).toEqual({ ok: false });
    expect(await postWalletSave(async () => jsonResponse(500, { levels: {}, worlds: {} }), save, SHAPE)).toEqual({ ok: false });
    expect(await postWalletSave(async () => new Response('not json', { status: 200 }), save, SHAPE)).toEqual({ ok: false });
    expect(await postWalletSave(async () => jsonResponse(200, { levels: {}, worlds: { '1': { lives: 99, at: '1-1', savedAt: 0 } } }), save, SHAPE)).toEqual({ ok: false });
    expect(
      await postWalletSave(
        async () => {
          throw new Error('offline');
        },
        save,
        SHAPE,
      ),
    ).toEqual({ ok: false });
  });

  it('GDD-PRG-02 GDD-CHAIN-02 syncWalletOnAuth merges guest + wallet slot, sends to /api/v1/save, writes only wallet slot leaving guest untouched, and falls back to local merge when server fails', async () => {
    const storage = memoryStorage();
    const guestRaw = guestText({
      tutorialPlayed: true,
      worldLives: { '1': 5 },
      worldAt: { '1': '1-2' },
      worldSavedAt: { '1': 1000 },
      levels: { '1-1': LP_11_A },
    });
    storage.setItem(SAVE_KEY, guestRaw);
    storage.setItem(
      walletSaveKey(ADDR_A),
      walletSlotText({
        tutorialPlayed: true,
        worldLives: { '1': 4 },
        worldAt: { '1': '1-3' },
        worldSavedAt: { '1': 2000 },
        levels: { '1-2': LP_12 },
        run: RUN_11,
      }),
    );

    const posted: unknown[] = [];
    const revBefore = walletSaveRevision();
    const synced = await syncWalletOnAuth({
      wallet: ADDR_A_MIXED,
      storage,
      shape: SHAPE,
      ofrendas: OFRENDAS,
      worlds: WORLDS,
      fetchFn: async (_url, init) => {
        posted.push(parseBody(init));
        return jsonResponse(200, {
          levels: {
            '1-1': { hilos: '111', medal: 'gold', bestSteps: 700, cleared: true },
            '1-2': { hilos: '110', medal: 'bronze', bestSteps: 800, cleared: true },
          },
          worlds: { '1': { lives: 4, at: '1-3', savedAt: 2000 } },
        });
      },
    });

    // Posted payload merged guest (1-1) + wallet slot (1-2, newer world 1 run at 2000).
    expect(posted).toEqual([
      {
        levels: {
          '1-2': { hilos: '110', medal: 'bronze', bestSteps: 800, cleared: true },
          '1-1': { hilos: '101', medal: 'silver', bestSteps: 900, cleared: true },
        },
        worlds: { '1': { lives: 4, at: '1-3', savedAt: 2000 } },
      },
    ]);
    expect(synced).not.toBeNull();
    expect(synced!.levels['1-1']?.medal).toBe('gold');
    expect(synced!.levels['1-2']).toEqual(LP_12);
    expect(synced!.run).toEqual(RUN_11);
    expect(walletSaveRevision()).toBe(revBefore + 1);
    // Guest storage untouched!
    expect(storage.getItem(SAVE_KEY)).toBe(guestRaw);
    expect(readWalletSlot(storage.getItem(walletSaveKey(ADDR_A)), SHAPE.levels, OFRENDAS, WORLDS, SHAPE.worlds)).toEqual(synced);

    // Offline / 500 fallback: keeps local merge and still bumps revision without touching guest.
    const offlineStorage = memoryStorage();
    offlineStorage.setItem(SAVE_KEY, guestRaw);
    resetWalletSavesForTest();
    const fallback = await syncWalletOnAuth({
      wallet: ADDR_A,
      storage: offlineStorage,
      shape: SHAPE,
      ofrendas: OFRENDAS,
      worlds: WORLDS,
      fetchFn: async () => {
        throw new Error('offline');
      },
    });
    expect(fallback).not.toBeNull();
    expect(fallback!.levels['1-1']).toEqual(LP_11_A);
    expect(fallback!.worldAt).toEqual({ '1': '1-2' });
    expect(offlineStorage.getItem(SAVE_KEY)).toBe(guestRaw);

    // tutorialPlayed ORing between walletSlot, storedGuest, and fallback when levels/worlds are empty.
    resetWalletSavesForTest();
    const s1 = memoryStorage();
    s1.setItem(SAVE_KEY, guestText({ tutorialPlayed: true }));
    const fromGuestOnly = await syncWalletOnAuth({
      wallet: ADDR_A,
      storage: s1,
      shape: SHAPE,
      ofrendas: OFRENDAS,
      worlds: WORLDS,
      guestOverride: EMPTY_WALLET_SLOT,
      fetchFn: async () => jsonResponse(200, { levels: {}, worlds: {} }),
    });
    expect(fromGuestOnly!.tutorialPlayed).toBe(true);

    resetWalletSavesForTest();
    const s2 = memoryStorage();
    s2.setItem(walletSaveKey(ADDR_A), walletSlotText({ ...EMPTY_WALLET_SLOT, tutorialPlayed: true }));
    const fromWalletOnly = await syncWalletOnAuth({
      wallet: ADDR_A,
      storage: s2,
      shape: SHAPE,
      ofrendas: OFRENDAS,
      worlds: WORLDS,
      fetchFn: async () => jsonResponse(200, { levels: {}, worlds: {} }),
    });
    expect(fromWalletOnly!.tutorialPlayed).toBe(true);

    resetWalletSavesForTest();
    const s3 = memoryStorage();
    const fromFallbackOnly = await syncWalletOnAuth({
      wallet: ADDR_A,
      storage: s3,
      shape: SHAPE,
      ofrendas: OFRENDAS,
      worlds: WORLDS,
      guestOverride: { ...EMPTY_WALLET_SLOT, tutorialPlayed: true },
      fetchFn: async () => jsonResponse(200, { levels: {}, worlds: {} }),
    });
    expect(fromFallbackOnly!.tutorialPlayed).toBe(true);
  });

  it('GDD-PRG-02 GDD-CHAIN-02 syncWalletOnAuth keeps second wallet isolated from first wallet while still merging guest save', async () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, guestText({ tutorialPlayed: true, levels: { '1-1': LP_11_A } }));
    storage.setItem(walletSaveKey(ADDR_A), walletSlotText({ tutorialPlayed: true, worldLives: {}, worldAt: {}, worldSavedAt: {}, levels: { '1-1': LP_11_A, '1-2': LP_12 }, run: null }));

    const sentForB: unknown[] = [];
    const walletB = await syncWalletOnAuth({
      wallet: ADDR_B,
      storage,
      shape: SHAPE,
      ofrendas: OFRENDAS,
      worlds: WORLDS,
      fetchFn: async (_url, init) => {
        const body = parseBody(init);
        sentForB.push(body);
        return jsonResponse(200, body);
      },
    });
    expect(sentForB).toEqual([{ levels: { '1-1': { hilos: '101', medal: 'silver', bestSteps: 900, cleared: true } }, worlds: {} }]);
    expect(walletB).not.toBeNull();
    expect(walletB!.levels).toEqual({ '1-1': LP_11_A });
    expect(walletB!.levels['1-2']).toBeUndefined();
  });

  it('GDD-PRG-02 GDD-CHAIN-02 syncWalletOnAuth ignores stale completion when isStillActive flips false and merges into latest cached slot while still active', async () => {
    const storage = memoryStorage();

    // 1. Stale boot onRestore resolves after a superseding sign-in and in-session play: must not wipe run/progress or bump revision.
    let resolveStale!: (res: Response) => void;
    let active = true;
    const stalePending = syncWalletOnAuth({
      wallet: ADDR_A,
      storage,
      shape: SHAPE,
      ofrendas: OFRENDAS,
      worlds: WORLDS,
      isStillActive: () => active,
      fetchFn: () =>
        new Promise<Response>((r) => {
          resolveStale = r;
        }),
    });

    const newerInSession: WalletSlot = {
      tutorialPlayed: true,
      worldLives: { '1': 5 },
      worldAt: { '1': '1-2' },
      worldSavedAt: { '1': 2000 },
      levels: { '1-1': LP_11_A },
      run: RUN_11,
    };
    saveWalletSlotLocal(ADDR_A, newerInSession, storage);
    active = false;
    const revBeforeStale = walletSaveRevision();

    resolveStale(jsonResponse(200, { levels: {}, worlds: {} }));
    expect(await stalePending).toBeNull();
    expect(walletSaveRevision()).toBe(revBeforeStale);
    expect(readWalletSlotCached(ADDR_A, storage, SHAPE.levels, OFRENDAS, WORLDS, SHAPE.worlds)).toEqual(newerInSession);
    expect(readWalletSlot(storage.getItem(walletSaveKey(ADDR_A)), SHAPE.levels, OFRENDAS, WORLDS, SHAPE.worlds)).toEqual(newerInSession);

    // 2. While still active, merges server response into latest walletCache[addr] without clobbering concurrent local checkpoint or newer world run.
    let resolveActive!: (res: Response) => void;
    const activePending = syncWalletOnAuth({
      wallet: ADDR_A,
      storage,
      shape: SHAPE,
      ofrendas: OFRENDAS,
      worlds: WORLDS,
      isStillActive: () => true,
      fetchFn: () =>
        new Promise<Response>((r) => {
          resolveActive = r;
        }),
    });
    const concurrentLocal: WalletSlot = {
      ...newerInSession,
      worldLives: { '1': 4 },
      worldAt: { '1': '1-3' },
      worldSavedAt: { '1': 3000 },
      levels: { '1-1': LP_11_A, '1-2': LP_12 },
      run: RUN_11,
    };
    saveWalletSlotLocal(ADDR_A, concurrentLocal, storage);

    resolveActive(
      jsonResponse(200, {
        levels: { '1-1': { hilos: '111', medal: 'gold', bestSteps: 700, cleared: true } },
        worlds: { '1': { lives: 5, at: '1-2', savedAt: 2000 } },
      }),
    );
    const merged = await activePending;
    expect(merged).not.toBeNull();
    expect(merged!.run).toEqual(RUN_11);
    expect(merged!.levels['1-1']?.medal).toBe('gold');
    expect(merged!.levels['1-2']).toEqual(LP_12);
    expect(merged!.worldAt).toEqual({ '1': '1-3' });
    expect(merged!.worldSavedAt).toEqual({ '1': 3000 });
  });

  it('GDD-PRG-02 GDD-CHAIN-02 syncWalletInSession sends wallet slot only (never merges guest), merges server response without clobbering newer in-flight local clears, survives offline drop, and ignores stale response after sign-out', async () => {
    const storage = memoryStorage();
    // Guest has 1-3 in storage — in-session sync must NEVER read or send 1-3!
    const guestRaw = guestText({ tutorialPlayed: true, levels: { '1-3': LP_13 } });
    storage.setItem(SAVE_KEY, guestRaw);

    const slot: WalletSlot = {
      tutorialPlayed: true,
      worldLives: { '1': 5 },
      worldAt: { '1': '1-2' },
      worldSavedAt: { '1': 1000 },
      levels: { '1-1': LP_11_A },
      run: null,
    };
    saveWalletSlotLocal(ADDR_A, slot, storage);

    // 1. Sends wallet slot only (no guest 1-3) and merges server response without clobbering newer in-flight local write.
    let resolveReq!: (res: Response) => void;
    let postedBody: unknown = null;
    const revStart = walletSaveRevision();
    const pending = syncWalletInSession({
      wallet: ADDR_A,
      slot,
      storage,
      shape: SHAPE,
      isStillActive: () => true,
      fetchFn: (_url, init) => {
        postedBody = parseBody(init);
        return new Promise<Response>((r) => {
          resolveReq = r;
        });
      },
    });

    // While request is in-flight, player clears 1-2 locally with savedAt 2000.
    const newerLocal: WalletSlot = {
      ...slot,
      worldLives: { '1': 4 },
      worldAt: { '1': '1-3' },
      worldSavedAt: { '1': 2000 },
      levels: { '1-1': LP_11_A, '1-2': LP_12 },
    };
    saveWalletSlotLocal(ADDR_A, newerLocal, storage);

    resolveReq(
      jsonResponse(200, {
        levels: { '1-1': { hilos: '111', medal: 'gold', bestSteps: 700, cleared: true } },
        worlds: { '1': { lives: 5, at: '1-2', savedAt: 1000 } },
      }),
    );
    const merged = await pending;
    expect(postedBody).toEqual({
      levels: { '1-1': { hilos: '101', medal: 'silver', bestSteps: 900, cleared: true } },
      worlds: { '1': { lives: 5, at: '1-2', savedAt: 1000 } },
    });
    expect(merged).not.toBeNull();
    expect(merged!.levels['1-1']?.medal).toBe('gold');
    expect(merged!.levels['1-2']).toEqual(LP_12);
    expect(merged!.worldAt).toEqual({ '1': '1-3' });
    expect(merged!.worldSavedAt).toEqual({ '1': 2000 });
    expect(walletSaveRevision()).toBe(revStart + 1);
    expect(storage.getItem(SAVE_KEY)).toBe(guestRaw);

    // 2. Offline drop returns null without throwing or bumping revision.
    const revBeforeOffline = walletSaveRevision();
    const offline = await syncWalletInSession({
      wallet: ADDR_A,
      slot: newerLocal,
      storage,
      shape: SHAPE,
      fetchFn: async () => {
        throw new Error('dropped');
      },
    });
    expect(offline).toBeNull();
    expect(walletSaveRevision()).toBe(revBeforeOffline);

    // 3. Stale response after sign-out (isStillActive returns false) returns null without overwriting cache or bumping revision.
    const revBeforeStale = walletSaveRevision();
    const stale = await syncWalletInSession({
      wallet: ADDR_A,
      slot: newerLocal,
      storage,
      shape: SHAPE,
      isStillActive: () => false,
      fetchFn: async () =>
        jsonResponse(200, {
          levels: { '1-3': { hilos: '111', medal: 'gold', bestSteps: 500, cleared: true } },
          worlds: { '1': { lives: 7, at: '1-1', savedAt: 9999 } },
        }),
    });
    expect(stale).toBeNull();
    expect(walletSaveRevision()).toBe(revBeforeStale);
    expect(readWalletSlotCached(ADDR_A, storage, SHAPE.levels, OFRENDAS, WORLDS, SHAPE.worlds).levels['1-3']).toBeUndefined();

    // 4. Succeeds when isStillActive is omitted.
    const noGuard = await syncWalletInSession({
      wallet: ADDR_A,
      slot: newerLocal,
      storage,
      shape: SHAPE,
      fetchFn: async () => jsonResponse(200, { levels: {}, worlds: {} }),
    });
    expect(noGuard).not.toBeNull();
  });

  it('GDD-PRG-02 syncWalletOnAuth and saveWalletSlotLocal survive localStorage refusal via per-wallet in-memory cache', async () => {
    const refused = refusingStorage();
    registerGuestFallback(() => ({
      tutorialPlayed: true,
      worldLives: { '1': 6 },
      worldAt: { '1': '1-2' },
      worldSavedAt: { '1': 1500 },
      levels: { '1-1': LP_11_A },
      run: null,
    }));

    const synced = await syncWalletOnAuth({
      wallet: ADDR_A_MIXED,
      storage: refused,
      shape: SHAPE,
      ofrendas: OFRENDAS,
      worlds: WORLDS,
      fetchFn: async (_url, init) => jsonResponse(200, parseBody(init)),
    });
    expect(synced).not.toBeNull();
    expect(synced!.levels['1-1']).toEqual(LP_11_A);
    expect(synced!.worldAt).toEqual({ '1': '1-2' });
    expect(readWalletSlotCached(ADDR_A, refused, SHAPE.levels, OFRENDAS, WORLDS, SHAPE.worlds)).toEqual(synced);

    // Wallet B reads empty (isolated from Wallet A's in-memory cache).
    expect(readWalletSlotCached(ADDR_B, refused, SHAPE.levels, OFRENDAS, WORLDS, SHAPE.worlds)).toEqual(EMPTY_WALLET_SLOT);

    // Direct local write also survives storage refusal.
    const updated: WalletSlot = { ...synced!, levels: { ...synced!.levels, '1-2': LP_12 } };
    saveWalletSlotLocal(ADDR_A, updated, refused);
    expect(readWalletSlotCached(ADDR_A, refused, SHAPE.levels, OFRENDAS, WORLDS, SHAPE.worlds)).toEqual(updated);
  });
});
