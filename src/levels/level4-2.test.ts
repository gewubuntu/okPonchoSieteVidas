import { describe, expect, it } from 'vitest';
import { HITBOX, HURTBOX, LIVES_MAX, PEJELAGARTO } from '../config/tuning';
import { boxTouchesEnemy, freshEnemies, kindOf } from '../sim/enemy';
import { hurtbox } from '../sim/hazards';
import { gripAt } from '../sim/liana';
import { PEJELAGARTO_PERIOD } from '../sim/pejelagarto';
import { startRun, type RunState } from '../sim/run';
import { hold, keptRun, last, playLevel, press, putAt, type Bot, type Game } from './cenoteBots';
import { levelById } from './index';
import { LEVEL_4_2, LEVEL_4_2_BANK_ROW, LEVEL_4_2_ENEMIES, LEVEL_4_2_HILOS, LEVEL_4_2_LIANAS, LEVEL_4_2_RIVER, LEVEL_4_2_SECRET } from './level4-2';
import { climb, fling, kickBack, letGo, swing, toLiana } from './selvaBots';
import { gaps, validateLevel } from './validate';

// GDD-WLD-22, GDD-ENM-05: 4-2 over the real level data (L-014), driven by small bots through `stepRun`.
const BANK = LEVEL_4_2_BANK_ROW;
const play = (from: RunState, bot: (g: Game) => Bot, max?: number): RunState[] => playLevel(LEVEL_4_2, from, bot, max);
const at = (col: number, row = BANK): RunState => putAt(LEVEL_4_2, col, row);
const unhurt = (r: RunState): boolean => r.phase === 'playing' && r.lives.lives === LIVES_MAX;
/** He stands unhurt on the top of `row`, right of column `col`. */
const stands = (states: readonly RunState[], col: number, row = BANK): boolean => unhurt(last(states)) && last(states).player.grounded && last(states).player.y === row * 16 && last(states).player.x / 16 > col;
/** The let-go steps of a swing, every third of them, for which `states` ends well. */
const good = (ends: (k: number) => boolean): number[] => Array.from({ length: 40 }, (_, i) => i * 3).filter(ends);

/** Over the step under the first Tejedora, without a stop. */
function* lintel(g: Game): Bot {
  while (g.col < 71.3 || !g.p.grounded) yield press(1, g.col < 68 && ((g.p.grounded && g.col > 65.6) || g.p.vy < 0));
}
/** Lets go at step `k` of a swing, the first one that Pejelagarto `i` is going under for, and flies on as `fling` does. */
function* past(g: Game, i: number, k: number): Bot {
  while (!(swing(g) === k && (g.run.enemies[i]!.fish!.steps + (LEVEL_4_2_ENEMIES[i]!.phase ?? 0) + 80) % PEJELAGARTO_PERIOD < 60)) yield press(0);
  yield* fling(g, k);
}
function* fourVines(g: Game, looks = false): Bot {
  yield* toLiana(g, 3, 72.5);
  yield* fling(g, 14);
  yield* (looks ? past(g, 1, 14) : fling(g, 14));
  for (const k of [14, 20]) yield* fling(g, k);
}
/** The flooded court: to the wall, back to the short vine, and over on its way back. */
function* court(g: Game, k1 = 8, holds = 2, k2 = 80): Bot {
  yield* toLiana(g, 7, 111.4);
  yield* letGo(g, k1);
  yield* kickBack(g, 8, holds);
  yield* fling(g, k2);
}
function* mirror(g: Game): Bot {
  while (g.col < 129 || !g.p.grounded) yield press(1);
  yield* toLiana(g, 9, 134.4);
  for (const k of [12, 12, 20]) yield* fling(g, k);
}
/** To the top of the loose wall. */
function* rapids(g: Game, holds = 0, k2 = 80): Bot {
  while (g.col < 168 || !g.p.grounded) yield press(1);
  yield* toLiana(g, 12, 171.4);
  yield* past(g, 2, 14);
  yield* letGo(g, 8);
  yield* kickBack(g, 14, holds);
  yield* letGo(g, k2);
}
const wholeRun = (wait = 0): RunState[] =>
  play(startRun(LEVEL_4_2), function* (g) {
    yield* hold(wait, press(0));
    yield* toLiana(g, 0, 12.4);
    yield* fling(g, 14);
    yield* toLiana(g, 1, 30.4);
    yield* fling(g, 20);
    while (g.col < 48.2 || !g.p.grounded) yield press(1);
    yield* toLiana(g, 2, 56.4);
    yield* fling(g, 12);
    yield* lintel(g);
    yield* fourVines(g, true);
    yield* court(g);
    yield* mirror(g);
    yield* rapids(g);
    while (!g.p.grounded) yield press(1, true);
    while (true) yield press(1, g.col > 211.6);
  }, 6000);

