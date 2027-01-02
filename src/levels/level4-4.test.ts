import { describe, expect, it } from 'vitest';
import { BALAM, LIVES_MAX, TILE } from '../config/tuning';
import { balamStart, isOpen, isTall, type BalamState } from '../sim/balam';
import { restartRun, startRun, stepRun, type RunState } from '../sim/run';
import { acrossAndBack, cat, dropOnHim, hang, lianas, missAtLiana, missAtWall, missInAir, prowling, rideTheRoar, swingOnHim, until } from './balamBots';
import { hold, keptRun, last, playLevel, press, putAt, type Bot, type Game } from './cenoteBots';
import { levelById } from './index';
import { LEVEL_4_4, LEVEL_4_4_FLOOR_ROW, LEVEL_4_4_ROWS } from './level4-4';
import { validateLevel } from './validate';

// GDD-BOS-05: Balam over the real arena (L-014), driven by small bots through `stepRun`.
const DEF = LEVEL_4_4.balam!;
const play = (from: RunState, bot: (g: Game) => Bot, max = 2000): RunState[] => playLevel(LEVEL_4_4, from, bot, max);
/** Poncho on the floor at column `col` in phase `hits + 1`, Balam on his way left over the floor, the fight as `more` says. */
const at = (col: number, hits: number, more: Partial<BalamState> = {}): RunState => ({ ...putAt(LEVEL_4_4, col, LEVEL_4_4_FLOOR_ROW, { grounded: true }), balam: { ...balamStart(DEF, hits), mode: 'prowl', ...more } });
const growl = (states: readonly RunState[]): number => states.findIndex((s) => s.balam!.mode === 'crouch');
const livesLost = (s: RunState): number => LIVES_MAX - s.lives.lives;
/** How a try ends: 'hit' he is hit, 'lost' a life is, else 'nothing', and how many steps after his growl. */
const ends = (states: readonly RunState[]): { how: 'hit' | 'lost' | 'nothing'; steps: number } => {
  const s = last(states);
  return { how: s.balam!.hits > states[0]!.balam!.hits ? 'hit' : s.phase !== 'playing' ? 'lost' : 'nothing', steps: states.length - growl(states) };
};
const SIDES = [-1, 1] as const;
const chimney = (side: 1 | -1): number => (side < 0 ? 3 : 27);
/** Phase 1's attack number `turn`, met on the wall of a chimney, and what he does then. */
const onTheWall = (turn: number, side: 1 | -1, then: (g: Game) => Bot, high = 9) =>
  ends(
    play(at(chimney(side), 0, { turn }), function* (g) {
      yield* hang(g, side, high);
      yield* then(g);
    }),
  );
/** A jump from the floor onto him, `held` steps long. */
function* hopOn(g: Game, held: number): Bot {
  const way = (): number => cat(g).x - g.p.x;
  for (let n = 0; n < 160 && (n < 3 || !g.p.grounded); n++) yield press(Math.abs(way()) < 8 ? 0 : Math.sign(way()), n < held);
}
const stay = (side: 1 | -1) => (): Bot => hold(190, press(side));

/** The whole fight with no mistake. */
function* theFight(g: Game): Bot {
  yield* prowling(g);
  while (g.col > 2.5) yield press(-1);
  yield* hang(g, -1);
  yield* acrossAndBack(g, -1, 0, 66);
  yield* prowling(g);
  yield* lianas(g, 58, 58);
  yield* prowling(g);
  yield* missAtWall(g);
  yield* missAtLiana(g);
  yield* missInAir(g);
  yield* dropOnHim(g);
  yield* hold(BALAM.defeatSteps + 30, press(0));
}

const swingAt = (off: number, on: number) => ends(play(at(11.5, 1), (g) => lianas(g, off, on)));

const miss = (bots: readonly ((g: Game) => Bot)[]) =>
  play(at(8.5, 2), function* (g) {
    for (const b of bots) yield* b(g);
  }, 4000);

