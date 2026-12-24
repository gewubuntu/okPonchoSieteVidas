import { describe, expect, it } from 'vitest';
import { TIPS, TOUCH_OPACITY } from '../config/tuning';
import type { ButtonOpacity, TouchLayout, TouchMovement } from '../sim/settings';
import { DEMO_STEPS, stickHeldY, stickReach, stickShown, type StickReach, type StickShown } from './slideStick';
import type { TouchDrawn } from './touchDrawn';
import { SCREENS, SIXTEEN, TABLET, WIDE, drawnBounds, screenOf } from './touchFixtures';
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
  /** What the slide stick shows while it is held or demonstrated (null by default: the idle drawing). */
  stick?: StickShown | null;
  /** Whether the idle slide stick is faded (false by default). */
  rest?: boolean;
  opacity?: ButtonOpacity;
}

const buttonsOf = (s: Scene) => layoutTouchButtons(s.screen ?? WIDE, s.mode ?? 'buttons', s.fuego ?? false, 'standard');
const draw = (s: Scene = {}) =>
  buttonsSvg({ buttons: buttonsOf(s), origin: s.origin ?? ORIGIN_WIDE, k: (s.screen ?? WIDE).k, drawn: s.drawn ?? LIVE, pressed: new Set(s.pressed ?? []), stick: s.stick ?? null, rest: s.rest ?? false, opacity: s.opacity ?? 'medium' });
const elements = (s: Scene = {}) => svgElements(draw(s).markup);
/** `tipHeld`: whether a finger holds the slide stick or its demonstration plays (the tip's outline is not drawn then). */
const tip = (button: Parameters<typeof tipSvg>[0]['button'], s: Scene & { grow?: number; alpha?: number; tipHeld?: boolean } = {}) =>
  svgElements(tipSvg({ buttons: buttonsOf(s), origin: s.origin ?? ORIGIN_WIDE, k: (s.screen ?? WIDE).k, drawn: s.drawn ?? LIVE, button, grow: s.grow ?? 0, alpha: s.alpha ?? 1, held: s.tipHeld ?? false }));

const num = (e: SvgElement, name: string) => Number(e.attrs[name]);
/** The elements of one button's group, in drawing order: its body, its outline, then its icon. */
const group = (els: SvgElement[], id: string) => els.filter((e) => e.id === id);
const bodyOf = (els: SvgElement[], id: string) => group(els, id).find((e) => 'data-body' in e.attrs)!;
const outlineOf = (els: SvgElement[], id: string) => group(els, id)[1]!;
const iconOf = (els: SvgElement[], id: string) => group(els, id).slice(2);

/** The slide stick's laid-out box. */
const stickOf = (screen: TouchScreen, layout: TouchLayout) => layoutTouchButtons(screen, 'stick', false, layout).find((x) => x.id === 'stick')!;

/** The slide stick's elements on SIXTEEN (k 4/3), the picture at the page's corner unless `origin` says. */
const stickEls = (s: Scene = {}) => group(elements({ screen: SIXTEEN, origin: { left: 0, top: 0 }, mode: 'stick', ...s }), 'stick');
const OFF = { left: 12, top: 30 };
/** The stick's colours: the dark casing, cream and amber. */
const BODY = '#1b2036';
const CREAM = '#fff3dc';
const AMBER = '#e8a33d';
/** The whole reach, on both sides. */
const REACH: StickReach = { left: { dead: 14, full: 41 }, right: { dead: 14, full: 41 } };
/** A stick that shows `push` under a finger: at (200, 230) game px, (266.67, 306.67) CSS px at k 4/3 with the picture at the page's corner. */
const shown = (push: number, more: Partial<StickShown> = {}): StickShown => ({ x: 200, y: 230, reach: REACH, push, own: push, finger: true, thumb: null, ...more });
/** The stick at `push` with this reach on its left, the whole reach on its right. */
const near = (push: number, dead: number, full: number) => stickEls({ stick: shown(push, { reach: { left: { dead, full }, right: REACH.right } }) });
const polygonPoints = (els: SvgElement[]) => els.filter((e) => e.tag === 'polygon').map((e) => e.attrs['points']);
/** A lit chevron's points twice over: its casing's and its own. */
const twice = (points: string) => [points, points];
/** A rect's [x, y, width, height]. */
const rectOf = (e: SvgElement) => [num(e, 'x'), num(e, 'y'), num(e, 'width'), num(e, 'height')];
const rects = (els: SvgElement[]) => els.filter((e) => e.tag === 'rect');
const arcs = (els: SvgElement[]) => els.filter((e) => e.tag === 'path');
/** What an element paints: its fill's and its stroke's alpha, each times its groups' opacity (an absent alpha is 1), none where it has no fill or stroke. */
const painted = (e: SvgElement) =>
  (['fill', 'stroke'] as const).filter((p) => (e.attrs[p] ?? 'none') !== 'none').map((p) => e.opacity * Number(e.attrs[`${p}-opacity`] ?? 1));
