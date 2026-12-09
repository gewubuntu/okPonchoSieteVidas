import { describe, expect, it } from 'vitest';
import { BASE_HEIGHT, BASE_WIDTH, TOUCH } from '../config/tuning';
import { NO_INSETS } from './safeArea';
import { claimFinger, layoutTouchButtons, pagePoint, pressedButtons, switchCorner, touchInput, touchState, type ClaimedFinger, type TouchButton } from './touchLayout';

/** CSS px per game px on an 844 x 390 landscape phone: the 480 x 270 canvas is limited by the height, 390 / 270. */
const PHONE = 390 / 270;
const find = (buttons: TouchButton[], id: string) => buttons.find((b) => b.id === id)!;
const centre = (b: TouchButton) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
/** The buttons a finger in the middle of each named button presses. */
const pressIn = (buttons: TouchButton[], ...ids: string[]) => pressedButtons(buttons, ids.map((id) => centre(find(buttons, id))));
/** A finger on the move control (it went down there), now at `x`. */
const moveAt = (x: number, y = 240): ClaimedFinger => ({ claim: 'move', x, y });
/** The slide stick's analog move for move fingers at these places, oldest first. */
const stickAt = (buttons: TouchButton[], ...fingers: { x: number; y: number }[]) => touchState(buttons, fingers.map((f) => moveAt(f.x, f.y))).stick;

describe('GDD-CTL-03 touch button layout', () => {
  const buttons = layoutTouchButtons(PHONE);

  it('has a left, a right, a jump and a claw button and the pause button', () => {
    expect(new Set(buttons.map((b) => b.id))).toEqual(new Set(['left', 'right', 'jump', 'claw', 'pause']));
    expect(buttons).toHaveLength(5);
  });

  it('GDD-CTL-03 no mode switch is laid out', () => {
    for (const layout of ['standard', 'mirrored'] as const) {
      for (const fuego of [false, true]) {
        const extra = fuego ? ['fuego'] : [];
        const label = `${layout} fuego ${fuego}`;
        const buttonIds: string[] = layoutTouchButtons(PHONE, 'buttons', fuego, layout).map((b) => b.id);
        const stickIds: string[] = layoutTouchButtons(PHONE, 'stick', fuego, layout).map((b) => b.id);
        expect(new Set(buttonIds), label).toEqual(new Set(['left', 'right', 'claw', 'jump', 'pause', ...extra]));
        expect(new Set(stickIds), label).toEqual(new Set(['stick', 'claw', 'jump', 'pause', ...extra]));
        expect(buttonIds.includes('mode') || stickIds.includes('mode'), label).toBe(false);
      }
    }
  });

  it('puts move buttons bottom-left and jump bottom-right, inside the screen', () => {
    const [left, right, jump] = [find(buttons, 'left'), find(buttons, 'right'), find(buttons, 'jump')];
    expect(left.x).toBe(TOUCH.margin);
    expect(right.x).toBeGreaterThan(left.x + left.w);
    expect(jump.x + jump.w).toBe(BASE_WIDTH - TOUCH.margin);
    for (const b of buttons.filter((x) => x.id !== 'pause')) {
      expect(b.y + b.h).toBe(BASE_HEIGHT - TOUCH.margin);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(BASE_WIDTH);
    }
    expect(jump.w).toBeGreaterThan(left.w);
  });

  it('never overlaps the left and right buttons, so one thumb cannot press both', () => {
    const [left, right] = [find(buttons, 'left'), find(buttons, 'right')];
    expect(right.x - (left.x + left.w)).toBe(TOUCH.gap);
  });

  it('keeps every button at least 48 CSS px on the player screen, and grows them on a small one', () => {
    for (const b of buttons) {
      expect(b.w * PHONE).toBeGreaterThanOrEqual(TOUCH.minCssPx);
      expect(b.h * PHONE).toBeGreaterThanOrEqual(TOUCH.minCssPx);
    }
    const tiny = layoutTouchButtons(0.8); // a very small canvas: 384 x 216 CSS px
    for (const b of tiny) expect(b.w * 0.8).toBeGreaterThanOrEqual(TOUCH.minCssPx);
    expect(find(tiny, 'left').w).toBeGreaterThan(find(buttons, 'left').w);
    // and they do not shrink below the design size on a big one
    expect(find(layoutTouchButtons(3), 'left').w).toBe(TOUCH.size);
  });
});

