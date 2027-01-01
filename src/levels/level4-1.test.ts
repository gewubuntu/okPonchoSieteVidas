import { describe, expect, it } from 'vitest';
import { CRUMBLE, LIVES_MAX, RANA } from '../config/tuning';
import { startRun, type RunState } from '../sim/run';
import { hold, keptRun, last, playLevel, press, putAt, walkTo, type Bot, type Game } from './cenoteBots';
import { levelById } from './index';
import { LEVEL_4_1, LEVEL_4_1_DEEP_ROW, LEVEL_4_1_GARRAS, LEVEL_4_1_GROUND_ROW, LEVEL_4_1_HILOS, LEVEL_4_1_LONE_WALL, LEVEL_4_1_NICHE, LEVEL_4_1_PIT, LEVEL_4_1_SHELF } from './level4-1';
import { climb, to, touches } from './selvaBots';
import { validateLevel } from './validate';

// GDD-WLD-21, GDD-WLD-31, GDD-WLD-32, GDD-ENM-05: 4-1 over the real level data (L-014), driven by small bots through `stepRun`.
const GROUND = LEVEL_4_1_GROUND_ROW;
const DEEP = LEVEL_4_1_DEEP_ROW;
const play = (from: RunState, bot: (g: Game) => Bot, max?: number): RunState[] => playLevel(LEVEL_4_1, from, bot, max);
const at = (col: number, row: number): RunState => putAt(LEVEL_4_1, col, row);
/** The row his feet are in, and whether he stands over row `row`. */
const feet = (g: Game): number => g.mid + 1;
const standsOver = (row: number) => (g: Game): boolean => g.p.grounded && feet(g) < row;

/** Waits at column `col` for Rana `i` to be about to leave its wall, so that it sleeps while he climbs by. */
function* waitFor(g: Game, i: number, col: number): Bot {
  yield* to(g, col);
  const half = RANA.sleepSteps + RANA.awakeSteps + RANA.hopSteps;
  while (!(g.run.enemies[i]!.frog!.steps % half >= RANA.sleepSteps + 18 && g.run.enemies[i]!.frog!.steps % half < RANA.sleepSteps + 36)) yield press(0);
}
/** Down the well, along its bottom and out of its other shaft. */
function* well(g: Game): Bot {
  while (!(g.p.grounded && feet(g) > 30.9)) yield press(1);
  yield* to(g, 24);
  yield* climb(g, 1, standsOver(21));
}
/** At the lone wall, back onto the shelf, and from there over it. */
function* loneWall(g: Game): Bot {
  yield* to(g, 46.2);
  yield press(1, true);
  while (!touches(g, 1)) yield press(1, true);
  yield* hold(3, press(1));
  yield press(1, true);
  while (!g.p.grounded) yield press(-1, true);
  yield* to(g, 43.6);
  yield press(1, true);
  while (!standsOver(14)(g)) yield press(1, true);
  while (g.col < 54 || !g.p.grounded) yield press(1);
}
function* loose(g: Game, holds = 0): Bot {
  yield* to(g, 63.5);
  yield* climb(g, 1, standsOver(10), holds);
}
function* thorns(g: Game): Bot {
  while (g.col < 71 || !g.p.grounded) yield press(g.col < 74 ? 1 : 0);
  yield* to(g, 77);
  yield press(1, true);
  yield* climb(g, 1, standsOver(5));
}
/** To column `col`, over Alacrán `i` and the one-tile steps with a jump. */
function* past(g: Game, i: number, col: number): Bot {
  while (g.col < col) {
    const e = g.run.enemies[i]!;
    const far = e.x / 16 - g.col;
    const step = g.p.grounded && LEVEL_4_1.world.solidTile(Math.floor(g.col + 1.2), Math.round(feet(g)) - 1);
    const rising = !g.p.grounded && g.p.vy < 0;
    yield press(1, step || rising || (e.alive && ((far > 0 && far < 2.8) || (!g.p.grounded && far > -1.2))));
  }
}
function* court(g: Game): Bot {
  while (g.col < 88.8 || !g.p.grounded) yield press(1);
  yield* past(g, 3, 110);
}
const ranas = (g: Game): Bot => climb(g, 1, standsOver(8));
/** Down the long shaft on his claws, off each wall before its thorns. */
function* wayDown(g: Game): Bot {
  yield* walkTo(g, 128.5);
  while (!(g.p.grounded && feet(g) > 30)) yield press(feet(g) < 12.5 ? -1 : feet(g) < 18 ? 1 : feet(g) < 24 ? -1 : 0);
}
/** Back to the wall behind him, off it and over the pit with the poncho open. */
function* overThePit(g: Game): Bot {
  yield* to(g, 142.9);
  yield press(-1, true);
  while (!touches(g, -1) || g.p.vy < 0) yield press(-1, g.p.vy < 0 && !touches(g, -1));
  yield press(-1);
  yield press(-1, true);
  while (!g.p.grounded) yield press(1, true);
}
function* tower(g: Game, holds = 0): Bot {
  yield* climb(g, 1, standsOver(7), holds);
  yield* past(g, 4, 198);
}
const wholeRun = (wait = 0): RunState[] =>
  play(startRun(LEVEL_4_1), function* (g) {
    yield* hold(wait, press(0));
    yield* well(g);
    yield* loneWall(g);
    yield* loose(g);
    yield* thorns(g);
    yield* court(g);
    yield* waitFor(g, 1, 119.5);
    yield* ranas(g);
    yield* wayDown(g);
    yield* overThePit(g);
    yield* waitFor(g, 2, 173.4);
    yield* tower(g);
    while (true) yield press(1);
  }, 6000);