/** From the second of the four vines: lets go after `wait` steps, steers over the Pejelagarto, gliding or falling (`drop`) onto it with jump held, and off its back to the stone. */
const offItsBack = (from: RunState, wait: number, drop: boolean): RunState[] =>
  play(from, function* (g) {
    yield* hold(wait, press(0));
    yield press(1, true);
    for (let n = 0; n < 200 && !g.p.grounded && g.p.liana === undefined; n++) {
      const dx = 86.5 - g.col;
      yield press(!g.run.enemies[1]!.alive ? (g.col < 89.6 ? 1 : 0) : Math.abs(dx) < 0.1 ? 0 : Math.sign(dx), !drop || g.p.vy < 0 || g.run.enemies[1]!.fish!.y - g.p.y < 20);
    }
  }, 700);

/** The last glide from the wall's top after `wait` steps there, off a jump or off a plain walk over its edge. */
const glided = (jump: boolean, wait: number): RunState[] =>
  play(at(190.6, 5), function* (g) {
    yield* hold(wait, press(0));
    if (jump) yield press(1, true);
    else {
      while (g.p.grounded) yield press(1);
      yield* hold(7, press(1));
    }
    while (!g.p.grounded) yield press(1, true);
  }, 700);

describe('GDD-WLD-22 4-2', () => {
  it('GDD-WLD-22 4-2 is 217 x 20, built ahead of its world, and passes the validator', () => {
    const entry = levelById('4-2')!;
    expect(entry).toMatchObject({ world: 4, name: 'El Río', place: 'ruinas', test: false, ahead: true });
    expect(entry.tips).toBeUndefined();
    expect([LEVEL_4_2.world.width, LEVEL_4_2.world.height]).toEqual([217, 20]);
    expect(validateLevel(entry)).toEqual([]);
    expect(LEVEL_4_2.abilities).toEqual({ glide: true, wallCling: true });
    expect(LEVEL_4_2_HILOS).toHaveLength(50);
    expect(LEVEL_4_2.ofrendas).toHaveLength(3);
    expect(gaps(LEVEL_4_2.world).map((g) => [g.col, g.col + g.width - 1])).toEqual(LEVEL_4_2_RIVER.map((r) => [r.col0, r.col1]));
  });

  it('GDD-WLD-22 the hollow: a jump and a glide fall short of its far side, most of the vine\'s forward swing lands there, and he can climb out of it', () => {
    const glide = play(at(8), function* (g) {
      while (g.col < 12.9) yield press(1);
      for (let n = 0; n < 200 && !(n > 2 && g.p.grounded); n++) yield press(1, g.p.liana === undefined);
    });
    expect(last(glide).player.liana).toBe(0);
    const plain = playLevel({ ...LEVEL_4_2, lianas: [] }, putAt({ ...LEVEL_4_2, lianas: [] }, 8, BANK), function* (g) {
      while (g.col < 12.9) yield press(1);
      for (let n = 0; n < 200 && !(n > 2 && g.p.grounded); n++) yield press(1, true);
    });
    expect(last(plain).player).toMatchObject({ grounded: true, y: 19 * 16 });
    const ks = good((k) => stands(play(at(5), function* (g) { yield* toLiana(g, 0, 12.4); yield* fling(g, k); }), 22.6));
    expect(ks.filter((k) => k < 30).length).toBeGreaterThanOrEqual(6);
    expect(last(play(at(18, 19), (g) => climb(g, 1, () => false), 400)).player.y).toBeGreaterThan(BANK * 16);
    for (const from of [18, 34]) {
      const out = play(at(from, 19), function* (g) { for (let n = 0; n < 200 && !(g.p.grounded && g.p.y === BANK * 16); n++) yield press(-1, n % 40 < 20); });
      expect(stands(out, 0), `${from}`).toBe(true);
    }
  });

  it('GDD-WLD-22 the high bank: a late let-go of the forward swing reaches it, an early one does not', () => {
    const ks = good((k) => stands(play(at(25), function* (g) { yield* toLiana(g, 1, 30.4); yield* fling(g, k); }), 36.6, 9));
    expect([ks.includes(3), ks.includes(9), ks.includes(15), ks.includes(24), ks.includes(36)]).toEqual([false, false, true, true, true]);
  });

  it('GDD-WLD-22, GDD-ENM-05 he hangs out of every Pejelagarto\'s reach on every vine, at every step of its swing', () => {
    const gars = LEVEL_4_2_ENEMIES.filter((e) => kindOf(e) === 'pejelagarto');
    expect(gars).toHaveLength(4);
    const hit: string[] = [];
    for (const [i, liana] of LEVEL_4_2_LIANAS.entries()) {
      for (let k = 0; k < 120; k++) {
        const held = { phase: 'held', k, dir: 1 } as const;
        const grip = gripAt(liana, held);
        const h = hurtbox({ ...startRun(LEVEL_4_2).player, x: grip.x, y: grip.y + HITBOX.height });
        for (const gar of gars) {
          const top = { ...freshEnemies([{ ...gar, phase: PEJELAGARTO.ringSteps + PEJELAGARTO.leapSteps / 2 }])[0]! };
          if (boxTouchesEnemy({ x0: h.x, x1: h.x + HURTBOX.width, y0: h.y, y1: h.y + HURTBOX.height }, gar, top)) hit.push(`vine ${i} step ${k}`);
        }
      }
    }
    expect(hit).toEqual([]);
  });

  it('GDD-WLD-22, GDD-ENM-05 the first Tejedora: a jump onto her block at a full run, from any place and held for any time, does not reach her on her stone', () => {
    const met: string[] = [];
    for (let from = 63.6; from < 68; from += 0.2) {
      for (const held of [10, 20, 30]) {
        const states = play(at(63.5), function* (g) {
          while (g.col < from) yield press(1);
          yield* hold(held, press(1, true));
          // Until he is past the block, or stands still against it.
          while (!(g.p.grounded && (g.col > 71.3 || g.p.vx === 0))) yield press(1);
        });
        if (!unhurt(last(states))) met.push(`${from.toFixed(1)} ${held}`);
      }
    }
    expect(met).toEqual([]);
  });

  it('GDD-WLD-22 the four vines: let go at the start of each swing and the Pejelagarto stops him now and then; whoever waits for it to go under always gets by', () => {
    const across = Array.from({ length: 18 }, (_, i) => stands(play(at(71.6), function* (g) { yield* hold(i * 10, press(0)); yield* fourVines(g); }), 99.6));
    expect(across.filter(Boolean).length).toBeGreaterThanOrEqual(12);
    expect(across).toContain(false);
    const looked = Array.from({ length: 9 }, (_, i) => stands(play(at(71.6), function* (g) { yield* hold(i * 20, press(0)); yield* fourVines(g, true); }), 99.6));
    expect(looked).not.toContain(false);
  });

  it('GDD-WLD-22 the secret: off the Pejelagarto\'s back he reaches the stone with the candle, whenever he came; no vine throws him there', () => {
    for (let wait = 0; wait < 120; wait += 40) {
      const hung = last(play(at(71.6), function* (g) { yield* hold(wait, press(0)); yield* toLiana(g, 3, 72.5); yield* fling(g, 14); }));
      expect(hung.player.liana, `${wait}`).toBe(4);
      const ends = [true, false].flatMap((drop) => Array.from({ length: 120 }, (_, i) => offItsBack(hung, i * 3 + 1, drop))).filter((s) => stands(s, LEVEL_4_2_SECRET.col - 2, LEVEL_4_2_SECRET.row));
      expect(ends.length, `${wait}`).toBeGreaterThanOrEqual(6);
      expect(ends.every((s) => !last(s).enemies[1]!.alive), `${wait}`).toBe(true);
    }
  });

  it('GDD-WLD-22 the flooded court: no throw of the long vine clears the wall; any kick back off it catches the short vine, whose way back carries him over', () => {
    for (const k of good(() => true)) {
      const thrown = play(at(107), function* (g) { yield* toLiana(g, 7, 111.4); yield* fling(g, k); });
      expect(last(thrown).player.grounded && last(thrown).player.x / 16 > 120.5, `${k}`).toBe(false);
    }
    for (const k1 of [1, 8, 16, 24]) for (const holds of [0, 6, 12]) expect(stands(play(at(107), (g) => court(g, k1, holds), 900), 120.6, 6), `${k1} ${holds}`).toBe(true);
    const ks = good((k) => stands(play(at(107), (g) => court(g, 8, 2, k), 900), 120.6, 6));
    expect(ks.filter((k) => k >= 60 && k < 110).length).toBeGreaterThanOrEqual(10);
  });

  it('GDD-WLD-31, GDD-WLD-22 the rapids\' wall does not wait: a kick in time carries him over it, half a second too long leaves it too low for the short vine', () => {
    for (const holds of [0, 8, 16]) expect(last(play(at(166), (g) => rapids(g, holds), 900)).player.liana, `${holds}`).toBeUndefined();
    const over = play(at(166), function* (g) { yield* rapids(g, 8); while (!g.p.grounded) yield press(g.col < 190.3 ? 1 : g.p.vx > 5 ? -1 : 0, g.col < 190.3); }, 900);
    expect(stands(over, 189.6, 5)).toBe(true);
    const slow = play(at(166), function* (g) { yield* rapids(g, 45); while (!g.p.grounded) yield press(1, true); }, 900);
    expect(slow.some((s) => s.player.liana === 14)).toBe(false);
    expect(Math.max(...slow.map((s) => s.player.x / 16))).toBeLessThan(190);
  });

  it('GDD-WLD-22 the last glide, whose Pejelagarto he cannot see from the wall\'s top: off a jump or off a walk it crosses over it at any time', () => {
    const [jumps, walks] = [true, false].map((jump) => Array.from({ length: 12 }, (_, i) => last(glided(jump, i * 15)).lives.lives === LIVES_MAX && last(glided(jump, i * 15)).player.x / 16 > 205.6));
    expect(jumps).not.toContain(false);
    expect(walks).not.toContain(false);
  });
});

