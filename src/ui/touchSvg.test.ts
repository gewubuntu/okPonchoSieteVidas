import { describe, expect, it } from 'vitest';
import { TOUCH_OPACITY } from '../config/tuning';
import type { ButtonOpacity, TouchMovement } from '../sim/settings';
import type { TouchDrawn } from './touchDrawn';
import { SIXTEEN, TABLET, WIDE } from './touchFixtures';
import { layoutTouchButtons, type TouchButton, type TouchButtonId, type TouchScreen } from './touchLayout';
import { touchAlpha } from './touchOpacity';
import { buttonsSvg, svgElements, tipSvg, type SvgElement } from './touchSvg';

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
  /** The held track, as `touchState` gives it (none by default: the buttons as laid out). */
  track?: TouchButton | null;
  opacity?: ButtonOpacity;
}

const buttonsOf = (s: Scene) => layoutTouchButtons(s.screen ?? WIDE, s.mode ?? 'buttons', s.fuego ?? false, 'standard');
const draw = (s: Scene = {}) =>
  buttonsSvg({ buttons: buttonsOf(s), origin: s.origin ?? ORIGIN_WIDE, k: (s.screen ?? WIDE).k, drawn: s.drawn ?? LIVE, pressed: new Set(s.pressed ?? []), stick: s.stick ?? 0, track: s.track ?? null, opacity: s.opacity ?? 'medium' });
const elements = (s: Scene = {}) => svgElements(draw(s).markup);
const tip = (button: Parameters<typeof tipSvg>[0]['button'], s: Scene & { grow?: number; alpha?: number } = {}) =>
  svgElements(tipSvg({ buttons: buttonsOf(s), origin: s.origin ?? ORIGIN_WIDE, k: (s.screen ?? WIDE).k, drawn: s.drawn ?? LIVE, button, grow: s.grow ?? 0, alpha: s.alpha ?? 1 }));

const num = (e: SvgElement, name: string) => Number(e.attrs[name]);
/** The elements of one button's group, in drawing order: its body, its outline, then its icon. */
const group = (els: SvgElement[], id: string) => els.filter((e) => e.id === id);
const bodyOf = (els: SvgElement[], id: string) => group(els, id).find((e) => 'data-body' in e.attrs)!;
const outlineOf = (els: SvgElement[], id: string) => group(els, id)[1]!;
const iconOf = (els: SvgElement[], id: string) => group(els, id).slice(2);

