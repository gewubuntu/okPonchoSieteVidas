import { describe, expect, it } from 'vitest';
import { LIVES_MAX, RANA, TILE } from '../config/tuning';
import { enemyBox, enemyPhase, freshEnemies, touchesEnemy, type Enemy } from './enemy';
import { spawn, type PlayerInput } from './movement';
import { RANA_PERIOD, ranaAt } from './rana';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles } from './tilemap';

// GDD-ENM-05: the Rana de ojos rojos. The expected numbers are the GDD's: a 12 x 10 px box, 1.5 s asleep, 0.5 s awake, 0.5 s across, 16 px up on the way.
const idle: PlayerInput = { move: 0, jumpHeld: false };

// A shaft 4 wide, columns 3 to 6 (x 48 to 112), its floor's top at y 160. The Rana's middle at y 72, 26 px either side of x 80.
const world = parseTiles([...Array.from({ length: 10 }, () => '###....###'), '##########']);
const def: Enemy = { kind: 'rana', x: 80, y: 72, rx: 26 };
const level: Level = { world, spawn: { x: 80, y: 160 }, ofrendas: [], spikes: [], crumbles: [], springs: [], platforms: [], tacos: [], pinatas: [], doors: [], keys: [], fragiles: [], enemies: [def] };
const at = (x: number, y: number, steps: number, o: Partial<RunState['player']> = {}): RunState => {
  const r = startRun(level);
  const { x: fx, dir, ...frog } = ranaAt(def, steps);
  return { ...r, player: { ...spawn(x, y), grounded: false, ...o }, enemies: [{ x: fx, dir, alive: true, frog: { steps, ...frog } }] };
};

describe('GDD-ENM-05 the Rana', () => {
  it('GDD-ENM-05 sleeps 90 steps, is awake 30 and hops across in 30, 16 px up in the middle of it, and the same back', () => {
    expect(RANA_PERIOD).toBe(300);
    const seen = [0, 89, 90, 119, 120, 135, 149, 150, 239, 240, 269, 270, 285, 300].map((n) => {
      const r = ranaAt(def, n);
      return [n, r.phase, r.dir, r.x, r.y];
    });
    expect(seen).toEqual([
      [0, 'sleep', 1, 54, 72], [89, 'sleep', 1, 54, 72], [90, 'awake', 1, 54, 72], [119, 'awake', 1, 54, 72],
      [120, 'hop', 1, 54, 72], [135, 'hop', 1, 80, 56], [149, 'hop', 1, expect.closeTo(104.267, 2), expect.closeTo(69.938, 2)],
      [150, 'sleep', -1, 106, 72], [239, 'sleep', -1, 106, 72], [240, 'awake', -1, 106, 72], [269, 'awake', -1, 106, 72],
      [270, 'hop', -1, 106, 72], [285, 'hop', -1, 80, 56], [300, 'sleep', 1, 54, 72],
    ]);
  });

  it('GDD-ENM-05 keeps the level\'s clock whatever Poncho does, `phase` steps on, with its box against each wall', () => {
    let r = startRun(level);
    for (let n = 0; n <= 300; n++) {
      const want = ranaAt(def, n);
      expect([r.enemies[0]!.x, r.enemies[0]!.frog!.y, enemyPhase(r.enemies[0]!)], `${n}`).toEqual([want.x, want.y, want.phase]);
      r = stepRun(r, { move: n % 90 < 45 ? 1 : -1, jumpHeld: n % 40 < 10 }, { ...level, enemies: [def] });
      if (r.phase !== 'playing') throw new Error(`hit at ${n}`);
    }
    const late = freshEnemies([{ ...def, phase: 150 }])[0]!;
    expect([late.x, late.dir]).toEqual([106, -1]);
    expect(enemyBox(def, freshEnemies([def])[0]!)).toEqual({ x0: 3 * TILE, x1: 3 * TILE + RANA.width, y0: 72 - RANA.height / 2, y1: 72 + RANA.height / 2 });
    expect(enemyBox(def, late).x1).toBe(7 * TILE);
  });

  it('GDD-ENM-05 asleep it is harmless to touch, awake or hopping it costs a life', () => {
    for (const [steps, hurts] of [[10, false], [88, false], [90, true], [118, true], [121, true]] as const) {
      const r = at(54, 88, steps, { vy: -60 });
      expect(touchesEnemy(r.player, def, r.enemies[0]!), `${steps}`).toBe(hurts);
    }
    expect(stepRun(at(54, 88, 10, { vy: -60 }), idle, level).lives.lives).toBe(LIVES_MAX);
    expect(stepRun(at(54, 88, 100, { vy: -60 }), idle, level).lives.lives).toBe(LIVES_MAX - 1);
  });

  it('GDD-ENM-05 a stomp defeats it and bounces him, asleep too', () => {
    for (const steps of [10, 100]) {
      const after = stepRun(at(54, 66.5, steps, { vy: 120 }), idle, level);
      expect([after.enemies[0]!.alive, after.stomped, after.player.vy < 0, after.lives.lives], `${steps}`).toEqual([false, true, true, LIVES_MAX]);
    }
  });
});
