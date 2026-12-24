// GDD-CTL-03 "Slide stick": the slide stick's rules, pure. Every distance is in CSS px (TOUCH_STICK) and every place in game px from the picture's top-left corner; a TouchScreen's k turns one into the other.
import { TOUCH_ROUND, TOUCH_STICK } from '../config/tuning';
import type { TouchButton, TouchScreen } from './touchLayout';

/** The CSS px from the stick's centre to the dead zone's end and to full speed, on each side. */
export interface StickReach {
  readonly left: { readonly dead: number; readonly full: number };
  readonly right: { readonly dead: number; readonly full: number };
}

/**
 * The reach of a stick whose centre is at `anchor`. Inward it is always the same; outward, toward the screen's own edge on the move side (the
 * right one in the mirrored layout), full speed comes at `edge.share` of the way to the edge, so the thumb has room for it, and the dead zone
 * shrinks with it.
 */
export function stickReach(anchor: number, screen: TouchScreen, mirrored: boolean): StickReach {
  const { deadCss, fullCss, edge } = TOUCH_STICK;
  const toEdge = (mirrored ? screen.screenRight - anchor : anchor - screen.screenLeft) * screen.k;
  const full = Math.min(fullCss, Math.max(edge.min, edge.share * toEdge));
  const outward = { dead: Math.min(deadCss, full / 2), full };
  const inward = { dead: deadCss, full: fullCss };
  return mirrored ? { left: inward, right: outward } : { left: outward, right: inward };
}

/**
 * The push, -1 to 1, of a thumb at `x` with its centre at `anchor`: nothing in the dead zone, a walk past it, then faster, and exactly full from
 * full speed's distance on. `was` is its push a sample before: a push, and full speed, is kept until the thumb is `holdCss` nearer the centre
 * than where it starts, so a thumb resting on either line does not flicker across it.
 */
export function stickPush(anchor: number, x: number, screen: TouchScreen, mirrored: boolean, was = 0): number {
  const { holdCss, walkAt, walkFrom, walkPush, topPush } = TOUCH_STICK;
  const slid = (x - anchor) * screen.k;
  const side = slid < 0 ? -1 : 1;
  const reach = stickReach(anchor, screen, mirrored);
  const { dead, full } = side < 0 ? reach.left : reach.right;
  const far = Math.abs(slid) + 1e-6; // a millionth of a px: k is a fraction, so a thumb at just a distance can read a hair under it
  const hold = was * side > 0 ? Math.min(holdCss, (full - dead) / 3) : 0;
  if (far >= full - (Math.abs(was) === 1 ? hold : 0)) return side;
  if (far <= dead - hold) return 0;
  const t = Math.max(0, far - dead) / (full - dead);
  return side * (t <= walkAt ? walkFrom + (t * (walkPush - walkFrom)) / walkAt : walkPush + ((t - walkAt) * (topPush - walkPush)) / (1 - walkAt));
}

/** The centre after the finger moves to `x`: unchanged within leashCss of it, else leashCss behind the finger, on either side (no clamp). */
export function stickLeash(anchor: number, x: number, screen: TouchScreen): number {
  const reach = TOUCH_STICK.leashCss / screen.k;
  if (x - anchor > reach) return x - reach;
  if (anchor - x > reach) return x + reach;
  return anchor;
}

/**
 * Which of the move fingers down (oldest first) steers: the one with `key`, which has pushed the stick and keeps it until it lifts, else the
 * oldest that pushes, else the newest. So a finger or a palm that only rests on that side never keeps the stick from the thumb.
 */
export function stickFinger<F extends { readonly key: string; readonly push: number }>(moves: readonly F[], key: string | null): F | undefined {
  return moves.find((f) => f.key === key) ?? moves.find((f) => f.push !== 0) ?? moves.at(-1);
}

/**
 * The held drawing's centre line (game px from the picture's top) for a finger that landed at `downY`: `downY`, but between heldAbove.max and
 * heldAbove.min CSS px above the screen's bottom edge, both raised by however far `layoutTouchButtons` raises the row (`rowY` there: the row is
 * min(screenBottom - rowAbove, bottom - jump.d / 2), and the lift is that less (screenBottom - rowAbove), 0 or negative).
 */
