import { describe, expect, it } from 'vitest';
import { TIPS, TOUCH_OPACITY } from '../config/tuning';
import type { ButtonOpacity, TouchMovement } from '../sim/settings';
import type { TouchDrawn } from './touchDrawn';
import { SIXTEEN, TABLET, WIDE } from './touchFixtures';
import { layoutTouchButtons, type TouchButtonId, type TouchScreen } from './touchLayout';
import { touchAlpha } from './touchOpacity';
import { buttonsSvg, stickDrawing, svgElements, tipSvg, type SvgElement } from './touchSvg';

// The canvases of the fixtures, from their viewports (worked by hand, not read from the fixtures): an 844 x 390 viewport holds a canvas
// 390 * 16 / 9 = 693.333 wide with a bar of 75.333 each side, a 1024 x 768 one a 1024 x 576 canvas with 96 above and below.
const ORIGIN_WIDE = { left: (844 - (390 * 16) / 9) / 2, top: 0 };
const ORIGIN_TABLET = { left: 0, top: 96 };

const LIVE: TouchDrawn = { pause: true, controls: 'live' };
const PREVIEW: TouchDrawn = { pause: false, controls: 'preview' };

interface Scene {
  screen?: TouchScreen;
  origin?: { left: number; top: number };
  mode?: TouchMovement;
  fuego?: boolean;
  drawn?: TouchDrawn;
  pressed?: TouchButtonId[];
  stick?: number;
  /** Where the slide stick is held, as `touchState` gives it (game px; none by default: the rail is at the laid-out box). */
  held?: { x: number; y: number } | null;
  opacity?: ButtonOpacity;
}

const buttonsOf = (s: Scene) => layoutTouchButtons(s.screen ?? WIDE, s.mode ?? 'buttons', s.fuego ?? false, 'standard');
const draw = (s: Scene = {}) =>
  buttonsSvg({ buttons: buttonsOf(s), origin: s.origin ?? ORIGIN_WIDE, k: (s.screen ?? WIDE).k, drawn: s.drawn ?? LIVE, pressed: new Set(s.pressed ?? []), stick: s.stick ?? 0, held: s.held ?? null, opacity: s.opacity ?? 'medium' });
const elements = (s: Scene = {}) => svgElements(draw(s).markup);
/** `tipHeld`: whether a finger holds the slide stick (the tip's outline is not drawn then). */
const tip = (button: Parameters<typeof tipSvg>[0]['button'], s: Scene & { grow?: number; alpha?: number; tipHeld?: boolean } = {}) =>
  svgElements(tipSvg({ buttons: buttonsOf(s), origin: s.origin ?? ORIGIN_WIDE, k: (s.screen ?? WIDE).k, drawn: s.drawn ?? LIVE, button, grow: s.grow ?? 0, alpha: s.alpha ?? 1, held: s.tipHeld ?? false }));

const num = (e: SvgElement, name: string) => Number(e.attrs[name]);
/** The elements of one button's group, in drawing order: its body, its outline, then its icon. */
const group = (els: SvgElement[], id: string) => els.filter((e) => e.id === id);
const bodyOf = (els: SvgElement[], id: string) => group(els, id).find((e) => 'data-body' in e.attrs)!;
const outlineOf = (els: SvgElement[], id: string) => group(els, id)[1]!;
const iconOf = (els: SvgElement[], id: string) => group(els, id).slice(2);

/** The slide stick's elements on SIXTEEN (k 4/3), the picture at the page's corner unless `origin` says. */
const stickEls = (s: Scene = {}) => group(elements({ screen: SIXTEEN, origin: { left: 0, top: 0 }, mode: 'stick', ...s }), 'stick');
const OFF = { left: 12, top: 30 };
const AMBER = '#e8a33d';
const CREAM = '#fff3dc';
/** A polygon's bounding box: its x range, which holds the chevron's base and tip. */
const xRange = (e: SvgElement) => {
  const xs = e.attrs['points']!.split(' ').map((p) => Number(p.split(',')[0]));
  return [Math.min(...xs), Math.max(...xs)] as const;
};

