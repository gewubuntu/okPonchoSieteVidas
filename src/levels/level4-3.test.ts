import { describe, expect, it } from 'vitest';
import { LIVES_MAX, TILE } from '../config/tuning';
import { kindOf } from '../sim/enemy';
import { startRun, stepRun, type Level, type RunState } from '../sim/run';
import type { PlayerInput } from '../sim/movement';
import { hold, keptRun, last, playLevel, press, putAt, type Bot, type Game } from './cenoteBots';
import { levelById } from './index';
import { LEVEL_4_3, LEVEL_4_3_ENEMIES, LEVEL_4_3_HILOS, LEVEL_4_3_ROW, LEVEL_4_3_SECRET } from './level4-3';
import { about, climb, feet, glideTo, letGo, rise, touches } from './selvaBots';
import { gaps, validateLevel } from './validate';

// GDD-WLD-23, GDD-WLD-20, GDD-ENM-05: 4-3 over the real level data (L-014), driven by small bots through `stepRun`.
const ROW = LEVEL_4_3_ROW;
/** The level with nobody in it: what the rooms themselves allow. */
const CALM: Level = { ...LEVEL_4_3, enemies: [] };
const play = (from: RunState, bot: (g: Game) => Bot, level = LEVEL_4_3, max?: number): RunState[] => playLevel(level, from, bot, max);
const unhurt = (r: RunState): boolean => r.phase === 'playing' && r.lives.lives === LIVES_MAX;
/** He stands unhurt on the top of `row`. */
const standsOn = (states: readonly RunState[], row: number): boolean => unhurt(last(states)) && last(states).player.grounded && last(states).player.y === row * TILE;
/** The let-go steps of a swing, every third of them, for which `ends` is true. */
const good = (ends: (k: number) => boolean): number[] => Array.from({ length: 40 }, (_, i) => i * 3).filter(ends);

/** What a player who looks ahead does: is he unhurt `n` steps on, holding this? */
const safe = (r: RunState, input: PlayerInput, n: number): boolean => {
  for (let i = 0; i < n; i++) {
    r = stepRun(r, input, LEVEL_4_3);
    if (!unhurt(r)) return false;
  }
  return true;
};
/** Up the throat: on the air while it is clear for half a second, else to the nearer wall and on to it until it is. */
function* throat(g: Game): Bot {
  while (g.col < 49) yield press(1);
  let side = 0;
  while (feet(g) > 20.5) {
    const up = press(0, !(g.p.grounded && g.p.jumpWasHeld));
    if (side === 0 && (feet(g) > 34 || safe(g.run, up, 30))) yield up;
    else {
      if (side === 0) side = g.col > 49 ? 1 : -1;
      if (!(g.p.clinging || g.p.wallSide === side)) yield press(side, true);
      else if (safe(g.run, press(-side, true), 45)) {
        yield press(-side, true);
        side = 0;
      } else yield press(side);
      if (g.p.grounded) side = 0;
    }
  }
  yield* glideTo(g, 1);
}
/** From the hall up the chimney onto the pillar, and off its edge, at column `edge`, to the vine. */
function* toHeartsVine(g: Game, edge = 75.5): Bot {
  while (g.col < 71.6) yield press(1);
  yield* climb(g, 1, () => g.p.grounded && feet(g) < 15);
  for (let n = 0; n < 20 && g.col > edge - 0.9; n++) yield press(-1);
  while (g.col < edge) yield press(1);
  for (let n = 0; n < 120 && g.p.liana === undefined && !(g.p.grounded && n > 2); n++) yield press(1, true);
}
/** Lets go of it at step `k`, into the air, and up to the last terrace. */
function* soar(g: Game, k: number): Bot {
  yield* letGo(g, k);
  while (g.col < 86 && !(g.p.grounded && feet(g) > ROW.vent)) yield press(1, true);
  yield* rise(g, 4, about(87));
  yield* glideTo(g, 1);
}
/** Down the well in the lane at column `col`, the poncho open or shut, and only braked at its foot. */
function* down(g: Game, col: number, open: boolean): Bot {
  while (g.col < col) yield press(1, !g.p.grounded);
  while (!(g.p.grounded && feet(g) > 20)) yield press(Math.abs(col - g.col) < 0.2 ? 0 : Math.sign(col - g.col), open || feet(g) > 24);
}
/** Through the loose wall, onto the air behind it and up to the tower's foot. */
function* wind(g: Game): Bot {
  while (g.col < 118.4) yield press(1);
  yield* hold(16, press(1, true));
  while (g.col < 119.7) yield press(1, g.p.grounded && !g.p.jumpWasHeld);
  yield* rise(g, 18.6, about(121.4));
}
/** The tower climbed, with `held` steps of rest at each wall. */
const tower = (held: number) => play(putAt(CALM, 112, ROW.well), function* (g) {
  yield* wind(g);
  yield* climb(g, -1, () => g.p.grounded, held);
}, CALM);
const wholeRun = (wait = 0): RunState[] =>
  play(startRun(LEVEL_4_3), function* (g) {
    yield* hold(wait, press(0));
    while (g.col < 17.4) yield press(1);
    while (g.p.grounded) yield press(0);
    yield* rise(g, 30, about(18));
    yield* glideTo(g, 1);
    while (g.col < 29.2) yield press(1);
    while (g.col < 33) yield press(1, g.p.vy < 0 || (g.p.grounded && !g.p.jumpWasHeld));
    while (g.col < 46) yield press(1);
    yield* throat(g);
    yield* toHeartsVine(g);
    yield* soar(g, 6);
    while (g.col < 98.6) yield press(1);
    yield* down(g, 107.2, true);
    yield* wind(g);
    yield* climb(g, -1, () => g.p.grounded);
    while (true) yield press(1);
  }, LEVEL_4_3, 4000);

