import { describe, expect, it } from 'vitest';
import { JICOTEA, LIVES_MAX, TILE } from '../config/tuning';
import type { PlayerInput, PlayerState } from '../sim/movement';
import { startRun, stepRun as simStepRun, type RunState } from '../sim/run';
import { levelById } from './index';
import {
  LEVEL_5_2,
  LEVEL_5_2_FLOOR_ROW,
  LEVEL_5_2_GALLERY,
  LEVEL_5_2_HILOS,
  LEVEL_5_2_JICOTEAS,
  LEVEL_5_2_LAST_BANK,
  LEVEL_5_2_LEDGE,
  LEVEL_5_2_MURO,
  LEVEL_5_2_OFRENDAS,
  LEVEL_5_2_RAICES,
  LEVEL_5_2_SURFACE_ROW,
} from './level5-2';
import { keptRecordProblem, recordName } from './recordFiles';
import { expectReplay, headerFor, tapeOf } from './tape';
import { validateLevel } from './validate';

const tape = tapeOf(simStepRun);
const stepRun = tape.step;

// GDD-WLD-27, GDD-ENM-06, GDD-WLD-24, GDD-WLD-25: 5-2 over the real level data (L-014), driven by small bots through `stepRun`. A bot is a
// generator: it yields one input a step and reads the run it is in.
const SURFACE = LEVEL_5_2_SURFACE_ROW * TILE;
const FLOOR = LEVEL_5_2_FLOOR_ROW * TILE;

/** The run a bot plays, and what it reads of it. */
class Game {
  readonly states: RunState[];
  constructor(from: RunState) {
    this.states = [from];
  }
  get run(): RunState {
    return this.states.at(-1)!;
  }
  get p(): PlayerState {
    return this.run.player;
  }
  get col(): number {
    return this.p.x / TILE;
  }
  /** How many tiles his hat is under the surface. */
  get hat(): number {
    return (this.p.y - 32 - SURFACE) / TILE;
  }
}
type Bot = Generator<PlayerInput, void, void>;
const press = (move: number, jumpHeld = false): PlayerInput => ({ move, jumpHeld });

/** Every state of `bot`'s run from `from`, until it is done, the run is no longer playing or `max` steps are over. */
const play = (from: RunState, bot: (g: Game) => Bot, max = 2500): RunState[] => {
  const g = new Game(from);
  const steps = bot(g);
  while (g.states.length <= max && g.run.phase === 'playing') {
    const next = steps.next();
    if (next.done) break;
    g.states.push(stepRun(g.run, next.value, LEVEL_5_2));
  }
  return g.states;
};

/** Poncho put down in a fresh run, his middle at column `col`, his feet at the top of `row`. */
const at = (col: number, row: number, o: Partial<PlayerState> = {}): RunState => {
  const r = startRun(LEVEL_5_2);
  return { ...r, player: { ...r.player, x: col * TILE, y: row * TILE, ...o } };
};
/** Floating at column `col`. */
const afloat = (col: number): RunState => at(col, LEVEL_5_2_SURFACE_ROW + 1, { grounded: false, swimming: true });

/** Holds one input for `steps` steps. */
function* hold(steps: number, input: PlayerInput): Bot {
  for (let i = 0; i < steps; i++) yield input;
}
function* walkTo(g: Game, col: number): Bot {
  while (g.col < col) yield press(1);
}
/** A jump from the ground toward column `col` and a tap of it again: a dive, until he is in the water or stands. */
function* jumpAndDive(g: Game, col: number): Bot {
  for (let t = 1; t <= 18; t++) yield press(g.col < col ? 1 : 0, t <= 14 || t > 16);
  while (!g.p.swimming && !g.p.grounded) yield press(g.col < col ? 1 : 0);
}
/** Off the edge he stands at and down to the water on an open poncho, no further than column `col`: no splash. */
function* glideDown(g: Game, col: number): Bot {
  yield press(1, true);
  while (!g.p.swimming) yield press(g.col < col ? 1 : 0, true);
}
/** Floats to column `col`. */
function* floatTo(g: Game, col: number): Bot {
  while (Math.abs(g.col - col) > 0.1) yield press(Math.sign(col - g.col), true);
}
/** A hop off the water and a dive back in, no further than column `col`. */
function* hopAndDive(g: Game, col: number): Bot {
  const move = (): number => (g.col < col ? 1 : 0);
  yield press(0);
  yield press(0, true);
  while (g.p.vy < -60) yield press(move(), true);
  yield press(move());
  yield press(move(), true);
  yield press(move(), true);
  while (!g.p.swimming && !g.p.grounded) yield press(move());
}

