import { describe, expect, it } from 'vitest';
import { LIVES_MAX, LLUVIA, TILE } from '../config/tuning';
import type { PlayerState } from '../sim/movement';
import { startRun, type RunState } from '../sim/run';
import { floatTo, hold, hopAndDive, jumpAndDive, keptRun, last, playLevel, press, putAt, walkTo, type Bot, type Game } from './cenoteBots';
import { levelById } from './index';
import {
  LEVEL_5_3,
  LEVEL_5_3_ANGUILAS,
  LEVEL_5_3_ARCA,
  LEVEL_5_3_BAIT_BANK_ROW,
  LEVEL_5_3_CURTAIN,
  LEVEL_5_3_FLOOR_ROW,
  LEVEL_5_3_FLUME_ROW,
  LEVEL_5_3_HIGH_ROW,
  LEVEL_5_3_HILOS,
  LEVEL_5_3_LLUVIAS,
  LEVEL_5_3_OFRENDAS,
  LEVEL_5_3_SALTS,
  LEVEL_5_3_SURFACE_ROW,
  LEVEL_5_3_WALL,
  LEVEL_5_3_WALL_ROW,
} from './level5-3';
import { validateLevel } from './validate';

// GDD-WLD-28, GDD-WLD-24, GDD-ENM-06, GDD-WLD-30: 5-3 over the real level data (L-014), driven by small bots through `stepRun`.
const play = (from: RunState, bot: (g: Game) => Bot, max?: number): RunState[] => playLevel(LEVEL_5_3, from, bot, max);
const at = (col: number, row: number, o: Partial<PlayerState> = {}): RunState => putAt(LEVEL_5_3, col, row, o);
/** Floating at column `col` in one of the first four rooms. */
const afloat = (col: number): RunState => at(col, LEVEL_5_3_SURFACE_ROW + 1, { grounded: false, swimming: true });
/** The step of the ark's round of rain. */
const rain = (g: Game): number => g.run.lluvias![0]!;

/** A tap of jump, 4 steps long. */
function* tap(move: number): Bot {
  yield* hold(4, press(move, true));
  yield press(move);
}
/** Down until the dive is spent, his middle under the row of the cloud. */
function* spent(g: Game, cloudRow: number, move: number): Bot {
  while (g.mid < cloudRow || g.p.vy > 60) yield press(move);
}
/** Up to the surface, along it to the bank's side, and a hop onto it. */
function* ashore(g: Game): Bot {
  while (!(g.p.swimming && g.p.vy === 0 && g.p.vx === 0)) yield press(1, true);
  yield press(1);
  while (!g.p.grounded) yield press(1, true);
}
/** Straight up out of the water, and onto the ground to the right once his feet are over row `over`. */
function* outRight(g: Game, over: number): Bot {
  while (g.p.swimming) yield press(0, true);
  while (!g.p.grounded && !g.p.swimming) yield press(g.p.y < over * TILE ? 1 : 0, true);
}

/** The false floor: a dive from the bank, one more before the wall, under it, and onto the bait's bank. */
function* falseFloor(g: Game): Bot {
  yield* walkTo(g, 6.6);
  yield* jumpAndDive(g, 13);
  yield* hold(60, press(1));
  while (!g.p.swimming || g.mid > LEVEL_5_3_SURFACE_ROW + 0.05) yield press(1, true);
  yield* floatTo(g, 26);
  yield* hopAndDive(g, 27.8);
  yield* walkTo(g, 32);
  yield* ashore(g);
}
/** The bait: along the cloud to column `stand`, still until the mist whirls, aside (`step`), and up through the broken crust. */
function* bait(g: Game, stand = 66, step: 1 | -1 = -1): Bot {
  yield* walkTo(g, 51.8);
  yield* hold(20, press(1));
  yield* walkTo(g, stand);
  while (g.run.anguilas![0]!.phase !== 'whirl') yield press(0);
  while (!g.run.lajasBroken![0]) yield press(Math.abs(g.col - stand) < 2 ? step : 0);
  while (Math.abs(g.col - 66) > 0.15) yield press(Math.sign(66 - g.col));
  while (g.p.swimming) yield press(0, true);
  while (!g.p.grounded) yield press(1, true);
}
/** The cloud forest: a dive, `taps` taps before the curtain, one more behind it if `again`, and up. */
function* forest(g: Game, taps = 1, again = true): Bot {
  yield* walkTo(g, 81.4);
  yield* jumpAndDive(g, 88.6);
  for (let k = 0; k < taps; k++) {
    yield* spent(g, 24, 1);
    yield* tap(1);
  }
  for (let n = 0; g.col < 95 && n < 400; n++) yield press(1);
  if (again) yield* tap(1);
  while (g.p.vy > 60) yield press(1);
  yield* outRight(g, 10.6);
}
/** The ark: off the bank on step `start` of the rain's round, under the wide curtain by taps, and up behind it while no straws fall. */
function* ark(g: Game, start = 125): Bot {
  yield* walkTo(g, 109.6);
  while (rain(g) !== start) yield press(0);
  yield* jumpAndDive(g, 118);
  while (g.col < 126.6) {
    if (g.mid > 24 && g.mid < 29.5 && g.p.vy < 60) yield* tap(1);
    else yield press(1);
  }
  yield* walkTo(g, 134.6);
  while (rain(g) > 45 && rain(g) < 120) {
    if (g.mid < 26) yield* tap(0);
    else yield press(rain(g) % 20 < 10 ? 1 : -1);
  }
  while (g.col > 134.9) yield press(-1);
  yield* tap(0);
  while (g.p.vy > 60) yield press(0);
  yield* outRight(g, 10.6);
}

