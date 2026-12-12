// GDD-ART-06: which ground tile picture a solid tile gets, and (GDD-MOV-09) a sand slope tile and the tile under it. Pure logic, no Phaser.
import { SLOPE_CHARS, type SlopeChar, type TileGrid } from '../sim/tilemap';
import type { Place } from './scenery/looks';

/**
 * The frames of the ground sheet: two versions of the top tile, then two of the earth tile, then the six slopes (GDD-MOV-09) in the
 * order of `SLOPE_CHARS`, two versions each, then the six tiles under them.
 */
export const TOP_FRAME = 0;
export const EARTH_FRAME = 2;
export const SLOPE_FRAME = 4;
export const FOOT_FRAME = 16;

/** The version of tile (tx, ty): (7 x column + 3 x row) mod 2, which alternates like a checkerboard. */
export const version = (tx: number, ty: number): number => (7 * tx + 3 * ty) % 2;

/** Whether the solid tile at (`tx`, `ty`) is a top tile: nothing solid directly above it, or it is in the level's top row. */
export const isTopTile = (solid: (tx: number, ty: number) => boolean, tx: number, ty: number): boolean => ty === 0 || !solid(tx, ty - 1);

/**
 * The frame for the tile at (`tx`, `ty`): a top tile when no solid tile lies directly above it (or it is in the level's top row), else an
 * earth tile; the version is (7 x column + 3 x row) mod 2, which alternates like a checkerboard, so neighbours differ. A slope tile
 * (`slope` says which; left out, there are none) gets its slope's frame, and the tile under it that slope's foot frame in the slope's
 * version, so the strip cut along the slope lines up (GDD-MOV-09).
 */
export function groundFrame(
  solid: (tx: number, ty: number) => boolean,
  tx: number,
  ty: number,
  slope: (tx: number, ty: number) => SlopeChar | null = () => null,
): number {
  // GDD-ART-06, GDD-MOV-09: a slope tile, and the tile under it, which takes the slope's version so the cut strip lines up.
  const here = slope(tx, ty);
  if (here !== null) return SLOPE_FRAME + 2 * SLOPE_CHARS.indexOf(here) + version(tx, ty);
  const above = slope(tx, ty - 1);
  if (above !== null) return FOOT_FRAME + 2 * SLOPE_CHARS.indexOf(above) + version(tx, ty - 1);
  const top = isTopTile(solid, tx, ty);
  return (top ? TOP_FRAME : EARTH_FRAME) + version(tx, ty);
}

/**
 * A mixing hash of a tile's column and row, a whole number from 0 to 2^32 - 1: neighbouring tiles get unrelated values, so a choice made
 * from it shows no checker and no stripes.
 */