/** The spring: a dive from the bank, under the grille, out and onto the lid's bank. */
function* spring(g: Game): Bot {
  yield* walkTo(g, 9.5);
  yield* jumpAndDive(g, 13.5);
  while (g.col < 18.6) yield press(g.hat > 4.6 || g.col < 15.4 ? 1 : 0);
  while (!g.p.swimming || g.col < 32) yield press(1, true);
  yield press(1);
  while (!g.p.grounded) yield press(1, true);
}
/** The lid: a dive on the Jicotea, off her at the bottom, along the chamber and out at its end onto the window's roof. */
function* lid(g: Game): Bot {
  yield* walkTo(g, 38.6);
  yield* jumpAndDive(g, 41.5);
  while (g.p.vy > 0) yield press(0);
  yield* walkTo(g, 54);
  while (!g.p.grounded) yield press(1, true);
}
/** She who hears: in without a sound, over her to the tooth, a splash there, up out of her way, and through the wall she has broken. */
function* whoHears(g: Game, col = 93): Bot {
  yield* walkTo(g, 79.8);
  yield* glideDown(g, 84);
  yield* floatTo(g, col);
  yield* hopAndDive(g, 0);
  while (g.p.vy > 61) yield press(0);
  while (g.p.swimming) yield press(0, true);
  while (!g.run.murosBroken![0]) yield press(g.col > col - 2 ? -1 : 0, true);
  yield* hold(5, press(0, true));
  while (g.col < 98.8) yield press(g.hat > 1.2 || g.col < 95 ? 1 : 0);
  // Out, and down on the bank by the ofrenda.
  while (!g.p.grounded) yield press(g.col < 106.5 ? 1 : 0, true);
}
/** The cathedral as far as the water under its shaft, his hat `depth` tiles under. */
function* underTheShaft(g: Game, depth: number): Bot {
  yield* walkTo(g, 110.5);
  yield* jumpAndDive(g, 114.5);
  while (g.col < 126.6) yield press(1, g.hat > 4.6);
  while (g.col < 132.9) yield press(1, g.hat > 5.5);
  while (g.hat < depth) yield press(0);
}
/** Up the shaft and by kicks, from the right wall first (1) or the root (-1), onto the gallery. */
function* upTheShaft(g: Game, first: 1 | -1): Bot {
  let side: number = first;
  while (g.p.swimming) yield press(0, true);
  for (let k = 0; k < 6 && !g.p.grounded; k++) {
    while (g.p.vy < -20) yield press(side, true);
    while (!g.p.clinging && !g.p.grounded && !g.p.swimming) yield press(side);
    if (!g.p.clinging) return;
    yield press(side, true);
    side = -side;
  }
}
/** Two keys as far as the second Jicotea's back: a glide off the gallery, afloat over the Dama, a hop and a dive. */
function* ontoHer(g: Game, glide = 1000): Bot {
  yield* walkTo(g, 147.2);
  yield* glideDown(g, glide);
  yield* floatTo(g, 189);
  yield* hopAndDive(g, 191.4);
}
/** Off her at the bottom, under the roots, up, and out onto the last bank. */
function* underTheRoots(g: Game): Bot {
  while (g.p.vy > 0) yield press(0);
  yield* walkTo(g, 196.6);
  while (!g.p.grounded) yield press(1, true);
}

/** The secret: he stays on the second Jicotea, is thrown out with her, and walks the ledge to the veladora. */
function* up(g: Game): Bot {
  yield* ontoHer(g);
  while (g.p.jicotea !== undefined) yield press(0);
  while (!g.p.grounded && !g.p.swimming) yield press(g.col > 185 ? -1 : 0, true);
  while (g.run.lives.used.size === 0 || g.col > 183.4) yield press(-1);
}

/** The phases Dama `k` went through in `states`. */
const phases = (states: readonly RunState[], k: number): string[] => [...new Set(states.map((r) => r.damas![k]!.phase))];
const last = (states: readonly RunState[]): RunState => states.at(-1)!;