describe('GDD-CTL-03 the round buttons as an SVG layer', () => {
  it("GDD-CTL-03 buttonsSvg places each circle at the button's place in CSS px", () => {
    const els = elements({ fuego: true });
    // [id, cx, cy, r] from the screen's edges (844 x 390): Jump 64 from the right and 74 up, Claw 157 and 8 higher, Fuego 236 and 10 higher.
    const circles: [string, number, number, number][] = [
      ['jump', 780, 316, 46],
      ['claw', 687, 308, 35],
      ['fuego', 608, 306, 32],
      ['left', 58, 316, 38],
      ['right', 146, 316, 38],
    ];
    for (const [id, cx, cy, r] of circles) {
      const body = bodyOf(els, id);
      expect([id, body.tag, num(body, 'cx'), num(body, 'cy'), num(body, 'r')]).toEqual([id, 'circle', cx, cy, r]);
      const edge = outlineOf(els, id);
      expect([id, edge.tag, num(edge, 'cx'), num(edge, 'cy'), num(edge, 'r')]).toEqual([id, 'circle', cx, cy, r - 1]);
    }
    // On a tablet the picture is 96 px down the page: 1024 x 768, Jump 64 from the right edge and 74 up from the bottom.
    const tablet = bodyOf(elements({ screen: TABLET, origin: ORIGIN_TABLET }), 'jump');
    expect([num(tablet, 'cx'), num(tablet, 'cy'), num(tablet, 'r')]).toEqual([960, 694, 46]);
  });

  it('GDD-CTL-03 buttonsSvg draws the pause button as a rounded square', () => {
    const els = elements({ mode: 'stick' });
    const pause = bodyOf(els, 'pause');
    expect([pause.tag, num(pause, 'x'), num(pause, 'y'), num(pause, 'width'), num(pause, 'height'), num(pause, 'rx')]).toEqual(['rect', 784, 10, 48, 48, 10]);
    const pauseEdge = outlineOf(els, 'pause');
    expect([num(pauseEdge, 'x'), num(pauseEdge, 'y'), num(pauseEdge, 'width'), num(pauseEdge, 'rx')]).toEqual([785, 11, 46, 9]);
  });

  it('GDD-CTL-03 buttonsSvg draws a pressed button pressed in play, and idle in the preview, the pause button pressed in both', () => {
    const pressed: TouchButtonId[] = ['jump', 'pause'];
    const live = draw({ pressed });
    const liveEls = svgElements(live.markup);
    expect(live.drawnPressed).toEqual(['jump', 'pause']);
    expect(num(bodyOf(liveEls, 'jump'), 'fill-opacity')).toBe(0.7);
    expect(num(outlineOf(liveEls, 'jump'), 'stroke-opacity')).toBe(0.75);
    expect(iconOf(liveEls, 'jump')[0]!.attrs['fill']).toBe('#e8a33d');
    expect(num(bodyOf(liveEls, 'claw'), 'fill-opacity')).toBe(0.45);
    expect(num(outlineOf(liveEls, 'claw'), 'stroke-opacity')).toBe(0.35);
    expect(iconOf(liveEls, 'claw')[0]!.attrs['stroke']).toBe('#fff3dc');
    expect(live.alphas).toEqual({ idleOutline: 0.35, pressedOutline: 0.75 });

    // The preview (which has no pause button): everything idle, whatever a finger presses; with the pause button drawn too, it is pressed.
    const preview = draw({ pressed, drawn: PREVIEW });
    const previewEls = svgElements(preview.markup);
    expect(preview.drawnPressed).toEqual([]);
    expect(num(bodyOf(previewEls, 'jump'), 'fill-opacity')).toBe(0.45);
    expect(num(outlineOf(previewEls, 'jump'), 'stroke-opacity')).toBe(0.35);
    expect(iconOf(previewEls, 'jump')[0]!.attrs['fill']).toBe('#fff3dc');
    expect(preview.alphas).toEqual({ idleOutline: 0.35, pressedOutline: 0 });
    const both = draw({ pressed, drawn: { pause: true, controls: 'preview' } });
    const bothEls = svgElements(both.markup);
    expect(both.drawnPressed).toEqual(['pause']);
    expect(num(bodyOf(bothEls, 'pause'), 'fill-opacity')).toBe(0.7);
    expect(num(bodyOf(bothEls, 'jump'), 'fill-opacity')).toBe(0.45);

    // In a menu that draws the pause button alone, it is pressed under a finger.
    const menu = draw({ pressed, drawn: { pause: true, controls: 'none' } });
    const menuEls = svgElements(menu.markup);
    expect(menu.drawnPressed).toEqual(['pause']);
    expect(num(bodyOf(menuEls, 'pause'), 'fill-opacity')).toBe(0.7);
    expect(iconOf(menuEls, 'pause')[0]!.attrs['fill']).toBe('#e8a33d');
  });

  it('GDD-CTL-03 buttonsSvg scales every alpha by the Button opacity', () => {
    const scenes: Scene[] = [
      // Every button, three of them (and the pause button) pressed, then every one idle.
      { fuego: true, pressed: ['jump', 'claw', 'fuego', 'pause'] },
      { fuego: true },
      // The stick, live at -1 (the thumb lit), then idle (the thumb cream).
      { mode: 'stick', stick: -1, pressed: ['pause'] },
      { mode: 'stick' },
    ];
    for (const scene of scenes) {
      const medium = elements({ ...scene, opacity: 'medium' });
      expect(medium.length).toBeGreaterThan(10);
      for (const step of ['low', 'high'] as const) {
        const scaled = elements({ ...scene, opacity: step });
        expect(scaled).toHaveLength(medium.length);
        let alphas = 0;
        medium.forEach((e, i) => {
          for (const name of ['fill-opacity', 'stroke-opacity']) {
            if (!(name in e.attrs)) {
              expect(scaled[i]!.attrs).not.toHaveProperty(name);
              continue;
            }
            alphas++;
            expect([step, e.id, e.tag, name, num(scaled[i]!, name)]).toEqual([step, e.id, e.tag, name, expect.closeTo(touchAlpha(num(e, name), step), 3)]);
          }
        });
        expect(alphas).toBeGreaterThan(10);
      }
    }
    // The step's own factor, from the tuning, on one alpha worked by hand: the idle body's 0.45.
    const high = bodyOf(elements({ opacity: 'high' }), 'jump');
    expect(num(high, 'fill-opacity')).toBeCloseTo(0.45 * TOUCH_OPACITY.high, 3);
    expect(num(bodyOf(elements({ opacity: 'low' }), 'jump'), 'fill-opacity')).toBeCloseTo(0.225, 3);
  });

  it('GDD-CTL-03 buttonsSvg draws only what the menus leave', () => {
    const pauseOnly = draw({ fuego: true, drawn: { pause: true, controls: 'none' } });
    expect(pauseOnly.drawnIds).toEqual(['pause']);
    expect(svgElements(pauseOnly.markup).every((e) => e.id === 'pause')).toBe(true);
    const preview = draw({ fuego: true, drawn: PREVIEW });
    expect(preview.drawnIds).toEqual(['left', 'right', 'claw', 'fuego', 'jump']);
    expect(svgElements(preview.markup).some((e) => e.id === 'pause')).toBe(false);
    expect(draw({ drawn: { pause: false, controls: 'none' } })).toMatchObject({ drawnIds: [], markup: '' });
  });

  it('GDD-CTL-03 the idle stick is a rail with a ring and two chevrons at the track\'s centre', () => {
    // SIXTEEN, k 4/3: the standard box is x 15 w 123 (centre 76.5 game px = 102 CSS) and its centre line 214.5 game px = 286 CSS.
    const els = stickEls();
    const [body, outline, ring, left, right] = els;
    expect(els).toHaveLength(5);
    expect([body!.tag, 'data-body' in body!.attrs, num(body!, 'x'), num(body!, 'y'), num(body!, 'width'), num(body!, 'height'), num(body!, 'rx'), num(body!, 'ry')]).toEqual(['rect', true, 52, 282, 100, 8, 4, 4]);
    expect([body!.attrs['fill'], num(body!, 'fill-opacity')]).toEqual(['#1b2036', 0.3]);
    // The outline is the body inset by 1 on every side.
    expect([outline!.tag, num(outline!, 'x'), num(outline!, 'y'), num(outline!, 'width'), num(outline!, 'height'), num(outline!, 'rx')]).toEqual(['rect', 53, 283, 98, 6, 3]);
    expect([outline!.attrs['fill'], outline!.attrs['stroke'], outline!.attrs['stroke-width'], num(outline!, 'stroke-opacity')]).toEqual(['none', CREAM, '2', 0.35]);
    expect([ring!.tag, num(ring!, 'cx'), num(ring!, 'cy'), num(ring!, 'r'), ring!.attrs['fill'], ring!.attrs['stroke'], ring!.attrs['stroke-width'], num(ring!, 'stroke-opacity')]).toEqual(['circle', 102, 286, 12, 'none', CREAM, '2', 0.45]);
    // A chevron 10 wide and 24 tall, centred 56 each side of 102; the right one's tip at 102 + 56 + 5 and its base at 153, pointing outward.
    expect([left!.tag, right!.tag]).toEqual(['polygon', 'polygon']);
    expect(xRange(left!)).toEqual([41, 51]);
    expect(xRange(right!)).toEqual([153, 163]);
    expect(right!.attrs['points']).toBe('163,286 153,274 153,298');
    expect(left!.attrs['points']).toBe('41,286 51,274 51,298');
    for (const c of [left!, right!]) expect([c.attrs['fill'], num(c, 'fill-opacity')]).toEqual([CREAM, 0.45]);
    expect(els.some((e) => e.attrs['fill'] === AMBER)).toBe(false);
    // Left and Right are not drawn in the stick mode, nor the old pill's knob; the layer's idle outline alpha is the stick's 0.35.
    const out = draw({ screen: SIXTEEN, origin: { left: 0, top: 0 }, mode: 'stick' });
    expect(out.drawnIds).toEqual(['stick', 'claw', 'jump', 'pause']);
    expect(out.alphas.idleOutline).toBe(0.35);
  });

  it("GDD-CTL-03 held, the rail is drawn at the centre and the landing's height", () => {
    // held (200, 230) game px at k 4/3 from the canvas corner (12, 30): (278.67, 336.67) CSS px.
    const [body, outline, ring, left, right] = stickEls({ origin: OFF, held: { x: 200, y: 230 } });
    expect([num(body!, 'x'), num(body!, 'y'), num(body!, 'width'), num(body!, 'height')]).toEqual([expect.closeTo(228.67, 2), expect.closeTo(332.67, 2), 100, 8]);
    expect([num(outline!, 'x'), num(outline!, 'y')]).toEqual([expect.closeTo(229.67, 2), expect.closeTo(333.67, 2)]);
    expect([num(ring!, 'cx'), num(ring!, 'cy'), num(ring!, 'r')]).toEqual([expect.closeTo(278.67, 2), expect.closeTo(336.67, 2), 12]);
    expect(xRange(left!)[0]).toBeCloseTo(278.67 - 61, 2);
    expect(xRange(right!)[1]).toBeCloseTo(278.67 + 61, 2);
    // The rest of the buttons stay where they were laid out.
    const still = elements({ screen: SIXTEEN, origin: OFF, mode: 'stick' });
    const live = elements({ screen: SIXTEEN, origin: OFF, mode: 'stick', held: { x: 200, y: 230 } });
    for (const id of ['jump', 'claw', 'pause']) expect(group(live, id), id).toEqual(group(still, id));
    // And with no held place the rail is on the row again (the laid-out box's centre).
    expect(num(stickEls({ origin: OFF })[2]!, 'cx')).toBe(114);
    expect(num(stickEls({ origin: OFF })[2]!, 'cy')).toBe(316);
  });

  it('GDD-CTL-03 the speed fills the rail toward the push, and the chevron on that side lights', () => {
    const held = { x: 200, y: 230 }; // the centre at (266.67, 306.67) CSS px
    const cx = (200 * 4) / 3;
    const cy = (230 * 4) / 3;
    const half = stickEls({ held, stick: 0.5 });
    expect(half).toHaveLength(6);
    const [, , fill, ring, left, right] = half;
    expect([fill!.tag, num(fill!, 'x'), num(fill!, 'y'), num(fill!, 'width'), num(fill!, 'height'), fill!.attrs['fill'], num(fill!, 'fill-opacity')]).toEqual(['rect', expect.closeTo(cx, 2), expect.closeTo(cy - 4, 2), 25, 8, AMBER, 0.6]);
    expect(num(ring!, 'stroke-opacity')).toBe(0.55);
    expect([right!.attrs['fill'], num(right!, 'fill-opacity')]).toEqual([AMBER, 0.6]);
    expect([left!.attrs['fill'], num(left!, 'fill-opacity')]).toEqual([CREAM, 0.35]);
    // Full speed left: 50 to the left of the centre, a deeper fill, the left chevron lit at 0.9.
    const full = stickEls({ held, stick: -1 });
    const [, , fillL, ringL, leftL, rightL] = full;
    expect([num(fillL!, 'x'), num(fillL!, 'width'), fillL!.attrs['fill'], num(fillL!, 'fill-opacity')]).toEqual([expect.closeTo(cx - 50, 2), 50, AMBER, 0.85]);
    expect(num(ringL!, 'stroke-opacity')).toBe(0.55);
    expect([leftL!.attrs['fill'], num(leftL!, 'fill-opacity')]).toEqual([AMBER, 0.9]);
    expect([rightL!.attrs['fill'], num(rightL!, 'fill-opacity')]).toEqual([CREAM, 0.35]);
    // Half speed left: 25 to the left of the centre, at 0.6.
    const halfL = stickEls({ held, stick: -0.5 });
    expect([num(halfL[2]!, 'x'), num(halfL[2]!, 'width'), num(halfL[2]!, 'fill-opacity')]).toEqual([expect.closeTo(cx - 25, 2), 25, 0.6]);
    // Full speed right lights the right chevron at 0.9.
    const fullR = stickEls({ held, stick: 1 });
    expect([fullR[5]!.attrs['fill'], num(fullR[5]!, 'fill-opacity')]).toEqual([AMBER, 0.9]);
    // Held, in the dead zone: no fill, both chevrons cream at 0.45, the ring at 0.55.
    const still = stickEls({ held, stick: 0 });
    expect(still).toHaveLength(5);
    expect(still.some((e) => e.attrs['fill'] === AMBER)).toBe(false);
    expect(still.slice(3).map((e) => [e.attrs['fill'], num(e, 'fill-opacity')])).toEqual([[CREAM, 0.45], [CREAM, 0.45]]);
    expect(num(still[2]!, 'stroke-opacity')).toBe(0.55);
  });

  it('GDD-CTL-03 the preview draws the idle rail at its place, whatever is held', () => {
    const preview = stickEls({ drawn: PREVIEW, held: { x: 200, y: 230 }, stick: 1 });
    expect(preview).toHaveLength(5);
    expect([num(preview[0]!, 'x'), num(preview[0]!, 'y')]).toEqual([52, 282]);
    expect([num(preview[2]!, 'cx'), num(preview[2]!, 'cy'), num(preview[2]!, 'stroke-opacity')]).toEqual([102, 286, 0.45]);
    expect(preview.some((e) => e.attrs['fill'] === AMBER)).toBe(false);
    expect(preview.slice(3).map((e) => num(e, 'fill-opacity'))).toEqual([0.45, 0.45]);
  });

  it("GDD-CTL-03 the stick's alphas follow the Button opacity", () => {
    const held = { x: 200, y: 230 };
    const low = stickEls({ opacity: 'low', held });
    expect([num(low[0]!, 'fill-opacity'), num(low[1]!, 'stroke-opacity')]).toEqual([0.15, 0.175]);
    const high = stickEls({ opacity: 'high', held });
    expect([num(high[0]!, 'fill-opacity'), num(high[2]!, 'stroke-opacity')]).toEqual([0.45, 0.825]);
    // The speed fill and the lit chevron scale too, and are capped at 1.
    const lit = stickEls({ opacity: 'high', held, stick: -1 });
    expect([num(lit[2]!, 'fill-opacity'), num(lit[4]!, 'fill-opacity'), num(lit[5]!, 'fill-opacity')]).toEqual([1, 1, 0.525]);
    const dim = stickEls({ opacity: 'low', held, stick: 0.5 });
    expect([num(dim[2]!, 'fill-opacity'), num(dim[5]!, 'fill-opacity'), num(dim[4]!, 'fill-opacity')]).toEqual([0.3, 0.3, 0.175]);
    expect(draw({ screen: SIXTEEN, mode: 'stick', opacity: 'high' }).alphas.idleOutline).toBeCloseTo(0.525, 9);
  });

  it("GDD-CTL-03 buttonsSvg draws each icon at the button's CSS size", () => {
    const els = elements({ fuego: true, mode: 'stick', pressed: ['claw'] });
    // Jump's triangle: r = 0.22 * 92 = 20.24 round (780, 316).
    expect(iconOf(els, 'jump')[0]!.attrs['points']).toBe('780,295.76 759.76,336.24 800.24,336.24');
    // Claw's three marks: r = 0.24 * 70 = 16.8 round (687, 308), 0.7 r = 11.76 apart, slanted 0.4 r = 6.72.
    expect(iconOf(els, 'claw').map((e) => [num(e, 'x1'), num(e, 'y1'), num(e, 'x2'), num(e, 'y2')])).toEqual([
      [668.52, 291.2, 681.96, 324.8],
      [680.28, 291.2, 693.72, 324.8],
      [692.04, 291.2, 705.48, 324.8],
    ]);
    expect(iconOf(els, 'claw')[0]!.attrs['stroke-width']).toBe('3');
    // Fuego's flame: r = 0.24 * 64 = 15.36 round (608, 306).
    const flame = iconOf(els, 'fuego');
    const drop = flame[0]!;
    expect([num(drop, 'cx'), num(drop, 'cy'), num(drop, 'r')]).toEqual([608, 310.61, 12.29]);
    expect(flame[1]!.attrs['points']).toBe('597.25,306 618.75,306 609.54,284.5');
    // Pause's two bars: 0.44 * 48 = 21.12 tall, round(0.12 * 48) = 6 wide, at 808 - 9 and 808 + 3.
    expect(iconOf(els, 'pause').map((e) => [num(e, 'x'), num(e, 'y'), num(e, 'width'), num(e, 'height')])).toEqual([
      [799, 23.44, 6, 21.12],
      [811, 23.44, 6, 21.12],
    ]);
    // On a button too small for 0.12 of its size to be 3 px (10 CSS px: 1.2), the bars are 3 px wide: at 5 - 4.5 and 5 + 1.5.
    const small = svgElements(buttonsSvg({ buttons: [{ id: 'pause', shape: 'square', x: 0, y: 0, w: 10, h: 10 }], origin: { left: 0, top: 0 }, k: 1, drawn: LIVE, pressed: new Set(), stick: 0, held: null, opacity: 'medium' }).markup);
    expect(iconOf(small, 'pause').map((e) => [num(e, 'x'), num(e, 'width')])).toEqual([
      [0.5, 3],
      [6.5, 3],
    ]);
    // Left and Right point their way: r = 0.22 * 76 = 16.72 round (58, 316) and (146, 316).
    const arrows = elements();
    expect(iconOf(arrows, 'left')[0]!.attrs['points']).toBe('41.28,316 74.72,299.28 74.72,332.72');
    expect(iconOf(arrows, 'right')[0]!.attrs['points']).toBe('162.72,316 129.28,299.28 129.28,332.72');
  });

  it('GDD-CTL-03 buttonsSvg keeps the same pixels on a screen without bars', () => {
    // 640 x 360: k = 4 / 3, no bars; Jump is 64 from the right edge and 74 up.
    const jump = bodyOf(elements({ screen: SIXTEEN, origin: { left: 0, top: 0 } }), 'jump');
    expect([num(jump, 'cx'), num(jump, 'cy'), num(jump, 'r')]).toEqual([576, 286, 46]);
  });

  it('GDD-CTL-03 tipSvg outlines one action button with a dashed circle grown by the tip\'s margin', () => {
    const [flat] = tip('jump', { grow: 0, alpha: 0.8 });
    // The margin is 2 game px = 2.889 CSS px on this screen (k 1.4444), the dashes 4 and the gaps 3 game px.
    expect([flat!.tag, num(flat!, 'cx'), num(flat!, 'cy'), num(flat!, 'r'), num(flat!, 'stroke-opacity')]).toEqual(['circle', 780, 316, 48.89, 0.8]);
    expect(flat!.attrs['stroke-dasharray']).toBe('5.78 4.33');
    expect(flat!.attrs['fill']).toBe('none');
    expect(flat!.attrs).toHaveProperty('data-tip');
    // Fully grown: 2 + 2 game px.
    expect(num(tip('jump', { grow: 1, alpha: 0.8 })[0]!, 'r')).toBe(51.78);
    expect(num(tip('claw', { grow: 0 })[0]!, 'r')).toBe(37.89);
    expect(num(tip('fuego', { grow: 0, fuego: true })[0]!, 'r')).toBe(34.89);
  });

  it('GDD-CTL-03 tipSvg outlines the move pair with one pill round both circles', () => {
    // The pair spans 20 to 184 and 278 to 354; grown by 2.889 on every side, and rounded by half its height.
    const [pill] = tip('move', { mode: 'buttons' });
    expect([pill!.tag, num(pill!, 'x'), num(pill!, 'y'), num(pill!, 'width'), num(pill!, 'height'), num(pill!, 'rx'), num(pill!, 'ry')]).toEqual(['rect', 17.11, 275.11, 169.78, 81.78, 40.89, 40.89]);
    expect(pill!.attrs['stroke-dasharray']).toBe('5.78 4.33');
    expect(num(tip('move', { grow: 1 })[0]!, 'width')).toBe(175.56);
    // Held or not, the arrow buttons' tip is the same.
    expect(tip('move', { tipHeld: true })).toEqual(tip('move'));
  });

  it("GDD-CTL-03 the tip's outline hugs the idle rail and is not drawn while held", () => {
    // SIXTEEN: the box's centre is (102, 286) CSS px; the idle rail's box is 2 * (56 + 5) = 122 wide and max(8, 24, 24) = 24 tall,
    // grown by the tip's margin (2 game px = 2.667 CSS px) on each side, and rounded by half its height.
    const g = 2 * (4 / 3);
    const opts = { screen: SIXTEEN, origin: { left: 0, top: 0 }, mode: 'stick' as const };
    const [pill, ...more] = tip('move', opts);
    expect(more).toEqual([]);
    expect([pill!.tag, num(pill!, 'x'), num(pill!, 'y'), num(pill!, 'width'), num(pill!, 'height'), num(pill!, 'rx')]).toEqual(['rect', expect.closeTo(41 - g, 2), expect.closeTo(274 - g, 2), expect.closeTo(122 + 2 * g, 2), expect.closeTo(24 + 2 * g, 2), expect.closeTo(12 + g, 2)]);
    expect(pill!.attrs).toHaveProperty('data-tip');
    expect(pill!.attrs['stroke-dasharray']).toBe('5.33 4');
    // Grown with the tip.
    expect(num(tip('move', { ...opts, grow: 1 })[0]!, 'width')).toBeCloseTo(122 + 2 * (2 + 2) * (4 / 3), 2);
    // Asked for by its own id, the stick keeps the grown pill round its laid-out box (164 x 76 CSS px at x 20 on SIXTEEN).
    const [own] = tip('stick', opts);
    expect([own!.tag, num(own!, 'x'), num(own!, 'width'), num(own!, 'height'), num(own!, 'rx')]).toEqual(['rect', expect.closeTo(20 - g, 2), expect.closeTo(164 + 2 * g, 2), expect.closeTo(76 + 2 * g, 2), expect.closeTo(38 + g, 2)]);
    // While a finger holds the stick the rail moves under it: no outline.
    expect(tip('move', { ...opts, tipHeld: true })).toEqual([]);
    // Not outside play.
    expect(tip('move', { ...opts, drawn: PREVIEW })).toEqual([]);
  });

  it("GDD-CTL-03 stickDrawing is the idle drawing's area: 122 x 24 CSS px round the box's centre", () => {
    // SIXTEEN, k 4/3: 2 * (56 + 10 / 2) = 122 CSS px across and max(8, 24, 24) = 24 down, 91.5 x 18 game px, centred on the laid-out box.
    const b = layoutTouchButtons(SIXTEEN, 'stick', false, 'standard').find((x) => x.id === 'stick')!;
    const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
    const area = stickDrawing(b, SIXTEEN.k);
    expect(area).toEqual({ x: cx - 45.75, y: cy - 9, w: 91.5, h: 18 });
    // The tip's outline at no growth is that area grown by the tip's margin, on the page (the picture at its corner).
    const [pill] = tip('move', { screen: SIXTEEN, origin: { left: 0, top: 0 }, mode: 'stick' });
    const g = TIPS.marginPx * SIXTEEN.k;
    expect(num(pill!, 'x')).toBeCloseTo(area.x * SIXTEEN.k - g, 2);
    expect(num(pill!, 'y')).toBeCloseTo(area.y * SIXTEEN.k - g, 2);
    expect(num(pill!, 'width')).toBeCloseTo(area.w * SIXTEEN.k + 2 * g, 2);
    expect(num(pill!, 'height')).toBeCloseTo(area.h * SIXTEEN.k + 2 * g, 2);
  });

  it('GDD-CTL-03 tipSvg outlines the pause button with its rounded square grown', () => {
    const [pause] = tip('pause');
    expect([pause!.tag, num(pause!, 'x'), num(pause!, 'y'), num(pause!, 'width'), num(pause!, 'height'), num(pause!, 'rx')]).toEqual(['rect', 781.11, 7.11, 53.78, 53.78, 12.89]);
  });

  it('GDD-CTL-03 tipSvg draws nothing outside play, for null, or for a button not laid out', () => {
    expect(tip('jump', { drawn: PREVIEW })).toEqual([]);
    expect(tip('jump', { drawn: { pause: true, controls: 'none' } })).toEqual([]);
    expect(tip(null)).toEqual([]);
    expect(tip('fuego')).toEqual([]);
    expect(tip('stick')).toEqual([]);
    expect(tip('jump')).toHaveLength(1);
  });

  it("GDD-CTL-03 tipSvg keeps the tip's alpha whatever the Button opacity", () => {
    // The builder takes no Button opacity: the markup says the alpha it was given.
    expect(tip('jump', { alpha: 0.5 })[0]!.attrs['stroke-opacity']).toBe('0.5');
    expect(tip('move', { alpha: 0.25 })[0]!.attrs['stroke-opacity']).toBe('0.25');
    expect(tip('pause', { alpha: 1 })[0]!.attrs['stroke-opacity']).toBe('1');
  });

  it('GDD-CTL-03 svgElements reads the attributes of each element and the group it is in', () => {
    const els = svgElements('<g data-id="a"><circle data-body="" cx="1.5" r="2"/></g><g data-id="b"><rect x="3"/></g><rect y="4"/>');
    expect(els).toEqual([
      { tag: 'circle', attrs: { 'data-body': '', cx: '1.5', r: '2' }, id: 'a' },
      { tag: 'rect', attrs: { x: '3' }, id: 'b' },
      { tag: 'rect', attrs: { y: '4' }, id: null },
    ]);
    // Not an element, not an attribute: a comment, and a value with no name.
    expect(svgElements('<!-- a note --><rect ="9" x="3"/>')).toEqual([{ tag: 'rect', attrs: { x: '3' }, id: null }]);
  });
});