const COMBS = [[161, 163, 19], [178, 180, 19], [195, 198, 19], [212, 215, 20]] as const;
const ISLETS = [[171, 171], [188, 188], [205, 206], [222, 229]] as const;
/** The flume: under each comb shut, open when his hat is about to clear its far foot, and at the top a dive, or a glide while rock is under him. */
function* flume(g: Game, { late = 0, early = 0 } = {}): Bot {
  yield* walkTo(g, 149.3);
  yield press(1, true);
  while (g.p.vy < -40) yield press(1, true);
  while (true) {
    yield press(1);
    yield* hold(2, press(1, true));
    while (!g.p.swimming) yield press(1);
    for (let n = 0; ; n++) {
      const comb = COMBS.find((c) => (c[1] + 1) * TILE > g.p.x - 60 && c[0] * TILE < g.p.x + 160);
      const under = (g.mid - LEVEL_5_3_FLUME_ROW) * TILE - (comb ? (comb[2] + 1 - LEVEL_5_3_FLUME_ROW) * TILE + 16 : 0);
      const up = Math.sqrt((2 * Math.max(0, under)) / 1500) * 60 + Math.max(0, g.p.vy) / 40;
      const clear = comb ? ((comb[1] + 1) * TILE + 6 - g.p.x) / 4 : 0;
      if (n >= 14 && up >= clear - early) break;
      yield press(1);
    }
    while (g.p.swimming) yield press(1, true);
    const rock = (): boolean => ISLETS.some((k) => k[0] * TILE - 6 < g.p.x + 40 && (k[1] + 1) * TILE + 6 > g.p.x);
    for (let n = 0; g.p.vy < -20 || rock() || n++ < late; ) {
      yield press(1, rock() && g.p.vy >= -20);
      if (g.p.grounded) return;
    }
  }
}
/** The doors: a dive off the wall, `taps` taps in the salt, and up along the far side to the exit. */
function* doors(g: Game, taps = 1): Bot {
  yield* walkTo(g, 229.2);
  yield* jumpAndDive(g, 233);
  for (let k = 0; k < taps; k++) {
    yield* spent(g, 22, 1);
    yield* tap(1);
  }
  while (g.p.vy > 60) yield press(1);
  yield* hold(120, press(1, true));
}
/** The secret: thrown up beside the hollow curtain onto its top, a dive in through both crusts, and out by a launch and kicks. */
function* secret(g: Game): Bot {
  yield* walkTo(g, 109.6);
  while (rain(g) !== 170) yield press(0);
  yield* jumpAndDive(g, 119.5);
  yield* spent(g, 24, 1);
  yield* tap(1);
  while (g.p.vy > 60) yield press(g.col < 117 ? 1 : 0);
  while (!g.p.grounded) yield press(1, true);
  yield press(0);
  const off = (): number => 123 - g.col;
  while (Math.abs(off()) > 0.3 || Math.abs(g.p.vx) > 20) yield press(Math.abs(off()) > 0.3 ? Math.sign(off()) : 0);
  yield* jumpAndDive(g, 0);
  while (g.p.vy > 0) yield press(0);
  while (g.p.swimming) yield press(0, true);
  for (let side = 1; !g.p.grounded; side = -side) {
    while (g.p.vy < -20) yield press(side, true);
    while (!g.p.clinging && !g.p.grounded) yield press(side);
    if (g.p.clinging) yield press(side, true);
  }
}

