// GDD-WLD-05, GDD-WLD-22, GDD-ENM-05, GDD-ART-06: what World 4's river looks like, worked out without Phaser: its bands, the streaks that run with
// it, the glints on still water, and the splashes of whoever goes in or leaps out; and the Tejedora's thread. `SelvaThings.ts` draws it.
import { STEP, TEJEDORA, TILE } from '../config/tuning';
import type { Enemy, EnemyState } from '../sim/enemy';
import { fellIn, type Rio } from '../sim/rio';
import type { Level, RunState } from '../sim/run';
import { CENOTE_FX_STEPS, type CenoteFx, type Rect } from './cenoteLook';

/** The Selva's colours the river, the threads and the rising air use (GDD-ART-06, `scripts/art/selva.mjs`), by what they paint. */
export const RIVER_COLOURS = { top: 0x3c8193, deep: 0x24544e, abyss: 0x123030, glint: 0xffedb4, warm: 0xfccc90, thread: 0xffedb4, leaf: 0xc6c65d, leafDark: 0x789642 } as const;

/** How deep each band of the water goes under the surface, game px. */
const BANDS = { top: 5, deep: 26 } as const;
/** The current: px/s of its streaks, and how many run in ten tiles of it. */
const FLOW = { speed: 46, per10Tiles: 5, min: 7, more: 15 } as const;

/** Does the level have anything this draws? */
export const hasSelvaThings = (level: Level): boolean => (level.rios?.length ?? 0) + (level.corrientes?.length ?? 0) > 0 || level.balam !== undefined || level.enemies.some((e) => e.kind === 'tejedora');

const wide = (r: Rio): number => (r.col1 - r.col0 + 1) * TILE;
const scatter = (i: number): number => ((i * 37) % 17) / 16;

/** The river's water, top to bottom: each band of each stretch with its colour. */
export const riverBands = (level: Level): (Rect & { readonly tone: 'top' | 'deep' | 'abyss' })[] =>
  (level.rios ?? []).flatMap((r) => {
    const [x, y, w, bottom] = [r.col0 * TILE, r.row * TILE, wide(r), level.world.height * TILE];
    return [
      { x, y, w, h: BANDS.top, tone: 'top' as const },
      { x, y: y + BANDS.top, w, h: BANDS.deep - BANDS.top, tone: 'deep' as const },
      { x, y: y + BANDS.deep, w, h: bottom - y - BANDS.deep, tone: 'abyss' as const },
    ];
  });

/**
 * The light on a stretch at `clock`: on running water, streaks that go with the current, each round from its end to its start; on still water,
 * short glints that keep their place and come and go, the lower the shorter.
 */
export function riverLight(r: Rio, clock: number): (Rect & { readonly alpha: number })[] {
  const [x0, y0, long] = [r.col0 * TILE, r.row * TILE, wide(r)];
  const n = Math.max(2, Math.round((long / TILE / 10) * FLOW.per10Tiles));
  return Array.from({ length: n }, (_, i) => {
    const down = 4 + Math.round(30 * scatter(i * 5 + 2));
    if (r.still) {
      const w = Math.max(3, Math.round(16 - down / 3));
      const lit = 0.5 + 0.5 * Math.sin(clock / 30 + i * 2.1);
      return { x: Math.round(x0 + ((i + 0.5) / n) * long - w / 2), y: y0 + down, w, h: 1, alpha: 0.15 + 0.5 * lit };
    }
    const w = FLOW.min + Math.round(FLOW.more * scatter(i));
    const at = ((i / n) * long + FLOW.speed * STEP * clock * (0.7 + 0.3 * scatter(i + 7))) % (long - w);
    return { x: Math.round(x0 + at), y: y0 + down, w, h: 1, alpha: 0.5 };
  });
}

/** The splashes after a step from `before` to `after`: the old ones a step older, and one where he falls in or a Pejelagarto leaps out or falls back. */
export function stepRiverFx(fx: readonly CenoteFx[], before: RunState, after: RunState, level: Level): readonly CenoteFx[] {
  if (before.phase === 'respawning' && after.phase === 'playing') return [];
  const next: CenoteFx[] = fx.map((e) => ({ ...e, age: e.age + 1 })).filter((e) => e.age < CENOTE_FX_STEPS[e.kind]);
  const into = fellIn(level.rios ?? [], before.player, after.player);
  if (before.phase === 'playing' && into) next.push({ kind: 'splash', x: after.player.x, y: into.row * TILE, age: 0, power: 1 });
  after.enemies.forEach((e, i) => {
    const was = before.enemies[i]?.fish?.phase;
    if (!e.alive || e.fish === undefined || was === undefined || was === e.fish.phase || e.fish.phase === 'rings') return;
    next.push({ kind: e.fish.phase === 'leap' ? 'out' : 'splash', x: e.x, y: level.enemies[i]!.y, age: 0, power: 0.6 });
  });
  return next;
}

/** A Tejedora's thread, from her stone down to her: none while she waits; while it quivers it stands a px to one side, then the other. */
export function threadOf(def: Enemy, state: EnemyState): Rect | null {
  const t = state.thread;
  if (!state.alive || t === undefined || t.phase === 'wait') return null;
  const shake = t.phase === 'quiver' ? (t.age % 4 < 2 ? 1 : -1) : 0;
  return { x: def.x + shake, y: def.y, w: 1, h: Math.max(2, t.y - TEJEDORA.height / 2 - def.y) };
}

