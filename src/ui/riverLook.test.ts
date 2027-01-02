import { describe, expect, it } from 'vitest';
import { TILE } from '../config/tuning';
import { LEVEL_4_1 } from '../levels/level4-1';
import { LEVEL_4_2 } from '../levels/level4-2';
import { LEVEL_4_3 } from '../levels/level4-3';
import type { EnemyState } from '../sim/enemy';
import { startRun, type RunState } from '../sim/run';
import { hasSelvaThings, riverBands, riverLight, stepRiverFx, threadOf } from './riverLook';

// GDD-WLD-05, GDD-WLD-22, GDD-ENM-05: World 4's river and the Tejedora's thread as drawn, over 4-2's real data.
const rios = LEVEL_4_2.rios!;
const running = rios.find((r) => !r.still)!;
const still = rios.find((r) => r.still)!;
const run: RunState = { ...startRun(LEVEL_4_2), phase: 'playing' };
const at = (x: number, y: number, o: Partial<RunState> = {}): RunState => ({ ...run, ...o, player: { ...run.player, x, y } });
const gar = LEVEL_4_2.enemies.findIndex((e) => e.kind === 'pejelagarto');
const fish = (phase: 'rings' | 'leap' | 'under', alive = true): RunState => ({
  ...run,
  enemies: run.enemies.map((e, i) => (i === gar ? { ...e, alive, fish: { ...e.fish!, phase } } : e)),
});
const weaver = LEVEL_4_2.enemies.find((e) => e.kind === 'tejedora')!;
const thread = (phase: 'wait' | 'quiver' | 'drop' | 'hang' | 'climb', age: number, alive = true): EnemyState => ({ x: weaver.x, dir: 1, alive, thread: { phase, age, y: weaver.y + 40 } });

describe('GDD-WLD-05 the river drawn', () => {
  it('GDD-WLD-05 only a level with a river, a Tejedora or a corriente has any of it', () => {
    expect(hasSelvaThings(LEVEL_4_2)).toBe(true);
    expect(hasSelvaThings({ ...LEVEL_4_2, rios: [] })).toBe(true);
    expect(hasSelvaThings({ ...LEVEL_4_2, enemies: [] })).toBe(true);
    expect(hasSelvaThings(LEVEL_4_3)).toBe(true);
    expect(hasSelvaThings(LEVEL_4_1)).toBe(false);
  });

  it('GDD-WLD-05 each stretch is three bands of water, one under the other, from its surface to the level\'s bottom', () => {
    const bands = riverBands(LEVEL_4_2);
    expect(bands).toHaveLength(3 * rios.length);
    rios.forEach((r, i) => {
      const own = bands.slice(3 * i, 3 * i + 3);
      expect(own.map((b) => [b.x, b.w, b.tone])).toEqual(['top', 'deep', 'abyss'].map((tone) => [r.col0 * TILE, (r.col1 - r.col0 + 1) * TILE, tone]));
      expect(own[0]!.y).toBe(r.row * TILE);
      expect([own[0]!.y + own[0]!.h, own[1]!.y + own[1]!.h, own[2]!.y + own[2]!.h]).toEqual([own[1]!.y, own[2]!.y, LEVEL_4_2.world.height * TILE]);
    });
  });

  it('GDD-WLD-05 running water carries its light with it, still water\'s light keeps its place and comes and goes, and none of it leaves its stretch', () => {
    const [a, b] = [riverLight(running, 30), riverLight(running, 33)];
    expect(a.filter((s, i) => b[i]!.x > s.x).length).toBeGreaterThan(a.length / 2);
    const [c, d] = [riverLight(still, 30), riverLight(still, 75)];
    expect(c.map((s) => s.x)).toEqual(d.map((s) => s.x));
    expect(c.map((s) => s.alpha)).not.toEqual(d.map((s) => s.alpha));
    for (const r of rios) for (const clock of [0, 77, 991]) for (const s of riverLight(r, clock)) {
      expect(s.x, `${r.col0} ${clock}`).toBeGreaterThanOrEqual(r.col0 * TILE);
      expect(s.x + s.w, `${r.col0} ${clock}`).toBeLessThanOrEqual((r.col1 + 1) * TILE);
      expect(s.y).toBeGreaterThan(r.row * TILE);
    }
  });

  it('GDD-WLD-05 he splashes where he falls in, and a Pejelagarto where it leaves the water and where it comes back', () => {
    const [x, y] = [(running.col0 + 1) * TILE, running.row * TILE];
    const fell = stepRiverFx([], at(x, y), at(x, y + 2), LEVEL_4_2);
    expect(fell).toEqual([{ kind: 'splash', x, y, age: 0, power: 1 }]);
    expect(stepRiverFx(fell, at(x, y + 2), at(x, y + 4), LEVEL_4_2)).toEqual([{ ...fell[0]!, age: 1 }]);
    expect(stepRiverFx(fell, at(x, y, { phase: 'respawning' }), at(x, 0), LEVEL_4_2)).toEqual([]);
    const def = LEVEL_4_2.enemies[gar]!;
    const own = { x: run.enemies[gar]!.x, y: def.y, age: 0, power: 0.6 };
    expect(stepRiverFx([], fish('rings'), fish('leap'), LEVEL_4_2)).toEqual([{ kind: 'out', ...own }]);
    expect(stepRiverFx([], fish('leap'), fish('under'), LEVEL_4_2)).toEqual([{ kind: 'splash', ...own }]);
    expect(stepRiverFx([], fish('under'), fish('rings'), LEVEL_4_2)).toEqual([]);
    expect(stepRiverFx([], fish('leap'), fish('under', false), LEVEL_4_2)).toEqual([]);
  });
});

describe('GDD-ENM-05 the Tejedora\'s thread drawn', () => {
  it('GDD-ENM-05 none while she waits or once she is beaten; shaking from side to side as it quivers; then from her stone down to her', () => {
    expect(threadOf(weaver, thread('wait', 3))).toBeNull();
    expect(threadOf(weaver, thread('hang', 3, false))).toBeNull();
    expect([0, 1, 2, 3, 4].map((n) => threadOf(weaver, thread('quiver', n))!.x - weaver.x)).toEqual([1, 1, -1, -1, 1]);
    expect(threadOf(weaver, thread('hang', 3))).toEqual({ x: weaver.x, y: weaver.y, w: 1, h: 34 });
  });
});