const cloudOf = (k: number): number => LEVEL_5_3_SALTS[k]!.row0;
const deepest = (states: readonly RunState[]): number => Math.max(...states.map((r) => r.player.y / TILE - 1));
const eel = (states: readonly RunState[], k: number): string[] => [...new Set(states.map((r) => r.anguilas![k]!.phase))];

describe('GDD-WLD-28 5-3', () => {
  it('GDD-WLD-28 5-3 comes after 5-2, 240 x 36, built ahead of its place, and passes the validator', () => {
    const entry = levelById('5-3')!;
    expect(entry).toMatchObject({ world: 5, name: 'Las Dos Aguas', test: false, ahead: true });
    expect([LEVEL_5_3.world.width, LEVEL_5_3.world.height]).toEqual([240, 36]);
    expect(validateLevel(entry)).toEqual([]);
    expect(LEVEL_5_3.abilities).toEqual({ glide: true, wallCling: true, dive: true });
    expect(LEVEL_5_3.hilos).toHaveLength(50);
    expect(LEVEL_5_3.ofrendas).toHaveLength(3);
  });

  it('GDD-WLD-28, GDD-WLD-24 the false floor: who walks in stands on the cloud and stops at the wall, who dives goes under it', () => {
    for (const drift of [0, 100]) {
      const walked = play(startRun(LEVEL_5_3), function* () {
        yield* hold(120, press(1));
        yield* hold(drift, press(0));
        yield* hold(600, press(1));
      });
      expect(deepest(walked), `${drift}`).toBe(cloudOf(0));
      expect(last(walked).player.x, `${drift}`).toBe(LEVEL_5_3_WALL.col0 * TILE - 6);
    }
    const dived = play(startRun(LEVEL_5_3), falseFloor);
    expect(last(dived).player).toMatchObject({ grounded: true, y: LEVEL_5_3_FLOOR_ROW * TILE });
    expect(last(dived).player.x).toBeGreaterThan(46 * TILE - 6);
    expect(last(dived).lives.lives).toBe(LIVES_MAX);
  });

  it('GDD-WLD-28, GDD-ENM-06 the bait: she breaks the crust where he stood still, wherever that is under it and whichever way he steps aside', () => {
    for (const stand of [65.4, 66, 67.4]) {
      for (const step of [1, -1] as const) {
        const states = play(at(47, LEVEL_5_3_FLOOR_ROW), (g) => bait(g, stand, step));
        expect(last(states).player, `${stand} ${step}`).toMatchObject({ grounded: true, y: LEVEL_5_3_BAIT_BANK_ROW * TILE });
        expect(last(states).player.x, `${stand} ${step}`).toBeGreaterThan(68 * TILE - 6);
        expect(last(states).power, `${stand} ${step}`).toBe('taco');
      }
    }
  });

  it('GDD-WLD-28 the bait: whoever stays is hit and the way is open all the same; who never stands still finds it shut', () => {
    const stayed = play({ ...at(66, 25, { grounded: false, swimming: true }), power: 'taco' }, () => hold(150, press(0)));
    expect(last(stayed)).toMatchObject({ phase: 'playing', power: 'base', lajasBroken: [true, false, false] });
    const restless = play(at(66, 25, { grounded: false, swimming: true }), function* () {
      for (let i = 0; i < 900; i++) yield press(i % 40 < 20 ? 1 : -1);
    });
    expect(eel(restless, 0)).toEqual(['follow']);
    expect(last(restless).lajasBroken![0]).toBe(false);
  });

  it('GDD-WLD-28 the cloud forest: one dive does not get under the curtain, one tap in the salt does; one more behind it reaches the bank 8 over', () => {
    const curtain = LEVEL_5_3_CURTAIN.col0 * TILE;
    const short = play(at(78, LEVEL_5_3_BAIT_BANK_ROW), (g) => forest(g, 0));
    expect(Math.max(...short.map((r) => r.player.x))).toBe(curtain - 6);
    for (const taps of [1, 2, 3]) {
      const states = play(at(78, LEVEL_5_3_BAIT_BANK_ROW), (g) => forest(g, taps));
      expect(last(states).player, `${taps}`).toMatchObject({ grounded: true, y: LEVEL_5_3_HIGH_ROW * TILE });
      expect(last(states).player.x, `${taps}`).toBeGreaterThan(101 * TILE - 6);
      // Drifting on to the light without it he comes out, too low, and can try again from there.
      const low = play(at(78, LEVEL_5_3_BAIT_BANK_ROW), (g) => forest(g, taps, false));
      expect(last(low).player.swimming, `${taps}`).toBe(true);
      expect(last(low).player.x, `${taps}`).toBeGreaterThan(94 * TILE);
    }
    const again = play(afloat(96), function* (g) {
      yield* hopAndDive(g, 0);
      yield* spent(g, 24, 0);
      yield* tap(0);
      while (g.p.vy > 60) yield press(0);
      yield* outRight(g, 10.6);
    });
    expect(last(again).player).toMatchObject({ grounded: true, y: LEVEL_5_3_HIGH_ROW * TILE });
  });

  it('GDD-WLD-28, GDD-WLD-30 the ark: on the bank before it the bell tolls for him and no straw reaches him', () => {
    const states = play({ ...at(104.5, LEVEL_5_3_HIGH_ROW), power: 'taco' }, function* (g) {
      yield* walkTo(g, 109);
      yield* hold(900, press(0));
    });
    expect(Math.max(...states.map((r) => r.lluvias![0]!))).toBe(300);
    expect(last(states)).toMatchObject({ phase: 'playing', power: 'taco' });
    expect(last(play({ ...at(110, LEVEL_5_3_HIGH_ROW), power: 'taco' }, () => hold(300, press(0)))).power).toBe('taco');
  });

  it('GDD-WLD-28, GDD-WLD-30 the ark: whoever leaves the bank after a rain is through, unhurt, and so is who starts on the first stroke; under water is shelter, afloat is none', () => {
    for (const start of [1, 125, 150, 180, 210, 240, 270]) {
      const states = play({ ...at(107, LEVEL_5_3_HIGH_ROW), power: 'taco' }, (g) => ark(g, start));
      expect(last(states).player, `${start}`).toMatchObject({ grounded: true, y: LEVEL_5_3_HIGH_ROW * TILE });
      expect(last(states).player.x, `${start}`).toBeGreaterThan(139 * TILE - 6);
      expect(last(states).power, `${start}`).toBe('taco');
    }
    const floating = play({ ...afloat(130), power: 'taco' }, () => hold(140, press(0, true)));
    expect(last(floating).power).toBe('base');
    const under = play({ ...afloat(116), power: 'taco' }, function* () {
      for (let i = 0; i < 600; i++) yield press(i % 60 < 30 ? 1 : -1);
    });
    expect(last(under).power).toBe('taco');
  });

  it('GDD-WLD-28 the ark: behind the curtain an Anguila strikes whoever waits on the cloud', () => {
    const waiting = play({ ...at(130, 25, { grounded: false, swimming: true }), power: 'taco' }, () => hold(300, press(0)));
    expect(eel(waiting, 1)).toContain('strike');
    expect(last(waiting).power).toBe('base');
    // She cannot pass the curtain, and there is none in the first half.
    expect(LEVEL_5_3_ANGUILAS[1].x).toBeGreaterThan((LEVEL_5_3_ARCA.col1 + 1) * TILE);
    const first = play({ ...at(114, 25, { grounded: false, swimming: true }), power: 'taco' }, () => hold(900, press(0)));
    expect(last(first).power).toBe('taco');
  });

  it('GDD-WLD-28 the secret: from the salt onto the hollow curtain, 10 over, in through two crusts to the veladora, and out again by kicks', () => {
    const states = play(at(104, LEVEL_5_3_HIGH_ROW), secret);
    expect(last(states).lajasBroken).toEqual([false, true, true]);
    expect([...last(states).lives.used]).toContain('veladora:122,22');
    expect(last(states).player).toMatchObject({ grounded: true, y: LEVEL_5_3_ARCA.row0 * TILE });
    expect(last(states).lives.lives).toBe(LIVES_MAX);
  });

  it('GDD-WLD-28 the flume: some 9 s from bank to wall, early or late by a few steps, and the straws fall behind him', () => {
    const [, front] = LEVEL_5_3_LLUVIAS;
    for (const late of [0, 3, 6, 9]) {
      for (const early of [-6, -3, 0, 3]) {
        const name = `${late} ${early}`;
        const states = play(at(143, LEVEL_5_3_HIGH_ROW), (g) => flume(g, { late, early }), 1500);
        expect(last(states).player, name).toMatchObject({ grounded: true, y: LEVEL_5_3_WALL_ROW * TILE });
        expect(last(states).player.x, name).toBeGreaterThan(222 * TILE - 6);
        expect(last(states).lives.lives, name).toBe(LIVES_MAX);
        expect(states.length, name).toBeLessThan(560);
        // The front is always behind him, and after half the way by more than a screen's half.
        for (const r of states) {
          const t = r.lluvias![1]!;
          if (t > LLUVIA.strokes * LLUVIA.beatSteps) expect(r.player.x, name).toBeGreaterThan((front.col0 + (t - LLUVIA.strokes * LLUVIA.beatSteps) / front.wait) * TILE);
        }
      }
    }
  });

  it('GDD-WLD-28 the flume: who stands on an islet is caught by the straws, who is under water is not', () => {
    const islet = play({ ...at(171.5, LEVEL_5_3_FLUME_ROW - 2), power: 'taco' }, () => hold(500, press(0)));
    expect(last(islet).power).toBe('base');
    const under = play({ ...at(170, 27, { grounded: false, swimming: true }), power: 'taco' }, () => hold(500, press(1)));
    expect(last(under).power).toBe('taco');
  });

  it('GDD-WLD-28 the doors: a dive alone does not reach the last bank, one tap in the salt does', () => {
    const one = play(at(224, LEVEL_5_3_WALL_ROW), (g) => doors(g, 0));
    expect(last(one).phase).toBe('playing');
    for (const taps of [1, 2]) {
      const states = play(at(224, LEVEL_5_3_WALL_ROW), (g) => doors(g, taps));
      expect(last(states).phase, `${taps}`).toBe('clear');
    }
  });

  it('GDD-WLD-28 no ofrenda is in the rain or in an Anguila\'s reach', () => {
    for (const o of LEVEL_5_3_OFRENDAS) {
      const states = play(at(o.x / TILE, o.y / TILE), () => hold(1000, press(0)));
      expect(states.every((r) => r.phase === 'playing' && r.power === 'base'), o.id).toBe(true);
    }
  });
});

