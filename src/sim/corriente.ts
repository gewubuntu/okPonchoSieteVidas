// GDD-WLD-20: corrientes, columns of rising air that lift an open poncho. Pure logic, no Phaser (GDD-TEC-02). The lift is in `step`
// (`movement.ts`), which asks the world built here where the air is.
import { HITBOX, TILE } from '../config/tuning';
import { balamAir } from './balam';
import type { Level, RunState } from './run';
import type { TileGrid } from './tilemap';

/** A corriente: a rectangle of whole tiles, every bound included; `row1` is its lowest tile of air, and its vent is the row under it. */
export interface Corriente {
  readonly col0: number;
  readonly col1: number;
  readonly row0: number;
  readonly row1: number;
}

const holds = (c: Corriente, tx: number, ty: number): boolean => tx >= c.col0 && tx <= c.col1 && ty >= c.row0 && ty <= c.row1;

/** Is this tile in a corriente? */
export const inCorriente = (corrientes: readonly Corriente[], tile: { readonly col: number; readonly row: number }): boolean =>
  corrientes.some((c) => holds(c, tile.col, tile.row));

/** The level's world with its corrientes, or itself when it has none. In each column of tiles the air stops under `world`'s first solid tile. */
export function withCorrientes<W extends TileGrid>(world: W, corrientes: readonly Corriente[]): W {
  if (corrientes.length === 0) return world;
  const updraftAt = (x: number, y: number): boolean => {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    const c = corrientes.find((r) => holds(r, tx, ty));
    if (c === undefined) return false;
    for (let t = ty; t <= c.row1; t++) if (world.solidTile(tx, t)) return false;
    return true;
  };
  return { ...world, updraftAt };
}

/** The rising air of a level as it is now: its corrientes, or in Balam's arena (GDD-BOS-05) what the fight has opened. */
export const airNow = (level: Partial<Pick<Level, 'corrientes' | 'balam'>>, run: Pick<RunState, 'balam'>): readonly Corriente[] =>
  level.balam && run.balam ? balamAir(level.balam, run.balam) : level.corrientes ?? [];

/** How far over a corriente's top an open poncho is still on it: where he hovers, tiles. */
const OVER_TOP = 3;

/** GDD-AUD-02: is he on this corriente with an open poncho: in its columns, from where he hovers over its top down to its vent, and no loose stone under him in it? */
function rides(c: Corriente, crumbles: Level['crumbles'], r: Pick<RunState, 'player' | 'crumbles'>): boolean {
  const tx = Math.floor(r.player.x / TILE);
  const ty = Math.floor((r.player.y - HITBOX.height / 2) / TILE);
  if (r.player.gliding !== true || !holds({ ...c, row0: c.row0 - OVER_TOP }, tx, ty)) return false;
  return !crumbles.some((s, i) => s.col === tx && s.row > ty && s.row <= c.row1 && r.crumbles[i]!.phase !== 'gone');
}

/** GDD-AUD-02: did rising air take his open poncho on this step? Once for each ride: hovering over the top, in and out of the air, is the same one. */
export const takenByAir = (level: Partial<Pick<Level, 'crumbles' | 'corrientes' | 'balam'>>, before: RunState, after: RunState): boolean =>
  airNow(level, after).some((c) => rides(c, level.crumbles ?? [], after) && !rides(c, level.crumbles ?? [], before));
