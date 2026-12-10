// GDD-CTL-03: where the touch buttons go, what a finger claims where it goes down and what a set of fingers presses. Pure data, no
// Phaser, so it can be unit tested. The scene draws the buttons and feeds in where the fingers are.
import { BASE_HEIGHT, BASE_WIDTH, TOUCH, TOUCH_ROUND } from '../config/tuning';
import type { PlayerInput } from '../sim/movement';
import type { TouchLayout, TouchMovement } from '../sim/settings';
import type { Box } from './safeArea';

export type TouchButtonId = 'left' | 'right' | 'jump' | 'claw' | 'fuego' | 'stick' | 'pause';

/** The left thumb zone is either two buttons or one slide stick (GDD-CTL-03, the player's choice on the settings screen's Movement row). */
export type TouchMode = TouchMovement;

/**
 * A button's rectangle in game pixels, and the shape drawn in it (GDD-CTL-03): a circle fills its box (`w === h`), a pill is the slide stick's
 * track, rounded with a radius of `h / 2`, and a square is the pause button, or a button of the old layout (`legacyTouchButtons`).
 */
export interface TouchButton {
  readonly id: TouchButtonId;
  readonly shape: 'circle' | 'pill' | 'square';
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * GDD-CTL-03: the screen the buttons are laid out on. `k` is CSS px per game px; `left`, `right`, `top` and `bottom` are the safe area's edges
 * in game px from the picture's top-left corner (on a wide phone `left` is below 0 and `right` above 480: the bars beside the picture).
 */
export interface TouchScreen {
  readonly k: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** GDD-CTL-03: the `TouchScreen` of a safe area and a canvas, both in viewport CSS px. Not rounded: the buttons keep their size on the page. */
export function touchScreen(safe: Box, canvas: Box & { width: number }): TouchScreen {
  const k = canvas.width / BASE_WIDTH;
  return { k, left: (safe.left - canvas.left) / k, right: (safe.right - canvas.left) / k, top: (safe.top - canvas.top) / k, bottom: (safe.bottom - canvas.top) / k };
}

/** Whether two screens are the same on every number. */
export const sameScreen = (a: TouchScreen, b: TouchScreen): boolean => a.k === b.k && a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom;

/**
 * GDD-CTL-03 "The second step": round buttons anchored to the safe area's edges, so on a wide phone they sit on the black bars beside the
 * picture. A low arc on the action side: Jump at its edge, Claw beside it barely higher, and Fuego beside Claw while in Fuego (GDD-PWR-03);
 * the move side holds either the Left and Right buttons or one pill, the slide stick, across the two places; the pause button is a square at
 * the top-right (GDD-UI-02). Sizes and places are `TOUCH_ROUND`, in CSS px, so a button is the same size on every screen. In the standard
 * layout the move side is the left edge and the action side the right edge; mirrored (GDD-CTL-03, GDD-UI-02) swaps them, with Left still
 * left of Right (the one nearer the right edge is Right), and the pause button stays top-right.
 */
export function layoutTouchButtons(screen: TouchScreen, mode: TouchMode = 'buttons', fuego = false, layout: TouchLayout = 'standard'): TouchButton[] {
  const c = 1 / screen.k; // game px per CSS px
  const rowY = screen.bottom - TOUCH_ROUND.rowAbove * c;
  const standard = layout === 'standard';
  const moveEdge = standard ? screen.left : screen.right;
  const actionEdge = standard ? screen.right : screen.left;
  const dir = standard ? 1 : -1; // from the move side's edge inward
  const circle = (id: TouchButtonId, d: number, centreX: number, centreY: number): TouchButton => ({ id, shape: 'circle', x: centreX - (d * c) / 2, y: centreY - (d * c) / 2, w: d * c, h: d * c });
  // The pair's places, the one nearer its edge first; the standard layout puts Left there, the mirrored one Right.
  const near = moveEdge + dir * TOUCH_ROUND.left.from * c;
  const far = moveEdge + dir * TOUCH_ROUND.right.from * c;
  const move: TouchButton[] =
    mode === 'stick'
      ? [{ id: 'stick', shape: 'pill', x: Math.min(near, far) - (TOUCH_ROUND.left.d * c) / 2, y: rowY - (TOUCH_ROUND.left.d * c) / 2, w: Math.abs(far - near) + TOUCH_ROUND.left.d * c, h: TOUCH_ROUND.left.d * c }]
      : [circle('left', TOUCH_ROUND.left.d, standard ? near : far, rowY), circle('right', TOUCH_ROUND.right.d, standard ? far : near, rowY)];
  const at = (from: number) => actionEdge - dir * from * c;
  const pause = TOUCH_ROUND.pause.size * c;
  return [
    ...move,
    circle('claw', TOUCH_ROUND.claw.d, at(TOUCH_ROUND.claw.from), rowY - TOUCH_ROUND.claw.up * c),
    // GDD-PWR-03: the Fuego button is there only while Poncho is in the Fuego state, beside the claw button.
    ...(fuego ? [circle('fuego', TOUCH_ROUND.fuego.d, at(TOUCH_ROUND.fuego.from), rowY - TOUCH_ROUND.fuego.up * c)] : []),
    circle('jump', TOUCH_ROUND.jump.d, at(TOUCH_ROUND.jump.from), rowY),
    // GDD-UI-02: the pause button, top-right, opposite the lives on the HUD.
    { id: 'pause', shape: 'square', x: screen.right - TOUCH_ROUND.pause.side * c - pause, y: screen.top + TOUCH_ROUND.pause.top * c, w: pause, h: pause },
  ];
}

/**
 * The buttons as they were before the round layout, which the level validator keeps checking until its rules move to the new places
 * (GDD-ENM-04, GDD-UI-04, GDD-WLD-03; Open Question 70 (i)), the next pull request. Jump bottom-right with the claw button beside it (and the
 * Fuego button above that, while in Fuego), the pause button top-right, and the left thumb zone, which holds either the left and right buttons
 * or one slide stick as wide as both. `cssPerVirtualPx` is how big one game pixel is on the player's screen: a button is never smaller than
 * TOUCH.minCssPx there, so on a small screen it grows. In the mirrored layout every button but the pause button is at its mirror image across
 * the screen's vertical middle, with the left button still left of the right button. Every box is a square, as it was drawn; no safe-area insets.
 */
export function legacyTouchButtons(cssPerVirtualPx: number, mode: TouchMode = 'buttons', fuego = false, layout: TouchLayout = 'standard'): TouchButton[] {
  const min = Math.ceil(TOUCH.minCssPx / cssPerVirtualPx);
  const size = Math.max(TOUCH.size, min);
  const jump = Math.max(TOUCH.jumpSize, min);
  const pause = Math.max(TOUCH.pauseSize, min);
  const bottom = BASE_HEIGHT - TOUCH.margin;
  const y = bottom - size;
  const left: TouchButton[] =
    mode === 'stick'
      ? [{ id: 'stick', shape: 'square', x: TOUCH.margin, y, w: 2 * size + TOUCH.gap, h: size }]
      : [
          { id: 'left', shape: 'square', x: TOUCH.margin, y, w: size, h: size },
          { id: 'right', shape: 'square', x: TOUCH.margin + size + TOUCH.gap, y, w: size, h: size },
        ];
  const claw: TouchButton = { id: 'claw', shape: 'square', x: BASE_WIDTH - TOUCH.margin - jump - TOUCH.gap - size, y: bottom - size, w: size, h: size };
  const standard: TouchButton[] = [
    ...left,
    claw,
    // GDD-PWR-03: the Fuego button is there only while Poncho is in the Fuego state, above the claw button.
    ...(fuego ? [{ id: 'fuego' as const, shape: 'square' as const, x: claw.x, y: claw.y - TOUCH.gap - size, w: size, h: size }] : []),
    { id: 'jump', shape: 'square', x: BASE_WIDTH - TOUCH.margin - jump, y: bottom - jump, w: jump, h: jump },
    // GDD-UI-02: the pause button, top-right, opposite the lives on the HUD.
    { id: 'pause', shape: 'square', x: BASE_WIDTH - TOUCH.margin - pause, y: TOUCH.margin, w: pause, h: pause },
  ];
  return layout === 'standard' ? standard : mirror(standard);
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
 * first of these that fits: the pause button, a button's drawn shape (Left, Right and the stick's track are the move control),
 * nothing above the zones' top line, the move control on the move side of the picture's middle (the half the move control is in), and on
 * the other side the nearest of Jump, Claw and Fuego by the distance to its circle's edge, Jump before Claw before Fuego when two are as near.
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
    const d = edgeDistance(b, at);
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

/** Whether a place is on a button's drawn shape: inside the circle, within `h / 2` of the pill's centre line, or in the square (left and top edge in, right and bottom edge out). */
function inside(b: TouchButton, f: { x: number; y: number }): boolean {
  if (b.shape === 'circle') return Math.hypot(f.x - (b.x + b.w / 2), f.y - (b.y + b.h / 2)) < b.w / 2;
  if (b.shape === 'pill') {
    const end = b.h / 2; // the centre line runs from one end's centre to the other's
    const x = Math.max(b.x + end, Math.min(b.x + b.w - end, f.x));
    return Math.hypot(f.x - x, f.y - (b.y + b.h / 2)) < end;
  }
  return f.x >= b.x && f.x < b.x + b.w && f.y >= b.y && f.y < b.y + b.h;
}

/** How far a place is from a button: from the circle's edge, or from the box of a square (the legacy buttons); 0 on it. */
function edgeDistance(b: TouchButton, f: { x: number; y: number }): number {
  if (b.shape === 'circle') return Math.max(0, Math.hypot(f.x - (b.x + b.w / 2), f.y - (b.y + b.h / 2)) - b.w / 2);
  return Math.hypot(Math.max(b.x - f.x, 0, f.x - (b.x + b.w)), Math.max(b.y - f.y, 0, f.y - (b.y + b.h)));
}