/** One player through the whole level with no mistake, starting `wait` steps later than he could. */
const wholeRun = (wait: number): RunState[] =>
  play(startRun(LEVEL_5_3), function* (g) {
    yield* hold(wait, press(0));
    yield* falseFloor(g);
    yield* bait(g);
    yield* forest(g);
    yield* ark(g);
    yield* flume(g);
    yield* doors(g);
  }, 6000);

/** The hilos taken in `states`, as column,row. */
const took = (states: readonly RunState[]): string[] => LEVEL_5_3_HILOS.flatMap((h, i) => (last(states).hilosTaken[i] ? [`${h.col},${h.row}`] : []));

describe('GDD-WLD-28 5-3 from its start to its exit', () => {
  it('GDD-WLD-28 a run with no mistake loses no life and no taco and takes under a minute', () => {
    for (const wait of [0, 70, 140, 210]) {
      const states = wholeRun(wait);
      const end = last(states);
      expect(end.phase, `${wait}`).toBe('clear');
      expect(end.lives.lives, `${wait}`).toBe(LIVES_MAX);
      expect(end.power, `${wait}`).toBe('taco');
      expect(states.length - wait, `${wait}`).toBeLessThan(3600);
    }
  });

  it('GDD-WLD-28 that run and the secret take every hilo', () => {
    const run = took(wholeRun(0));
    const hidden = took(play(at(104, LEVEL_5_3_HIGH_ROW), secret));
    expect(run.length).toBeGreaterThan(40);
    expect(LEVEL_5_3_HILOS.map((h) => `${h.col},${h.row}`).filter((h) => ![...run, ...hidden].includes(h))).toEqual([]);
  });

  it('GDD-TEC-09 5-3 the run replays from its record', () => {
    const { steps, ...kept } = keptRun('5-3', LEVEL_5_3, () => void wholeRun(0));
    expect(kept).toEqual({ problem: null, firstDiff: -1, replayed: steps, clearTaped: steps, clearReplay: steps });
  });
});
