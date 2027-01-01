// GDD-WLD-20, GDD-ART-06: what rising air looks like, worked out without Phaser: how high it goes in each column of tiles, and the leaves, specks
// and streaks that rise through it at the lift's speed. Motion and shape tell it, not colour alone (GDD-UI-03). `SelvaThings.ts` draws it.
import { CORRIENTE, STEP, TILE } from '../config/tuning';
import type { Corriente } from '../sim/corriente';
import type { Level, RunState } from '../sim/run';
import type { Rect } from './cenoteLook';

/** How many rise in ten tiles of one column of tiles, how far the top's fade reaches, how near a cork what comes up is held, and the light over the vent. */
const AIR = { per10Tiles: 9, fade: 24, held: 40, haze: 0.1, glow: 20 } as const;

/** A column of tiles of rising air: its left edge, its top and its foot, game px; `corked` when a loose stone is its top. */
export interface AirColumn {
  readonly x: number;
  readonly top: number;
  readonly foot: number;
  readonly corked: boolean;
}

/** One thing in the air: a leaf, a speck or a streak of it. A streak is drawn with a dark line at its right, so it shows on a pale sky too. */
export interface Mote extends Rect {
  readonly kind: 'leaf' | 'speck' | 'streak';
  readonly alpha: number;
}

/** The columns of tiles of `c`, each up to the lowest loose stone that stands in it, or to its top. */
export function airColumns(c: Corriente, level: Pick<Level, 'crumbles'>, crumbles: RunState['crumbles']): AirColumn[] {
  return Array.from({ length: c.col1 - c.col0 + 1 }, (_, k) => {
    const col = c.col0 + k;
    const corks = level.crumbles.flatMap((s, i) => (s.col === col && s.row >= c.row0 && s.row <= c.row1 && crumbles[i]!.phase !== 'gone' ? [s.row + 1] : []));
    return { x: col * TILE, top: Math.max(c.row0, ...corks) * TILE, foot: (c.row1 + 1) * TILE, corked: corks.length > 0 };
  });
}

const scatter = (i: number): number => ((i * 37 + 11) % 53) / 52;
const KINDS = ['leaf', 'streak', 'speck', 'streak', 'leaf'] as const;
/** A leaf as it tumbles: its width and height. */
const LEAF = [[4, 2], [3, 3], [2, 4], [3, 3]] as const;

/**
 * What rises in a column at `clock`, each round again from the vent. Under an open top it fades out; under a cork it is held against the stone and
 * trembles there.
 */
export function airMotes(a: AirColumn, clock: number): Mote[] {
  const tall = a.foot - a.top + (a.corked ? AIR.held : 0);
  const n = Math.max(2, Math.round((tall / TILE / 10) * AIR.per10Tiles));
  const seed = a.x / TILE;
  return Array.from({ length: n }, (_, i) => {
    const kind = KINDS[(i + seed) % KINDS.length]!;
    const up = ((i + scatter(i + seed * 3)) / n * tall + CORRIENTE.lift * STEP * clock) % tall;
    const turn = LEAF[Math.floor(clock / 6 + i) % LEAF.length]!;
    const [w, h] = kind === 'streak' ? [1, 10 + Math.round(16 * scatter(i * 5 + seed))] : kind === 'speck' ? [2, 2] : turn;
    const sway = kind === 'leaf' ? 2 * Math.sin(clock / 9 + i * 2) : 0;
    const free = a.foot - up - h;
    const held = a.corked && free < a.top;
    const y = held ? a.top + (i % 3) + (Math.floor(clock / 3 + i) % 2) : Math.max(a.top, free);
    const x = a.x + 2 + Math.round((TILE - 5) * scatter(i * 7 + seed * 5) + sway + (held && Math.floor(clock / 2 + i) % 2 === 0 ? 1 : 0));
    const lit = kind === 'leaf' ? 1 : kind === 'speck' ? 0.9 : 0.6;
    return { kind, x: Math.min(a.x + TILE - w, Math.max(a.x, x)), y: Math.round(y), w, h: held && kind === 'streak' ? 2 : h, alpha: a.corked ? lit : lit * Math.min(1, (y - a.top) / AIR.fade) };
  });
}

/** The haze behind them: each column's air, fading out towards an open top, and brighter over the vent. */
export const airHaze = (a: AirColumn): (Rect & { readonly alpha: number })[] =>
  [
    { y: a.top, h: a.corked ? 0 : AIR.fade, alpha: AIR.haze / 2 },
    { y: a.top + (a.corked ? 0 : AIR.fade), h: a.foot - a.top - (a.corked ? 0 : AIR.fade), alpha: AIR.haze },
    { y: a.foot - AIR.glow, h: AIR.glow, alpha: AIR.haze },
    { y: a.foot - AIR.glow / 2, h: AIR.glow / 2, alpha: AIR.haze },
  ].flatMap((h) => (h.h > 0 ? [{ x: a.x, w: TILE, ...h }] : []));
