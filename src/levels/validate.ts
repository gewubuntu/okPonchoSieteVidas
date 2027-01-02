// GDD-TEC-04: the level validator. Pure, no Phaser. It checks what the GDD says every level must have (GDD-MOV-09: its sand slopes
// have ground under them and hold nothing else), so a level that breaks a rule fails a test instead of being found in play.
import { ANGUILA, ARMADILLO, AWNING, BALAM, BASE_WIDTH, CACOMIXTLE, CAMERA, CART, CATORCE, COVER, DAMA, ESTRELLA, HITBOX, JICOTEA, LEVEL_RULES, LIANA, LLUVIA, MURCIELAGO, RAIL_RULES, RANA, ROLLO, RONCA, STEP, TILE } from '../config/tuning';
import { rollPath } from '../sim/armadillo';
import { bossStart } from '../sim/boss';
import { bottomRowAt, type Bottom } from '../sim/bottoms';
import { cartFloor, railGround, railLength, type Rail } from '../sim/cart';
import { catorceStart } from '../sim/catorce';
import { hypot } from '../sim/detmath';
import { estrellaStart } from '../sim/estrella';
import { balamStart, balamWorld } from '../sim/balam';
import { roncaSpawn, roncaStart } from '../sim/ronca';
import { gripAt, type Liana } from '../sim/liana';
import { isBossLevel } from '../sim/bossLevel';
import { freshCrumbles, withCrumbles } from '../sim/crumble';
import { freshFlags, withDoors } from '../sim/door';
import { damaBox, freshDamas } from '../sim/dama';
import type { Jicotea } from '../sim/jicotea';
import { fallsAt, strawFloor } from '../sim/lluvia';
import { freshEnemies, kindOf, overlaps, stepEnemy, type Box, type Enemy } from '../sim/enemy';
import { spawn } from '../sim/movement';
import { murcielagoAt } from '../sim/murcielago';
import { RANA_PERIOD, ranaAt } from '../sim/rana';
import { withFragiles } from '../sim/fragile';
import type { Spike } from '../sim/hazards';
import { withPinatas } from '../sim/pinata';
import { groundTop } from '../sim/slope';
import type { Level } from '../sim/run';
import { withSprings } from '../sim/spring';
import type { TileGrid } from '../sim/tilemap';
import { withPools, type Pool } from '../sim/water';
import { corrienteProblems, lianasCross, monoProblems, monoSwing, pejelagartoProblems, tejedoraProblems } from './validateSelva';
import { cameraLimitsAt } from '../ui/camera';
import { buttonBand } from '../ui/touchLayout';
import { WORLD_PLACES } from '../ui/scenery/looks';
import type { LevelEntry } from './index';

export interface Gap {
  readonly col: number;
  readonly width: number;
}

/** Runs of adjacent columns whose bottom row is empty, left to right: GDD-WLD-03, a raised bottom's row in its span of `bottoms`, else the last row. */
export function gaps(world: TileGrid, bottoms?: readonly Bottom[]): readonly Gap[] {
  const found: Gap[] = [];
  let start = -1;
  for (let col = 0; col < world.width; col++) {
    const pit = !world.solidTile(col, bottomRowAt({ world, bottoms }, col));
    if (pit && start < 0) start = col;
    if (!pit && start >= 0) {
      found.push({ col: start, width: col - start });
      start = -1;
    }
  }
  if (start >= 0) found.push({ col: start, width: world.width - start });
  return found;
}

/** The top of the ground at a gap's edge: the highest tile of the solid run that stands on the bottom row there (a gap's edge is never a pit). */
function groundTopAt(world: TileGrid, bottoms: readonly Bottom[] | undefined, col: number): number {
  let row = bottomRowAt({ world, bottoms }, col);
  while (row > 0 && world.solidTile(col, row - 1)) row--;
  return row * TILE;
}

/**
 * GDD-TEC-04, GDD-WLD-10, GDD-WLD-11: the gaps that count, runs of pit columns left uncovered. A pit column is covered by a whole awning
 * (not a torn one), a cordel or a rollo (its whole line: the claw is always there to unroll it) spanning the column, whose top is at most
 * COVER.abovePx above the ground at the pit's nearer edge (the left one when both are as near), and not below it.
 */
export function openGaps(level: Level): readonly Gap[] {
  const { world } = level;
  const covers = [...(level.awnings ?? []).filter((a) => a.torn !== true), ...(level.cordeles ?? []), ...(level.rollos ?? [])];
  return gaps(world, level.bottoms).flatMap((g) => {
    const left = g.col - 1;
    const right = g.col + g.width;
    const open: Gap[] = [];
    let start = -1;
    for (let col = g.col; col <= right; col++) {
      let covered = false;
      if (col < right) {
        const edge = left >= 0 && (right >= world.width || col - left <= right - col) ? left : right;
        const ground = groundTopAt(world, level.bottoms, edge);
        covered = covers.some((c) => c.x <= col * TILE && c.x + c.w >= (col + 1) * TILE && c.y <= ground && ground - c.y <= COVER.abovePx);
      }
      const pit = col < right && !covered;
      if (pit && start < 0) start = col;
      if (!pit && start >= 0) {
        open.push({ col: start, width: col - start });
        start = -1;
      }
    }
    return open;
  });
}

/**
 * GDD-WLD-03: World 3's gaps, the open gaps read left to right, and World 4's and World 5's, which follow World 3's rule (Proposed); each message names
 * the level's world, `worldNo`. In a level whose ledges come back (GDD-WLD-05) a pit column holding a
 * crumbling tile is a bank at its highest crumbling tile's row, not a pit column. A gap's banks are the columns either side of it, each at
 * that row or else at its ground's top, and its limit is set by the drop from the left bank to the right: `base` plus a tile per tile of
 * drop up to `maxDropTiles`, `byRise` for a rise of 1 to 3 tiles, and a higher rise not allowed. Its headroom, the fewest empty tiles over
 * the left bank's top in the left bank's column and every column of the gap (not the right bank's, so a rise is no roof), takes
 * `perMissingRoofTile` off for each tile under `roofTiles`, never under 1; under `minHeadroomLevel` with no drop it is not allowed. A gap at
 * the level's edge has a bank on one side only: the same-height limit, with no roof reading. A gap its lianas carry him over (`lianasCross`) is
 * held to none of this. Not checked here: the one-way direction, rails
 * and the sight rules.
 */
function world3GapProblems(level: Level, worldNo: number): string[] {
  const { world } = level;
  const rule = LEVEL_RULES.world3Gap;
  const rule4 = LEVEL_RULES.kickGap;
  const ledges = new Map<number, number>();
  for (const t of level.crumblesReturn === true ? level.crumbles : []) {
    if (!world.solidTile(t.col, bottomRowAt(level, t.col))) ledges.set(t.col, Math.min(t.row, ledges.get(t.col) ?? t.row));
  }
  const top = (col: number): number => ledges.get(col) ?? groundTopAt(world, level.bottoms, col) / TILE;
  const problems: string[] = [];
  for (const open of openGaps(level)) {
    const end = open.col + open.width;
    let start = -1;
    for (let col = open.col; col <= end; col++) {
      const pit = col < end && !ledges.has(col);
      if (pit && start < 0) start = col;
      if (pit || start < 0) continue;
      const [left, right, width] = [start - 1, col, col - start];
      start = -1;
      const at = `columns ${left + 1} to ${right - 1}`;
      if (left < 0 || right >= world.width) {
        if (width > rule.base) problems.push(`gap of ${width} tiles at ${at}, World ${worldNo} allows ${rule.base}`);
        continue;
      }
      if (lianasCross(level, { col0: left + 1, col1: right - 1, left: top(left), right: top(right) })) continue;
      const drop = top(right) - top(left);
      if (drop < -rule.byRise.length) {
        problems.push(`gap at ${at} rises ${-drop} tiles over a pit, World ${worldNo} allows ${rule.byRise.length}`);
        continue;
      }
      let headroom: number = rule.roofTiles;
      for (let c = left; c < right; c++) {
        let empty = 0;
        while (empty < headroom && !world.solidTile(c, top(left) - 1 - empty)) empty++;
        headroom = empty;
      }
      if (drop <= 0 && headroom < rule.minHeadroomLevel) {
        problems.push(`gap at ${at} has ${headroom} tiles of headroom over its left bank, World ${worldNo} needs ${rule.minHeadroomLevel} where it does not drop`);
        continue;
      }
      const byDrop = drop >= 0 ? rule.base + rule.perDropTile * Math.min(drop, rule.maxDropTiles) : rule.byRise[-drop - 1]!;
      const limit = Math.max(1, byDrop - rule.perMissingRoofTile * (rule.roofTiles - headroom));
      if (width <= limit || (level.kickGaps?.includes(left + 1) && width <= rule4.tiles && drop >= 0 && kickWall(level, left, top(left)))) continue;
      const slope = drop > 0 ? ` with a drop of ${drop} tile${drop === 1 ? '' : 's'}` : drop < 0 ? ` with a rise of ${-drop} tile${drop === -1 ? '' : 's'}` : '';
      const roof = headroom < rule.roofTiles ? ` under a roof ${headroom} tiles over its left bank` : '';
      problems.push(`gap of ${width} tiles at ${at}${slope}${roof}, World ${worldNo} allows ${limit}`);
    }
  }
  return problems;
}

