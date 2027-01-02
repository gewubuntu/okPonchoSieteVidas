// GDD-WLD-24, GDD-WLD-25, GDD-MOV-10, GDD-ART-06: what the cenote's things look like, worked out without Phaser: where the water is seen, what
// stands behind each tile of a cave, where the open sky and the light in the water are seen, and the drops, bubbles and chips of a splash, a breach and a
// broken crust. `CenoteThings.ts` draws it, and `scripts/art/cenote/` the level's pictures after `backingAt`.
import { DIVE, HITBOX, STEP, TILE } from '../config/tuning';
import { drips } from '../sim/dama';
import type { Popote, PopoteState } from '../sim/popote';
import type { Level, RunState } from '../sim/run';
import type { Pool } from '../sim/water';

/** A rectangle of game px. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Does the level have anything this draws? */
export const hasCenoteThings = (level: Level): boolean => (level.pools?.length ?? 0) + (level.lajas?.length ?? 0) + (level.popotes?.length ?? 0) > 0;

/** The runs of tiles in a row for which `is` holds, each as [first column, last column]. */
function runs(col0: number, col1: number, is: (col: number) => boolean): [number, number][] {
  const found: [number, number][] = [];
  for (let col = col0; col <= col1; col++) {
    if (!is(col)) continue;
    const last = found.at(-1);
    if (last && last[1] === col - 1) last[1] = col;
    else found.push([col, col]);
  }
  return found;
}

/** What is seen of `areas`: their tiles but the rock standing in them, one rectangle per run of tiles in a row. */
export function openRects(level: Level, areas: readonly Pool[]): Rect[] {
  return areas.flatMap((p) =>
    Array.from({ length: p.row1 - p.row0 + 1 }, (_, i) => p.row0 + i).flatMap((row) =>
      runs(p.col0, p.col1, (col) => !level.world.solidTile(col, row)).map(([a, b]) => ({ x: a * TILE, y: row * TILE, w: (b - a + 1) * TILE, h: TILE })),
    ),
  );
}

/** The water that is seen. */
export const waterRects = (level: Level): Rect[] => openRects(level, level.pools ?? []);

/** The stretches of open surface: a pool's top row where there is no rock in it and none (a crust is none) right over it. */
export function surfaces(level: Level): { readonly x: number; readonly y: number; readonly w: number }[] {
  const { world } = level;
  return (level.pools ?? []).flatMap((p) =>
    runs(p.col0, p.col1, (col) => !world.solidTile(col, p.row0) && !world.solidTile(col, p.row0 - 1)).map(([a, b]) => ({ x: a * TILE, y: p.row0 * TILE, w: (b - a + 1) * TILE })),
  );
}

/**
 * What stands behind a tile that is not rock, and how much of it: `night`, a cave no light reaches; `beam`, a cave's wall where light falls down
 * an open shaft, fading to `night` with every row; `sky`, the open sky, a little darker with every row below the ground.
 */
export interface Backing {
  readonly kind: 'night' | 'beam' | 'sky';
  /** 0 to 1: of the sky, how dark; of the beam, how far to night. */
  readonly shade: number;
}

/** Light that came through an opening up to `shaftCols` wide falls into a cave; through wider ones it is the open sky, which darkens below row `skyRow`. */
export const SHADE = { shaftCols: 15, beamRows: 26, skyRow: 12, skyPerRow: 0.03, skyMost: 0.3 } as const;

/**
 * What stands behind tile (col, row), or null in rock. Light falls straight down, so a column is lit down to its first rock (GDD-WLD-24, "light
 * and dark"), and the narrowest opening it came through, this row's included, says whether it is a shaft or the sky. Under rock a chink
 * (`Level.luces`) lets a beam in from its top row down.
 */
