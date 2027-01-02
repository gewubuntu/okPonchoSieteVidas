import { describe, expect, it } from 'vitest';
import { LIVES_MAX, RONCA, TILE } from '../config/tuning';
import type { PlayerState } from '../sim/movement';
import { roncaSpawn, roncaStart, stepRonca, type RoncaState } from '../sim/ronca';
import { restartRun, startRun, stepRun, type RunState } from '../sim/run';
import { hold, keptRun, last, playLevel, press, putAt, type Bot, type Game } from './cenoteBots';
import { roncaSounds } from '../ui/roncaSounds';
import { levelById } from './index';
import { LEVEL_5_4, LEVEL_5_4_LOW_ROW, LEVEL_5_4_ROWS, LEVEL_5_4_SURFACE_ROW } from './level5-4';
import { validateLevel } from './validate';

// GDD-BOS-06: La Ronca over the real arena (L-014), driven by small bots through `stepRun`.
const DEF = LEVEL_5_4.ronca!;
const bellOf = (g: Game): RoncaState => g.run.ronca!;
const play = (from: RunState, bot: (g: Game) => Bot, max = 3000): RunState[] => playLevel(LEVEL_5_4, from, bot, max);
/** Poncho at (x, y) at the start of her phase `hits + 1`, the fight as `bell` says. */
const at = (x: number, y: number, hits: number, o: Partial<PlayerState> = {}, bell: Partial<RoncaState> = {}): RunState => ({ ...putAt(LEVEL_5_4, x / TILE, y / TILE, o), ronca: { ...roncaStart(DEF, hits), ...bell } });
const ofPhase = (hits: number): RunState => {
  const start = roncaSpawn(DEF, roncaStart(DEF, hits)) ?? LEVEL_5_4.spawn;
  return at(start.x, start.y, hits);
};
const livesLost = (states: readonly RunState[]): number => LIVES_MAX - last(states).lives.lives;
const toward = (g: Game, x: number): number => (Math.abs(g.p.x - x) <= 3 ? 0 : Math.sign(x - g.p.x));
const under = (g: Game): number => toward(g, bellOf(g).x);

/** A tap in the air, and down until he is in the water or on something. */
function* tapDive(g: Game, move: () => number): Bot {
  yield press(move());
  yield press(move(), true);
  yield press(move(), true);
  yield press(move());
  while (!g.p.swimming && !g.p.grounded) yield press(move());
}
/** Down until the dive is spent, then out of the water with the poncho open until he strikes her or falls. */
function* launch(g: Game, move: () => number): Bot {
  while (g.p.vy > 61) yield press(move());
  while (g.p.swimming) yield press(move(), true);
  while (g.p.vy < 0) yield press(move(), true);
}
/** Phase 1: off the bank, a tap over the water, under her, and up. */
function* badajo(g: Game): Bot {
  while (g.p.x < 70) yield press(1);
  yield* hold(16, press(1, true));
  yield* tapDive(g, () => under(g));
  while (Math.abs(g.p.x - bellOf(g).x) > 30) yield press(under(g));
  yield* launch(g, () => under(g));
}
/** Phase 2: out of the low pool, up the left step and onto the edge of the bank. */
function* climb(g: Game): Bot {
  while (bellOf(g).mode !== 'wind') yield press(toward(g, 140), true);
  while (g.p.x > 125) yield press(-1, true);
  yield press(-1);
  while (!g.p.grounded) yield press(-1, true);
  yield* hold(2, press(-1));
  while (g.p.x > 92) yield press(-1);
  yield press(-1);
  while (!(g.p.grounded && g.p.y < 115)) yield press(-1, true);
  while (g.p.x < 70) yield press(1);
  while (g.p.x > 76) yield press(-1);
}
/** One jump from the bank over the wave and through the echo, a dive onto her crown, and under her in the water it pours out. */
function* trago(g: Game): Bot {
  while (!bellOf(g).waves.some((w) => w.dir < 0 && w.x - g.p.x < 30)) yield press(0);
  while (g.p.x < bellOf(g).x - 12) yield press(1, true);
  yield press(0);
  yield* hold(2, press(0, true));
  yield press(0);
  while (bellOf(g).mode === 'slump') yield press(under(g));
  while (g.p.vy < 0) yield press(0);
  yield* tapDive(g, () => under(g));
  yield* launch(g, () => under(g));
}
/** Phase 3, one bar: float, tap, tap again in the salt if `twice`, and up. */
function* bar(g: Game, float = 18, twice = true): Bot {
  yield* hold(float, press(under(g), true));
  yield* tapDive(g, () => under(g));
  while (g.p.y - TILE < DEF.cloud + 8) yield press(under(g));
  if (twice) {
    while (g.p.vy > 200) yield press(under(g));
    yield* hold(2, press(under(g), true));
    yield* hold(2, press(under(g)));
  }
  yield* launch(g, () => under(g));
}
/** Out of the water at any speed and to the top of the jump. */
function* outOfTheWater(g: Game): Bot {
  while (g.p.swimming && !(g.p.vy === 0 && g.mid < LEVEL_5_4_SURFACE_ROW + 0.01)) yield press(under(g), true);
  yield press(0);
  yield press(0, true);
  while (g.p.vy < -60) yield press(under(g), true);
}
const idle = function* (): Bot {
  while (true) yield press(0);
};
/** The step she is rung on for the nth time, counting the rings of the peal, or -1. */
const ringAt = (states: readonly RunState[], n: number): number => {
  let rings = 0;
  return states.findIndex((s, i) => i > 0 && (s.ronca!.hits > states[i - 1]!.ronca!.hits || s.ronca!.peal > states[i - 1]!.ronca!.peal) && ++rings === n);
};
/** A dive under her where she hangs, opened with his middle `deep` tiles under the surface, or on the floor. */
const ring = (deep: number): RunState[] =>
  play(at(240, 80, 0, { grounded: false, airSteps: 6 }, { mode: 'dazed', age: -400 }), function* (g) {
    yield* tapDive(g, () => 0);
    while (g.mid - LEVEL_5_4_SURFACE_ROW < deep && g.p.vy > 61) yield press(0);
    while (bellOf(g).mode === 'dazed' && g.p.vy !== RONCA.tunkSpeed) yield press(0, true);
  }, 200);