/**
 * GDD-WLD-03: does a wall to kick off stand over a pit's left bank, whose top is at `row`: `kickGap.wall` solid tiles in a column at most
 * `back` tiles behind the edge, no higher than `up` tiles over the bank?
 */
function kickWall(level: Level, left: number, row: number): boolean {
  const { wall, back, up } = LEVEL_RULES.kickGap;
  const tall = (col: number): boolean => {
    let run = 0;
    for (let r = row - 1; r >= row - up; r--) if ((run = level.world.solidTile(col, r) ? run + 1 : 0) >= wall) return true;
    return false;
  };
  return Array.from({ length: back }, (_, i) => left - 1 - i).some(tall);
}

/** The rows a Rana whose middle is at `y` is in. */
const ranaRows = (y: number): number[] => [Math.floor((y - RANA.height / 2) / TILE), Math.ceil((y + RANA.height / 2) / TILE) - 1];

/**
 * GDD-ENM-05, GDD-TEC-04: a Rana's shaft is RANA.minTiles to maxTiles wide, with a firm wall behind each of its places, and on every step of
 * its beat its box touches no solid tile, spike or loose stone.
 */
function ranaProblems(level: Level, def: Enemy): string[] {
  const at = `rana at ${def.x},${def.y}`;
  const problems: string[] = [];
  const wide = (2 * (def.rx ?? 0) + RANA.width) / TILE;
  if (!Number.isInteger(wide) || wide < RANA.minTiles || wide > RANA.maxTiles) return [`${at} hops across ${wide} tiles, expected ${RANA.minTiles} to ${RANA.maxTiles}`];
  const phase = def.phase ?? 0;
  if (!Number.isInteger(phase) || phase < 0 || phase >= RANA_PERIOD) problems.push(`${at} has phase ${phase}, expected a whole step from 0 to ${RANA_PERIOD - 1}`);
  const faces = [def.x - (wide * TILE) / 2 - 1, def.x + (wide * TILE) / 2];
  if (faces.some((x) => ranaRows(def.y).some((r) => !level.world.solidTile(Math.floor(x / TILE), r)))) problems.push(`${at} has no firm wall on both sides`);
  const held = new Set([...level.spikes, ...level.crumbles].map((t) => `${t.col},${t.row}`));
  const touches = Array.from({ length: RANA_PERIOD }, (_, n) => ranaAt(def, n)).some(({ x, y }) =>
    ranaRows(y).some((r) => [Math.floor((x - RANA.width / 2) / TILE), Math.ceil((x + RANA.width / 2) / TILE) - 1].some((c) => level.world.solidTile(c, r) || held.has(`${c},${r}`))),
  );
  if (touches) problems.push(`${at} touches a tile on its beat`);
  return problems;
}

/** GDD-WLD-32, GDD-WLD-21: a thorn vine's tile, and a claw mark's, is air, and the tile on its side is solid. */
const onWallProblems = (level: Level, what: string, all: readonly Spike[]): string[] =>
  all.flatMap((s) => (s.side === undefined || (level.world.solidTile(s.col + s.side, s.row) && !level.world.solidTile(s.col, s.row)) ? [] : [`${what} at ${s.col},${s.row} on no wall`]));

/** GDD-WLD-15: a rail's stretches as lines on the screen: the px columns each covers (from x0 up to x1) and its y = c + k * x. */
function railLines(rail: Rail): { x0: number; x1: number; k: number; c: number }[] {
  let across = 0;
  return rail.segments.map((s) => {
    const from = across;
    across += s.tiles * TILE;
    const [xa, xb] = [rail.x + rail.dir * from, rail.x + rail.dir * across];
    const k = (railGround(rail, across) - railGround(rail, from)) / (xb - xa);
    return { x0: Math.min(xa, xb), x1: Math.max(xa, xb), k, c: railGround(rail, from) - k * xa };
  });
}

/**
 * GDD-WLD-15: a broken end comes after at least RAIL_RULES.levelBeforeEnd tiles of level rail (its trailing level stretches, one or more in a
 * row) and is at least RAIL_RULES.minBrokenTiles tiles from its cart's start; a buffer rail needs neither, and a boss level is exempt from
 * both (GDD-BOS-04). In every level no two rails share a stretch: no px column of one's line lies on the other's line (level or sloped)
 * at the same height; two lines that only cross share none; and no rail starts within CART.width across of another rail's end at the same
 * ground height. Not checked here, but by each level's own tests: the far bank within 5 tiles plus the drop, the 7 tiles of headroom over a
 * cart jump, and a hanging beam's place.
 */
function railProblems(rails: readonly Rail[], boss: boolean): string[] {
  const problems: string[] = [];
  for (const r of boss ? [] : rails) {
    if (r.end !== 'broken') continue;
    let levelTiles = 0;
    for (let i = r.segments.length - 1; i >= 0 && r.segments[i]!.kind === 'level'; i--) levelTiles += r.segments[i]!.tiles;
    if (levelTiles < RAIL_RULES.levelBeforeEnd) problems.push(`broken rail at ${r.x},${r.y} ends after ${levelTiles} tiles of level rail, expected at least ${RAIL_RULES.levelBeforeEnd}`);
    const tiles = railLength(r) / TILE;
    if (tiles < RAIL_RULES.minBrokenTiles) problems.push(`broken rail at ${r.x},${r.y} is ${tiles} tiles long, expected at least ${RAIL_RULES.minBrokenTiles}`);
  }
  const lines = rails.map(railLines);
  rails.forEach((a, i) => {
    for (let j = i + 1; j < rails.length; j++) {
      const b = rails[j]!;
      if (lines[i]!.some((s) => lines[j]!.some((t) => s.k === t.k && s.c === t.c && Math.max(s.x0, t.x0) < Math.min(s.x1, t.x1)))) problems.push(`rails at ${a.x},${a.y} and ${b.x},${b.y} share a stretch`);
    }
  });
  // No rail starts within a cart's width across of another rail's end at the same ground height, so he drops to the ground between the two
  // carts: walking off one stopped cart onto the next one's floor would start it.
  for (const a of rails) {
    const end = { x: a.x + a.dir * railLength(a), y: railGround(a, railLength(a)) };
    for (const b of rails) {
      const d = Math.abs(b.x - end.x);
      if (b !== a && b.y === end.y && d < CART.width) problems.push(`rail at ${b.x},${b.y} starts ${d} px from the end of the rail at ${a.x},${a.y}, under ${CART.width}`);
    }
  }
  return problems;
}

/** GDD-ENM-04: the middle of a Murciélago at each of the MURCIELAGO.periodSteps steps of its loop. */
const loopOf = (def: Enemy): { x: number; y: number }[] => Array.from({ length: MURCIELAGO.periodSteps }, (_, n) => murcielagoAt(def, n));

/**
 * GDD-ENM-04, GDD-TEC-04: a Murciélago's loop is 0 to MURCIELAGO.maxRx px across and 0 to maxRy px up and down, its phase a whole step of the
 * loop, and at every step of it its box touches no solid tile, no spike's tile and no crumbling tile. Boxes that only share an edge with a
 * tile do not touch it.
 */
function murcielagoProblems(level: Level, def: Enemy): string[] {
  const at = `murciélago at ${def.x},${def.y}`;
  const problems: string[] = [];
  const rx = def.rx ?? 0;
  const ry = def.ry ?? 0;
  const phase = def.phase ?? 0;
  if (rx < 0 || rx > MURCIELAGO.maxRx) problems.push(`${at} has rx ${rx}, expected 0 to ${MURCIELAGO.maxRx}`);
  if (ry < 0 || ry > MURCIELAGO.maxRy) problems.push(`${at} has ry ${ry}, expected 0 to ${MURCIELAGO.maxRy}`);
  if (!Number.isInteger(phase) || phase < 0 || phase >= MURCIELAGO.periodSteps) problems.push(`${at} has phase ${phase}, expected a whole step from 0 to ${MURCIELAGO.periodSteps - 1}`);
  const tiles = new Set([...level.spikes, ...level.crumbles].map((t) => `${t.col},${t.row}`));
  const touches = (col: number, row: number): boolean => level.world.solidTile(col, row) || tiles.has(`${col},${row}`);
  const hit = loopOf(def).some(({ x, y }) => {
    const [x0, x1, y0, y1] = [x - MURCIELAGO.width / 2, x + MURCIELAGO.width / 2, y - MURCIELAGO.height / 2, y + MURCIELAGO.height / 2];
    for (let row = Math.floor(y0 / TILE); row * TILE < y1; row++) {
      for (let col = Math.floor(x0 / TILE); col * TILE < x1; col++) if (touches(col, row)) return true;
    }
    return false;
  });
  if (hit) problems.push(`${at} touches a tile on its loop`);
  return problems;
}