export function backingAt(level: Level, col: number, row: number): Backing | null {
  const { world } = level;
  if (world.solidTile(col, row)) return null;
  const chink = level.luces?.find((l) => col >= l.col0 && col <= l.col1 && row >= l.row0 && row <= l.row1);
  if (chink) return { kind: 'beam', shade: Math.min(1, (row - chink.row0) / SHADE.beamRows) };
  let narrowest = Infinity;
  for (let r = 0; r <= row; r++) {
    if (world.solidTile(col, r)) return { kind: 'night', shade: 1 };
    let left = col;
    let right = col;
    while (!world.solidTile(left - 1, r)) left--;
    while (!world.solidTile(right + 1, r)) right++;
    narrowest = Math.min(narrowest, right - left + 1);
  }
  if (narrowest <= SHADE.shaftCols) return { kind: 'beam', shade: Math.min(1, row / SHADE.beamRows) };
  return { kind: 'sky', shade: Math.min(SHADE.skyMost, Math.max(0, (row - SHADE.skyRow) * SHADE.skyPerRow)) };
}

/** GDD-ART-06: the windows the open sky is seen through: a rectangle per run of columns that are open to it down to the same row, from the level's top. La Ronca's arena (GDD-BOS-06) is a closed cave, its screen's top no opening. */
export function skyWindows(level: Level): Rect[] {
  if (level.ronca) return [];
  const { width, height } = level.world;
  const open = (col: number): number => {
    let row = 0;
    while (row < height && backingAt(level, col, row)?.kind === 'sky') row++;
    return row;
  };
  const windows: { x: number; y: number; w: number; h: number }[] = [];
  for (let col = 0; col < width; col++) {
    const h = open(col) * TILE;
    const last = windows.at(-1);
    if (h === 0) continue;
    if (last && last.x + last.w === col * TILE && last.h === h) last.w += TILE;
    else windows.push({ x: col * TILE, y: 0, w: TILE, h });
  }
  return windows;
}

/** GDD-WLD-24: where light falls into the water: a rectangle per stretch of lit tiles in a pool, as deep as it is as wide. */
export function litWater(level: Level): Rect[] {
  const found: { x: number; y: number; w: number; h: number }[] = [];
  for (const p of level.pools ?? []) {
    for (let row = p.row0; row <= p.row1; row++) {
      for (const [a, b] of runs(p.col0, p.col1, (col) => { const kind = backingAt(level, col, row)?.kind; return kind === 'beam' || kind === 'sky'; })) {
        const over = found.find((r) => r.x === a * TILE && r.w === (b - a + 1) * TILE && r.y + r.h === row * TILE);
        if (over) over.h += TILE;
        else found.push({ x: a * TILE, y: row * TILE, w: (b - a + 1) * TILE, h: TILE });
      }
    }
  }
  return found;
}

/** One straw of a popote: a thin upright rectangle hanging from the rock, in game px. */
export type Straw = Rect;

/** GDD-WLD-29: how long a popote shivers after he comes near, steps, and how many straws hang in a tile. */
export const STRAWS = { shiverSteps: 40, perTile: 3 } as const;

/** GDD-WLD-29: a popote's straws, three to a tile, long and short; the middle one of every tile hangs down the whole way, so the cluster shows how far it reaches. */
export function strawsOf(p: Popote): Straw[] {
  const y = p.row0 * TILE;
  const long = (p.row1 - p.row0 + 1) * TILE;
  return Array.from({ length: (p.col1 - p.col0 + 1) * STRAWS.perTile }, (_, i): Straw => {
    const middle = i % STRAWS.perTile === 1;
    const x = p.col0 * TILE + Math.round((i + 0.5) * (TILE / STRAWS.perTile)) - 1;
    return { x, y, w: middle ? 3 : 2, h: middle ? long : Math.round(long * (0.35 + 0.45 * scatter(i))) };
  });
}

/** GDD-WLD-29: how far a ringing popote is off its place, whole game px across: to and fro as he comes near, then still. */
export const shiverAt = (s: PopoteState): number => (s.near === 0 || s.near > STRAWS.shiverSteps ? 0 : s.near % 6 < 3 ? 1 : -1);