describe('GDD-WLD-27 5-2', () => {
  it('GDD-WLD-27 5-2 comes after 5-1, 220 x 34, built ahead of its place, and passes the validator', () => {
    const entry = levelById('5-2')!;
    expect(entry).toMatchObject({ world: 5, name: 'El Río Dormido', test: false, ahead: true });
    expect([LEVEL_5_2.world.width, LEVEL_5_2.world.height]).toEqual([220, 34]);
    expect(validateLevel(entry)).toEqual([]);
    expect(LEVEL_5_2.abilities).toEqual({ glide: true, wallCling: true, dive: true });
    expect(LEVEL_5_2.hilos).toHaveLength(50);
    expect(LEVEL_5_2.ofrendas).toHaveLength(3);
  });

  it('GDD-WLD-27 the roots hang from the roof: every tile of theirs is solid', () => {
    for (const r of LEVEL_5_2_RAICES) {
      for (let row = r.row0; row <= r.row1; row++) for (let col = r.col0; col <= r.col1; col++) expect(LEVEL_5_2.world.solidTile(col, row), `${col},${row}`).toBe(true);
      expect(LEVEL_5_2.world.solidTile(r.col0, r.row0 - 1)).toBe(true);
      expect(LEVEL_5_2.world.solidTile(r.col0, r.row1 + 1)).toBe(false);
    }
  });

  it('GDD-WLD-27 the spring: a shut poncho never gets under the grille, a dive does', () => {
    for (const drift of [0, 60, 200]) {
      const sunk = play(at(9.5, LEVEL_5_2_FLOOR_ROW), function* () {
        yield* hold(20, press(1));
        yield* hold(drift, press(0));
        yield* hold(600, press(1));
      });
      expect(last(sunk).player.x, `${drift}`).toBeLessThan(LEVEL_5_2_RAICES[0].col0 * TILE);
    }
    const dived = play(startRun(LEVEL_5_2), spring);
    expect(last(dived).player).toMatchObject({ grounded: true, y: FLOOR });
    expect(last(dived).player.x).toBeGreaterThan(34 * TILE - 6);
    expect(last(dived).lives.lives).toBe(LIVES_MAX);
  });

  it('GDD-WLD-27 the lid: he can stand on her, a jump on her opens nothing, and a dive rides her to the way on, 9 under', () => {
    const stood = play(at(36, LEVEL_5_2_FLOOR_ROW), function* (g) {
      yield* walkTo(g, 41);
      for (let i = 0; i < 200; i++) yield press(1, i % 40 < 14);
    });
    expect(stood.every((r) => r.jicoteas![0] === 0 && !r.player.swimming)).toBe(true);
    expect(last(stood).player.x).toBeLessThan(43 * TILE);
    const rode = play(at(36, LEVEL_5_2_FLOOR_ROW), lid);
    expect(last(rode).player.grounded).toBe(true);
    expect(last(rode).player.x).toBeGreaterThan(58 * TILE);
    // The chamber's roof is 9 tiles under the water, his own dive's hat 7 at most.
    expect(LEVEL_5_2.world.solidTile(43, LEVEL_5_2_SURFACE_ROW + 8)).toBe(true);
    expect(LEVEL_5_2.world.solidTile(43, LEVEL_5_2_SURFACE_ROW + 9)).toBe(false);
  });

  it('GDD-WLD-27 the window: a Dama rushes to each end of her chamber in turn, and he walks over her unhurt', () => {
    const states = play(at(58.6, LEVEL_5_2_FLOOR_ROW), function* (g) {
      while (g.col < 66) yield press(1, g.col > 59 && g.p.vy <= 0 && !(g.p.grounded && g.p.jumpWasHeld));
      yield* hold(700, press(0));
    });
    expect(phases(states, 0)).toEqual(expect.arrayContaining(['idle', 'hears', 'rush', 'rest']));
    const rushes = states.filter((r, i) => r.damas![0]!.phase === 'rush' && states[i - 1]?.damas![0]!.phase === 'hears').map((r) => r.damas![0]!.dir);
    expect(rushes.length).toBeGreaterThan(4);
    rushes.forEach((dir, i) => i > 0 && expect(dir).toBe(-rushes[i - 1]!));
    expect(last(states).lives.lives).toBe(LIVES_MAX);
    // She stays in her chamber: nothing he does in the rooms beside it reaches her.
    for (const r of states) expect(Math.abs(r.damas![0]!.x - 66.5 * TILE)).toBeLessThan(4 * TILE);
  });

  it('GDD-WLD-27 she who hears: a quiet entry leaves her asleep, a splash by the tooth has her break the wall, and he is out of the water first', () => {
    for (const col of [92.5, 93.5, 94.5, 95.3]) {
      const states = play(at(77, LEVEL_5_2_FLOOR_ROW), (g) => whoHears(g, col));
      const splash = states.findIndex((r) => r.player.water === 'splash');
      expect(phases(states.slice(0, splash), 1), `${col}`).toEqual(['idle']);
      const out = states.findIndex((r, i) => i > splash && r.player.water === 'out');
      const broken = states.findIndex((r) => r.murosBroken![0]!);
      expect(out - splash, `${col}`).toBeLessThan(60);
      expect(broken - splash, `${col}`).toBe(87);
      expect(last(states).player, `${col}`).toMatchObject({ grounded: true, y: FLOOR });
      expect(last(states).player.x, `${col}`).toBeGreaterThan(102 * TILE);
      expect(last(states).lives.lives, `${col}`).toBe(LIVES_MAX);
    }
  });

  it('GDD-WLD-27 she who hears: neither his dive nor a splash at the bank opens the wall', () => {
    const loud = play(at(79, LEVEL_5_2_FLOOR_ROW), () => hold(500, press(1)));
    expect(loud.some((r) => r.player.water === 'splash')).toBe(true);
    expect(phases(loud, 1)).toContain('rush');
    expect(last(loud).murosBroken).toEqual([false]);
    expect(last(loud).player.x).toBeLessThan(LEVEL_5_2_MURO.col0 * TILE);
    // Staying down where he splashed, he is in her way.
    const stayed = play({ ...afloat(93), power: 'taco' }, function* (g) {
      yield* hopAndDive(g, 0);
      while (g.p.y < 19 * TILE) yield press(0);
      while (g.p.y > 18.6 * TILE) yield press(0, true);
      for (let i = 0; i < 80; i++) yield press(0, i % 2 === 0);
    });
    expect(last(stayed).power).toBe('base');
  });

  it('GDD-WLD-27 the cathedral: a launch from the shaft\'s floor falls 2 short of the gallery, and one or two kicks reach it', () => {
    const top = LEVEL_5_2_GALLERY.row * TILE;
    const short = play(at(108, LEVEL_5_2_FLOOR_ROW), function* (g) {
      yield* underTheShaft(g, 6.9);
      while (g.p.swimming || g.p.vy < 0) yield press(0, true);
    });
    expect(last(short).player.y).toBeGreaterThan(top + 1.5 * TILE);
    expect(last(short).player.y).toBeLessThan(top + 2.5 * TILE);
    for (const first of [1, -1] as const) {
      const states = play(at(108, LEVEL_5_2_FLOOR_ROW), function* (g) {
        yield* underTheShaft(g, 6.9);
        yield* upTheShaft(g, first);
      });
      expect(last(states).player, `${first}`).toMatchObject({ grounded: true, y: top });
    }
  });

  it('GDD-WLD-27 two keys: afloat he passes over her, the dive on the Jicotea calls her, and he is under the roots before she is there', () => {
    const states = play(at(143, LEVEL_5_2_GALLERY.row), function* (g) {
      yield* ontoHer(g);
      yield* underTheRoots(g);
    });
    const splash = states.findIndex((r) => r.player.water === 'splash');
    expect(phases(states.slice(0, splash), 2)).toEqual(['idle']);
    const under = states.findIndex((r) => r.player.x > LEVEL_5_2_RAICES[4].col0 * TILE);
    const there = states.findIndex((r) => r.damas![2]!.phase === 'rush' && r.damas![2]!.x > LEVEL_5_2_JICOTEAS[1].x - 20);
    expect(splash).toBeGreaterThan(0);
    expect(under).toBeGreaterThan(splash);
    expect(there).toBeGreaterThan(under);
    expect(last(states).player).toMatchObject({ grounded: true, y: LEVEL_5_2_LAST_BANK.row * TILE });
    expect(last(states).lives.lives).toBe(LIVES_MAX);
  });

  it('GDD-WLD-27 two keys: without the Jicotea the bubbles send him up again, from the floor beside them and from a dive', () => {
    const curtain = LEVEL_5_2_RAICES[4].col0 * TILE;
    const crept = play(afloat(170), function* (g) {
      while (g.hat < 6.9) yield press(0);
      yield* hold(600, press(1));
    });
    expect(last(crept).player.x).toBeLessThan(curtain);
    for (const col of [180, 183, 186, 188.5]) {
      const dived = play(afloat(col), function* (g) {
        yield* hopAndDive(g, 0);
        yield* hold(500, press(1));
      });
      expect(last(dived).player.x, `${col}`).toBeLessThan(curtain);
    }
  });

  it('GDD-WLD-27 the secret: staying on her he is thrown out before the Dama is there, and lands on the ledge by the veladora', () => {
    const states = play(at(143, LEVEL_5_2_GALLERY.row), up);
    expect(last(states).player).toMatchObject({ grounded: true, y: LEVEL_5_2_LEDGE.row * TILE });
    expect(last(states).lives.used.size).toBe(1);
    const splash = states.findIndex((r) => r.player.water === 'splash');
    expect(states.findIndex((r, i) => i > splash && r.player.water === 'out') - splash).toBeLessThan(JICOTEA.downSteps + JICOTEA.bottomSteps + JICOTEA.upSteps);
  });

  it('GDD-WLD-27 no ofrenda, bank or ledge is in a Dama\'s reach', () => {
    for (const o of LEVEL_5_2_OFRENDAS) {
      const states = play(at(o.x / TILE, o.y / TILE), () => hold(400, press(0)));
      expect(states.every((r) => r.phase === 'playing' && r.power === 'base'), o.id).toBe(true);
    }
  });
});