/**
 * GDD-WLD-19, GDD-TEC-04: a liana is LIANA.minLength to maxLength px long, hangs from the underside of a solid tile (its anchor on a tile
 * row's bottom edge, under a solid tile; an anchor on a column's edge counts the column to its right), and at every step of its swing,
 * caught from either side, his hanging body box touches no solid tile, sand slope (GDD-MOV-09, its whole tile), spike, crumbling tile, door,
 * fragile wall, spring or piñata (each counted as its whole tile, open, broken or not). Boxes that only share an edge with a tile do not touch
 * it. Not checked here and left to each level's tests, as the rails' unchecked cases are: moving platforms and blocks, carts, awnings,
 * cordeles, rollos, enemies, bosses and their rocks near an arc, a raised bottom's floor line (a body hanging wholly below it is lost,
 * GDD-LIFE-02), and La Catorce's home tiles (her arena's only, GDD-BOS-04). Balam's hang from rings that are only drawn, and swing once his
 * first hit has brought the pillars down (GDD-BOS-05).
 */
function lianaProblems(level: Level, def: Liana): string[] {
  const at = `liana at ${def.x},${def.y}`;
  const problems: string[] = [];
  if (def.length < LIANA.minLength || def.length > LIANA.maxLength) problems.push(`${at} is ${def.length} px long, expected ${LIANA.minLength} to ${LIANA.maxLength}`);
  const world = level.balam ? balamWorld(level.world, level.balam, balamStart(level.balam, 1)) : level.world;
  if (!level.balam && !(def.y % TILE === 0 && world.solidTile(Math.floor(def.x / TILE), Math.floor(def.y / TILE) - 1))) problems.push(`${at} hangs from no solid tile`);
  const tiles = new Set(
    [...level.spikes, ...level.crumbles, ...level.fragiles, ...level.springs, ...level.pinatas, ...level.doors.flatMap((d) => Array.from({ length: d.height }, (_, i) => ({ col: d.col, row: d.row + i })))].map(
      (t) => `${t.col},${t.row}`,
    ),
  );
  const touches = (col: number, row: number): boolean => world.solidTile(col, row) || world.slopeAt(col, row) !== null || tiles.has(`${col},${row}`);
  // One pass covers a catch from either side: the angle at step n + periodSteps / 2 is minus the angle at n, to within a rounding error.
  const hit = Array.from({ length: LIANA.periodSteps }, (_, n) => gripAt(def, { phase: 'held', k: n, dir: 1 })).some(({ x, y }) => {
    const [x0, x1, y0, y1] = [x - HITBOX.width / 2, x + HITBOX.width / 2, y, y + HITBOX.height];
    for (let row = Math.floor(y0 / TILE); row * TILE < y1; row++) {
      for (let col = Math.floor(x0 / TILE); col * TILE < x1; col++) if (touches(col, row)) return true;
    }
    return false;
  });
  if (hit) problems.push(`${at} touches a tile on its arc`);
  return problems;
}

/** GDD-ENM-04: the steps an Armadillo's walk is played for at most, out to one end and back to the other, and each roll's. */
const WALK_STEPS = 20000;
const ROLL_STEPS = 600;

/** An Armadillo's box, its feet's middle at `p`. */
const box = (p: { x: number; y: number }): Box => ({ x0: p.x - ARMADILLO.width / 2, x1: p.x + ARMADILLO.width / 2, y0: p.y - ARMADILLO.height, y1: p.y });

/**
 * GDD-ENM-04, GDD-TEC-04: an Armadillo starts on the ground, the middle of its feet on a level tile's top or a slope's surface (its crumbling
 * tiles whole). Then its walk with no Poncho, out to one end and back to the other, and from every place on it a roll either way, played out
 * on the level's tiles (`rollPath`) until a wall stops it, it falls out of the level or ROLL_STEPS run out, never has its box overlap a
 * standing cart's start: the cart's box at its rail's start, on the rail's ground (GDD-WLD-15). Boxes that only share an edge do not touch.
 */
function armadilloProblems(level: Level, def: Enemy): string[] {
  const at = `armadillo at column ${Math.floor(def.x / TILE)}`;
  const world = withCrumbles(level.world, level.crumbles, freshCrumbles(level.crumbles));
  const top = groundTop(world, def.x, def.y + 1);
  if (top === null || Math.abs(top - def.y) > 1e-6) return [`${at} does not stand on the ground`];
  const carts = (level.rails ?? []).map((r) => {
    const x0 = Math.min(r.x, r.x + r.dir * CART.width);
    const ground = railGround(r, CART.width / 2);
    return { col: Math.floor(x0 / TILE), box: { x0, x1: x0 + CART.width, y0: ground - CART.height, y1: ground } };
  });
  const far = spawn(-1e9, -1e9);
  let s = freshEnemies([def])[0]!;
  const walk: { x: number; y: number }[] = [{ x: s.x, y: def.y }];
  for (let i = 0, turns = 0; i < WALK_STEPS && turns < 2; i++) {
    const next = stepEnemy(def, s, world, far);
    if (next.dir !== s.dir) turns++;
    s = next;
    walk.push({ x: s.x, y: s.y ?? def.y });
  }
  const walks = carts.map((c) => walk.some((p) => overlaps(box(p), c.box)));
  const rolls = carts.map(() => false);
  // Each roll is played once and read against every cart its walk does not already reach.
  if (walks.some((w) => !w)) {
    for (const p of walk) {
      for (const dir of [1, -1] as const) {
        for (const q of rollPath(world, p.x, p.y, dir, ROLL_STEPS).at) {
          carts.forEach((c, k) => {
            if (!walks[k] && overlaps(box(q), c.box)) rolls[k] = true;
          });
        }
      }
    }
  }
  return carts.flatMap((c, k) => (walks[k] ? [`${at} walks into the start of the cart at column ${c.col}`] : rolls[k] ? [`${at} rolls into the start of the cart at column ${c.col}`] : []));
}

/**
 * The rows of the standable tops in column `col`: every solid tile with a non-solid tile over it, and every crumbling tile. One past the
 * level's edge reads as a wall (`solidTile`), which has none.
 */
function topRows(level: Level, col: number): number[] {
  const rows = new Set<number>();
  for (let row = 0; row < level.world.height; row++) if (level.world.solidTile(col, row) && !level.world.solidTile(col, row - 1)) rows.add(row);
  for (const c of level.crumbles) if (c.col === col) rows.add(c.row);
  return [...rows];
}

/**
 * GDD-ENM-04, GDD-WLD-05, GDD-MOV-09: the heights (level y: the tiles' from the top down, then the platforms' in the level's order, each
 * height once) of the grounds he can stand on with the middle of his feet at x, as `stepRun` stands him at the level's start; `floorY` is
 * the cart's floor, whose band (`CACOMIXTLE.sightY` over and under it) a moving platform is read in. In:
 * - solid tile tops, crumbling tiles' (all whole), piñatas' (solid, closed or open), doors' (shut) and fragile walls' (standing till a claw
 *   breaks one), through the same builders as `stepRun`, and the surface of a slope on a tile or in one (`groundTop`); a top counts when the
 *   ground's top just over it is open (`groundTop` finds none there);
 * - one-way platforms whose top covers x (from its left edge to its right, both counted): a still one at its top; a moving one at the highest
 *   top in the band over the part of its path where it covers x. Along its path its left edge is at x0 + (x1 - x0) f and its top at
 *   y0 + (y1 - y0) f, for f from 0 to 1; it covers x while that edge is from x - w to x, the interval of f between (x - w - x0) / (x1 - x0)
 *   and (x - x0) / (x1 - x0) within 0 to 1 (all of it for a path straight up and down over x, none for one beside it). Its top over those f
 *   runs between their ends' y; the highest of it in the band (the smallest y, which puts the camera highest and the cart lowest on the
 *   screen) is the one read, the band's top when the path passes over it.
 * Out: springs, whose top throws him the step he stands on it (`bounce`), so he never rests there. Not read either: the floors of carts (an
 * empty waiting one starts rolling the step after he stands in it, GDD-WLD-15, but one stopped at its buffer and one with a live ringtail in
 * it hold him at rest), moving blocks, awnings, cordeles and strung rollos: not yet, GDD Open Question 49.
 */
function groundsAt(level: Level, x: number, floorY: number): number[] {
  const solid = withFragiles(
    withDoors(withPinatas(withCrumbles(withSprings(level.world, level.springs), level.crumbles, freshCrumbles(level.crumbles)), level.pinatas), level.doors, freshFlags(level.doors)),
    level.fragiles,
    freshFlags(level.fragiles),
  );
  const feet = new Set<number>();
  for (let row = 0; row < level.world.height; row++) {
    const top = groundTop(solid, x, (row + 1) * TILE);
    if (top !== null && groundTop(solid, x, top) === null && !level.springs.some((s) => s.col === Math.floor(x / TILE) && s.row * TILE === top)) feet.add(top);
  }
  for (const p of level.platforms) {
    const k = p.x1 - p.x0;
    const [ea, eb] = [(x - p.w - p.x0) / k, (x - p.x0) / k];
    const [f0, f1] = k === 0 ? (p.x0 <= x && x <= p.x0 + p.w ? [0, 1] : [1, 0]) : [Math.max(0, Math.min(ea, eb)), Math.min(1, Math.max(ea, eb))];
    if (f0 > f1) continue;
    const [ya, yb] = [p.y0 + (p.y1 - p.y0) * f0, p.y0 + (p.y1 - p.y0) * f1];
    const highest = Math.max(Math.min(ya, yb), floorY - CACOMIXTLE.sightY);
    if (highest <= Math.max(ya, yb)) feet.add(highest);
  }
  return [...feet];
}

