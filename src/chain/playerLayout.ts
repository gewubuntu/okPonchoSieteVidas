// GDD-UI-06: where the player chip and the player screen's rows are, and which one a point is on. Pure data, no Phaser, so it can be unit
// tested (L-010). The scene draws the tag and the texts and feeds in where the pointer went down. Every number is a placeholder layout
// (`PLAYER_CHIP`, `PLAYER_MENU`, `src/config/tuning.ts`).
import { PLAYER_CHIP, PLAYER_MENU } from '../config/tuning';
import { NO_INSETS, type Insets } from '../ui/safeArea';
import { layoutSettingsMenu } from '../ui/settingsMenu';
import type { MenuRow } from '../ui/pauseMenu';
import { TAG_TEXT_TOP } from './chipTag';
import { PLAYER_ROWS, type PlayerRow } from './player';

/** The chip's box in game pixels. */
export interface ChipBox {
  /** The top left of the tag's cloth. */
  readonly x: number;
  readonly y: number;
  /** The cloth's width. */
  readonly w: number;
  /** The height with the points along the lower edge. */
  readonly h: number;
  /** The middle of the text's capitals. */
  readonly textY: number;
}

/**
 * The chip for a text `textWidth` px wide: the padding at each side of it, at least the least width, and a whole number of points. It keeps
 * clear of the safe area as the touch buttons do (GDD-CTL-03): x moves right by `insets.left` and every y down by `insets.top`, so a notch
 * never covers it.
 */
export function chipBox(textWidth: number, insets: Insets = NO_INSETS): ChipBox {
  const { left, top, cloth, point, padX, minWidth } = PLAYER_CHIP;
  const x = left + insets.left;
  const y = top + insets.top;
  const w = Math.ceil(Math.max(minWidth, textWidth + 2 * padX) / point.w) * point.w;
  // The capitals are 8 px high.
  return { x, y, w, h: cloth + point.h, textY: y + TAG_TEXT_TOP + 4 };
}

/**
 * Whether the point is on the chip, at `cssPerVirtualPx` CSS px per game px. The tap area is the box grown about its middle to at least
 * `PLAYER_CHIP.tapCssPx` CSS px each way, never smaller than the box (GDD-CTL-03's 48 CSS px, as the settings screen's scroll arrows do);
 * it covers its left and top edge but not its right and bottom edge, like a touch button.
 */
export function chipAt(box: ChipBox, x: number, y: number, cssPerVirtualPx: number): boolean {
  const side = PLAYER_CHIP.tapCssPx / cssPerVirtualPx;
  const w = Math.max(box.w, side);
  const h = Math.max(box.h, side);
  const left = box.x + (box.w - w) / 2;
  const top = box.y + (box.h - h) / 2;
  return x >= left && x < left + w && y >= top && y < top + h;
}

/**
 * The player screen's rows, "Connect wallet", the hero and "Back", at the places and in the size the settings screen's first three rows
 * have, so the two read alike. Three rows always fit: nothing scrolls in this PR (the list scrolls like the settings once a phase adds rows
 * that do not fit).
 */
export function layoutPlayerMenu(cssPerVirtualPx: number): MenuRow<PlayerRow>[] {
  const settings = layoutSettingsMenu(cssPerVirtualPx);
  return PLAYER_ROWS.map((item, i) => ({ item, x: settings[i]!.x, y: settings[i]!.y, w: settings[i]!.w, h: settings[i]!.h }));
}

/** The row whose box holds the point, or null. A row covers its left and top edge but not its right and bottom edge. */
export const playerMenuItemAt = (rows: readonly MenuRow<PlayerRow>[], x: number, y: number): PlayerRow | null =>
  rows.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)?.item ?? null;

/** The middle of the no-server line: `PLAYER_MENU.noteGap` px under the last row's bottom, plus half its line's height. */
export const noteY = (rows: readonly MenuRow<PlayerRow>[]): number => {
  const last = rows[rows.length - 1]!;
  return last.y + last.h + PLAYER_MENU.noteGap + 5;
};
