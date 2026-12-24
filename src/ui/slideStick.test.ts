import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { figures } from '../../scripts/gdd-figures.mjs';
import { TOUCH_STICK } from '../config/tuning';
import { DEMO_STEPS, stickDemo, stickFinger, stickHeldY, stickLeash, stickPush, stickReach, stickShown } from './slideStick';
import { SCREENS, SIXTEEN, WIDE, WIDE_NOTCH, screenOf } from './touchFixtures';
import { layoutTouchButtons, type TouchScreen } from './touchLayout';

/** The whole picture as the screen, no bars and no insets: one game px is one CSS px. */
const FULL: TouchScreen = { k: 1, left: 0, right: 480, top: 0, bottom: 270, screenBottom: 270, screenLeft: 0, screenRight: 480 };
/** The same with one game px 2 CSS px. */
const DOUBLE: TouchScreen = { ...FULL, k: 2 };
/** The picture with a deep bottom inset: the row is lifted 12 px less than at rest, its centre line 184. */
const DEEP: TouchScreen = { ...FULL, bottom: 230 };

/** A push of 0, 1 or -1 exactly, one in between to 6 places. */
function expectPush(push: number, want: number, label: string): void {
  if (Number.isInteger(want)) expect(push, label).toBe(want);
  else expect(push, label).toBeCloseTo(want, 6);
}

/** A finger that goes down at `from` and slides to `to` one game px at a time, the centre and the push following it; both where it is then. */
function slide(screen: TouchScreen, from: number, to: number): { anchor: number; push: number } {
  let anchor = from;
  let push = 0;
  const step = to >= from ? 1 : -1;
  for (let x = from; x !== to; ) {
    x += step;
    anchor = stickLeash(anchor, x, screen);
    push = stickPush(anchor, x, screen, false, push);
  }
  return { anchor, push };
}

const finger = (key: string, push: number) => ({ key, push });

/** SIXTEEN, k 4/3: the stick's track, its centre at (76.5, 214.5), mirrored (403.5, 214.5). */
const trackOf = (mirrored: boolean) => layoutTouchButtons(SIXTEEN, 'stick', false, mirrored ? 'mirrored' : 'standard').find((b) => b.id === 'stick')!;
const REACH = { left: { dead: 14, full: 41 }, right: { dead: 14, full: 41 } };
const shown = (mirrored: boolean, now: Parameters<typeof stickShown>[3]) => stickShown(trackOf(mirrored), SIXTEEN, mirrored, now);
/** What the demonstration shows with no finger on the stick. */
const demonstrates = (mirrored: boolean, live: boolean, demo: number, x: number, y: number, thumb: number, push: number) =>
  expect(shown(mirrored, { live, held: null, stick: 0, demo }), `mirrored ${mirrored} live ${live} demo ${demo}`).toEqual({
    x: expect.closeTo(x, 6),
    y: expect.closeTo(y, 6),
    reach: REACH,
    // Full speed is 1 exactly: the ring's full look is drawn at just that.
    push: Number.isInteger(push) ? push : expect.closeTo(push, 6),
    own: Number.isInteger(push) ? push : expect.closeTo(push, 6),
    finger: false,
    thumb: expect.closeTo(thumb, 6),
  });

