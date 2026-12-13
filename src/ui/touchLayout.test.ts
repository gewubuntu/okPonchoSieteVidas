import { describe, expect, it } from 'vitest';
import { BASE_HEIGHT, BASE_WIDTH, TOUCH, TOUCH_ROUND } from '../config/tuning';
import { SCREENS, SIXTEEN, TABLET, WIDE, WIDE_NOTCH, legacyTouchButtons, screenOf } from './touchFixtures';
import {
  buttonBand,
  claimFinger,
  heldTrack,
  layoutTouchButtons,
  overlapsBox,
  pagePoint,
  pressedButtons,
  sameScreen,
  touchInput,
  touchScreen,
  touchState,
  type ClaimedFinger,
  type TouchButton,
  type TouchScreen,
} from './touchLayout';

/** CSS px per game px on an 844 x 390 landscape phone: the 480 x 270 canvas is limited by the height, 390 / 270. */
const PHONE = 390 / 270;
const find = (buttons: TouchButton[], id: string) => buttons.find((b) => b.id === id)!;
const centre = (b: TouchButton) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
/** The buttons a finger in the middle of each named button presses. */
const pressIn = (buttons: TouchButton[], ...ids: string[]) => pressedButtons(buttons, ids.map((id) => centre(find(buttons, id))));
/** The whole picture as the screen, no bars and no insets: what the legacy square buttons were laid out on. */
const FULL: TouchScreen = { k: 1, left: 0, right: BASE_WIDTH, top: 0, bottom: BASE_HEIGHT, screenBottom: BASE_HEIGHT };
/** A finger on the move control, now at `x`; it went down at `downX` (the same place unless said). */
const moveAt = (x: number, y = 240, downX = x): ClaimedFinger => ({ claim: 'move', x, y, downX });
/** A finger that claimed `claim`, now at `x`, `y`; it went down where it is. */
const claimed = (claim: ClaimedFinger['claim'], x: number, y: number): ClaimedFinger => ({ claim, x, y, downX: x });
/** The slide stick's analog move on `screen` for move fingers (each `from` where it went down, now `x`), oldest first. */
const stickOn = (screen: TouchScreen, buttons: TouchButton[], ...fingers: { from: number; x: number; y?: number }[]) => touchState(buttons, fingers.map((f) => moveAt(f.x, f.y, f.from)), screen).stick;
/** The same on the whole picture. */
const stickAt = (buttons: TouchButton[], ...fingers: { from: number; x: number; y?: number }[]) => stickOn(FULL, buttons, ...fingers);
const claim = (buttons: TouchButton[], x: number, y: number) => claimFinger(buttons, { x, y });
/** A button's centre height on the page in CSS px, on a phone whose canvas top is 0 (GDD-CTL-03). */
const cssY = (screen: TouchScreen, b: TouchButton) => centre(b).y * screen.k;
const pressedBy = (buttons: TouchButton[], ...fingers: ClaimedFinger[]) => touchState(buttons, fingers, FULL).pressed;

const standardSet = (scale: number, mode: 'buttons' | 'stick', fuego: boolean) => legacyTouchButtons(scale, mode, fuego, 'standard');
const mirroredSet = (scale: number, mode: 'buttons' | 'stick', fuego: boolean) => legacyTouchButtons(scale, mode, fuego, 'mirrored');

const MODES = ['buttons', 'stick'] as const;
const LAYOUTS = ['standard', 'mirrored'] as const;

