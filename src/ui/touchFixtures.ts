// Screens the touch layout tests share (GDD-CTL-03): a phone's viewport, its safe area and the canvas fitted into it, in CSS px.
import { BASE_HEIGHT, BASE_WIDTH } from '../config/tuning';
import type { Box } from './safeArea';
import { touchScreen, type TouchScreen } from './touchLayout';

/** A `width` x `height` viewport with the 16:9 canvas fitted into it and centred, and the safe area `inset` CSS px in from each side. */
export function screenOf(width: number, height: number, inset: Partial<Box> = {}): TouchScreen {
  const canvasWidth = Math.min(width, (height * BASE_WIDTH) / BASE_HEIGHT);
  const canvasHeight = (canvasWidth * BASE_HEIGHT) / BASE_WIDTH;
  const left = (width - canvasWidth) / 2;
  const top = (height - canvasHeight) / 2;
  const canvas = { left, right: left + canvasWidth, top, bottom: top + canvasHeight, width: canvasWidth };
  const safe = { left: inset.left ?? 0, right: width - (inset.right ?? 0), top: inset.top ?? 0, bottom: height - (inset.bottom ?? 0) };
  return touchScreen(safe, canvas);
}

/** An 844 x 390 phone with no insets: the canvas is 693.333 wide with a 75.333 bar each side, 1.44444 CSS px per game px. */
export const WIDE = screenOf(844, 390);
/** The same phone with a 47 px cutout each side and a 21 px home indicator. */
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