describe('GDD-CTL-03 the slide stick', () => {
  it('GDD-CTL-03 a landing reads as no push', () => {
    for (const a of [0, 10, 200, 239, 470]) expect(stickPush(a, a, FULL, false)).toBe(0);
    for (const a of [250, 470, 480]) expect(stickPush(a, a, FULL, true)).toBe(0);
    for (const a of [WIDE.screenLeft, WIDE.left]) expect(stickPush(a, a, WIDE, false)).toBe(0);
    for (const a of [WIDE.screenRight, WIDE.right]) expect(stickPush(a, a, WIDE, true)).toBe(0);
  });

  it('GDD-CTL-03 inward: nothing within 14, a walk from there, faster from 31, full at 41 and beyond', () => {
    // 0.15 where the dead zone ends, even to 0.35 at 0.63 of the 27 px to full speed (31.01), then even to 0.85 at 41, where it is full.
    const cases = [
      [213, 0],
      [213.9, 0],
      [214, 0.15],
      [220, 0.220547],
      [224, 0.267578],
      [231, 0.349882],
      [232, 0.39955],
      [234, 0.49965],
      [240.9, 0.844995],
      [241, 1],
      [260, 1],
      [300, 1],
    ] as const;
    for (const [x, want] of cases) expectPush(stickPush(200, x, FULL, false), want, `${x}`);
  });

  it('GDD-CTL-03 the push is measured in CSS px', () => {
    // One game px is 2 CSS px.
    const cases = [
      [206.5, 0],
      [207, 0.15],
      [210, 0.220547],
      [217, 0.49965],
      [220.5, 1],
    ] as const;
    for (const [x, want] of cases) expectPush(stickPush(200, x, DOUBLE, false), want, `${x}`);
  });

  it('GDD-CTL-03 outward far from the edge is as inward', () => {
    const cases = [
      [186.1, 0],
      [186, -0.15],
      [176, -0.267578],
      [159.1, -0.844995],
      [159, -1],
      [0, -1],
    ] as const;
    for (const [x, want] of cases) expectPush(stickPush(200, x, FULL, false), want, `${x}`);
  });

  it('GDD-CTL-03 a push is kept until the thumb is 3 nearer, and so is full speed', () => {
    const cases = [
      // Full speed, begun at 41, is kept to 38; only a push of 1 toward that side keeps it.
      [238, 1, 1],
      [237.9, 1, 0.694845],
      [238, 0.5, 0.69985],
      [162, -1, -1],
      [162.1, -1, -0.694845],
      [162, 1, -0.69985],
      [162, -0.5, -0.69985],
      // A push, begun at 14, is kept to 11.
      [211, 0.15, 0.15],
      [211.5, 0.15, 0.15],
      [210.9, 0.15, 0],
      [211, 0, 0],
      [213, 0, 0],
      [211, 1, 0.15],
      [189, -0.15, -0.15],
      [189.1, -0.15, 0],
      [189, 0.15, 0],
    ] as const;
    for (const [x, was, want] of cases) expectPush(stickPush(200, x, FULL, false, was), want, `${x} after ${was}`);
  });

  it('GDD-CTL-03 the reach shortens toward the edge on the move side', () => {
    // [the centre's distance from the edge, dead, full]: full at 0.8 of it, 6 at least and 41 at most; dead half of full, 14 at most.
    const cases = [
      [60, 14, 41],
      [52, 14, 41],
      [51, 14, 40.8],
      [40, 14, 32],
      [20, 8, 16],
      [10, 4, 8],
      [8, 3.2, 6.4],
      [7.5, 3, 6],
      [5, 3, 6],
      [0, 3, 6],
    ] as const;
    const anywhere = { dead: 14, full: 41 };
    for (const [e, dead, full] of cases) {
      const std = stickReach(e, FULL, false);
      const mir = stickReach(480 - e, FULL, true);
      for (const [name, side, other] of [['standard', std.left, std.right], ['mirrored', mir.right, mir.left]] as const) {
        expect(side.dead, `${name} ${e}`).toBeCloseTo(dead, 9);
        expect(side.full, `${name} ${e}`).toBeCloseTo(full, 9);
        expect(other, `${name} ${e}`).toEqual(anywhere);
      }
    }
    // 20 game px of DOUBLE are 40 CSS px.
    const outward = stickReach(20, DOUBLE, false).left;
    expect(outward.dead).toBeCloseTo(14, 9);
    expect(outward.full).toBeCloseTo(32, 9);
  });

  it('GDD-CTL-03 toward the edge full speed and the walk come sooner', () => {
    // [centre, x, push]: from 40 the edge side has 14 and 32, from 20 8 and 16, from 6 3 and 6.
    const cases = [
      [40, 8, -1],
      [40, 9, -0.774925],
      [40, 26, -0.15],
      [40, 26.1, 0],
      [40, 81, 1], // inward the whole reach, 41
      [20, 4, -1],
      [20, 12, -0.15],
      [20, 12.1, 0],
      [20, 61, 1],
      [6, 0, -1], // the edge itself is full speed
      [5, 0, -0.39955], // not full
      [7, 0, -1],
    ] as const;
    for (const [centre, x, want] of cases) expectPush(stickPush(centre, x, FULL, false), want, `${centre} to ${x}`);
  });

  it('GDD-CTL-03 near the edge a push is kept for a third of the way at most', () => {
    // Centre 20: full 16, dead 8, so kept for 8 / 3 = 2.667, not 3.
    const cases = [
      [6.6, -1, -1], // 13.4 out
      [6.7, -1, -0.393919], // 13.3 out
      [14.6, -0.15, -0.15], // 5.4 out
      [14.7, -0.15, 0], // 5.3 out
    ] as const;
    for (const [x, was, want] of cases) expectPush(stickPush(20, x, FULL, false, was), want, `${x} after ${was}`);

    // The landing from which on the hold is whole, as the GDD has it.
    const gdd = readFileSync(new URL('../../docs/GDD.md', import.meta.url), 'utf8');
    const found = figures(gdd, "(toward the screen's edge, from a landing nearer to it than #, by less than #: a third of the way from the dead zone's end to full speed there)");
    expect(found).not.toBeNull();
    const [from, whole] = [found![0]!, found![1]!];
    expect(whole).toBe(TOUCH_STICK.holdCss);
    /** Whether full speed is kept with the thumb `whole` nearer the centre than where it begins, landed `landing` from the edge. */
    const kept = (landing: number, less = 0) => stickPush(landing, landing - (stickReach(landing, FULL, false).left.full - whole - less), FULL, false, -1) === -1;
    expect([kept(from - 0.5), kept(from), kept(from + 0.5)]).toEqual([false, true, true]);
    expect([kept(from, 0.01), kept(from + 0.5, 0.01)]).toEqual([false, false]); // no farther than that
  });

  it('GDD-CTL-03 mirrored, outward is right', () => {
    expect(stickPush(440, 472, FULL, true)).toBe(1); // 32 out, 40 from the right edge
    expect(stickPush(440, 408, FULL, true)).toBeCloseTo(-0.39955, 6); // 32 in
    expect(stickPush(440, 472, FULL, false)).toBeCloseTo(0.39955, 6); // the same 32, inward in the standard layout
  });

  it('GDD-CTL-03 the edge is the screen\'s own, over a bar', () => {
    const k = WIDE_NOTCH.k;
    // 60 CSS px from the glass, so the whole reach. The safe edge is 47 CSS px in from the glass; measured from it e would be 13: full at 10.4, so 1.
    const a = WIDE_NOTCH.screenLeft + 60 / k;
    expect(stickPush(a, a - 34 / k, WIDE_NOTCH, false)).toBeCloseTo(-0.49965, 6);
    const b = WIDE_NOTCH.screenRight - 60 / k;
    expect(stickPush(b, b + 34 / k, WIDE_NOTCH, true)).toBeCloseTo(0.49965, 6);
  });

  it('GDD-CTL-03 the edge figures in the GDD are the ones the stick has', () => {
    const gdd = readFileSync(new URL('../../docs/GDD.md', import.meta.url), 'utf8');
    const found = figures(gdd, 'So from a landing # CSS px from the edge full speed comes at # and the dead zone ends at #, from # at # and #, from # at # and #, and from # on both are as anywhere; and from # on the edge itself gives full speed.');
    expect(found).not.toBeNull();
    expect(found).toHaveLength(11);
    const f = found!;
    // FULL: one game px is one CSS px and the edge is at 0, so a landing is a centre.
    for (let i = 0; i < 9; i += 3) {
      const [landing, full, dead] = [f[i]!, f[i + 1]!, f[i + 2]!];
      const left = stickReach(landing, FULL, false).left;
      expect(left.full, `${landing}`).toBeCloseTo(full, 9);
      expect(left.dead, `${landing}`).toBeCloseTo(dead, 9);
    }
    const [from, edge] = [f[9]!, f[10]!];
    const there = stickReach(from, FULL, false);
    expect(there.left).toEqual(there.right);
    const nearer = stickReach(from - 1, FULL, false);
    expect(nearer.left).not.toEqual(nearer.right);
    expect(stickPush(edge, 0, FULL, false)).toBe(-1);
    expect(stickPush(edge - 1, 0, FULL, false)).toBeGreaterThan(-1);
  });

  it('GDD-CTL-03 the centre follows the thumb past 48', () => {
    for (const [x, centre] of [[247.5, 200], [248, 200], [249, 201], [258, 210], [152.5, 200], [152, 200], [151, 199], [142, 190]] as const) expect(stickLeash(200, x, FULL), `${x}`).toBe(centre);
    expect(stickLeash(200, 224, DOUBLE)).toBe(200);
    expect(stickLeash(200, 234, DOUBLE)).toBe(210);
  });

  it('GDD-CTL-03 the other way starts 62 back and is full 89 back, however far the thumb went', () => {
    // The centre is left 48 behind; the dead zone ends 14 past it the other way (62 back) and full speed comes 41 past it (89 back).
    for (const [to, centre, starts, full] of [[300, 252, 238, 211], [400, 352, 338, 311]] as const) {
      const there = slide(FULL, 200, to);
      expect(there.anchor).toBe(centre);
      expect(there.push).toBe(1);
      let { anchor, push } = there;
      let first: number | null = null;
      let firstFull: number | null = null;
      for (let x = to - 1; x >= to - 200 && firstFull === null; x--) {
        anchor = stickLeash(anchor, x, FULL);
        push = stickPush(anchor, x, FULL, false, push);
        if (push < 0) first ??= x;
        if (push === -1) firstFull = x;
      }
      expect(first).toBe(starts);
      expect(firstFull).toBe(full);
      expect(anchor).toBe(centre);
    }
  });

  it('GDD-CTL-03 easing back up to 10 keeps full speed', () => {
    const { anchor, push } = slide(FULL, 200, 300);
    expect(anchor).toBe(252);
    expect(push).toBe(1);
    expect(stickPush(anchor, 290, FULL, false, 1)).toBe(1); // 38 out
    expect(stickPush(anchor, 289, FULL, false, 1)).toBeCloseTo(0.6498, 6); // 37 out
  });

  it('GDD-CTL-03 the finger that steers', () => {
    const resting = [finger('a', 0), finger('b', 0)];
    expect(stickFinger([], null)).toBeUndefined();
    expect(stickFinger([finger('a', 0)], null)?.key).toBe('a');
    expect(stickFinger(resting, null)?.key).toBe('b'); // the newest
    // Any push takes it from a newer finger that rests: the least one, to the left.
    expect(stickFinger([finger('a', 0), finger('b', -0.15), finger('c', 0)], null)?.key).toBe('b');
    expect(stickFinger([finger('a', 0.5), finger('b', -0.5)], null)?.key).toBe('a'); // the older
    // The one that has pushed keeps the stick until it lifts, while it rests too.
    expect(stickFinger([finger('a', 0.5), finger('b', 0)], 'b')?.key).toBe('b');
    expect(stickFinger(resting, 'gone')?.key).toBe('b');
    expect(stickFinger([finger('a', 0.5), finger('b', 0)], 'gone')?.key).toBe('a');
  });

  it('GDD-CTL-03 the held drawing\'s height', () => {
    // Between 97 and 40 CSS px above the screen's bottom, 270: 173 to 230.
    expect(stickHeldY(200, FULL)).toBe(200);
    expect(stickHeldY(150, FULL)).toBe(173);
    expect(stickHeldY(260, FULL)).toBe(230);
    expect(stickHeldY(173, FULL)).toBe(173);
    expect(stickHeldY(230, FULL)).toBe(230);
    expect(stickHeldY(150, DEEP)).toBe(161); // both raised by the 12 the row is
    expect(stickHeldY(260, DEEP)).toBe(218);
    // At 1.444 CSS px per game px, the row raised by 12 CSS px as well: 97 + 12 and 40 + 12 CSS px above the bottom edge.
    const phone = screenOf(844, 390, { bottom: 40 });
    expect((270 - stickHeldY(0, phone)) * phone.k).toBeCloseTo(109, 6);
    expect((270 - stickHeldY(270, phone)) * phone.k).toBeCloseTo(52, 6);
  });

  it('GDD-CTL-03 the held drawing stays under Jump\'s top, wherever the finger landed', () => {
    const screens: [string, TouchScreen][] = [['FULL', FULL], ['DEEP', DEEP], ...SCREENS];
    for (const [name, screen] of screens) {
      const jump = layoutTouchButtons(screen).find((b) => b.id === 'jump')!;
      // The tallest thing drawn round the held centre: the demonstration's thumb and half its 5 px dark line.
      const half = (TOUCH_STICK.demo.thumbR + 2.5) / screen.k;
      for (let downY = 0; downY <= 270; downY++) {
        expect(stickHeldY(downY, screen) - half, `${name} ${downY}`).toBeGreaterThan(jump.y);
      }
    }
    // The highest it reaches: 119.5 above the bottom, under Jump's top at 120.
    expect(270 - (stickHeldY(0, FULL) - 22.5)).toBe(119.5);
  });

  it('GDD-CTL-03 the demonstration slides right by a walk, then left', () => {
    // Land 18, 10 to the walk at 24, 28 there, 16 to full speed, 42 there, 12 lifted; then the same to the left without the walk.
    const cases = [
      [0, 0],
      [17, 0],
      [18, 2.4],
      [27, 24],
      [28, 24],
      [55, 24],
      [56, 25.0625],
      [71, 41],
      [72, 41],
      [113, 41],
      [114, null],
      [125, null],
      [126, 0],
      [143, 0],
      [144, -2.5625],
      [159, -41],
      [160, -41],
      [201, -41],
      [202, null],
      [213, null],
    ] as const;
    for (const [step, want] of cases) {
      const at = stickDemo(step, { left: 41, right: 41 });
      // 0 by toBe: toBeCloseTo takes a lifted thumb's null for 0.
      if (want === null || want === 0) expect(at, `step ${step}`).toBe(want);
      else expect(at, `step ${step}`).toBeCloseTo(want, 9);
    }
    expect(DEMO_STEPS).toBe(214);
  });

  it('GDD-CTL-03 the demonstration goes no farther than full speed comes', () => {
    // The walk's place, 24, lies past 16: straight to full speed's.
    for (const step of [27, 28, 55, 56, 71]) expect(stickDemo(step, { left: 41, right: 16 }), `step ${step}`).toBeCloseTo(16, 9);
    for (const [step, want] of [[144, -0.375], [159, -6], [160, -6]] as const) expect(stickDemo(step, { left: 6, right: 41 }), `step ${step}`).toBeCloseTo(want, 9);
  });

  it('GDD-CTL-03 what the stick shows: idle, held, and the demonstration', () => {
    expect([trackOf(false).x + trackOf(false).w / 2, trackOf(false).y + trackOf(false).h / 2]).toEqual([expect.closeTo(76.5, 6), expect.closeTo(214.5, 6)]);
    expect([trackOf(true).x + trackOf(true).w / 2, trackOf(true).y + trackOf(true).h / 2]).toEqual([expect.closeTo(403.5, 6), expect.closeTo(214.5, 6)]);
    for (const mirrored of [false, true]) {
      // No finger and no demonstration: the idle drawing, whatever stick says.
      expect(shown(mirrored, { live: true, held: null, stick: 0.5, demo: null }), `${mirrored}`).toBeNull();
      expect(shown(mirrored, { live: true, held: { x: 150, y: 200 }, stick: 0.5, demo: null }), `${mirrored}`).toEqual({ x: 150, y: 200, reach: REACH, push: 0.5, own: 0.5, finger: true, thumb: null });
      // Lifted, to the right and to the left.
      for (const demo of [120, 205]) expect(shown(mirrored, { live: true, held: null, stick: 0, demo }), `${mirrored} ${demo}`).toBeNull();
    }
    demonstrates(false, true, 40, 76.5, 214.5, 24, 0.267578);
    demonstrates(true, true, 40, 403.5, 214.5, 24, 0.267578);
    demonstrates(false, true, 80, 76.5, 214.5, 41, 1);
    demonstrates(true, true, 80, 403.5, 214.5, 41, 1);
    // In play the left half is 160 CSS px further in and 20 higher.
    demonstrates(false, true, 180, 196.5, 199.5, -41, -1);
    demonstrates(true, true, 180, 283.5, 199.5, -41, -1);
    // Over the settings it is 24 CSS px nearer the screen's edge, on the row, in both halves.
    demonstrates(false, false, 80, 58.5, 214.5, 41, 1);
    demonstrates(true, false, 80, 421.5, 214.5, 41, 1);
    demonstrates(false, false, 180, 58.5, 214.5, -41, -1);
    demonstrates(true, false, 180, 421.5, 214.5, -41, -1);
  });

  it('GDD-CTL-03 the demonstration under a finger that rests', () => {
    const held = { x: 150, y: 200 };
    // The rail shows the demonstration's push; the ring the finger's own, none.
    for (const [demo, push, thumb] of [[80, 1, 41], [180, -1, -41], [120, 0, null]] as const) {
      expect(shown(false, { live: true, held, stick: 0, demo }), `demo ${demo}`).toEqual({ x: 150, y: 200, reach: REACH, push, own: 0, finger: true, thumb });
    }
    // 40 CSS px from the edge the place's own reach: full at 32 that way.
    const near = shown(false, { live: true, held: { x: 30, y: 200 }, stick: 0, demo: 180 })!;
    expect(near.thumb).toBeCloseTo(-32, 6);
    expect(near.push).toBe(-1); // the rail at full speed, as far as that place's reach goes
    expect(near.reach.left).toEqual({ dead: 14, full: expect.closeTo(32, 6) });
    const right = shown(true, { live: true, held: { x: 450, y: 200 }, stick: 0, demo: 80 })!;
    expect(right.thumb).toBeCloseTo(32, 6);
    expect(right.push).toBe(1);
    expect(right.reach.right).toEqual({ dead: 14, full: expect.closeTo(32, 6) });
    expect(shown(true, { live: true, held: { x: 450, y: 200 }, stick: 0, demo: 180 })!.thumb).toBeCloseTo(-41, 6);
  });
});
