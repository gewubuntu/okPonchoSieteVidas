import { describe, expect, it } from 'vitest';
import { TOUCH_STICK } from '../config/tuning';
import { stickHeldY, stickLeash, stickMirrored, stickPush } from './slideStick';
import { SCREENS, WIDE, WIDE_NOTCH } from './touchFixtures';
import { layoutTouchButtons, type TouchButton, type TouchScreen } from './touchLayout';

/** The whole picture as the screen, no bars and no insets: one game px is one CSS px. */
const FULL: TouchScreen = { k: 1, left: 0, right: 480, top: 0, bottom: 270, screenBottom: 270, screenLeft: 0, screenRight: 480 };
/** The same with one game px 2 CSS px. */
const DOUBLE: TouchScreen = { ...FULL, k: 2 };
/** The picture with a deep bottom inset: the row is lifted 12 px less than at rest, its centre line 184. */
const DEEP: TouchScreen = { ...FULL, bottom: 230 };
const track = (x: number): TouchButton => ({ id: 'stick', shape: 'pill', x, y: 0, w: 82, h: 38 });

/** A finger that goes down at `from` and slides to `to` one game px at a time, the centre following it; where the centre is then. */
function slide(screen: TouchScreen, from: number, to: number): { anchor: number; x: number } {
  let anchor = from;
  const step = to >= from ? 1 : -1;
  for (let x = from; x !== to; ) {
    x += step;
    anchor = stickLeash(anchor, x, screen);
  }
  return { anchor, x: to };
}

