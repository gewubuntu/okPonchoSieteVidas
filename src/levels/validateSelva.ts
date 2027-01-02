// GDD-TEC-04: what the level validator checks of World 4's river: a gap crossed on lianas (GDD-WLD-03), the Pejelagarto's leap, the Tejedora's
// thread and the Mono araña's swing (GDD-ENM-05), and its corrientes (GDD-WLD-20). Pure, no Phaser. `validate.ts` calls it.
import { LEVEL_RULES, LIANA, MONO, PEJELAGARTO, TEJEDORA, TILE } from '../config/tuning';
import { bottomRowAt } from '../sim/bottoms';
import type { Enemy } from '../sim/enemy';
import { monoAt, swings } from '../sim/mono';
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
  // One a Mono araña swings is not his to catch.
  const grips = (level.lianas ?? []).filter((l) => l.x > near && l.x < far && !level.enemies.some((e) => swings(e, l)));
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

/**
 * GDD-ENM-05, GDD-TEC-04: a Mono araña swings one of the level's lianas, which no other does, its phase a whole step of the swing, and at every
 * step of it its box touches no tile.
 */
export function monoProblems(level: Level, def: Enemy): string[] {
  const at = `mono at ${def.x},${def.y}`;
  const problems: string[] = [];
  const phase = def.phase ?? 0;
  if (!(level.lianas ?? []).some((l) => swings(def, l))) problems.push(`${at} swings no liana`);
  if (level.enemies.some((e) => e !== def && e.kind === 'mono' && e.x === def.x && e.y === def.y)) problems.push(`${at} shares its liana`);
  if (!Number.isInteger(phase) || phase < 0 || phase >= LIANA.periodSteps) problems.push(`${at} has phase ${phase}, expected a whole step from 0 to ${LIANA.periodSteps - 1}`);
  if (monoSwing(def).some((p) => touches(level, tilesOf(p.x, p.y, MONO.width, MONO.height)))) problems.push(`${at} touches a tile on its swing`);
  return problems;
}

/** Every place of a Mono araña's middle on its swing. */
export const monoSwing = (def: Enemy): { x: number; y: number }[] => Array.from({ length: LIANA.periodSteps }, (_, n) => monoAt(def, n));

/**
 * GDD-WLD-20, GDD-TEC-04: corrientes stand only in World 4, in a level with the glide; each is LEVEL_RULES.corriente's size, inside the
 * level, over a vent of stone, with no stone in it (loose stones are not in `level.world`), and no two share a tile.
 */
export function corrienteProblems(level: Level, world: number): string[] {
  const list = level.corrientes ?? [];
  if (list.length === 0) return [];
  const { minWide, maxWide, minTall, maxTall } = LEVEL_RULES.corriente;
  const problems: string[] = [];
  if (world !== 4) problems.push('corrientes, only World 4 has them');
  if (level.abilities?.glide !== true) problems.push('corrientes in a level without the glide');
  list.forEach((c, i) => {
    const at = `corriente at columns ${c.col0} to ${c.col1}, rows ${c.row0} to ${c.row1}`;
    const [wide, tall] = [c.col1 - c.col0 + 1, c.row1 - c.row0 + 1];
    if (wide < minWide || wide > maxWide) problems.push(`${at} is ${wide} tiles wide, expected ${minWide} to ${maxWide}`);
    if (tall < minTall || tall > maxTall) problems.push(`${at} is ${tall} tiles tall, expected ${minTall} to ${maxTall}`);
    if (c.col0 < 0 || c.col1 >= level.world.width || c.row0 < 0 || c.row1 >= level.world.height) problems.push(`${at} reaches outside the level`);
    else {
      const columns = Array.from({ length: wide }, (_, k) => c.col0 + k);
      if (columns.some((col) => !level.world.solidTile(col, c.row1 + 1))) problems.push(`${at} has no vent of stone under it`);
      if (columns.some((col) => Array.from({ length: tall }, (_, k) => c.row0 + k).some((row) => level.world.solidTile(col, row)))) problems.push(`${at} has stone in it`);
    }
    for (const o of list.slice(i + 1)) {
      if (c.col0 <= o.col1 && o.col0 <= c.col1 && c.row0 <= o.row1 && o.row0 <= c.row1) problems.push(`corrientes at columns ${c.col0} to ${c.col1} and ${o.col0} to ${o.col1} share tiles`);
    }
  });
  return problems;
}
