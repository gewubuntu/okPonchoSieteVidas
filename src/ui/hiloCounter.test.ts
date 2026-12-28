import { describe, expect, it } from 'vitest';
import { HILO_COLOURS, HILO_HUD, hiloColour, hiloCounterRight, hiloCounterText, hiloPlace } from './hiloCounter';
import { textWidth } from './pixelFont';
import { SIXTEEN, WIDE } from './touchFixtures';
import { layoutTouchButtons } from './touchLayout';

describe('GDD-UI-01 hilo counter', () => {
  it('reads collected/total', () => {
    expect(hiloCounterText(0, 20)).toBe('0/20');
    expect(hiloCounterText(12, 20)).toBe('12/20');
  });

  it('ends 8 px from the right edge, or 6 px left of the pause button on touch', () => {
    expect(hiloCounterRight(undefined)).toBe(472);
    expect(hiloCounterRight({ x: 446 })).toBe(440);
  });

  it('GDD-UI-01 the counter stays on the picture when the pause button sits on the bar', () => {
    const wide = layoutTouchButtons(WIDE).find((b) => b.id === 'pause')!;
    const sixteen = layoutTouchButtons(SIXTEEN).find((b) => b.id === 'pause')!;
    expect(wide.x).toBeCloseTo(490.62, 2); // past the picture's right edge, on the bar
    expect(sixteen.x).toBeCloseTo(435, 6); // on the picture
    expect(hiloCounterRight(wide)).toBe(480 - HILO_HUD.margin);
    expect(hiloCounterRight(sixteen)).toBeCloseTo(429, 6); // 435 - 6
    expect(hiloCounterRight(undefined)).toBe(480 - HILO_HUD.margin);
  });

  it('takes the serape colours in turn: red, yellow, green, blue, pink, then red again', () => {
    const colours = [0, 1, 2, 3, 4, 5].map(hiloColour);
    expect(colours).toEqual([0xb94842, 0xe8b83a, 0x4e9a4a, 0x6f8fd8, 0xe07aa8, 0xb94842]);
    expect(HILO_COLOURS).toHaveLength(5);
  });

  it('GDD-ART-07 the text ends at the right edge with its capitals\' top at 9, the spool\'s left edge 16 px left of the text and its middle at 13', () => {
    expect(HILO_HUD).toEqual({ margin: 8, pauseGap: 6, textTop: 9, iconSize: 12, iconGap: 4 });
    // "12/50" in the pixel font is 31 px wide: at 472 its left edge is at 441, so the 12 px spool is at 425 to 437.
    expect(textWidth('12/50')).toBe(31);
    expect(hiloPlace(hiloCounterRight(undefined), 31)).toEqual({ x: 472, y: 9, iconX: 431, iconY: 13 });
    // Left of a pause button at 446 the counter ends at 440.
    expect(hiloPlace(hiloCounterRight({ x: 446 }), 31)).toEqual({ x: 440, y: 9, iconX: 399, iconY: 13 });
    // A notch 18 px into the picture's top moves both down by it.
    expect(hiloPlace(472, 31, 18)).toEqual({ x: 472, y: 27, iconX: 431, iconY: 31 });
  });
});
