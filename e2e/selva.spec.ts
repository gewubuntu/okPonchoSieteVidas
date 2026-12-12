// GDD-ART-06: a World 4 level whose place is the ruins is drawn in the Selva's look, played in the test level lab-4r. Where things are
// comes from `src/levels/lab4r.ts` (L-062).
import { expect, test } from '@playwright/test';
import { SELVA } from '../src/config/tuning';
import { LAB_4R_FLOOR_ROW, LAB_4R_LINTEL, LAB_4R_SLAB, LAB_4R_STELA, LAB_4R_TERRACES, LAB_4R_TOWER } from '../src/levels/lab4r';
import {
  EARTH_FRAME,
  RUINAS_DEEP_FRAME,
  RUINAS_FACE_BOTH_FRAME,
  RUINAS_FACE_LEFT_FRAME,
  RUINAS_FACE_RIGHT_FRAME,
  RUINAS_LEDGE_FRAME,
  RUINAS_TOP_BOTH_FRAME,
  RUINAS_TOP_LEFT_FRAME,
  RUINAS_TOP_RIGHT_FRAME,
  RUINAS_UNDERSIDE_FRAME,
  TOP_FRAME,
} from '../src/ui/groundTiles';
import { start } from './helpers';

const t = LAB_4R_TERRACES;
const e = LAB_4R_TOWER;

/** One tile of each of the 11 non-slope ruins kinds, [column, row], with the first frame of its pair (the tile's version picks one). */
const TILES: Record<string, readonly [number, number, number]> = {
  topBoth: [LAB_4R_STELA.col, LAB_4R_STELA.row0, RUINAS_TOP_BOTH_FRAME],
  faceBoth: [LAB_4R_STELA.col, LAB_4R_STELA.row0 + 1, RUINAS_FACE_BOTH_FRAME],
  ledge: [LAB_4R_LINTEL.col0, LAB_4R_LINTEL.row, RUINAS_LEDGE_FRAME],
  underside: [LAB_4R_SLAB.col0, LAB_4R_SLAB.row1, RUINAS_UNDERSIDE_FRAME],
  topLeft: [t.lowerCol0, t.lowerRow, RUINAS_TOP_LEFT_FRAME],
  topRight: [t.lowerCol1, t.lowerRow, RUINAS_TOP_RIGHT_FRAME],
  faceLeft: [t.lowerCol0, t.lowerRow + 1, RUINAS_FACE_LEFT_FRAME],
  faceRight: [e.col1, e.row + 1, RUINAS_FACE_RIGHT_FRAME],
  deep: [e.col0 + 1, e.row + 1, RUINAS_DEEP_FRAME],
  // The open floor at column 2, between the level's left edge and the spawn.
  top: [2, LAB_4R_FLOOR_ROW, TOP_FRAME],
  // The floor under the lower terrace.
  earth: [t.lowerCol0, LAB_4R_FLOOR_ROW, EARTH_FRAME],
};

test('GDD-ART-06 the ruins lab is drawn in the Selva: its backdrop and every ruins tile kind', async ({ page, isMobile }) => {
  const errors = await start(page, isMobile, '/?level=lab-4r');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  const seen = await page.evaluate((tiles) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.step(5);
    return {
      scenery: d.scenery(),
      layout: d.backdropLayout(),
      frames: Object.fromEntries(Object.entries(tiles).map(([k, [tx, ty]]) => [k, d.groundFrame(tx, ty)])),
    };
  }, TILES);
  expect(seen.scenery).toEqual({ set: 'selva', midKey: 'selva:mid', place: 'ruinas' });
  // The Selva's bands: the far ruin from y 84, the mid forest from 92, the far band's foot from 200 (84 + 464 / 4).
  expect([seen.layout.mountainsY, seen.layout.desertY, seen.layout.footY]).toEqual([84, 92, 200]);
  // The sun's centre where the Selva's look puts it.
  expect([seen.layout.sunX, seen.layout.sunY]).toEqual([SELVA.sun.x, SELVA.sun.y]);
  for (const [k, [, , frame]] of Object.entries(TILES)) expect([frame, frame + 1], k).toContain(seen.frames[k]);
  expect(errors).toEqual([]);
});
