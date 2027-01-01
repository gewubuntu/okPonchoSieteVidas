// GDD-TEC-04: what the level validator checks of World 4's river: a gap crossed on lianas (GDD-WLD-03), the Pejelagarto's leap and the Tejedora's
// thread (GDD-ENM-05). Pure, no Phaser. `validate.ts` calls it.
import { LEVEL_RULES, PEJELAGARTO, TEJEDORA, TILE } from '../config/tuning';
import { bottomRowAt } from '../sim/bottoms';
import type { Enemy } from '../sim/enemy';
import { PEJELAGARTO_PERIOD } from '../sim/pejelagarto';
import type { Level } from '../sim/run';
import { tejedoraTop } from '../sim/tejedora';

/** A pit between two banks: its first and last column, and the row of each bank's top. */
export interface Pit {
  readonly col0: number;
  readonly col1: number;
  readonly left: number;
  readonly right: number;
}

/**
 * GDD-WLD-03: do lianas carry him over a pit from left to right? From the left bank to a grip at most `bank` tiles from its edge, from a grip to
 * the next at most `more` tiles further than its liana is long and never over `most`, and from a grip to the right bank at most twice the
 * liana's length, and a tile more for each tile the bank lies under his hanging feet; a bank over them is at most `up` tiles higher and
 * `wall` away. Only the distances across between lianas: their heights are left to each level's tests.
 */
export function lianasCross(level: Level, pit: Pit): boolean {
  const { bank, more, most, up, wall } = LEVEL_RULES.lianaGap;
  const [near, far] = [pit.col0 * TILE, (pit.col1 + 1) * TILE];
  const grips = (level.lianas ?? []).filter((l) => l.x > near && l.x < far);
  const reached = new Set(grips.filter((l) => l.x - near <= bank * TILE));
  // A set grows while it is walked, so each liana reached is asked once what it reaches.
  for (const from of reached) for (const to of grips) if (to.x - from.x <= Math.min(most * TILE, from.length + more * TILE)) reached.add(to);
  return [...reached].some((l) => {
    const drop = pit.right * TILE - (l.y + l.length + 2 * TILE);
    return drop >= 0 ? far - l.x <= 2 * l.length + drop : -drop <= up * TILE && far - l.x <= wall * TILE;
  });
}

/** The tiles from `a` to `b` px along one way. */
const span = (a: number, b: number): number[] => Array.from({ length: Math.ceil(b / TILE) - Math.floor(a / TILE) }, (_, i) => Math.floor(a / TILE) + i);

/** The tiles a box of `w` x `h` px round (x, y) is in, as [column, row]. */
function tilesOf(x: number, y: number, w: number, h: number): [number, number][] {
  return span(y - h / 2, y + h / 2).flatMap((row) => span(x - w / 2, x + w / 2).map((col): [number, number] => [col, row]));
}

/**
 * GDD-ENM-05, GDD-TEC-04: a Pejelagarto's columns are pit columns and its water starts on a tile's top, its leap is PEJELAGARTO.minRise to
 * maxRise px, its phase a whole step of its loop, and from the water to its leap's top it touches no tile.
 */
export function pejelagartoProblems(level: Level, def: Enemy): string[] {
  const at = `pejelagarto at ${def.x},${def.y}`;
  const problems: string[] = [];
  const [rise, phase] = [def.ry ?? 0, def.phase ?? 0];
  if (rise < PEJELAGARTO.minRise || rise > PEJELAGARTO.maxRise) problems.push(`${at} leaps ${rise} px, expected ${PEJELAGARTO.minRise} to ${PEJELAGARTO.maxRise}`);
  if (!Number.isInteger(phase) || phase < 0 || phase >= PEJELAGARTO_PERIOD) problems.push(`${at} has phase ${phase}, expected a whole step from 0 to ${PEJELAGARTO_PERIOD - 1}`);
  const [top, low] = [def.y - rise - PEJELAGARTO.height / 2, def.y + PEJELAGARTO.depth + PEJELAGARTO.height / 2];
  const tiles = tilesOf(def.x, (top + low) / 2, PEJELAGARTO.width, low - top);
  if (def.y % TILE !== 0 || tiles.some(([col]) => level.world.solidTile(col, bottomRowAt(level, col)))) problems.push(`${at} is in no river`);
  if (touches(level, tiles)) problems.push(`${at} touches a tile on its leap`);
  return problems;
}

/** Is one of `tiles` solid, a spike's or a loose stone's? */
function touches(level: Level, tiles: readonly (readonly [number, number])[]): boolean {
  const held = new Set([...level.spikes, ...level.crumbles].map((t) => `${t.col},${t.row}`));
  return tiles.some(([col, row]) => level.world.solidTile(col, row) || held.has(`${col},${row}`));
}

/**
 * GDD-ENM-05, GDD-TEC-04: a Tejedora hangs from the underside of a solid tile on a thread TEJEDORA.minDrop to maxDrop px long, over ground less
 * than `floor` px under its end, with every column she watches open from her stone down to there: a hall he can run through, never a shaft.
 */
export function tejedoraProblems(level: Level, def: Enemy): string[] {
  const at = `tejedora at ${def.x},${def.y}`;
  const problems: string[] = [];
  const drop = def.ry ?? 0;
  if (drop < TEJEDORA.minDrop || drop > TEJEDORA.maxDrop) problems.push(`${at} drops ${drop} px, expected ${TEJEDORA.minDrop} to ${TEJEDORA.maxDrop}`);
  const row = def.y / TILE - 1;
  if (!Number.isInteger(row) || tilesOf(def.x, row * TILE + 8, TEJEDORA.width, TILE).some(([c, r]) => !level.world.solidTile(c, r))) problems.push(`${at} hangs from no stone`);
  const end = tejedoraTop(def) + drop + TEJEDORA.height / 2;
  if (touches(level, tilesOf(def.x, (def.y + end) / 2, 2 * TEJEDORA.sightX, end - def.y))) problems.push(`${at} has a tile beside her thread`);
  if (!touches(level, tilesOf(def.x, end + LEVEL_RULES.spiderFloor / 2, 1, LEVEL_RULES.spiderFloor))) problems.push(`${at} has no ground under her thread's end`);
  return problems;
}