/**
 * GDD-ENM-04, GDD-UI-04, GDD-CTL-03, GDD-TEC-04: (h), a Cacomixtle's cart is in the round buttons' band when he first sees it (user,
 * 2026-11-17: "Every button"). He stands at the edge of its sight, `CACOMIXTLE.sightX` ahead of its middle along its rail's way (`sees`), on
 * each ground at that x (`groundsAt`) within `CACOMIXTLE.sightY` of its cart's floor, both included (`sees` wakes it at exactly that), the
 * ones that can wake it. Up and down the camera is at its worst at rest, his feet on the line `CAMERA.upFeet` (60% of the screen) within the
 * limits of his column (`cameraLimitsAt`); sideways the band is the same across the whole width, so where the camera holds him does not matter.
 * The cart's box (`CART.width` x `CART.height`, its bottom on the rail's ground under its middle, as `armadilloProblems` has it) on that screen lies between the two lines of `buttonBand`: its bottom at most at
 * the round buttons' top line and its top at least at the pause button's bottom line; sharing a line is clear. The band holds on every phone from
 * 360 CSS px tall, in both layouts and both touch modes, the Fuego button shown, across the whole width (see `buttonBand`), so one problem per
 * ground and line. Left out: pictures under 360 CSS px tall, bottom insets deeper than 28 CSS px and top insets (the GDD says so). A column with
 * no ground in reach, a pit or past the level's edge, has nobody standing in it.
 */
function buttonProblems(level: Level, at: string, rail: Rail, floorY: number): string[] {
  const middle = CART.width / 2;
  const x = rail.x + rail.dir * (middle + CACOMIXTLE.sightX);
  const col = Math.floor(x / TILE);
  const limits = cameraLimitsAt(level, x);
  const bottom = railGround(rail, middle);
  const band = buttonBand();
  const problems: string[] = [];
  for (const feet of groundsAt(level, x, floorY)) {
    if (Math.abs(feet - floorY) > CACOMIXTLE.sightY) continue;
    const cartY = bottom - CART.height - Math.min(limits.bottom, Math.max(limits.top, feet - CAMERA.upFeet));
    if (cartY + CART.height > band.bottom) problems.push(`${at} has its cart's box ${cartY + CART.height - band.bottom} px below the round buttons' top line (y ${band.bottom}) where it first sees him, standing at column ${col}, y ${feet}`);
    // Rails lie on whole px and the cart is 16 tall, so its top is never on the line (43.5): `<` and `<=` give the same (L-025).
    if (cartY < band.top) problems.push(`${at} has its cart's box ${band.top - cartY} px above the pause button's bottom line (y ${band.top}) where it first sees him, standing at column ${col}, y ${feet}`);
  }
  return problems;
}

/**
 * GDD-ENM-04, GDD-TEC-04: a Cacomixtle's rail and its sight stretch. (a) `rail` is a whole number that is a place in `level.rails`;
 * (b) that rail ends at a buffer, so its cart never falls; (c) no two Cacomixtles ride one rail; (d) `x` and `y` are its place at its cart's
 * start: the cart's middle and the cart's floor under it. The sight stretch is the rail from the cart's middle at its start, ahead along its
 * way, for CACOMIXTLE.sightX px across or to the buffer's middle-stop (the rail's length less half the cart), whichever is nearer: (e) no
 * descent segment overlaps it (a segment that only starts where it ends does not); (f) every standable top whose column it overlaps (a
 * solid tile with a non-solid tile over it, or a crumbling tile) is within sightY less a full jump (jumpPx) of the cart's floor at its start,
 * or more than sightY plus a jump from it, so a jump cannot hide him nor wake it early, and so is every one-way platform over those columns (a
 * moving one by the range of its distance over its path); `Enemy.sightException`, the GDD sentence that names
 * the exception, skips (f) alone and is never empty. (h) (GDD-UI-04, user, 2026-11-15: "Layout rule"; 2026-11-17: "Every button"): the cart's
 * box at its start is in the round buttons' band, clear of every touch button in every layout and touch mode, when he first sees it: see `buttonProblems`.
 */
function cacomixtleProblems(level: Level): string[] {
  const problems: string[] = [];
  const rails = level.rails ?? [];
  const taken = new Set<number>();
  const hides = CACOMIXTLE.sightY - CACOMIXTLE.jumpPx;
  const wakes = CACOMIXTLE.sightY + CACOMIXTLE.jumpPx;
  for (const def of level.enemies) {
    if (kindOf(def) !== 'cacomixtle') continue;
    const at = `cacomixtle at ${def.x},${def.y}`;
    // A place that is no whole number, is under 0 or past the list's end finds no rail: that one lookup is check (a).
    const index = def.rail ?? -1;
    const rail = rails[index];
    if (!rail) {
      problems.push(`${at} has rail ${def.rail}, expected a whole number from 0 to ${rails.length - 1}`);
      continue;
    }
    if (rail.end !== 'buffer') problems.push(`${at} rides a rail that ends ${rail.end}, expected a buffer`);
    if (taken.has(index)) problems.push(`${at} rides rail ${index}, which another cacomixtle rides`);
    taken.add(index);
    const middle = CART.width / 2;
    const floor = cartFloor(rail, { phase: 'waiting', m: middle });
    const [x, y] = [rail.x + rail.dir * middle, floor.y];
    if (def.x !== x || def.y !== y) problems.push(`${at} is not at its cart's start, expected ${x},${y}`);
    const end = Math.min(middle + CACOMIXTLE.sightX, railLength(rail) - middle);
    let from = 0;
    for (const s of rail.segments) {
      const to = from + s.tiles * TILE;
      if (s.kind === 'descent' && from < end && to > middle) problems.push(`${at} has a descent in its sight stretch, ${from} to ${to} px across`);
      from = to;
    }
    if (def.sightException === '') problems.push(`${at} has an empty sight exception, expected the GDD sentence that names it`);
    // (h) is the phone's rule, not the ground band's: an exception skips (f) alone.
    problems.push(...buttonProblems(level, at, rail, floor.y));
    if (def.sightException) continue;
    // The stretch's columns. One past the level's edge reads as a wall (`solidTile`), which has no top, so no clamp to the level is needed (L-025).
    const [lo, hi] = [Math.min(x, rail.x + rail.dir * end), Math.max(x, rail.x + rail.dir * end)];
    const [first, last] = [Math.floor(lo / TILE), Math.ceil(hi / TILE)];
    const tops = new Map<string, { col: number; row: number }>();
    for (let col = first; col < last; col++) for (const row of topRows(level, col)) tops.set(`${col},${row}`, { col, row });
    for (const { col, row } of tops.values()) {
      const d = Math.abs(row * TILE - floor.y);
      if (d > hides && d <= wakes) problems.push(`${at} has ground at column ${col}, row ${row}, ${d} px from its cart's floor in its sight stretch, expected within ${hides} or over ${wakes}`);
    }
    // A one-way platform is ground too (GDD-WLD-05): one whose x span (the whole path's, for a moving one) overlaps those columns, and whose
    // distances from the cart's floor over its path's y interval (`near` to `far`) meet the band, for a still one the one distance.
    for (const p of level.platforms) {
      if (Math.min(p.x0, p.x1) >= last * TILE || Math.max(p.x0, p.x1) + p.w <= first * TILE) continue;
      const [top, bottom] = [Math.min(p.y0, p.y1), Math.max(p.y0, p.y1)];
      const near = top <= floor.y && floor.y <= bottom ? 0 : Math.min(Math.abs(top - floor.y), Math.abs(bottom - floor.y));
      const far = Math.max(Math.abs(top - floor.y), Math.abs(bottom - floor.y));
      if (far > hides && near <= wakes) {
        const where = p.x0 === p.x1 && p.y0 === p.y1 ? `at ${p.x0},${p.y0}, ${far} px` : `moving from ${p.x0},${p.y0} to ${p.x1},${p.y1}, ${near} to ${far} px`;
        problems.push(`${at} has a platform ${where} from its cart's floor in its sight stretch, expected within ${hides} or over ${wakes}`);
      }
    }
  }
  return problems;
}

/** GDD-WLD-03: 17 to 51 rows tall; a boss level one screen tall, 17 rows (GDD-BOS-01). */
function heightProblems(level: Level): string[] {
  const rows = level.world.height;
  if (isBossLevel(level)) return rows === LEVEL_RULES.minRows ? [] : [`${rows} rows tall, a boss level is ${LEVEL_RULES.minRows}`];
  return rows < LEVEL_RULES.minRows || rows > LEVEL_RULES.maxRows ? [`${rows} rows tall, expected ${LEVEL_RULES.minRows} to ${LEVEL_RULES.maxRows}`] : [];
}

