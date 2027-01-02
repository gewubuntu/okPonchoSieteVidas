import { describe, expect, it } from 'vitest';
import { CORRIENTE, STEP, TILE } from '../config/tuning';
import { LEVEL_4_3 } from '../levels/level4-3';
import { withCorrientes } from '../sim/corriente';
import { withCrumbles } from '../sim/crumble';
import { startRun, type RunState } from '../sim/run';
import { airColumns, airHaze, airMotes } from './corrienteLook';

// GDD-WLD-20: World 4's rising air as drawn, over 4-3's real data: its first corriente is under the four loose stones of the breathing floor.
const corrientes = LEVEL_4_3.corrientes!;
const breathing = corrientes[0]!;
const whole = startRun(LEVEL_4_3).crumbles;
/** The stones of these columns of the breathing floor gone. */
const without = (...cols: number[]): RunState['crumbles'] => whole.map((c, i) => (cols.includes(LEVEL_4_3.crumbles[i]!.col) && LEVEL_4_3.crumbles[i]!.row === 42 ? { phase: 'gone', steps: 0 } : c));

describe('GDD-WLD-20 the rising air drawn', () => {
  it('GDD-WLD-20 in each column of tiles it goes as high as the air that lifts him, with the stones whole, some gone and all gone', () => {
    for (const crumbles of [whole, without(17), without(16, 17, 18, 19)]) {
      const world = withCorrientes(withCrumbles(LEVEL_4_3.world, LEVEL_4_3.crumbles, crumbles), corrientes);
      for (const c of corrientes) {
        for (const a of airColumns(c, LEVEL_4_3, crumbles)) {
          expect(a.foot).toBe((c.row1 + 1) * TILE);
          for (let y = c.row0 * TILE - 8; y < a.foot; y += TILE) expect(world.updraftAt!(a.x + 8, y), `${a.x} ${y}`).toBe(y > a.top);
        }
      }
    }
    expect(airColumns(breathing, LEVEL_4_3, without(17)).map((a) => [a.top / TILE, a.corked])).toEqual([[43, true], [28, false], [43, true], [43, true]]);
  });

  it('GDD-WLD-20 what rises in it keeps to its column, from its foot to its top, and goes up at the lift\'s speed', () => {
    for (const crumbles of [whole, without(16, 17, 18, 19)]) {
      for (const a of airColumns(breathing, LEVEL_4_3, crumbles)) {
        for (let clock = 0; clock < 200; clock += 7) {
          const motes = airMotes(a, clock);
          expect(motes.length).toBeGreaterThanOrEqual(5);
          for (const m of motes) expect([m.x >= a.x, m.x + m.w <= a.x + TILE, m.y >= a.top, m.y <= a.foot, m.alpha >= 0 && m.alpha <= 1], `${clock}`).toEqual([true, true, true, true, true]);
        }
      }
    }
    const a = airColumns(breathing, LEVEL_4_3, without(16, 17, 18, 19))[0]!;
    const streaks = (clock: number) => airMotes(a, clock).flatMap((m) => (m.kind === 'streak' && m.y > a.top + 60 && m.y < a.foot - 60 ? [m.y] : []));
    const later = airMotes(a, 10).map((m) => m.y);
    for (const y of streaks(0)) expect(later).toContain(y - Math.round(CORRIENTE.lift * STEP * 10));
  });

  it('GDD-WLD-20 under a cork it is held against the stone and trembles; under an open top it fades out', () => {
    const corked = airColumns(breathing, LEVEL_4_3, whole)[0]!;
    const open = airColumns(breathing, LEVEL_4_3, without(16, 17, 18, 19))[0]!;
    const held = (clock: number) => airMotes(corked, clock).filter((m) => m.y < corked.top + 5);
    expect(Array.from({ length: 20 }, (_, n) => held(n * 9).length).filter((n) => n >= 2).length).toBeGreaterThan(14);
    expect(new Set([0, 1, 2, 3].map((n) => held(n).map((m) => `${m.x},${m.y}`).join())).size).toBeGreaterThan(1);
    for (let clock = 0; clock < 100; clock += 5) for (const m of airMotes(open, clock).filter((q) => q.y < open.top + 12)) expect(m.alpha).toBeLessThanOrEqual(0.5);
    for (const a of [corked, open]) for (const h of airHaze(a)) expect([h.x, h.w, h.y >= a.top, h.y + h.h <= a.foot]).toEqual([a.x, TILE, true, true]);
  });
});
