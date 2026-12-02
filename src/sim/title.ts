// GDD-UI-02: the title screen. Pure, no Phaser: each frame the scene hands over the pause events since the last frame (a tap,
// the pause button, Escape or P, the menu keys, focus and orientation) and the game buttons down now.
import { TITLE_PONCHO } from '../config/tuning';
import { TAP_OFF, type PauseEvent } from './pause';
import { DEFAULT_SETTINGS, settingsEvent, type Settings, type SettingsRow } from './settings';
// Type-only, so this file pulls none of the player screen's code into a build (GDD-CHAIN-01): the scene hands the handler in.
import type { PlayerHandler, PlayerRow } from '../chain/player';

/**
 * The title menu's items, in order (GDD-UI-02): "Continue" is there only while a run is saved (GDD-PRG-02). `chip` is the player chip
 * (GDD-UI-06), chosen by Up from the first row: it is no row of the menu, and it is on the title only while the player handler is handed
 * to `titleFrame` (the scene hands it in only with the switch on), so the build as deployed has no chip to choose.
 */
export type TitleItem = 'continue' | 'start' | 'tutorial' | 'settings' | 'chip';

/** The rows of the title menu: every item but the player chip. */
export type TitleRowItem = Exclude<TitleItem, 'chip'>;

/** The menu rows shown, in menu order: Up chooses the one before, Down the one after. The player chip is not one of them. */
export const titleItems = (hasContinue: boolean): readonly TitleRowItem[] => (hasContinue ? ['continue', 'start', 'tutorial', 'settings'] : ['start', 'tutorial', 'settings']);

/** What starts the game from the title (GDD-UI-02): "Start" plays what it plays, "Tutorial" always plays 0-1, "Continue" resumes the saved run. */
export type TitleStart = 'continue' | 'start' | 'tutorial';

export interface TitleState {
  readonly shown: boolean;
  /** A phone held upright: nothing starts until it is turned sideways. */
  readonly portrait: boolean;
  /** The game buttons down on the last frame, as `buttonsDown` bits; only a new press starts. */
  readonly buttonsHeld: number;
  /** The chosen menu item. The title opens on `continue` while a run is saved, else on `start`. */
  readonly choice: TitleItem;
  /** GDD-PRG-02: whether a run is saved, which puts the "Continue" row on top. */
  readonly hasContinue: boolean;
  /** The chosen row of the settings screen, or null while it is closed. It opens on `master`, every time. */
  readonly settings: SettingsRow | null;
  /** GDD-UI-06: the chosen row of the player screen, or null while it is closed. It opens on its first row, every time. */
  readonly player: PlayerRow | null;
}

export const TITLE: TitleState = { shown: true, portrait: false, buttonsHeld: 0, choice: 'start', settings: null, hasContinue: false, player: null };

/** The title as it opens when the game opens: on "Continue" while a run is saved (GDD-PRG-02), else on "Start". */
export const titleOpen = (hasContinue: boolean): TitleState => ({ ...TITLE, choice: hasContinue ? 'continue' : 'start', hasContinue });

/**
 * GDD-PRG-02: updates whether the title shows "Continue" when the active save switches (sign-in, boot restore, sign-out) without
 * hijacking focus off the player screen, settings screen, player chip, or another menu row.
 */
export function titleWithContinue(state: TitleState, hasContinue: boolean): TitleState {
  if (state.hasContinue === hasContinue) return state;
  if (!hasContinue) return { ...state, hasContinue: false, choice: state.choice === 'continue' ? 'start' : state.choice };
  const choice = state.choice === 'start' && state.player === null && state.settings === null ? 'continue' : state.choice;
  return { ...state, hasContinue: true, choice };
}

/**
 * The game buttons whose new press starts the level (GDD-UI-02), as `buttonsDown` bits: left 2, right 4, claw 8, Fuego 16. Not
 * jump (bit 1): Space and Z pick, Up and W choose.
 */
const START_BITS = 2 | 4 | 8 | 16;

/**
 * One frame of the title screen, the events in order. Up and Down choose the item above or below (Continue if a run is saved, Start,
 * Tutorial, Settings; no wrap-around); Enter, Space or Z picks. Picking Tutorial or a tap on its row starts with the tutorial; picking
 * Continue or a tap on its row resumes the saved run; picking Start, a tap or click anywhere off the rows, the pause button's place
 * too, or a new press of claw, Fuego, Left or Right starts with Start (whichever row is chosen), if the frame ends sideways with the
 * settings screen closed. When several start events land in one frame the last one decides; a new game-button press counts as Start
 * only when no start event came. Picking Settings or a tap on its row opens the settings screen (see `settingsEvent`). Start on a
 * gamepad starts too, but on the settings screen it leaves it (GDD-CTL-02). Escape, P and losing focus do nothing on the menu.
 * With the player chip on the title (GDD-UI-06) Up from the first row chooses it and Down goes back; picking it or a tap on it opens
 * the player screen, which `player` (see `playerEvent`, handed in only with the switch on) reads in the settings screen's way: Escape,
 * P and the gamepad's start leave it (the pause button's place is a plain spot, as on the settings screen), and so does Back, which chooses the chip again. With no `player` handed in
 * the chip opens nothing. `start` is null while the title stays up.
 */