/**
 * GDD-WLD-03, GDD-TEC-04: the raised bottoms. Each span's row is inside the level and above its last row (a span on the last row is no raised
 * bottom), its columns run left to right inside the level, and no two spans share a column. Under each, every column is solid all the way
 * down from the span's row to the last, or empty all the way: its bottom-row tile decides which, and every tile below it is the same (what
 * is under a raised bottom is never seen, and a pit column never has ground under its floor line to stand on). The spawn, every
 * ofrenda and the exit stand on or above their column's bottom row.
 */
function bottomProblems(level: Level): string[] {
  const { world } = level;
  const spans = level.bottoms ?? [];
  const last = world.height - 1;
  const problems: string[] = [];
  for (const b of spans) {
    const at = `raised bottom at columns ${b.fromCol} to ${b.toCol}`;
    if (b.row < 0 || b.row > last) problems.push(`${at} has its row ${b.row} outside the level`);
    if (b.row === last) problems.push(`${at} is on the level's last row (${last})`);
    if (b.fromCol > b.toCol) problems.push(`${at} runs backwards`);
    if (b.fromCol < 0 || b.toCol >= world.width) problems.push(`${at} reaches outside the level`);
  }
  spans.forEach((a, i) => {
    for (const b of spans.slice(i + 1)) {
      if (a.fromCol <= b.toCol && b.fromCol <= a.toCol) problems.push(`raised bottoms at columns ${a.fromCol} to ${a.toCol} and ${b.fromCol} to ${b.toCol} overlap`);
    }
  });
  for (const b of spans) {
    for (let col = b.fromCol; col <= b.toCol; col++) {
      const under = new Set(Array.from({ length: Math.max(0, last - b.row + 1) }, (_, i) => world.solidTile(col, b.row + i)));
      if (under.size > 1) problems.push(`column ${col} under the raised bottom at row ${b.row} is neither solid nor empty all the way down`);
    }
  }
  const standing: (readonly [string, { readonly x: number; readonly y: number }])[] = [
    ['the spawn', level.spawn],
    ...level.ofrendas.map((o) => [`ofrenda ${o.id}`, o] as const),
    ...(level.exit ? [['the exit', level.exit] as const] : []),
  ];
  for (const [name, p] of standing) {
    const row = bottomRowAt(level, Math.floor(p.x / TILE));
    if (p.y > row * TILE) problems.push(`${name} at ${p.x},${p.y} is below its column's bottom row (${row})`);
  }
  return problems;
}

/** GDD-WLD-17: the back walls' problems: any outside World 3, and each one outside the level, with its corners out of order, or overlapping another. */
function backWallProblems(level: Level, world: number): string[] {
  const walls = level.backWalls ?? [];
  if (walls.length === 0) return [];
  if (world !== 3) return ['back walls, only World 3 has them'];
  const problems: string[] = [];
  const name = (w: (typeof walls)[number]) => `columns ${w.col0} to ${w.col1}, rows ${w.row0} to ${w.row1}`;
  for (const w of walls) {
    if (w.col0 > w.col1 || w.row0 > w.row1) problems.push(`back wall at ${name(w)} has its corners out of order`);
    else if (w.col0 < 0 || w.row0 < 0 || w.col1 >= level.world.width || w.row1 >= level.world.height) problems.push(`back wall at ${name(w)} reaches outside the level`);
  }
  walls.forEach((a, i) => {
    for (const b of walls.slice(i + 1)) {
      if (Math.max(a.col0, b.col0) <= Math.min(a.col1, b.col1) && Math.max(a.row0, b.row0) <= Math.min(a.row1, b.row1)) problems.push(`back walls at ${name(a)} and ${name(b)} overlap`);
    }
  });
  return problems;
}

type Tile = { readonly col: number; readonly row: number };

/** The level's tiles that are not its `#` rows or its slopes, each with its name. */
function heldTiles(level: Level): (readonly [string, Tile])[] {
  return [
    ...level.spikes.map((t) => ['spike', t] as const),
    ...level.springs.map((t) => ['spring', t] as const),
    ...level.crumbles.map((t) => ['crumbling tile', t] as const),
    ...level.pinatas.map((t) => ['piñata', t] as const),
    ...level.fragiles.map((t) => ['fragile wall', t] as const),
    ...level.doors.flatMap((d) => Array.from({ length: d.height }, (_, i) => ['door', { col: d.col, row: d.row + i }] as const)),
  ];
}

/** Whether tile `t` lies in the columns and rows given, every bound included. */
const tileIn = (t: Tile, col0: number, col1: number, row0: number, row1: number): boolean => t.col >= col0 && t.col <= col1 && t.row >= row0 && t.row <= row1;

/**
 * GDD-WLD-24, GDD-TEC-04: a pool's corners are in order and inside the level; every column has a solid tile in the pool's bottom row or the
 * row under it (the level's bottom is open); in every row each side has one in the pool's edge column or the column beside it; no slope,
 * spring, crumbling tile, spike, door, fragile wall or piñata is in it; and no two pools share a tile or touch: at least a tile lies between
 * them in columns or in rows.
 */
function poolProblems(level: Level): string[] {
  const { world } = level;
  const pools = level.pools ?? [];
  const problems: string[] = [];
  const name = (p: (typeof pools)[number]) => `columns ${p.col0} to ${p.col1}, rows ${p.row0} to ${p.row1}`;
  const held = heldTiles(level);
  for (const p of pools) {
    const at = `pool at ${name(p)}`;
    if (p.col0 > p.col1 || p.row0 > p.row1) {
      problems.push(`${at} has its corners out of order`);
      continue;
    }
    if (p.col0 < 0 || p.row0 < 0 || p.col1 >= world.width || p.row1 >= world.height) {
      problems.push(`${at} reaches outside the level`);
      continue;
    }
    for (let col = p.col0; col <= p.col1; col++) if (!world.solidTile(col, p.row1) && !world.solidTile(col, p.row1 + 1)) problems.push(`${at} has no floor in column ${col}`);
    for (let row = p.row0; row <= p.row1; row++) {
      if (!world.solidTile(p.col0, row) && !world.solidTile(p.col0 - 1, row)) problems.push(`${at} is open at its left side in row ${row}`);
      if (!world.solidTile(p.col1, row) && !world.solidTile(p.col1 + 1, row)) problems.push(`${at} is open at its right side in row ${row}`);
      for (let col = p.col0; col <= p.col1; col++) if (world.slopeAt(col, row) !== null) problems.push(`${at} holds a slope at ${col},${row}`);
    }
    for (const [what, t] of held) if (tileIn(t, p.col0, p.col1, p.row0, p.row1)) problems.push(`${at} holds a ${what} at ${t.col},${t.row}`);
  }
  pools.forEach((a, i) => {
    for (const b of pools.slice(i + 1)) {
      if (a.col0 <= b.col1 + 1 && b.col0 <= a.col1 + 1 && a.row0 <= b.row1 + 1 && b.row0 <= a.row1 + 1) problems.push(`pools at ${name(a)} and ${name(b)} touch or overlap`);
    }
  });
  return problems;
}

/**
 * GDD-WLD-24, GDD-TEC-04: what a level's currents, its ojos de agua and its salt water share. Each one's corners are in order (else nothing
 * more is said of it) and it lies wholly inside one of the level's pools; `own` adds what only its kind asks, given that pool if there is one;
 * and no two of a kind share a tile.
 */
function inPoolProblems<T extends Pool>(level: Level, what: string, rects: readonly T[], own: (rect: T, pool: Pool | undefined, at: string) => string[]): string[] {
  const pools = level.pools ?? [];
  const problems: string[] = [];
  const name = (r: T) => `columns ${r.col0} to ${r.col1}, rows ${r.row0} to ${r.row1}`;
  const ordered = rects.filter((r) => r.col0 <= r.col1 && r.row0 <= r.row1);
  for (const r of rects) {
    const at = `${what} at ${name(r)}`;
    if (!ordered.includes(r)) {
      problems.push(`${at} has its corners out of order`);
      continue;
    }
    const pool = pools.find((p) => r.col0 >= p.col0 && r.col1 <= p.col1 && r.row0 >= p.row0 && r.row1 <= p.row1);
    if (!pool) problems.push(`${at} is not inside one pool`);
    problems.push(...own(r, pool, at));
  }
  ordered.forEach((a, i) => {
    for (const b of ordered.slice(i + 1)) {
      if (a.col0 <= b.col1 && b.col0 <= a.col1 && a.row0 <= b.row1 && b.row0 <= a.row1) problems.push(`${what}s at ${name(a)} and ${name(b)} overlap`);
    }
  });
  return problems;
}

/** GDD-WLD-24, GDD-TEC-04: a current is in a pool (`inPoolProblems`) and runs, no faster than `LEVEL_RULES.maxCurrent` either way. */
function currentProblems(level: Level): string[] {
  return inPoolProblems(level, 'current', level.currents ?? [], (c, _pool, at) => [
    ...(c.speed === 0 ? [`${at} stands still`] : []),
    ...(Math.abs(c.speed) > LEVEL_RULES.maxCurrent ? [`${at} runs at ${c.speed} px/s, at most ${LEVEL_RULES.maxCurrent}`] : []),
  ]);
}

