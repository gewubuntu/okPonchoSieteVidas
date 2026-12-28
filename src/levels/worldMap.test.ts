import { describe, expect, it } from 'vitest';
import { WORLD_MAP } from '../config/tuning';
import type { LevelProgress, SavedRun } from '../sim/save';
import { levelById, worldLevels } from './index';
import { gameStop, leftOn, mapFrame, mapPick, mapStart, MAP_STOPS, nextPick, retryPick, stopCard, stopOpen, worldHilos, worldOf, worldOpen, type MapEvent, type MapSave } from './worldMap';

const cleared = (hilos = 0, medal: LevelProgress['medal'] = 'bronze', bestSteps = 3600): LevelProgress => ({ hilos: Array.from({ length: 50 }, (_, i) => i < hilos), medal, bestSteps, cleared: true });
const NEW: MapSave = { tutorialPlayed: false, levels: {}, worldLives: {}, worldAt: {}, run: null };
/** The tutorial cleared, the game at 1-1. */
const START: MapSave = { ...NEW, tutorialPlayed: true, levels: { '0-1': cleared(27) } };
const WORLD1 = { '0-1': cleared(50), '1-1': cleared(50), '1-2': cleared(50, 'silver', 11220), '1-3': cleared(38), '1-4': { ...cleared(), hilos: [] } };
/** World 1 and 2-1 cleared, the game at 2-2 with 5 lives, 17 hilos saved there. */
const MIDDLE: MapSave = {
  tutorialPlayed: true, worldLives: { 1: 6, 2: 5 }, worldAt: { 1: '1-1', 2: '2-2' }, run: null,
  levels: { ...WORLD1, '2-1': cleared(50, 'silver'), '2-2': { ...cleared(17), medal: null, bestSteps: null, cleared: false } },
};
/** Every level cleared: World 3's run is back at 3-1. */
const DONE: MapSave = {
  tutorialPlayed: true, worldLives: { 1: 6, 2: 5, 3: 4 }, worldAt: { 1: '1-1', 2: '2-1', 3: '3-1' }, run: null,
  levels: Object.fromEntries(MAP_STOPS.flat().map((id) => [id, cleared(10)])),
};
/** A run saved at 2-2's second ofrenda with 3 lives, where MIDDLE's game stands. */
const RUN: SavedRun = { level: '2-2', checkpoint: 1, lives: 3, livesIn: 5, used: ['ofrenda:2-2-1'], hilos: Array.from({ length: 50 }, () => false), clock: 1800 };
/** The same in 0-1, which the current game has left. */
const OLD: SavedRun = { ...RUN, level: '0-1' };
const openIds = (save: MapSave) => MAP_STOPS.flat().filter((id) => stopOpen(save, id));
/** Where the events lead from `at`, and what comes out. */
const go = (save: MapSave, at: string, events: readonly MapEvent[], portrait = false) => {
  const r = mapFrame({ at, portrait }, events, save);
  return { at: r.state.at, out: r.out === null || r.out === 'back' ? r.out : r.out.entry.id };
};

describe('GDD-UI-07 the stops', () => {
  it('GDD-UI-07 each world has its levels in order, 0-1 before 1-1, and the worlds not built none', () => {
    expect(MAP_STOPS).toEqual([['0-1', '1-1', '1-2', '1-3', '1-4'], ['2-1', '2-2', '2-3', '2-4'], ['3-1', '3-2', '3-3', '3-4'], [], [], [], []]);
    expect(worldOf('0-1')).toBe(0);
    expect(worldOf('3-4')).toBe(2);
  });

  it('GDD-UI-07 the drawing has a place for every stop, in the same order, and a boss in the arenas alone', () => {
    WORLD_MAP.worlds.forEach((w, i) => {
      expect(w.stops.map((s) => s.id)).toEqual(MAP_STOPS[i]);
      expect(w.stops.map((s) => 'boss' in s)).toEqual(w.stops.map((_, k) => k === w.stops.length - 1));
    });
    expect(WORLD_MAP.worlds.length).toBe([1, 2, 3, 4, 5, 6, 7].filter((w) => worldLevels(w).length > 0).length);
  });

  it('GDD-UI-07 a stop is open when it is cleared or the current game stands there, and 0-1 always', () => {
    expect(openIds(NEW)).toEqual(['0-1']);
    expect(openIds(START)).toEqual(['0-1', '1-1']);
    expect(openIds(MIDDLE)).toEqual(['0-1', '1-1', '1-2', '1-3', '1-4', '2-1', '2-2']);
    expect(openIds(DONE)).toEqual(MAP_STOPS.flat());
    // The tutorial skipped by an address and never cleared stays open.
    expect(openIds({ ...NEW, tutorialPlayed: true })).toEqual(['0-1', '1-1']);
  });

  it('GDD-UI-07 a world is open when one of its stops is', () => {
    expect([0, 1, 2, 3, 6].map((w) => worldOpen(NEW, w))).toEqual([true, false, false, false, false]); // by one stop alone
    expect([0, 1, 2, 3, 6].map((w) => worldOpen(START, w))).toEqual([true, false, false, false, false]);
    expect([0, 1, 2, 3, 6].map((w) => worldOpen(MIDDLE, w))).toEqual([true, true, false, false, false]);
    expect([0, 1, 2, 3, 6].map((w) => worldOpen(DONE, w))).toEqual([true, true, true, false, false]);
  });

  it('GDD-UI-07 the map opens where the current game stands, or on the level replayed', () => {
    expect(mapStart(NEW, null)).toBe('0-1');
    expect(mapStart(MIDDLE, null)).toBe('2-2');
    expect(mapStart(MIDDLE, '1-3')).toBe('1-3');
    expect(mapStart(START, '1-3')).toBe('1-1'); // locked in this save
  });

  it('GDD-UI-07 the map opens on the level just left after a replay or with a run saved in it, else where the current game stands', () => {
    expect(leftOn(OLD, '0-1', false)).toBe('0-1');
    expect(leftOn(OLD, '1-1', false)).toBeNull(); // left before its first ofrenda, an older run saved elsewhere
    expect(leftOn(null, '1-1', false)).toBeNull();
    expect(leftOn(OLD, '1-3', true)).toBe('1-3');
    expect(leftOn(null, '1-3', true)).toBe('1-3');
  });
});