/** Something seen for a moment at the water, a crust or a popote: `x` and `y` in game px, `age` in steps since it began, `power` 0 to 1. */
export interface CenoteFx {
  readonly kind: 'splash' | 'out' | 'chips' | 'bubble' | 'shards' | 'drip' | 'rubble' | 'mist' | 'gush';
  readonly x: number;
  readonly y: number;
  readonly age: number;
  readonly power: number;
  /** The chips' crust, in the level's list. */
  readonly laja?: number;
  /** The shards' popote, in the level's list. */
  readonly popote?: number;
  /** The rubble's upright crust, in the level's list. */
  readonly muro?: number;
}

/** How long each lasts, in steps. */
export const CENOTE_FX_STEPS = { splash: 36, out: 32, chips: 45, bubble: 30, shards: 50, drip: 26, rubble: 70, mist: 55, gush: 26 } as const;
/** An open poncho going up under water leaves a bubble every this many steps. */
const BUBBLE_EVERY = 5;

/** The effects after a step from `before` to `after`: the old ones a step older, and those the step began. */
export function stepCenoteFx(fx: readonly CenoteFx[], before: RunState, after: RunState, level: Level): readonly CenoteFx[] {
  if (before.phase === 'respawning' && after.phase === 'playing') return [];
  const p = after.player;
  const next: CenoteFx[] = fx.map((e) => ({ ...e, age: e.age + 1 })).filter((e) => e.age < CENOTE_FX_STEPS[e.kind]);
  (after.popotes ?? []).forEach((s, i) => {
    if (s.broken && before.popotes?.[i]?.broken === false) next.push({ kind: 'shards', x: p.x, y: level.popotes![i]!.row0 * TILE, age: 0, power: 1, popote: i });
  });
  // A step that costs a life begins nothing else, and while he waits to respawn the shards go on falling.
  if (after.phase !== 'playing') return next.filter((e) => e.kind === 'shards' && after.phase === 'respawning');
  if (p.water === 'splash') next.push({ kind: 'splash', x: p.x, y: surfaceNear(level, p.x, p.y), age: 0, power: Math.min(1, p.vy / DIVE.speed) });
  if (p.water === 'out') next.push({ kind: 'out', x: p.x, y: surfaceNear(level, p.x, p.y), age: 0, power: Math.min(1, Math.abs(p.vy) / DIVE.speed) });
  // GDD-WLD-24: the cloud opens where he goes through it, and a tap's dive in the salt leaves a gush of bubbles.
  if (p.water === 'cloud') next.push({ kind: 'mist', x: p.x, y: cloudNear(level, p.x, p.y), age: 0, power: p.vy > 0 ? 1 : -1 });
  if (p.water === 'plunge') next.push({ kind: 'gush', x: p.x, y: p.y - HITBOX.height / 2, age: 0, power: 1 });
  (after.lajasBroken ?? []).forEach((broken, i) => {
    if (broken && before.lajasBroken?.[i] !== true) next.push({ kind: 'chips', x: p.x, y: level.lajas![i]!.row * TILE, age: 0, power: 1, laja: i });
  });
  (after.murosBroken ?? []).forEach((broken, i) => {
    if (broken && before.murosBroken?.[i] !== true) next.push({ kind: 'rubble', x: level.muros![i]!.col0 * TILE, y: level.muros![i]!.row0 * TILE, age: 0, power: 1, muro: i });
  });
  // GDD-ENM-06: a drip meets the water on the very step a Dama hears it.
  for (const g of level.goteras ?? []) if (drips(g, after.platformTick)) next.push({ kind: 'drip', x: g.x, y: g.y, age: 0, power: 0.3 });
  if (p.swimming && (p.jumpHeldSteps ?? 0) > 0 && p.vy < 0 && after.clock % BUBBLE_EVERY === 0) next.push({ kind: 'bubble', x: p.x + ((after.clock / BUBBLE_EVERY) % 3 - 1) * 5, y: p.y - 4, age: 0, power: 1 });
  return next;
}

