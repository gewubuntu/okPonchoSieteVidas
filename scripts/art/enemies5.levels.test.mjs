// GDD-ENM-06, GDD-BOS-06, GDD-ART-05 (L-059): every frame of assets/sprites/cenote/ that World 5's animals and La Ronca show fits the room it has in the real levels.
import { describe, expect, it } from 'vitest';
import { ANGUILA, CENOTE_ANIMALS, DAMA, JICOTEA, RONCA, RONCA_ART, TILE } from '../../src/config/tuning';
import { LEVEL_5_2, LEVEL_5_2_DAMAS, LEVEL_5_2_JICOTEAS } from '../../src/levels/level5-2';
import { LEVEL_5_3, LEVEL_5_3_ANGUILAS } from '../../src/levels/level5-3';
import { LEVEL_5_4 } from '../../src/levels/level5-4';
import { freshDamas, stepDamas } from '../../src/sim/dama';
import { startRun } from '../../src/sim/run';
import { eelPose } from '../../src/ui/aguasLook';
import { damaPose, jicoteaPose } from '../../src/ui/rioLook';
import * as anguila from './enemies5/anguila.mjs';
import * as dama from './enemies5/dama.mjs';
import * as jicotea from './enemies5/jicotea.mjs';
import * as ronca from './cenote/ronca.mjs';

/** The drawing px of a sheet in a game px. */
const PX = 2;
/** How far, game px, what a frame drawn at (x, y) shows in its columns `from` to `to` reaches into rock sideways. */
function inRock(world, frame, x, y, flip = false, from = 0, to = frame.width) {
  let deepest = 0;
  for (let j = 0; j < frame.height; j++) {
    for (let i = from; i < to; i++) {
      if (frame.get(flip ? frame.width - 1 - i : i, j) === null) continue;
      const gx = x + i / PX, gy = y + j / PX;
      if (!world.solidTile(Math.floor(gx / TILE), Math.floor(gy / TILE))) continue;
      // To the nearest open px of its row.
      let d = 0.5;
      while (world.solidTile(Math.floor((gx - d) / TILE), Math.floor(gy / TILE)) && world.solidTile(Math.floor((gx + d) / TILE), Math.floor(gy / TILE))) d += 0.5;
      deepest = Math.max(deepest, d);
    }
  }
  return deepest;
}

describe('GDD-ENM-06 World 5 frames fit the real levels (L-059)', () => {
  it('GDD-ENM-06 the Jicotea touches no rock, asleep or on any step of her ride', () => {
    const frames = jicotea.drawFrames();
    const ride = JICOTEA.downSteps + JICOTEA.bottomSteps + JICOTEA.upSteps;
    const shown = new Set();
    for (const j of LEVEL_5_2_JICOTEAS) {
      for (const [t, clock] of [[0, 0], [0, CENOTE_ANIMALS.jicotea.nodSteps], ...Array.from({ length: ride - 1 }, (_, i) => [i + 1, i])]) {
        const p = jicoteaPose(j, t, clock);
        shown.add(p.frame);
        expect(inRock(LEVEL_5_2.world, frames[p.frame], p.x, p.y), `${j.x}, step ${t}`).toBe(0);
      }
    }
    expect(shown.size).toBe(frames.length);
  });

  it('GDD-ENM-06 sent to either end of her pool and back a Dama\'s head stays out of the rock but for her feelers\' tips, and only her tail goes behind it as she turns', () => {
    const frames = dama.drawFrames();
    const still = startRun(LEVEL_5_2).player;
    const shown = new Set();
    for (const d of LEVEL_5_2_DAMAS) {
      const pool = LEVEL_5_2.pools.find((p) => d.x >= p.col0 * TILE && d.x < (p.col1 + 1) * TILE && d.y >= p.row0 * TILE && d.y < (p.row1 + 1) * TILE);
      for (const x of [pool.col0 * TILE + 8, (pool.col1 + 1) * TILE - 8]) {
        let states = freshDamas([d]);
        for (let tick = 0; tick < 1200; tick++) {
          const player = { ...still, x: tick === 1 ? x : 0, y: pool.row0 * TILE + TILE, water: tick === 1 ? 'splash' : undefined };
          states = stepDamas([d], states, LEVEL_5_2.muros.map(() => false), { player, tick, pools: LEVEL_5_2.pools, goteras: [], muros: LEVEL_5_2.muros, world: LEVEL_5_2.world }).damas;
          const p = damaPose(d, states[0], tick);
          shown.add(p.frame);
          const half = dama.FRAME.w / 2;
          const [head, tail] = [half, 0].map((at) => inRock(LEVEL_5_2.world, frames[p.frame], p.x, p.y, p.flip, p.flip ? half - at : at, p.flip ? 2 * half - at : at + half));
          expect(head, `${d.x} to ${x}, step ${tick}, ${states[0].phase}`).toBeLessThanOrEqual(5);
          expect(tail, `${d.x} to ${x}, step ${tick}, ${states[0].phase}`).toBeLessThanOrEqual(11);
        }
        expect(states[0].phase).toBe('idle');
      }
    }
    expect(shown.size).toBe(frames.length);
  });

  it('GDD-ENM-06 wherever an Anguila follows him to she winds clear of the rock, and where she can strike her body is clear of it but for the crust she breaks', () => {
    const winds = anguila.drawFrames(), strikes = anguila.drawStrikes();
    const { world } = LEVEL_5_3;
    for (const a of LEVEL_5_3_ANGUILAS) {
      const open = (x) => !world.solidTile(Math.floor(x / TILE), a.y / TILE);
      let [x0, x1] = [a.x, a.x];
      while (open(x0 - ANGUILA.width / 2 - 1)) x0--;
      while (open(x1 + ANGUILA.width / 2)) x1++;
      expect(x1).toBeGreaterThan(x0);
      for (let x = x0; x <= x1; x += 3) {
        for (const flip of [false, true]) {
          const p = eelPose(a, { x, phase: 'follow', t: 0, still: 30, up: 0 }, x, flip, open);
          expect(inRock(world, winds[p.frame], p.x, p.y, flip, p.left * PX, (CENOTE_ANIMALS.anguila.w - p.right) * PX), `winding at ${x}`).toBe(0);
        }
        const p = eelPose(a, { x, phase: 'strike', t: 6, still: 0, up: ANGUILA.height }, 0, false, open);
        const free = [0, 1, 2, 3].every((n) => [-1, 1].every((s) => !world.solidTile(Math.floor((x + s * (ANGUILA.width / 2 - 0.5)) / TILE), a.y / TILE - 1 - n)));
        if (free) expect(inRock(world, { ...strikes[p.frame], get: (i, j) => strikes[p.frame].get(i, j), height: p.tall * PX }, p.x, p.y), `striking at ${x}`).toBeLessThanOrEqual(5);
      }
    }
  });
});

describe('GDD-BOS-06 La Ronca fits her arena (L-059)', () => {
  it('GDD-BOS-06 at both ends of her beam, as low as she hangs and as she falls into the water, she is clear of the banks', () => {
    const [bell] = ronca.drawFrames();
    for (const x of [RONCA.minX, RONCA.maxX]) {
      for (const lip of [RONCA.high, 128, 160]) expect(inRock(LEVEL_5_4.world, bell, x - RONCA_ART.bell.x, lip - RONCA_ART.bell.y), `${x}, lip at ${lip}`).toBe(0);
    }
  });
});
