// GDD-UI-02, GDD-PRG-03: what the level clear screen says: the clear time, the medal, how many lines have appeared and the results
// menu. Pure logic, no Phaser (GDD-TEC-02). The scene draws it.
import { BASE_WIDTH, GAME_OVER, MEDAL, RESULTS, RESULTS_BLOCK, SPRITE_FRAME, TICK_HZ, UI_PANEL } from '../config/tuning';
import { hilosCollected } from './hilo';
import { pauseEvent, PLAYING, type PauseEvent, type PauseState } from './pause';
import type { Level, RunState } from './run';
import type { Settings } from './settings';

export type Medal = 'bronze' | 'silver' | 'gold';

/** The longest time shown, 99:59, in whole seconds. */
const MAX_SECONDS = 99 * 60 + 59;

/** GDD-UI-02: the clear time's m:ss, rounded down, 99:59 at most. */
function minutes(steps: number): string {
  const seconds = Math.min(MAX_SECONDS, Math.floor(steps / TICK_HZ));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** GDD-UI-02: the clear time as "2:14", from the steps counted: minutes and whole seconds, rounded down, 99:59 at most. */
export const clearTime = (steps: number): string => minutes(steps);

/**
 * GDD-UI-02: what the time line adds after the time: nothing for a level cleared the first time (`bestBefore` null), the new-best
 * mark when this run is shorter than the saved best, else the saved best as "Best 1:58" (an equal time is no new best).
 */
export function bestTimeSuffix(steps: number, bestBefore: number | null, words: { best: string; newBest: string }): string {
  if (bestBefore === null) return '';
  return steps < bestBefore ? words.newBest : `${words.best} ${minutes(bestBefore)}`;
}

/** The medals from worst to best. */
const MEDAL_ORDER: readonly Medal[] = ['bronze', 'silver', 'gold'];

/** How good a medal is: none (null) is -1, below bronze. */
const rank = (m: Medal | null): number => (m === null ? -1 : MEDAL_ORDER.indexOf(m));

/** GDD-PRG-02: the better of two medals; none (null) is worse than any. */
export const betterMedal = (a: Medal | null, b: Medal | null): Medal | null => (rank(b) > rank(a) ? b : a);

/** GDD-UI-02: what the medal line adds: the new-best mark when `m` is better than a saved medal, else nothing (a first clear has none). */
export const medalSuffix = (m: Medal, before: Medal | null, newBest: string): string => (before !== null && rank(m) > rank(before) ? newBest : '');

/**
 * GDD-PRG-03: gold for every hilo and at most `goldLivesLost` lives lost in the level (the lives the run started with less those at the
 * exit, so a life won back counts against one lost), silver for every hilo, bronze otherwise.
 */
export function medal(run: RunState, level: Level): Medal {
  const all = hilosCollected(run.hilosTaken) === (level.hilos?.length ?? 0);
  if (all && run.livesIn - run.lives.lives <= MEDAL.goldLivesLost) return 'gold';
  return all ? 'silver' : 'bronze';
}

/** GDD-UI-02: how many of the hilo, time and medal lines are shown, 0 to 3. A press that skipped the reveal shows all three. */
export function revealedLines(run: RunState): number {
  if (run.revealAll) return RESULTS.revealSteps.length;
  return RESULTS.revealSteps.filter((s) => s <= run.wait).length;
}

/**
 * GDD-ART-07: every x of the clear screen's block, from its texts' widths (0 for a line that adds nothing): the medal's left, the column of
 * lines `columnPx` right of it, the hilo and time texts behind their icons, and what the time and medal lines add after their text. The medal
 * and the widest line are centred together on `middle`.
 */
export function resultsBlock(
  widths: { hilos: number; time: number; timeMore: number; medal: number; medalMore: number },
  middle: number,
): { medalX: number; columnX: number; textX: number; timeMoreX: number; medalMoreX: number } {
  const { columnPx, iconPx, morePx } = RESULTS_BLOCK;
  const more = (w: number) => (w > 0 ? morePx + w : 0);
  const widest = Math.max(iconPx + widths.hilos, iconPx + widths.time + more(widths.timeMore), widths.medal + more(widths.medalMore));
  const medalX = Math.round(middle - (columnPx + widest) / 2);
  const columnX = medalX + columnPx;
  const textX = columnX + iconPx;
  return { medalX, columnX, textX, timeMoreX: textX + widths.time + morePx, medalMoreX: columnX + widths.medal + morePx };
}

/**
 * GDD-ART-07: how far right of the middle the clear screen's panel stands so as not to lie over Poncho, whose frame is centred on screen x
 * `ponchoX`: 0 while they are apart; else away from him until its edge is at his frame's, leftwards from the screen's middle on and rightwards
 * short of it, but never closer than `panelEdgePx` to the screen's edge. Whole px.
 */
export function resultsShift(ponchoX: number): number {
  const half = SPRITE_FRAME / 2;
  const left = (BASE_WIDTH - UI_PANEL.results.w) / 2;
  const right = left + UI_PANEL.results.w;
  if (ponchoX + half <= left || ponchoX - half >= right) return 0;
  const most = left - RESULTS_BLOCK.panelEdgePx; // the same room on either side, the panel being centred
  if (ponchoX >= BASE_WIDTH / 2) return Math.max(-most, Math.floor(ponchoX - half - right));
  return Math.min(most, Math.ceil(ponchoX + half - left));
}

export type ResultsItem = 'next' | 'retry' | 'quit';
const ITEMS: readonly ResultsItem[] = ['next', 'retry', 'quit'];

export interface ResultsMenu {
  readonly choice: ResultsItem;
}

/** GDD-UI-02: the menu opens on "Next level", or on "Retry" where the level names no next level (that row is greyed out). */
export const openResults = (hasNext: boolean): ResultsMenu => ({ choice: hasNext ? 'next' : 'retry' });

/** GDD-UI-02: whether the results menu is up: on the level clear screen from its first 1.0 s on. */
export const resultsShown = (run: RunState): boolean => run.phase === 'clear' && run.wait >= GAME_OVER.lockoutSteps;

/**
 * GDD-UI-02: one frame of events on the level clear screen while the results menu is up, in order, threaded through the pause
 * (`pauseEvent`). While not paused: menuUp and menuDown choose (no wrap-around; "Next level" cannot be chosen when `hasNext` is
 * false), `pick` picks the chosen row, a Tap on a row picks it at once (a tap on a greyed "Next level" does nothing); Escape, P, the
 * pause button, the gamepad's start, blur and a phone turned upright pause. While paused every event goes to the pause (resume, its
 * menu, its settings screen, Quit to title). After a pick or a quit the rest of the frame only tracks the orientation, like `pauseFrame`.
 */
export function resultsFrame(
  pause: PauseState,
  menu: ResultsMenu,
  events: readonly PauseEvent[],
  hasNext: boolean,
  settings: Settings,
): { pause: PauseState; menu: ResultsMenu; settings: Settings; pick: ResultsItem | null; quit: boolean; portrait: boolean } {
  const first = hasNext ? 0 : 1;
  let state = pause;
  let current = menu;
  let values = settings;
  for (let i = 0; i < events.length; i++) {
    const event = events[i]!;
    if (!state.paused) {
      const at = ITEMS.indexOf(current.choice);
      if (event === 'menuUp' || event === 'menuDown') {
        current = { choice: ITEMS[event === 'menuUp' ? Math.max(first, at - 1) : Math.min(ITEMS.length - 1, at + 1)]! };
        continue;
      }
      const row = event === 'pick' ? current.choice : typeof event === 'object' ? event.results : null;
      if (row !== null && (hasNext || row !== 'next')) return { pause: state, menu: current, settings: values, pick: row, quit: false, portrait: orientationAfter(events, i) };
    }
    const result = pauseEvent(state, event, values);
    if (result === 'quit') return { pause: PLAYING, menu: current, settings: values, pick: null, quit: true, portrait: orientationAfter(events, i) };
    state = result.state;
    values = result.settings;
  }
  return { pause: state, menu: current, settings: values, pick: null, quit: false, portrait: state.portrait };
}

/** Whether the phone is upright at the end of the frame, from the events after `i`: a pick needs the menu shown, so it was sideways when it came. */
function orientationAfter(events: readonly PauseEvent[], i: number): boolean {
  let portrait = false;
  for (const e of events.slice(i + 1)) {
    if (e === 'portrait') portrait = true;
    else if (e === 'landscape') portrait = false;
  }
  return portrait;
}