describe('GDD-WLD-23 4-3', () => {
  it('GDD-WLD-23 4-3 is 142 x 51, built ahead of its world, and passes the validator', () => {
    const entry = levelById('4-3')!;
    expect(entry).toMatchObject({ world: 4, name: 'La Pirámide', place: 'ruinas', test: false, ahead: true });
    expect(entry.tips).toBeUndefined();
    expect([LEVEL_4_3.world.width, LEVEL_4_3.world.height]).toEqual([142, 51]);
    expect(validateLevel(entry)).toEqual([]);
    expect(LEVEL_4_3.abilities).toEqual({ glide: true, wallCling: true });
    expect(LEVEL_4_3_HILOS).toHaveLength(50);
    expect(LEVEL_4_3.ofrendas).toHaveLength(3);
    expect(LEVEL_4_3_ENEMIES.map(kindOf)).toEqual(['mono', 'murcielago', 'murcielago', 'mono', 'mono']);
    // One pit in the whole climb: every other fall lands on stone.
    expect(gaps(LEVEL_4_3.world).map((g) => [g.col, g.col + g.width - 1])).toEqual([[76, 84]]);
  });

  it('GDD-WLD-23 the floor that breathes: wherever he stands on it, and however late he opens the poncho, it takes him down and the air takes him to the terrace', () => {
    for (const stop of [16.4, 17.2, 18, 18.8]) {
      for (const late of [0, 10, 20, 200]) {
        const up = play(putAt(LEVEL_4_3, 12, ROW.court), function* (g) {
          while (g.col < stop) yield press(1);
          while (g.p.grounded) yield press(0);
          yield* hold(late, press(0));
          yield* rise(g, 30, about(18));
          yield* glideTo(g, 1);
        });
        expect(standsOn(up, ROW.terrace), `${stop} ${late}`).toBe(true);
      }
    }
  });

  it('GDD-WLD-23, GDD-MOV-08 there is no other way up: a jump and a kick off the court\'s far wall stay a tile and more under the terrace', () => {
    for (const from of [18.5, 20, 21.5]) for (const held of [0, 5, 10]) expect(Math.min(...play(putAt(CALM, from, ROW.court), (g) => climb(g, 1, () => false, held), CALM, 200).map((r) => r.player.y / TILE)), `${from} ${held}`).toBeGreaterThan(ROW.terrace + 1);
  });

  it('GDD-ENM-05, GDD-WLD-23 the monkey\'s vine is the only way to the shelf: free, its forward swing carries him there; from the terrace he cannot reach it', () => {
    const ks = good((k) => standsOn(play(putAt(CALM, 31, 30), function* (g) {
      for (let n = 0; n < 60 && g.p.liana === undefined; n++) yield press(1, true);
      yield* letGo(g, k);
      while (!g.p.grounded) yield press(1, true);
    }, CALM), 27));
    expect([ks.includes(6), ks.includes(15), ks.includes(18), ks.includes(27), ks.includes(36)]).toEqual([false, true, true, true, false]);
    for (const from of [36, 37, 38, 39]) {
      for (const held of [10, 20, 30]) {
        const tried = play(putAt(CALM, from, ROW.terrace), function* (g) {
          yield* hold(held, press(1, true));
          for (let n = 0; n < 60 && !touches(g, 1); n++) yield press(1);
          yield press(1);
          yield* hold(20, press(-1, true));
          for (let n = 0; n < 90 && !g.p.grounded; n++) yield press(1, true);
        }, CALM);
        expect(standsOn(tried, 27), `${from} ${held}`).toBe(false);
      }
    }
  });

  it('GDD-WLD-23, GDD-ENM-04 the throat: who only holds jump meets a bat, who reads them and holds the walls gets up', () => {
    const waits = Array.from({ length: 15 }, (_, i) => i * 20);
    const blind = waits.filter((w) => standsOn(play(putAt(LEVEL_4_3, 46, ROW.terrace), function* (g) {
      yield* hold(w, press(0));
      while (g.col < 49) yield press(1);
      yield* rise(g, 20.5, about(49));
      yield* glideTo(g, 1);
    }), ROW.hall));
    expect(blind.length).toBeLessThanOrEqual(5);
    const read = waits.filter((w) => standsOn(play(putAt(LEVEL_4_3, 46, ROW.terrace), function* (g) {
      yield* hold(w, press(0));
      yield* throat(g);
    }), ROW.hall));
    expect(read.length).toBeGreaterThanOrEqual(12);
  });

  it('GDD-WLD-23 the secret: from the air\'s top one kick off the marked wall on the right lands him in the niche with the candle', () => {
    for (const from of [18.8, 20, 21]) {
      for (const held of [0, 3, 6]) {
        const s = play(putAt(CALM, 49, 38), function* (g) {
          yield* rise(g, from);
          yield* climb(g, 1, () => g.p.grounded || (feet(g) < 15.5 && g.p.kickedSide === 1), held);
          for (let n = 0; n < 80 && !g.p.grounded; n++) yield press(-1, true);
        }, CALM);
        expect([standsOn(s, LEVEL_4_3_SECRET.row), last(s).player.x < 47 * TILE], `${from} ${held}`).toEqual([true, true]);
      }
    }
  });

  it('GDD-WLD-23 the heart is one line, kick, swing and soar: the vine is caught off the pillar, most of its forward swing flies into the air, and without it he falls', () => {
    for (const edge of [75, 75.5, 76]) expect(last(play(putAt(CALM, 70, ROW.hall), (g) => toHeartsVine(g, edge), CALM)).player.liana, `${edge}`).toBe(2);
    const ks = good((k) => standsOn(play(putAt(CALM, 70, ROW.hall), function* (g) {
      yield* toHeartsVine(g);
      yield* soar(g, k);
    }, CALM), ROW.last));
    for (const k of [3, 6, 9, 12, 15]) expect(ks, `${k}`).toContain(k);
    for (const k of [60, 75, 90]) expect(ks, `${k}`).not.toContain(k);
    const bare: Level = { ...CALM, lianas: [] };
    for (const edge of [75, 75.5, 76]) expect(last(play(putAt(bare, 70, ROW.hall), function* (g) {
      yield* toHeartsVine(g, edge);
      yield* hold(200, press(1, true));
    }, bare)).lives.lives, `${edge}`).toBe(LIVES_MAX - 1);
  });

  it('GDD-WLD-23, GDD-ENM-05 the well: down either wall the monkey never reaches him; its threads hang where it does, now and then', () => {
    const waits = Array.from({ length: 12 }, (_, i) => i * 10);
    const safely = (col: number, open: boolean): number => waits.filter((w) => standsOn(play(putAt(LEVEL_4_3, 97, ROW.last), function* (g) {
      yield* hold(w, press(0));
      yield* down(g, col, open);
    }), ROW.well)).length;
    for (const col of [99.8, 107.2]) expect([safely(col, true), safely(col, false)], `${col}`).toEqual([12, 12]);
    for (const col of [100.5, 106.5]) {
      expect(safely(col, true), `${col}`).toBeGreaterThanOrEqual(6);
      expect(safely(col, true), `${col}`).toBeLessThanOrEqual(10);
    }
  });

  it('GDD-WLD-23, GDD-WLD-31 the tower that leaves: kicked at once, or after a quarter of a second at each wall, it is a way up; half a second at each, and it is gone under him, onto the floor he came from', () => {
    for (const held of [0, 8, 15]) expect([standsOn(tower(held), ROW.crown), last(tower(held)).player.x > 123 * TILE], `${held}`).toEqual([true, true]);
    for (const held of [28, 34]) {
      const fell = tower(held);
      expect([unhurt(last(fell)), last(fell).player.y > 12 * TILE], `${held}`).toEqual([true, true]);
    }
  });
});

/** The hilos taken in `states`, as column,row. */
const took = (states: readonly RunState[]): string[] => LEVEL_4_3_HILOS.flatMap((h, i) => (last(states).hilosTaken[i] ? [`${h.col},${h.row}`] : []));

describe('GDD-WLD-23 4-3 from its start to its exit', () => {
  it('GDD-WLD-23 a run with no mistake loses no life', () => {
    for (const wait of [0, 60]) {
      const states = wholeRun(wait);
      expect([last(states).phase, last(states).lives.lives], `${wait}`).toEqual(['clear', LIVES_MAX]);
      if (wait === 0) expect(took(states).length).toBeGreaterThanOrEqual(25);
    }
  });

  it('GDD-TEC-09 4-3 the run replays from its record', () => {
    const { steps, ...kept } = keptRun('4-3', LEVEL_4_3, () => void wholeRun());
    expect(kept).toEqual({ problem: null, firstDiff: -1, replayed: steps, clearTaped: steps, clearReplay: steps });
  });
});