describe('GDD-CTL-03 the slide stick', () => {
  it('GDD-CTL-03 a landing reads as no push', () => {
    for (const a of [0, 10, 200, 239, 470]) expect(stickPush(a, a, FULL, false)).toBe(0);
    for (const a of [250, 470, 480]) expect(stickPush(a, a, FULL, true)).toBe(0);
    for (const a of [WIDE.screenLeft, WIDE.left]) expect(stickPush(a, a, WIDE, false)).toBe(0);
    for (const a of [WIDE.screenRight, WIDE.right]) expect(stickPush(a, a, WIDE, true)).toBe(0);
  });

  it('GDD-CTL-03 inward: dead zone 18, even to full at 50, full beyond', () => {
    expect(stickPush(200, 217.5, FULL, false)).toBe(0);
    expect(stickPush(200, 218, FULL, false)).toBe(0);
    expect(stickPush(200, 218.5, FULL, false)).toBe(0.015625);
    expect(stickPush(200, 234, FULL, false)).toBe(0.5);
    expect(stickPush(200, 250, FULL, false)).toBe(1);
    expect(stickPush(200, 260, FULL, false)).toBe(1);
    expect(stickPush(200, 300, FULL, false)).toBe(1);
  });

  it('GDD-CTL-03 the push is measured in CSS px', () => {
    expect(stickPush(200, 209, DOUBLE, false)).toBe(0);
    expect(stickPush(200, 217, DOUBLE, false)).toBe(0.5);
    expect(stickPush(200, 225, DOUBLE, false)).toBe(1);
    expect(stickPush(200, 216, DOUBLE, false)).toBe(0.4375);
  });

  it('GDD-CTL-03 outward far from the edge is as inward', () => {
    expect(stickPush(200, 182.5, FULL, false)).toBe(0);
    expect(stickPush(200, 182, FULL, false)).toBe(0);
    expect(stickPush(200, 166, FULL, false)).toBe(-0.5);
    expect(stickPush(200, 150, FULL, false)).toBe(-1);
  });

  it('GDD-CTL-03 toward the edge the reach is shortened to the glass', () => {
    // A centre 54 from the edge: full speed 50 out, dead zone 18.
    expect(stickPush(54, 4, FULL, false)).toBe(-1);
    expect(stickPush(54, 22, FULL, false)).toBe(-0.4375);
    // 30 from the edge: full 26, dead zone 18 * 26 / 50 = 9.36.
    expect(stickPush(30, 4, FULL, false)).toBe(-1);
    expect(stickPush(30, 0, FULL, false)).toBe(-1);
    expect(stickPush(30, 17, FULL, false)).toBeCloseTo(-0.21875, 9);
    // 28 from the edge: full 24, the least.
    expect(stickPush(28, 4, FULL, false)).toBe(-1);
    // 24 or more from the edge, the edge itself gives full speed: 26 from it (full 24, dead zone 8.64) is full at the edge, 23 from it is not.
    expect(stickPush(26, 0, FULL, false)).toBe(-1);
    expect(stickPush(23, 0, FULL, false)).toBeCloseTo(-0.93490, 5);
    // 10 from the edge: full 24 still, so the edge itself never quite gives full speed.
    expect(stickPush(10, 0, FULL, false)).toBeCloseTo(-0.08854, 5);
    // The inner side keeps 18 and 50.
    expect(stickPush(30, 56, FULL, false)).toBe(0.25);
  });

  it('GDD-CTL-03 mirrored, outward is right and the reach ends at the right glass', () => {
    expect(stickPush(450, 476, FULL, true)).toBe(1);
    expect(stickPush(450, 424, FULL, true)).toBe(-0.25);
    expect(stickPush(200, 250, FULL, true)).toBe(1);
  });

  it('GDD-CTL-03 the edge is the screen\'s own, over a bar', () => {
    const k = WIDE_NOTCH.k;
    // The safe edge is 47 CSS px in from the glass; measured from it e would be 13 and the push -1.
    const a = WIDE_NOTCH.screenLeft + 60 / k;
    expect(stickPush(a, a - 34 / k, WIDE_NOTCH, false)).toBeCloseTo(-0.5, 9);
    const b = WIDE_NOTCH.screenRight - 60 / k;
    expect(stickPush(b, b + 34 / k, WIDE_NOTCH, true)).toBeCloseTo(0.5, 9);
  });

  it('GDD-CTL-03 the centre follows the thumb past 60', () => {
    expect(stickLeash(200, 260, FULL)).toBe(200);
    expect(stickLeash(200, 270, FULL)).toBe(210);
    expect(stickLeash(200, 140, FULL)).toBe(200);
    expect(stickLeash(200, 139, FULL)).toBe(199);
    expect(stickLeash(200, 130, FULL)).toBe(190);
    expect(stickLeash(200, 261, FULL)).toBe(201);
    expect(stickLeash(200, 259.5, FULL)).toBe(200);
    expect(stickLeash(200, 140.5, FULL)).toBe(200);
    expect(stickLeash(200, 230, DOUBLE)).toBe(200);
    expect(stickLeash(200, 240, DOUBLE)).toBe(210);
  });

  it('GDD-CTL-03 a full push the other way is 110 away, whatever the overshoot', () => {
    for (const [to, anchor, back] of [[300, 240, 190], [400, 340, 290]] as const) {
      const there = slide(FULL, 200, to);
      expect(there.anchor).toBe(anchor);
      expect(stickPush(there.anchor, to, FULL, false)).toBe(1);
      let anchorNow = there.anchor;
      let first: number | null = null;
      for (let x = to - 1; x >= to - 200 && first === null; x--) {
        anchorNow = stickLeash(anchorNow, x, FULL);
        if (stickPush(anchorNow, x, FULL, false) === -1) first = x;
      }
      expect(first).toBe(back);
      expect(to - back).toBe(110);
    }
  });

  it('GDD-CTL-03 easing back up to 10 keeps full speed', () => {
    const { anchor } = slide(FULL, 200, 300);
    expect(anchor).toBe(240);
    expect(stickPush(anchor, 290, FULL, false)).toBe(1);
    expect(stickPush(anchor, 289, FULL, false)).toBe(0.96875);
    expect(stickPush(anchor, 280, FULL, false)).toBe(0.6875);
  });

  it('GDD-CTL-03 stickMirrored', () => {
    expect(stickMirrored(track(239.99 - 41))).toBe(false);
    expect(stickMirrored(track(240 - 41))).toBe(true);
  });

  it('GDD-CTL-03 the held drawing\'s height', () => {
    expect(stickHeldY(200, FULL)).toBe(200);
    expect(stickHeldY(150, FULL)).toBe(170);
    expect(stickHeldY(260, FULL)).toBe(230);
    expect(stickHeldY(170, FULL)).toBe(170);
    expect(stickHeldY(230, FULL)).toBe(230);
    expect(stickHeldY(150, DEEP)).toBe(158);
    expect(stickHeldY(260, DEEP)).toBe(218);
  });

  it('GDD-CTL-03 the held drawing stays under Jump\'s top, wherever the finger landed', () => {
    const screens: [string, TouchScreen][] = [['FULL', FULL], ['DEEP', DEEP], ...SCREENS];
    for (const [name, screen] of screens) {
      const jump = layoutTouchButtons(screen).find((b) => b.id === 'jump')!;
      const half = Math.max(TOUCH_STICK.ringD, TOUCH_STICK.chevron.h) / 2 / screen.k;
      for (let downY = 0; downY <= 270; downY++) {
        expect(stickHeldY(downY, screen) - half, `${name} ${downY}`).toBeGreaterThan(jump.y);
      }
    }
  });
});