describe('GDD-UI-02 the touch pause button', () => {
  it('sits in the top-right corner, 6 px from both edges, 24 px on a big screen', () => {
    const big = find(layoutTouchButtons(3), 'pause');
    expect(big).toEqual({ id: 'pause', x: BASE_WIDTH - 6 - 24, y: 6, w: 24, h: 24 });
  });

  it('grows to 48 CSS px on a phone, still in the corner', () => {
    const p = find(layoutTouchButtons(PHONE), 'pause');
    expect(p.w * PHONE).toBeGreaterThanOrEqual(48);
    expect((p.w - 1) * PHONE).toBeLessThan(48);
    expect([p.x + p.w, p.y]).toEqual([BASE_WIDTH - 6, 6]);
  });

  it('is there in both modes and in Fuego, and is no game input', () => {
    for (const b of [layoutTouchButtons(PHONE, 'stick'), layoutTouchButtons(PHONE, 'buttons', true)]) expect(b.some((x) => x.id === 'pause')).toBe(true);
    expect(touchInput(pressIn(layoutTouchButtons(PHONE), 'pause'))).toEqual({ move: 0, jumpHeld: false, claw: false, fuego: false, left: false, right: false });
  });
});

describe('GDD-CTL-03 touch input', () => {
  const buttons = layoutTouchButtons(PHONE);
  const press = (...ids: string[]) => pressedButtons(buttons, ids.map((id) => centre(find(buttons, id))));

  it('a finger on a button presses it, and a finger elsewhere presses nothing', () => {
    expect([...press('left')]).toEqual(['left']);
    expect([...pressedButtons(buttons, [{ x: 240, y: 100 }])]).toEqual([]);
    expect([...pressedButtons(buttons, [])]).toEqual([]);
  });

  it('buttons include their edges on the near side and exclude the far side', () => {
    const left = find(buttons, 'left');
    expect(pressedButtons(buttons, [{ x: left.x, y: left.y }]).has('left')).toBe(true);
    expect(pressedButtons(buttons, [{ x: left.x + left.w, y: left.y }]).has('left')).toBe(false);
  });

  it('moving and jumping at the same time works with two fingers', () => {
    expect(touchInput(press('right', 'jump'))).toEqual({ move: 1, jumpHeld: true, claw: false, fuego: false, left: false, right: true });
    expect(touchInput(press('left', 'jump'))).toEqual({ move: -1, jumpHeld: true, claw: false, fuego: false, left: true, right: false });
  });

  it('one button each, and nothing pressed means no input', () => {
    expect(touchInput(press('left'))).toEqual({ move: -1, jumpHeld: false, claw: false, fuego: false, left: true, right: false });
    expect(touchInput(press('right'))).toEqual({ move: 1, jumpHeld: false, claw: false, fuego: false, left: false, right: true });
    expect(touchInput(press('jump'))).toEqual({ move: 0, jumpHeld: true, claw: false, fuego: false, left: false, right: false });
    expect(touchInput(press())).toEqual({ move: 0, jumpHeld: false, claw: false, fuego: false, left: false, right: false });
  });

  it('left and right together cancel out, as on the keyboard', () => {
    expect(touchInput(press('left', 'right')).move).toBe(0);
    expect(touchInput(press('left', 'right'))).toMatchObject({ left: true, right: true }); // both still reported, for GDD-LIFE-05
  });

  it('two fingers on the same button still count as one press', () => {
    const c = centre(find(buttons, 'jump'));
    expect(touchInput(pressedButtons(buttons, [c, c]))).toEqual({ move: 0, jumpHeld: true, claw: false, fuego: false, left: false, right: false });
  });
});

describe('GDD-CMB-02 the claw button', () => {
  const buttons = layoutTouchButtons(PHONE);
  const press = (...ids: string[]) => pressedButtons(buttons, ids.map((id) => centre(find(buttons, id))));
  it('sits next to jump on the right, on the floor line, a full gap away from it', () => {
    const claw = find(buttons, 'claw');
    const jump = find(buttons, 'jump');
    expect(claw.x + claw.w + TOUCH.gap).toBe(jump.x);
    expect(claw.y + claw.h).toBe(jump.y + jump.h);
  });
  it('a finger on it presses the claw, and jump and claw work together', () => {
    expect(touchInput(press('claw'))).toEqual({ move: 0, jumpHeld: false, claw: true, fuego: false, left: false, right: false });
    expect(touchInput(press('claw', 'jump'))).toEqual({ move: 0, jumpHeld: true, claw: true, fuego: false, left: false, right: false });
    expect(touchInput(press('right', 'claw'))).toEqual({ move: 1, jumpHeld: false, claw: true, fuego: false, left: false, right: true });
  });
  it('is at least 48 CSS px on a small screen, like every button', () => {
    const small = layoutTouchButtons(0.5);
    const claw = find(small, 'claw');
    expect(claw.w * 0.5).toBeGreaterThanOrEqual(TOUCH.minCssPx);
    expect(claw.h * 0.5).toBeGreaterThanOrEqual(TOUCH.minCssPx);
  });
  it('does not overlap any other button', () => {
    const claw = find(buttons, 'claw');
    for (const other of buttons.filter((b) => b.id !== 'claw')) {
      const apart = claw.x + claw.w <= other.x || other.x + other.w <= claw.x || claw.y + claw.h <= other.y || other.y + other.h <= claw.y;
      expect(apart).toBe(true);
    }
  });
});

