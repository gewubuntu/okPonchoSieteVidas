import { describe, expect, it } from 'vitest';
import { LIVES_MAX, PEJELAGARTO } from '../config/tuning';
import { boxHitsEnemy, boxTouchesEnemy, clawHitsEnemy, enemyBox, enemyPhase, freshEnemies, touchesEnemy, type Enemy } from './enemy';
import { spawn, type PlayerInput } from './movement';
import { PEJELAGARTO_PERIOD, pejelagartoAt } from './pejelagarto';
import { startRun, stepRun, type Level, type RunState } from './run';
import { parseTiles } from './tilemap';

// GDD-ENM-05: the Pejelagarto. The expected numbers are the GDD's: a 24 x 10 px box, 0.5 s of rings, a leap of 1.5 s with its top in the middle, 1.0 s under.
const idle: PlayerInput = { move: 0, jumpHeld: false };

// A river 8 wide, columns 4 to 11, its water at y 160; the fish in its middle, x 128, leaping 64 px.
const world = parseTiles(Array.from({ length: 12 }, (_, row) => (row < 8 ? '................' : '####........####')));
const def: Enemy = { kind: 'pejelagarto', x: 128, y: 160, ry: 64 };
const level: Level = { world, spawn: { x: 32, y: 128 }, ofrendas: [], spikes: [], crumbles: [], springs: [], platforms: [], tacos: [], pinatas: [], doors: [], keys: [], fragiles: [], enemies: [def] };
const at = (y: number, steps: number, vy: number): RunState => {
  const r = startRun(level);
  return { ...r, player: { ...spawn(128, y), grounded: false, vy }, enemies: [{ x: 128, dir: 1, alive: true, fish: { steps, ...pejelagartoAt(def, steps) } }] };
};

describe('GDD-ENM-05 the Pejelagarto', () => {
  it('GDD-ENM-05 rings the water 30 steps, leaps for 90 to its rise over the water and back, and is 60 under', () => {
    expect(PEJELAGARTO_PERIOD).toBe(180);
    const seen = [0, 29, 30, 75, 119, 120, 179, 180].map((n) => [n, pejelagartoAt(def, n).phase, pejelagartoAt(def, n).y]);
    expect(seen).toEqual([[0, 'rings', 168], [29, 'rings', 168], [30, 'leap', 168], [75, 'leap', 96], [119, 'leap', expect.closeTo(164.836, 2)], [120, 'under', 168], [179, 'under', 168], [180, 'rings', 168]]);
  });

  it('GDD-ENM-05 keeps the level\'s clock whatever Poncho does, `phase` steps on, never leaving its column', () => {
    let r = startRun(level);
    for (let n = 0; n <= 200; n++) {
      const want = pejelagartoAt(def, n);
      expect([r.enemies[0]!.x, r.enemies[0]!.fish!.y, enemyPhase(r.enemies[0]!)], `${n}`).toEqual([128, want.y, want.phase]);
      r = stepRun(r, { move: n % 20 < 10 ? 1 : -1, jumpHeld: n % 40 < 10 }, level);
    }
    const late = freshEnemies([{ ...def, phase: 75 }])[0]!;
    expect(enemyBox(def, late)).toEqual({ x0: 128 - PEJELAGARTO.width / 2, x1: 128 + PEJELAGARTO.width / 2, y0: 96 - PEJELAGARTO.height / 2, y1: 96 + PEJELAGARTO.height / 2 });
  });

  it('GDD-ENM-05 in the air its touch costs a life; under water nothing touches it: not he, his claw, a fireball nor the Chile Fantasma', () => {
    const box = { x0: 100, x1: 156, y0: 100, y1: 200 };
    for (const [steps, out] of [[10, false], [40, true], [75, true], [118, true], [150, false]] as const) {
      const r = at(pejelagartoAt(def, steps).y + 16, steps, 0);
      const fish = r.enemies[0]!;
      const b = enemyBox(def, fish);
      expect([touchesEnemy(r.player, def, fish), clawHitsEnemy(b, def, fish), boxHitsEnemy(b, def, fish), boxTouchesEnemy({ ...box, y0: b.y0 }, def, fish)], `${steps}`).toEqual([out, out, out, out]);
    }
    expect(stepRun(at(112, 74, -60), idle, level).lives.lives).toBe(LIVES_MAX - 1);
  });

  it('GDD-ENM-05 landing on it in the air is a stomp: it is gone and he bounces, higher with jump held; under water he falls past it', () => {
    const top = pejelagartoAt(def, 75).y - PEJELAGARTO.height / 2;
    const after = stepRun(at(top - 1, 74, 120), { move: 0, jumpHeld: true }, level);
    expect([after.enemies[0]!.alive, after.stomped, after.player.vy < -300, after.lives.lives]).toEqual([false, true, true, LIVES_MAX]);
    const miss = stepRun(at(162, 140, 120), idle, level);
    expect([miss.enemies[0]!.alive, miss.stomped]).toEqual([true, false]);
  });
});