/** The top edge nearest his middle, of the pools or the salts in his column (he is at it on the steps this is asked). */
const surfaceNear = (level: Level, x: number, y: number): number => topNear(level.pools ?? [], x, y);
const cloudNear = (level: Level, x: number, y: number): number => topNear(level.salts ?? [], x, y);
function topNear(areas: readonly Pool[], x: number, y: number): number {
  const middle = y - HITBOX.height / 2;
  const tops = areas.filter((p) => x >= p.col0 * TILE && x < (p.col1 + 1) * TILE).map((p) => p.row0 * TILE);
  return tops.reduce((best, top) => (Math.abs(top - middle) < Math.abs(best - middle) ? top : best), tops[0] ?? middle);
}

export type FxTone = 'foam' | 'water' | 'crust' | 'crustDark' | 'straw' | 'strawDark' | 'mist';
/** A small square of an effect: its middle and side in game px. */
export interface Drop {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly tone: FxTone;
  readonly alpha: number;
}

/** Each thrown bit falls at this, px/s² (looks only). */
const FALL = 620;
/** The same scatter for every effect: bit `i` of `n` thrown to one side and up, by fixed fractions, so nothing here is random. */
const scatter = (i: number): number => ((i * 37) % 17) / 16;

/** An effect's squares at its age. */
export function fxDrops(e: CenoteFx, level: Level): Drop[] {
  const t = e.age * STEP;
  const life = 1 - e.age / CENOTE_FX_STEPS[e.kind];
  if (e.kind === 'bubble') return [{ x: e.x, y: e.y - 14 * t, size: 2, tone: 'foam', alpha: 0.8 * life }];
  if (e.kind === 'mist') {
    // Puffs torn out of the cloud, the way he went, that hang a while.
    return Array.from({ length: 10 }, (_, i): Drop => {
      const side = i % 2 === 0 ? 1 : -1;
      const slow = 0.3 * (1 - Math.exp(-t / 0.3));
      return { x: e.x + side * (6 + (24 + 70 * scatter(i)) * slow), y: e.y + e.power * (30 + 60 * scatter(i + 3)) * slow * (i % 3 === 0 ? -0.6 : 1), size: 3 + (i % 3) * 2, tone: 'mist', alpha: 0.8 * life };
    });
  }
  if (e.kind === 'gush') return Array.from({ length: 9 }, (_, i): Drop => ({ x: e.x + 14 * (scatter(i) - 0.5) + (i % 2 === 0 ? 1 : -1) * 16 * t, y: e.y - (20 + 60 * scatter(i + 2)) * t, size: 2 + (i % 2), tone: 'foam', alpha: 0.85 * life }));
  if (e.kind === 'shards') {
    // Two bits of each straw, falling from where they hung.
    return strawsOf(level.popotes![e.popote!]!).flatMap((s, i) =>
      [0.35, 0.85].map((down, k): Drop => ({ x: s.x + 1 + (s.x - e.x) * 0.5 * t + 12 * (scatter(i + k) - 0.5) * t, y: s.y + s.h * down + 20 * scatter(i + 3 * k) * t + (FALL / 2) * t * t, size: s.w, tone: (i + k) % 3 === 0 ? 'strawDark' : 'straw', alpha: Math.min(1, life * 2) })),
    );
  }
  if (e.kind === 'chips') {
    const l = level.lajas![e.laja!]!;
    const n = (l.col1 - l.col0 + 1) * 3;
    return Array.from({ length: n }, (_, i): Drop => {
      const x0 = l.col0 * TILE + ((i + 0.5) * (l.col1 - l.col0 + 1) * TILE) / n;
      const away = (x0 - e.x) * 1.6;
      const up = 60 + 90 * scatter(i);
      return { x: x0 + away * t, y: e.y + 6 - up * t + (FALL / 2) * t * t, size: i % 3 === 0 ? 5 : 3, tone: i % 2 === 0 ? 'crust' : 'crustDark', alpha: Math.min(1, life * 2) };
    });
  }
  if (e.kind === 'rubble') {
    // Four lumps to a tile, pushed the way she came and sinking slowly, as things do in water.
    const m = level.muros![e.muro!]!;
    const cols = (m.col1 - m.col0 + 1) * 2;
    const n = cols * (m.row1 - m.row0 + 1) * 2;
    return Array.from({ length: n }, (_, i): Drop => {
      const push = 26 + 60 * scatter(i);
      const slow = 0.35 * (1 - Math.exp(-t / 0.35));
      return { x: e.x + (i % cols) * 8 + 4 + push * slow, y: e.y + Math.floor(i / cols) * 8 + 4 + (18 + 30 * scatter(i + 4)) * t, size: 3 + (i % 3), tone: i % 2 === 0 ? 'crust' : 'crustDark', alpha: Math.min(1, life * 1.6) };
    });
  }
  const n = e.kind === 'splash' ? 14 : e.kind === 'drip' ? 6 : 10;
  return Array.from({ length: n }, (_, i): Drop => {
    const side = i % 2 === 0 ? 1 : -1;
    const out = (20 + 70 * scatter(i)) * (0.4 + 0.6 * e.power);
    const up = (90 + 130 * scatter(i + 5)) * (0.4 + 0.6 * e.power);
    const y = e.y - up * t + (FALL / 2) * t * t;
    return { x: e.x + side * (5 + out * t), y, size: i % 3 === 0 ? 3 : 2, tone: i % 3 === 1 ? 'water' : 'foam', alpha: y > e.y ? 0 : Math.min(1, life * 2) };
  }).filter((d) => d.alpha > 0);
}