describe('GDD-PWR-03 the Fuego button', () => {
  it('is not there outside the Fuego state', () => {
    expect(layoutTouchButtons(PHONE).some((b) => b.id === 'fuego')).toBe(false);
    expect(layoutTouchButtons(PHONE, 'stick').some((b) => b.id === 'fuego')).toBe(false);
  });
  it('shows above the claw button, in both left-zone modes, a gap away from it', () => {
    for (const mode of ['buttons', 'stick'] as const) {
      const buttons = layoutTouchButtons(PHONE, mode, true);
      const fuego = find(buttons, 'fuego');
      const claw = find(buttons, 'claw');
      expect(fuego.x).toBe(claw.x);
      expect(fuego.y + fuego.h + TOUCH.gap).toBe(claw.y);
    }
  });
  it('a finger on it presses Fuego, together with the others', () => {
    const buttons = layoutTouchButtons(PHONE, 'buttons', true);
    expect(touchInput(pressIn(buttons, 'fuego'))).toEqual({ move: 0, jumpHeld: false, claw: false, fuego: true, left: false, right: false });
    expect(touchInput(pressIn(buttons, 'fuego', 'jump', 'right'))).toEqual({ move: 1, jumpHeld: true, claw: false, fuego: true, left: false, right: true });
  });
  it('is at least 48 CSS px on a small screen and overlaps no other button', () => {
    const buttons = layoutTouchButtons(0.5, 'buttons', true);
    const fuego = find(buttons, 'fuego');
    expect(fuego.w * 0.5).toBeGreaterThanOrEqual(TOUCH.minCssPx);
    for (const other of buttons.filter((b) => b.id !== 'fuego')) {
      const apart = fuego.x + fuego.w <= other.x || other.x + other.w <= fuego.x || fuego.y + fuego.h <= other.y || other.y + other.h <= fuego.y;
      expect(apart).toBe(true);
    }
  });
});

describe('GDD-CTL-03 slide stick', () => {
  const stick = layoutTouchButtons(PHONE, 'stick');
  const track = find(stick, 'stick');
  const mid = track.x + track.w / 2;
  const half = track.w / 2;
  const at = (dx: number, y = track.y + track.h / 2) => ({ x: mid + dx, y });

  it('swaps the left and right buttons for one track as wide as both, and keeps jump', () => {
    expect(new Set(stick.map((b) => b.id))).toEqual(new Set(['stick', 'jump', 'claw', 'pause']));
    const buttons = layoutTouchButtons(PHONE);
    const [left, right] = [find(buttons, 'left'), find(buttons, 'right')];
    expect([track.x, track.w, track.y]).toEqual([left.x, right.x + right.w - left.x, left.y]);
    for (const b of stick) {
      expect(b.w * PHONE).toBeGreaterThanOrEqual(TOUCH.minCssPx);
      expect(b.h * PHONE).toBeGreaterThanOrEqual(TOUCH.minCssPx);
    }
  });

  it('does nothing with no finger, in the dead zone, or on the centre', () => {
    expect(stickAt(stick)).toBe(0);
    expect(stickAt(stick, at(0))).toBe(0);
    expect(stickAt(stick, at(0.2 * half - 0.01))).toBe(0);
    expect(stickAt(stick, at(-0.2 * half + 0.01))).toBe(0);
  });

  it('ramps up from the 0.2 dead zone to full speed at the edge, either way', () => {
    expect(stickAt(stick, at(0.6 * half))).toBeCloseTo(0.5, 5); // (0.6 - 0.2) / 0.8
    expect(stickAt(stick, at(-0.6 * half))).toBeCloseTo(-0.5, 5);
    expect(stickAt(stick, at(half))).toBeCloseTo(1, 5);
    expect(stickAt(stick, at(-half))).toBeCloseTo(-1, 5);
  });

  it('stays at full speed when the finger slides past either end of the track', () => {
    expect(stickAt(stick, at(half + 30))).toBe(1);
    expect(stickAt(stick, { x: 0, y: track.y })).toBe(-1);
  });

  it('in button mode there is no stick', () => {
    expect(stickAt(layoutTouchButtons(PHONE), at(half))).toBe(0);
  });

  it('feeds the move input and adds up with the buttons without leaving -1 to 1', () => {
    expect(touchInput(new Set(), 0.5)).toEqual({ move: 0.5, jumpHeld: false, claw: false, fuego: false, left: false, right: true });
    expect(touchInput(new Set(['jump']), -0.5)).toEqual({ move: -0.5, jumpHeld: true, claw: false, fuego: false, left: true, right: false });
    expect(touchInput(new Set(['right']), 0.5).move).toBe(1);
    // GDD-LIFE-05: a push of the stick is a press of left or right for the Siete vidas gastadas screen; inside its dead zone it is 0.
    expect(touchInput(new Set(), -1)).toMatchObject({ left: true, right: false });
    expect(touchInput(new Set(), 0.3)).toMatchObject({ left: false, right: true });
    expect(touchInput(new Set(), 0)).toMatchObject({ left: false, right: false });
    expect(pressedButtons(stick, [centre(track)]).size).toBe(0); // the stick is read by touchState, not as a press
  });
});