describe('GDD-CTL-03 the round layout', () => {
  it('GDD-CTL-03 touchScreen turns the safe area into game px edges', () => {
    expect(WIDE.k).toBeCloseTo(1.44444, 5);
    expect(WIDE.left).toBeCloseTo(-52.154, 3);
    expect(WIDE.right).toBeCloseTo(532.154, 3);
    expect(WIDE.top).toBeCloseTo(0, 3);
    expect(WIDE.bottom).toBeCloseTo(270, 3);
    expect(WIDE_NOTCH.left).toBeCloseTo(-19.615, 3);
    expect(WIDE_NOTCH.right).toBeCloseTo(499.615, 3);
    expect(WIDE_NOTCH.bottom).toBeCloseTo(255.462, 3);
    expect([SIXTEEN.left, SIXTEEN.right, SIXTEEN.top, SIXTEEN.bottom]).toEqual([0, 480, 0, 270]);
    expect(SIXTEEN.k).toBeCloseTo(1.33333, 5);
    expect(TABLET.top).toBeCloseTo(-45, 3);
    expect(TABLET.bottom).toBeCloseTo(315, 3);
    expect(TABLET.k).toBeCloseTo(2.13333, 5);
  });

  it('GDD-CTL-03 touchScreen takes the canvas width for the scale and does not round', () => {
    const screen = touchScreen({ left: 11, right: 701, top: 6, bottom: 401 }, { left: 20, right: 620, top: 15, bottom: 353.5, width: 600 }, 410);
    expect(screen.k).toBe(1.25);
    expect([screen.left, screen.right, screen.top, screen.bottom]).toEqual([-7.2, 544.8, -7.2, 308.8]);
  });

  it('GDD-CTL-03 touchScreen reads the viewport\'s bottom', () => {
    // Canvas top 15 and width 600 (k 1.25), viewport bottom 410 CSS px: (410 - 15) / 1.25 = 316 game px, not rounded.
    const screen = touchScreen({ left: 11, right: 701, top: 6, bottom: 401 }, { left: 20, right: 620, top: 15, bottom: 353.5, width: 600 }, 410);
    expect(screen.screenBottom).toBe(316);
    expect(screen.bottom).toBe(308.8);
    expect(WIDE.screenBottom).toBeCloseTo(270, 9);
    expect(WIDE_NOTCH.screenBottom).toBeCloseTo(270, 9);
    expect(WIDE_NOTCH.bottom).toBeCloseTo(255.462, 3);
    expect(TABLET.screenBottom).toBeCloseTo(315, 9);
  });

  it('GDD-CTL-03 the buttons are round, Jump the biggest, each its size in CSS px on any screen', () => {
    const size = { left: 76, right: 76, jump: 92, claw: 70, fuego: 64, pause: 48 };
    for (const [name, screen] of SCREENS) {
      for (const layout of LAYOUTS) {
        for (const mode of MODES) {
          const buttons = layoutTouchButtons(screen, mode, true, layout);
          const label = `${name} ${layout} ${mode}`;
          expect(buttons.map((b) => b.id), label).toEqual(mode === 'stick' ? ['stick', 'claw', 'fuego', 'jump', 'pause'] : ['left', 'right', 'claw', 'fuego', 'jump', 'pause']);
          for (const b of buttons) {
            if (b.id === 'stick') {
              expect(b.shape, label).toBe('pill');
              expect(b.h * screen.k, label).toBeCloseTo(76, 6);
              expect(b.w * screen.k, label).toBeCloseTo(164, 6);
              continue;
            }
            expect(b.shape, `${label} ${b.id}`).toBe(b.id === 'pause' ? 'square' : 'circle');
            expect(b.w * screen.k, `${label} ${b.id}`).toBeCloseTo(size[b.id], 6);
            expect(b.h, `${label} ${b.id}`).toBe(b.w);
          }
        }
      }
    }
  });

  it('GDD-CTL-03 Jump sits at the action side\'s edge, Claw beside it barely higher, Fuego beside Claw', () => {
    const buttons = layoutTouchButtons(WIDE, 'buttons', true);
    const [jump, claw, fuego] = [find(buttons, 'jump'), find(buttons, 'claw'), find(buttons, 'fuego')];
    expect(centre(jump).x).toBeCloseTo(487.85, 2);
    expect(centre(jump).y).toBeCloseTo(218.77, 2);
    expect(centre(claw).x).toBeCloseTo(423.46, 2);
    expect(centre(claw).y).toBeCloseTo(213.23, 2);
    expect(centre(fuego).x).toBeCloseTo(368.77, 2);
    expect(centre(fuego).y).toBeCloseTo(211.85, 2);
    // The gaps the design means, in CSS px between the circles' edges along the row.
    expect((WIDE.right - (jump.x + jump.w)) * WIDE.k).toBeCloseTo(18, 6);
    expect((jump.x - (claw.x + claw.w)) * WIDE.k).toBeCloseTo(12, 6);
    expect((claw.x - (fuego.x + fuego.w)) * WIDE.k).toBeCloseTo(12, 6);
    // Left and right too: the move pair is 20 from its edge and 12 apart.
    const [left, right] = [find(buttons, 'left'), find(buttons, 'right')];
    expect((left.x - WIDE.left) * WIDE.k).toBeCloseTo(20, 6);
    expect((right.x - (left.x + left.w)) * WIDE.k).toBeCloseTo(12, 6);
  });

  it('GDD-CTL-03 without Fuego there is no Fuego button, and the numbers are the tuning ones', () => {
    expect(layoutTouchButtons(WIDE).some((b) => b.id === 'fuego')).toBe(false);
    expect(TOUCH_ROUND).toEqual({
      rowAbove: 74,
      left: { d: 76, from: 58 },
      right: { d: 76, from: 146 },
      jump: { d: 92, from: 64 },
      claw: { d: 70, from: 157, up: 8 },
      fuego: { d: 64, from: 236, up: 10 },
      pause: { size: 48, side: 12, top: 10 },
      ruleTall: 360,
    });
  });

  it('GDD-CTL-03 the move buttons sit at the move side\'s edge, Left left of Right', () => {
    const std = layoutTouchButtons(WIDE);
    expect(centre(find(std, 'left')).x).toBeCloseTo(-12.0, 2);
    expect(centre(find(std, 'right')).x).toBeCloseTo(48.92, 2);
    expect(centre(find(std, 'left')).y).toBeCloseTo(218.77, 2);
    expect(centre(find(std, 'right')).y).toBeCloseTo(218.77, 2);
    const mir = layoutTouchButtons(WIDE, 'buttons', false, 'mirrored');
    expect(centre(find(mir, 'right')).x).toBeCloseTo(492.0, 2);
    expect(centre(find(mir, 'left')).x).toBeCloseTo(431.08, 2);
    expect(centre(find(mir, 'left')).y).toBeCloseTo(218.77, 2);
    for (const [name, screen] of SCREENS) {
      for (const layout of LAYOUTS) {
        const buttons = layoutTouchButtons(screen, 'buttons', false, layout);
        expect(find(buttons, 'left').x, `${name} ${layout}`).toBeLessThan(find(buttons, 'right').x); // L-056
      }
    }
  });

  it('GDD-CTL-03 mirrored puts Jump, Claw and Fuego at the left edge, in the same order outward', () => {
    const mir = layoutTouchButtons(WIDE, 'buttons', true, 'mirrored');
    const [jump, claw, fuego] = [find(mir, 'jump'), find(mir, 'claw'), find(mir, 'fuego')];
    expect(centre(jump).x).toBeCloseTo(-52.154 + 44.308, 2);
    expect(centre(claw).x).toBeCloseTo(-52.154 + 108.692, 2);
    expect(centre(fuego).x).toBeCloseTo(-52.154 + 163.385, 2);
    expect(centre(jump).y).toBeCloseTo(218.77, 2);
    expect(centre(claw).y).toBeCloseTo(213.23, 2);
    expect(centre(fuego).y).toBeCloseTo(211.85, 2);
  });

  it('GDD-CTL-03 the stick is one pill across the two move buttons\' places', () => {
    const rowY = 218.77;
    const std = find(layoutTouchButtons(WIDE, 'stick'), 'stick');
    expect(std.shape).toBe('pill');
    expect(std.x).toBeCloseTo(-38.31, 2);
    expect(std.w).toBeCloseTo(113.54, 2);
    expect(std.y).toBeCloseTo(rowY - 26.31, 2);
    expect(std.h).toBeCloseTo(52.62, 2);
    const mir = find(layoutTouchButtons(WIDE, 'stick', false, 'mirrored'), 'stick');
    expect(mir.x + mir.w).toBeCloseTo(532.154 - 13.846, 2); // 518.31
    expect(mir.w).toBeCloseTo(113.54, 2);
    expect(mir.y).toBeCloseTo(std.y, 6);
    // The pill spans the outer edges of the two circles it replaces.
    const buttons = layoutTouchButtons(WIDE);
    expect(std.x).toBeCloseTo(find(buttons, 'left').x, 6);
    expect(std.x + std.w).toBeCloseTo(find(buttons, 'right').x + find(buttons, 'right').w, 6);
  });

  it('GDD-CTL-03 the pause button is a 48 px square at the screen\'s top-right corner, in both layouts', () => {
    for (const layout of LAYOUTS) {
      const wide = find(layoutTouchButtons(WIDE, 'buttons', false, layout), 'pause');
      expect([wide.x, wide.y, wide.w]).toEqual([expect.closeTo(490.62, 2), expect.closeTo(6.92, 2), expect.closeTo(33.23, 2)]);
      expect(wide.h).toBe(wide.w);
      expect(find(layoutTouchButtons(WIDE_NOTCH, 'buttons', false, layout), 'pause').x).toBeCloseTo(458.08, 2);
      const sixteen = find(layoutTouchButtons(SIXTEEN, 'buttons', false, layout), 'pause');
      expect([sixteen.x, sixteen.y, sixteen.w]).toEqual([expect.closeTo(435, 6), expect.closeTo(7.5, 6), expect.closeTo(36, 6)]);
      // On a screen with a bar above the picture the button is 10 CSS px under the safe area's top edge: -45 + 10 / 2.13333.
      expect(find(layoutTouchButtons(TABLET, 'buttons', false, layout), 'pause').y).toBeCloseTo(-40.3125, 4);
    }
  });

  it('GDD-CTL-03 the safe area moves every button in', () => {
    const buttons = layoutTouchButtons(WIDE_NOTCH);
    expect(centre(find(buttons, 'jump')).x).toBeCloseTo(455.31, 2);
    expect(centre(find(buttons, 'jump')).y).toBeCloseTo(218.77, 2); // the bottom inset does not lift the row (below)
    expect(centre(find(buttons, 'left')).x).toBeCloseTo(20.54, 2);
  });

  // GDD-CTL-03, the user's "Ignore the inset" (2026-12-12): the row's centre line is 74 CSS px above the screen's bottom edge; it rises only as
  // far as keeps Jump's circle (radius 46) inside the safe area. CSS y is game y times k (the canvas top is 0 on these phones).

  it('GDD-CTL-03 the bottom row stays 74 CSS px above the screen\'s bottom edge with the landscape iPhone\'s 21 px bottom inset', () => {
    const buttons = layoutTouchButtons(WIDE_NOTCH, 'buttons', true);
    expect(cssY(WIDE_NOTCH, find(buttons, 'jump'))).toBeCloseTo(316, 9);
    expect(cssY(WIDE_NOTCH, find(buttons, 'left'))).toBeCloseTo(316, 9);
    expect(cssY(WIDE_NOTCH, find(buttons, 'right'))).toBeCloseTo(316, 9);
    expect(cssY(WIDE_NOTCH, find(buttons, 'claw'))).toBeCloseTo(308, 9);
    expect(cssY(WIDE_NOTCH, find(buttons, 'fuego'))).toBeCloseTo(306, 9);
    // Jump's bottom edge, 316 + 46 = 362, is 7 CSS px above the safe area's bottom (390 - 21 = 369).
    const jump = find(buttons, 'jump');
    expect((jump.y + jump.h) * WIDE_NOTCH.k).toBeCloseTo(362, 9);
    expect(WIDE_NOTCH.bottom * WIDE_NOTCH.k).toBeCloseTo(369, 9);
  });

  it('GDD-CTL-03 a bottom inset deeper than 28 CSS px raises the row so Jump\'s circle stays inside the safe area', () => {
    const screen = screenOf(844, 390, { bottom: 40 });
    const buttons = layoutTouchButtons(screen, 'buttons', true);
    // The safe bottom is 390 - 40 = 350; Jump's centre is 46 above it.
    expect(cssY(screen, find(buttons, 'jump'))).toBeCloseTo(304, 9);
    const jump = find(buttons, 'jump');
    expect((jump.y + jump.h) * screen.k).toBeCloseTo(350, 9);
    expect(cssY(screen, find(buttons, 'left'))).toBeCloseTo(304, 9);
    expect(cssY(screen, find(buttons, 'right'))).toBeCloseTo(304, 9);
    expect(cssY(screen, find(buttons, 'claw'))).toBeCloseTo(296, 9);
  });

  it('GDD-CTL-03 at a 28 CSS px bottom inset the two rules meet', () => {
    const meet = screenOf(844, 390, { bottom: 28 });
    expect(cssY(meet, find(layoutTouchButtons(meet), 'jump'))).toBeCloseTo(316, 9);
    const deeper = screenOf(844, 390, { bottom: 28.5 });
    expect(cssY(deeper, find(layoutTouchButtons(deeper), 'jump'))).toBeCloseTo(315.5, 9);
  });

  it('GDD-CTL-03 the same in the mirrored layout and with the stick', () => {
    for (const layout of LAYOUTS) {
      for (const mode of MODES) {
        const buttons = layoutTouchButtons(WIDE_NOTCH, mode, true, layout);
        const label = `${layout} ${mode}`;
        expect(cssY(WIDE_NOTCH, find(buttons, 'jump')), label).toBeCloseTo(316, 9);
        expect(cssY(WIDE_NOTCH, find(buttons, 'claw')), label).toBeCloseTo(308, 9);
        expect(cssY(WIDE_NOTCH, find(buttons, 'fuego')), label).toBeCloseTo(306, 9);
        if (mode === 'stick') expect(cssY(WIDE_NOTCH, find(buttons, 'stick')), label).toBeCloseTo(316, 9);
        else {
          expect(cssY(WIDE_NOTCH, find(buttons, 'left')), label).toBeCloseTo(316, 9);
          expect(cssY(WIDE_NOTCH, find(buttons, 'right')), label).toBeCloseTo(316, 9);
        }
      }
    }
  });

  it('GDD-CTL-03 on a screen with bars above and below, the bottom row sits on the lower bar', () => {
    const rowY = centre(find(layoutTouchButtons(TABLET), 'jump')).y;
    expect(rowY).toBeCloseTo(280.31, 2);
    expect(rowY).toBeGreaterThan(BASE_HEIGHT);
  });

  it('GDD-CTL-03 every button is at least 48 CSS px', () => {
    for (const [name, screen] of SCREENS) {
      for (const layout of LAYOUTS) {
        for (const mode of MODES) {
          for (const b of layoutTouchButtons(screen, mode, true, layout)) {
            expect(b.w * screen.k, `${name} ${layout} ${mode} ${b.id}`).toBeGreaterThanOrEqual(TOUCH.minCssPx - 1e-9);
            expect(b.h * screen.k, `${name} ${layout} ${mode} ${b.id}`).toBeGreaterThanOrEqual(TOUCH.minCssPx - 1e-9);
          }
        }
      }
    }
  });

  it('GDD-CTL-03 the pause button is no game input', () => {
    expect(touchInput(pressIn(layoutTouchButtons(WIDE), 'pause'))).toEqual({ move: 0, jumpHeld: false, claw: false, fuego: false, left: false, right: false });
  });
});