/** GDD-WLD-24, GDD-TEC-04: an ojo de agua is in a pool (`inPoolProblems`) and its top row is that pool's. */
function ojoProblems(level: Level): string[] {
  return inPoolProblems(level, 'ojo', level.ojos ?? [], (o, pool, at) => (pool && o.row0 !== pool.row0 ? [`${at} does not reach the surface`] : []));
}

/**
 * GDD-WLD-24, GDD-TEC-04: a salt is in a pool (`inPoolProblems`), down to its floor, with `LEVEL_RULES.freshOverSalt` rows of fresh water over
 * it, and solid tiles beside it in all its rows: one problem a side, from the first open row. Beyond the level's edge the grid is solid.
 */
function saltProblems(level: Level): string[] {
  const [fewest, most] = LEVEL_RULES.freshOverSalt;
  return inPoolProblems(level, 'salt', level.salts ?? [], (salt, pool, at) => {
    if (!pool) return [];
    const fresh = salt.row0 - pool.row0;
    const rows = Array.from({ length: salt.row1 - salt.row0 + 1 }, (_, i) => salt.row0 + i);
    return [
      ...(salt.row1 !== pool.row1 ? [`${at} does not reach the pool's floor`] : []),
      ...(fresh < fewest || fresh > most ? [`${at} lies ${fresh} tiles under the surface, ${fewest} to ${most}`] : []),
      ...[salt.col0 - 1, salt.col1 + 1].flatMap((col) => {
        const row = rows.find((r) => !level.world.solidTile(col, r));
        return row === undefined ? [] : [`${at} is open at column ${col}, row ${row}`];
      }),
    ];
  });
}

/**
 * GDD-ENM-06, GDD-TEC-04: a Jicotea lies on a pool's surface with her whole shell over that pool (else nothing more is said of her); the
 * tiles her shell and his box on it pass from asleep to the bottom hold nothing solid or sharp and do not go below the pool; and no two
 * shells overlap across.
 */
function jicoteaProblems(level: Level): string[] {
  const problems: string[] = [];
  const half = JICOTEA.width / 2;
  const blocking = heldTiles(level).filter(([what]) => what !== 'crumbling tile');
  const afloat: Jicotea[] = [];
  for (const j of level.jicoteas ?? []) {
    const at = `jicotea at ${j.x},${j.y}`;
    const pool = (level.pools ?? []).find((p) => p.row0 * TILE === j.y && p.col0 * TILE <= j.x - half && (p.col1 + 1) * TILE >= j.x + half);
    if (!pool) {
      problems.push(`${at} lies on no pool's surface`);
      continue;
    }
    afloat.push(j);
    // A surface is a tile's edge, so neither end of the way lies on one.
    const top = j.y - JICOTEA.overPx;
    const firstRow = Math.floor((top - HITBOX.height) / TILE);
    const lastRow = Math.floor((top + JICOTEA.depth + JICOTEA.height) / TILE);
    const firstCol = Math.floor((j.x - half) / TILE);
    const lastCol = Math.ceil((j.x + half) / TILE) - 1;
    const way = Array.from({ length: lastRow - firstRow + 1 }, (_, r) => Array.from({ length: lastCol - firstCol + 1 }, (_c, c) => ({ col: firstCol + c, row: firstRow + r }))).flat();
    const stop = way.find(
      (t) =>
        t.row > pool.row1 ||
        level.world.solidTile(t.col, t.row) ||
        (level.lajas ?? []).some((l) => tileIn(t, l.col0, l.col1, l.row, l.row)) ||
        blocking.some(([, h]) => h.col === t.col && h.row === t.row),
    );
    if (stop) problems.push(`${at} has no clear way down at ${stop.col},${stop.row}`);
  }
  afloat.forEach((a, i) => {
    for (const b of afloat.slice(i + 1)) if (Math.abs(a.x - b.x) < JICOTEA.width) problems.push(`jicoteas at ${a.x},${a.y} and ${b.x},${b.y} overlap`);
  });
  return problems;
}

/**
 * GDD-WLD-25, GDD-TEC-04: a crust's ends are in order and inside the level; its run holds no level tile, slope, spike, spring, crumbling
 * tile, piñata, fragile wall, door or other crust, nor water, where no dive breaks it, unless it lies over the cloud within an Anguila's
 * strike (GDD-ENM-06); and a level tile stands at both its ends (the level's edge is one).
 */
function lajaProblems(level: Level): string[] {
  const { world } = level;
  const lajas = level.lajas ?? [];
  const problems: string[] = [];
  const name = (l: (typeof lajas)[number]) => `columns ${l.col0} to ${l.col1}, row ${l.row}`;
  const held = heldTiles(level);
  for (const l of lajas) {
    const at = `laja at ${name(l)}`;
    const struck = (level.anguilas ?? []).some((a) => {
      const up = a.y - (l.row + 1) * TILE;
      return up >= 0 && up < ANGUILA.height && (level.salts ?? []).some((c) => c.row0 * TILE === a.y && a.x >= c.col0 * TILE && a.x < (c.col1 + 1) * TILE && c.col0 <= l.col0 && c.col1 >= l.col1);
    });
    if (l.col0 > l.col1) {
      problems.push(`${at} has its ends out of order`);
      continue;
    }
    if (l.col0 < 0 || l.row < 0 || l.col1 >= world.width || l.row >= world.height) {
      problems.push(`${at} reaches outside the level`);
      continue;
    }
    for (let col = l.col0; col <= l.col1; col++) {
      if (world.solidTile(col, l.row)) problems.push(`${at} has a level tile at ${col},${l.row}`);
      if (world.slopeAt(col, l.row) !== null) problems.push(`${at} has a slope at ${col},${l.row}`);
      if (!struck && (level.pools ?? []).some((p) => tileIn({ col, row: l.row }, p.col0, p.col1, p.row0, p.row1))) problems.push(`${at} holds water at ${col},${l.row}`);
    }
    if (!world.solidTile(l.col0 - 1, l.row)) problems.push(`${at} has no level tile at its left end`);
    if (!world.solidTile(l.col1 + 1, l.row)) problems.push(`${at} has no level tile at its right end`);
    for (const [what, t] of held) if (tileIn(t, l.col0, l.col1, l.row, l.row)) problems.push(`${at} holds a ${what} at ${t.col},${t.row}`);
  }
  lajas.forEach((a, i) => {
    for (const b of lajas.slice(i + 1)) {
      if (a.row === b.row && a.col0 <= b.col1 && b.col0 <= a.col1) problems.push(`lajas at ${name(a)} and ${name(b)} overlap`);
    }
  });
  return problems;
}

/**
 * GDD-WLD-25, GDD-TEC-04: an upright crust's corners are in order and inside the level; no level tile, slope, crust, other upright crust nor
 * anything else that holds a tile is in it (water may be); and a level tile stands over and under every one of its columns.
 */
function muroProblems(level: Level): string[] {
  const { world } = level;
  const muros = level.muros ?? [];
  const problems: string[] = [];
  const held = heldTiles(level);
  muros.forEach((m, i) => {
    const at = `muro at columns ${m.col0} to ${m.col1}, rows ${m.row0} to ${m.row1}`;
    if (m.col0 > m.col1 || m.row0 > m.row1) {
      problems.push(`${at} has its corners out of order`);
      return;
    }
    if (m.col0 < 0 || m.row0 < 0 || m.col1 >= world.width || m.row1 >= world.height) {
      problems.push(`${at} reaches outside the level`);
      return;
    }
    for (let col = m.col0; col <= m.col1; col++) {
      for (let row = m.row0; row <= m.row1; row++) if (world.solidTile(col, row) || world.slopeAt(col, row) !== null) problems.push(`${at} has a level tile at ${col},${row}`);
      if (!world.solidTile(col, m.row0 - 1)) problems.push(`${at} has no level tile over column ${col}`);
      if (!world.solidTile(col, m.row1 + 1)) problems.push(`${at} has no level tile under column ${col}`);
    }
    for (const l of level.lajas ?? []) if (l.row >= m.row0 && l.row <= m.row1 && l.col0 <= m.col1 && m.col0 <= l.col1) problems.push(`${at} holds a crust in row ${l.row}`);
    for (const [what, t] of held) if (tileIn(t, m.col0, m.col1, m.row0, m.row1)) problems.push(`${at} holds a ${what} at ${t.col},${t.row}`);
    for (const o of muros.slice(i + 1)) if (m.col0 <= o.col1 && o.col0 <= m.col1 && m.row0 <= o.row1 && o.row0 <= m.row1) problems.push(`${at} overlaps another`);
  });
  return problems;
}

/**
 * GDD-ENM-06, GDD-TEC-04: a Dama Blanca's whole box is in one pool, and in no rock, at home, no nearer to a respawn point than any
 * enemy; and a drip falls through air on a pool's surface, no oftener than she warns and rests.
 */