const standardSet = (scale: number, mode: 'buttons' | 'stick', fuego: boolean) => layoutTouchButtons(scale, mode, fuego, 'standard');
const mirroredSet = (scale: number, mode: 'buttons' | 'stick', fuego: boolean) => layoutTouchButtons(scale, mode, fuego, 'mirrored');

describe('GDD-CTL-03 mirrored layout', () => {
  it('every button but pause is at its mirror image', () => {
    for (const scale of [1, PHONE]) {
      for (const [mode, fuego] of [['buttons', true], ['stick', true], ['buttons', false], ['stick', false]] as const) {
        const std = standardSet(scale, mode, fuego);
        const mir = mirroredSet(scale, mode, fuego);
        expect(mir.map((b) => b.id), `scale ${scale} ${mode} fuego ${fuego}`).toEqual(std.map((b) => b.id));
        for (const b of mir.filter((x) => x.id !== 'pause')) {
          // The left and right buttons trade mirrored places, so left stays left of right.
          const s = find(std, b.id === 'left' ? 'right' : b.id === 'right' ? 'left' : b.id);
          const label = `scale ${scale} ${mode} fuego ${fuego}: ${b.id}`;
          expect(b.x, label).toBe(BASE_WIDTH - s.x - s.w);
          expect([b.y, b.w, b.h], label).toEqual([s.y, s.w, s.h]);
        }
      }
    }
    // spot values at scale 1 (every button is 48 px there): standard left 6 and right 58; mirrored, the pair sits at 374 and 426, left first
    const spot = mirroredSet(1, 'buttons', false);
    expect([find(spot, 'left').x, find(spot, 'right').x]).toEqual([374, 426]);
  });

  it('pause stays top-right in both layouts', () => {
    for (const scale of [1, PHONE]) {
      for (const mode of ['buttons', 'stick'] as const) {
        const pause = find(standardSet(scale, mode, false), 'pause');
        expect(find(mirroredSet(scale, mode, false), 'pause'), `scale ${scale} ${mode}`).toEqual(pause);
        expect(pause.x + pause.w).toBe(BASE_WIDTH - TOUCH.margin);
        expect(pause.y).toBe(TOUCH.margin);
      }
    }
  });

  it('standard is the layout as it was', () => {
    for (const scale of [1, PHONE]) {
      for (const mode of ['buttons', 'stick'] as const) {
        for (const fuego of [false, true]) {
          const std = standardSet(scale, mode, fuego);
          expect(layoutTouchButtons(scale, mode, fuego), `scale ${scale} ${mode} fuego ${fuego}`).toEqual(std);
          const jump = find(std, 'jump');
          expect(jump.x + jump.w).toBe(BASE_WIDTH - TOUCH.margin);
        }
      }
    }
  });

  it('mirrored keeps the left button left of the right button', () => {
    for (const scale of [1, PHONE]) {
      const mir = mirroredSet(scale, 'buttons', false);
      const l = find(mir, 'left');
      const r = find(mir, 'right');
      expect(l.x + l.w + TOUCH.gap, `scale ${scale}`).toBe(r.x); // left, the gap, then right
      expect(r.x + r.w).toBe(BASE_WIDTH - TOUCH.margin); // the pair ends at the right margin
    }
  });

  it('mirrored puts jump bottom-left', () => {
    for (const scale of [1, PHONE]) {
      const jump = find(mirroredSet(scale, 'buttons', false), 'jump');
      expect(jump.x).toBe(TOUCH.margin);
      expect(jump.y + jump.h).toBe(BASE_HEIGHT - TOUCH.margin);
    }
  });

  it('mirrored stick: a move finger steers from the mirrored track', () => {
    const stick = mirroredSet(1, 'stick', false);
    const track = find(stick, 'stick');
    expect([track.x, track.w]).toEqual([374, 100]); // 480 - 6 - 100, as wide as both buttons (48 + 4 + 48)
    const mid = track.x + track.w / 2;
    const half = track.w / 2;
    const y = track.y + track.h / 2;
    expect(stickAt(stick, { x: track.x + track.w, y })).toBe(1); // the track's right end
    expect(stickAt(stick, { x: track.x, y })).toBe(-1); // its left end
    expect(stickAt(stick, { x: mid, y })).toBe(0); // its centre
    // GDD: out = (|d| - 0.2) / 0.8 with d the finger's distance from the centre in half-tracks, capped at 1
    expect(stickAt(stick, { x: mid + 0.6 * half, y })).toBeCloseTo(0.5, 5);
    expect(stickAt(stick, { x: mid - 0.6 * half, y })).toBeCloseTo(-0.5, 5);
    // (300, 140): 124 px left of the centre, 2.48 half-tracks, so full speed to the left
    expect(stickAt(stick, { x: 300, y: 140 })).toBe(-1);
  });

  it('standard stick: a move finger 44 px right of the centre', () => {
    const stick = layoutTouchButtons(1, 'stick');
    expect(stickAt(stick, { x: 100, y: 200 })).toBeCloseTo(0.85, 5); // 6 + 50 = 56 is the centre, 44 px right of it: (0.88 - 0.2) / 0.8 = 0.85
  });
});

