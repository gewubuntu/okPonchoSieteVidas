import { describe, expect, it } from 'vitest';
import { LIVES_MAX, TILE } from '../config/tuning';
import { startRun, stepRun, type Level, type RunState } from '../sim/run';
import { RUINAS_DEEP_FRAME, RUINAS_LEDGE_FRAME, RUINAS_TOP_BOTH_FRAME, ruinasGroundFrame, ruinasTileKind, type RuinasTile } from '../ui/groundTiles';
import { levelById } from './index';
import {
  LAB_4R_FLOOR_ROW,
  LAB_4R_ID,
  LAB_4R_LEVEL,
  LAB_4R_LINTEL,
  LAB_4R_LOWER,
  LAB_4R_OFRENDAS,
  LAB_4R_PIT,
  LAB_4R_RAMP,
  LAB_4R_SLAB,
  LAB_4R_SPAWN,
  LAB_4R_STELA,
} from './lab4r';
import { gaps, validateLevel } from './validate';

// GDD-ART-06, GDD-TEC-04: lab-4r, the ruins lab, over the real level data (L-014). Positions are read from `src/levels/lab4r.ts`.
const { world } = LAB_4R_LEVEL;
const solid = (col: number, row: number) => world.solidTile(col, row);
const cols = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const kind = (col: number, row: number) => ruinasTileKind(world, col, row);

/** The ruins rule's worked cases over lab-4r, [column, row, kind], feature by feature (GDD-ART-06). */
const WORKED: readonly (readonly [number, number, RuinasTile])[] = [
  // A, the terraces.
  [7, 11, 'topLeft'], [8, 11, 'top'], [9, 11, 'earth'], [10, 11, 'deep'], [14, 11, 'topRight'], [7, 12, 'faceLeft'], [14, 12, 'faceRight'],
  [9, 9, 'topLeft'], [10, 9, 'top'], [12, 9, 'topRight'], [9, 10, 'faceLeft'], [12, 10, 'faceRight'], [7, 13, 'earth'],
  // B, the stela.
  [18, 10, 'topBoth'], [18, 11, 'faceBoth'], [18, 12, 'faceBoth'], [18, 13, 'earth'],
  // C, the lintel, and the floor under it.
  [21, 9, 'ledge'], [24, 9, 'ledge'], [27, 9, 'ledge'], [24, 13, 'top'],
  // D, the slab.
  [33, 5, 'topLeft'], [34, 5, 'top'], [35, 5, 'top'], [36, 5, 'top'], [37, 5, 'top'], [38, 5, 'topRight'],
  [33, 6, 'underside'], [34, 6, 'underside'], [35, 6, 'underside'], [36, 6, 'underside'], [37, 6, 'underside'], [38, 6, 'underside'],
  // E, the tower and its steps.
  [40, 10, 'topLeft'], [41, 10, 'top'], [40, 11, 'faceLeft'], [41, 11, 'deep'], [42, 8, 'topLeft'], [43, 8, 'top'], [42, 9, 'faceLeft'],
  [42, 10, 'earth'], [43, 9, 'deep'], [44, 6, 'topLeft'], [45, 6, 'top'], [53, 6, 'topRight'], [44, 7, 'faceLeft'], [44, 8, 'earth'],
  [53, 7, 'faceRight'], [53, 8, 'faceRight'], [53, 9, 'faceRight'], [53, 10, 'faceRight'], [53, 11, 'faceRight'], [53, 12, 'faceRight'],
  [45, 7, 'deep'], [53, 13, 'earth'],
  // The floor, by the pit and at the level's corner.
  [2, 13, 'top'], [2, 14, 'deep'], [59, 13, 'topRight'], [59, 14, 'faceRight'], [64, 13, 'topLeft'], [64, 14, 'faceLeft'], [0, 16, 'deep'],
  // G, the ramp and the floors either side of it.
  [76, 13, 'slope'], [77, 13, 'slope'], [76, 14, 'foot'], [77, 14, 'foot'], [78, 14, 'slope'], [79, 14, 'slope'], [78, 15, 'foot'], [79, 15, 'foot'],
  [75, 13, 'top'], [80, 15, 'top'], [80, 16, 'deep'],
];

const KINDS: readonly RuinasTile[] = ['top', 'topLeft', 'topRight', 'topBoth', 'ledge', 'underside', 'faceLeft', 'faceRight', 'faceBoth', 'deep', 'earth', 'slope', 'foot'];