/** The hilos taken in `states`, as column,row. */
const took = (states: readonly RunState[]): string[] => LEVEL_4_2_HILOS.flatMap((h, i) => (last(states).hilosTaken[i] ? [`${h.col},${h.row}`] : []));

describe('GDD-WLD-22 4-2 from its start to its exit', () => {
  it('GDD-WLD-22 a run with no mistake loses no life', () => {
    for (const wait of [0, 60, 120]) {
      const states = wholeRun(wait);
      expect([last(states).phase, last(states).lives.lives], `${wait}`).toEqual(['clear', LIVES_MAX]);
    }
  });

  it('GDD-WLD-22 that run takes every hilo but the two at the bottom of the hollows, for who falls in, and the two beside the candle', () => {
    const run = took(wholeRun());
    expect(LEVEL_4_2_HILOS.map((h) => `${h.col},${h.row}`).filter((h) => !run.includes(h))).toEqual(['20,17', '35,17', '89,7', '91,7']);
    for (const from of [18, 34]) expect(took(play(at(from, 19), () => hold(60, press(1)))), `${from}`).toHaveLength(1);
  });

  it('GDD-TEC-09 4-2 the run replays from its record', () => {
    const { steps, ...kept } = keptRun('4-2', LEVEL_4_2, () => void wholeRun());
    expect(kept).toEqual({ problem: null, firstDiff: -1, replayed: steps, clearTaped: steps, clearReplay: steps });
  });
});