const box = (id: string, x: number, y: number, w: number, h: number) => ({ id, x, y, w, h });

describe('GDD-CTL-03 safe-area insets', () => {
  const INSETS = { left: 11, right: 3, top: 2, bottom: 15 };
  it('GDD-CTL-03 without insets the layout is unchanged', () => {
    for (const mode of ['buttons', 'stick'] as const) {
      for (const fuego of [false, true]) {
        for (const layout of ['standard', 'mirrored'] as const) {
          expect(layoutTouchButtons(2, mode, fuego, layout, NO_INSETS), `${mode} fuego ${fuego} ${layout}`).toEqual(layoutTouchButtons(2, mode, fuego, layout));
        }
      }
    }
  });

  it('GDD-CTL-03 standard: each button moves in by the insets of the sides it is near, sizes and gaps kept', () => {
    const buttons = layoutTouchButtons(2, 'buttons', true, 'standard', INSETS);
    expect(buttons).toHaveLength(6);
    expect(find(buttons, 'left')).toEqual(box('left', 17, 209, 40, 40));
    expect(find(buttons, 'right')).toEqual(box('right', 61, 209, 40, 40));
    expect(find(buttons, 'claw')).toEqual(box('claw', 371, 209, 40, 40));
    expect(find(buttons, 'fuego')).toEqual(box('fuego', 371, 165, 40, 40));
    expect(find(buttons, 'jump')).toEqual(box('jump', 415, 193, 56, 56));
    expect(find(buttons, 'pause')).toEqual(box('pause', 447, 8, 24, 24));
  });

  it('GDD-CTL-03 on a tiny screen the grown Fuego button still moves up by the bottom inset', () => {
    const buttons = layoutTouchButtons(0.5, 'buttons', true, 'standard', { left: 0, right: 0, top: 2, bottom: 15 });
    expect(find(buttons, 'fuego')).toEqual(box('fuego', 278, 53, 96, 96));
    expect(find(buttons, 'pause')).toEqual(box('pause', 378, 8, 96, 96));
  });

  it('GDD-CTL-03 standard stick: the track moves in like the buttons it replaces', () => {
    const buttons = layoutTouchButtons(2, 'stick', false, 'standard', INSETS);
    expect(find(buttons, 'stick')).toEqual(box('stick', 17, 209, 84, 40));
  });

  it('GDD-CTL-03 mirrored: each button moves by the inset of the side it ends up on', () => {
    const buttons = layoutTouchButtons(2, 'buttons', true, 'mirrored', INSETS);
    expect(find(buttons, 'jump')).toEqual(box('jump', 17, 193, 56, 56));
    expect(find(buttons, 'claw')).toEqual(box('claw', 77, 209, 40, 40));
    expect(find(buttons, 'fuego')).toEqual(box('fuego', 77, 165, 40, 40));
    expect(find(buttons, 'left')).toEqual(box('left', 387, 209, 40, 40));
    expect(find(buttons, 'right')).toEqual(box('right', 431, 209, 40, 40));
    expect(find(buttons, 'pause')).toEqual(box('pause', 447, 8, 24, 24));
    expect(find(buttons, 'left').x).toBeLessThan(find(buttons, 'right').x); // L-056
    expect(find(layoutTouchButtons(2, 'stick', false, 'mirrored', INSETS), 'stick')).toEqual(box('stick', 387, 209, 84, 40));
  });

  it('GDD-CTL-03 the slide stick steers from the moved track', () => {
    const stick = layoutTouchButtons(2, 'stick', false, 'standard', INSETS); // track middle x 59, half-track 42
    expect(stickAt(stick, { x: 59, y: 229 })).toBe(0);
    expect(stickAt(stick, { x: 80, y: 229 })).toBeCloseTo(0.375, 5); // (21 / 42 - 0.2) / 0.8
    expect(stickAt(stick, { x: 2, y: 260 })).toBe(-1); // the inset strip, left of the track
    const mirrored = layoutTouchButtons(2, 'stick', false, 'mirrored', INSETS); // track middle x 429
    expect(stickAt(mirrored, { x: 429, y: 229 })).toBe(0);
    expect(stickAt(mirrored, { x: 300, y: 200 })).toBe(-1);
  });

  it('GDD-CTL-03 the touch zones reach over the inset strips, and a finger claims a moved button where it is now', () => {
    const stick = layoutTouchButtons(2, 'stick', false, 'standard', INSETS);
    expect(claimFinger(stick, { x: 2, y: 260 })).toBe('move'); // the inset strip, left of the track
    expect(claimFinger(stick, { x: 18, y: 210 })).toBe('move'); // on the moved track, 17..101 on y 209..249
  });

  it('GDD-CTL-03 a finger presses a moved button where it is, not where it was', () => {
    const buttons = layoutTouchButtons(2, 'buttons', false, 'standard', INSETS);
    expect([...pressedButtons(buttons, [{ x: 446, y: 256 }])]).toEqual([]);
    expect([...pressedButtons(buttons, [{ x: 446, y: 220 }])]).toEqual(['jump']);
  });
});