describe('GDD-BOS-05 4-4, "El Santuario"', () => {
  it('GDD-BOS-05 level: one screen, no pit, valid, by its address only, in the ruins', () => {
    expect(validateLevel(levelById('4-4')!)).toEqual([]);
    expect([LEVEL_4_4_ROWS.length, LEVEL_4_4_ROWS[0]!.length]).toEqual([17, 30]);
    expect(LEVEL_4_4_ROWS[LEVEL_4_4_FLOOR_ROW]).toBe('#'.repeat(30));
    expect(levelById('4-4')).toMatchObject({ name: 'El Santuario', world: 4, ahead: true, place: 'ruinas', test: false });
    expect([LEVEL_4_4.ofrendas, LEVEL_4_4.exit, LEVEL_4_4.hilos, LEVEL_4_4.veladora].flat().filter(Boolean)).toEqual([]);
  });

  it('GDD-TEC-04 the validator holds his start clear of the spawn, and his lianas clear of the walls once the pillars are down', () => {
    const entry = levelById('4-4')!;
    const odd = (o: Partial<typeof LEVEL_4_4>): readonly string[] => validateLevel({ ...entry, level: { ...LEVEL_4_4, ...o } });
    expect(odd({ spawn: { x: 300, y: 240 } })).toEqual(['Balam starts 39 px from the spawn, under 48']);
    expect(odd({ lianas: [{ x: 96, y: 96, length: 64 }] })).toEqual([]);
    expect(odd({ lianas: [{ x: 56, y: 96, length: 64 }] })).toEqual(['liana at 56,96 touches a tile on its arc']);
  });

  it('GDD-BOS-05, GDD-TEC-09 the whole fight is won without losing a life, and its record replays the same', () => {
    let states: RunState[] = [];
    const kept = keptRun('4-4', LEVEL_4_4, () => {
      states = play(startRun(LEVEL_4_4), theFight, 3000);
    });
    expect(last(states)).toMatchObject({ phase: 'clear', balam: { hits: 3, mode: 'defeated' } });
    expect(livesLost(last(states))).toBe(0);
    expect(kept.problem).toBeNull();
    expect(kept.firstDiff).toBe(-1);
    expect([kept.replayed, kept.clearReplay]).toEqual([kept.steps, kept.clearTaped]);
  });
});

