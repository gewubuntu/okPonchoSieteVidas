// GDD-UI-01 and GDD-LIFE-01: where the seven life triangles go and which are filled. Pure data, no Phaser,
// so the HUD can be unit tested. The scene draws whatever this returns.
import { LIVES_MAX } from '../config/tuning';
import { pulsedPoints } from './lastLife';

/** A triangle's three corners, six numbers in game pixels. */
export type TrianglePoints = readonly [x1: number, y1: number, x2: number, y2: number, x3: number, y3: number];

export interface LifeTriangle {
  /** Apex (top), then bottom-left, then bottom-right, in game pixels. */
  readonly points: TrianglePoints;
  /** Filled = a life left, drawn red with a cream edge; not filled = a life lost, dark with a dimmed edge (GDD-ART-07, GDD-UI-03: told apart by light and dark). */
  readonly filled: boolean;
}

/**
 * Top-left corner of the HUD and the size of one triangle, in game pixels (GDD-UI-01). GDD-ART-07: each life's sprite (`life` sheet, its
 * dark outline drawn in it) has its top left `sprite` px left of and above the triangle's box.
 */
export const LIVES_HUD = { left: 8, top: 8, width: 10, height: 9, gap: 3.5, sprite: { x: 2, y: 2.5 } } as const;

/**
 * Seven triangles left to right. Lives fill from the left, so a lost life empties the rightmost filled one.
 * Out-of-range or fractional input is clamped so the HUD can never show more than seven or fewer than zero.
 */
export function layoutLives(lives: number, max: number = LIVES_MAX): LifeTriangle[] {
  const filledCount = Math.max(0, Math.min(max, Math.floor(lives)));
  const { left, top, width, height, gap } = LIVES_HUD;
  return Array.from({ length: max }, (_, i) => {
    const x = left + i * (width + gap);
    return {
      points: [x + width / 2, top, x, top + height, x + width, top + height],
      filled: i < filledCount,
    };
  });
}

/**
 * GDD-ART-07, GDD-LIFE-04: where a life's sprite is drawn, its top left in game px and its scale: at rest, or pulsed to `pulse` times its
 * size about the triangle's centre.
 */
export function drawnLife(triangle: LifeTriangle, pulse: number | null): { x: number; y: number; scale: number } {
  const scale = pulse ?? 1;
  // The box's left edge and top, grown with it; the sprite's margin round the box grows too.
  const [, top, left] = pulsedPoints(triangle, scale);
  return { x: left! - LIVES_HUD.sprite.x * scale, y: top! - LIVES_HUD.sprite.y * scale, scale };
}