describe('GDD-CTL-03 sameScreen', () => {
  const a: TouchScreen = { k: 1.5, left: -10, right: 490, top: 1, bottom: 260, screenBottom: 270 };
  it('GDD-CTL-03 sameScreen is true for equal screens', () => {
    expect(sameScreen(a, { ...a })).toBe(true);
  });
  it('GDD-CTL-03 sameScreen sees a change of its k', () => {
    expect(sameScreen(a, { ...a, k: 1.6 })).toBe(false);
  });
  it('GDD-CTL-03 sameScreen sees a change of its left edge', () => {
    expect(sameScreen(a, { ...a, left: -11 })).toBe(false);
  });
  it('GDD-CTL-03 sameScreen sees a change of its right edge', () => {
    expect(sameScreen(a, { ...a, right: 491 })).toBe(false);
  });
  it('GDD-CTL-03 sameScreen sees a change of its top edge', () => {
    expect(sameScreen(a, { ...a, top: 2 })).toBe(false);
  });
  it('GDD-CTL-03 sameScreen sees a change of its bottom edge', () => {
    expect(sameScreen(a, { ...a, bottom: 261 })).toBe(false);
  });
  it('GDD-CTL-03 sameScreen sees a change of the screen\'s bottom edge alone', () => {
    expect(sameScreen(a, { ...a, screenBottom: 271 })).toBe(false);
  });
});

/** A hand-built round button, `d` wide with its top-left corner at x, y. */
const disc = (id: TouchButton['id'], x: number, y: number, d: number): TouchButton => ({ id, x, y, w: d, h: d, shape: 'circle' });