describe('GDD-BOS-05 phase 1, "Las garras"', () => {
  it('GDD-BOS-05 the first growl: a kick across within 30 steps and back once he hangs there is a hit, on both sides; staying is a life', () => {
    for (const side of SIDES) {
      for (const wait of [0, 15, 30]) for (const back of [64, 80, 100]) expect(onTheWall(0, side, (g) => acrossAndBack(g, side, wait, back)).how, `${side} ${wait} ${back}`).toBe('hit');
      for (const high of [6.5, 8, 10]) expect(onTheWall(0, side, stay(side), high), `stay ${side} ${high}`).toMatchObject({ how: 'lost' });
    }
  });

  it('GDD-BOS-05 the second: he charges at the foot of the wall; across and back is a hit, and so is waiting high for him; hanging low is a life', () => {
    for (const side of SIDES) {
      for (const wait of [0, 20]) expect(onTheWall(1, side, (g) => acrossAndBack(g, side, wait, 64)).how, `${side} ${wait}`).toBe('hit');
      expect(onTheWall(1, side, stay(side), 10.5).how, `${side}`).toBe('lost');
      // Waiting high he slides down onto him, a hit too: from his feet's y at the growl.
      const waitAt = (y: number) => {
        const which = side < 0 ? -16 : 464;
        const from = at((Math.abs(which) - side * 6) / TILE, 0, { turn: 1, hold: 'wall', which, held: BALAM.holdSteps });
        return ends(play({ ...from, player: { ...from.player, y, vy: 60, grounded: false, clinging: true, wallSide: side } }, function* () {
          yield* hold(190, press(side));
        })).how;
      };
      expect([96, 120, 144, 165, 180].map(waitAt), `high ${side}`).toEqual(['hit', 'hit', 'hit', 'lost', 'lost']);
    }
  });

  it('GDD-BOS-05 the third: he roars; the stones take a life from whoever stays, and the air he makes carries whoever left the wall over him', () => {
    for (const side of SIDES) {
      for (const wait of [0, 15, 30]) expect(onTheWall(2, side, (g) => rideTheRoar(g, side, wait)).how, `${side} ${wait}`).toBe('hit');
      expect(onTheWall(2, side, stay(side)).how, `${side}`).toBe('lost');
    }
  });

  it('GDD-BOS-05 low on the floor with his claws stuck, a jump from the floor lands on him, short or long, and his side hurts nobody', () => {
    const stuck = [
      [0, { attack: 'slash', x: 44, face: -1, age: 60 }, -1],
      [0, { attack: 'charge', x: 436, face: 1 }, 1],
      [0, { attack: 'roar', x: 240 }, 1],
      [1, { attack: 'vine', x: 240, vine: 1, age: 60 }, -1],
      [2, { attack: 'spent', x: 184, missed: ['wall', 'vine', 'air'] }, 1],
    ] as const;
    for (const [hits, o, dir] of stuck) {
      for (let off = 20; off <= 40; off += 4) {
        for (const held of [8, 16, 30]) {
          const spot = { x: o.x, y: DEF.floor };
          const hop = ends(play(at((o.x - dir * off) / TILE, hits, { ...o, mode: 'stuck', y: DEF.floor, from: spot, to: spot }), (g) => hopOn(g, held)));
          expect(hop.how, `${o.attack} ${hits} from ${off} px, held ${held}`).toBe('hit');
        }
      }
    }
  });

  it('GDD-BOS-05 whoever missed him from the other wall has the time to drop to the floor and jump on him', () => {
    for (const turn of [0, 1]) for (const side of SIDES) for (const late of [0, 20, 40]) {
      const how = onTheWall(turn, side, function* (g) {
        yield* hold(15, press(side));
        yield press(side, true);
        yield* until(() => g.p.clinging === true && g.p.wallSide === -side, () => press(-side, true), 60);
        yield* until(() => (cat(g).mode === 'stuck' && !isTall(cat(g))) || g.p.grounded, () => press(-side));
        yield* hold(late, press(0));
        yield* until(() => g.p.grounded);
        yield* until(() => Math.abs(cat(g).x - g.p.x) < 45, () => press(side));
        yield* hopOn(g, 20);
      }).how;
      expect(how, `${turn} ${side} ${late}`).toBe('hit');
    }
  });

  it('GDD-BOS-05 nothing is won by waiting on the floor: after 4 s he rushes the wall, and is not stuck in it', () => {
    const idle = play(at(4, 0, { x: 400, dir: 1 }), () => hold(BALAM.patienceSteps + 70, press(0)));
    expect([growl(idle), idle[growl(idle)]!.balam!.attack, ends(idle).how]).toEqual([BALAM.patienceSteps, 'rush', 'lost']);
    for (const hits of [0, 1, 2]) {
      const over = play(at(16, hits, { x: 400, dir: 1, bored: BALAM.patienceSteps - 1 }), () => until(() => false, () => press(0), 1));
      let s = last(over);
      const seen = new Set<string>();
      // Out of his way, he rushes, turns round and is never open.
      for (let n = 0; n < 130; n++) {
        s = { ...stepRun(s, press(0), LEVEL_4_4), player: { ...s.player, x: 240, y: 60, vy: 0, grounded: false } };
        seen.add(`${s.balam!.attack} ${isOpen(s.balam!)}`);
      }
      expect([...seen], `${hits}`).toEqual(['rush false']);
    }
  });
});

