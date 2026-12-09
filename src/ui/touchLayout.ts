// GDD-CTL-03: where the touch buttons go, what a finger claims where it goes down and what a set of fingers presses. Pure data, no
// Phaser, so it can be unit tested. The scene draws the buttons and feeds in where the fingers are.
import { BASE_HEIGHT, BASE_WIDTH, TOUCH } from '../config/tuning';
import type { PlayerInput } from '../sim/movement';
import type { TouchLayout, TouchMovement } from '../sim/settings';
import { NO_INSETS, type Insets } from './safeArea';

export type TouchButtonId = 'left' | 'right' | 'jump' | 'claw' | 'fuego' | 'stick' | 'pause';

/** The left thumb zone is either two buttons or one slide stick (GDD-CTL-03, the player's choice on the settings screen's Movement row). */
export type TouchMode = TouchMovement;

/** A button's rectangle in game pixels. */
export interface TouchButton {
  readonly id: TouchButtonId;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Jump bottom-right with the claw button beside it (and the Fuego button above that, while in Fuego), the pause button top-right, and the left
 * thumb zone, which holds either the left and right buttons or one slide stick as wide as both. `cssPerVirtualPx` is how big one game pixel is on the player's screen: a button is
 * never smaller than TOUCH.minCssPx there, so on a small screen it grows (GDD-CTL-03). In the mirrored layout (GDD-CTL-03, GDD-UI-02) every
 * button but the pause button is at its mirror image across the screen's vertical middle, so jump is bottom-left and the move buttons or the
 * stick bottom-right, with the left button still left of the right button (they trade mirrored places); the pause button stays top-right.
 * Last, each button moves in by the safe-area insets (GDD-CTL-03): sideways by the inset of the half of the screen its middle is in, the pause
 * button down by the top inset and every other button up by the bottom inset. Sizes and gaps stay; with no insets nothing moves.
 */
export function layoutTouchButtons(
  cssPerVirtualPx: number,
  mode: TouchMode = 'buttons',
  fuego = false,
  layout: TouchLayout = 'standard',
  insets: Insets = NO_INSETS,
): TouchButton[] {
  const min = Math.ceil(TOUCH.minCssPx / cssPerVirtualPx);
  const size = Math.max(TOUCH.size, min);
  const jump = Math.max(TOUCH.jumpSize, min);
  const pause = Math.max(TOUCH.pauseSize, min);
  const bottom = BASE_HEIGHT - TOUCH.margin;
  const y = bottom - size;
  const left: TouchButton[] =
    mode === 'stick'
      ? [{ id: 'stick', x: TOUCH.margin, y, w: 2 * size + TOUCH.gap, h: size }]
      : [
          { id: 'left', x: TOUCH.margin, y, w: size, h: size },
          { id: 'right', x: TOUCH.margin + size + TOUCH.gap, y, w: size, h: size },
        ];
  const claw: TouchButton = { id: 'claw', x: BASE_WIDTH - TOUCH.margin - jump - TOUCH.gap - size, y: bottom - size, w: size, h: size };
  const standard: TouchButton[] = [
    ...left,
    claw,
    // GDD-PWR-03: the Fuego button is there only while Poncho is in the Fuego state, above the claw button.
    ...(fuego ? [{ id: 'fuego' as const, x: claw.x, y: claw.y - TOUCH.gap - size, w: size, h: size }] : []),
    { id: 'jump', x: BASE_WIDTH - TOUCH.margin - jump, y: bottom - jump, w: jump, h: jump },
    // GDD-UI-02: the pause button, top-right, opposite the lives on the HUD.
    { id: 'pause', x: BASE_WIDTH - TOUCH.margin - pause, y: TOUCH.margin, w: pause, h: pause },
  ];
  const placed = layout === 'standard' ? standard : mirror(standard);
  return placed.map((b) => ({
    ...b,
    x: b.x + (b.x + b.w / 2 < BASE_WIDTH / 2 ? insets.left : -insets.right),
    // By id, not by the middle: on a very small screen the grown Fuego button has its middle in the upper half.
    y: b.y + (b.id === 'pause' ? insets.top : -insets.bottom),
  }));
}

/**
 * Mirrored: each zone moves to the other side, but the left button stays left of the right button, so it takes the right
 * button's mirrored place and the right button the left's (a thumb on the left of the pair still runs left). The pause button stays.
 */
function mirror(standard: readonly TouchButton[]): TouchButton[] {
  const box = (id: TouchButtonId) => standard.find((b) => b.id === id)!;
  return standard.map((b) => {
    if (b.id === 'pause') return b;
    const from = b.id === 'left' ? box('right') : b.id === 'right' ? box('left') : b;
    return { ...b, x: BASE_WIDTH - from.x - from.w };
  });
}

/** Which buttons at least one finger is on. A button covers its left and top edge but not its right and bottom edge. */
export function pressedButtons(buttons: readonly TouchButton[], fingers: readonly { x: number; y: number }[]): Set<TouchButtonId> {
  const pressed = new Set<TouchButtonId>();
  for (const b of buttons) {
    if (b.id !== 'stick' && fingers.some((f) => inside(b, f))) pressed.add(b.id);
  }
  return pressed;
}

/** The same input the keyboard gives: left and right together cancel out. `stick` is the slide stick's analog move. */
export function touchInput(pressed: ReadonlySet<TouchButtonId>, stick = 0): PlayerInput {
  const move = (pressed.has('right') ? 1 : 0) - (pressed.has('left') ? 1 : 0) + stick;
  return { move: Math.max(-1, Math.min(1, move)), jumpHeld: pressed.has('jump'), claw: pressed.has('claw'), fuego: pressed.has('fuego'), left: pressed.has('left') || stick < 0, right: pressed.has('right') || stick > 0 };
}

/** GDD-CTL-03 "Touch zones": what a finger presses, settled where it goes down. The move control is the Left and Right buttons or the stick. */
export type FingerClaim = 'move' | 'jump' | 'claw' | 'fuego' | 'pause' | 'none';

/** A finger with what it claimed where it went down, and where it is now (game px from the picture's top-left corner). */
export interface ClaimedFinger {
  readonly claim: FingerClaim;
  readonly x: number;
  readonly y: number;
}

const isMove = (id: TouchButtonId) => id === 'left' || id === 'right' || id === 'stick';

/**
 * GDD-CTL-03 "Touch zones": what a finger that goes down at `at` (game px, outside the picture on a bar) presses until it lifts, by the
 * first of these that fits: the pause button, a button's drawn box (Left, Right and the stick's track are the move control),
 * nothing above the zones' top line, the move control on the move side of the picture's middle (the half the move control is in), and on
 * the other side the nearest of Jump, Claw and Fuego by the distance to its box, Jump before Claw before Fuego when two are as near.
 */
export function claimFinger(buttons: readonly TouchButton[], at: { x: number; y: number }): FingerClaim {
  const box = (id: TouchButtonId) => buttons.find((b) => b.id === id);
  const pause = box('pause');
  if (pause && inside(pause, at)) return 'pause';
  for (const b of buttons) {
    if (!inside(b, at)) continue;
    if (isMove(b.id)) return 'move';
    if (b.id === 'jump' || b.id === 'claw' || b.id === 'fuego') return b.id;
  }
  if (at.y < TOUCH.zoneTop) return 'none';
  const move = buttons.filter((b) => isMove(b.id));
  const moveMiddle = (Math.min(...move.map((b) => b.x)) + Math.max(...move.map((b) => b.x + b.w))) / 2;
  const onMoveSide = moveMiddle < BASE_WIDTH / 2 ? at.x < BASE_WIDTH / 2 : at.x >= BASE_WIDTH / 2;
  if (onMoveSide) return 'move';
  let nearest: FingerClaim = 'none';
  let best = Infinity;
  for (const id of ['jump', 'claw', 'fuego'] as const) {
    const b = box(id);
    if (!b) continue;
    const dx = Math.max(b.x - at.x, 0, at.x - (b.x + b.w));
    const dy = Math.max(b.y - at.y, 0, at.y - (b.y + b.h));
    const d = Math.hypot(dx, dy);
    // Strictly nearer: the one compared first wins a tie.
    if (d < best) {
      nearest = id;
      best = d;
    }
  }
  return nearest;
}

/**
 * GDD-CTL-03 "Touch zones": what the fingers press, oldest first, each by its claim, never by where it is now except on the move control.
 * With the arrow buttons a move finger presses Left left of the line midway between the two boxes and Right on it or right of it, by where
 * it is now; with the slide stick the first move finger steers by how far left or right of the track's centre it is: nothing inside the
 * dead zone, then speed grows to full at the track's edge and stays full past it (analog speed, GDD-MOV-01). A claimed button that is not
 * in the layout (Fuego once gone) presses nothing.
 */
export function touchState(buttons: readonly TouchButton[], fingers: readonly ClaimedFinger[]): { pressed: Set<TouchButtonId>; stick: number } {
  const pressed = new Set<TouchButtonId>();
  const left = buttons.find((b) => b.id === 'left');
  const right = buttons.find((b) => b.id === 'right');
  for (const f of fingers) {
    if (f.claim === 'none') continue;
    if (f.claim === 'move') {
      if (left && right) pressed.add(f.x < (left.x + left.w + right.x) / 2 ? 'left' : 'right');
      continue;
    }
    const id = f.claim;
    if (buttons.some((b) => b.id === id)) pressed.add(id);
  }
  const track = buttons.find((b) => b.id === 'stick');
  const steer = fingers.find((f) => f.claim === 'move');
  if (!track || !steer) return { pressed, stick: 0 };
  const d = Math.max(-1, Math.min(1, (steer.x - (track.x + track.w / 2)) / (track.w / 2)));
  const out = (Math.abs(d) - TOUCH.stickDeadZone) / (1 - TOUCH.stickDeadZone);
  return { pressed, stick: out > 0 ? Math.sign(d) * out : 0 };
}

/**
 * GDD-ENM-04, for the level validator only: the box the mode switch had above the move control until 0.14.10 (GDD-CTL-03), which the validator
 * still keeps clear like a button, in both layouts, until the buttons are laid out anew (Open Question 70 (i)). As large as a move button,
 * `TOUCH.gap` above the move control's top, at the left margin, or at its mirror image across the screen's middle in the mirrored layout. No
 * safe-area insets: the validator counts none.
 */
export function switchCorner(cssPerVirtualPx: number, layout: TouchLayout = 'standard'): { x: number; y: number; w: number; h: number } {
  const size = Math.max(TOUCH.size, Math.ceil(TOUCH.minCssPx / cssPerVirtualPx));
  const y = BASE_HEIGHT - TOUCH.margin - size - TOUCH.gap - size;
  return { x: layout === 'standard' ? TOUCH.margin : BASE_WIDTH - TOUCH.margin - size, y, w: size, h: size };
}

/** GDD-CTL-03: a place on the page (CSS px) in game px from the picture's top-left corner, outside 0..480 / 0..270 on a bar. */
export function pagePoint(canvas: { left: number; top: number; width: number; height: number }, clientX: number, clientY: number): { x: number; y: number } {
  return { x: ((clientX - canvas.left) / canvas.width) * BASE_WIDTH, y: ((clientY - canvas.top) / canvas.height) * BASE_HEIGHT };
}

const inside = (b: TouchButton, f: { x: number; y: number }) => f.x >= b.x && f.x < b.x + b.w && f.y >= b.y && f.y < b.y + b.h;
