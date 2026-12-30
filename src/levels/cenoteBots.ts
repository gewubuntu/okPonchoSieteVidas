// Test players for World 5's levels (GDD-WLD-27, GDD-WLD-28), used by their tests only. A bot is a generator: it yields one input a step and
// reads the run it is in.
import { TILE } from '../config/tuning';
import type { PlayerInput, PlayerState } from '../sim/movement';
import { startRun, stepRun, type Level, type RunState } from '../sim/run';
import { keptRecordProblem, recordName } from './recordFiles';
import { expectReplay, headerFor, tapeOf } from './tape';

const tape = tapeOf(stepRun);

/** The run a bot plays, and what it reads of it. */
export class Game {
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
  /** The row the middle of his box is in, with its part of a tile. */
  get mid(): number {
    return this.p.y / TILE - 1;
  }
}
export type Bot = Generator<PlayerInput, void, void>;
export const press = (move: number, jumpHeld = false): PlayerInput => ({ move, jumpHeld });
export const last = (states: readonly RunState[]): RunState => states.at(-1)!;

/** Every state of `bot`'s run of `level` from `from`, until it is done, the run is no longer playing or `max` steps are over. */
export function playLevel(level: Level, from: RunState, bot: (g: Game) => Bot, max = 2500): RunState[] {
  const g = new Game(from);
  const steps = bot(g);
  while (g.states.length <= max && g.run.phase === 'playing') {
    const next = steps.next();
    if (next.done) break;
    g.states.push(tape.step(g.run, next.value, level));
  }
  return g.states;
}

/**
 * GDD-TEC-09: `run`, one run of `level` from its start to its clear by `playLevel`, replayed from its record: the steps it took, what is wrong
 * with its kept file, and the replay's first different step, its number of steps and the step of the clear in both.
 */
export function keptRun(id: string, level: Level, run: () => void) {
  const taped = tape.record(run);
  const header = headerFor(id, level);
  const { text, firstDiff, steps, clearTaped, clearReplay } = expectReplay(taped, header, level);
  return { steps: taped.inputs.length, problem: keptRecordProblem(recordName(header), text), firstDiff, replayed: steps, clearTaped, clearReplay };
}

/** Poncho put down in a fresh run of `level`, his middle at column `col`, his feet at the top of `row`. */
export function putAt(level: Level, col: number, row: number, o: Partial<PlayerState> = {}): RunState {
  const r = startRun(level);
  return { ...r, player: { ...r.player, x: col * TILE, y: row * TILE, ...o } };
}

/** Holds one input for `steps` steps. */
export function* hold(steps: number, input: PlayerInput): Bot {
  for (let i = 0; i < steps; i++) yield input;
}
export function* walkTo(g: Game, col: number): Bot {
  while (g.col < col) yield press(1);
}
/** A jump from the ground toward column `col` and a tap of it again: a dive, until he is in the water or stands. */
export function* jumpAndDive(g: Game, col: number): Bot {
  for (let t = 1; t <= 18; t++) yield press(g.col < col ? 1 : 0, t <= 14 || t > 16);
  while (!g.p.swimming && !g.p.grounded) yield press(g.col < col ? 1 : 0);
}
/** Floats to column `col`. */
export function* floatTo(g: Game, col: number): Bot {
  while (Math.abs(g.col - col) > 0.1) yield press(Math.sign(col - g.col), true);
}
/** A hop off the water and a dive back in, no further than column `col`. */
export function* hopAndDive(g: Game, col: number): Bot {
  const move = (): number => (g.col < col ? 1 : 0);
  yield press(0);
  yield press(0, true);
  while (g.p.vy < -60) yield press(move(), true);
  yield press(move());
  yield press(move(), true);
  yield press(move(), true);
  while (!g.p.swimming && !g.p.grounded) yield press(move());
}