/** The secret: he clings to the loose stones of the left wall, `holds` steps, kicks across, back over them, and goes in where they were. */
function* niche(g: Game, holds: number): Bot {
  yield* to(g, 63.5);
  yield* climb(g, 1, () => touches(g, -1) && feet(g) < 15.5);
  yield* hold(holds, press(-1));
  yield press(-1, true);
  while (!touches(g, 1)) yield press(1, true);
  yield press(1);
  yield press(1, true);
  for (let k = 0; k < 240 && !(g.p.grounded && g.col < 60.2); k++) yield press(-1, k < 20 || (g.p.grounded ? feet(g) > LEVEL_4_1_NICHE.row : g.p.vy < 0));
}

describe('GDD-WLD-21 4-1', () => {
  it('GDD-WLD-21 4-1 is 206 x 38, built ahead of its world, and passes the validator', () => {
    const entry = levelById('4-1')!;
    expect(entry).toMatchObject({ world: 4, name: 'Las Ruinas', place: 'ruinas', test: false, ahead: true });
    expect(entry.tips).toBeUndefined();
    expect([LEVEL_4_1.world.width, LEVEL_4_1.world.height]).toEqual([206, 38]);
    expect(validateLevel(entry)).toEqual([]);
    expect(LEVEL_4_1.abilities).toEqual({ glide: true, wallCling: true });
    expect(LEVEL_4_1_HILOS).toHaveLength(50);
    expect(LEVEL_4_1.ofrendas).toHaveLength(3);
  });

  it('GDD-WLD-21 the lone wall: no jump, kick or glide from the floor tops it, and a kick off it lands on the shelf behind him', () => {
    for (const from of [44.5, 45.5, 46.2]) {
      for (const kickAfter of [0, 4, 10, 20]) {
        for (const back of [0, 8, 20, 40]) {
          const tried = play(at(from, GROUND), function* (g) {
            yield press(1, true);
            while (!touches(g, 1) && !g.p.grounded) yield press(1, true);
            yield* hold(kickAfter, press(1));
            yield press(1, true);
            yield* hold(back, press(-1, true));
            yield* hold(120, press(1, true));
          });
          expect(last(tried).player.x / 16, `${from} ${kickAfter} ${back}`).toBeLessThan(LEVEL_4_1_LONE_WALL.col0);
        }
      }
    }
    const shelf = play(at(46.2, GROUND), function* (g) {
      yield press(1, true);
      while (!touches(g, 1)) yield press(1, true);
      yield press(1);
      yield press(1, true);
      while (!g.p.grounded) yield press(-1, true);
    });
    expect(last(shelf).player).toMatchObject({ grounded: true, y: LEVEL_4_1_SHELF.row * 16 });
    expect(last(play(at(30, GROUND), loneWall)).player.x / 16).toBeGreaterThan(53);
  });

  it('GDD-WLD-31 the loose stones hold him for a short rest at each wall, and a long one drops him back to the ground unhurt', () => {
    for (const holds of [0, 8, 16]) expect(last(play(at(55, GROUND), (g) => loose(g, holds), 1200)).player.y, `${holds}`).toBe(9 * 16);
    const slow = play(at(55, GROUND), (g) => loose(g, CRUMBLE.warningSteps + 2), 1200);
    expect(Math.min(...slow.map((r) => r.player.y))).toBeGreaterThan(9 * 16);
    expect(last(slow).lives.lives).toBe(LIVES_MAX);
  });

  it('GDD-WLD-21 the secret: the stones he wakes open the niche while he kicks across and back, and he can leave it again', () => {
    for (const holds of [5, 15, 25]) {
      const states = play(at(55, GROUND), (g) => niche(g, holds), 900);
      expect(last(states).player, `${holds}`).toMatchObject({ grounded: true, y: LEVEL_4_1_NICHE.row * 16 });
      const out = play(last(states), function* (g) {
        yield* to(g, 59.9);
        for (let k = 0; k < 400 && g.col < 62; k++) yield press(1, k % 50 < 14);
      }, 900);
      expect(out.some((r) => r.lives.used.size > 0), `${holds}`).toBe(true);
      expect(last(out).player.x / 16, `${holds}`).toBeGreaterThan(61.9);
      expect(last(out).lives.lives, `${holds}`).toBe(LIVES_MAX);
    }
  });

  it('GDD-ENM-05 her chimney: a climb begun as the Rana wakes passes her asleep; a player who never looks is hurt at some of her steps, not at most', () => {
    const climbed = (wait: number) =>
      last(play(at(119.5, GROUND), function* (g) {
        yield* hold(wait, press(0));
        yield* ranas(g);
      }, 1200));
    const waited = last(play(at(111, GROUND), function* (g) {
      yield* waitFor(g, 1, 119.5);
      yield* ranas(g);
    }, 1200));
    expect([waited.player.y, waited.lives.lives, waited.power]).toEqual([7 * 16, LIVES_MAX, startRun(LEVEL_4_1).power]);
    const blind = Array.from({ length: 10 }, (_, k) => climbed(k * 15).phase === 'playing');
    expect(blind.filter(Boolean).length).toBeGreaterThanOrEqual(5);
    expect(blind).toContain(false);
  });

  it('GDD-WLD-03, GDD-WLD-21 the pit: a jump and a glide from its edge fall in, a kick off the wall behind him and a glide cross it', () => {
    for (const from of [141, 142.5]) {
      const plain = play(at(from, DEEP), function* (g) {
        yield* walkTo(g, LEVEL_4_1_PIT.col0 + 0.1);
        for (let k = 0; k < 400 && g.run.phase === 'playing' && !(g.p.grounded && k > 2); k++) yield press(1, true);
      });
      expect(last(plain).phase, `${from}`).not.toBe('playing');
    }
    const kicked = last(play(at(138, DEEP), overThePit));
    expect(kicked.player).toMatchObject({ grounded: true, y: DEEP * 16 });
    expect(kicked.player.x / 16).toBeGreaterThan(LEVEL_4_1_PIT.col1 + 1);
  });

  it('GDD-WLD-21 the claw marks stand where the walls are firm: none on a loose stone, none under thorns', () => {
    const taken = new Set([...LEVEL_4_1.crumbles.map((c) => `${c.col},${c.row}`), ...LEVEL_4_1.spikes.flatMap((s) => (s.side === undefined ? [] : [`${s.col + s.side},${s.row}`]))]);
    expect(LEVEL_4_1_GARRAS.filter((g) => taken.has(`${g.col + g.side!},${g.row}`))).toEqual([]);
  });
});

