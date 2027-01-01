import { describe, expect, it } from 'vitest';
import { LIVES_MAX, RUN, STEP, TEJEDORA } from '../config/tuning';
import { enemyBox, enemyPhase, overlaps, type Enemy } from './enemy';
import { hurtbox } from './hazards';
import { spawn, type PlayerInput } from './movement';
import { startRun, stepRun, type Level, type RunState } from './run';
import { tejedoraTop } from './tejedora';
import { parseTiles } from './tilemap';

// GDD-ENM-05: the Tejedora. The expected numbers are the GDD's: a 12 x 12 px box, a thread that quivers 0.5 s, a drop at 180 px/s, 1.0 s hanging, a
// climb at 45 px/s. Her lintel is column 20, row 3; her thread starts at y 64 and is 64 px long; the ground's top is at y 160, so she hangs at his head.
const idle: PlayerInput = { move: 0, jumpHeld: false };
const right: PlayerInput = { move: 1, jumpHeld: false };
const world = parseTiles(Array.from({ length: 12 }, (_, row) => (row === 3 ? '....................#...................' : row < 10 ? '.'.repeat(40) : '#'.repeat(40))));
const def: Enemy = { kind: 'tejedora', x: 328, y: 64, ry: 64 };
const level: Level = { world, spawn: { x: 40, y: 160 }, ofrendas: [], spikes: [], crumbles: [], springs: [], platforms: [], tacos: [], pinatas: [], doors: [], keys: [], fragiles: [], enemies: [def] };
const at = (x: number, y = 160): RunState => {
  const r = startRun(level);
  return { ...r, player: { ...spawn(x, y), grounded: y === 160 } };
};
const phase = (r: RunState) => enemyPhase(r.enemies[0]!);

describe('GDD-ENM-05 the Tejedora', () => {
  it('GDD-ENM-05 waits under her stone until he is in the columns 2 to each side of her thread, whichever side he comes from', () => {
    for (const side of [-1, 1]) {
      expect(phase(stepRun(at(328 + side * 46), idle, level))).toBe('wait');
      expect(phase(stepRun(at(328 + side * 45.9), idle, level))).toBe('quiver');
    }
    expect(startRun(level).enemies[0]!.thread!.y).toBe(70);
  });

  it('GDD-ENM-05 does not see him over her, nor far under her thread\'s end', () => {
    const sees = (y: number, l = level) => phase(stepRun({ ...at(328, y), player: { ...spawn(328, y), grounded: false } }, idle, l));
    expect(sees(96)).toBe('wait'); // his head is over her middle
    expect(sees(104)).toBe('quiver');
    const deep = { ...level, world: parseTiles(Array.from({ length: 24 }, (_, row) => (row === 3 ? '....................#...................' : '.'.repeat(40)))) };
    expect(sees(70 + 64 + TEJEDORA.sightY + 32, deep)).toBe('quiver');
    expect(sees(70 + 64 + TEJEDORA.sightY + 33, deep)).toBe('wait');
  });

  it('GDD-ENM-05 quivers 30 steps, drops 64 px in 22, hangs 60 and climbs in 86, back to waiting at the top', () => {
    let r: RunState = { ...at(328 - 45), player: { ...spawn(328 - 45, 160), grounded: true } };
    const count: Record<string, number> = {};
    const ys: number[] = [];
    for (let n = 0; n < 400; n++) {
      r = stepRun(r, n < 1 ? idle : { move: -1, jumpHeld: false }, level);
      if (phase(r) === 'wait') break;
      count[phase(r)] = (count[phase(r)] ?? 0) + 1;
      ys.push(r.enemies[0]!.thread!.y);
      expect(r.enemies[0]!.x).toBe(328);
    }
    expect(count).toEqual({ quiver: 30, drop: 22, hang: 60, climb: 86 });
    expect(Math.max(...ys)).toBe(70 + 64);
    expect(r.enemies[0]!.thread!.y).toBe(tejedoraTop(def));
  });

  it('GDD-ENM-05 he runs past under her unhurt at a full run, and is hit if he stops there', () => {
    let r: RunState = { ...at(200), player: { ...spawn(200, 160), grounded: true, vx: RUN.maxSpeed } };
    for (let n = 0; n < 200; n++) r = stepRun(r, right, level);
    expect([r.lives.lives, r.player.x > 400]).toEqual([LIVES_MAX, true]);
    let still = at(328);
    for (let n = 0; n < 60; n++) still = stepRun(still, idle, level);
    expect(still.lives.lives).toBe(LIVES_MAX - 1);
  });

  it('GDD-ENM-05 a full run\'s box is clear of hers before her quiver is over', () => {
    const clear = Math.ceil((TEJEDORA.sightX + 6 + TEJEDORA.width / 2 + 5) / (RUN.maxSpeed * STEP));
    expect(clear).toBeLessThan(TEJEDORA.quiverSteps);
  });

  it('GDD-ENM-05 her touch costs a life in any state, and a stomp on her defeats her', () => {
    const r = at(328, 100);
    const h = hurtbox(r.player);
    expect(overlaps({ x0: h.x, x1: h.x + h.w, y0: h.y, y1: h.y + h.h }, enemyBox(def, r.enemies[0]!))).toBe(true);
    expect(stepRun({ ...r, player: { ...r.player, vy: -60 } }, idle, level).lives.lives).toBe(LIVES_MAX - 1);
    const low: RunState = { ...at(328, 127), enemies: [{ x: 328, dir: 1, alive: true, thread: { phase: 'hang', age: 0, y: 134 } }] };
    const after = stepRun({ ...low, player: { ...low.player, grounded: false, vy: 120 } }, idle, level);
    expect([after.enemies[0]!.alive, after.stomped, after.lives.lives]).toEqual([false, true, LIVES_MAX]);
  });
});
