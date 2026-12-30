// GDD-WLD-29: popotes, clusters of thin hollow stalactites that hang from the cenote's roof. One rings when he comes near, hurts at a touch and
// breaks, so it never catches him twice. Pure logic, no Phaser (GDD-TEC-02).
import { HITBOX, POPOTE, TILE } from '../config/tuning';
import { overlaps, type Box } from './enemy';
import { hurtbox } from './hazards';
import type { PlayerState } from './movement';

/** A cluster: the columns `col0` to `col1` and rows `row0` to `row1` it hangs down through, every bound included; the rock it hangs from is over `row0`. */
export interface Popote {
  readonly col0: number;
  readonly col1: number;
  readonly row0: number;
  readonly row1: number;
}

export interface PopoteState {
  readonly broken: boolean;
  /** Steps since he came near it whole; 0 while he is not. It rings on the step this is 1. */
  readonly near: number;
}

export const freshPopotes = (popotes: readonly Popote[]): PopoteState[] => popotes.map(() => ({ broken: false, near: 0 }));

/** The part that hurts and breaks: its tiles without a rim at both sides and the last bit of its tips. */
export const popoteBox = (p: Popote): Box => ({ x0: p.col0 * TILE + POPOTE.rimPx, x1: (p.col1 + 1) * TILE - POPOTE.rimPx, y0: p.row0 * TILE, y1: (p.row1 + 1) * TILE - POPOTE.tipPx });

/** Whether his hurtbox (GDD-MOV-06) is in it. */
export function touchesPopote(player: PlayerState, p: Popote): boolean {
  const h = hurtbox(player);
  return overlaps({ x0: h.x, x1: h.x + h.w, y0: h.y, y1: h.y + h.h }, popoteBox(p));
}

/** Whether his body box is within POPOTE.ringPx of it, across and up or down. */
function near(player: PlayerState, p: Popote): boolean {
  const b = popoteBox(p);
  const r = POPOTE.ringPx;
  return overlaps({ x0: player.x - HITBOX.width / 2, x1: player.x + HITBOX.width / 2, y0: player.y - HITBOX.height, y1: player.y }, { x0: b.x0 - r, x1: b.x1 + r, y0: b.y0 - r, y1: b.y1 + r });
}

/**
 * The clusters after his step to `player`: a whole one he touches, or one of `struck` (a claw's swing, a fireball) meets, breaks; one he comes near
 * begins to ring. `hit` is the middle across of one he touched, for the hit, or undefined.
 */
export function stepPopotes(popotes: readonly Popote[], states: readonly PopoteState[], player: PlayerState, struck: readonly Box[]): { states: readonly PopoteState[]; hit: number | undefined } {
  let hit: number | undefined;
  const after = popotes.map((p, i): PopoteState => {
    const s = states[i]!;
    if (s.broken) return s;
    const touched = touchesPopote(player, p);
    if (touched) hit ??= ((p.col0 + p.col1 + 1) / 2) * TILE;
    if (touched || struck.some((b) => overlaps(b, popoteBox(p)))) return { broken: true, near: 0 };
    const steps = near(player, p) ? s.near + 1 : 0;
    return steps === s.near ? s : { broken: false, near: steps };
  });
  return { states: after, hit };
}
