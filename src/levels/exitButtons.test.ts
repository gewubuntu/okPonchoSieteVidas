import { describe, expect, it } from 'vitest';
import { CAMERA, EXIT, TILE } from '../config/tuning';
import type { TouchLayout, TouchMovement } from '../sim/settings';
import { cameraLimitsAt, followCamera } from '../ui/camera';
import { SIXTEEN, WIDE, WIDE_NOTCH } from '../ui/touchFixtures';
import { buttonBand, layoutTouchButtons, overlapsBox } from '../ui/touchLayout';
import { stickDrawing } from '../ui/touchSvg';
import { LEVELS } from './index';

// GDD-WLD-03 "Exit", GDD-CTL-03: where each level's exit lies against the touch controls, over the real level data (L-014, rules/levels.md). Poncho
// has walked right to the exit, so the camera holds him on the dead zone's edge sideways (`followCamera` from far on the left, as the validator's
// `buttonProblems` has it) and his feet on the line `CAMERA.upFeet` up and down, within the limits of his column (`cameraLimitsAt`). The exit's
// box (16 x 48, its middle at `exit.x`, its bottom on `exit.y`) is on screen less that scroll. Worked by hand (L-077):
//   0-1: the exit at x 1400 in a 1440 px level of 17 rows: the scroll is 1440 - 480 = 960 sideways and 0 up and down (limits 0 to 0), so the box is
//        x 432 to 448, y 176 to 224, 44 px below the band's line (180). On SIXTEEN standard Jump overlaps it (its centre 432, 214.5, radius 34.5);
//        mirrored the slide stick (its box's middle 403.5, its drawing 108.5 * 0.75 = 81.4 wide: to 444.2, over 432), or with the arrow buttons
//        Right (its centre 480 - 58 * 0.75 = 436.5, radius 28.5).
//   1-1: the exit at x 2792 in a 2880 px level of 17 rows: the scroll 2400, the box x 384 to 400, y 176 to 224. On SIXTEEN standard Claw (its
//        centre 480 - 157 * 0.75 = 362.25, y 211.5, radius 26.25: 384 - 362.25 = 21.75 < 26.25) and Jump (432 - 400 = 32 < 34.5).
// Only the real levels with an exit are listed: the boss arenas have none (beating the boss clears them), and the test levels are not played.
const SCREENS = { SIXTEEN, WIDE, WIDE_NOTCH } as const;

type Entry = (typeof LEVELS)[number];
const entries = LEVELS.filter((e) => !e.test && e.level.exit !== undefined);

/** The exit's box on screen, game px. */
const exitBox = ({ level }: Entry) => {
  const exit = level.exit!;
  const scrollX = followCamera(-Infinity, exit.x, level.world.width * TILE);
  const limits = cameraLimitsAt(level, exit.x);
  const scrollY = Math.min(limits.bottom, Math.max(limits.top, exit.y - CAMERA.upFeet));
  return { x: exit.x - EXIT.width / 2 - scrollX, y: exit.y - EXIT.height - scrollY, w: EXIT.width, h: EXIT.height };
};

/** The controls over the exit on `screen` in `layout`, with the Movement row at `mode`: over it is what is drawn, and the idle slide stick's drawing is smaller than its laid-out box. */
const over = (entry: Entry, mode: TouchMovement, screen: (typeof SCREENS)[keyof typeof SCREENS], layout: TouchLayout) =>
  layoutTouchButtons(screen, mode, false, layout)
    .filter((b) => overlapsBox(b.id === 'stick' ? { ...b, ...stickDrawing(b, screen.k) } : b, exitBox(entry)))
    .map((b) => b.id as string);

const row = (entry: Entry) => {
  const box = exitBox(entry);
  const on = (screen: (typeof SCREENS)[keyof typeof SCREENS]) => ({ standard: over(entry, 'stick', screen, 'standard'), mirrored: over(entry, 'stick', screen, 'mirrored') });
  return { id: entry.id, box: [box.x, box.y, box.x + box.w, box.y + box.h], below: Math.max(0, box.y + box.h - buttonBand().bottom), SIXTEEN: on(SIXTEEN), WIDE: on(WIDE), WIDE_NOTCH: on(WIDE_NOTCH) };
};

describe('GDD-WLD-03, GDD-CTL-03 where each level\'s exit lies against the touch controls, with the camera at the right edge', () => {
  it('GDD-WLD-03 GDD-CTL-03 the exit table: each real level\'s exit box on screen, how far it reaches under the band, the controls over it', () => {
    expect(entries.map(row)).toEqual([
      { id: '0-1', box: [432, 176, 448, 224], below: 44, SIXTEEN: { standard: ['jump'], mirrored: ['stick'] }, WIDE: { standard: ['claw'], mirrored: ['stick'] }, WIDE_NOTCH: { standard: ['jump'], mirrored: ['stick'] } },
      { id: '1-1', box: [384, 176, 400, 224], below: 44, SIXTEEN: { standard: ['claw', 'jump'], mirrored: ['stick'] }, WIDE: { standard: ['claw'], mirrored: [] }, WIDE_NOTCH: { standard: ['claw'], mirrored: ['stick'] } },
      { id: '1-2', box: [384, 176, 400, 224], below: 44, SIXTEEN: { standard: ['claw', 'jump'], mirrored: ['stick'] }, WIDE: { standard: ['claw'], mirrored: [] }, WIDE_NOTCH: { standard: ['claw'], mirrored: ['stick'] } },
      { id: '1-3', box: [384, 80, 400, 128], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '2-1', box: [384, 32, 400, 80], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '2-2', box: [384, 64, 400, 112], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '2-3', box: [272, 80, 288, 128], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '3-1', box: [384, 176, 400, 224], below: 44, SIXTEEN: { standard: ['claw', 'jump'], mirrored: ['stick'] }, WIDE: { standard: ['claw'], mirrored: [] }, WIDE_NOTCH: { standard: ['claw'], mirrored: ['stick'] } },
      { id: '3-2', box: [384, 128, 400, 176], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '3-3', box: [384, 114, 400, 162], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '4-1', box: [368, 48, 384, 96], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '4-2', box: [432, 128, 448, 176], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '4-3', box: [384, 48, 400, 96], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '5-1', box: [368, 114, 384, 162], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '5-2', box: [368, 112, 384, 160], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
      { id: '5-3', box: [432, 64, 448, 112], below: 0, SIXTEEN: { standard: [], mirrored: [] }, WIDE: { standard: [], mirrored: [] }, WIDE_NOTCH: { standard: [], mirrored: [] } },
    ]);
  });

  it('GDD-WLD-03 GDD-CTL-03 with the arrow buttons the same lie over each exit in the standard layout, and in the mirrored one Left or Right wherever the slide stick does', () => {
    const screens = Object.values(SCREENS);
    for (const entry of entries) expect(screens.map((s) => over(entry, 'buttons', s, 'standard')), entry.id).toEqual(screens.map((s) => over(entry, 'stick', s, 'standard')));
    const mirrored = entries.map((entry) => [entry.id, ...screens.map((s) => over(entry, 'buttons', s, 'mirrored').join())]);
    expect(mirrored.filter(([, ...ids]) => ids.join('') !== '')).toEqual([
      ['0-1', 'right', 'left', 'right'],
      ['1-1', 'left', '', 'left'],
      ['1-2', 'left', '', 'left'],
      ['3-1', 'left', '', 'left'],
    ]);
  });
});
