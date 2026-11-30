import { describe, expect, it } from 'vitest';
import { EMPTY_SAVE, GAME_SAVE, mergeSaves, readSent, readStored, saveJson, SAVE_REASON, type WalletSave } from './saves';

const NOW = 1795262400000; // NOON of the route fixture
/** A 50-hilo text: `s`, then zeros. */
const H = (s: string): string => s.padEnd(50, '0');
const lv = (o: Partial<{ hilos: unknown; medal: unknown; bestSteps: unknown; cleared: unknown }> = {}): Record<string, unknown> => ({ hilos: H(''), medal: null, bestSteps: null, cleared: false, ...o });
const run = (o: Partial<{ lives: unknown; at: unknown; savedAt: unknown }> = {}): Record<string, unknown> => ({ lives: 3, at: '1-2', savedAt: NOW - 2000, ...o });
const flags = (text: string): boolean[] => text.split('').map((c) => c === '1');
/** A level of a save, as the merge reads it. */
const level = (hilos: string, medal: 'bronze' | 'silver' | 'gold' | null, bestSteps: number | null, cleared: boolean): WalletSave['levels'][string] => ({ hilos: flags(H(hilos)), medal, bestSteps, cleared });
const saveOf = (levels: WalletSave['levels'], worlds: WalletSave['worlds'] = {}): WalletSave => ({ levels, worlds });
const proto = (text: string): unknown => JSON.parse(text);
const without = (entry: Record<string, unknown>, key: string): Record<string, unknown> => Object.fromEntries(Object.entries(entry).filter(([k]) => k !== key));
const at = (lives: number, where: string, savedAt: number): WalletSave['worlds'][string] => ({ lives, at: where, savedAt });
const sentOk = (levels: unknown, worlds: unknown, now = NOW): WalletSave => {
  const read = readSent(levels, worlds, GAME_SAVE, now);
  if (!read.ok) throw new Error(`the save did not read: ${read.reason}`);
  return read.save;
};