// GDD-CTL-03 "Touch zones". At 2 CSS px per game px: left 6..46, right 50..90 and claw 374..414 on y 224..264, jump 418..474 on y 208..264,
// pause 450..474 on y 6..30; Fuego, while shown, 374..414 on y 180..220; the stick's track 6..90.
const K2 = layoutTouchButtons(2);
const K2_FUEGO = layoutTouchButtons(2, 'buttons', true);
const K2_STICK = layoutTouchButtons(2, 'stick');
const K2_MIRRORED = layoutTouchButtons(2, 'buttons', false, 'mirrored');
const claim = (buttons: TouchButton[], x: number, y: number) => claimFinger(buttons, { x, y });
const pressedBy = (buttons: TouchButton[], ...fingers: ClaimedFinger[]) => touchState(buttons, fingers).pressed;

describe('GDD-CTL-03 touch zones: what a finger claims where it goes down', () => {
  it('a finger on a drawn box claims that button', () => {
    expect(claim(K2, 20, 240)).toBe('move');
    expect(claim(K2, 70, 240)).toBe('move');
    expect(claim(K2, 440, 240)).toBe('jump');
    expect(claim(K2, 390, 240)).toBe('claw');
    expect(claim(K2_FUEGO, 390, 200)).toBe('fuego');
    expect(claim(K2_STICK, 48, 240)).toBe('move');
  });

  it('the pause button claims only itself', () => {
    expect(claim(K2, 460, 15)).toBe('pause');
  });

  it('GDD-CTL-03 touch zones: a finger where the mode switch was is on the move control', () => {
    // The switch's old box was 6..46 on y 180..220: (26, 200) is on no drawn box now, below the top line and left of 240, so it is the
    // move control, and left of the line between Left and Right, (46 + 50) / 2 = 48, it presses Left.
    expect(claim(K2, 26, 200)).toBe('move');
    expect(pressedBy(K2, { claim: claim(K2, 26, 200), x: 26, y: 200 })).toEqual(new Set(['left']));
    // Mirrored, the old box was 434..474: (454, 200) is on the move side, from 240 on, and on or right of the line at 432: Right.
    expect(claim(K2_MIRRORED, 454, 200)).toBe('move');
    expect(pressedBy(K2_MIRRORED, { claim: claim(K2_MIRRORED, 454, 200), x: 454, y: 200 })).toEqual(new Set(['right']));
  });

  it('the bar left of the picture and the strip under the buttons belong to the move control', () => {
    expect(claim(K2, -30, 240)).toBe('move');
    expect(claim(K2, 20, 268)).toBe('move');
    expect(claim(K2, 20, 300)).toBe('move');
  });

  it('the gap between Left and Right belongs to the move control', () => {
    expect(claim(K2, 48, 244)).toBe('move');
  });

  it('the zones start 90 px from the top', () => {
    expect(claim(K2, 200, 89)).toBe('none');
    expect(claim(K2, 200, 90)).toBe('move');
    expect(claim(K2, 300, 89)).toBe('none');
    expect(claim(K2, 300, 90)).not.toBe('none');
  });

  it("the picture's middle parts the move zone from the action zone", () => {
    expect(claim(K2, 239, 200)).toBe('move');
    expect(claim(K2, 240, 200)).toBe('claw'); // claw 136.1 px away, jump 178.2
  });

  it('the nearest of Jump and Claw wins on the action side', () => {
    expect(claim(K2, 446, 190)).toBe('jump'); // jump 18 px away, claw 46.7
    expect(claim(K2, 300, 240)).toBe('claw'); // claw 74, jump 118
    expect(claim(K2, 520, 300)).toBe('jump'); // the right bar, below the picture: jump 58.4, claw 111.9
  });

  it('Jump wins a tie with Claw', () => {
    expect(claim(K2, 416, 240)).toBe('jump'); // 2 px from each
    expect(claim(K2, 415, 240)).toBe('claw');
    expect(claim(K2, 417, 240)).toBe('jump');
  });

  it('Fuego is nearest only while it is shown', () => {
    expect(claim(K2_FUEGO, 430, 150)).toBe('fuego'); // fuego 34 px away, jump 58, claw 75.7
    expect(claim(K2, 430, 150)).toBe('jump');
  });

  it('Claw wins a tie with Fuego', () => {
    expect(claim(K2_FUEGO, 300, 222)).toBe('claw'); // 2 px under Fuego and 2 px over Claw, 74 px left of both
    expect(claim(K2_FUEGO, 300, 221)).toBe('fuego');
  });

  it('a drawn box above the top line still claims its button', () => {
    const big = layoutTouchButtons(0.5, 'buttons', true); // every button 96 px: fuego 278..374 on y 68..164, pause 378..474 on y 6..102
    expect(claim(big, 300, 80)).toBe('fuego');
    expect(claim(big, 400, 95)).toBe('pause');
  });

  it('boxes raised above the top line by a bottom inset still claim their buttons', () => {
    // raised 150: left 6..46, right 50..90 and claw 374..414 on y 74..114, jump 418..474 on y 58..114
    const raised = layoutTouchButtons(2, 'buttons', false, 'standard', { left: 0, right: 0, top: 0, bottom: 150 });
    expect(claim(raised, 20, 80)).toBe('move');
    expect(claim(raised, 70, 80)).toBe('move');
    expect(claim(raised, 390, 80)).toBe('claw');
    expect(claim(raised, 440, 70)).toBe('jump');
    expect(claim(raised, 240, 80)).toBe('none'); // between Right and Claw, above the line
  });

  it('mirrored: the move zone is right of the middle and the action zone left of it', () => {
    // jump 6..62, claw 66..106, left 390..430, right 434..474
    expect(claim(K2_MIRRORED, 300, 200)).toBe('move');
    expect(claim(K2_MIRRORED, 600, 240)).toBe('move');
    expect(claim(K2_MIRRORED, 240, 200)).toBe('move');
    expect(claim(K2_MIRRORED, 239, 200)).toBe('claw');
    expect(claim(K2_MIRRORED, 200, 240)).toBe('claw');
    expect(claim(K2_MIRRORED, -20, 240)).toBe('jump');
  });

  it('with no action button in the layout the action side claims nothing', () => {
    expect(claimFinger([find(K2, 'left'), find(K2, 'right')], { x: 300, y: 200 })).toBe('none');
  });
});