describe('GDD-PRG-02 replays: what a pick plays', () => {
  it('GDD-PRG-02 the current game is what Start plays, with its lives', () => {
    expect(gameStop(MIDDLE)).toEqual({ entry: levelById('2-2'), lives: 5 });
    expect(mapPick(MIDDLE, '2-2')).toEqual({ entry: levelById('2-2'), lives: 5, replay: false });
    expect(mapPick(NEW, '0-1')).toEqual({ entry: levelById('0-1'), lives: 7, replay: false });
    // World 3 all cleared: its run is at 3-1 again, always with seven (GDD-LIFE-05), whatever lives are saved.
    expect(mapPick(DONE, '3-1')).toEqual({ entry: levelById('3-1'), lives: 7, replay: false });
  });

  it('GDD-PRG-02 any other open stop is a replay with seven lives, also one of the same world, and a locked one plays nothing', () => {
    expect(mapPick(MIDDLE, '2-1')).toEqual({ entry: levelById('2-1'), lives: 7, replay: true });
    expect(mapPick(MIDDLE, '0-1')).toEqual({ entry: levelById('0-1'), lives: 7, replay: true });
    expect(mapPick(MIDDLE, '2-3')).toBeNull();
    expect(mapPick(DONE, '2-1')).toEqual({ entry: levelById('2-1'), lives: 7, replay: true });
  });

  it("GDD-PRG-02 a run saved in the level the current game stands at is what its stop plays, with the run's lives", () => {
    expect(mapPick({ ...MIDDLE, run: RUN }, '2-2')).toEqual({ entry: levelById('2-2'), lives: 3, replay: false, resume: RUN });
  });

  it('GDD-PRG-02 a run saved in a level the current game has left goes on too, and changes no other pick', () => {
    const save: MapSave = { ...MIDDLE, run: OLD };
    expect(mapPick(save, '0-1')).toEqual({ entry: levelById('0-1'), lives: 3, replay: false, resume: OLD });
    expect(mapPick(save, '2-2')).toStrictEqual({ entry: levelById('2-2'), lives: 5, replay: false });
    expect(mapPick(save, '2-1')).toStrictEqual({ entry: levelById('2-1'), lives: 7, replay: true });
  });

  it('GDD-PRG-02 a run saved in a level the map keeps locked is no way into it', () => {
    const save: MapSave = { ...MIDDLE, run: { ...RUN, level: '2-3' } };
    expect(mapPick(save, '2-3')).toBeNull();
    expect(mapStart(save, leftOn(save.run, '2-3', false))).toBe('2-2');
  });

  it('GDD-PRG-02 Next level after a replay goes on with the saved run where the current game has one', () => {
    const save: MapSave = { ...MIDDLE, run: RUN };
    expect(nextPick(save, levelById('2-1')!, 3, true)).toEqual({ entry: levelById('2-2'), lives: 3, replay: false, resume: RUN });
    // In the current game it is a fresh run of the next level with the lives at the clear: the clear has dropped the run.
    expect(nextPick(save, levelById('2-1')!, 3, false)).toStrictEqual({ entry: levelById('2-2'), lives: 3, replay: false });
  });

  it('GDD-UI-02 Next level in the current game carries the lives within a world and gives seven in the next', () => {
    expect(nextPick(MIDDLE, levelById('2-2')!, 3, false)).toEqual({ entry: levelById('2-3'), lives: 3, replay: false });
    expect(nextPick(MIDDLE, levelById('1-4')!, 3, false)).toEqual({ entry: levelById('2-1'), lives: 7, replay: false });
    expect(nextPick(DONE, levelById('3-4')!, 3, false)).toBeNull();
    expect(nextPick(MIDDLE, levelById('sandbox')!, 3, false)).toBeNull();
  });

  it('GDD-PRG-02 Next level after a replay is what the map plays there: a replay, the current game with its lives, or nothing', () => {
    expect(nextPick(MIDDLE, levelById('1-2')!, 3, true)).toEqual({ entry: levelById('1-3'), lives: 7, replay: true });
    expect(nextPick(MIDDLE, levelById('2-1')!, 3, true)).toEqual({ entry: levelById('2-2'), lives: 5, replay: false });
    expect(nextPick(DONE, levelById('3-4')!, 3, true)).toBeNull();
    // 2-1 and 2-2 cleared, then out of lives in 2-3: the game is back at 2-1, and past the replayed 2-2 the map is locked.
    const back: MapSave = { ...MIDDLE, worldLives: { 1: 6, 2: 0 }, worldAt: { 1: '1-1', 2: '2-1' }, levels: { ...MIDDLE.levels, '2-2': cleared(17) } };
    expect(nextPick(back, levelById('2-2')!, 3, true)).toBeNull();
  });

  it('GDD-PRG-02 Retry of a replay is a replay again with seven, and Retry in the current game keeps the lives at the clear', () => {
    expect(retryPick(levelById('1-2')!, 3, true)).toEqual({ entry: levelById('1-2'), lives: 7, replay: true });
    expect(retryPick(levelById('1-2')!, 3, false)).toEqual({ entry: levelById('1-2'), lives: 3, replay: false });
    // The tutorial is outside the seven worlds: its lives carry nowhere (GDD-LIFE-05).
    expect(retryPick(levelById('0-1')!, 3, false)).toEqual({ entry: levelById('0-1'), lives: 7, replay: false });
  });
});

