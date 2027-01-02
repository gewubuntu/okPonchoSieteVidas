import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SPIKE, TILE } from '../../src/config/tuning';
import { RUINAS_LOOKS } from '../../src/ui/ruinasLook';
import { buildThings } from './make-ruinas-things.mjs';
import { drawThing, drawThings, THING_LOOKS } from './ruinas-things.mjs';
import { OUTLINE, SELVA_PALETTE } from './selva.mjs';

const file = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'selva', 'things.png');
const S = 4;
const painted = (grid) => grid.cells.flatMap((c, i) => (c === null ? [] : [{ c, x: i % grid.width, y: Math.floor(i / grid.width) }]));

describe('GDD-ART-06 Las Ruinas\' things', () => {
  it('GDD-ART-06 the committed PNG is the one the script makes, one row of tiles in the order the game picks them', () => {
    expect(THING_LOOKS).toEqual([...RUINAS_LOOKS]);
    expect(buildThings().equals(readFileSync(file))).toBe(true);
    const s = drawThings();
    expect([s.width, s.height]).toEqual([RUINAS_LOOKS.length * TILE * S, TILE * S]);
  });

  it('GDD-ART-06 they use only the Selva\'s colours and the outline, which the claw marks, scenery, and the vent, a tile of the floor, have not', () => {
    for (const look of THING_LOOKS) {
      const colours = new Set(painted(drawThing(look)).map((p) => p.c));
      for (const c of colours) expect([...Object.values(SELVA_PALETTE), OUTLINE], `${look} ${c}`).toContain(c);
      expect(colours.has(OUTLINE), look).toBe(look !== 'garras' && look !== 'vent');
    }
  });

  it('GDD-WLD-31 a loose stone fills its tile to the top and the sides, and its flash is paler', () => {
    for (const look of ['sillar', 'sillarFlash']) {
      const g = drawThing(look);
      for (let x = 0; x < g.width; x++) expect(g.get(x, 0), `${look} ${x}`).toBe(OUTLINE);
      for (let y = 0; y < 14 * S; y++) expect([g.get(0, y), g.get(g.width - 1, y)], `${look} ${y}`).toEqual([OUTLINE, OUTLINE]);
    }
    const count = (look) => painted(drawThing(look)).filter((p) => p.c === SELVA_PALETTE.sunlight).length;
    expect(count('sillarFlash')).toBeGreaterThan(count('sillar') + 1000);
  });

  it('GDD-WLD-32, GDD-ART-05 thorns have pale tips, and nothing of them is drawn past where they hurt', () => {
    const floor = painted(drawThing('thornFloor'));
    expect(Math.min(...floor.map((p) => p.y))).toBe((TILE - SPIKE.height) * S);
    expect(Math.max(...floor.map((p) => p.y))).toBe(TILE * S - 1);
    const wall = painted(drawThing('thornWall'));
    expect(Math.min(...wall.map((p) => p.x))).toBe(0);
    // Its tips reach 1 px past the 6 px that hurt: a graze of a tip is safe.
    expect(Math.max(...wall.map((p) => p.x))).toBe((SPIKE.thorn + 1) * S - 1);
    for (const points of [floor, wall]) expect(points.filter((p) => p.c === SELVA_PALETTE.sunlight).length).toBeGreaterThan(60);
  });
});