describe('GDD-BOS-05 phase 2, "Los bejucos"', () => {
  it('GDD-BOS-05 off the liana on its way back, onto the one behind, and off that one over him is a hit', () => {
    for (const off of [49, 58, 70]) for (const on of [52, 64, 76]) expect(swingAt(off, on).how, `${off} ${on}`).toBe('hit');
  });

  it('GDD-BOS-05, GDD-WLD-19 he catches the one Poncho hangs from: whoever holds on loses a life', () => {
    const states = play(at(11.5, 1), function* (g) {
      for (let n = 0; n < 300; n++) yield press(g.p.liana === undefined ? 1 : 0, n > 0 && n < 30);
    });
    expect(ends(states)).toEqual({ how: 'lost', steps: BALAM.crouchSteps + BALAM.leapSteps + 1 });
    expect(last(states).balam!.attack).toBe('vine');
  });
});

describe('GDD-BOS-05 phase 3, "El aliento"', () => {
  it('GDD-BOS-05 each kind of hold he misses goes out, in any order, and a missed one is missed only once', () => {
    for (const [first, second, third] of [[missAtWall, missAtLiana, missInAir], [missInAir, missAtLiana, missAtWall], [missAtLiana, missAtWall, missInAir]] as const) {
      expect(last(miss([first])).balam!.missed.length).toBe(1);
      expect(last(miss([first, second])).balam!.missed.length).toBe(2);
      const states = miss([first, second, third]);
      expect([last(states).phase, Math.max(...states.map((s) => s.balam!.missed.length))]).toEqual(['playing', 3]);
    }
    const twice = last(miss([missAtWall, missAtWall]));
    expect(twice.balam!.missed).toEqual(['wall']);
  });

  it('GDD-BOS-05 with all three missed he lies at the edge of the vent, and a drop from the breath ends the fight', () => {
    const states = miss([missAtWall, missAtLiana, missInAir, dropOnHim]);
    expect(last(states).balam).toMatchObject({ hits: 3, mode: 'defeated' });
    const spent = states.find((s) => s.balam!.attack === 'spent' && s.balam!.mode === 'stuck')!.balam!;
    expect([(DEF.slab.col0 * TILE - spent.x) * 2, (spent.x - (DEF.slab.col1 + 1) * TILE) * 2]).toContain(BALAM.width);
  });

  it('GDD-BOS-05 whatever he missed last, there is a way onto him in time: the breath, or the liana when he lies between Poncho and it', () => {
    for (const end of [[missInAir, missAtLiana, missAtWall, dropOnHim], [missInAir, missAtWall, missAtLiana, (g: Game) => swingOnHim(g, 2)], [missInAir, missAtWall, missAtLiana, (g: Game) => swingOnHim(g, 12)]]) {
      expect(last(miss(end)).balam).toMatchObject({ hits: 3, mode: 'defeated' });
    }
  });

  it('GDD-BOS-05 nobody comes for him: he has one kind back, and is not open for long', () => {
    const states = miss([missAtWall, missAtLiana, missInAir, (g) => until(() => cat(g).missed.length === 2 || g.p.grounded, () => press(0, true))]);
    expect(last(states).balam!.missed).toEqual(['wall', 'vine']);
    expect(states.filter((s) => s.balam!.attack === 'spent' && s.balam!.mode === 'stuck').length).toBe(BALAM.stuckSteps.spent);
  });
});

describe('GDD-BOS-01 a lost life', () => {
  it('GDD-BOS-01, GDD-BOS-05 keeps his hits and starts the phase again from his plinth; a game started again has none', () => {
    for (const hits of [0, 1, 2]) {
      let s = last(play(at(4, hits, { x: 90 }), () => hold(200, press(0))));
      expect(s.phase, `${hits}`).toBe('respawning');
      while (s.phase !== 'playing') s = stepRun(s, press(0), LEVEL_4_4);
      expect(s.balam).toMatchObject({ ...balamStart(DEF, hits), age: s.balam!.age });
      expect([s.player.x, s.player.y]).toEqual([LEVEL_4_4.spawn.x, LEVEL_4_4.spawn.y]);
      expect(restartRun(LEVEL_4_4).balam).toEqual(balamStart(DEF, 0));
    }
  });
});