/** The hilos taken in `states`, as column,row. */
const took = (states: readonly RunState[]): string[] => LEVEL_4_1_HILOS.flatMap((h, i) => (last(states).hilosTaken[i] ? [`${h.col},${h.row}`] : []));

describe('GDD-WLD-21 4-1 from its start to its exit', () => {
  it('GDD-WLD-21 a run with no mistake loses no life and takes about a minute, whenever it starts', () => {
    for (const wait of [0, 40, 80, 120]) {
      const states = wholeRun(wait);
      expect(last(states).phase, `${wait}`).toBe('clear');
      expect(last(states).lives.lives, `${wait}`).toBe(LIVES_MAX);
      expect(states.length - wait, `${wait}`).toBeLessThan(3600);
    }
  });

  it('GDD-WLD-21 that run, the secret and a climb between the court\'s slabs take every hilo', () => {
    const run = took(wholeRun());
    const secret = took(play(at(55, GROUND), (g) => niche(g, 15), 900));
    const slabs = play(at(97, GROUND), function* (g) {
      yield* waitFor(g, 0, 100.9);
      yield* climb(g, -1, (h) => feet(h) < 9.5);
    }, 900);
    expect(last(slabs).lives.lives).toBe(LIVES_MAX);
    expect(run.length).toBeGreaterThan(40);
    expect(LEVEL_4_1_HILOS.map((h) => `${h.col},${h.row}`).filter((h) => ![...run, ...secret, ...took(slabs)].includes(h))).toEqual([]);
  });

  it('GDD-TEC-09 4-1 the run replays from its record', () => {
    const { steps, ...kept } = keptRun('4-1', LEVEL_4_1, () => void wholeRun());
    expect(kept).toEqual({ problem: null, firstDiff: -1, replayed: steps, clearTaped: steps, clearReplay: steps });
  });
});