describe('GDD-TEC-10 the save as sent', () => {
  it('reads a level and a world as sent', () => {
    const read = sentOk({ '1-1': lv({ hilos: H('101'), medal: 'gold', bestSteps: 900, cleared: true }), '1-4': lv({ hilos: '' }) }, { '1': run() });
    expect(read.levels['1-1']).toEqual({ hilos: [true, false, true, ...Array<boolean>(47).fill(false)], medal: 'gold', bestSteps: 900, cleared: true });
    expect(read.levels['1-4']?.hilos).toEqual([]);
    expect(read.worlds['1']).toEqual({ lives: 3, at: '1-2', savedAt: NOW - 2000 });
  });

  it('empty levels and worlds read as the empty save', () => {
    expect(readSent({}, {}, GAME_SAVE, NOW)).toEqual({ ok: true, save: { levels: {}, worlds: {} } });
  });

  const R = SAVE_REASON;
  // Each row: its name (unique, so a mutant names one row), the levels, the worlds, the reason.
  const refusals: [string, unknown, unknown, string][] = [
    ['levels null', null, {}, R.levels],
    ['levels an array', [], {}, R.levels],
    ['levels a string', 'x', {}, R.levels],
    ['worlds null', {}, null, R.worlds],
    ['worlds an array', {}, [], R.worlds],
    ['level key 1-5', { '1-5': lv() }, {}, R.noLevel],
    ['level key lab-3c, a test level', { 'lab-3c': lv() }, {}, R.noLevel],
    ['level key toString', { toString: lv() }, {}, R.noLevel],
    ['level key __proto__', proto('{"__proto__":{"hilos":"","medal":null,"bestSteps":null,"cleared":false}}'), {}, R.noLevel],
    ['level key empty', { '': lv() }, {}, R.noLevel],
    ['hilos of 49 chars', { '1-1': lv({ hilos: '0'.repeat(49) }) }, {}, R.level],
    ['hilos of 51 chars', { '1-1': lv({ hilos: '0'.repeat(51) }) }, {}, R.level],
    // L-102: far over the bound, within the 64 KiB body limit.
    ['hilos of 60000 chars', { '1-1': lv({ hilos: '0'.repeat(60000) }) }, {}, R.level],
    ['hilos of 50 chars with a 2', { '1-1': lv({ hilos: H('2') }) }, {}, R.level],
    ['hilos a number', { '1-1': lv({ hilos: 50 }) }, {}, R.level],
    ['hilos empty for 1-1', { '1-1': lv({ hilos: '' }) }, {}, R.level],
    ['hilos of one char for 1-4', { '1-4': lv({ hilos: '0' }) }, {}, R.level],
    ['medal platinum', { '1-1': lv({ medal: 'platinum' }) }, {}, R.level],
    ['medal Gold', { '1-1': lv({ medal: 'Gold' }) }, {}, R.level],
    ['medal 0', { '1-1': lv({ medal: 0 }) }, {}, R.level],
    ['bestSteps 0', { '1-1': lv({ bestSteps: 0 }) }, {}, R.level],
    ['bestSteps -1', { '1-1': lv({ bestSteps: -1 }) }, {}, R.level],
    ['bestSteps 1.5', { '1-1': lv({ bestSteps: 1.5 }) }, {}, R.level],
    ['bestSteps a text', { '1-1': lv({ bestSteps: '900' }) }, {}, R.level],
    ['bestSteps 2 to the 53', { '1-1': lv({ bestSteps: 2 ** 53 }) }, {}, R.level],
    ['cleared a text', { '1-1': lv({ cleared: 'true' }) }, {}, R.level],
    ['cleared 1', { '1-1': lv({ cleared: 1 }) }, {}, R.level],
    ['cleared null', { '1-1': lv({ cleared: null }) }, {}, R.level],
    ['a level with a fifth key', { '1-1': { ...lv(), x: 1 } }, {}, R.level],
    ['a level missing cleared', { '1-1': without(lv(), 'cleared') }, {}, R.level],
    ['a level that is an array', { '1-1': [] }, {}, R.level],
    ['a level that is null', { '1-1': null }, {}, R.level],
    ['hilos an empty array for 1-4', { '1-4': lv({ hilos: [] }) }, {}, R.level],
    ['world key 0', {}, { '0': run() }, R.noWorld],
    ['world key 4', {}, { '4': run() }, R.noWorld],
    ['world key 01', {}, { '01': run() }, R.noWorld],
    ['world key toString', {}, { toString: run() }, R.noWorld],
    ['lives 8', {}, { '1': run({ lives: 8 }) }, R.world],
    ['lives -1', {}, { '1': run({ lives: -1 }) }, R.world],
    ['lives 1.5', {}, { '1': run({ lives: 1.5 }) }, R.world],
    ['lives a text', {}, { '1': run({ lives: '3' }) }, R.world],
    ['at another world\'s level 2-1', {}, { '1': run({ at: '2-1' }) }, R.world],
    ['at a level that is none, 1-5', {}, { '1': run({ at: '1-5' }) }, R.world],
    ['at a number', {}, { '1': run({ at: 3 }) }, R.world],
    ['savedAt -1', {}, { '1': run({ savedAt: -1 }) }, R.world],
    ['savedAt 1.5', {}, { '1': run({ savedAt: 1.5 }) }, R.world],
    ['savedAt 2 to the 53', {}, { '1': run({ savedAt: 2 ** 53 }) }, R.world],
    ['savedAt a text', {}, { '1': run({ savedAt: '1' }) }, R.world],
    ['a world with a fourth key', {}, { '1': { ...run(), x: 1 } }, R.world],
    ['a world missing savedAt', {}, { '1': without(run(), 'savedAt') }, R.world],
    ['a world that is null', {}, { '1': null }, R.world],
  ];
  it.each(refusals)('refuses: %s', (_name, levels, worlds, reason) => {
    expect(readSent(levels, worlds, GAME_SAVE, NOW)).toEqual({ ok: false, reason });
  });

  it('the bounds that read: lives 0 and 7, bestSteps 1, savedAt 0, and a stamp of 2 to the 53 minus 1 with no time bound', () => {
    expect(sentOk({}, { '1': run({ lives: 0 }) }).worlds['1']?.lives).toBe(0);
    expect(sentOk({}, { '1': run({ lives: 7 }) }).worlds['1']?.lives).toBe(7);
    expect(sentOk({ '1-1': lv({ bestSteps: 1 }) }, {}).levels['1-1']?.bestSteps).toBe(1);
    expect(sentOk({}, { '1': run({ savedAt: 0 }) }).worlds['1']?.savedAt).toBe(0);
    expect(sentOk({}, { '1': run({ savedAt: 2 ** 53 - 1 }) }, Number.POSITIVE_INFINITY).worlds['1']?.savedAt).toBe(2 ** 53 - 1);
  });

  it('every medal reads, bronze and silver as gold does', () => {
    expect(sentOk({ '1-1': lv({ medal: 'bronze' }) }, {}).levels['1-1']?.medal).toBe('bronze');
    expect(sentOk({ '1-1': lv({ medal: 'silver' }) }, {}).levels['1-1']?.medal).toBe('silver');
    expect(sentOk({ '1-1': lv({ medal: 'gold' }) }, {}).levels['1-1']?.medal).toBe('gold');
  });

  it('every saved level and world reads with the hilo count and the level ids of the game', () => {
    const all = Object.fromEntries(Object.entries(GAME_SAVE.levels).map(([id, count]) => [id, lv({ hilos: '1'.repeat(count) })]));
    expect(Object.keys(sentOk(all, { '1': run(), '2': run({ at: '2-4' }), '3': run({ at: '3-1' }) }).levels)).toHaveLength(13);
    expect(sentOk({ '0-1': lv() }, {}).levels['0-1']?.hilos).toHaveLength(50);
  });

  it('a world\'s run stamped later than the server\'s time is left out, the rest read', () => {
    const read = sentOk({ '1-1': lv({ cleared: true }) }, { '1': run({ savedAt: NOW + 1 }), '2': run({ at: '2-1', savedAt: NOW }) });
    expect(read.worlds).toEqual({ '2': { lives: 3, at: '2-1', savedAt: NOW } });
    expect(read.levels['1-1']?.cleared).toBe(true);
  });

  it('a level refused is checked before a world', () => {
    expect(readSent({ '1-5': lv() }, { '9': run() }, GAME_SAVE, NOW)).toEqual({ ok: false, reason: SAVE_REASON.noLevel });
    expect(readSent({ '1-1': lv({ hilos: '' }) }, { '1': { x: 1 } }, GAME_SAVE, NOW)).toEqual({ ok: false, reason: SAVE_REASON.level });
  });
});