describe('GDD-UI-07 what a press does', () => {
  it('GDD-UI-07 left and right step over the open stops and past a world into the next open one, and stop at both ends', () => {
    expect(go(MIDDLE, '1-2', ['left']).at).toBe('1-1');
    expect(go(MIDDLE, '1-4', ['right']).at).toBe('2-1');
    expect(go(MIDDLE, '2-1', ['left']).at).toBe('1-4');
    expect(go(MIDDLE, '2-2', ['right']).at).toBe('2-2'); // 2-3 is locked, and so is World 3
    expect(go(MIDDLE, '0-1', ['left']).at).toBe('0-1');
    expect(go(MIDDLE, '0-1', ['right', 'right', 'right']).at).toBe('1-3');
  });

  it('GDD-UI-07 left and right pass over a locked stop between two open ones', () => {
    // 1-2 cleared and 1-1 not (an address): the game stands at 1-1, 1-2 stays open; with World 1 at 1-3, 1-1 is a gap.
    const gap: MapSave = { ...START, worldAt: { 1: '1-3' }, worldLives: { 1: 4 }, levels: { '1-2': cleared() } };
    expect(openIds(gap)).toEqual(['0-1', '1-2', '1-3']);
    expect(go(gap, '0-1', ['right']).at).toBe('1-2');
    expect(go(gap, '1-2', ['left']).at).toBe('0-1');
  });

  it('GDD-UI-07 up and down change the world: to where the current game stands there, else to its first open stop', () => {
    expect(go(MIDDLE, '2-2', ['worldBefore']).at).toBe('0-1');
    expect(go(MIDDLE, '1-3', ['worldAfter']).at).toBe('2-2');
    expect(go(MIDDLE, '2-2', ['worldAfter']).at).toBe('2-2');
    expect(go(MIDDLE, '1-3', ['worldBefore']).at).toBe('1-3');
    expect(go(DONE, '1-3', ['worldAfter']).at).toBe('2-1');
    expect(go(DONE, '1-3', ['worldAfter', 'worldAfter']).at).toBe('3-1');
  });

  it('GDD-UI-07 a tap on an open stop goes there and a second plays it; a locked stop or pennant does nothing', () => {
    expect(go(MIDDLE, '2-2', [{ stop: '2-1' }])).toEqual({ at: '2-1', out: null });
    expect(go(MIDDLE, '2-2', [{ stop: '2-2' }])).toEqual({ at: '2-2', out: '2-2' });
    expect(go(MIDDLE, '2-2', [{ stop: '2-1' }, { stop: '2-1' }])).toEqual({ at: '2-1', out: '2-1' });
    expect(go(MIDDLE, '2-2', [{ stop: '2-3' }])).toEqual({ at: '2-2', out: null });
    expect(go(MIDDLE, '2-2', [{ world: 2 }])).toEqual({ at: '2-2', out: null });
    expect(go(MIDDLE, '2-2', [{ world: 6 }])).toEqual({ at: '2-2', out: null });
  });

  it('GDD-UI-07 a tap on an open pennant changes the world, and on the shown one does nothing', () => {
    expect(go(MIDDLE, '2-1', [{ world: 0 }])).toEqual({ at: '0-1', out: null });
    expect(go(MIDDLE, '1-3', [{ world: 1 }])).toEqual({ at: '2-2', out: null });
    expect(go(MIDDLE, '2-1', [{ world: 1 }])).toEqual({ at: '2-1', out: null });
  });

  it('GDD-UI-07 the presses of one frame count in order, and nothing after a pick or the way back', () => {
    expect(go(MIDDLE, '2-2', ['left', 'play'])).toEqual({ at: '2-1', out: '2-1' });
    expect(go(MIDDLE, '2-2', ['play', 'left'])).toEqual({ at: '2-2', out: '2-2' });
    expect(go(MIDDLE, '2-2', ['back', 'play'])).toEqual({ at: '2-2', out: 'back' });
    expect(go(MIDDLE, '2-2', ['play', 'back']).out).toBe('2-2');
  });

  it('GDD-UI-07 upright nothing is picked until the phone is sideways again', () => {
    const events: readonly MapEvent[] = ['left', 'right', 'worldBefore', 'worldAfter', 'play', 'back', { stop: '2-1' }, { stop: '2-2' }, { world: 0 }];
    for (const e of events) expect(go(MIDDLE, '2-2', [e], true), JSON.stringify(e)).toEqual({ at: '2-2', out: null });
    expect(go(MIDDLE, '2-2', ['portrait', 'play', 'landscape'])).toEqual({ at: '2-2', out: null });
    expect(go(MIDDLE, '2-2', ['landscape', 'play'], true).out).toBe('2-2');
    expect(mapFrame({ at: '2-2', portrait: false }, ['portrait'], MIDDLE).state.portrait).toBe(true);
    expect(mapFrame({ at: '2-2', portrait: true }, [], MIDDLE).state.portrait).toBe(true);
  });
});