describe('GDD-CTL-03 touch zones on the round buttons', () => {
  const W = layoutTouchButtons(WIDE);
  const W_FUEGO = layoutTouchButtons(WIDE, 'buttons', true);
  const W_STICK = layoutTouchButtons(WIDE, 'stick');
  const W_MIRRORED = layoutTouchButtons(WIDE, 'buttons', false, 'mirrored');

  it('GDD-CTL-03 a finger on a circle presses it, one just outside its circle but inside its box does not by the shape step', () => {
    const jump = find(W, 'jump');
    expect(claim(W, centre(jump).x, centre(jump).y)).toBe('jump');
    expect(pressedBy(W, claimed(claim(W, centre(jump).x, centre(jump).y), 0, 0))).toEqual(new Set(['jump']));
    // Jump's box corner, outside the circle: the claim falls to the nearest rule and is still Jump (12.4 away against Claw's 17.6).
    expect(claim(W, 456.5, 187.5)).toBe('jump');
    expect([...pressedButtons(W, [{ x: 456.5, y: 187.5 }])]).toEqual([]);
    expect([...pressedButtons(W, [centre(jump)])]).toEqual(['jump']);
    // The pause button's own corner is in: it is a square.
    const pause = find(W, 'pause');
    expect([...pressedButtons(W, [{ x: pause.x, y: pause.y }])]).toEqual(['pause']);
    expect([...pressedButtons(W, [{ x: pause.x + pause.w - 0.01, y: pause.y + pause.h - 0.01 }])]).toEqual(['pause']);
    expect([...pressedButtons(W, [{ x: pause.x + pause.w, y: pause.y }])]).toEqual([]);
    expect([...pressedButtons(W, [{ x: pause.x, y: pause.y + pause.h }])]).toEqual([]);
    expect([...pressedButtons(W, [{ x: pause.x - 0.01, y: pause.y }])]).toEqual([]);
    expect([...pressedButtons(W, [{ x: pause.x, y: pause.y - 0.01 }])]).toEqual([]);
    expect(claim(W, pause.x + 1, pause.y + 1)).toBe('pause');
  });

  it('GDD-CTL-03 a circle holds the points below its radius from its centre and no others', () => {
    const buttons = [disc('jump', 0, 0, 20)]; // centre (10, 10), radius 10
    expect([...pressedButtons(buttons, [{ x: 19.9, y: 10 }])]).toEqual(['jump']);
    expect([...pressedButtons(buttons, [{ x: 20, y: 10 }])]).toEqual([]);
    expect([...pressedButtons(buttons, [{ x: 10, y: 0.1 }])]).toEqual(['jump']);
    expect([...pressedButtons(buttons, [{ x: 10, y: 0 }])]).toEqual([]);
    expect([...pressedButtons(buttons, [{ x: 0.5, y: 0.5 }])]).toEqual([]); // the box's corner
  });

  it('GDD-CTL-03 a pill holds the points below half its height from its centre segment', () => {
    const pill: TouchButton = { id: 'stick', x: 0, y: 0, w: 100, h: 20, shape: 'pill' };
    const inPill = (x: number, y: number) => claimFinger([pill], { x, y }) === 'move';
    // Hit-tested by claimFinger (a stick is not a press): the pill's centre segment runs from (10, 10) to (90, 10), radius 10.
    expect(inPill(50, 0.1)).toBe(true);
    expect(inPill(50, 19.9)).toBe(true);
    expect(inPill(50, 20)).toBe(false);
    expect(inPill(99.9, 10)).toBe(true);
    expect(inPill(100, 10)).toBe(false);
    expect(inPill(0.1, 10)).toBe(true);
    expect(inPill(1, 3)).toBe(false); // the box's corner, outside the rounded end
    expect(inPill(99, 17)).toBe(false);
    expect(inPill(95, 16)).toBe(true); // 5 right of the segment's end, 6 below it: 7.8
  });

  it('GDD-CTL-03 the nearest action button is by the distance to its circle, not its box', () => {
    // At (452, 150) the boxes give Jump (37.1 against Claw's 39.2) and the circles Claw (45.14 against Jump's 45.70).
    expect(claim(W, 452, 150)).toBe('claw');
  });

  it('GDD-CTL-03 the nearest action button is by the distance to its circle\'s edge, not its centre', () => {
    // At (455, 218.77) Claw's centre is nearer (31.5 against 32.8) but Jump's edge is (1.0 against 7.3): Jump is bigger.
    expect(claim(W, 455, 218.77)).toBe('jump');
  });

  it('GDD-CTL-03 Jump wins a tie with Claw, and Claw a tie with Fuego, by the circle distance', () => {
    const move = [{ id: 'left' as const, x: 0, y: 200, w: 20, h: 20, shape: 'circle' as const }, { id: 'right' as const, x: 30, y: 200, w: 20, h: 20, shape: 'circle' as const }];
    // 100 x 100 apart: a finger at (300, 150) is the same distance from the first two and the last two (the middle one is between).
    const jc = [...move, disc('jump', 260, 200, 20), disc('claw', 320, 200, 20)];
    expect(claim(jc, 300, 150)).toBe('jump');
    const cf = [...move, disc('claw', 260, 200, 20), disc('fuego', 320, 200, 20)];
    expect(claim(cf, 300, 150)).toBe('claw');
    // A step towards the later one and it wins.
    expect(claim(jc, 301, 150)).toBe('claw');
    expect(claim(cf, 301, 150)).toBe('fuego');
  });

  it('GDD-CTL-03 Fuego is nearest only while it is shown', () => {
    const f = centre(find(W_FUEGO, 'fuego'));
    expect(claim(W_FUEGO, f.x, 110)).toBe('fuego'); // above it, on the action side, below the top line
    expect(claim(W, f.x, 110)).not.toBe('fuego');
  });

  it('GDD-CTL-03 a finger on the move side claims the move control, the line at x 240', () => {
    expect(claim(W, 239.9, 200)).toBe('move');
    expect(claim(W, 240, 200)).toBe('claw');
    expect(claim(W_MIRRORED, 240, 200)).toBe('move');
    expect(claim(W_MIRRORED, 239.9, 200)).toBe('claw');
  });

  it('GDD-CTL-03 above the zones\' top line nothing', () => {
    expect(claim(W, 300, 89.9)).toBe('none');
    expect(claim(W, 300, 90)).not.toBe('none');
    expect(claim(W, 300, 90)).toBe('claw');
    expect(claim(W, 100, 89.9)).toBe('none');
    expect(claim(W, 100, 90)).toBe('move');
  });

  it('GDD-CTL-03 on a bar the zones still count', () => {
    expect(claim(W, -40, 230)).toBe('move');
    expect(claim(W, 520, 230)).toBe('jump');
    expect(claim(W, 520, 300)).toBe('jump'); // below the picture, on the right bar
  });

  it('GDD-CTL-03 the pill presses the move control, the stick steers from where the finger landed', () => {
    const pill = find(W_STICK, 'stick');
    const mid = centre(pill);
    expect(claim(W_STICK, mid.x, mid.y)).toBe('move');
    const half = pill.w / 2;
    const from = 200; // inside the picture, clear of both ends of the track's travel
    const at = (dx: number) => ({ from, x: from + dx, y: mid.y });
    expect(stickOn(WIDE, W_STICK, at(0))).toBe(0);
    expect(stickOn(WIDE, W_STICK, at(half))).toBeCloseTo(1, 10);
    expect(stickOn(WIDE, W_STICK, at(-half))).toBeCloseTo(-1, 10);
    expect(stickOn(WIDE, W_STICK, at(0.1 * half))).toBe(0); // inside the dead zone
    expect(stickOn(WIDE, W_STICK, at(0.6 * half))).toBeCloseTo(0.5, 10);
    expect(stickOn(WIDE, W_STICK, at(2 * half))).toBe(1); // past the end
    expect([...pressedButtons(W_STICK, [mid])]).toEqual([]); // the stick is read by touchState, not as a press
  });

  it('GDD-CTL-03 Left and Right split midway between the two circles', () => {
    const [left, right] = [find(W, 'left'), find(W, 'right')];
    const line = (left.x + left.w + right.x) / 2;
    expect(line).toBeCloseTo(18.46, 2);
    expect(pressedBy(W, moveAt(line - 0.06))).toEqual(new Set(['left']));
    expect(pressedBy(W, moveAt(line))).toEqual(new Set(['right']));
    const mir = layoutTouchButtons(WIDE, 'buttons', false, 'mirrored');
    const mline = (find(mir, 'left').x + find(mir, 'left').w + find(mir, 'right').x) / 2;
    expect(pressedBy(mir, moveAt(mline - 0.01))).toEqual(new Set(['left']));
    expect(pressedBy(mir, moveAt(mline))).toEqual(new Set(['right']));
  });

  it('GDD-CTL-03 a finger keeps its claim wherever it slides, and the claims press the buttons', () => {
    expect(pressedBy(W, claimed('jump', 100, 20))).toEqual(new Set(['jump']));
    expect(pressedBy(W_FUEGO, claimed('fuego', 0, 0))).toEqual(new Set(['fuego']));
    expect(pressedBy(W, claimed('fuego', 0, 0))).toEqual(new Set([]));
    expect(pressedBy(W, moveAt(-30))).toEqual(new Set(['left']));
    expect(pressedBy(W, moveAt(470))).toEqual(new Set(['right']));
  });
});

