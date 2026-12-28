// GDD-UI-01 and GDD-WLD-04: the hilo counter in the top right of the HUD, and the serape colours the hilos take. Pure data,
// no Phaser, so it can be unit tested. The scene draws whatever this returns.
import { BASE_WIDTH, PROPS_ART } from '../config/tuning';

/** Placeholder serape stripes (GDD-WLD-04): red, yellow, green, blue, pink. The blue is lighter than the poncho's so it shows on the blue tiles. */
export const HILO_COLOURS = [0xb94842, 0xe8b83a, 0x4e9a4a, 0x6f8fd8, 0xe07aa8] as const;

/** The colour of the hilo at `index` in the level's list: the stripes in turn. */
export const hiloColour = (index: number): number => HILO_COLOURS[index % HILO_COLOURS.length]!;

/**
 * GDD-UI-01: the counter's right edge is `margin` from the screen's right edge, or `pauseGap` left of the pause button on touch.
 * GDD-ART-07: its text's capitals start at `textTop`; the spool icon is `iconSize` wide, `iconGap` left of the text.
 */
export const HILO_HUD = { margin: 8, pauseGap: 6, textTop: 9, iconSize: PROPS_ART.hilo.frame.w, iconGap: 4 } as const;

/** "collected/total", e.g. "12/20". */
export const hiloCounterText = (taken: number, total: number): string => `${taken}/${total}`;

/**
 * Where the counter's right edge is: against the pause button when there is one and it is on the picture, else against the picture's edge
 * (GDD-UI-01: on a wide phone the pause button sits on the bar, and the counter stays on the picture).
 */
export const hiloCounterRight = (pause: { x: number } | undefined): number =>
  pause ? Math.min(BASE_WIDTH - HILO_HUD.margin, pause.x - HILO_HUD.pauseGap) : BASE_WIDTH - HILO_HUD.margin;

/**
 * Where the counter goes with its right edge at `right` and its text `width` px wide: the text's top right (its origin) at x, y, and the
 * middle of the spool icon, level with the middle of the capitals (8 px tall). `insetTop` is how far a notch reaches into the picture's top.
 */
export const hiloPlace = (right: number, width: number, insetTop = 0) => ({
  x: right,
  y: HILO_HUD.textTop + insetTop,
  iconX: right - width - HILO_HUD.iconGap - HILO_HUD.iconSize / 2,
  iconY: HILO_HUD.textTop + insetTop + 4,
});
