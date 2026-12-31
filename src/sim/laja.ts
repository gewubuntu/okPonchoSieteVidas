// GDD-WLD-25: lajas, the cenote's crusts. A crust is a run of tiles in one row, solid like ground, that only a dive (GDD-MOV-10) breaks, and
// it stays broken until the level starts again. An upright one is a wall no dive breaks, only a Dama Blanca (GDD-ENM-06). Pure logic, no Phaser (GDD-TEC-02).
import { DIVE, TILE } from '../config/tuning';
import { EDGE, HALF_WIDTH, blocked } from './box';
import type { PlayerState } from './movement';
import type { TileGrid } from './tilemap';

/** A crust: the columns `col0` to `col1`, both included, of row `row`. */
export interface Laja {
  readonly col0: number;
  readonly col1: number;
  readonly row: number;
}

/** An upright crust, a wall: the columns `col0` to `col1` of the rows `row0` to `row1`, every bound included. */
export interface Muro {
  readonly col0: number;
  readonly col1: number;
  readonly row0: number;
  readonly row1: number;
}

/** The level's tiles plus the whole upright crusts, one flag per crust in `broken`: ground and wall like any other, and no `crustAt`, so no dive breaks them. */
export function withMuros(world: TileGrid, muros: readonly Muro[], broken: readonly boolean[]): TileGrid {
  if (muros.length === 0) return world;
  return { ...world, solidTile: (tx, ty) => world.solidTile(tx, ty) || muros.some((m, i) => !broken[i] && tx >= m.col0 && tx <= m.col1 && ty >= m.row0 && ty <= m.row1) };
}

/** The level's tiles plus the whole crusts, one flag per crust in `broken`. */
export function withLajas(world: TileGrid, lajas: readonly Laja[], broken: readonly boolean[]): TileGrid {
  if (lajas.length === 0) return world;
  const crustAt = (tx: number, ty: number): boolean => lajas.some((l, i) => !broken[i] && ty === l.row && tx >= l.col0 && tx <= l.col1);
  return { ...world, solidTile: (tx, ty) => world.solidTile(tx, ty) || crustAt(tx, ty), crustAt };
}

/**
 * Poncho and the crusts right after a step from `before` to `stepped`. A dive that landed (`thud`) breaks every whole crust under any part
 * of his box. With nothing left under him (`base` is the level's world without its crusts) he goes on falling at the dive's speed; with
 * ground beside the crust under a foot he stands where he landed. Else both come back as they are.
 */
export function crackLajas(before: PlayerState, stepped: PlayerState, base: TileGrid, lajas: readonly Laja[], broken: readonly boolean[]): { player: PlayerState; broken: readonly boolean[] } {
  if (!stepped.thud) return { player: stepped, broken };
  const left = Math.floor((stepped.x - HALF_WIDTH) / TILE);
  const right = Math.floor((stepped.x + HALF_WIDTH - EDGE) / TILE);
  const hit = lajas.map((l, i) => !broken[i] && l.row * TILE === stepped.y && l.col0 <= right && l.col1 >= left);
  if (!hit.includes(true)) return { player: stepped, broken };
  const after = lajas.map((_, i) => broken[i]! || hit[i]!);
  if (blocked(withLajas(base, lajas, after), stepped.x, stepped.y + 1)) return { player: stepped, broken: after };
  // The dive goes on: the landing took its count, which goes on from the step before.
  const player: PlayerState = { ...stepped, grounded: false, vy: DIVE.speed, dive: before.dive! + 1 };
  delete player.thud;
  return { player, broken: after };
}