describe('GDD-CTL-03 touch zones: what the claimed fingers press', () => {
  it('a finger keeps its button wherever it slides', () => {
    expect(pressedBy(K2, { claim: 'jump', x: 100, y: 20 })).toEqual(new Set(['jump']));
    expect(pressedBy(K2, { claim: 'claw', x: 446, y: 240 })).toEqual(new Set(['claw'])); // now on Jump's box
  });

  it('the move control, with the arrow buttons: left of the line is Left, on it or right of it Right', () => {
    // the line: (46 + 50) / 2 = 48
    expect(pressedBy(K2, moveAt(47))).toEqual(new Set(['left']));
    expect(pressedBy(K2, moveAt(48))).toEqual(new Set(['right']));
    expect(pressedBy(K2, moveAt(-30))).toEqual(new Set(['left']));
    expect(pressedBy(K2, moveAt(470))).toEqual(new Set(['right'])); // slid across the whole screen
  });

  it('two move fingers, one each side of the line, cancel out', () => {
    const { pressed } = touchState(K2, [moveAt(20), moveAt(70)]);
    expect(pressed).toEqual(new Set(['left', 'right']));
    expect(touchInput(pressed).move).toBe(0);
  });

  it('mirrored: the line lies between the mirrored Left and Right boxes', () => {
    // the line: (430 + 434) / 2 = 432
    expect(pressedBy(K2_MIRRORED, moveAt(431))).toEqual(new Set(['left']));
    expect(pressedBy(K2_MIRRORED, moveAt(432))).toEqual(new Set(['right']));
    expect(pressedBy(K2_MIRRORED, moveAt(600))).toEqual(new Set(['right']));
  });

  it('a finger that claimed Fuego presses nothing once the button is gone', () => {
    const finger: ClaimedFinger = { claim: 'fuego', x: 394, y: 200 };
    expect(pressedBy(K2, finger)).toEqual(new Set([]));
    expect(pressedBy(K2_FUEGO, finger)).toEqual(new Set(['fuego']));
  });

  it('a finger that claimed nothing or the pause button is no game input', () => {
    expect(pressedBy(K2, { claim: 'none', x: 20, y: 240 })).toEqual(new Set([]));
    const none = { move: 0, jumpHeld: false, claw: false, fuego: false, left: false, right: false };
    const { pressed, stick } = touchState(K2, [{ claim: 'pause', x: 20, y: 240 }]);
    expect([...pressed]).toEqual(['pause']);
    expect(touchInput(pressed, stick)).toEqual(none);
  });

  it("the slide stick steers by the move finger's distance from the track's centre, wherever it is", () => {
    // the track 6..90: centre 48, half-track 42
    expect(stickAt(K2_STICK, { x: 48, y: 240 })).toBe(0);
    expect(stickAt(K2_STICK, { x: 56.4, y: 240 })).toBe(0); // d 0.2, the dead zone's edge
    expect(stickAt(K2_STICK, { x: 69, y: 240 })).toBeCloseTo(0.375, 10); // d 0.5: (0.5 - 0.2) / 0.8
    expect(stickAt(K2_STICK, { x: 90, y: 240 })).toBe(1);
    expect(stickAt(K2_STICK, { x: -200, y: 240 })).toBe(-1);
    expect(stickAt(K2_STICK, { x: 27, y: 240 })).toBeCloseTo(-0.375, 10);
    expect(stickAt(K2_STICK, { x: 69, y: 20 })).toBeCloseTo(0.375, 10); // its height changes nothing
  });

  it('with two move fingers on the stick the first one steers', () => {
    expect(stickAt(K2_STICK, { x: 90, y: 240 }, { x: 6, y: 240 })).toBe(1);
    expect(stickAt(K2_STICK, { x: 6, y: 240 }, { x: 90, y: 240 })).toBe(-1);
  });

  it('in stick mode a jump finger does not steer, and in button mode there is no stick', () => {
    const jumping = touchState(K2_STICK, [{ claim: 'jump', x: 90, y: 240 }]);
    expect(jumping.stick).toBe(0);
    expect([...jumping.pressed]).toEqual(['jump']);
    expect(touchState(K2, [moveAt(90)]).stick).toBe(0);
  });

  it("mirrored stick: steers from the mirrored track's centre", () => {
    const mirrored = layoutTouchButtons(2, 'stick', false, 'mirrored'); // the track 390..474: centre 432
    expect(stickAt(mirrored, { x: 432, y: 240 })).toBe(0);
    expect(stickAt(mirrored, { x: 474, y: 240 })).toBe(1);
    expect(stickAt(mirrored, { x: 390, y: 240 })).toBe(-1);
  });
});

