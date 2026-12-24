// GDD-CTL-03 "Slide stick": how long the player has steered with the slide stick, until it counts as learned, when its demonstration plays and
// when its idle drawing fades. Pure; times are in steps of a clock that runs on under a menu.
import { TOUCH_STICK } from '../config/tuning';
import type { SettingsRow } from '../sim/settings';
import type { Device } from './tips';

export interface StickLesson {
  /** How long the player has steered, in all, and the step of the last look if they were steering then. */
  readonly steered: number;
  readonly steeringAt: number | null;
  /** The last step a finger held the stick or the game was not in play; null before the first look. */
  readonly heldAt: number | null;
}

export const NEW_LESSON: StickLesson = { steered: 0, steeringAt: null, heldAt: null };

/** The lesson after a look at the stick on this frame: its push, whether a finger holds it, and whether the game is in play (no title, no pause). */
export function stickLesson(l: StickLesson, now: { readonly step: number; readonly push: number; readonly held: boolean; readonly inPlay: boolean }): StickLesson {
  const steering = now.inPlay && now.push !== 0;
  return {
    steered: l.steered + (steering && l.steeringAt !== null ? now.step - l.steeringAt : 0),
    steeringAt: steering ? now.step : null,
    heldAt: now.held || !now.inPlay || l.heldAt === null ? now.step : l.heldAt,
  };
}

/** Whether the player has steered long enough to have learned the stick. */
export const stickLearned = (l: StickLesson): boolean => l.steered >= TOUCH_STICK.learned;

/** Whether nothing has held the stick for long enough in play that its idle drawing fades, once it is learned. */
export const stickRests = (l: StickLesson, step: number): boolean => step - (l.heldAt ?? step) >= TOUCH_STICK.rest.steps;

/** Whether the demonstration plays: on the settings screen while its Movement row is chosen (`row`, null with no settings screen), and in play until the player has learned the stick, while touch is the device used last. */
export const demoPlays = (now: { readonly row: SettingsRow | null; readonly inPlay: boolean; readonly taught: boolean; readonly device: Device }): boolean =>
  now.row === 'movement' || (now.inPlay && !now.taught && now.device === 'touch');
