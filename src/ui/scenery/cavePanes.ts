// GDD-TEC-03, GDD-ART-06: World 5's layers cut into panes, rectangles of the level in which a layer is seen: none where its picture is empty, and none behind rock that
// hides it. Pure logic, no Phaser.
import { BASE_HEIGHT, BASE_WIDTH, TILE, VIEW } from '../../config/tuning';

/** The layers as `caveCells.ts` adds them up: the rock, what stands still behind it, and the strips of cave behind both. */
export const SEEN = { rock: 1, back: 2, strips: 4 } as const;

/** A rectangle of the level, px. */
export interface Pane {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The cells of `rows` (a hex digit a cell, `cell` px a side) that show `layer`, in as few rectangles as grow right, then down; cut to `size`, the picture's, where given. */
export function panesOf(rows: readonly string[], cell: number, layer: number, size?: { readonly width: number; readonly height: number }): Pane[] {
  const open = rows.map((row) => Array.from(row, (digit) => (parseInt(digit, 16) & layer) !== 0));
  const panes: Pane[] = [];
  for (const [row, cells] of open.entries()) {
    for (let col = 0; col < cells.length; col++) {
      if (!cells[col]) continue;
      let w = 1;
      while (cells[col + w]) w++;
      let h = 1;
      while (open[row + h]?.slice(col, col + w).every(Boolean)) h++;
      for (const taken of open.slice(row, row + h)) taken.fill(false, col, col + w);
      const [x, y] = [col * cell, row * cell];
      panes.push({ x, y, w: Math.min(w * cell, (size?.width ?? Infinity) - x), h: Math.min(h * cell, (size?.height ?? Infinity) - y) });
    }
  }
  return panes;
}

/** Whether any of `pane` is on the screen at the camera's scroll, widened as the ground's view is (`VIEW.marginTiles`, `view.ts`). */
export function paneInView(pane: Pane, scrollX: number, scrollY: number): boolean {
  const m = VIEW.marginTiles * TILE;
  return pane.x < scrollX + BASE_WIDTH + m && pane.x + pane.w > scrollX - m && pane.y < scrollY + BASE_HEIGHT + m && pane.y + pane.h > scrollY - m;
}