/** From under her clapper, just rung. */
const chained = (float: number, twice = true): RunState[] =>
  play(at(240, RONCA.high + RONCA.clapper + 32, 2, { grounded: false, airSteps: 6 }, { mode: 'bar', turn: 1, raft: null, peal: 1 }), (g) => bar(g, float, twice), 200);

const echoing = (g: Game): boolean => bellOf(g).age < RONCA.tollSteps;
/** Hit in the water by an echo in her phase `hits + 1`, and back in play. */
const afterLoss = (hits: number): RunState => {
  const toll = hits === 2 ? { mode: 'bar' as const, raft: null, peal: 2 } : { mode: 'toll' as const };
  const states = play(at(330, 200 + 24, hits, { grounded: false, swimming: true }, { ...toll, turn: 2 }), idle, 5);
  let s = last(states);
  expect(s.phase).toBe('respawning');
  while (s.phase !== 'playing') s = stepRun(s, press(0), LEVEL_5_4);
  return s;
};

/** What takes his life when he does nothing from `from`: her mode and age on that step, and what is heard. */
const hitBy = (from: RunState) => {
  const states = play(from, idle, 200);
  const after = last(states);
  expect(after.phase).toBe('respawning');
  return { mode: after.ronca!.mode, age: after.ronca!.age, heard: roncaSounds(states.at(-2)!, after).map((s) => s.name) };
};

/** The step each of her modes begins on, standing by out of reach. */
const begins = (from: RunState, steps: number) => {
  const begun: [string, number][] = [];
  let r = from.ronca!;
  for (let i = 1; i <= steps; i++) {
    const next = stepRonca(DEF, r, { before: from.player, after: from.player, tipped: false, world: LEVEL_5_4.world }).ronca;
    if (next.mode !== r.mode) begun.push([next.mode, i]);
    r = next;
  }
  return begun;
};

/** The whole fight with no mistake. */
function* theFight(g: Game): Bot {
  yield* badajo(g);
  yield* climb(g);
  yield* trago(g);
  while (bellOf(g).mode !== 'wait') yield press(under(g));
  yield* outOfTheWater(g);
  while (bellOf(g).hits === 2) yield* bar(g);
  yield* idle();
}