describe('GDD-TEC-10 the merge, best of both', () => {
  it('levels merge by mergeLevels', () => {
    const kept = saveOf({ '1-1': level('1', 'bronze', 900, true), '1-3': level('1', null, null, false) });
    const sent = saveOf({ '1-1': level('01', 'gold', 1200, false), '1-2': level('', 'silver', 700, true) });
    const merged = mergeSaves(kept, sent);
    expect(merged.levels['1-1']).toEqual({ hilos: flags(H('11')), medal: 'gold', bestSteps: 900, cleared: true });
    expect(merged.levels['1-2']).toEqual(sent.levels['1-2']);
    expect(merged.levels['1-3']).toEqual(kept.levels['1-3']);
  });

  it('of one world\'s two runs the later stamped is kept', () => {
    const early = at(3, '1-2', NOW - 2000);
    const late = at(6, '1-3', NOW - 1000);
    expect(mergeSaves(saveOf({}, { '1': early }), saveOf({}, { '1': late })).worlds['1']).toEqual(late);
    expect(mergeSaves(saveOf({}, { '1': late }), saveOf({}, { '1': early })).worlds['1']).toEqual(late);
  });

  it('of two runs stamped the same the kept one stays', () => {
    const merged = mergeSaves(saveOf({}, { '1': at(3, '1-2', NOW - 1000) }), saveOf({}, { '1': at(6, '1-3', NOW - 1000) }));
    expect(merged.worlds['1']).toEqual(at(3, '1-2', NOW - 1000));
  });

  it('a world in one save only is taken from it', () => {
    const merged = mergeSaves(saveOf({}, { '1': at(3, '1-2', NOW - 2000) }), saveOf({}, { '2': at(5, '2-1', NOW - 1000) }));
    expect(merged.worlds).toEqual({ '1': at(3, '1-2', NOW - 2000), '2': at(5, '2-1', NOW - 1000) });
  });

  it('GDD-TEC-10 Open Question 53 (e) nothing to use up: an empty first save then progress', () => {
    const s = saveOf({ '1-1': level('1', 'gold', 900, true) }, { '1': at(3, '1-2', NOW - 2000) });
    expect(mergeSaves(mergeSaves(EMPTY_SAVE, EMPTY_SAVE), s)).toEqual(s);
    expect(mergeSaves(EMPTY_SAVE, s)).toEqual(s);
  });
});

describe('GDD-TEC-10 the save as kept', () => {
  const s = saveOf({ '1-1': level('1010', 'gold', 900, true), '1-4': { hilos: [], medal: null, bestSteps: null, cleared: false } }, { '3': { lives: 4, at: '3-4', savedAt: 0 } });

  it('saveJson then readStored gives the save back', () => {
    expect(readStored(JSON.stringify(saveJson(s)), GAME_SAVE)).toEqual(s);
  });

  it('saveJson writes the format', () => {
    const one = saveOf({ '1-1': level('1010', 'gold', 900, true) }, { '1': { lives: 3, at: '1-2', savedAt: NOW - 2000 } });
    expect(JSON.stringify(saveJson(one))).toBe(`{"levels":{"1-1":{"hilos":"${H('1010')}","medal":"gold","bestSteps":900,"cleared":true}},"worlds":{"1":{"lives":3,"at":"1-2","savedAt":${NOW - 2000}}}}`);
  });

  it.each([
    ['a text that is not JSON', '{'],
    ['an array', '[]'],
    ['null', 'null'],
    ['no worlds key', '{"levels":{}}'],
    ['a third key', '{"levels":{},"worlds":{},"x":1}'],
    ['a level the game does not save', `{"levels":{"1-5":{"hilos":"","medal":null,"bestSteps":null,"cleared":false}},"worlds":{}}`],
  ])('a stored row that does not read throws: %s', (_name, text) => {
    expect(() => readStored(text, GAME_SAVE)).toThrow('a stored save does not read');
  });

  it('a stored run stamped after now still reads', () => {
    const later = saveOf({}, { '1': { lives: 3, at: '1-2', savedAt: NOW + 10 ** 9 } });
    expect(readStored(JSON.stringify(saveJson(later)), GAME_SAVE)).toEqual(later);
  });
});
