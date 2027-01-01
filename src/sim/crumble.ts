// GDD-WLD-05: crumbling tiles. Solid like a floor until Poncho has stood on one for 0.5 s, then gone until he loses a life, or in a
// level whose ledges come back (World 3's) for 2.0 s. GDD-WLD-31: World 4's loose stones are the same tiles, which his claws wake too.
// Pure logic, no Phaser (GDD-TEC-02).
import { CRUMBLE, HITBOX, TILE } from '../config/tuning';
import type { PlayerState } from './movement';
import type { TileGrid } from './tilemap';

/** The tile a crumbling ledge stands in. Each tile crumbles on its own. */
export interface Crumble {
  readonly col: number;
  readonly row: number;
}

export interface CrumbleState {
  readonly phase: 'idle' | 'warning' | 'gone';
  /**
   * While warning, the steps of warning left. While gone, the steps left before it may come back: 0 in a level whose ledges do not come
   * back, and once its time is up while Poncho's box is in it.
   */
  readonly steps: number;
}

const GRIP_REACH = 4;
const IDLE: CrumbleState = { phase: 'idle', steps: 0 };

/** Every tile whole again, as at the start of the level and after a life is lost (GDD-LIFE-02). */
export const freshCrumbles = (crumbles: readonly Crumble[]): CrumbleState[] => crumbles.map(() => IDLE);

/** The level's tiles plus the crumbling ones that have not gone yet. */
export function withCrumbles(world: TileGrid, crumbles: readonly Crumble[], states: readonly CrumbleState[]): TileGrid {
  if (crumbles.length === 0) return world;
  return {
    ...world,
    solidTile: (tx, ty) =>
      world.solidTile(tx, ty) || crumbles.some((c, i) => c.col === tx && c.row === ty && states[i]?.phase !== 'gone'),
  };
}

/** Is Poncho standing on the top of this tile? His body box overlaps the tile's column, and his feet are on its top. */
export function standsOn(player: PlayerState, c: Crumble): boolean {
  return player.grounded && player.y === c.row * TILE && Math.abs(player.x - (c.col * TILE + TILE / 2)) < (HITBOX.width + TILE) / 2;
}

/** Does Poncho's body box overlap this tile? Boxes that only share an edge do not. */
function inTile(player: PlayerState, c: Crumble): boolean {
  const left = player.x - HITBOX.width / 2;
  const top = player.y - HITBOX.height;
  return left < (c.col + 1) * TILE && left + HITBOX.width > c.col * TILE && top < (c.row + 1) * TILE && player.y > c.row * TILE;
}

/**
 * GDD-WLD-31: do Poncho's claws hold this tile's face? He slides on it, or has kicked off it this step, and his body box overlaps the tile's
 * row. A kick also works for WALL.graceSteps after he has left the face, and he may steer away over those: GRIP_REACH is more than he gets by then
 * (a test measures it) and less than the narrowest gap.
 */
export function grips(player: PlayerState, c: Crumble): boolean {
  const kicked = player.takeoff === 'kick';
  if (player.clinging !== true && !kicked) return false;
  const side = kicked ? player.kickedSide : player.facing;
  const face = side === 1 ? c.col * TILE - (player.x + HITBOX.width / 2) : player.x - HITBOX.width / 2 - (c.col + 1) * TILE;
  return face >= 0 && face < GRIP_REACH && player.y > c.row * TILE && player.y - HITBOX.height < (c.row + 1) * TILE;
}

/**
 * Advances every tile one step. Landing on an idle tile starts its warning with the full 0.5 s; from then on it counts
 * down on its own, even if Poncho walks off, and the tile is gone when it reaches 0. Where the ledges come back (`returns`, World 3),
 * a gone tile is whole (idle) again CRUMBLE.returnSteps after the step it went, or, if Poncho's body box is in its tile then, on the
 * first step it is clear of it. Where his weight starts none (`byWeight` false: La Catorce's home tiles, GDD-BOS-04), an idle tile stays idle.
 * Where his claws wake them too (`byGrip`, GDD-WLD-31), so does the first step he grips one (`grips`).
 * A gone tile `staysOut` is true for, one in a corriente (GDD-WLD-20), stays gone as where the ledges do not come back.
 */
export function stepCrumbles(crumbles: readonly Crumble[], states: readonly CrumbleState[], player: PlayerState, returns = false, byWeight = true, byGrip = false, staysOut: (c: Crumble) => boolean = () => false): CrumbleState[] {
  return crumbles.map((c, i) => {
    const s = states[i] ?? IDLE;
    if (s.phase === 'idle') return (byWeight && standsOn(player, c)) || (byGrip && grips(player, c)) ? { phase: 'warning', steps: CRUMBLE.warningSteps } : s;
    if (s.phase === 'warning') return s.steps <= 1 ? { phase: 'gone', steps: returns ? CRUMBLE.returnSteps : 0 } : { phase: 'warning', steps: s.steps - 1 };
    if (!returns || staysOut(c)) return s;
    if (s.steps > 1) return { phase: 'gone', steps: s.steps - 1 };
    return inTile(player, c) ? { phase: 'gone', steps: 0 } : IDLE;
  });
}