/** The stick's dark casing group: its rects, polylines and polygons in the casing's colour. */
const casingOf = (els: SvgElement[]) => group(els, 'stick').filter((e) => ['rect', 'polyline', 'polygon'].includes(e.tag) && (e.attrs['fill'] === BODY || e.attrs['stroke'] === BODY));
const idleEl = (tag: string, opacity: number, attrs: Record<string, string>) => ({ tag, id: 'stick', opacity, attrs });
/** The idle drawing on SIXTEEN, round (102, 286) CSS px, the picture at the page's corner: the casing at 0.5, then the light rails and chevrons and the ring. */
const IDLE = (() => {
  const round = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  const [left, right] = ['58.5,279 51.5,286 58.5,293', '145.5,279 152.5,286 145.5,293'];
  const casing = (x: string) => idleEl('rect', 0.5, { x, y: '280', width: '31', height: '12', rx: '6', ry: '6', fill: BODY });
  const under = (points: string) => idleEl('polyline', 0.5, { points, ...round, stroke: BODY, 'stroke-width': '7.5' });
  const rail = (x: string) => idleEl('rect', 1, { x, y: '283', width: '25', height: '6', rx: '3', ry: '3', fill: 'none', stroke: CREAM, 'stroke-width': '2', 'stroke-opacity': '0.35' });
  const chevron = (points: string) => idleEl('polyline', 1, { points, ...round, stroke: CREAM, 'stroke-width': '3', 'stroke-opacity': '0.6' });
  const ring = { cx: '102', cy: '286', r: '14' };
  return [
    casing('59'),
    under(left),
    casing('114'),
    under(right),
    rail('62'),
    chevron(left),
    rail('117'),
    chevron(right),
    idleEl('circle', 1, { ...ring, fill: 'none', stroke: BODY, 'stroke-width': '7', 'stroke-opacity': '0.5' }),
    idleEl('circle', 1, { ...ring, 'data-body': '', fill: CREAM, 'fill-opacity': '0.6', stroke: CREAM, 'stroke-width': '2', 'stroke-opacity': '0.6' }),
  ];
})();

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
    // Each scene, and for a stick scene the opacity of its dark casing at High: 0.5 * 1.5 idle (times 0.45 at rest), and 0.7 * 1.5 capped at 1
    // held, times 0.5 under the thumb with a push.
    const scenes: [Scene, number | null][] = [
      // Every button, three of them (and the pause button) pressed, then every one idle.
      [{ fuego: true, pressed: ['jump', 'claw', 'fuego', 'pause'] }, null],
      [{ fuego: true }, null],
      // The stick idle, idle at rest, held with no push, at half speed and at full speed.
      [{ mode: 'stick' }, 0.75],
      [{ mode: 'stick', rest: true }, 0.75 * 0.45],
      [{ mode: 'stick', stick: shown(0) }, 1],
      [{ mode: 'stick', stick: shown(0.5) }, 0.5],
      [{ mode: 'stick', stick: shown(-1) }, 0.5],
    ];
    for (const [scene, casing] of scenes) {
      const medium = elements({ ...scene, opacity: 'medium' });
      expect(medium.length).toBeGreaterThan(10);
      // Low is half, like the buttons, in all that is painted: the casing's groups too.
      const low = elements({ ...scene, opacity: 'low' });
      expect(low).toHaveLength(medium.length);
      let paints = 0;
      medium.forEach((e, i) => {
        paints += painted(e).length;
        expect([e.id, e.tag, i, painted(low[i]!)]).toEqual([e.id, e.tag, i, painted(e).map((v) => expect.closeTo(v / 2, 4))]);
      });
      expect(paints).toBeGreaterThan(10);
      const high = elements({ ...scene, opacity: 'high' });
      expect(high).toHaveLength(medium.length);
      let alphas = 0;
      medium.forEach((e, i) => {
        for (const name of ['fill-opacity', 'stroke-opacity']) {
          if (!(name in e.attrs)) {
            expect(high[i]!.attrs).not.toHaveProperty(name);
            continue;
          }
          alphas++;
          expect([e.id, e.tag, name, num(high[i]!, name)]).toEqual([e.id, e.tag, name, expect.closeTo(touchAlpha(num(e, name), 'high'), 3)]);
        }
      });
      expect(alphas).toBeGreaterThan(10);
      if (casing === null) continue;
      expect(casingOf(high).length).toBeGreaterThan(0);
      for (const e of casingOf(high)) expect(e.opacity, e.tag).toBeCloseTo(casing, 4);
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

  it('GDD-CTL-03 the idle stick is a ring with a rail and a chevron on each side, on a dark casing', () => {
    // SIXTEEN, k 4/3: the standard box's centre is (76.5, 214.5) game px = (102, 286) CSS px. The rail runs from the ring, 14, to full speed,
    // 41; its casing 2 wider on every side, its light line inside it. The chevron, 7 x 14, stands 6 past 41.
    const els = stickEls();
    expect(els).toHaveLength(10);
    expect(els).toEqual(IDLE);
    expect(els.some((e) => e.attrs['fill'] === AMBER || e.attrs['stroke'] === AMBER)).toBe(false);
    // Left and Right are not drawn in the stick mode; the layer's idle outline alpha is the stick's 0.35.
    const out = draw({ screen: SIXTEEN, origin: { left: 0, top: 0 }, mode: 'stick' });
    expect(out.drawnIds).toEqual(['stick', 'claw', 'jump', 'pause']);
    expect(out.alphas.idleOutline).toBe(0.35);
  });

  it('GDD-CTL-03 held, the stick is drawn at its centre and height, on a darker casing', () => {
    // (200, 230) game px at k 4/3 from the canvas corner (12, 30): (278.67, 336.67) CSS px.
    const els = stickEls({ origin: OFF, stick: shown(0) });
    expect(els).toHaveLength(10);
    const [casingL, underL, casingR, underR, railL, chevronL, railR, chevronR, ringCasing, ring] = els;
    expect([casingL!, casingR!].map((e) => [...rectOf(e), e.attrs['fill'], e.opacity])).toEqual([[235.67, 330.67, 31, 12, BODY, 0.7], [290.67, 330.67, 31, 12, BODY, 0.7]]);
    const [left, right] = ['235.17,329.67 228.17,336.67 235.17,343.67', '322.17,329.67 329.17,336.67 322.17,343.67'];
    expect([underL!, underR!].map((e) => [e.tag, e.attrs['points'], e.attrs['stroke'], e.opacity])).toEqual([['polyline', left, BODY, 0.7], ['polyline', right, BODY, 0.7]]);
    expect([railL!, railR!].map((e) => [...rectOf(e), e.attrs['stroke'], e.opacity])).toEqual([[238.67, 333.67, 25, 6, CREAM, 1], [293.67, 333.67, 25, 6, CREAM, 1]]);
    expect([chevronL!, chevronR!].map((e) => [e.attrs['points'], e.attrs['stroke'], num(e, 'stroke-opacity'), e.opacity])).toEqual([[left, CREAM, 0.75, 1], [right, CREAM, 0.75, 1]]);
    expect([num(ringCasing!, 'cx'), num(ringCasing!, 'cy'), ringCasing!.attrs['stroke'], num(ringCasing!, 'stroke-opacity')]).toEqual([278.67, 336.67, BODY, 0.7]);
    expect([num(ring!, 'cx'), num(ring!, 'cy'), num(ring!, 'r'), ring!.attrs['fill'], num(ring!, 'fill-opacity')]).toEqual([278.67, 336.67, 14, BODY, 0.45]);
    expect([ring!.attrs['stroke'], ring!.attrs['stroke-width'], num(ring!, 'stroke-opacity')]).toEqual([CREAM, '2', 0.75]);
    // The rest of the buttons stay where they were laid out.
    const still = elements({ screen: SIXTEEN, origin: OFF, mode: 'stick' });
    const live = elements({ screen: SIXTEEN, origin: OFF, mode: 'stick', stick: shown(0) });
    for (const id of ['jump', 'claw', 'pause']) expect(group(live, id), id).toEqual(group(still, id));
    // And with nothing to show the ring is on the row again (the laid-out box's centre).
    const idle = bodyOf(stickEls({ origin: OFF, stick: null }), 'stick');
    expect([num(idle, 'cx'), num(idle, 'cy')]).toEqual([114, 316]);
  });

  it('GDD-CTL-03 a push fills the rail on its side alone and lights that chevron', () => {
    // The centre is (266.67, 306.67) CSS px.
    const els = stickEls({ stick: shown(0.5) });
    expect(els).toHaveLength(8);
    const [casing, under, rail, fill, lit] = els;
    // Under the finger the casing is at 0.7 * 0.5 and the light rail, fill and chevron at 0.5.
    expect([...rectOf(casing!), casing!.attrs['fill'], casing!.opacity]).toEqual([278.67, 300.67, 31, 12, BODY, 0.35]);
    const points = '318.67,306.67 308.67,294.67 308.67,318.67';
    expect([under!.tag, under!.attrs['points'], under!.attrs['fill'], under!.attrs['stroke'], under!.attrs['stroke-width'], under!.attrs['stroke-linejoin'], under!.opacity]).toEqual(['polygon', points, BODY, BODY, '4', 'round', 0.35]);
    expect([...rectOf(rail!), rail!.attrs['stroke'], rail!.opacity]).toEqual([281.67, 303.67, 25, 6, CREAM, 0.5]);
    expect([...rectOf(fill!), num(fill!, 'rx'), fill!.attrs['fill'], num(fill!, 'fill-opacity'), fill!.opacity]).toEqual([280.67, 302.67, 13.5, 8, 4, AMBER, 0.9, 0.5]);
    expect([lit!.tag, lit!.attrs['points'], lit!.attrs['fill'], num(lit!, 'fill-opacity'), lit!.opacity]).toEqual(['polygon', points, AMBER, 0.9, 0.5]);
    expect(rectOf(stickEls({ stick: shown(0.25) })[3]!)).toEqual([280.67, 302.67, 6.75, 8]);
    // To the left, the mirror: nothing on the right.
    const left = stickEls({ stick: shown(-0.75) });
    expect(left).toHaveLength(8);
    const mirrored = '214.67,306.67 224.67,294.67 224.67,318.67';
    expect([left[1]!.attrs['points'], left[4]!.attrs['points']]).toEqual([mirrored, mirrored]);
    expect(rectOf(left[0]!)).toEqual([223.67, 300.67, 31, 12]);
    expect(rectOf(left[3]!)).toEqual([232.42, 302.67, 20.25, 8]);
    // Each side by its own reach: a shorter one on the other side changes nothing.
    expect(stickEls({ stick: shown(-0.75, { reach: { left: REACH.left, right: { dead: 8, full: 16 } } }) })).toEqual(left);
    // Not under a finger: only the thumb halves it.
    const free = stickEls({ stick: shown(0.25, { finger: false }) });
    expect(free).toHaveLength(8);
    expect(free.map((e) => e.opacity)).toEqual([0.7, 0.7, 1, 1, 1, 1, 1, 1]);
    expect(rectOf(free[3]!)).toEqual([280.67, 302.67, 6.75, 8]);
    // All else is as under a finger, at a walk and at full speed: the demonstration plays with none.
    const drawing = (s: StickShown) => stickEls({ stick: s }).map((e) => [e.tag, e.attrs]);
    for (const push of [0.25, 1]) expect(drawing(shown(push, { finger: false })), `push ${push}`).toEqual(drawing(shown(push)));
  });

  it('GDD-CTL-03 the ring shows the push from its far side', () => {
    const half = arcs(stickEls({ stick: shown(0.5) }));
    expect(half.map((e) => [e.attrs['d'], e.attrs['fill'], e.attrs['stroke'], num(e, 'stroke-width'), num(e, 'stroke-opacity'), e.opacity])).toEqual([['M 266.67 320.67 A 14 14 0 0 1 266.67 292.67', 'none', AMBER, 5, 0.95, 1]]);
    const arc = (push: number) => arcs(stickEls({ stick: shown(push) })).map((e) => [e.attrs['d'], num(e, 'stroke-width')]);
    expect(arc(0.25)).toEqual([['M 256.77 316.57 A 14 14 0 0 1 256.77 296.77', 3]]);
    // Three quarters round, the long way.
    expect(arc(-0.75)).toEqual([['M 256.77 296.77 A 14 14 0 1 1 256.77 316.57', 5]]);
    // Thin up to the walk's end, 0.35, and thicker past it.
    expect([0.34, 0.35, 0.36, -0.35].map((push) => arc(push)[0]![1])).toEqual([3, 3, 5, 3]);
    expect(arc(0)).toEqual([]);
    const els = stickEls({ stick: shown(0.5) });
    const ring = bodyOf(els, 'stick');
    expect([ring.attrs['fill'], ring.attrs['stroke'], ring.attrs['stroke-width'], num(ring, 'stroke-opacity')]).toEqual([BODY, CREAM, '2', 0.75]);
    expect(els[els.indexOf(ring) - 1]!.attrs['stroke-width']).toBe('7');
    // The thumb leaves the ring, so neither it nor its casing or arc is halved; the arc is drawn last, over the casing.
    expect(els.slice(5).map((e) => [e.tag, e.opacity])).toEqual([['circle', 1], ['circle', 1], ['path', 1]]);
    // The finger's own push alone decides the arc: the rail is filled by the push.
    const none = stickEls({ stick: shown(0.5, { own: 0 }) });
    expect(arcs(none)).toEqual([]);
    expect(rectOf(none[3]!)).toEqual([280.67, 302.67, 13.5, 8]);
  });

  it('GDD-CTL-03 at full speed the ring is amber with a dot and the rail is full', () => {
    for (const [push, x] of [[-1, 225.67], [1, 280.67]] as const) {
      const els = stickEls({ stick: shown(push) });
      const fill = rects(els).filter((e) => e.attrs['fill'] === AMBER);
      expect(fill.map(rectOf)).toEqual([[x, 302.67, 27, 8]]);
      const ring = bodyOf(els, 'stick');
      expect([ring.attrs['stroke'], num(ring, 'stroke-width'), num(ring, 'stroke-opacity')]).toEqual([AMBER, 5, 0.95]);
      expect(els[els.indexOf(ring) - 1]!.attrs['stroke-width']).toBe('9');
      const dot = els[els.indexOf(ring) + 1]!;
      expect([dot.tag, num(dot, 'cx'), num(dot, 'cy'), num(dot, 'r'), dot.attrs['fill'], num(dot, 'fill-opacity')]).toEqual(['circle', 266.67, 306.67, 6.5, AMBER, 0.95]);
      expect(arcs(els)).toEqual([]);
      // Under the finger too the ring, its casing and the dot are not halved.
      expect(els.slice(5).map((e) => [e.tag, e.opacity])).toEqual([['circle', 1], ['circle', 1], ['circle', 1]]);
    }
  });

  it('GDD-CTL-03 where full speed comes sooner the rail is shorter, or not there', () => {
    // Full speed at 16: a rail 2 wide, its casing 6, and no room for the light line.
    const short = near(-1, 8, 16);
    expect(rects(short).map(rectOf)).toEqual([[248.67, 300.67, 6, 12], [250.67, 302.67, 2, 8]]);
    expect(polygonPoints(short)).toEqual(twice('239.67,306.67 249.67,294.67 249.67,318.67'));
    // At 8 the rail would lie inside the ring.
    const inside = near(-0.5, 4, 8);
    expect(inside).toHaveLength(5);
    expect(rects(inside)).toEqual([]);
    expect(polygonPoints(inside)).toEqual(twice('247.67,306.67 257.67,294.67 257.67,318.67'));
    // At 14 it would be 0 wide.
    const none = near(-0.5, 7, 14);
    expect(rects(none)).toEqual([]);
    expect(polygonPoints(none)).toEqual(twice('241.67,306.67 251.67,294.67 251.67,318.67'));
    // At 15 a casing and a fill, and still no light line, which is 1 inside the rail on every side; at 17 it is there.
    expect(rects(near(-1, 7.5, 15)).map(rectOf)).toEqual([[249.67, 300.67, 5, 12], [251.67, 302.67, 1, 8]]);
    const room = rects(near(-1, 8.5, 17)).filter((e) => e.attrs['fill'] === 'none');
    expect(room.map(rectOf)).toEqual([[250.67, 303.67, 1, 6]]);
    // The fill starts from this side's own dead zone: to 10 + 0.5 * 20 = 20.
    expect(rects(near(-0.5, 10, 30)).filter((e) => e.attrs['fill'] === AMBER).map(rectOf)).toEqual([[246.67, 302.67, 6, 8]]);
    // With nothing pushed the near side has its chevron and no rail, and the other side its own.
    const idle = near(0, 4, 8);
    expect(rects(idle).map(rectOf)).toEqual([[278.67, 300.67, 31, 12], [281.67, 303.67, 25, 6]]);
    expect(idle.filter((e) => e.tag === 'polyline').map((e) => e.attrs['points'])).toEqual([
      '256.17,299.67 249.17,306.67 256.17,313.67',
      '310.17,299.67 317.17,306.67 310.17,313.67',
      '256.17,299.67 249.17,306.67 256.17,313.67',
      '310.17,299.67 317.17,306.67 310.17,313.67',
    ]);
  });

  it('GDD-CTL-03 no element of the stick has a size of 0 or less', () => {
    // A negative width is an error in the browser's console. A finger lands every quarter of a CSS px out to 60 from the screen's own edge,
    // where the reach is shortened.
    const bad: string[] = [];
    const pushes = [0, ...[0.15, 0.35, 0.5, 0.85, 1].flatMap((p) => [p, -p])];
    for (const layout of ['standard', 'mirrored'] as const) {
      const mirrored = layout === 'mirrored';
      const buttons = layoutTouchButtons(SIXTEEN, 'stick', false, layout);
      for (let i = 0; i <= 240; i++) {
        const x = mirrored ? SIXTEEN.screenRight - i / 4 / SIXTEEN.k : SIXTEEN.screenLeft + i / 4 / SIXTEEN.k;
        const reach = stickReach(x, SIXTEEN, mirrored);
        for (const push of pushes) {
          const { markup } = buttonsSvg({ buttons, origin: { left: 0, top: 0 }, k: SIXTEEN.k, drawn: LIVE, pressed: new Set(), stick: shown(push, { x, reach }), rest: false, opacity: 'medium' });
          for (const e of group(svgElements(markup), 'stick')) {
            for (const name of ['width', 'height', 'r', 'rx']) {
              if (name in e.attrs && !(num(e, name) > 0)) bad.push(`${layout} ${i / 4} from the edge, push ${push}: ${e.tag} ${name} ${e.attrs[name]}`);
            }
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('GDD-CTL-03 the demonstration draws a thumb over the stick, whatever the Button opacity', () => {
    const demo = shown(0.25, { finger: false, thumb: 24 });
    const thumbOf = (opacity: ButtonOpacity) => stickEls({ stick: demo, opacity }).slice(-2);
    const [disc, edge] = thumbOf('medium');
    // 24 CSS px right of the centre: 266.67 + 24.
    const at = { cx: '290.67', cy: '306.67', r: '20' };
    expect([disc, edge]).toEqual([
      { tag: 'circle', id: 'stick', opacity: 1, attrs: { ...at, fill: CREAM, 'fill-opacity': '0.45', stroke: BODY, 'stroke-opacity': '0.8', 'stroke-width': '5' } },
      { tag: 'circle', id: 'stick', opacity: 1, attrs: { ...at, fill: 'none', stroke: CREAM, 'stroke-width': '2' } },
    ]);
    for (const opacity of ['low', 'high'] as const) expect(thumbOf(opacity), opacity).toEqual([disc, edge]);
    // Under a finger that rests: the rail shows the shown thumb's push, the ring the finger's own, none.
    const rests = stickEls({ stick: shown(1, { own: 0, thumb: 41 }) });
    expect(rests.slice(-2).map((e) => [e.tag, num(e, 'cx'), num(e, 'r')])).toEqual([['circle', 307.67, 20], ['circle', 307.67, 20]]);
    expect(rects(rests).map((e) => [num(e, 'width'), e.opacity])).toEqual([[31, 0.35], [25, 0.5], [27, 0.5]]);
    const ring = bodyOf(rests, 'stick');
    expect([ring.attrs['fill'], ring.attrs['stroke'], ring.attrs['stroke-width']]).toEqual([BODY, CREAM, '2']);
    expect(arcs(rests)).toEqual([]);
    expect(rests.some((e) => e.tag === 'circle' && num(e, 'r') === 6.5)).toBe(false);
    // With no thumb there is none.
    expect(stickEls({ stick: shown(0.25, { finger: false }) }).filter((e) => e.tag === 'circle' && num(e, 'r') === 20)).toEqual([]);
  });

  it('GDD-CTL-03 the idle stick at rest is drawn at 0.45, in play alone', () => {
    const rest = stickEls({ rest: true });
    // The casing's 0.5 at 0.45 of itself, every other element at 0.45, and nothing else changed.
    expect(rest.map((e) => e.opacity)).toEqual(IDLE.map((e) => expect.closeTo(e.opacity * 0.45, 9)));
    expect(rest.slice(0, 4).map((e) => e.opacity)).toEqual(Array(4).fill(expect.closeTo(0.225, 9)));
    expect(rest.map((e) => [e.tag, e.attrs])).toEqual(IDLE.map((e) => [e.tag, e.attrs]));
    const faded = elements({ screen: SIXTEEN, mode: 'stick', rest: true });
    const still = elements({ screen: SIXTEEN, mode: 'stick' });
    for (const id of ['jump', 'claw', 'pause']) expect(group(faded, id), id).toEqual(group(still, id));
    // The preview is never faded.
    expect(stickEls({ drawn: PREVIEW, rest: true })).toEqual(IDLE);
  });

  it('GDD-CTL-03 the preview draws the idle stick at its place', () => {
    const preview = stickEls({ drawn: PREVIEW, stick: null });
    expect(preview).toEqual(stickEls());
    expect(preview).toEqual(IDLE);
  });

  it("GDD-CTL-03 the stick's alphas follow the Button opacity", () => {
    const low = stickEls({ opacity: 'low' });
    expect(casingOf(low).map((e) => e.opacity)).toEqual([0.25, 0.25, 0.25, 0.25]);
    expect([num(low[4]!, 'stroke-opacity'), num(low[5]!, 'stroke-opacity')]).toEqual([0.175, 0.3]);
    expect([num(bodyOf(low, 'stick'), 'fill-opacity'), num(bodyOf(low, 'stick'), 'stroke-opacity')]).toEqual([0.3, 0.3]);
    // Held with a push: the casing, fill, lit chevron and arc.
    const dim = stickEls({ opacity: 'low', stick: shown(0.5) });
    expect(casingOf(dim).map((e) => e.opacity)).toEqual([0.175, 0.175]);
    expect([num(dim[3]!, 'fill-opacity'), num(dim[4]!, 'fill-opacity'), num(arcs(dim)[0]!, 'stroke-opacity')]).toEqual([0.45, 0.45, 0.475]);
    // Capped at 1: 0.7 * 1.5 for the casing (then halved under the thumb) and 0.9 * 1.5 for the fill.
    const high = stickEls({ opacity: 'high', stick: shown(0.5) });
    expect(casingOf(high).map((e) => e.opacity)).toEqual([0.5, 0.5]);
    expect([num(high[2]!, 'stroke-opacity'), num(high[3]!, 'fill-opacity'), num(bodyOf(high, 'stick'), 'fill-opacity')]).toEqual([0.525, 1, 0.675]);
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
    const small = svgElements(buttonsSvg({ buttons: [{ id: 'pause', shape: 'square', x: 0, y: 0, w: 10, h: 10 }], origin: { left: 0, top: 0 }, k: 1, drawn: LIVE, pressed: new Set(), stick: null, rest: false, opacity: 'medium' }).markup);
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

  it("GDD-CTL-03 the tip's outline hugs the idle stick and is not drawn while it is held or shown", () => {
    // SIXTEEN: the box's centre is (102, 286) CSS px and the idle drawing 108.5 x 35, grown by the tip's margin (2 game px = 2.667 CSS px) on
    // each side, and rounded by half its height.
    const g = 2 * (4 / 3);
    const opts = { screen: SIXTEEN, origin: { left: 0, top: 0 }, mode: 'stick' as const };
    const [pill, ...more] = tip('move', opts);
    expect(more).toEqual([]);
    expect([pill!.tag, ...rectOf(pill!), num(pill!, 'rx')]).toEqual(['rect', 45.08, 265.83, 113.83, 40.33, 20.17]);
    expect(pill!.attrs).toHaveProperty('data-tip');
    expect(pill!.attrs['stroke-dasharray']).toBe('5.33 4');
    // Grown with the tip.
    expect(num(tip('move', { ...opts, grow: 1 })[0]!, 'width')).toBeCloseTo(108.5 + 2 * (2 + 2) * (4 / 3), 2);
    // Asked for by its own id, the stick keeps the grown pill round its laid-out box (164 x 76 CSS px at x 20 on SIXTEEN).
    const [own] = tip('stick', opts);
    expect([own!.tag, num(own!, 'x'), num(own!, 'width'), num(own!, 'height'), num(own!, 'rx')]).toEqual(['rect', expect.closeTo(20 - g, 2), expect.closeTo(164 + 2 * g, 2), expect.closeTo(76 + 2 * g, 2), expect.closeTo(38 + g, 2)]);
    // While a finger holds the stick or its demonstration plays: no outline.
    expect(tip('move', { ...opts, tipHeld: true })).toEqual([]);
    // Not outside play.
    expect(tip('move', { ...opts, drawn: PREVIEW })).toEqual([]);
  });

  it("GDD-CTL-03 stickDrawing is the idle drawing's area: 108.5 x 35 CSS px round the box's centre", () => {
    // SIXTEEN, k 4/3: half the width is 41 + 6 + 3.5 + 3.75 = 54.25 CSS px and the height 28 + 7 = 35: 81.375 x 26.25 game px, centred on the
    // laid-out box's (76.5, 214.5).
    const area = stickDrawing(stickOf(SIXTEEN, 'standard'), SIXTEEN.k);
    expect(area).toEqual({ x: expect.closeTo(35.8125, 9), y: expect.closeTo(201.375, 9), w: expect.closeTo(81.375, 9), h: expect.closeTo(26.25, 9) });
    // It is the box round what is drawn.
    for (const screen of [SIXTEEN, WIDE, TABLET]) {
      for (const layout of ['standard', 'mirrored'] as const) {
        const { markup } = buttonsSvg({ buttons: layoutTouchButtons(screen, 'stick', false, layout), origin: { left: 0, top: 0 }, k: screen.k, drawn: LIVE, pressed: new Set(), stick: null, rest: false, opacity: 'medium' });
        const bounds = drawnBounds(group(svgElements(markup), 'stick'));
        const a = stickDrawing(stickOf(screen, layout), screen.k);
        expect(bounds, `k ${screen.k} ${layout}`).toEqual({ x0: expect.closeTo(a.x * screen.k, 2), y0: expect.closeTo(a.y * screen.k, 2), x1: expect.closeTo((a.x + a.w) * screen.k, 2), y1: expect.closeTo((a.y + a.h) * screen.k, 2) });
      }
    }
    // The tip's outline at no growth is that area grown by the tip's margin, on the page (the picture at its corner).
    const [pill] = tip('move', { screen: SIXTEEN, origin: { left: 0, top: 0 }, mode: 'stick' });
    const g = TIPS.marginPx * SIXTEEN.k;
    expect(num(pill!, 'x')).toBeCloseTo(area.x * SIXTEEN.k - g, 2);
    expect(num(pill!, 'y')).toBeCloseTo(area.y * SIXTEEN.k - g, 2);
    expect(num(pill!, 'width')).toBeCloseTo(area.w * SIXTEEN.k + 2 * g, 2);
    expect(num(pill!, 'height')).toBeCloseTo(area.h * SIXTEEN.k + 2 * g, 2);
  });

  it("GDD-CTL-03 nothing of the stick is drawn above Jump's top, on any screen, at any step", () => {
    const screens: [string, TouchScreen][] = [...SCREENS, ['640 x 360 with a 40 px bottom inset', screenOf(640, 360, { bottom: 40 })], ['1280 x 720', screenOf(1280, 720)]];
    let closest = Infinity;
    for (const [name, screen] of screens) {
      for (const layout of ['standard', 'mirrored'] as const) {
        const buttons = layoutTouchButtons(screen, 'stick', false, layout);
        const track = buttons.find((b) => b.id === 'stick')!;
        const jump = buttons.find((b) => b.id === 'jump')!;
        /** How far below Jump's top the highest thing of the stick is drawn, in CSS px. */
        const below = (held: { x: number; y: number } | null, stick: number, demo: number | null) => {
          const show = stickShown(track, screen, layout === 'mirrored', { live: true, held, stick, demo });
          const { markup } = buttonsSvg({ buttons, origin: { left: 0, top: 0 }, k: screen.k, drawn: LIVE, pressed: new Set(), stick: show, rest: false, opacity: 'medium' });
          return drawnBounds(group(svgElements(markup), 'stick')).y0 - jump.y * screen.k;
        };
        const fingers = [0, 100, 150, 200, 260].map((downY) => ({ x: 240, y: stickHeldY(downY, screen) }));
        let least = Infinity;
        for (let demo = 0; demo < DEMO_STEPS; demo++) {
          for (const held of [null, ...fingers]) least = Math.min(least, below(held, 0, demo));
        }
        for (const held of fingers) {
          for (const push of [0, 1]) least = Math.min(least, below(held, push, null));
        }
        expect(least, `${name} ${layout}`).toBeGreaterThanOrEqual(0);
        closest = Math.min(closest, least);
      }
    }
    // Held with half a px to spare, not by a wide margin.
    expect(closest).toBeCloseTo(0.5, 6);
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
    const els = svgElements('<g data-id="a" opacity="0.5"><circle data-body="" cx="1.5" r="2"/><g opacity="0.2"><line x1="1"/></g><rect x="7"/></g><g data-id="b"><rect x="3"/></g><rect y="4"/>');
    expect(els).toEqual([
      { tag: 'circle', attrs: { 'data-body': '', cx: '1.5', r: '2' }, id: 'a', opacity: 0.5 },
      // A group inside a group keeps its id, and their opacities multiply.
      { tag: 'line', attrs: { x1: '1' }, id: 'a', opacity: expect.closeTo(0.1, 9) },
      { tag: 'rect', attrs: { x: '7' }, id: 'a', opacity: 0.5 },
      { tag: 'rect', attrs: { x: '3' }, id: 'b', opacity: 1 },
      { tag: 'rect', attrs: { y: '4' }, id: null, opacity: 1 },
    ]);
    // Not an element, not an attribute: a comment, and a value with no name.
    expect(svgElements('<!-- a note --><rect ="9" x="3"/>')).toEqual([{ tag: 'rect', attrs: { x: '3' }, id: null, opacity: 1 }]);
  });
});
