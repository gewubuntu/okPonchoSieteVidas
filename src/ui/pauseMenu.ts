// GDD-UI-02: where the pause menu's, the title menu's (three or four) and the results menu's three rows are and which one a point is on. Pure data, no
// Phaser, so it can be unit tested. The scene draws the texts and feeds in where the pointer went down.
import { BASE_HEIGHT, BASE_WIDTH, PAUSE_MENU, RESULTS_MENU, TITLE_MENU, TOUCH } from '../config/tuning';
import type { MenuItem } from '../sim/pause';
import type { ResultsItem } from '../sim/results';
import { titleItems, type TitleRowItem } from '../sim/title';
import { bottomUnder } from './uiParts';

/** A row's rectangle in game pixels. */
export interface MenuRow<Item extends string = MenuItem> {
  readonly item: Item;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Rows for `items`, centred, the first's top at `top` and each next directly below. A row is never under TOUCH.minCssPx tall on
 * the player's screen, so on a small screen they grow. `cssPerVirtualPx` is how big one game pixel is there.
 */
function stackRows<Item extends string>(items: readonly Item[], menu: { width: number; rowHeight: number; top: number }, cssPerVirtualPx: number): MenuRow<Item>[] {
  const h = Math.max(menu.rowHeight, Math.ceil(TOUCH.minCssPx / cssPerVirtualPx));
  const x = (BASE_WIDTH - menu.width) / 2;
  return items.map((item, i) => ({ item, x, y: menu.top + i * h, w: menu.width, h }));
}

/** GDD-ART-07: rows raised, on a low screen where they grow, just so far that their panel's lower band ends on the screen's bottom edge. */
function raised<Item extends string>(rows: MenuRow<Item>[]): MenuRow<Item>[] {
  const over = Math.max(0, bottomUnder(rows) - BASE_HEIGHT);
  return rows.map((r) => ({ ...r, y: r.y - over }));
}

/** Three rows, "Resume", "Settings" and "Quit to title", the first's top at PAUSE_MENU.top, or higher on a low screen (`raised`). */
export const layoutPauseMenu = (cssPerVirtualPx: number): MenuRow[] => raised(stackRows(['resume', 'settings', 'quit'] as const, PAUSE_MENU, cssPerVirtualPx));

/** "Start", "Tutorial" and "Settings", with "Continue" on top while a run is saved (GDD-PRG-02), the first's top at TITLE_MENU.top. */
export const layoutTitleMenu = (cssPerVirtualPx: number, hasContinue: boolean): MenuRow<TitleRowItem>[] =>
  stackRows(titleItems(hasContinue), TITLE_MENU, cssPerVirtualPx);

/** Three rows, "Next level", "Retry" and "Quit to title", the first's top at RESULTS_MENU.top, or higher on a low screen (`raised`), `shift` px right of the middle with their panel (GDD-ART-07). */
export const layoutResultsMenu = (cssPerVirtualPx: number, shift = 0): MenuRow<ResultsItem>[] =>
  raised(stackRows(['next', 'retry', 'quit'] as const, RESULTS_MENU, cssPerVirtualPx)).map((r) => ({ ...r, x: r.x + shift }));

/** The item whose row holds the point, or null. A row covers its left and top edge but not its right and bottom edge, like a touch button. */
function itemAt<Item extends string>(rows: readonly MenuRow<Item>[], x: number, y: number): Item | null {
  return rows.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)?.item ?? null;
}

export const pauseMenuItemAt = (rows: readonly MenuRow[], x: number, y: number): MenuItem | null => itemAt(rows, x, y);
export const titleMenuItemAt = (rows: readonly MenuRow<TitleRowItem>[], x: number, y: number): TitleRowItem | null => itemAt(rows, x, y);
export const resultsMenuItemAt = (rows: readonly MenuRow<ResultsItem>[], x: number, y: number): ResultsItem | null => itemAt(rows, x, y);
