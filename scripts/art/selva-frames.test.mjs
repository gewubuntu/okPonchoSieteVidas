import { describe, expect, it } from 'vitest';
import {
  RUINAS_DEEP_FRAME,
  RUINAS_FACE_BOTH_FRAME,
  RUINAS_FACE_LEFT_FRAME,
  RUINAS_FACE_RIGHT_FRAME,
  RUINAS_LEDGE_FRAME,
  RUINAS_TOP_BOTH_FRAME,
  RUINAS_TOP_LEFT_FRAME,
  RUINAS_TOP_RIGHT_FRAME,
  RUINAS_UNDERSIDE_FRAME,
} from '../../src/ui/groundTiles';
import { drawGround, RUINAS_FRAMES } from './selva.mjs';

describe('GDD-ART-06 the ruins ground frames', () => {
  it('GDD-ART-06 the ruins frames the game asks for are the Selva sheet\'s', () => {
    expect({
      deep: RUINAS_DEEP_FRAME,
      faceLeft: RUINAS_FACE_LEFT_FRAME,
      faceRight: RUINAS_FACE_RIGHT_FRAME,
      faceBoth: RUINAS_FACE_BOTH_FRAME,
      underside: RUINAS_UNDERSIDE_FRAME,
      topLeft: RUINAS_TOP_LEFT_FRAME,
      topRight: RUINAS_TOP_RIGHT_FRAME,
      topBoth: RUINAS_TOP_BOTH_FRAME,
      ledge: RUINAS_LEDGE_FRAME,
    }).toEqual(RUINAS_FRAMES);
    expect(RUINAS_FRAMES).toEqual({ deep: 28, faceLeft: 30, faceRight: 32, faceBoth: 34, underside: 36, topLeft: 38, topRight: 40, topBoth: 42, ledge: 44 });
    // The ledge's version 1 (45) is the sheet's last frame: 46 frames of 64 art px.
    expect(drawGround().width / 64).toBe(RUINAS_LEDGE_FRAME + 2);
    expect(drawGround().width / 64).toBe(46);
  });
});