export function stickHeldY(downY: number, screen: TouchScreen): number {
  const c = 1 / screen.k; // game px per CSS px
  const rest = screen.screenBottom - TOUCH_ROUND.rowAbove * c;
  const row = Math.min(rest, screen.bottom - (TOUCH_ROUND.jump.d / 2) * c);
  const lift = row - rest;
  return Math.min(screen.screenBottom - TOUCH_STICK.heldAbove.min * c + lift, Math.max(screen.screenBottom - TOUCH_STICK.heldAbove.max * c + lift, downY));
}

const D = TOUCH_STICK.demo;
const RIGHT_STEPS = D.land + D.toWalk + D.walk + D.slide + D.hold + D.lift;
/** The demonstration's length: to the right, with the walk on the way, then to the left. */
export const DEMO_STEPS = RIGHT_STEPS + D.land + D.slide + D.hold + D.lift;

/** Whether the demonstration at `step` of its cycle is in its second half, the slide to the left. */
const demoLeft = (step: number): boolean => step >= RIGHT_STEPS;

/** Where the demonstration's thumb is at `step` of its cycle, in CSS px right of the centre, with full speed at `full` on each side; null while it is lifted. */
export function stickDemo(step: number, full: { readonly left: number; readonly right: number }): number | null {
  const left = demoLeft(step);
  const [dir, end, at] = left ? [-1, full.left, step - RIGHT_STEPS - D.land] : [1, full.right, step - D.land];
  if (at < 0) return 0;
  const walk = left ? 0 : Math.min(D.walkCss, end);
  if (!left && at < D.toWalk) return (walk * (at + 1)) / D.toWalk;
  const s = left ? at : at - D.toWalk - D.walk;
  if (s < 0) return walk;
  if (s < D.slide) return dir * (walk + ((end - walk) * (s + 1)) / D.slide);
  return s < D.slide + D.hold ? dir * end : null;
}

/** What the slide stick shows while a finger holds it or its demonstration plays. */
export interface StickShown {
  /** Its centre, in game px. */
  readonly x: number;
  readonly y: number;
  readonly reach: StickReach;
  /** The push the rail shows, and the one the ring shows: the finger's own, so 0 while the demonstration plays under a finger that only rests. */
  readonly push: number;
  readonly own: number;
  /** Whether a finger is on the stick. */
  readonly finger: boolean;
  /** Where the demonstration's thumb is drawn, in CSS px right of the centre; null without one. */
  readonly thumb: number | null;
}

/**
 * What the slide stick laid out at `track` shows, or null for its idle drawing there: held, the stick under the finger with its push; while
 * the demonstration plays (`demo`, its step) the shown thumb's slide, under the finger if one rests on the stick, else at the stick's place.
 */
export function stickShown(track: TouchButton, screen: TouchScreen, mirrored: boolean, now: { readonly live: boolean; readonly held: { readonly x: number; readonly y: number } | null; readonly stick: number; readonly demo: number | null }): StickShown | null {
  const { held, demo } = now;
  const at = held ?? (demo === null ? null : demoPlace(track, screen, mirrored, now.live, demo));
  if (at === null) return null;
  const reach = stickReach(at.x, screen, mirrored);
  const thumb = demo === null ? null : stickDemo(demo, { left: reach.left.full, right: reach.right.full });
  if (thumb === null) return held && { ...held, reach, push: now.stick, own: now.stick, finger: true, thumb };
  const push = stickPush(at.x, at.x + thumb / screen.k, screen, mirrored);
  return { ...at, reach, push, own: held ? 0 : push, finger: held !== null, thumb };
}

/** Where the demonstration plays with no finger on the stick: at its laid-out place, in play its left half further in and higher; over the settings (not `live`) nearer the screen's edge. */
function demoPlace(track: TouchButton, screen: TouchScreen, mirrored: boolean, live: boolean, demo: number): { x: number; y: number } {
  const away = live && demoLeft(demo);
  const inward = live ? (away ? D.awayX : 0) : -D.previewX;
  return { x: track.x + track.w / 2 + ((mirrored ? -1 : 1) * inward) / screen.k, y: track.y + track.h / 2 - (away ? D.awayY / screen.k : 0) };
}
