import { describe, expect, it } from 'vitest';
import { LIANA, LIVES_MAX, MONO } from '../config/tuning';
import { enemyBox, overlaps, type Enemy } from './enemy';
import { hurtbox } from './hazards';
import { gripAt, type Liana } from './liana';
import { monoAt, swings } from './mono';
import { spawn, type PlayerInput } from './movement';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles } from './tilemap';

// GDD-ENM-05: the Mono araña, a 14 x 20 px monkey on the grip of a liana 4 tiles long, which hangs from column 20, row 3. The ground's top is at y 288.
const idle: PlayerInput = { move: 0, jumpHeld: false };
const world = parseTiles(Array.from({ length: 20 }, (_, row) => (row === 3 ? '....................#...................' : row < 18 ? '.'.repeat(40) : '#'.repeat(40))));
const liana: Liana = { x: 328, y: 64, length: 64 };
const other: Liana = { x: 120, y: 64, length: 64 };
const def: Enemy = { kind: 'mono', x: 328, y: 64, ry: 64 };
const level: Level = { world, spawn: { x: 40, y: 288 }, ofrendas: [], spikes: [], crumbles: [], springs: [], platforms: [], tacos: [], pinatas: [], doors: [], keys: [], fragiles: [], lianas: [other, liana], enemies: [def] };
const run = (r: RunState, steps: number, input = idle): RunState => {
  for (let i = 0; i < steps; i++) r = stepRun(r, input, level);
  return r;
};
/** Poncho in the air with his feet at (x, y), falling, in the run as it is after `steps` steps. */
const falling = (steps: number, x: number, y: number, vy = 120): RunState => {
  const r = run(startRun(level), steps);
  return { ...r, player: { ...spawn(x, y), grounded: false, vy } };
};
/** He comes down on it: his feet 2 px into its box. */
const stomp = (steps: number): RunState => {
  const e = run(startRun(level), steps).enemies[0]!;
  return stepRun(falling(steps, e.x, e.loop!.y - MONO.height / 2 - 1), idle, level);
};

describe('GDD-ENM-05 the Mono araña', () => {
  it('GDD-ENM-05 it hangs from its liana\'s grip at every step, on the liana\'s own arc: to the right first, 45 degrees to each side, in 2.0 s', () => {
    let r = startRun(level);
    for (let n = 1; n <= 2 * LIANA.periodSteps; n++) {
      r = stepRun(r, idle, level);
      const grip = gripAt(liana, r.lianas[1]!);
      expect([r.enemies[0]!.x, r.enemies[0]!.loop!.y], `${n}`).toEqual([grip.x, grip.y + 10]);
      const box = enemyBox(def, r.enemies[0]!);
      expect([box.x1 - box.x0, box.y1 - box.y0]).toEqual([expect.closeTo(14), expect.closeTo(20)]);
    }
    const reach = Array.from({ length: 120 }, (_, n) => monoAt(def, n).x - 328);
    expect([reach[0], Math.max(...reach), reach.indexOf(Math.max(...reach)), Math.min(...reach), reach.indexOf(Math.min(...reach))]).toEqual([0, expect.closeTo(64 * Math.SQRT1_2), 30, expect.closeTo(-64 * Math.SQRT1_2), 90]);
  });

  it('GDD-ENM-05 `phase` starts it that many steps in, and it faces the way it swings', () => {
    expect(monoAt({ ...def, phase: 45 }, 10)).toEqual(monoAt(def, 55));
    const late = { ...level, enemies: [{ ...def, phase: 45 }] };
    expect(startRun(late).lianas[1]).toEqual({ phase: 'held', k: 45, dir: 1 });
    expect([10, 29, 32, 60, 89, 92, 119].map((n) => run(startRun(level), n).enemies[0]!.dir)).toEqual([1, 1, -1, -1, -1, 1, 1]);
  });

  it('GDD-ENM-05 it swings the liana whose anchor and length are its own, and no other', () => {
    expect([swings(def, liana), swings(def, other), swings({ ...def, ry: 48 }, liana), swings({ ...def, y: 48 }, liana), swings({ ...def, kind: 'murcielago' }, liana)]).toEqual([true, false, false, false, false]);
    expect(run(startRun(level), 50).lianas.map((l) => l.phase)).toEqual(['free', 'held']);
  });

  it('GDD-ENM-05 its touch from the side or from below is a hit, and its liana cannot be caught', () => {
    for (const [dx, dy, vy] of [[-10, 6, 0], [10, 6, 0], [0, 28, -60]] as const) {
      const e = run(startRun(level), 20).enemies[0]!;
      const r = falling(20, e.x + dx, e.loop!.y + dy, vy);
      const h = hurtbox(r.player);
      expect(overlaps({ x0: h.x, x1: h.x + h.w, y0: h.y, y1: h.y + h.h }, enemyBox(def, e)), `${dx}`).toBe(true);
      const after = stepRun(r, { move: 0, jumpHeld: true }, level);
      expect([after.lives.lives, after.player.liana, after.enemies[0]!.alive], `${dx}`).toEqual([LIVES_MAX - 1, undefined, true]);
      expect(after.lianas[1]!.phase).toBe('held');
    }
  });

  it('GDD-ENM-05 stomped, it is gone with a bounce; its liana settles from there and is free 60 steps later, for him to catch', () => {
    for (const steps of [5, 30, 77]) {
      let r = stomp(steps);
      expect([r.enemies[0]!.alive, r.stomped, r.lives.lives, r.lianas.map((l) => l.phase)], `${steps}`).toEqual([false, true, LIVES_MAX, ['free', 'settling']]);
      r = { ...r, player: spawn(40, 288) };
      r = run(r, LIANA.settleSteps - 1);
      expect(r.lianas[1]!.phase).toBe('settling');
      r = run(r, 1);
      expect(r.lianas[1]!.phase).toBe('free');
      r = run({ ...r, player: { ...spawn(328, 128 + 30), grounded: false, vy: 10 } }, 1);
      expect(r.player.liana).toBe(1);
    }
  });

  it('GDD-LIFE-02 a life lost puts it back on its liana', () => {
    const dead = stomp(30);
    const lost = stepRun({ ...dead, player: { ...spawn(600, 700), grounded: false, vy: 200 } }, idle, level);
    expect(lost.phase).toBe('respawning');
    const back = run(lost, 200);
    expect([back.phase, back.lives.lives, back.enemies[0]!.alive, back.lianas[1]!.phase]).toEqual(['playing', LIVES_MAX - 1, true, 'held']);
    const grip = gripAt(liana, back.lianas[1]!);
    expect(back.enemies[0]!.x).toBe(grip.x);
  });
});
