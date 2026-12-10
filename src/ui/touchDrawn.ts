// GDD-CTL-03 "In the menus": which touch buttons are drawn while a menu is open. Pure, no Phaser.
import type { SettingsRow } from '../sim/settings';
import type { TouchButtonId } from './touchLayout';

/** GDD-CTL-03 "In the menus": what of the touch controls is drawn this frame. */
export interface TouchDrawn {
  /** The pause button. */
  readonly pause: boolean;
  /** The move and action buttons: live in play, an idle preview on the settings screen's button rows, or not drawn. */
  readonly controls: 'live' | 'preview' | 'none';
}

/** GDD-CTL-03 "Preview": the settings rows that change the buttons, Button opacity, Layout and Movement. */
export const PREVIEW_ROWS: readonly SettingsRow[] = ['buttonOpacity', 'layout', 'movement'];

/** A menu's settings screen: the chosen row (null while it is closed), and whether the phone is upright, which hides its rows. */
interface MenuOpen {
  readonly settings: SettingsRow | null;
  readonly portrait: boolean;
}

/** Whether the settings screen of `m` previews the buttons: a row that changes them chosen, and the phone not upright. */
const preview = (m: MenuOpen): boolean => m.settings !== null && PREVIEW_ROWS.includes(m.settings) && !m.portrait;

/**
 * GDD-CTL-03 "In the menus": on the title screen no button is drawn, the pause button included, but the preview on its settings
 * screen; while paused (the pause menu, its settings screen, the upright prompt) the pause button alone, and the preview; on the
 * level clear screen's results menu (`results`) the pause button alone; else every button, live.
 */
export function touchDrawn(title: MenuOpen & { readonly shown: boolean }, pause: MenuOpen & { readonly paused: boolean }, results: boolean): TouchDrawn {
  if (title.shown) return { pause: false, controls: preview(title) ? 'preview' : 'none' };
  if (pause.paused) return { pause: true, controls: preview(pause) ? 'preview' : 'none' };
  return { pause: true, controls: results ? 'none' : 'live' };
}

/** Whether the button `id` is drawn: the pause button by `pause`, the move and action buttons live or as a preview. */
export function isDrawn(id: TouchButtonId, drawn: TouchDrawn): boolean {
  return id === 'pause' ? drawn.pause : drawn.controls !== 'none';
}