describe('5-4 "El Campanario" (GDD-BOS-06)', () => {
  it('keeps every rule of a boss level, opens by its address and is built ahead of its place', () => {
    const entry = levelById('5-4')!;
    expect(entry).toMatchObject({ name: 'El Campanario', world: 5, test: false, ahead: true });
    expect(validateLevel(entry)).toEqual([]);
    expect(LEVEL_5_4_ROWS).toHaveLength(17);
    expect(LEVEL_5_4_ROWS.every((r) => r.length === 30)).toBe(true);
    // She starts each phase 3 tiles or more from where he does, on the raft too.
    const near = { ...entry, level: { ...LEVEL_5_4, ronca: { ...DEF, raft: 240, pool: { ...DEF.pool, row0: 4 } } } };
    expect(validateLevel(near)).toEqual(['La Ronca starts phase 3 36 px from where he starts it, under 48']);
  });

  it('is won without a scratch by a player who dives, tips and double-dives', () => {
    const states = play(startRun(LEVEL_5_4), theFight);
    expect(last(states).phase).toBe('clear');
    expect(livesLost(states)).toBe(0);
    // Under half a minute, and the clear comes a second after the last ring.
    expect(states.length).toBeLessThan(1200);
    expect(states.length - 1 - states.findIndex((s) => s.ronca!.hits === 3)).toBe(RONCA.defeatSteps);
    // The water has come home and he floats on it, in the light under the beam.
    expect(last(states).player.y - TILE).toBe(RONCA.homeSurface);
  });
});

describe('phase 1, El Badajo', () => {
  it('is rung from 5 tiles down, his hat 4 under, and from no less', () => {
    expect(last(ring(3)).ronca!.hits).toBe(0);
    expect(last(ring(4)).ronca!.hits).toBe(0);
    expect(last(ring(5)).ronca!.hits).toBe(1);
    expect(last(ring(9)).ronca!.hits).toBe(1);
  });
  it('gives a slow touch a push back down and nothing worse', () => {
    const states = ring(4);
    expect(last(states)).toMatchObject({ phase: 'playing', ronca: { hits: 0, mode: 'dazed' } });
    expect(last(states).player.vy).toBe(RONCA.tunkSpeed);
    expect(last(states).player.y).toBe(RONCA.high + RONCA.clapper + 32);
  });

  it('hits whoever stands still on the bank with her first wave', () => {
    const states = play(ofPhase(0), idle, 400);
    expect(last(states).phase).toBe('respawning');
    expect(last(states).ronca!.mode).toBe('wind');
  });
  it('lets the waves pass over a dive', () => {
    const states = play(at(330, 128 + 48, 0, { grounded: false, swimming: true }, { mode: 'rattle' }), function* (g) {
      while (bellOf(g).mode !== 'wind') yield press(0);
      yield* hold(40, press(0));
    });
    expect(states.some((s) => s.ronca!.waves.length === 2)).toBe(true);
    expect(last(states).phase).toBe('playing');
  });
  it('is dodged from the bank by a jump over each wave and through each echo', () => {
    const states = play(ofPhase(0), function* (g) {
      while (bellOf(g).turn < 3) {
        const near = bellOf(g).waves.some((w) => w.dir < 0 && w.x - g.p.x < 40);
        const soon = bellOf(g).mode === 'tremble' && bellOf(g).age > RONCA.telegraphSteps - 6;
        if (near || soon) yield* hold(36, press(0, true));
        else yield press(0);
      }
    });
    expect(last(states)).toMatchObject({ phase: 'playing', ronca: { turn: 3, hits: 0 } });
  });
  it('tolls through the water and through stone, and not through the air', () => {
    const toll = { mode: 'toll' as const, age: 0 };
    expect(last(play(at(330, 200, 0, { grounded: false, swimming: true }, toll), idle, 5)).phase).toBe('respawning');
    expect(last(play(at(48, 112, 0, { grounded: true }, toll), idle, 5)).phase).toBe('respawning');
    expect(last(play(at(330, 60, 0, { grounded: false }, toll), idle, 5)).phase).toBe('playing');
  });
  it('is heard and seen tolling, and boiling, on the very step that takes a life', () => {
    const afloat = { grounded: false, swimming: true } as const;
    for (const hits of [0, 1]) expect(hitBy(at(330, 232, hits, afloat, { mode: 'tremble' })), `${hits}`).toEqual({ mode: 'toll', age: 0, heard: ['toll'] });
    expect(hitBy(at(48, 112, 0, {}, { mode: 'tremble' }))).toEqual({ mode: 'toll', age: 0, heard: ['toll'] });
    const inBar = { mode: 'bar' as const, raft: null, turn: 1 };
    // At the surface the boil hits him, deep in the salt her own toll does.
    expect(hitBy(at(330, 128 + 16, 2, afloat, { ...inBar, age: RONCA.boil.from - 3 }))).toEqual({ mode: 'bar', age: RONCA.boil.from, heard: ['boil'] });
    expect(hitBy(at(330, 240, 2, afloat, { ...inBar, age: RONCA.boil.to }))).toEqual({ mode: 'bar', age: 0, heard: ['toll'] });
  });
  it('sucks a cat on the surface into her lip, and is rung from under it, from 3 tiles down too', () => {
    const sip = { mode: 'sip' as const, y: 128 };
    const from = at(340, 144, 0, { grounded: false, swimming: true, jumpWasHeld: true, jumpHeldSteps: 20 }, sip);
    const drawn = play(from, () => hold(120, press(0, true)));
    expect(last(drawn).phase).toBe('respawning');
    // He swims exactly as fast as she sucks: nobody gets away along the surface.
    const away = play(from, () => hold(60, press(1, true)));
    expect(last(away).player.x).toBeLessThanOrEqual(341);
    const rung = play(at(240, 128 + 80, 0, { grounded: false, swimming: true }, sip), function* () {
      while (true) yield press(0, true);
    }, 60);
    expect(ringAt(rung, 1)).toBeGreaterThan(0);
  });
});