export function titleFrame(
  state: TitleState,
  events: readonly PauseEvent[],
  down: number,
  settings: Settings = DEFAULT_SETTINGS,
  player: PlayerHandler | null = null,
): { state: TitleState; settings: Settings; start: TitleStart | null; playerAction: 'account' | null } {
  if (!state.shown) return { state, settings, start: null, playerAction: null };
  let { portrait, choice } = state;
  const items = titleItems(state.hasContinue);
  let row = state.settings;
  // Without the handler the player screen cannot be open.
  let playerRow = player === null ? null : state.player;
  let playerAction: 'account' | null = null;
  let values = settings;
  let pressed: TitleStart | null = null;
  // Whether the settings or player screen was open at any time in the frame: a game button pressed while it was open is no start.
  let opened = row !== null || playerRow !== null;
  for (const e of events) {
    if (e === 'portrait') portrait = true;
    else if (e === 'landscape') portrait = false;
    else if (portrait) {
      // Upright nothing is chosen, picked or opened, but a tap or the pause button's place still counts as a start press.
      if (typeof e === 'object' || e === 'button' || e === 'start') pressed = 'start';
    } else if (row !== null) {
      // The pause button is hidden on the title, so its place is a plain spot on the settings screen.
      const result = settingsEvent(row, values, e === 'button' ? TAP_OFF : e);
      if (result === 'back') {
        row = null;
        choice = 'settings';
      } else {
        row = result.row;
        values = result.settings;
      }
    } else if (playerRow !== null) {
      const result = player!(playerRow, e);
      if (result === 'back') {
        playerRow = null;
        choice = 'chip';
        playerAction = null;
      } else {
        playerRow = result.row;
        if (result.action) playerAction = result.action;
      }
    } else if (e === 'menuUp') {
      if (choice === 'chip' || (player !== null && choice === items[0])) choice = 'chip';
      else choice = items[Math.max(items.indexOf(choice) - 1, 0)]!;
    } else if (e === 'menuDown') choice = choice === 'chip' ? items[0]! : items[Math.min(items.indexOf(choice) + 1, items.length - 1)]!;
    else if (e === 'pick') {
      if (choice === 'settings') row = 'master';
      else if (choice === 'chip') playerRow = player === null ? null : player.first;
      else pressed = choice;
      opened ||= row !== null || playerRow !== null;
    } else if (typeof e === 'object') {
      if (e.title === 'settings') row = 'master';
      else if (e.title === 'chip') playerRow = player === null ? null : player.first;
      else pressed = e.title === 'tutorial' || e.title === 'continue' ? e.title : 'start';
      opened ||= row !== null || playerRow !== null;
    } else if (e === 'button' || e === 'start') pressed = 'start';
  }
  // A start counts only in a frame that ends sideways with the settings screen closed, so a tap and a turn upright in one
  // frame do not start the level, and a game button held through the settings screen, or pressed while it was open in this frame,
  // is no new press after it.
  const newPress = !opened && (down & ~state.buttonsHeld & START_BITS) !== 0;
  const start = portrait || row !== null || playerRow !== null ? null : (pressed ?? (newPress ? 'start' : null));
  return {
    state: { shown: start === null, portrait, buttonsHeld: down, choice, settings: row, hasContinue: state.hasContinue, player: playerRow },
    settings: values,
    start,
    // playerRow === null already clears playerAction in the 'back' branch above (L-025).
    playerAction: portrait ? null : playerAction,
  };
}

/**
 * Quitting to the title from the pause menu (GDD-UI-02): shown again, on Continue if a run is saved, else on Start, waiting for a press.
 * The buttons down now count as held, so the one that picked does not start the level.
 */
export function titleAfterQuit(portrait: boolean, down: number, hasContinue: boolean): TitleState {
  return { ...titleOpen(hasContinue), portrait, buttonsHeld: down };
}

/** GDD-UI-02: where Poncho's middle is on the title: his right edge `TITLE_PONCHO.gap` px left of the wider title line's left edge `lineLeft`. */
export const titlePonchoX = (lineLeft: number, spriteWidth: number): number => lineLeft - TITLE_PONCHO.gap - spriteWidth / 2;

/**
 * The prompt line: upright, it asks to turn the device sideways (`sideways`, in the language chosen, GDD-UI-02), set larger since the
 * whole level is drawn small. Sideways it is empty.
 */
export function titlePrompt(portrait: boolean, sideways: string): { text: string; size: number } {
  return { text: portrait ? sideways : '', size: 12 };
}