/** What the fingers press and steer on `screen`, as `touchState` says. */
const state = (buttons: TouchButton[], screen: TouchScreen, ...fingers: ClaimedFinger[]) => touchState(buttons, fingers, screen);
/** A move finger that went down at `downX` and is now at `x`. */
const slid = (downX: number, x = downX) => moveAt(x, 240, downX);
/** A stick track 100 wide with its left end at `x`. */
const pill = (x: number): TouchButton => ({ id: 'stick', shape: 'pill', x, y: 200, w: 100, h: 40 });
/** The held track's centre for a landing at 450 with the pill's left end at `x`. */
const centreFor450 = (x: number) => heldTrack(pill(x), FULL, 450).x + 50;
const slidFrom150 = (x: number) => state(layoutTouchButtons(SIXTEEN, 'stick'), SIXTEEN, slid(150, x)).stick;

describe('GDD-CTL-03 the slide stick under the thumb', () => {
  // SIXTEEN is 640 x 360 with no bars: 0.75 game px per CSS px, the safe area 0..480. The standard track is
  // near = 58 * 0.75 = 43.5 and far = 146 * 0.75 = 109.5 apart by 66, grown by Left's d = 76 * 0.75 = 57: x = 43.5 - 28.5 = 15, w = 123, centre 76.5.
  // Mirrored it ends 15 from the right edge: x 342, centre 403.5.
  const standard = layoutTouchButtons(SIXTEEN, 'stick');
  const mirrored = layoutTouchButtons(SIXTEEN, 'stick', false, 'mirrored');
  const rest = find(standard, 'stick');
  const restMirrored = find(mirrored, 'stick');
  const HALF = 61.5;

  it('the layout the figures below rest on', () => {
    expect([rest.x, rest.w]).toEqual([expect.closeTo(15, 6), expect.closeTo(123, 6)]);
    expect([restMirrored.x, restMirrored.w]).toEqual([expect.closeTo(342, 6), expect.closeTo(123, 6)]);
  });

  it("GDD-CTL-03 the track is held under the thumb's landing", () => {
    const { track, stick } = state(standard, SIXTEEN, slid(150));
    expect(track!.x).toBeCloseTo(150 - HALF, 6); // 88.5
    expect({ ...track!, x: 0 }).toEqual({ ...rest, x: 0 }); // its row, its width and its height are the laid-out ones
    expect(stick).toBe(0);
  });

  it('GDD-CTL-03 it steers from the landing with the dead zone and full speed at the half-track', () => {
    expect(slidFrom150(150 + 0.2 * HALF)).toBeCloseTo(0, 10); // 162.3, the dead zone's edge
    expect(slidFrom150(150 + 0.2 * HALF - 0.5)).toBe(0);
    expect(slidFrom150(150 + 0.6 * HALF)).toBeCloseTo(0.5, 10); // 186.9: (0.6 - 0.2) / 0.8
    expect(slidFrom150(150 - HALF)).toBeCloseTo(-1, 10); // 88.5
    expect(slidFrom150(150 + 2 * HALF)).toBe(1); // 273, past the edge
  });

  it("GDD-CTL-03 the pill's outer end stops at the safe area's edge", () => {
    // lo = 0 + 61.5: a landing nearer the edge than that holds the track against it.
    const near = state(standard, SIXTEEN, slid(40));
    expect(near.track!.x).toBeCloseTo(0, 6); // centre 61.5
    expect(near.stick).toBeCloseTo(-0.187, 3); // 40 is 21.5 left of 61.5: d -0.3496, (0.3496 - 0.2) / 0.8
    expect(state(standard, SIXTEEN, slid(0)).stick).toBe(-1); // at the edge itself: a half-track left of the held centre, full speed
    // Within 0.8 of the half-track from the edge (49.2) it runs at once; between that and the half-track it stands until it slides.
    expect(state(standard, SIXTEEN, slid(0.8 * HALF - 0.5)).stick).toBeLessThan(0);
    expect(state(standard, SIXTEEN, slid(0.8 * HALF)).stick).toBeCloseTo(0, 10);
    expect(state(standard, SIXTEEN, slid(60)).stick).toBe(0);
    expect(state(standard, SIXTEEN, slid(61.5)).track!.x).toBeCloseTo(0, 6);
    expect(state(standard, SIXTEEN, slid(62.5)).track!.x).toBeCloseTo(1, 6);
  });

  it('GDD-CTL-03 mirrored, it stops at the right edge', () => {
    // hi = 480 - 61.5 = 418.5
    const far = state(mirrored, SIXTEEN, slid(450));
    expect(far.track!.x).toBeCloseTo(357, 6); // centre 418.5
    expect(far.stick).toBeCloseTo(0.39, 3); // 450 is 31.5 right of 418.5: d 0.5122, (0.5122 - 0.2) / 0.8
    expect(state(mirrored, SIXTEEN, slid(418.5)).track!.x).toBeCloseTo(357, 6);
    expect(state(mirrored, SIXTEEN, slid(417.5)).track!.x).toBeCloseTo(356, 6);
  });

  it('GDD-CTL-03 there is no clamp on the inner side', () => {
    // A thumb landing near the picture's middle holds the track across it: the pill reaches 300.5 past the middle, 240.
    expect(state(standard, SIXTEEN, slid(239)).track!.x).toBeCloseTo(239 - HALF, 6);
    expect(state(mirrored, SIXTEEN, slid(241)).track!.x).toBeCloseTo(241 - HALF, 6);
  });

  it("GDD-CTL-03 a narrow phone's bar holds the track's outer end at the safe area's edge", () => {
    // On WIDE the safe area starts on the bar, below 0: a landing on the bar's outer edge holds the pill against it.
    const track = find(layoutTouchButtons(WIDE, 'stick'), 'stick');
    expect(WIDE.left).toBeLessThan(0);
    const lo = WIDE.left + track.w / 2;
    const held = state(layoutTouchButtons(WIDE, 'stick'), WIDE, slid(WIDE.left));
    expect(held.track!.x).toBeCloseTo(WIDE.left, 6);
    expect(held.track!.x + held.track!.w / 2).toBeCloseTo(lo, 6);
    expect(held.stick).toBeCloseTo(-1, 6);
  });

  it('GDD-CTL-03 the first move finger holds the track; a second does not move it', () => {
    const first = slid(150);
    const second = slid(60);
    const a = state(standard, SIXTEEN, first, second);
    expect(a.track!.x + a.track!.w / 2).toBeCloseTo(150, 6);
    expect(a.stick).toBe(0);
    const b = state(standard, SIXTEEN, second, first);
    expect(b.track!.x + b.track!.w / 2).toBeCloseTo(HALF, 6); // 60 clamped to 61.5
    expect(b.stick).toBe(0); // 1.5 left of 61.5: d -0.024, inside the dead zone
  });

  it('GDD-CTL-03 with no move finger the track is at rest', () => {
    const idle = state(standard, SIXTEEN, claimed('jump', 440, 240));
    expect(idle.track).toEqual(rest);
    expect(idle.stick).toBe(0);
    expect(state(standard, SIXTEEN).track).toEqual(rest);
    expect(state(mirrored, SIXTEEN, claimed('claw', 20, 240)).track).toEqual(restMirrored);
    // In the arrow buttons mode there is no stick, so no track.
    expect(state(layoutTouchButtons(SIXTEEN), SIXTEEN, slid(150)).track).toBeNull();
    expect(state(layoutTouchButtons(SIXTEEN), SIXTEEN).track).toBeNull();
  });

  it("GDD-CTL-03 a track is mirrored when its centre is at the picture's middle or beyond", () => {
    // A pill 100 wide at 190, 189 and 191: centres 240, 239 and 241. Landing at 450 holds a mirrored one's centre at 480 - 50 = 430,
    // and a standard one's at 450 (its outer end, on the left, is nowhere near the edge).
    expect(centreFor450(190)).toBeCloseTo(430, 6);
    expect(centreFor450(191)).toBeCloseTo(430, 6);
    expect(centreFor450(189)).toBeCloseTo(450, 6);
  });

  it('GDD-CTL-03 heldTrack keeps y, w and h', () => {
    for (const [name, screen] of SCREENS) {
      for (const layout of LAYOUTS) {
        const track = find(layoutTouchButtons(screen, 'stick', false, layout), 'stick');
        // Slid 30 game px towards the inner side, which no clamp reaches.
        const shift = layout === 'standard' ? 30 : -30;
        const held = heldTrack(track, screen, track.x + track.w / 2 + shift);
        const label = `${name} ${layout}`;
        expect([held.id, held.shape, held.y, held.w, held.h], label).toEqual([track.id, track.shape, track.y, track.w, track.h]);
        expect(held.x, label).toBeCloseTo(track.x + shift, 6);
      }
    }
  });
});

