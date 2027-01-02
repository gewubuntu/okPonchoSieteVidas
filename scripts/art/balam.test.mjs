import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ART_SCALE, BALAM } from '../../src/config/tuning';
import { BALAM_FRAME, BALAM_LOOKS, ROSETTES } from '../../src/ui/balamLook';
import { drawFrames, FRAME, LOOKS } from './balam.mjs';
import { ENEMY_COLOURS, OUTLINE } from './enemies4/kit.mjs';
import { buildBalam, OUT } from './make-balam.mjs';

const FRAMES = drawFrames();
/** The span of a frame's drawing, game px from the middle of his feet. */
const spanOf = (grid) => {
  const [xs, ys] = [[], []];
  for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) if (grid.get(x, y) !== null) xs.push(x), ys.push(y);
  return { left: (Math.min(...xs) - FRAME.w / 2) / 2, right: (Math.max(...xs) + 1 - FRAME.w / 2) / 2, top: (FRAME.h - Math.min(...ys)) / 2, foot: (FRAME.h - 1 - Math.max(...ys)) / 2 };
};
const span = Object.fromEntries(FRAMES.map((f) => [f.look, spanOf(f.grid)]));

describe('GDD-BOS-05 the Balam sprite', { timeout: 60_000 }, () => {
  it('GDD-BOS-05 the committed PNG is the one the script makes, its frames in the order the game picks them', () => {
    expect(buildBalam(FRAMES).equals(readFileSync(OUT))).toBe(true);
    expect(LOOKS).toEqual([...BALAM_LOOKS]);
    expect(BALAM_FRAME).toEqual({ w: FRAME.w / 2, h: FRAME.h / 2 });
    expect(ART_SCALE).toBe(4);
  });

  it('GDD-ART-06 it uses only the Selva\'s colours, the outline and the telegraph\'s reds, and every frame has its outline (L-059)', () => {
    for (const { look, grid } of FRAMES) {
      for (const c of new Set(grid.cells.filter((c) => c !== null))) expect(ENEMY_COLOURS, `${look} ${c}`).toContain(c);
      const bare = [];
      for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) {
        const c = grid.get(x, y);
        if (c !== null && c !== OUTLINE && y < grid.height - 1 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid.get(x + dx, y + dy) === null)) bare.push(`${x},${y}`);
      }
      expect(bare, look).toEqual([]);
    }
  });

  it('GDD-BOS-05 his feet are on the floor, and he is as tall as the box a stomp meets: his claws reach over it, his head does not stand under it', () => {
    for (const look of ['stone', 'sit', 'walk0', 'walk1', 'walk2', 'walk3', 'crouch', 'roar', 'roarPull', 'spent', 'dig', 'digPull', 'calm']) expect(span[look].foot, look).toBeLessThanOrEqual(0.5);
    for (const look of ['wall', 'vine']) expect(Math.abs(span[look].top - BALAM.tall.height), look).toBeLessThanOrEqual(5);
    for (const look of ['roar', 'spent', 'dig']) expect(span[look].top - BALAM.height, look).toBeLessThanOrEqual(2);
    for (const look of ['walk0', 'walk1', 'walk2', 'walk3', 'crouch', 'roar', 'spent', 'dig']) expect(span[look].right - span[look].left, look).toBeGreaterThan(BALAM.width);
    // At a wall nothing of him but his claws is in it: 16 px to its face as he hangs, `wallGap` on the floor.
    for (const look of ['wall', 'wallPull']) expect(span[look].right - BALAM.tall.width / 2, look).toBeLessThanOrEqual(3);
    for (const look of ['dig', 'digPull']) expect(span[look].right - BALAM.wallGap, look).toBeGreaterThan(0);
    for (const look of ['dig', 'digPull']) expect(span[look].right - BALAM.wallGap, look).toBeLessThanOrEqual(3);
  });

  it('GDD-BOS-05 the rosettes the game lights are where the sprite has them', () => {
    for (const { look, rosettes } of FRAMES) expect(rosettes.map(([x, y]) => [(x - FRAME.w / 2) / 2, (y - FRAME.h) / 2]), look).toEqual(ROSETTES[look].map((r) => [...r]));
  });

  it('GDD-BOS-05 the walk moves his legs', () => {
    const walks = ['walk0', 'walk1', 'walk2', 'walk3'].map((look) => FRAMES.find((f) => f.look === look).grid.cells.join());
    expect(new Set(walks).size).toBe(4);
  });
});
