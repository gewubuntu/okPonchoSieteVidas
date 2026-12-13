// GDD-CTL-03 "Slide stick": the slide stick's rules, pure. Every distance is in CSS px (TOUCH_STICK) and every place in game px from the picture's top-left corner; a TouchScreen's k turns one into the other.
import { BASE_WIDTH, TOUCH_ROUND, TOUCH_STICK } from '../config/tuning';
import type { TouchButton, TouchScreen } from './touchLayout';

/** Whether the stick is in the mirrored layout: its laid-out track's centre is at the picture's middle or right of it (the test `claimFinger` makes). */
export function stickMirrored(track: TouchButton): boolean {
  return track.x + track.w / 2 >= BASE_WIDTH / 2;
}

/**
 * The stick's push, -1 to 1, for a finger at `x` and the centre at `anchor` (game px). Inward (toward the picture's middle): 0 within deadCss, then
 * even to 1 at fullCss, 1 beyond. Outward (toward the move side's screen edge): the same with fullCss shortened to clamp(e - edgeGraceCss, edgeMinCss,
 * fullCss), e the centre's distance to that edge in CSS px (screenLeft, or screenRight mirrored), and deadCss scaled by that over fullCss.
 * Positive is right, on either layout.
 */
export function stickPush(anchor: number, x: number, screen: TouchScreen, mirrored: boolean): number {
  const u = (x - anchor) * screen.k;
  const outward = mirrored ? u > 0 : u < 0;
  let full: number = TOUCH_STICK.fullCss;
  let dead: number = TOUCH_STICK.deadCss;
  if (outward) {
    const e = (mirrored ? screen.screenRight - anchor : anchor - screen.screenLeft) * screen.k;
    full = Math.min(TOUCH_STICK.fullCss, Math.max(TOUCH_STICK.edgeMinCss, e - TOUCH_STICK.edgeGraceCss));
    dead = (TOUCH_STICK.deadCss * full) / TOUCH_STICK.fullCss;
  }
  const m = Math.abs(u);
  if (m <= dead) return 0;
  return Math.sign(u) * Math.min(1, (m - dead) / (full - dead));
}

/** The centre after the finger moves to `x`: unchanged within leashCss of it, else leashCss behind the finger, on either side (no clamp). */
export function stickLeash(anchor: number, x: number, screen: TouchScreen): number {
  const reach = TOUCH_STICK.leashCss / screen.k;
  if (x - anchor > reach) return x - reach;
  if (anchor - x > reach) return x + reach;
  return anchor;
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