/** How far the surface stands off its line at `x`, in whole game px down: small waves, and higher ones round a splash or a breach while it lasts. */
export function waveAt(x: number, clock: number, fx: readonly CenoteFx[]): number {
  let y = 0.6 * Math.sin(x / 11 + clock / 24);
  for (const e of fx) {
    if (e.kind !== 'splash' && e.kind !== 'out' && e.kind !== 'drip') continue;
    const d = Math.abs(x - e.x);
    const front = e.age * 2.2;
    if (d <= front + 10) y += 3 * e.power * (1 - e.age / CENOTE_FX_STEPS[e.kind]) * Math.cos((d - front) / 5);
  }
  return Math.round(y);
}

/** GDD-WLD-24: a current's streaks: how many hang in 10 tiles of it, how long they are and how far behind the water's own speed the slowest runs. */
const STREAK = { per10Tiles: 4, min: 8, more: 14, slowest: 0.7 } as const;

/** GDD-WLD-24: the pale streaks that run with a current, so its way is seen before he is in it; each goes round from the stretch's end to its start, `clock` in steps. */
export function currentStreaks(level: Level, clock: number): Rect[] {
  return (level.currents ?? []).flatMap((c) => {
    const x0 = c.col0 * TILE;
    const long = (c.col1 - c.col0 + 1) * TILE;
    const tall = (c.row1 - c.row0 + 1) * TILE;
    const n = Math.round(((c.col1 - c.col0 + 1) * (c.row1 - c.row0 + 1) * STREAK.per10Tiles) / 10);
    return Array.from({ length: n }, (_, i): Rect => {
      const w = STREAK.min + Math.round(STREAK.more * scatter(i));
      const run = c.speed * STEP * clock * (STREAK.slowest + (1 - STREAK.slowest) * scatter(i + 7));
      const along = (((i / n) * long + run) % (long - w) + (long - w)) % (long - w);
      return { x: Math.round(x0 + along), y: c.row0 * TILE + 3 + Math.round((tall - 8) * scatter(i * 5 + 2)), w, h: 1 };
    });
  });
}

/** GDD-MOV-10: the lines behind a dive once it drops: each a thin upright rectangle over his head, `body` being his box's middle across and his feet. */
export function diveLines(dive: number | undefined, x: number, feet: number): Rect[] {
  if (dive === undefined || dive <= DIVE.tuckSteps) return [];
  const long = Math.min(1, (dive - DIVE.tuckSteps) / 6);
  const top = feet - HITBOX.height;
  return [[-7, 26, 2], [0, 38, 0], [6, 30, 4]].map(([dx, h, gap]) => ({ x: x + dx!, y: top - gap! - h! * long, w: 1, h: h! * long }));
}
