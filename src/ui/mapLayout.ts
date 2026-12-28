// GDD-UI-07: where the world map's things are, in game px, and what a tap is on. Pure data, no Phaser; the numbers are WORLD_MAP's.
import { BASE_WIDTH, TILE, TOUCH, WORLD_MAP } from '../config/tuning';
import type { MapEvent } from '../levels/worldMap';
import type { UiBox } from './uiParts';

const { stand, stop: STOP, pennant: PENNANT } = WORLD_MAP;

/** A stop's piece of ground: its level, its left edge, its width and its top. */
export interface StopPlace {
  readonly id: string;
  readonly x: number;
  readonly w: number;
  readonly top: number;
  /** Where Poncho stands on it. */
  readonly stand: number;
}

/** A built world's stops in a row: the margins at both ends, the same gap between any two, whole px. */
export function layoutStops(world: number): readonly StopPlace[] {
  const { margin, stops } = WORLD_MAP.worlds[world]!;
  const wide = stops.reduce((n, s) => n + s.tiles * TILE, 0);
  const gap = (BASE_WIDTH - wide - 2 * margin) / (stops.length - 1);
  let left: number = margin;
  return stops.map((s) => {
    const x = Math.round(left);
    const w = s.tiles * TILE;
    left += w + gap;
    return { id: s.id, x, w, top: s.top, stand: x + ('boss' in s ? stand.boss : Math.round(w * stand.share)) };
  });
}

/** The left edge of the pennant of the world at `i`. */
export const pennantX = (i: number): number => (BASE_WIDTH - PENNANT.count * PENNANT.w - (PENNANT.count - 1) * PENNANT.gap) / 2 + i * (PENNANT.w + PENNANT.gap);

/** A plate's tap box: never under TOUCH.minCssPx tall on the player's screen, about the plate's middle. */
export function plateTapBox(plate: UiBox, cssPerVirtualPx: number): UiBox {
  const h = Math.max(plate.h, Math.ceil(TOUCH.minCssPx / cssPerVirtualPx));
  return { x: plate.x, y: plate.y - (h - plate.h) / 2, w: plate.w, h };
}

const inside = (b: UiBox, x: number, y: number): boolean => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

/** GDD-UI-07: what a tap at (x, y) says to the map showing `world`, or null for a tap on nothing. */
export function mapTapAt(world: number, x: number, y: number, cssPerVirtualPx: number): MapEvent | null {
  if (inside(plateTapBox(WORLD_MAP.play, cssPerVirtualPx), x, y)) return 'play';
  if (inside(plateTapBox(WORLD_MAP.back, cssPerVirtualPx), x, y)) return 'back';
  if (y < PENNANT.tapBottom) {
    const side = PENNANT.tapSide;
    for (let i = 0; i < PENNANT.count; i++) if (inside({ x: pennantX(i) - side, y: 0, w: PENNANT.w + 2 * side, h: PENNANT.tapBottom }, x, y)) return { world: i };
  }
  if (y >= WORLD_MAP.stageBottom) return null;
  const on = layoutStops(world).find((s) => x >= s.x - STOP.tapSide && x < s.x + s.w + STOP.tapSide && y >= s.top - STOP.tapUp);
  return on === undefined ? null : { stop: on.id };
}