describe('GDD-ENM-04 buttonBand, the band the level validator keeps the carts in', () => {
  it('GDD-ENM-04 the band is y 43.5 to 180', () => {
    // 360 CSS px tall: c = 270 / 360 = 0.75 game px per CSS px. The row's centre line is 270 - 74 * 0.75 = 214.5, Jump's top 214.5 - 46 * 0.75 =
    // 180; the pause button is 10 * 0.75 = 7.5 down and 48 * 0.75 = 36 tall, so its bottom is 43.5.
    expect(buttonBand()).toEqual({ top: 43.5, bottom: 180 });
  });

  it('GDD-ENM-04 no round button reaches into the band on any screen it covers', () => {
    // Picture heights from 360 CSS px up; side bars of 0, 40 and 200 each side, and bars above and below (a 4:3 and a 3:2 screen, at least 640 wide);
    // side insets of 0, 47 and 59, bottom insets of 0, 21 and 28 (no top inset). Every layout and mode, Fuego on.
    const { top, bottom } = buttonBand();
    let screens = 0;
    for (const h of [360, 375, 390, 414, 430, 540, 768, 1080]) {
      const wide = (h * 16) / 9;
      for (const w of [wide, wide + 80, wide + 400, Math.max(640, (h * 4) / 3), Math.max(640, (h * 3) / 2)]) {
        for (const side of [0, 47, 59]) {
          for (const under of [0, 21, 28]) {
            const screen = screenOf(w, h, { left: side, right: side, bottom: under });
            screens++;
            for (const mode of MODES) {
              for (const layout of LAYOUTS) {
                for (const b of layoutTouchButtons(screen, mode, true, layout)) {
                  const name = `${w} x ${h}, side ${side}, bottom ${under}, ${mode} ${layout} ${b.id}`;
                  if (b.id === 'pause') expect(b.y + b.h, name).toBeLessThanOrEqual(top + 1e-9);
                  else expect(b.y, name).toBeGreaterThanOrEqual(bottom - 1e-9);
                }
              }
            }
          }
        }
      }
    }
    expect(screens).toBe(8 * 5 * 3 * 3);
  });

  it("GDD-ENM-04 the band's edges: a 640 x 360 screen meets it, a deeper bottom inset or a shorter picture breaks it", () => {
    const edge = layoutTouchButtons(screenOf(640, 360), 'buttons', true);
    expect(find(edge, 'jump').y).toBeCloseTo(180, 9);
    expect(find(edge, 'pause').y + find(edge, 'pause').h).toBeCloseTo(43.5, 9);
    // A bottom inset of 29 CSS px raises the row by 1 CSS px (the inset is 1 over 28), 0.75 game px: Jump's top is at 179.25.
    expect(find(layoutTouchButtons(screenOf(640, 360, { bottom: 29 }), 'buttons', true), 'jump').y).toBeCloseTo(179.25, 9);
    // A picture 342 CSS px tall (608 wide): c = 270 / 342, the row's centre line at 270 - 74 c, Jump's top at 270 - 120 c = 270 - 94.74 = 175.26.
    expect(find(layoutTouchButtons(screenOf(608, 342), 'buttons', true), 'jump').y).toBeCloseTo(175.2632, 4);
  });
});

const button = (shape: TouchButton['shape'], x: number, y: number, w: number, h: number): TouchButton => ({ id: 'jump', shape, x, y, w, h });
const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

describe('GDD-CTL-03 overlapsBox', () => {
  it('GDD-CTL-03 overlapsBox a circle: sharing an edge is not overlapping, nor is a corner it does not reach', () => {
    const c = button('circle', 0, 0, 20, 20); // centre (10, 10), r 10
    expect(overlapsBox(c, box(20, 0, 5, 20))).toBe(false); // shares the edge x = 20
    expect(overlapsBox(c, box(19.5, 0, 5, 20))).toBe(true);
    expect(overlapsBox(c, box(18, 18, 5, 5))).toBe(false); // from (10, 10) to (18, 18): 11.31 > 10
    expect(overlapsBox(c, box(16, 16, 5, 5))).toBe(true); // 8.49 < 10
    expect(overlapsBox(c, box(8, 8, 4, 4))).toBe(true); // wholly inside
  });

  it('GDD-CTL-03 overlapsBox a pill: its core is the segment from 10 to 50 at y 10, radius 10', () => {
    const p = button('pill', 0, 0, 60, 20);
    expect(overlapsBox(p, box(25, 20, 10, 10))).toBe(false); // shares its bottom line y = 20
    expect(overlapsBox(p, box(25, 19.5, 10, 10))).toBe(true);
    expect(overlapsBox(p, box(58, 16, 4, 4))).toBe(false); // from (50, 10) to (58, 16): 10, not under it
    expect(overlapsBox(p, box(57.9, 16, 4, 4))).toBe(true);
    expect(overlapsBox(p, box(25, 25, 5, 5))).toBe(false); // 5 below its line: clear (a radius of w / 2 = 30 would say true)
  });

  it('GDD-CTL-03 overlapsBox a square: edges and corners shared are not overlapping', () => {
    const s = button('square', 0, 0, 20, 20);
    expect(overlapsBox(s, box(20, 5, 5, 5))).toBe(false); // shares its right edge
    expect(overlapsBox(s, box(19.9, 5, 5, 5))).toBe(true);
    expect(overlapsBox(s, box(20, 20, 5, 5))).toBe(false); // one point
    expect(overlapsBox(s, box(10, 25, 5, 5))).toBe(false); // below it, within its x span
    expect(overlapsBox(s, box(5, 20, 5, 5))).toBe(false); // shares its bottom edge, within its x span
    expect(overlapsBox(s, box(5, 19.9, 5, 5))).toBe(true);
  });
});

