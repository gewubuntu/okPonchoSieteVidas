// GDD-ENM-06: the Dama Blanca, the blind white fish of the cenotes. She hears a splash in her pool, whoever makes it, snaps round to it and
// rushes along her lane to where it was and a little past; an upright crust in her way breaks (GDD-WLD-25). Nothing defeats her. And the drips
// that show her rule before he has to use it. Pure logic, no Phaser (GDD-TEC-02).
import { DAMA, STEP, TILE } from '../config/tuning';
import { overlaps, type Box } from './enemy';
import { hurtbox } from './hazards';
import type { Muro } from './laja';
import type { PlayerState } from './movement';
import type { TileGrid } from './tilemap';
import type { Pool } from './water';

/** Where she lies: the middle of her box, in the water of one pool; `y` is her lane. */
export interface Dama {
  readonly x: number;
  readonly y: number;
}

export interface DamaState {
  readonly x: number;
  readonly dir: 1 | -1;
  /** Drifting at home; turned to a splash (her warning); rushing; resting; drifting home. */
  readonly phase: 'idle' | 'hears' | 'rush' | 'rest' | 'home';
  /** Steps in the phase; 0 at home. */
  readonly t: number;
  /** Where the splash was. Read from `hears` until the rush ends. */
  readonly to: number;
}

/** A drip from the roof: it falls on the water at (x, y), `y` a pool's surface, every `every` steps, the first after `first`. */
export interface Gotera {
  readonly x: number;
  readonly y: number;
  readonly every: number;
  readonly first: number;
}

export const freshDamas = (damas: readonly Dama[]): readonly DamaState[] => damas.map((d) => ({ x: d.x, dir: 1, phase: 'idle', t: 0, to: d.x }));

/** Does the drip meet the water on step `tick`, counted from the level's start or the last respawn? */
export const drips = (g: Gotera, tick: number): boolean => tick >= g.first && (tick - g.first) % g.every === 0;

export const damaBox = (d: Dama, s: DamaState): Box => ({ x0: s.x - DAMA.width / 2, x1: s.x + DAMA.width / 2, y0: d.y - DAMA.height / 2, y1: d.y + DAMA.height / 2 });

/** The pool that holds the point (x, y), its top edge included, or undefined. */
const poolAt = (pools: readonly Pool[], x: number, y: number): Pool | undefined =>
  pools.find((p) => x >= p.col0 * TILE && x < (p.col1 + 1) * TILE && y >= p.row0 * TILE && y < (p.row1 + 1) * TILE);

/** What she and the wall crusts are after a step, and the middle of a Dama he touches, for the hit. */
export interface Prowl {
  readonly damas: readonly DamaState[];
  readonly murosBroken: readonly boolean[];
  readonly hit: number | undefined;
}

/** What there is to hear and to meet in the step to `player`. `world` holds the whole wall crusts as solid. */
export interface Waters {
  readonly player: PlayerState;
  readonly tick: number;
  readonly pools: readonly Pool[];
  readonly goteras: readonly Gotera[];
  readonly muros: readonly Muro[];
  readonly world: TileGrid;
}

/** One step of every Dama of the level. A crust two of them reach in one step breaks once. */
export function stepDamas(damas: readonly Dama[], states: readonly DamaState[], broken: readonly boolean[], w: Waters): Prowl {
  let murosBroken = broken;
  const p = w.player;
  // His splash is where he went in, at the middle of his box; a drip's is on the surface.
  const splashes = [...(p.water === 'splash' ? [{ x: p.x, pool: poolAt(w.pools, p.x, p.y - TILE) }] : []), ...w.goteras.filter((g) => drips(g, w.tick)).map((g) => ({ x: g.x, pool: poolAt(w.pools, g.x, g.y) }))];
  const after = damas.map((d, i): DamaState => {
    const s = states[i]!;
    const t = s.t + 1;
    if (s.phase === 'hears') return t < DAMA.hearSteps ? { ...s, t } : { ...s, phase: 'rush', t: 0 };
    if (s.phase === 'rush') return rush(d, s, w, (k) => (murosBroken = murosBroken.map((b, j) => b || j === k)));
    // At home, resting or on her way back she hears the next one. She lies in one pool, so what falls into another is nothing to her.
    const home = poolAt(w.pools, d.x, d.y);
    const heard = splashes.find((n) => n.pool !== undefined && n.pool === home);
    if (heard) return { ...s, phase: 'hears', t: 0, to: heard.x, dir: heard.x === s.x ? s.dir : heard.x > s.x ? 1 : -1 };
    if (s.phase === 'rest') return t < DAMA.restSteps ? { ...s, t } : { ...s, phase: 'home', t: 0, dir: d.x === s.x ? s.dir : d.x > s.x ? 1 : -1 };
    if (s.phase === 'home') {
      const left = d.x - s.x;
      const step = DAMA.homeSpeed * STEP;
      return Math.abs(left) <= step ? { ...s, x: d.x, phase: 'idle', t: 0 } : { ...s, x: s.x + Math.sign(left) * step, t };
    }
    return s;
  });
  const h = hurtbox(p);
  const mine: Box = { x0: h.x, x1: h.x + h.w, y0: h.y, y1: h.y + h.h };
  const met = after.findIndex((s, i) => overlaps(mine, damaBox(damas[i]!, s)));
  return { damas: after, murosBroken, hit: met < 0 ? undefined : after[met]!.x };
}

/** A step of her rush: on to DAMA.pastPx past the splash, or until something solid stops her, flush against it. A whole wall crust there breaks. */
function rush(d: Dama, s: DamaState, w: Waters, breaks: (muro: number) => void): DamaState {
  const end = s.to + s.dir * DAMA.pastPx;
  const x = s.x + s.dir * DAMA.speed * STEP;
  const col = Math.floor((x + s.dir * (DAMA.width / 2)) / TILE);
  const rows = [Math.floor((d.y - DAMA.height / 2) / TILE), Math.ceil((d.y + DAMA.height / 2) / TILE) - 1];
  if (rows.some((row) => w.world.solidTile(col, row))) {
    w.muros.forEach((m, i) => {
      if (rows.some((row) => col >= m.col0 && col <= m.col1 && row >= m.row0 && row <= m.row1)) breaks(i);
    });
    return { ...s, x: s.dir > 0 ? col * TILE - DAMA.width / 2 : (col + 1) * TILE + DAMA.width / 2, phase: 'rest', t: 0 };
  }
  return (end - x) * s.dir <= 0 ? { ...s, x: end, phase: 'rest', t: 0 } : { ...s, x, t: s.t + 1 };
}
