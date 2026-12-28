// GDD-UI-07: the world map's rules: which levels are its stops, which of them are open, what a press or a tap does and what a pick plays.
// GDD-PRG-02: what counts as a replay, and the pick that goes on with the saved run. Pure, no Phaser; `src/scenes/MapScene.ts` draws it and hands the events over.
import { LIVES_MAX, WORLD_MAP } from '../config/tuning';
import type { Medal } from '../sim/results';
import type { LevelProgress, SavedRun } from '../sim/save';
import { TUTORIAL_ID, levelById, livesInto, startLevel, worldLevels, type LevelEntry, type StartPick, type StartSave } from './index';

/** What a pick reads of the save: what "Start" reads, and the saved run (GDD-PRG-02). */
export interface PickSave extends StartSave {
  readonly run: SavedRun | null;
}

/** What the map reads of the save: what a pick reads, with each level's hilos, medal and best time. */
export interface MapSave extends PickSave {
  readonly levels: Readonly<Record<string, LevelProgress>>;
}

/** GDD-PRG-02: a level to play and the lives it starts with; a `replay` leaves the current game alone. */
export interface MapPick extends StartPick {
  readonly replay: boolean;
  /** GDD-PRG-02: the saved run it goes on with. */
  readonly resume?: SavedRun;
}

/** GDD-PRG-02: where the current game stands: the level "Start" plays and its lives, an address left out. */
export const gameStop = (save: StartSave): StartPick => startLevel('', save);

/** GDD-UI-07: whether a level's stop is open: cleared, where the current game stands, or the tutorial, which has no other way in. */
export const stopOpen = (save: StartSave, id: string): boolean => id === TUTORIAL_ID || save.levels[id]?.cleared === true || gameStop(save).entry.id === id;

/**
 * GDD-UI-07, GDD-PRG-02: what a pick of this stop plays: the saved run where it is this level's, else the current game where it stands, else a
 * replay with seven lives; null where the stop is locked.
 */
export function mapPick(save: PickSave, id: string): MapPick | null {
  if (!stopOpen(save, id)) return null;
  if (save.run?.level === id) return { entry: levelById(id)!, lives: save.run.lives, replay: false, resume: save.run };
  const game = gameStop(save);
  return game.entry.id === id ? { ...game, replay: false } : { entry: levelById(id)!, lives: LIVES_MAX, replay: true };
}

/**
 * GDD-UI-02, GDD-PRG-02: what "Next level" plays after a clear of `entry` with `lives` left, `save` holding that clear: the level it names,
 * with the lives that carry; after a replay the same as a pick of that level on the map. Null where there is none, or the map keeps it locked.
 */
export function nextPick(save: PickSave, entry: LevelEntry, lives: number, replay: boolean): MapPick | null {
  if (entry.next === undefined) return null;
  if (replay) return mapPick(save, entry.next);
  const next = levelById(entry.next)!;
  return { entry: next, lives: livesInto(entry, next, lives), replay: false };
}

/** GDD-UI-02, GDD-PRG-02: what "Retry" plays after a clear of `entry` with `lives` left: the level again with those lives (GDD-LIFE-05), or after a replay a replay again, with seven. */
export const retryPick = (entry: LevelEntry, lives: number, replay: boolean): MapPick => ({ entry, lives: replay ? LIVES_MAX : livesInto(entry, entry, lives), replay });

/** GDD-UI-07: each world's stops, left to right, in the worlds' order: its levels, the tutorial before World 1's. A world not built has none. */
export const MAP_STOPS: readonly (readonly string[])[] = Array.from({ length: WORLD_MAP.pennant.count }, (_, i) =>
  (i === 0 ? [...worldLevels(0), ...worldLevels(1)] : worldLevels(i + 1)).map((e) => e.id),
);

/** The place in `MAP_STOPS` of a stop's world. */
export const worldOf = (id: string): number => MAP_STOPS.findIndex((ids) => ids.includes(id));

const openStops = (save: StartSave, world: number): readonly string[] => (MAP_STOPS[world] ?? []).filter((id) => stopOpen(save, id));

/** GDD-UI-07: whether a world is open: one of its stops is. */
export const worldOpen = (save: StartSave, world: number): boolean => openStops(save, world).length > 0;

/** GDD-UI-07: the stop the map shows Poncho on: `on` where it is open, else where the current game stands. */
export const mapStart = (save: StartSave, on: string | null): string => (on !== null && stopOpen(save, on) ? on : gameStop(save).entry.id);

/** GDD-UI-07: the level the map opens on (`mapStart`) as `id` is left: that one after a replay or with a run saved in it, else null. */
export const leftOn = (run: SavedRun | null, id: string, replay: boolean): string | null => (replay || run?.level === id ? id : null);

