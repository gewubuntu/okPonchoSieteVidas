// GDD-ENM-06: the Anguila, the blind eel in the cloud over salt water (GDD-WLD-24). She is a line in the mist that follows him, and strikes
// straight up where he stands still on it; a crust over her (GDD-WLD-25) breaks. A dive beside her scares her off. Pure logic, no Phaser (GDD-TEC-02).
import { ANGUILA, STEP, TILE } from '../config/tuning';
import { overlaps, type Box } from './enemy';
import { hurtbox } from './hazards';
import type { Laja } from './laja';
import type { PlayerState } from './movement';
import type { TileGrid } from './tilemap';
import { onCloud } from './water';

/** Where she starts: `y` is her cloud's, the top edge of a salt. */
export interface Anguila {
  readonly x: number;
  readonly y: number;
}

export interface AnguilaState {
  readonly x: number;
  /** Following him; the mist whirling (her warning); striking; settling; scared off. */
  readonly phase: 'follow' | 'whirl' | 'strike' | 'settle' | 'gone';
  /** Steps in the phase; 0 while she follows. */
  readonly t: number;
  /** How many steps he has stood still on her cloud, counted while she follows. */
  readonly still: number;
  /** How far up she reaches, px; 0 but in a strike. */
  readonly up: number;
}

export const freshAnguilas = (anguilas: readonly Anguila[]): readonly AnguilaState[] => anguilas.map((a) => ({ x: a.x, phase: 'follow', t: 0, still: 0, up: 0 }));

/** What of her hurts: a column from the cloud up, in a strike only. */
export const anguilaBox = (a: Anguila, s: AnguilaState): Box => ({ x0: s.x - ANGUILA.width / 2, x1: s.x + ANGUILA.width / 2, y0: a.y - s.up, y1: a.y });

/** The columns under her box at `x`. */
const columns = (x: number): readonly [number, number] => [Math.floor((x - ANGUILA.width / 2) / TILE), Math.ceil((x + ANGUILA.width / 2) / TILE) - 1];

/** What the Anguilas and the crusts are after a step, and the middle of one that strikes him, for the hit. */
export interface Strikes {
  readonly anguilas: readonly AnguilaState[];
  readonly lajasBroken: readonly boolean[];
  readonly hit: number | undefined;
}

/** One step of every Anguila of the level, after his to `player`. `world` has the water, the cloud and the whole crusts as solid. */
export function stepAnguilas(anguilas: readonly Anguila[], states: readonly AnguilaState[], broken: readonly boolean[], player: PlayerState, lajas: readonly Laja[], world: TileGrid): Strikes {
  let lajasBroken = broken;
  const solid = (x: number, row: number): boolean => {
    const [from, to] = columns(x);
    return world.solidTile(from, row) || world.solidTile(to, row);
  };
  const after = anguilas.map((a, i): AnguilaState => {
    const s = states[i]!;
    const t = s.t + 1;
    const calm = { ...s, phase: 'follow' as const, t: 0, still: 0, up: 0 };
    if (s.phase === 'strike') {
      if (t >= ANGUILA.strikeSteps) return { ...calm, phase: 'settle' };
      return { ...s, t, up: reach(a, s.x, t + 1) };
    }
    // Down through her cloud close by: a dive scares her off, whatever else she was at.
    if (player.water === 'cloud' && player.vy > 0 && Math.abs(player.x - s.x) <= ANGUILA.scarePx && Math.abs(player.y - a.y) <= 2 * TILE) return { ...calm, phase: 'gone' };
    if (s.phase === 'gone') return t < ANGUILA.goneSteps ? { ...s, t } : calm;
    if (s.phase === 'settle') return t < ANGUILA.settleSteps ? { ...s, t } : calm;
    if (s.phase === 'whirl') return t < ANGUILA.whirlSteps ? { ...s, t } : { ...calm, phase: 'strike', up: reach(a, s.x, 1) };
    // She follows whoever is in her pool's water over or under her cloud, up to the rock at its sides.
    if (!player.swimming || world.cloudAt?.(player.x, player.y - TILE) !== a.y) return s.still === 0 ? s : calm;
    const still = onCloud(player, world) && player.vx === 0 ? s.still + 1 : 0;
    const left = player.x - s.x;
    const x = s.x + Math.sign(left) * Math.min(Math.abs(left), ANGUILA.speed * STEP);
    const at = solid(x, a.y / TILE) ? s.x : x;
    return still > ANGUILA.stillSteps && Math.abs(player.x - at) <= ANGUILA.width / 2 ? { ...calm, x: at, phase: 'whirl' } : { ...s, x: at, still };
  });

  /** How far up a strike is on its `t`-th step: as far as it has shot, or to the rock over her. A whole crust there breaks. */
  function reach(a: Anguila, x: number, t: number): number {
    const want = Math.min(ANGUILA.height, (ANGUILA.height / ANGUILA.shootSteps) * t);
    for (let row = a.y / TILE - 1; row * TILE >= a.y - ANGUILA.height; row--) {
      const clear = a.y - (row + 1) * TILE;
      if (clear >= want) return want;
      if (!solid(x, row)) continue;
      const [from, to] = columns(x);
      lajasBroken = lajasBroken.map((b, k) => b || (lajas[k]!.row === row && lajas[k]!.col0 <= to && lajas[k]!.col1 >= from));
      return clear;
    }
    return want;
  }

  const h = hurtbox(player);
  const mine: Box = { x0: h.x, x1: h.x + h.w, y0: h.y, y1: h.y + h.h };
  const met = after.findIndex((s, i) => s.phase === 'strike' && overlaps(mine, anguilaBox(anguilas[i]!, s)));
  return { anguilas: after, lajasBroken, hit: met < 0 ? undefined : after[met]!.x };
}