/** The stick's thumb, the last element of its group. */
const thumb = (s: Scene) => iconOf(elements({ mode: 'stick', ...s }), 'stick').at(-1)!;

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

  it('GDD-CTL-03 buttonsSvg draws the stick as a pill and the pause button as a rounded square', () => {
    const els = elements({ mode: 'stick' });
    const pill = bodyOf(els, 'stick');
    expect([pill.tag, num(pill, 'x'), num(pill, 'y'), num(pill, 'width'), num(pill, 'height'), num(pill, 'rx'), num(pill, 'ry')]).toEqual(['rect', 20, 278, 164, 76, 38, 38]);
    const pillEdge = outlineOf(els, 'stick');
    expect([num(pillEdge, 'x'), num(pillEdge, 'y'), num(pillEdge, 'width'), num(pillEdge, 'height'), num(pillEdge, 'rx')]).toEqual([21, 279, 162, 74, 37]);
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

  it("GDD-CTL-03 buttonsSvg moves the stick's thumb in play and keeps it in the middle in the preview", () => {
    // The pill's centre is 102, the thumb's radius 0.3 * 76 = 22.8 and its travel 82 - 22.8 = 59.2.
    const live = thumb({ stick: -1 });
    expect([live.tag, num(live, 'cx'), num(live, 'cy'), num(live, 'r')]).toEqual(['circle', 42.8, 316, 22.8]);
    expect(live.attrs['fill']).toBe('#e8a33d');
    expect(num(thumb({ stick: 0.5 }), 'cx')).toBe(131.6);
    const idle = thumb({ stick: -1, drawn: PREVIEW });
    expect(num(idle, 'cx')).toBe(102);
    expect(idle.attrs['fill']).toBe('#fff3dc');
  });

  it('GDD-CTL-03 the live stick is drawn at the held track, the preview at rest', () => {
    const rest = buttonsOf({ mode: 'stick' }).find((b) => b.id === 'stick')!;
    const held = { ...rest, x: rest.x + 30 }; // held 30 game px right of its place: 30 * 390 / 270 = 43.33 CSS px
    const slide = (30 * 390) / 270;
    // At rest the pill's body starts at 20 CSS px (see the arrows' test below) and its centre is at 102.
    const live = elements({ mode: 'stick', track: held });
    expect(num(bodyOf(live, 'stick'), 'x')).toBeCloseTo(20 + slide, 2);
    expect(num(bodyOf(live, 'stick'), 'y')).toBe(278); // the row does not move
    expect(num(outlineOf(live, 'stick'), 'x')).toBeCloseTo(21 + slide, 2);
    expect(Number(iconOf(live, 'stick')[0]!.attrs['points']!.split(',')[0])).toBeCloseTo(30 + slide, 2); // the left arrow's tip, 10 in from the pill's end
    // The thumb is measured on the held track: centred at 102 + slide, and 59.2 left of that at stick -1.
    expect(num(thumb({ stick: 0, track: held }), 'cx')).toBeCloseTo(102 + slide, 2);
    expect(num(thumb({ stick: -1, track: held }), 'cx')).toBeCloseTo(42.8 + slide, 2);
    const preview = elements({ mode: 'stick', track: held, drawn: PREVIEW });
    expect(num(bodyOf(preview, 'stick'), 'x')).toBe(20);
    expect(num(thumb({ stick: -1, track: held, drawn: PREVIEW }), 'cx')).toBe(102);
    // Only the stick moves with its track: every other button is where it was laid out.
    const still = svgElements(draw({ mode: 'stick' }).markup);
    for (const id of ['jump', 'claw', 'pause']) expect(group(live, id), id).toEqual(group(still, id));
    // No held track: as laid out.
    expect(num(bodyOf(elements({ mode: 'stick' }), 'stick'), 'x')).toBe(20);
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
    const small = svgElements(buttonsSvg({ buttons: [{ id: 'pause', shape: 'square', x: 0, y: 0, w: 10, h: 10 }], origin: { left: 0, top: 0 }, k: 1, drawn: LIVE, pressed: new Set(), stick: 0, track: null, opacity: 'medium' }).markup);
    expect(iconOf(small, 'pause').map((e) => [num(e, 'x'), num(e, 'width')])).toEqual([
      [0.5, 3],
      [6.5, 3],
    ]);
    // The stick's arrows: r = 0.18 * 76 = 13.68, 10 px in from each end of the pill (20 to 184).
    const stick = iconOf(els, 'stick');
    expect(stick[0]!.attrs['points']).toBe('30,316 43.68,302.32 43.68,329.68');
    expect(stick[1]!.attrs['points']).toBe('174,316 160.32,302.32 160.32,329.68');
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

  it('GDD-CTL-03 tipSvg outlines the move pair with one pill round both circles, and the stick with its grown pill', () => {
    // The pair spans 20 to 184 and 278 to 354; grown by 2.889 on every side, and rounded by half its height.
    for (const mode of ['buttons', 'stick'] as const) {
      const [pill] = tip('move', { mode });
      expect([mode, pill!.tag, num(pill!, 'x'), num(pill!, 'y'), num(pill!, 'width'), num(pill!, 'height'), num(pill!, 'rx'), num(pill!, 'ry')]).toEqual([mode, 'rect', 17.11, 275.11, 169.78, 81.78, 40.89, 40.89]);
      expect(pill!.attrs['stroke-dasharray']).toBe('5.78 4.33');
    }
    expect(num(tip('move', { grow: 1 })[0]!, 'width')).toBe(175.56);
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