describe('GDD-ART-06 lab-4r, the ruins lab', () => {
  it('GDD-ART-06 lab-4r is a World 4 test level in the ruins, 90 x 17, and passes the validator', () => {
    const entry = levelById(LAB_4R_ID)!;
    expect(LAB_4R_ID).toBe('lab-4r');
    expect(entry).toMatchObject({ world: 4, test: true, place: 'ruinas' });
    expect(entry.level).toBe(LAB_4R_LEVEL);
    expect([world.width, world.height]).toEqual([90, 17]);
    expect(validateLevel(entry)).toEqual([]);
    // GDD-PRG-01: World 4 is played with the glide and the wall cling.
    expect(LAB_4R_LEVEL.abilities).toEqual({ glide: true, wallCling: true });
    expect(LAB_4R_LEVEL.exit).toBeUndefined();
    expect(LAB_4R_LEVEL.enemies).toEqual([]);
  });

  it('GDD-ART-06 lab-4r shows every ruins tile kind', () => {
    for (const [col, row, expected] of WORKED) expect(kind(col, row), `${col},${row}`).toBe(expected);
    // Over the stela, air.
    expect(solid(18, 9)).toBe(false);
    // Each kind is among the worked cases, and the level's solid and slope tiles show all 13.
    expect(new Set(WORKED.map(([, , k]) => k))).toEqual(new Set(KINDS));
    const shown = new Set<RuinasTile | null>();
    for (let row = 0; row < world.height; row++) {
      for (let col = 0; col < world.width; col++) if (solid(col, row) || world.slopeAt(col, row) !== null) shown.add(kind(col, row));
    }
    expect(shown).toEqual(new Set(KINDS));
  });

  it('GDD-ART-06 lab-4r shows every ruins frame in both versions but the second top open on both sides', () => {
    // The stela's top is the level's only top open on both sides, and its version is the first, so frame 43 is the one ruins frame not shown.
    const shown = new Set<number>();
    for (let row = 0; row < world.height; row++) {
      for (let col = 0; col < world.width; col++) if (solid(col, row)) shown.add(ruinasGroundFrame(world, col, row));
    }
    const ruins = cols(RUINAS_DEEP_FRAME, RUINAS_LEDGE_FRAME + 1);
    expect(ruins.filter((f) => !shown.has(f))).toEqual([RUINAS_TOP_BOTH_FRAME + 1]);
  });

  it('GDD-ART-06 lab-4r\'s pit is 4 tiles, open to the bottom, and its only gap', () => {
    expect(LAB_4R_PIT.col1 - LAB_4R_PIT.col0 + 1).toBe(4);
    expect(gaps(world)).toEqual([{ col: 60, width: 4 }]);
    for (const col of cols(LAB_4R_PIT.col0, LAB_4R_PIT.col1)) for (let row = 0; row < 17; row++) expect(solid(col, row), `${col},${row}`).toBe(false);
  });

  it('GDD-ART-06 lab-4r\'s spawn and ofrendas stand on ground in the open', () => {
    expect(LAB_4R_FLOOR_ROW).toBe(13);
    expect(LAB_4R_SPAWN).toEqual({ x: 3 * TILE + TILE / 2, y: 13 * TILE });
    expect(LAB_4R_OFRENDAS.map((o) => [o.id, Math.floor(o.x / TILE), o.y])).toEqual([['lab-4r-1', 16, 208], ['lab-4r-2', 49, 96], ['lab-4r-3', 72, 208]]);
    for (const p of [LAB_4R_SPAWN, ...LAB_4R_OFRENDAS]) {
      const col = Math.floor(p.x / TILE);
      expect(solid(col, p.y / TILE), `${p.x},${p.y} on ground`).toBe(true);
      expect(solid(col, p.y / TILE - 1), `${p.x},${p.y} in the open`).toBe(false);
    }
  });

  it('GDD-ART-06 lab-4r\'s route: jumps climb the terraces, the stela and the tower, and he walks under the lintel', () => {
    // The glide and the wall cling off, so that plain jumps are shown to be enough.
    const plain: Level = { ...LAB_4R_LEVEL, abilities: {} };
    // A bot from the spawn holding right, pressing jump (held 30 steps) whenever he is grounded and has not moved for 3 steps, until his
    // x is past column 56 or 1500 steps.
    let run: RunState = startRun(plain);
    const feet = new Set<number>();
    let still = 0;
    let held = 0;
    let lastX = run.player.x;
    for (let n = 0; n < 1500 && run.player.x < 57 * TILE; n++) {
      still = run.player.grounded && Math.abs(run.player.x - lastX) < 0.01 ? still + 1 : 0;
      lastX = run.player.x;
      if (held === 0 && still >= 3 && run.player.grounded) held = 30;
      run = stepRun(run, { move: 1, jumpHeld: held > 0 }, plain);
      if (held > 0) held--;
      expect(run.lives.lives, `step ${n}`).toBe(LIVES_MAX);
      if (run.player.grounded) feet.add(run.player.y);
    }
    expect(run.player.x).toBeGreaterThanOrEqual(57 * TILE);
    // The terraces' tops (176, 144), the stela's top and the tower's first step (160), the tower's second step and its top (128, 96).
    for (const y of [176, 144, 160, 128, 96]) expect([...feet], `feet at ${y}`).toContain(y);
    // Walking right from column 19 on the floor with no jump: his feet stay on the floor (y 208) and he passes under the lintel, past
    // column 28.
    const under: Level = { ...plain, spawn: { x: 19 * TILE + TILE / 2, y: LAB_4R_FLOOR_ROW * TILE } };
    let walk: RunState = startRun(under);
    for (let n = 0; n < 300 && walk.player.x < 29 * TILE; n++) {
      walk = stepRun(walk, { move: 1, jumpHeld: false }, under);
      expect(walk.player.y, `step ${n}`).toBe(208);
    }
    expect(walk.player.x).toBeGreaterThanOrEqual(29 * TILE);
    // B, C, D and G as the level module gives them.
    expect(LAB_4R_STELA).toEqual({ col: 18, row0: 10, row1: 12 });
    expect(LAB_4R_LINTEL).toEqual({ row: 9, col0: 21, col1: 27 });
    expect(LAB_4R_SLAB).toEqual({ col0: 33, col1: 38, row0: 5, row1: 6 });
    expect(LAB_4R_RAMP).toEqual({ col0: 76, col1: 79 });
    expect(LAB_4R_LOWER).toEqual({ col0: 80, row: 15 });
  });
});
