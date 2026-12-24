// Screens the touch layout tests share (GDD-CTL-03): a phone's viewport, its safe area and the canvas fitted into it, in CSS px.
import { BASE_HEIGHT, BASE_WIDTH, TOUCH } from '../config/tuning';
import type { TouchLayout } from '../sim/settings';
import type { Box } from './safeArea';
import type { SvgElement } from './touchSvg';
import { touchScreen, type TouchButton, type TouchButtonId, type TouchMode, type TouchScreen } from './touchLayout';

/** A `width` x `height` viewport with the 16:9 canvas fitted into it and centred, and the safe area `inset` CSS px in from each side. */
export function screenOf(width: number, height: number, inset: Partial<Box> = {}): TouchScreen {
  const canvasWidth = Math.min(width, (height * BASE_WIDTH) / BASE_HEIGHT);
  const canvasHeight = (canvasWidth * BASE_HEIGHT) / BASE_WIDTH;
  const left = (width - canvasWidth) / 2;
  const top = (height - canvasHeight) / 2;
  const canvas = { left, right: left + canvasWidth, top, bottom: top + canvasHeight, width: canvasWidth };
  const safe = { left: inset.left ?? 0, right: width - (inset.right ?? 0), top: inset.top ?? 0, bottom: height - (inset.bottom ?? 0) };
  return touchScreen(safe, canvas, { right: width, bottom: height });
}

/** An 844 x 390 phone with no insets: the canvas is 693.333 wide with a 75.333 bar each side, 1.44444 CSS px per game px. */
export const WIDE = screenOf(844, 390);
/** The same phone with a 47 px cutout each side and a 21 px home indicator (47 / 47 / 21): the row ignores the 21, so its centre line is 316 CSS px down. */
export const WIDE_NOTCH = screenOf(844, 390, { left: 47, right: 47, bottom: 21 });
/** A 640 x 360 phone: 16:9, no bars, 1.33333 CSS px per game px. */
export const SIXTEEN = screenOf(640, 360);
/** A 1024 x 768 tablet: the canvas is 576 tall with a 96 px bar above and below, 2.13333 CSS px per game px. */
export const TABLET = screenOf(1024, 768);

/** Every fixture, with a name for the failing message. */
export const SCREENS: readonly [string, TouchScreen][] = [
  ['WIDE', WIDE],
  ['WIDE_NOTCH', WIDE_NOTCH],
  ['SIXTEEN', SIXTEEN],
  ['TABLET', TABLET],
];

/**
 * The square buttons as they were before 0.14.13, kept as a fixture: the claim, zone and finger tests were written on their boxes. Jump
 * bottom-right with the claw button beside it (and the Fuego button above that, while in Fuego), the pause button top-right, and the left
 * thumb zone, which holds either the left and right buttons or one slide stick as wide as both. `cssPerVirtualPx` is how big one game pixel is
 * on the player's screen: a button is never smaller than TOUCH.minCssPx there, so on a small screen it grows. In the mirrored layout every
 * button but the pause button is at its mirror image across the screen's vertical middle, with the left button still left of the right button.
 * Every box is a square, as it was drawn; no safe-area insets.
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

/**
 * The box round everything `els` draw, in their CSS px, the strokes included (half a stroke's width past the shape). A path, the slide stick's
 * ring arc, is left out: it lies on the ring's own circle, its line (at most 5 wide) inside the ring's casing (7 wide).
 */
export function drawnBounds(els: readonly SvgElement[]): { x0: number; y0: number; x1: number; y1: number } {
  if (els.length === 0) throw new Error('drawnBounds: nothing drawn');
  const out = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const add = (x: number, y: number, half: number) => {
    out.x0 = Math.min(out.x0, x - half);
    out.y0 = Math.min(out.y0, y - half);
    out.x1 = Math.max(out.x1, x + half);
    out.y1 = Math.max(out.y1, y + half);
  };
  for (const e of els) {
    const at = (name: string) => Number(e.attrs[name]);
    const half = (e.attrs['stroke'] ?? 'none') === 'none' ? 0 : at('stroke-width') / 2;
    if (e.tag === 'circle') {
      add(at('cx') - at('r'), at('cy') - at('r'), half);
      add(at('cx') + at('r'), at('cy') + at('r'), half);
    } else if (e.tag === 'rect') {
      add(at('x'), at('y'), half);
      add(at('x') + at('width'), at('y') + at('height'), half);
    } else if (e.tag === 'polygon' || e.tag === 'polyline') {
      for (const point of e.attrs['points']!.split(' ')) {
        const [x, y] = point.split(',');
        add(Number(x), Number(y), half);
      }
    } else if (e.tag !== 'path') {
      throw new Error(`drawnBounds: a ${e.tag}`);
    }
  }
  return out;
}
