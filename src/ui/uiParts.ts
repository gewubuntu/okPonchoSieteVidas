// GDD-ART-07: where the panels and the menu rows' plates of the UI look go. Pure data, no Phaser, so it can be unit tested; `UiPanel.ts` draws
// what this returns.
import { BASE_WIDTH, UI_PANEL } from '../config/tuning';

/** A rectangle in game px. */
export interface UiBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** A panel `w` wide from `top`, its lower band's lower edge at `bottom`, centred on the screen or `shift` px right of it. */
export const panelBox = (panel: { readonly w: number; readonly top: number }, bottom: number, shift = 0): UiBox => ({
  x: (BASE_WIDTH - panel.w) / 2 + shift,
  y: panel.top,
  w: panel.w,
  h: bottom - panel.top,
});

/** Where the pause panel's prompt, `h` px tall, ends on an upright phone, with the room under it: a box for `bottomUnder`. */
export const promptBox = (h: number): { y: number; h: number } => ({ y: UI_PANEL.pause.prompt.top, h: h + UI_PANEL.pause.prompt.gap });

/** Where a panel with menu rows ends: its lower band, fringe and all, starts right under the last row. */
export const bottomUnder = (rows: readonly { readonly y: number; readonly h: number }[]): number =>
  Math.max(...rows.map((r) => r.y + r.h)) + UI_PANEL.band + UI_PANEL.fringe;

/** The top left of a row's plate, which is as wide as the row and centred in its height. */
export const plateAt = (row: UiBox): { x: number; y: number } => ({ x: row.x, y: row.y + (row.h - UI_PANEL.plate) / 2 });