/** One player through the whole level with no mistake, starting `wait` steps later than he could. */
const wholeRun = (wait: number): RunState[] =>
  play(startRun(LEVEL_5_2), function* (g) {
    yield* hold(wait, press(0));
    yield* spring(g);
    yield* lid(g);
    yield* walkTo(g, 77);
    yield* whoHears(g);
    yield* underTheShaft(g, 6.9);
    yield* upTheShaft(g, -1);
    yield* ontoHer(g);
    yield* underTheRoots(g);
    while (true) yield press(1);
  }, 6000);

/** The hilos taken in `states`, as column,row. */
const took = (states: readonly RunState[]): string[] => LEVEL_5_2_HILOS.flatMap((h, i) => (last(states).hilosTaken[i] ? [`${h.col},${h.row}`] : []));

describe('GDD-WLD-27 5-2 from its start to its exit', () => {
  it('GDD-WLD-27 a run with no mistake loses no life, breaks the wall, touches no Dama and takes under a minute', () => {
    for (const wait of [0, 40, 80, 120, 160, 200]) {
      const states = wholeRun(wait);
      const end = last(states);
      expect(end.phase, `${wait}`).toBe('clear');
      expect(end.lives.lives, `${wait}`).toBe(LIVES_MAX);
      expect(end.power, `${wait}`).toBe('taco');
      expect(end.murosBroken, `${wait}`).toEqual([true]);
      expect(states.length - wait, `${wait}`).toBeLessThan(3600);
    }
  });

  it('GDD-WLD-27 that run and the secret after it take every hilo but the one over the cathedral\'s water, which a hop there takes', () => {
    const run = took(wholeRun(0));
    const secret = took(play(at(143, LEVEL_5_2_GALLERY.row), up));
    const hop = took(play(afloat(121.5), function* (g) {
      yield press(0);
      yield press(0, true);
      while (!g.p.swimming || g.p.vy < 0) yield press(0);
    }));
    expect(run.length).toBeGreaterThan(40);
    expect(hop).toEqual(['121,13']);
    expect(LEVEL_5_2_HILOS.map((h) => `${h.col},${h.row}`).filter((h) => ![...run, ...secret, ...hop].includes(h))).toEqual([]);
  });

  it('GDD-TEC-09 5-2 the run replays from its record', () => {
    const taped = tape.record(() => void wholeRun(0));
    const header = headerFor('5-2', LEVEL_5_2);
    const replayed = expectReplay(taped, header, LEVEL_5_2);
    expect(keptRecordProblem(recordName(header), replayed.text)).toBeNull();
    expect(replayed.firstDiff).toBe(-1);
    expect(replayed.steps).toBe(taped.inputs.length);
    expect(replayed.clearReplay).toBe(replayed.clearTaped);
    expect(replayed.clearReplay).toBe(taped.inputs.length);
  });
});