describe('GDD-ENM-04 the corner above the move control, kept clear by the level validator', () => {
  it('GDD-ENM-04 the corner above the move control is 40 px square, from 6 to 46 and 180 to 220, and mirrored from 434 to 474', () => {
    // At 48 / 36 CSS px per game px no button grows (ceil(36) = 36 < 40), nor at the validator's own scale, 48 / 24 = 2: 40 px square, x 6,
    // y 270 - 6 - 40 - 4 - 40 = 180; mirrored x 480 - 6 - 40 = 434.
    for (const scale of [TOUCH.minCssPx / 36, TOUCH.minCssPx / TOUCH.pauseSize]) {
      expect(switchCorner(scale), `scale ${scale}`).toEqual({ x: 6, y: 180, w: 40, h: 40 });
      expect(switchCorner(scale, 'standard'), `scale ${scale}`).toEqual({ x: 6, y: 180, w: 40, h: 40 });
      expect(switchCorner(scale, 'mirrored'), `scale ${scale}`).toEqual({ x: 434, y: 180, w: 40, h: 40 });
    }
    // A small screen, 1 CSS px per game px: the buttons grow to 48, so the corner is 48 square at x 6, y 270 - 6 - 48 - 4 - 48 = 164.
    expect(switchCorner(1)).toEqual({ x: 6, y: 164, w: 48, h: 48 });
  });
});

describe("GDD-CTL-03 touch zones: a finger's place on the page", () => {
  it('pagePoint turns a place on the page into game px, also outside the picture', () => {
    // An 844 x 390 phone: the picture 693.33 CSS px wide, with a 75 px bar each side.
    const phone = { left: 75, top: 0, width: 693.33, height: 390 };
    expect(pagePoint(phone, 75, 0)).toEqual({ x: 0, y: 0 });
    const corner = pagePoint(phone, 768.33, 390);
    expect(corner.x).toBeCloseTo(480, 3);
    expect(corner.y).toBeCloseTo(270, 3);
    const bar = pagePoint(phone, 0, 195);
    expect(bar.x).toBeCloseTo(-51.92, 2); // -75 / 693.33 * 480
    expect(bar.y).toBeCloseTo(135, 10);
    // Not 16:9, so a y scaled by the width would read -37.5.
    expect(pagePoint({ left: 0, top: 100, width: 360, height: 240 }, 180, 50)).toEqual({ x: 240, y: -56.25 });
  });
});