describe('phase 2, El Trago', () => {
  it('GDD-ENM-01 warns for half a second before every attack, in phase 3 too, and its echo comes as long after the wave as the jump over it needs', () => {
    const phrase = begins(at(48, 20, 1, { grounded: false }), 1000);
    for (const [attack, warning] of [['fall', 'rattle'], ['toll', 'tremble']]) {
      const on = phrase.flatMap(([mode, i], k) => (mode === attack ? [[phrase[k - 1]![0], i - phrase[k - 1]![1]]] : []));
      expect(on.length, attack).toBeGreaterThan(1);
      for (const one of on) expect(one, attack).toEqual([warning, 30]);
    }
    const step = (mode: string) => phrase.find(([m]) => m === mode)![1];
    expect(step('toll') - step('low')).toBe(75);
    // Phase 3: the skin is drawn down from the toll's end, and her lip trembles over the last steps of the bar.
    expect(RONCA.boil.from - RONCA.tollSteps).toBe(30);
  });
  it('leaves the pool too shallow to ring her from, whatever he does in it', () => {
    for (const mode of ['slide', 'low', 'slump', 'wind'] as const) {
      const y = mode === 'slide' ? RONCA.high : LEVEL_5_4_LOW_ROW * TILE + RONCA.slumpUnder;
      const states = play(at(240, 256, 1, { grounded: false, swimming: true }, { mode, y }), function* () {
        while (true) yield press(0, true);
      }, 50);
      expect(states.every((s) => s.ronca!.hits === 1), mode).toBe(true);
    }
  });
  it('is tipped by a dive onto her crown, not by a landing', () => {
    const slump = { mode: 'slump' as const, y: LEVEL_5_4_LOW_ROW * TILE + RONCA.slumpUnder };
    const stood = play(at(240, 100, 1, { grounded: false }, slump), idle, 40);
    expect(last(stood)).toMatchObject({ ronca: { mode: 'slump' }, player: { grounded: true, y: slump.y - RONCA.height } });
    const dived = play(at(240, 100, 1, { grounded: false, airSteps: 6 }, slump), (g) => tapDive(g, () => 0), 40);
    expect(dived.some((s) => s.ronca!.mode === 'pour')).toBe(true);
    // The pool climbs back to its old height, and he is thrown clear of her.
    expect(dived.some((s) => s.player.vy === -RONCA.throwY)).toBe(true);
  });
  it('can be tipped again and again: a miss drains the pool and starts the phrase over', () => {
    const states = play(at(48, 112, 1, {}, { mode: 'open', surface: 128 }), function* (g) {
      while (bellOf(g).mode !== 'slide') yield press(0);
    });
    expect(last(states)).toMatchObject({ phase: 'playing', ronca: { surface: LEVEL_5_4_LOW_ROW * TILE, hits: 1 } });
  });
  it('sets a cat on the falling water down on the step under him', () => {
    const states = play(at(96, 144, 1, { grounded: false, swimming: true }, { mode: 'drain', surface: 128 }), idle, 59);
    expect(last(states).player).toMatchObject({ y: 160, grounded: true });
    expect(last(states).player.swimming).toBeUndefined();
  });
});

