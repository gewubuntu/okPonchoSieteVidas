import { describe, expect, it } from 'vitest';
import { paneInView, panesOf, SEEN } from './cavePanes';

// GDD-TEC-03, GDD-ART-06: World 5's layers, drawn only where they are seen. The level's real cells are held to its pictures in `scripts/art/cenote.test.mjs`.
describe('GDD-TEC-03 the panes of World 5\'s layers', () => {
  // 1 the rock, 2 what stands still behind it, 4 the strips: an L of open cave in rock, with something (6, 7) at its foot.
  const rows = ['1551', '1441', '1767'];

  it('GDD-TEC-03 each cell that shows a layer is in one pane of it, and no other cell is', () => {
    expect(panesOf(rows, 32, SEEN.strips)).toEqual([{ x: 32, y: 0, w: 64, h: 96 }, { x: 96, y: 64, w: 32, h: 32 }]);
    expect(panesOf(rows, 32, SEEN.back)).toEqual([{ x: 32, y: 64, w: 96, h: 32 }]);
    expect(panesOf(rows, 32, SEEN.rock)).toEqual([{ x: 0, y: 0, w: 128, h: 32 }, { x: 0, y: 32, w: 32, h: 64 }, { x: 96, y: 32, w: 32, h: 64 }, { x: 32, y: 64, w: 32, h: 32 }]);
    expect(panesOf(['00', '00'], 32, SEEN.rock)).toEqual([]);
  });

  it('GDD-TEC-03 a pane ends where its picture does', () => {
    expect(panesOf(['11', '11'], 32, SEEN.rock, { width: 48, height: 40 })).toEqual([{ x: 0, y: 0, w: 48, h: 40 }]);
  });

  it('GDD-TEC-03 a pane is shown while any of it is on the 480 x 270 screen or within 2 tiles (32 px) of it', () => {
    const pane = { x: 1000, y: 500, w: 64, h: 32 };
    const seen = (x: number, y: number) => paneInView(pane, x, y);
    expect([seen(900, 400), seen(489, 400), seen(488, 400), seen(1095, 400), seen(1096, 400)]).toEqual([true, true, false, true, false]);
    expect([seen(900, 199), seen(900, 198), seen(900, 563), seen(900, 564)]).toEqual([true, false, true, false]);
  });
});