function damaProblems(level: Level): string[] {
  const problems: string[] = [];
  const pools = level.pools ?? [];
  for (const d of level.damas ?? []) {
    const at = `dama at ${d.x},${d.y}`;
    const b = damaBox(d, freshDamas([d])[0]!);
    if (!pools.some((p) => b.x0 >= p.col0 * TILE && b.x1 <= (p.col1 + 1) * TILE && b.y0 >= p.row0 * TILE && b.y1 <= (p.row1 + 1) * TILE)) problems.push(`${at} is not inside one pool`);
    for (let col = Math.floor(b.x0 / TILE); col * TILE < b.x1; col++) for (let row = Math.floor(b.y0 / TILE); row * TILE < b.y1; row++) if (level.world.solidTile(col, row)) problems.push(`${at} is in the rock at ${col},${row}`);
    for (const r of [level.spawn, ...level.ofrendas]) {
      const far = hypot(d.x - r.x, d.y - r.y);
      if (far < LEVEL_RULES.enemyClearance) problems.push(`${at} is ${Math.floor(far)} px from the respawn at ${r.x},${r.y}, under ${LEVEL_RULES.enemyClearance}`);
    }
  }
  const least = DAMA.hearSteps + DAMA.restSteps;
  for (const g of level.goteras ?? []) {
    const at = `gotera at ${g.x},${g.y}`;
    const col = Math.floor(g.x / TILE);
    if (!pools.some((p) => p.row0 * TILE === g.y && col >= p.col0 && col <= p.col1) || level.world.solidTile(col, g.y / TILE)) problems.push(`${at} falls on no water`);
    else if (level.world.solidTile(col, g.y / TILE - 1)) problems.push(`${at} has rock right over the water`);
    if (g.every < least) problems.push(`${at} falls every ${g.every} steps, at least ${least}`);
  }
  return problems;
}

/**
 * GDD-WLD-29, GDD-TEC-04: a popote's corners are in order and inside the level; it hangs from rock over every one of its columns, in open air:
 * no level tile, water, crust or other popote is in it, nor anything else that holds a tile.
 */
function popoteProblems(level: Level): string[] {
  const { world } = level;
  const popotes = level.popotes ?? [];
  const problems: string[] = [];
  const held = heldTiles(level);
  popotes.forEach((p, i) => {
    const at = `popote at columns ${p.col0} to ${p.col1}, rows ${p.row0} to ${p.row1}`;
    if (p.col0 > p.col1 || p.row0 > p.row1) {
      problems.push(`${at} has its corners out of order`);
      return;
    }
    if (p.col0 < 0 || p.row0 < 0 || p.col1 >= world.width || p.row1 >= world.height) {
      problems.push(`${at} reaches outside the level`);
      return;
    }
    for (let col = p.col0; col <= p.col1; col++) {
      if (!world.solidTile(col, p.row0 - 1)) problems.push(`${at} hangs from nothing in column ${col}`);
      for (let row = p.row0; row <= p.row1; row++) if (world.solidTile(col, row) || world.slopeAt(col, row) !== null) problems.push(`${at} has a level tile at ${col},${row}`);
    }
    for (const w of level.pools ?? []) if (p.col0 <= w.col1 && w.col0 <= p.col1 && p.row0 <= w.row1 && w.row0 <= p.row1) problems.push(`${at} hangs in the water`);
    for (const l of level.lajas ?? []) if (tileIn({ col: Math.max(l.col0, p.col0), row: l.row }, p.col0, Math.min(p.col1, l.col1), p.row0, p.row1)) problems.push(`${at} holds a crust in row ${l.row}`);
    for (const [what, t] of held) if (tileIn(t, p.col0, p.col1, p.row0, p.row1)) problems.push(`${at} holds a ${what} at ${t.col},${t.row}`);
    for (const o of popotes.slice(i + 1)) if (p.col0 <= o.col1 && o.col0 <= p.col1 && p.row0 <= o.row1 && o.row0 <= p.row1) problems.push(`${at} overlaps another`);
  });
  return problems;
}

/** GDD-ENM-06, GDD-TEC-04: an Anguila lies on a cloud with her whole width, in no rock, no nearer to a respawn point than any enemy. */
function anguilaProblems(level: Level): string[] {
  return (level.anguilas ?? []).flatMap((a) => {
    const at = `anguila at ${a.x},${a.y}`;
    const x0 = a.x - ANGUILA.width / 2;
    const x1 = a.x + ANGUILA.width / 2;
    if (!(level.salts ?? []).some((c) => c.row0 * TILE === a.y && x0 >= c.col0 * TILE && x1 <= (c.col1 + 1) * TILE)) return [`${at} lies on no cloud`];
    const rock = [Math.floor(x0 / TILE), Math.ceil(x1 / TILE) - 1].find((col) => level.world.solidTile(col, a.y / TILE));
    const near = [level.spawn, ...level.ofrendas].find((o) => hypot(a.x - o.x, a.y - o.y) < LEVEL_RULES.enemyClearance);
    return [...(rock === undefined ? [] : [`${at} is in the rock at column ${rock}`]), ...(near ? [`${at} is under ${LEVEL_RULES.enemyClearance} px from the respawn at ${near.x},${near.y}`] : [])];
  });
}

/**
 * GDD-WLD-30, GDD-TEC-04: a rain of straws has its columns in order and inside the level and shares none with another; in each the roof is
 * rock, or the column is rock from the top; and the last straw is down before the bell tolls again.
 */
function lluviaProblems(level: Level): string[] {
  const { world } = level;
  const lluvias = level.lluvias ?? [];
  return lluvias.flatMap((l, i) => {
    const at = `lluvia at columns ${l.col0} to ${l.col1}`;
    if (l.col0 > l.col1 || l.col0 < 0 || l.col1 >= world.width || l.row0 < 1 || l.row0 >= world.height) return [`${at} is not inside the level`];
    const problems: string[] = [];
    let last = 0;
    for (let col = l.col0; col <= l.col1; col++) {
      if (world.solidTile(col, l.row0)) continue;
      if (!world.solidTile(col, l.row0 - 1)) problems.push(`${at} hangs from nothing in column ${col}`);
      last = Math.max(last, fallsAt(l, col) + Math.ceil((strawFloor(l, col, withPools(world, level.pools ?? [])) - l.row0 * TILE + LLUVIA.length) / (LLUVIA.speed * STEP)));
    }
    if (l.every < last) problems.push(`${at} begins again after ${l.every} steps, before its last straw is down at ${last}`);
    for (const o of lluvias.slice(i + 1)) if (l.col0 <= o.col1 && o.col0 <= l.col1) problems.push(`${at} shares columns with another`);
    return problems;
  });
}