/**
 * The square buttons before 0.14.13 (GDD-CTL-03), which the level validator checked until 0.14.16 and the claim, zone and finger tests
 * still use as a fixture: the old layout's tests, as they were, against `legacyTouchButtons`. Its buttons are
 * squares, so `claimFinger` and `pressedButtons` treat them as the boxes they were. The safe-area insets are not an argument of it, so the
 * tests of the insets went with them.
 */
describe('GDD-ENM-04 legacyTouchButtons, the square buttons kept as a fixture', () => {
  it('GDD-ENM-04 every legacy button is a square', () => {
    for (const mode of MODES) for (const layout of LAYOUTS) for (const b of legacyTouchButtons(PHONE, mode, true, layout)) expect(b.shape, `${mode} ${layout} ${b.id}`).toBe('square');
  });

  describe('GDD-CTL-03 touch button layout', () => {
    const buttons = legacyTouchButtons(PHONE);

    it('has a left, a right, a jump and a claw button and the pause button', () => {
      expect(new Set(buttons.map((b) => b.id))).toEqual(new Set(['left', 'right', 'jump', 'claw', 'pause']));
      expect(buttons).toHaveLength(5);
    });

    it('GDD-CTL-03 no mode switch is laid out', () => {
      for (const layout of ['standard', 'mirrored'] as const) {
        for (const fuego of [false, true]) {
          const extra = fuego ? ['fuego'] : [];
          const label = `${layout} fuego ${fuego}`;
          const buttonIds: string[] = legacyTouchButtons(PHONE, 'buttons', fuego, layout).map((b) => b.id);
          const stickIds: string[] = legacyTouchButtons(PHONE, 'stick', fuego, layout).map((b) => b.id);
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
      const tiny = legacyTouchButtons(0.8); // a very small canvas: 384 x 216 CSS px
      for (const b of tiny) expect(b.w * 0.8).toBeGreaterThanOrEqual(TOUCH.minCssPx);
      expect(find(tiny, 'left').w).toBeGreaterThan(find(buttons, 'left').w);
      // and they do not shrink below the design size on a big one
      expect(find(legacyTouchButtons(3), 'left').w).toBe(TOUCH.size);
    });
  });

  describe('GDD-UI-02 the touch pause button', () => {
    it('sits in the top-right corner, 6 px from both edges, 24 px on a big screen', () => {
      const big = find(legacyTouchButtons(3), 'pause');
      expect(big).toEqual({ id: 'pause', shape: 'square', x: BASE_WIDTH - 6 - 24, y: 6, w: 24, h: 24 });
    });

    it('grows to 48 CSS px on a phone, still in the corner', () => {
      const p = find(legacyTouchButtons(PHONE), 'pause');
      expect(p.w * PHONE).toBeGreaterThanOrEqual(48);
      expect((p.w - 1) * PHONE).toBeLessThan(48);
      expect([p.x + p.w, p.y]).toEqual([BASE_WIDTH - 6, 6]);
    });

    it('is there in both modes and in Fuego, and is no game input', () => {
      for (const b of [legacyTouchButtons(PHONE, 'stick'), legacyTouchButtons(PHONE, 'buttons', true)]) expect(b.some((x) => x.id === 'pause')).toBe(true);
      expect(touchInput(pressIn(legacyTouchButtons(PHONE), 'pause'))).toEqual({ move: 0, jumpHeld: false, claw: false, fuego: false, left: false, right: false });
    });
  });

  describe('GDD-CTL-03 touch input', () => {
    const buttons = legacyTouchButtons(PHONE);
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
    const buttons = legacyTouchButtons(PHONE);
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
      const small = legacyTouchButtons(0.5);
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
      expect(legacyTouchButtons(PHONE).some((b) => b.id === 'fuego')).toBe(false);
      expect(legacyTouchButtons(PHONE, 'stick').some((b) => b.id === 'fuego')).toBe(false);
    });
    it('shows above the claw button, in both left-zone modes, a gap away from it', () => {
      for (const mode of ['buttons', 'stick'] as const) {
        const buttons = legacyTouchButtons(PHONE, mode, true);
        const fuego = find(buttons, 'fuego');
        const claw = find(buttons, 'claw');
        expect(fuego.x).toBe(claw.x);
        expect(fuego.y + fuego.h + TOUCH.gap).toBe(claw.y);
      }
    });
    it('a finger on it presses Fuego, together with the others', () => {
      const buttons = legacyTouchButtons(PHONE, 'buttons', true);
      expect(touchInput(pressIn(buttons, 'fuego'))).toEqual({ move: 0, jumpHeld: false, claw: false, fuego: true, left: false, right: false });
      expect(touchInput(pressIn(buttons, 'fuego', 'jump', 'right'))).toEqual({ move: 1, jumpHeld: true, claw: false, fuego: true, left: false, right: true });
    });
    it('is at least 48 CSS px on a small screen and overlaps no other button', () => {
      const buttons = legacyTouchButtons(0.5, 'buttons', true);
      const fuego = find(buttons, 'fuego');
      expect(fuego.w * 0.5).toBeGreaterThanOrEqual(TOUCH.minCssPx);
      for (const other of buttons.filter((b) => b.id !== 'fuego')) {
        const apart = fuego.x + fuego.w <= other.x || other.x + other.w <= fuego.x || fuego.y + fuego.h <= other.y || other.y + other.h <= fuego.y;
        expect(apart).toBe(true);
      }
    });
  });

  describe('GDD-CTL-03 slide stick', () => {
    const stick = legacyTouchButtons(PHONE, 'stick');
    const track = find(stick, 'stick');
    const half = track.w / 2;
    // The finger lands at 200, well inside the picture; the track is held centred there (GDD-CTL-03, user 2026-12-09).
    const from = 200;
    const at = (dx: number, y = track.y + track.h / 2) => ({ from, x: from + dx, y });

    it('swaps the left and right buttons for one track as wide as both, and keeps jump', () => {
      expect(new Set(stick.map((b) => b.id))).toEqual(new Set(['stick', 'jump', 'claw', 'pause']));
      const buttons = legacyTouchButtons(PHONE);
      const [left, right] = [find(buttons, 'left'), find(buttons, 'right')];
      expect([track.x, track.w, track.y]).toEqual([left.x, right.x + right.w - left.x, left.y]);
      for (const b of stick) {
        expect(b.w * PHONE).toBeGreaterThanOrEqual(TOUCH.minCssPx);
        expect(b.h * PHONE).toBeGreaterThanOrEqual(TOUCH.minCssPx);
      }
    });

    it('does nothing with no finger, in the dead zone, or on the landing', () => {
      expect(stickAt(stick)).toBe(0);
      expect(stickAt(stick, at(0))).toBe(0);
      expect(stickAt(stick, at(0.2 * half - 0.01))).toBe(0);
      expect(stickAt(stick, at(-0.2 * half + 0.01))).toBe(0);
    });

    it('ramps up from the 0.2 dead zone to full speed at the half-track, either way', () => {
      expect(stickAt(stick, at(0.6 * half))).toBeCloseTo(0.5, 5); // (0.6 - 0.2) / 0.8
      expect(stickAt(stick, at(-0.6 * half))).toBeCloseTo(-0.5, 5);
      expect(stickAt(stick, at(half))).toBeCloseTo(1, 5);
      expect(stickAt(stick, at(-half))).toBeCloseTo(-1, 5);
    });

    it('stays at full speed when the finger slides past either end of the held track', () => {
      expect(stickAt(stick, at(half + 30))).toBe(1);
      expect(stickAt(stick, { from, x: 0, y: track.y })).toBe(-1);
    });

    it('in button mode there is no stick', () => {
      expect(stickAt(legacyTouchButtons(PHONE), at(half))).toBe(0);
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
            expect(legacyTouchButtons(scale, mode, fuego), `scale ${scale} ${mode} fuego ${fuego}`).toEqual(std);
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

    it('mirrored stick: a move finger steers from where it landed', () => {
      const stick = mirroredSet(1, 'stick', false);
      const track = find(stick, 'stick');
      expect([track.x, track.w]).toEqual([374, 100]); // 480 - 6 - 100, as wide as both buttons (48 + 4 + 48)
      const half = track.w / 2;
      const y = track.y + track.h / 2;
      const from = 300; // the track is held centred there
      expect(stickAt(stick, { from, x: from + half, y })).toBe(1); // half a track right of the landing
      expect(stickAt(stick, { from, x: from - half, y })).toBe(-1);
      expect(stickAt(stick, { from, x: from, y })).toBe(0);
      // GDD: out = (|d| - 0.2) / 0.8 with d the finger's distance from the landing in half-tracks, capped at 1
      expect(stickAt(stick, { from, x: from + 0.6 * half, y })).toBeCloseTo(0.5, 5);
      expect(stickAt(stick, { from, x: from - 0.6 * half, y })).toBeCloseTo(-0.5, 5);
      // Landed at 440, the held centre stops at 430 (the right end at 480): 130 px left of it is 2.6 half-tracks, so full speed to the left.
      expect(stickAt(stick, { from: 440, x: 300, y: 140 })).toBe(-1);
    });

    it('standard stick: a move finger 44 px right of the landing', () => {
      const stick = legacyTouchButtons(1, 'stick');
      expect(stickAt(stick, { from: 200, x: 244, y: 200 })).toBeCloseTo(0.85, 5); // half-track 50: 44 px is 0.88 half-tracks: (0.88 - 0.2) / 0.8 = 0.85
    });
  });

  // GDD-CTL-03 "Touch zones". At 2 CSS px per game px: left 6..46, right 50..90 and claw 374..414 on y 224..264, jump 418..474 on y 208..264,
  // pause 450..474 on y 6..30; Fuego, while shown, 374..414 on y 180..220; the stick's track 6..90.
  const K2 = legacyTouchButtons(2);
  const K2_FUEGO = legacyTouchButtons(2, 'buttons', true);
  const K2_STICK = legacyTouchButtons(2, 'stick');
  const K2_MIRRORED = legacyTouchButtons(2, 'buttons', false, 'mirrored');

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
      expect(pressedBy(K2, claimed(claim(K2, 26, 200), 26, 200))).toEqual(new Set(['left']));
      // Mirrored, the old box was 434..474: (454, 200) is on the move side, from 240 on, and on or right of the line at 432: Right.
      expect(claim(K2_MIRRORED, 454, 200)).toBe('move');
      expect(pressedBy(K2_MIRRORED, claimed(claim(K2_MIRRORED, 454, 200), 454, 200))).toEqual(new Set(['right']));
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
      const big = legacyTouchButtons(0.5, 'buttons', true); // every button 96 px: fuego 278..374 on y 68..164, pause 378..474 on y 6..102
      expect(claim(big, 300, 80)).toBe('fuego');
      expect(claim(big, 400, 95)).toBe('pause');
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
      expect(pressedBy(K2, claimed('jump', 100, 20))).toEqual(new Set(['jump']));
      expect(pressedBy(K2, claimed('claw', 446, 240))).toEqual(new Set(['claw'])); // now on Jump's box
    });

    it('the move control, with the arrow buttons: left of the line is Left, on it or right of it Right', () => {
      // the line: (46 + 50) / 2 = 48
      expect(pressedBy(K2, moveAt(47))).toEqual(new Set(['left']));
      expect(pressedBy(K2, moveAt(48))).toEqual(new Set(['right']));
      expect(pressedBy(K2, moveAt(-30))).toEqual(new Set(['left']));
      expect(pressedBy(K2, moveAt(470))).toEqual(new Set(['right'])); // slid across the whole screen
    });

    it('two move fingers, one each side of the line, cancel out', () => {
      const { pressed } = touchState(K2, [moveAt(20), moveAt(70)], FULL);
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
      const finger = claimed('fuego', 394, 200);
      expect(pressedBy(K2, finger)).toEqual(new Set([]));
      expect(pressedBy(K2_FUEGO, finger)).toEqual(new Set(['fuego']));
    });

    it('a finger that claimed nothing or the pause button is no game input', () => {
      expect(pressedBy(K2, claimed('none', 20, 240))).toEqual(new Set([]));
      const none = { move: 0, jumpHeld: false, claw: false, fuego: false, left: false, right: false };
      const { pressed, stick } = touchState(K2, [claimed('pause', 20, 240)], FULL);
      expect([...pressed]).toEqual(['pause']);
      expect(touchInput(pressed, stick)).toEqual(none);
    });

    it("the slide stick steers by the move finger's distance from where it landed, wherever it is", () => {
      // the track 6..90 is 84 wide: half-track 42; the finger lands at 100 and the track is held centred there
      expect(stickAt(K2_STICK, { from: 100, x: 100 })).toBe(0);
      expect(stickAt(K2_STICK, { from: 100, x: 108 })).toBe(0); // d 0.19, inside the dead zone
      expect(stickAt(K2_STICK, { from: 100, x: 121 })).toBeCloseTo(0.375, 10); // d 0.5: (0.5 - 0.2) / 0.8
      expect(stickAt(K2_STICK, { from: 100, x: 142 })).toBe(1);
      expect(stickAt(K2_STICK, { from: 100, x: -200 })).toBe(-1);
      expect(stickAt(K2_STICK, { from: 100, x: 79 })).toBeCloseTo(-0.375, 10);
      expect(stickAt(K2_STICK, { from: 100, x: 121, y: 20 })).toBeCloseTo(0.375, 10); // its height changes nothing
    });

    it('with two move fingers on the stick the first one steers', () => {
      const first = moveAt(142, 240, 100); // 42 px right of its landing: full speed right
      const second = moveAt(18, 240, 60); // 42 px left of its landing: full speed left
      expect(touchState(K2_STICK, [first, second], FULL).stick).toBe(1);
      expect(touchState(K2_STICK, [second, first], FULL).stick).toBe(-1);
    });

    it('in stick mode a jump finger does not steer, and in button mode there is no stick', () => {
      const jumping = touchState(K2_STICK, [claimed('jump', 90, 240)], FULL);
      expect(jumping.stick).toBe(0);
      expect([...jumping.pressed]).toEqual(['jump']);
      expect(touchState(K2, [moveAt(90)], FULL).stick).toBe(0);
    });

    it('mirrored stick: steers from where the finger landed', () => {
      const mirrored = legacyTouchButtons(2, 'stick', false, 'mirrored'); // the track 390..474: half-track 42
      expect(stickAt(mirrored, { from: 300, x: 300 })).toBe(0);
      expect(stickAt(mirrored, { from: 300, x: 342 })).toBe(1);
      expect(stickAt(mirrored, { from: 300, x: 258 })).toBe(-1);
    });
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