describe('GDD-UI-07 the panel', () => {
  it('GDD-UI-07 a cleared level shows what is saved and says Replay, with seven lives', () => {
    expect(stopCard(MIDDLE, '1-2')).toEqual({ hilos: { have: 50, of: 50 }, bestSteps: 11220, medal: 'silver', lives: 7, again: true, continues: false });
  });

  it('GDD-UI-07 where the current game stands it says Play with its lives, cleared before or not', () => {
    expect(stopCard(MIDDLE, '2-2')).toEqual({ hilos: { have: 17, of: 50 }, bestSteps: null, medal: null, lives: 5, again: false, continues: false });
    expect(stopCard(DONE, '3-1')).toMatchObject({ lives: 7, again: false, medal: 'bronze' });
  });

  it('GDD-UI-07 an arena has no hilos, and 0-1 never cleared says Play', () => {
    expect(stopCard(MIDDLE, '1-4').hilos).toBeNull();
    expect(stopCard({ ...NEW, tutorialPlayed: true }, '0-1')).toEqual({ hilos: { have: 0, of: 50 }, bestSteps: null, medal: null, lives: 7, again: false, continues: false });
  });

  it("GDD-UI-07 the panel says Continue, with the run's lives, where a run is saved in the current game's level", () => {
    expect(stopCard({ ...MIDDLE, run: RUN }, '2-2')).toEqual({ hilos: { have: 17, of: 50 }, bestSteps: null, medal: null, lives: 3, again: false, continues: true });
    // And in a level the current game has left, which has no Replay then; the game's own stop is as before.
    expect(stopCard({ ...MIDDLE, run: OLD }, '0-1')).toMatchObject({ lives: 3, again: false, continues: true });
    expect(stopCard({ ...MIDDLE, run: OLD }, '2-2')).toMatchObject({ lives: 5, continues: false });
  });

  it("GDD-UI-07 a world's hilos are the saved ones out of all it has, 0-1's in World 1", () => {
    expect(worldHilos(MIDDLE, 0)).toEqual({ have: 188, of: 200 });
    expect(worldHilos(MIDDLE, 1)).toEqual({ have: 67, of: 150 });
    expect(worldHilos(MIDDLE, 2)).toEqual({ have: 0, of: 150 });
  });
});
