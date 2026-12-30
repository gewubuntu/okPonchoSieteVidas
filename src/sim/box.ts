// GDD-MOV-06: Poncho's body box against the tiles, for every move of it: `step` (movement.ts) and the swim (water.ts). Pure logic, no Phaser.
import { HITBOX, TILE } from '../config/tuning';
import type { World } from './movement';
import { boxBlocked } from './slope';

export const HALF_WIDTH = HITBOX.width / 2;
/** Keeps a box that only touches a tile edge from counting as inside it. */
export const EDGE = 1e-6;

/** Does Poncho's body box, centred on x with its feet at y (GDD-MOV-06), overlap a solid tile? Slopes count as GDD-MOV-09 says (see `boxBlocked`). */
export const blocked = (world: World, x: number, y: number): boolean => boxBlocked(world, x, y, HITBOX.width, HITBOX.height);

/** Where x goes when a move of `dx` across has put his box into a tile: flush against the side it hit. */
export const besideWall = (x: number, dx: number): number =>
  dx > 0 ? Math.floor((x + HALF_WIDTH - EDGE) / TILE) * TILE - HALF_WIDTH : (Math.floor((x - HALF_WIDTH) / TILE) + 1) * TILE + HALF_WIDTH;

/** The y of his feet standing on top of the tile they are in. */
export const onTop = (y: number): number => Math.floor((y - EDGE) / TILE) * TILE;

/** The y of his feet with his head against the underside of the tile it is in. */
export const underneath = (y: number): number => (Math.floor((y - HITBOX.height) / TILE) + 1) * TILE + HITBOX.height;

/**
 * GDD-MOV-03 corner correction. Poncho has just moved up into a block, and only one side of his box is inside it, by
 * `limit` px or less: the horizontal shift that clears the corner, or 0 if there is none (a ceiling over his
 * whole width, or more than the allowed clip). His box is narrower than a tile, so it spans at most two columns, and
 * after the shift it lies in the one column that was free, which cannot hold anything new. A box inside one column is
 * either all blocked or all free, so it never gets a nudge.
 */
export function cornerNudge(world: World, x: number, y: number, limit: number): number {
  const left = Math.floor((x - HALF_WIDTH) / TILE);
  const right = Math.floor((x + HALF_WIDTH - EDGE) / TILE);
  const top = Math.floor((y - HITBOX.height) / TILE);
  const bottom = Math.floor((y - EDGE) / TILE);
  const columnBlocked = (tx: number) => {
    for (let ty = top; ty <= bottom; ty++) if (world.solidTile(tx, ty)) return true;
    return false;
  };
  const leftBlocked = columnBlocked(left);
  const rightBlocked = columnBlocked(right);
  if (leftBlocked === rightBlocked) return 0;
  // His left side is in a block: shift right until it is at the block's right edge. His right side: shift left.
  const shift = leftBlocked ? (left + 1) * TILE - (x - HALF_WIDTH) : right * TILE - (x + HALF_WIDTH);
  return Math.abs(shift) <= limit ? shift : 0;
}

export function approach(value: number, target: number, delta: number): number {
  return value < target ? Math.min(value + delta, target) : Math.max(value - delta, target);
}