/** Every problem with the level, as one sentence each; empty when it passes. */
export function validateLevel(entry: LevelEntry): readonly string[] {
  const { level } = entry;
  const problems: string[] = [];
  const screen = BASE_WIDTH / TILE;

  const width = level.world.width;
  if (isBossLevel(level)) {
    // GDD-BOS-01: a boss level has no ofrendas (its checkpoint is the arena start) and no exit (beating the boss clears it), and is one screen wide.
    if (level.ofrendas.length !== 0) problems.push(`${level.ofrendas.length} ofrendas, a boss level has none`);
    if (level.exit) problems.push('an exit, a boss level has none');
    if (width !== screen) problems.push(`${width} tiles wide, a boss level is one screen (${screen})`);
  } else {
    // GDD-WLD-03: 3 ofrenda checkpoints and an exit.
    if (level.ofrendas.length !== LEVEL_RULES.ofrendas) problems.push(`${level.ofrendas.length} ofrendas, expected ${LEVEL_RULES.ofrendas}`);
    if (!entry.test && !level.exit) problems.push('no exit');

    // GDD-WLD-03: 3 screens wide at least, and at most the world's longest (6 in Worlds 0 and 1, 8 from World 2 on).
    const most = LEVEL_RULES.maxScreens[entry.world];
    if (most === undefined) problems.push(`no length limit for World ${entry.world}`);
    else {
      const min = LEVEL_RULES.minScreens * screen;
      const max = most * screen;
      if (!entry.test && (width < min || width > max)) problems.push(`${width} tiles wide, expected ${min} to ${max} (${LEVEL_RULES.minScreens} to ${most} screens)`);
    }
  }
  // GDD-WLD-15: a rail's limits (a boss level is exempt from the level run and the 12 tiles, GDD-BOS-04), no shared stretch and no rail
  // starting at another's end.
  problems.push(...railProblems(level.rails ?? [], isBossLevel(level)));
  // GDD-WLD-19: a liana's length, its anchor and its arc.
  for (const def of level.lianas ?? []) problems.push(...lianaProblems(level, def));
  // GDD-WLD-20: where corrientes stand, their size, their vent and their air.
  problems.push(...corrienteProblems(level, entry.world));

  // GDD-WLD-03: gaps never exceed the world's limit; World 3's depends on the drop and the roof, and World 4's and World 5's gaps follow
  // World 3's rule (Proposed).
  const limit = LEVEL_RULES.maxGapTiles[entry.world];
  if (entry.world === 3 || entry.world === 4 || entry.world === 5) problems.push(...world3GapProblems(level, entry.world));
  else if (limit === undefined) problems.push(`no gap limit for World ${entry.world}`);
  else {
    for (const g of openGaps(level)) {
      if (g.width > limit) problems.push(`gap of ${g.width} tiles at columns ${g.col} to ${g.col + g.width - 1}, World ${entry.world} allows ${limit}`);
    }
  }

  // GDD-WLD-05, GDD-WLD-31: crumbled ledges come back in World 3's levels and World 4's (test levels too), and in no other world's.
  if (level.crumblesReturn === true && entry.world !== 3 && entry.world !== 4) problems.push('crumbling tiles that come back, only Worlds 3 and 4 have them');
  if (level.crumblesByGrip === true && entry.world !== 4) problems.push('loose stones his claws wake, only World 4 has them');
  if (entry.world === 4 && level.crumbles.length > 0 && !(level.crumblesReturn === true && level.crumblesByGrip === true)) problems.push("loose stones that his claws do not wake or that do not come back, World 4's do both");
  problems.push(...onWallProblems(level, 'thorns', level.spikes), ...onWallProblems(level, 'claw marks', level.garras ?? []));
  if (entry.world === 3 && level.crumbles.length > 0 && level.crumblesReturn !== true) problems.push("crumbling tiles that do not come back, World 3's do");

  // GDD-ART-06: a level chooses its place among its world's: World 3's, World 4's and (World 4's, until it is drawn) World 5's, and only there.
  const worldPlaces = WORLD_PLACES[entry.world];
  if (entry.place !== undefined) {
    if (worldPlaces === undefined) problems.push(`a place (${entry.place}), only a World 3, World 4 or World 5 level chooses one`);
    else if (!worldPlaces.includes(entry.place)) problems.push(`a place (${entry.place}), not one of World ${entry.world}'s (${worldPlaces.join(', ')})`);
  }

  // GDD-WLD-17: the rock back walls, only in World 3, each inside the level with its corners in order, no two sharing a tile.
  problems.push(...backWallProblems(level, entry.world));

  // GDD-WLD-03, GDD-TEC-04: the level's height and its raised bottoms, a test level's too.
  problems.push(...heightProblems(level), ...bottomProblems(level));

  // GDD-WLD-24, GDD-WLD-25, GDD-ENM-06: the pools, their currents, ojos de agua and salt, the Jicoteas on them, and the crusts.
  problems.push(...poolProblems(level), ...currentProblems(level), ...ojoProblems(level), ...saltProblems(level), ...jicoteaProblems(level), ...lajaProblems(level), ...muroProblems(level), ...damaProblems(level), ...popoteProblems(level), ...anguilaProblems(level), ...lluviaProblems(level));

  // GDD-ENM-01: no enemy starts within 3 tiles of a respawn; GDD-ENM-04, GDD-ENM-05: a Murciélago comes no nearer anywhere on its loop, nor a Mono araña on its swing.
  const respawns = [level.spawn, ...level.ofrendas];
  for (const e of level.enemies) {
    const places = kindOf(e) === 'murcielago' ? loopOf(e) : kindOf(e) === 'mono' ? monoSwing(e) : [e];
    for (const r of respawns) {
      const d = Math.min(...places.map((p) => hypot(p.x - r.x, p.y - r.y)));
      if (d < LEVEL_RULES.enemyClearance) problems.push(`${kindOf(e)} at ${e.x},${e.y} is ${Math.floor(d)} px from the respawn at ${r.x},${r.y}, under ${LEVEL_RULES.enemyClearance}`);
    }
  }

  // GDD-ENM-04: each Murciélago's loop; each Armadillo's ground, walk and rolls, and only World 3 has them.
  for (const e of level.enemies) if (kindOf(e) === 'murcielago') problems.push(...murcielagoProblems(level, e));
  for (const e of level.enemies) if (kindOf(e) === 'armadillo') problems.push(...armadilloProblems(level, e));
  for (const e of level.enemies) if (kindOf(e) === 'armadillo' && entry.world !== 3) problems.push(`armadillo at column ${Math.floor(e.x / TILE)} in World ${entry.world}, only World 3 has them`);
  for (const e of level.enemies) if (kindOf(e) === 'rana') problems.push(...ranaProblems(level, e));
  for (const e of level.enemies) if (kindOf(e) === 'pejelagarto') problems.push(...pejelagartoProblems(level, e));
  for (const e of level.enemies) if (kindOf(e) === 'tejedora') problems.push(...tejedoraProblems(level, e));
  for (const e of level.enemies) if (kindOf(e) === 'mono') problems.push(...monoProblems(level, e));
  // GDD-ENM-04: each Cacomixtle's rail, place and sight stretch, and only World 3 has them.
  problems.push(...cacomixtleProblems(level));
  for (const e of level.enemies) if (kindOf(e) === 'cacomixtle' && entry.world !== 3) problems.push(`cacomixtle at ${e.x},${e.y} in World ${entry.world}, only World 3 has them`);

  // GDD-ENM-01, GDD-BOS-01: the boss starts at least 3 tiles from the spawn, his only respawn.
  if (level.boss) {
    const start = bossStart(level.boss, 0);
    const d = hypot(start.x - level.spawn.x, start.y - level.spawn.y);
    if (d < LEVEL_RULES.enemyClearance) problems.push(`the boss starts ${Math.floor(d)} px from the spawn, under ${LEVEL_RULES.enemyClearance}`);
  }
  // GDD-BOS-03: La Estrella too, by her box's middle, at the start of each phase: a lost life starts her phase again (GDD-BOS-01).
  if (level.estrella) {
    for (const hits of [0, 1, 2]) {
      const start = estrellaStart(level.estrella, hits);
      const d = hypot(start.x - level.spawn.x, start.y - ESTRELLA.height / 2 - level.spawn.y);
      if (d < LEVEL_RULES.enemyClearance) problems.push(`La Estrella starts phase ${hits + 1} ${Math.floor(d)} px from the spawn, under ${LEVEL_RULES.enemyClearance}`);
    }
  }
  // GDD-BOS-04: and La Catorce, by her box's middle, at the start of each phase.
  if (level.catorce) {
    for (const hits of [0, 1, 2]) {
      const start = catorceStart(level.catorce, hits);
      const d = hypot(start.x - level.spawn.x, level.catorce.floor - CATORCE.height / 2 - level.spawn.y);
      if (d < LEVEL_RULES.enemyClearance) problems.push(`La Catorce starts phase ${hits + 1} ${Math.floor(d)} px from the spawn, under ${LEVEL_RULES.enemyClearance}`);
    }
  }

  // GDD-BOS-05: and Balam, by his box's middle, on his plinth, where he starts each phase.
  if (level.balam) {
    const start = balamStart(level.balam, 0);
    const d = hypot(start.x - level.spawn.x, start.y - BALAM.height / 2 - level.spawn.y);
    if (d < LEVEL_RULES.enemyClearance) problems.push(`Balam starts ${Math.floor(d)} px from the spawn, under ${LEVEL_RULES.enemyClearance}`);
  }

  // GDD-BOS-06: and La Ronca, by her box's middle, from where he starts each phase.
  if (level.ronca) {
    for (const hits of [0, 1, 2]) {
      const start = roncaStart(level.ronca, hits);
      const from = roncaSpawn(level.ronca, start) ?? level.spawn;
      const d = hypot(start.x - from.x, start.y - RONCA.height / 2 - from.y);
      if (d < LEVEL_RULES.enemyClearance) problems.push(`La Ronca starts phase ${hits + 1} ${Math.floor(d)} px from where he starts it, under ${LEVEL_RULES.enemyClearance}`);
    }
  }

  // GDD-MOV-09: every sand slope tile has a level tile directly under it (so none hangs in the air or sits in the bottom row) and holds
  // none of the level's other tiles.
  const held = heldTiles(level);
  for (let row = 0; row < level.world.height; row++) {
    for (let col = 0; col < level.world.width; col++) {
      if (level.world.slopeAt(col, row) === null) continue;
      if (!level.world.solidTile(col, row + 1)) problems.push(`slope at ${col},${row} has no level tile under it`);
      for (const [name, t] of held) if (t.col === col && t.row === row) problems.push(`${name} at ${col},${row} stands in a slope tile`);
    }
  }
  // GDD-WLD-10: an awning's top is at y = AWNING.minTopY or lower, so a tier 3 rebound stays on screen. GDD-WLD-10, GDD-WLD-11: no awning
  // (AWNING.height thick) and no cordel or rollo line (ROLLO.linePx) overlaps a solid tile.
  for (const a of level.awnings ?? []) if (a.y < AWNING.minTopY) problems.push(`awning at ${a.x},${a.y} has its top above y = ${AWNING.minTopY}`);
  const lines: (readonly [string, { readonly x: number; readonly y: number; readonly w: number }, number])[] = [
    ...(level.awnings ?? []).map((a) => ['awning', a, AWNING.height] as const),
    ...(level.cordeles ?? []).map((c) => ['cordel', c, ROLLO.linePx] as const),
    ...(level.rollos ?? []).map((r) => ['rollo', r, ROLLO.linePx] as const),
  ];
  for (const [name, t, h] of lines) {
    let hit = false;
    for (let row = Math.floor(t.y / TILE); row * TILE < t.y + h; row++) {
      for (let col = Math.floor(t.x / TILE); col * TILE < t.x + t.w; col++) hit ||= level.world.solidTile(col, row);
    }
    if (hit) problems.push(`${name} at ${t.x},${t.y} overlaps a solid tile`);
  }
  return problems;
}