describe('phase 3, La Doble', () => {
  it('is reached by the second dive in the salt and not by one alone', () => {
    expect(last(chained(18)).ronca!.peal).toBe(2);
    expect(last(chained(18, false)).ronca!.peal).toBeLessThan(2);
  });
  it('comes round in time however long he floats, from a fifth of a second to two thirds of one', () => {
    const runs = Array.from({ length: 60 }, (_, float) => chained(float));
    const won = runs.flatMap((states, float) => (last(states).phase === 'playing' && last(states).ronca!.peal === 2 ? [float] : []));
    // The GDD's figures: afloat for 11 to 40 steps, rung 67 to 94 steps after the last ring.
    expect(won).toEqual(Array.from({ length: 30 }, (_, k) => 11 + k));
    expect([ringAt(runs[11]!, 1), ringAt(runs[40]!, 1)]).toEqual([67, 94]);
    // Straight back down he is in the water while it tolls.
    expect(last(runs[0]!).phase).toBe('respawning');
  });
  it('comes round in 75 steps with the third of a second the design floats', () => {
    const states = chained(18);
    expect(ringAt(states, 1)).toBeGreaterThanOrEqual(70);
    expect(ringAt(states, 1)).toBeLessThanOrEqual(80);
  });
  it('waits for him to leave the raft, which then sinks', () => {
    const states = play(ofPhase(2), idle, 300);
    expect(last(states)).toMatchObject({ phase: 'playing', ronca: { mode: 'wait', raft: 0 } });
    const left = play(last(states), function* () {
      yield* hold(80, press(0, true));
    });
    expect(last(left).ronca!.raft).toBeNull();
  });
  it('GDD-TEC-09 5-4 the fight replays from its record', () => {
    const { steps, ...kept } = keptRun('5-4', LEVEL_5_4, () => void play(startRun(LEVEL_5_4), theFight));
    expect(kept).toEqual({ problem: null, firstDiff: -1, replayed: steps, clearTaped: steps, clearReplay: steps });
  });
  it('is won from the raft in three bars, the banks and the steps gone', () => {
    const states = play(ofPhase(2), function* (g) {
      while (bellOf(g).hits === 2) yield* bar(g);
      yield* idle();
    });
    expect(last(states).phase).toBe('clear');
    expect(livesLost(states)).toBe(0);
    expect(ringAt(states, 3) - ringAt(states, 1)).toBeLessThan(2 * RONCA.barSteps);
  });
  it('takes back one ring for a bar he misses, and can be sat out without a scratch', () => {
    const states = play(at(330, 90, 2, { grounded: false, airSteps: 6 }, { mode: 'bar', turn: 1, raft: null, peal: 2 }), function* (g) {
      for (let k = 0; k < 4; k++) {
        const turn = bellOf(g).turn;
        while (echoing(g)) yield press(0, true);
        yield* tapDive(g, () => 0);
        while (bellOf(g).age < RONCA.barSteps - 38) yield press(0);
        while (bellOf(g).turn === turn) yield press(toward(g, 380), true);
      }
    });
    expect(last(states)).toMatchObject({ phase: 'playing', ronca: { turn: 5, peal: 0 } });
  });
});

describe('a lost life', () => {
  it('starts her phase again from its start and keeps the phases won', () => {
    for (const hits of [0, 1, 2]) expect(afterLoss(hits)).toMatchObject({ lives: { lives: LIVES_MAX - 1 }, ronca: roncaStart(DEF, hits) });
  });
  it('brings him back on the bank, and on the raft once the banks are gone', () => {
    expect([0, 1].map((hits) => afterLoss(hits).player)).toMatchObject([{ x: 48, y: 112 }, { x: 48, y: 112 }]);
    expect(afterLoss(2).player).toMatchObject({ x: 144, y: 124 });
  });
  it('starts the fight afresh after the last life', () => {
    let s: RunState = restartRun(LEVEL_5_4);
    while (s.phase !== 'playing') s = stepRun(s, press(0), LEVEL_5_4);
    expect(s).toMatchObject({ player: { x: 48, y: 112 }, ronca: roncaStart(DEF, 0) });
  });
});