/**
 * GDD-UI-07: what the map is told, by any device: a step along the stops, a change of world, the stop played, the way back, a tap on a stop or
 * a pennant (by its place), and a phone turned upright or sideways.
 */
export type MapEvent = 'left' | 'right' | 'worldBefore' | 'worldAfter' | 'play' | 'back' | 'portrait' | 'landscape' | { readonly stop: string } | { readonly world: number };

export interface MapState {
  /** The stop Poncho stands at or is going to. */
  readonly at: string;
  /** A phone held upright: nothing is picked until it is turned sideways. */
  readonly portrait: boolean;
}

/** The next open world from `world`, `by` 1 or -1 at a time, or null. */
function openWorldFrom(save: StartSave, world: number, by: 1 | -1): number | null {
  for (let w = world + by; w >= 0 && w < MAP_STOPS.length; w += by) if (worldOpen(save, w)) return w;
  return null;
}

/** GDD-UI-07: the stop a change of world leads to: where the current game stands if that is there, else the first open one. */
function arrival(save: StartSave, world: number): string {
  const open = openStops(save, world);
  const game = gameStop(save).entry.id;
  return open.includes(game) ? game : open[0]!;
}

/** GDD-UI-07: one step left or right: the open stop before or after in the world, else the nearest one of the open world beyond. */
function step(save: StartSave, at: string, by: 1 | -1): string {
  const world = worldOf(at);
  const open = openStops(save, world);
  const beside = open[open.indexOf(at) + by];
  if (beside !== undefined) return beside;
  const next = openWorldFrom(save, world, by);
  return next === null ? at : openStops(save, next).at(by > 0 ? 0 : -1)!;
}

/**
 * GDD-UI-07: one frame of events, in order. A pick or the way back ends the frame, but for the phone's turning; upright only that is read. A tap on
 * the stop Poncho stands at, or is going to, plays it; a tap on a locked stop or pennant does nothing.
 */
export function mapFrame(state: MapState, events: readonly MapEvent[], save: PickSave): { state: MapState; out: MapPick | 'back' | null } {
  let { at, portrait } = state;
  let out: MapPick | 'back' | null = null;
  for (const e of events) {
    if (e === 'portrait' || e === 'landscape') portrait = e === 'portrait';
    else if (portrait || out !== null) continue;
    else if (e === 'left' || e === 'right') at = step(save, at, e === 'left' ? -1 : 1);
    else if (e === 'worldBefore' || e === 'worldAfter') {
      const world = openWorldFrom(save, worldOf(at), e === 'worldBefore' ? -1 : 1);
      if (world !== null) at = arrival(save, world);
    } else if (e === 'back') out = 'back';
    else if (e === 'play' || ('stop' in e && e.stop === at)) out = mapPick(save, at);
    else if ('stop' in e) at = stopOpen(save, e.stop) ? e.stop : at;
    else if (e.world !== worldOf(at) && worldOpen(save, e.world)) at = arrival(save, e.world);
  }
  return { state: { at, portrait }, out };
}

/**
 * GDD-UI-07: what the panel says of a stop: its hilos (null where the level has none), best time, medal, the lives it starts with and whether its
 * plate says "Replay" or "Continue".
 */
export interface StopCard {
  readonly hilos: { readonly have: number; readonly of: number } | null;
  readonly bestSteps: number | null;
  readonly medal: Medal | null;
  readonly lives: number;
  readonly again: boolean;
  readonly continues: boolean;
}

const hilosOf = (id: string): number => levelById(id)!.level.hilos?.length ?? 0;
const hilosHad = (save: MapSave, id: string): number => (save.levels[id]?.hilos ?? []).filter(Boolean).length;

/** GDD-UI-07: the card of an open stop. */
export function stopCard(save: MapSave, id: string): StopCard {
  const saved = save.levels[id];
  const pick = mapPick(save, id)!;
  const of = hilosOf(id);
  return { hilos: of === 0 ? null : { have: hilosHad(save, id), of }, bestSteps: saved?.bestSteps ?? null, medal: saved?.medal ?? null, lives: pick.lives, again: pick.replay && saved?.cleared === true, continues: pick.resume !== undefined };
}

/** GDD-UI-07: the hilos saved in a world and how many it has. */
export const worldHilos = (save: MapSave, world: number): { have: number; of: number } => {
  const ids = MAP_STOPS[world]!;
  return { have: ids.reduce((n, id) => n + hilosHad(save, id), 0), of: ids.reduce((n, id) => n + hilosOf(id), 0) };
};