export const tileHash = (tx: number, ty: number): number => {
  let h = Math.imul(tx, 0x27d4eb2d) ^ Math.imul(ty + 0x9e37, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

/**
 * The mine's ground sheet (`ground-mina.png`) keeps the shared layout's 28 frames and adds after them: the underside (a lip along the
 * bottom edge, two versions), deep rock (two versions), the one-tile ledge (the walk line and the lip, two versions) and the plain rock
 * tile's second version with no ore. Its frame 3, the rock tile's second version, is the one with the ore streak.
 */
export const MINE_UNDERSIDE_FRAME = 28;
export const MINE_DEEP_FRAME = 30;
export const MINE_LEDGE_FRAME = 32;
export const MINE_ROCK_FRAME = 34;
export const MINE_ORE_FRAME = 3;

/** A mine tile's kind: what its ground picture shows (GDD-ART-06). */
export type MineTile = 'top' | 'underside' | 'ledge' | 'deep' | 'rock' | 'ore' | 'slope' | 'foot';

/** Open air at (tx, ty): inside the level, not solid and no slope. */
const openAir = (grid: TileGrid, tx: number, ty: number): boolean =>
  tx >= 0 && ty >= 0 && tx < grid.width && ty < grid.height && !grid.solidTile(tx, ty) && grid.slopeAt(tx, ty) === null;

/** Solid or off the level (a slope is neither). */
const solidOrOff = (grid: TileGrid, tx: number, ty: number): boolean => tx < 0 || ty < 0 || tx >= grid.width || ty >= grid.height || grid.solidTile(tx, ty);

const AROUND = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;

/**
 * GDD-ART-06: the kind of the mine tile at (`tx`, `ty`), null where no ground image is. A slope and the tile under it keep their frames. A
 * solid tile with open air directly above it is a top, with open air directly under it an underside, with both a one-tile ledge; one
 * whose eight neighbours are all solid or off the level is deep rock (so the level's top row, with no air over it, is no top here); any
 * other is plain rock, the lit skin, which carries the ore streak where it touches open air and `tileHash` is a multiple of 4.
 */
export function mineTileKind(grid: TileGrid, tx: number, ty: number): MineTile | null {
  if (grid.slopeAt(tx, ty) !== null) return 'slope';
  if (!grid.solidTile(tx, ty)) return null;
  if (grid.slopeAt(tx, ty - 1) !== null) return 'foot';
  const over = openAir(grid, tx, ty - 1);
  const under = openAir(grid, tx, ty + 1);
  if (over) return under ? 'ledge' : 'top';
  if (under) return 'underside';
  if (AROUND.every(([dx, dy]) => solidOrOff(grid, tx + dx, ty + dy))) return 'deep';
  const air = AROUND.some(([dx, dy]) => openAir(grid, tx + dx, ty + dy));
  return air && tileHash(tx, ty) % 4 === 0 ? 'ore' : 'rock';
}

/**
 * GDD-ART-06: the frame of the mine's ground sheet for the tile at (`tx`, `ty`), by its kind (`mineTileKind`), in the tile's version
 * (`version`): a top, a slope and the tile under it as `groundFrame` gives them; the underside, deep rock and the one-tile ledge from the
 * frames after the 28; plain rock frame 2 or, in its second version, the one with no ore; the ore streak frame 3.
 */
export function mineGroundFrame(grid: TileGrid, tx: number, ty: number): number {
  const v = version(tx, ty);
  switch (mineTileKind(grid, tx, ty)) {
    case 'underside':
      return MINE_UNDERSIDE_FRAME + v;
    case 'deep':
      return MINE_DEEP_FRAME + v;
    case 'ledge':
      return MINE_LEDGE_FRAME + v;
    case 'rock':
      return v === 0 ? EARTH_FRAME : MINE_ROCK_FRAME;
    case 'ore':
      return MINE_ORE_FRAME;
    default:
      return groundFrame((x, y) => grid.solidTile(x, y), tx, ty, (x, y) => grid.slopeAt(x, y));
  }
}

/**
 * The Selva's ground sheet (4-1 Las Ruinas, `scripts/art/selva.mjs`) keeps the shared layout's 28 frames and adds after them, two versions
 * each: deep masonry, the lit left face, the shaded right face, both faces, the underside, the top with its left face, with its right face,
 * with both, and the one-tile ledge. Each is the frame of version 0; version 1 is the next.
 */
export const RUINAS_DEEP_FRAME = 28;
export const RUINAS_FACE_LEFT_FRAME = 30;
export const RUINAS_FACE_RIGHT_FRAME = 32;
export const RUINAS_FACE_BOTH_FRAME = 34;
export const RUINAS_UNDERSIDE_FRAME = 36;
export const RUINAS_TOP_LEFT_FRAME = 38;
export const RUINAS_TOP_RIGHT_FRAME = 40;
export const RUINAS_TOP_BOTH_FRAME = 42;
export const RUINAS_LEDGE_FRAME = 44;

/** A ruins tile's kind: what its ground picture shows (GDD-ART-06). */
export type RuinasTile = 'top' | 'topLeft' | 'topRight' | 'topBoth' | 'ledge' | 'underside' | 'faceLeft' | 'faceRight' | 'faceBoth' | 'deep' | 'earth' | 'slope' | 'foot';

/**
 * GDD-ART-06: the kind of the ruins tile at (`tx`, `ty`), null where no ground image is. A slope and the tile under it keep their frames. A
 * solid tile with open air directly over it is a top, its open sides drawn (a lit left face, a shaded right face); with open air directly
 * under it an underside; with both a one-tile ledge (a lintel's look); with open air only beside it a face. An inside tile, whose eight
 * neighbours are all solid or off the level, is deep (quiet masonry), any other the skin, earth. Off the level counts as solid, so the
 * level's top row, with no air over it, is no top here, as in the mine.
 */
export function ruinasTileKind(grid: TileGrid, tx: number, ty: number): RuinasTile | null {
  if (grid.slopeAt(tx, ty) !== null) return 'slope';
  if (!grid.solidTile(tx, ty)) return null;
  if (grid.slopeAt(tx, ty - 1) !== null) return 'foot';
  const over = openAir(grid, tx, ty - 1);
  const under = openAir(grid, tx, ty + 1);
  const left = openAir(grid, tx - 1, ty);
  const right = openAir(grid, tx + 1, ty);
  if (over && under) return 'ledge';
  if (over) return left && right ? 'topBoth' : left ? 'topLeft' : right ? 'topRight' : 'top';
  if (under) return 'underside';
  if (left && right) return 'faceBoth';
  if (left) return 'faceLeft';
  if (right) return 'faceRight';
  if (AROUND.every(([dx, dy]) => solidOrOff(grid, tx + dx, ty + dy))) return 'deep';
  return 'earth';
}

/**
 * GDD-ART-06: the frame of the Selva's ground sheet for the tile at (`tx`, `ty`), by its kind (`ruinasTileKind`), in the tile's version
 * (`version`): a plain top and the skin from the shared frames (0 and 2), the other kinds from the frames after the 28; a slope and the
 * tile under it as `groundFrame` gives them.
 */
export function ruinasGroundFrame(grid: TileGrid, tx: number, ty: number): number {
  const v = version(tx, ty);
  switch (ruinasTileKind(grid, tx, ty)) {
    case 'top':
      return TOP_FRAME + v;
    case 'earth':
      return EARTH_FRAME + v;
    case 'deep':
      return RUINAS_DEEP_FRAME + v;
    case 'faceLeft':
      return RUINAS_FACE_LEFT_FRAME + v;
    case 'faceRight':
      return RUINAS_FACE_RIGHT_FRAME + v;
    case 'faceBoth':
      return RUINAS_FACE_BOTH_FRAME + v;
    case 'underside':
      return RUINAS_UNDERSIDE_FRAME + v;
    case 'topLeft':
      return RUINAS_TOP_LEFT_FRAME + v;
    case 'topRight':
      return RUINAS_TOP_RIGHT_FRAME + v;
    case 'topBoth':
      return RUINAS_TOP_BOTH_FRAME + v;
    case 'ledge':
      return RUINAS_LEDGE_FRAME + v;
    default:
      return groundFrame((x, y) => grid.solidTile(x, y), tx, ty, (x, y) => grid.slopeAt(x, y));
  }
}

/**
 * GDD-ART-06: the ground frame of a tile in a level of `place`: the mine's rule in the mine and in the engine shed (bare rock underfoot says
 * "inside"), the ruins' rule in the ruins (masonry with its faces drawn), `groundFrame` everywhere else (the peaks' too: they keep the
 * canyon's ground).
 */
export const groundFrameFor = (place: Place | null, grid: TileGrid, tx: number, ty: number): number =>
  place === 'mina' || place === 'casa'
    ? mineGroundFrame(grid, tx, ty)
    : place === 'ruinas'
      ? ruinasGroundFrame(grid, tx, ty)
      : groundFrame((x, y) => grid.solidTile(x, y), tx, ty, (x, y) => grid.slopeAt(x, y));
