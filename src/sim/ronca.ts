// GDD-BOS-06: La Ronca, World 5's boss: a great drowned bell on a beam over a pool. Nobody fights her, he rings her: a launch out of the water
// fast enough into the clapper in her mouth is a hit, and nothing else is. She plays fixed attacks in a fixed order, and what varies is where
// Poncho is. The water is hers: she drinks it, spills it and lets the salt well up, so the pool's surface, the salt and the banks are state of
// the fight, which `roncaWorld` gives to the run's tiles. Pure logic, no Phaser (GDD-TEC-02).
import { HITBOX, RONCA, STEP, TILE } from '../config/tuning';
import { ponchoBox } from './boss';
import { overlaps, type Box } from './enemy';
import { blocked, type PlayerState } from './movement';
import { landOn, type PlatformPos } from './platform';
import type { TileGrid } from './tilemap';
import { wet, type Pool } from './water';

/** Her arena. */
export interface Ronca {
  /** Where she hangs at the start and in phase 2, and which way she drifts first in phase 3. */
  readonly x: number;
  /** The pool: its columns and, at its fullest, its rows; `low` is its surface once she has drunk it. */
  readonly pool: Pool;
  readonly low: number;
  /** The top of the salt in phase 3. */
  readonly cloud: number;
  /** The banks and the steps, ground until phase 3 breaks them. */
  readonly banks: readonly Pool[];
  /** The middle of the piece of beam a lost life in phase 3 starts him on; it floats with its top `RONCA.raft.over` px over the water. */
  readonly raft: number;
}

/**
 * She slides along her beam (`slide`). La Caída: the chain rattles (`rattle`), she falls onto the water (`fall`) and is wound up again
 * (`wind`). El Eco: her lip trembles (`tremble`), she tolls (`toll`) and hangs stunned (`dazed`). El Sorbo: she comes down (`lower`) and sucks
 * (`sip`). Phase 2: she drinks the pool (`drink`), stays down after a fall (`low`), slumps (`slump`), pours it back (`pour`), hangs open
 * (`open`), and it runs out again (`drain`). Phase 3: everything breaks (`break`), she waits a moment, and for as long as he stands on the raft
 * (`wait`), then plays her bar without a stop (`bar`). `hurt` after a ring that ends a phase, `defeated` after the last.
 */
export type RoncaMode = 'slide' | 'rattle' | 'fall' | 'wind' | 'tremble' | 'toll' | 'dazed' | 'lower' | 'sip' | 'drink' | 'low' | 'slump' | 'pour' | 'open' | 'drain' | 'break' | 'wait' | 'bar' | 'hurt' | 'defeated';

/** A wave of La Caída: where its middle is and the way it runs. */
export interface Wave {
  readonly x: number;
  readonly dir: 1 | -1;
}

export interface RoncaState {
  /** The middle of her across, and the bottom of her lip. */
  readonly x: number;
  readonly y: number;
  /** Phases won, 0 to RONCA.hits. She is in phase `hits + 1`. */
  readonly hits: number;
  readonly mode: RoncaMode;
  /** Steps in this mode: 0 on the step it starts, one more on each step after. */
  readonly age: number;
  /** How many attacks (phase 1) or phrases (phase 2) she has begun in this phase, and in phase 3 how many bars. */
  readonly turn: number;
  /** The y of the pool's surface. */
  readonly surface: number;
  readonly waves: readonly Wave[];
  /** Phase 3: the rings in a row so far. */
  readonly peal: number;
  /** The raft: null when there is none; 0 while he has not left it, then the steps since. */
  readonly raft: number | null;
}

const HALF_HEIGHT = HITBOX.height / 2;
const full = (def: Ronca): number => def.pool.row0 * TILE;
const phaseIndex = (hits: number): 0 | 1 | 2 => (hits >= 2 ? 2 : hits === 1 ? 1 : 0);

/** The y of her clapper's tip, which his hat strikes. */
export const clapperY = (r: RoncaState): number => r.y + RONCA.clapper;
/** The speed at the clapper that rings her in the phase she is in. */
export const ringLine = (r: RoncaState): number => RONCA.line[phaseIndex(r.hits)];
/** Whether the banks and the steps have broken: a moment after phase 3 begins. */
export const banksGone = (r: RoncaState): boolean => r.hits >= 3 || (r.hits === 2 && r.mode !== 'hurt' && !(r.mode === 'break' && r.age < RONCA.breakAtSteps));
/** The y of the cloud over the salt, or null where there is none: in phase 3 it wells up from the floor while everything breaks, then it stays. */
export function saltTop(def: Ronca, r: RoncaState): number | null {
  if (r.hits !== 2 || r.mode === 'hurt') return null;
  if (r.mode !== 'break') return def.cloud;
  const floor = (def.pool.row1 + 1) * TILE;
  const up = Math.max(0, r.age - RONCA.breakAtSteps) / (RONCA.breakSteps - RONCA.breakAtSteps);
  return up === 0 ? null : floor + (def.cloud - floor) * up;
}

/** At the start of the fight (`hits` 0) or of the phase she is in after a lost life (GDD-BOS-01). */
export function roncaStart(def: Ronca, hits: number): RoncaState {
  const p = phaseIndex(hits);
  return { x: def.x, y: RONCA.high, hits, mode: p === 2 ? 'wait' : 'slide', age: 0, turn: 0, surface: p === 1 ? def.low : full(def), waves: [], peal: 0, raft: p === 2 ? 0 : null };
}

/** Where he starts her phase again after a lost life: the raft in phase 3, null for the level's own start. */
export const roncaSpawn = (def: Ronca, r: RoncaState): { x: number; y: number } | null => (r.hits === 2 ? { x: def.raft, y: full(def) - RONCA.raft.over } : null);

/** The arena's tiles as she has made them: the banks until they break, the pool up to its surface, the sip's pull and the salt. */
export function roncaWorld(world: TileGrid, def: Ronca, r: RoncaState): TileGrid {
  const { pool } = def;
  const inPool = (x: number, y: number): boolean => x >= pool.col0 * TILE && x < (pool.col1 + 1) * TILE && y >= r.surface && y < (pool.row1 + 1) * TILE;
  const gone = banksGone(r);
  const salt = saltTop(def, r);
  return {
    ...world,
    solidTile: (tx, ty) => world.solidTile(tx, ty) && !(gone && def.banks.some((b) => tx >= b.col0 && tx <= b.col1 && ty >= b.row0 && ty <= b.row1)),
    waterAt: (x, y) => (inPool(x, y) ? r.surface : null),
    ...(r.mode === 'sip' ? { currentAt: (x: number, y: number) => (inPool(x, y) && y < r.surface + RONCA.sipDeep && Math.abs(x - r.x) > 1 ? Math.sign(r.x - x) * RONCA.sipSpeed : 0) } : {}),
    ...(salt === null ? {} : { cloudAt: (x: number, y: number) => (inPool(x, y) ? salt : null) }),
  };
}

/** What he can stand on in her arena besides the tiles: her crown while she lies low in phase 2, and the raft until he jumps off it. */
export function roncaTops(def: Ronca, r: RoncaState): readonly PlatformPos[] {
  const crown = isDown(r) ? [{ x: r.x - RONCA.crown / 2, y: r.y - RONCA.height, w: RONCA.crown }] : [];
  const raft = r.raft === 0 ? [{ x: def.raft - RONCA.raft.width / 2, y: full(def) - RONCA.raft.over, w: RONCA.raft.width }] : [];
  return [...crown, ...raft];
}

/** Phase 2: she lies on the low water, heavy with what she drank, and her crown can be landed on. */
export const isDown = (r: RoncaState): boolean => r.hits === 1 && r.y > RONCA.high && (r.mode === 'low' || r.mode === 'tremble' || r.mode === 'toll' || r.mode === 'slump');

/** Phase 2: whether she still has the pool in her: her throat is under water, so nothing rings her until a dive onto her crown has poured it out. */
export const isFull = (r: RoncaState): boolean => r.hits === 1 && r.mode !== 'pour' && r.mode !== 'open' && r.mode !== 'drain';

/** Whether a launch can ring her now. */
export const ringable = (r: RoncaState): boolean => r.mode !== 'hurt' && r.mode !== 'break' && r.mode !== 'defeated' && !isFull(r);

/** Her body's box, RONCA.width x RONCA.height, its bottom at her lip. */
export const roncaBox = (r: RoncaState): Box => ({ x0: r.x - RONCA.width / 2, x1: r.x + RONCA.width / 2, y0: r.y - RONCA.height, y1: r.y });

const towards = (from: number, to: number, by: number): number => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));

/** The top of what a wave runs over at x: the water, or the ground that stands out of it. Null inside a wall. */
export function waveFloor(world: TileGrid, def: Ronca, r: RoncaState, x: number): number | null {
  const col = Math.floor(x / TILE);
  if (col < def.pool.col0 || col > def.pool.col1) return null;
  for (let row = 0; row * TILE < r.surface; row++) if (world.solidTile(col, row)) return row * TILE;
  return r.surface;
}
/** A wave's box: a tile high over what it runs on, and a little under the water's skin. */
export function waveBox(world: TileGrid, def: Ronca, r: RoncaState, w: Wave): Box | null {
  const floor = waveFloor(world, def, r, w.x);
  return floor === null ? null : { x0: w.x - RONCA.wave.width / 2, x1: w.x + RONCA.wave.width / 2, y0: floor - RONCA.wave.height, y1: floor + RONCA.wave.under };
}

/** The echo runs through water and stone in this state: El Eco's toll, or the start of a bar in phase 3. */
export const echoes = (r: RoncaState): boolean => r.mode === 'toll' || (r.mode === 'bar' && r.age < RONCA.tollSteps);
/** Phase 3: the pool's skin is thrown up from wall to wall. */
export const boils = (r: RoncaState): boolean => r.mode === 'bar' && r.age >= RONCA.boil.from && r.age < RONCA.boil.to;

const clamp = (x: number): number => Math.max(RONCA.minX, Math.min(RONCA.maxX, x));

/** One step of her pattern. `player` is Poncho at the start of the step, whom she follows along her beam. */
function moveRonca(def: Ronca, r: RoncaState, player: PlayerState): RoncaState {
  const age = r.age + 1;
  const p = phaseIndex(r.hits);
  const to = (mode: RoncaMode, more: Partial<RoncaState> = {}): RoncaState => ({ ...r, mode, age: 0, ...more });
  const on = (more: Partial<RoncaState> = {}): RoncaState => ({ ...r, age, ...more });
  switch (r.mode) {
    case 'slide': {
      // Phase 1: along the beam after him. Phase 2: back to the middle, heavy.
      const x = towards(r.x, p === 0 ? clamp(player.x) : def.x, RONCA.followSpeed * STEP);
      if (age < RONCA.slideSteps) return on({ x });
      const first = p === 0 ? RONCA.attacks[r.turn % RONCA.attacks.length]! : r.turn % 2 === 0 ? 'rattle' : 'tremble';
      return to(first, { x, turn: r.turn + 1 });
    }
    case 'rattle':
      return age < RONCA.telegraphSteps[p] ? on() : to('fall');
    case 'fall': {
      // Onto the water; in phase 2 she stays there, her lip just under it.
      const down = p === 0 ? r.surface : r.surface + RONCA.slumpUnder;
      const y = RONCA.high + ((down - RONCA.high) * age) / RONCA.fallSteps;
      if (age < RONCA.fallSteps) return on({ y });
      const waves: readonly Wave[] = [{ x: r.x - RONCA.width / 2, dir: -1 }, { x: r.x + RONCA.width / 2, dir: 1 }];
      return to(p === 0 ? 'wind' : r.turn % 2 === 1 ? 'low' : 'slump', { y: down, waves });
    }
    case 'wind': {
      const y = towards(r.y, RONCA.high, (r.surface - RONCA.high) / RONCA.windSteps);
      return age < RONCA.windSteps ? on({ y }) : to('slide', { y: RONCA.high });
    }
    case 'tremble':
      return age < RONCA.telegraphSteps[p] ? on() : to('toll');
    case 'toll': {
      if (age < RONCA.tollSteps) return on();
      // Phase 2: the wave came first (`turn` odd), and she slumps; or the echo did, and she falls.
      return p === 0 ? to('dazed') : to(r.turn % 2 === 1 ? 'slump' : 'rattle');
    }
    case 'dazed':
      return age < RONCA.dazedSteps ? on() : to('slide');
    case 'lower':
      return age < RONCA.lowerSteps ? on({ y: RONCA.high + ((r.surface - RONCA.high) * age) / RONCA.lowerSteps }) : to('sip', { y: r.surface });
    case 'sip':
      return age < RONCA.sipSteps ? on() : to('wind');
    case 'hurt':
      return age < RONCA.hurtSteps ? on({ waves: [], y: towards(r.y, RONCA.high, 2) }) : to(p === 1 ? 'drink' : 'break');
    case 'drink': {
      // Down to the water and it into her; she comes up with it as far as the beam lets her.
      const f = age / RONCA.drinkSteps;
      const surface = full(def) + (def.low - full(def)) * Math.max(0, Math.min(1, f * 2 - 1));
      const dip = f < 0.5 ? f * 2 : 1;
      const y = RONCA.high + (full(def) - RONCA.high) * dip;
      const x = towards(r.x, def.x, RONCA.followSpeed * STEP * 2);
      return age < RONCA.drinkSteps ? on({ surface, y, x }) : to('wind', { surface: def.low, y, x });
    }
    case 'low':
      return age < RONCA.lowSteps ? on() : to('tremble');
    case 'slump':
      return age < RONCA.slumpSteps ? on() : to('wind');
    case 'pour': {
      const f = age / RONCA.pourSteps;
      const surface = def.low + (full(def) - def.low) * f;
      const y = towards(r.y, RONCA.high, (def.low - RONCA.high) / RONCA.pourSteps);
      return age < RONCA.pourSteps ? on({ surface, y }) : to('open', { surface: full(def), y: RONCA.high });
    }
    case 'open':
      return age < RONCA.openSteps ? on() : to('drain');
    case 'drain':
      return age < RONCA.drainSteps ? on({ surface: full(def) + ((def.low - full(def)) * age) / RONCA.drainSteps }) : to('slide', { surface: def.low });
    case 'break':
      return age < RONCA.breakSteps
        ? on({ surface: towards(r.surface, full(def), 1.5), y: towards(r.y, RONCA.high, 1.5) })
        : to('wait', { surface: full(def), y: RONCA.high });
    case 'wait':
      // Never while he stands on the raft, then long enough for a dive and a launch.
      if (r.raft === 0) return r;
      return age < RONCA.waitSteps ? on() : to('bar', { age: RONCA.tollSteps, turn: 1 });
    case 'bar': {
      // She drifts a tile a bar, away from the middle and back.
      const x = age <= RONCA.driftSteps ? drift(def, r) : r.x;
      if (age < RONCA.barSteps) return on({ x });
      // Nobody rang her: she tolls by herself, and one of the rings is lost.
      return { ...r, x, age: 0, turn: r.turn + 1, peal: Math.max(0, r.peal - 1) };
    }
    case 'defeated':
      break;
  }
  // Defeated: the water comes home.
  return on({ surface: Math.max(RONCA.homeSurface, r.surface - (full(def) - RONCA.homeSurface) / RONCA.defeatSteps), waves: [] });
}
/** Bars 1 and 2 to the right, 3 to 6 to the left, 7 and 8 to the right, and so on: never more than two tiles from the middle. */
const drift = (def: Ronca, r: RoncaState): number => {
  const k = Math.floor(((r.turn + 1) % 8) / 4) === 0 ? 1 : -1;
  const step = TILE / RONCA.driftSteps;
  return Math.max(def.x - 2 * TILE, Math.min(def.x + 2 * TILE, r.x + k * step));
};

/** What one step of the fight did, for the run to apply. */
export interface RoncaStep {
  readonly ronca: RoncaState;
  readonly player: PlayerState;
  /** He struck her clapper this step: a true ring, or a dull tunk. */
  readonly struck: 'ring' | 'tunk' | null;
  /** The x of what touched him this step, to push him away from (GDD-CMB-03); undefined for none. */
  readonly touch: number | undefined;
}

/** A cat in the water goes with its surface: floating on it he moves as it does, and one it falls past is let down with it, onto a floor if there is one. */
export function floatWith(player: PlayerState, from: number, to: number, world: TileGrid): PlayerState {
  if (player.swimming !== true || from === to) return player;
  const middle = player.y - HALF_HEIGHT;
  if (middle > from + 1e-6 && middle >= to) return player;
  const y = to + HALF_HEIGHT;
  if (!blocked(world, player.x, y)) return { ...player, y };
  if (to < from) return player;
  const on: PlayerState = { ...player, y: Math.floor((y + 1e-6) / TILE) * TILE, vy: 0, grounded: true };
  delete on.swimming;
  return on;
}

/** Whether his hat came up through the plane of her clapper between two steps, under any part of her mouth. */
const strikes = (before: PlayerState, r0: RoncaState, after: PlayerState, r1: RoncaState): boolean =>
  Math.abs(after.x - r1.x) <= (RONCA.width + HITBOX.width) / 2 && before.y - HITBOX.height >= clapperY(r0) - 1e-6 && after.y - HITBOX.height < clapperY(r1);

/**
 * One step of the fight (GDD-BOS-06). `before` is Poncho at the step's start, `after` as he moved in it; `tipped` says a dive of his landed on
 * her crown this step. Her clapper is settled before her touch, so the step that rings her does not hurt him through her.
 */
export function stepRonca(def: Ronca, r: RoncaState, input: { readonly before: PlayerState; readonly after: PlayerState; readonly tipped: boolean; readonly world: TileGrid }): RoncaStep {
  let ronca = moveRonca(def, r, input.before);
  if (input.tipped && isDown(r)) ronca = { ...r, mode: 'pour', age: 0 };
  ronca = { ...ronca, waves: ronca.waves.flatMap((w) => (r.waves.includes(w) ? runWave(def, w) : [w])) };
  if (r.raft !== null) {
    const raft = r.raft > 0 || !input.after.grounded ? r.raft + 1 : 0;
    ronca = { ...ronca, raft: raft > RONCA.raft.sinkSteps ? null : raft };
  }
  let player = floatWith(input.after, r.surface, ronca.surface, input.world);
  let struck: RoncaStep['struck'] = null;
  // Falling on him she is no slow touch: only a true ring saves him from under her.
  const falls = r.mode === 'fall';
  const rung = ringable(ronca) && -player.vy >= ringLine(ronca);
  if (strikes(input.before, r, player, ronca) && (rung || !falls)) {
    struck = rung ? 'ring' : 'tunk';
    const y = clapperY(ronca) + HITBOX.height;
    player = { ...player, vy: rung ? 0 : RONCA.tunkSpeed, ...(blocked(input.world, player.x, y) ? {} : { y }) };
    delete player.breached;
    if (rung) ronca = ringRonca(ronca);
  }
  if (ronca.mode === 'defeated' && player.swimming === true) player = carriedHome(player, ronca.surface);
  return { ronca, player, struck, touch: struck !== null ? undefined : falls && overlaps(ponchoBox(player), roncaBox(ronca)) ? ronca.x : touchOf(def, ronca, player, input.world) };
}

/** A true ring: the end of a phase, or in phase 3 one of the peal, whose last defeats her. It makes her toll, so her bar starts again on it. */
export function ringRonca(r: RoncaState): RoncaState {
  if (r.hits < 2) return { ...r, hits: r.hits + 1, mode: 'hurt', age: 0, turn: 0, waves: [] };
  const peal = r.peal + 1;
  return peal >= RONCA.peal ? { ...r, peal, hits: RONCA.hits, mode: 'defeated', age: 0 } : { ...r, peal, mode: 'bar', age: 0, turn: r.turn + 1 };
}

/** The water that comes home lifts him to its surface and holds him there. */
function carriedHome(player: PlayerState, surface: number): PlayerState {
  const y = Math.max(surface + HALF_HEIGHT, player.y - RONCA.homeLift * STEP);
  const on: PlayerState = { ...player, y, vx: 0, vy: 0 };
  wet(on);
  return on;
}

function runWave(def: Ronca, w: Wave): Wave[] {
  const x = w.x + w.dir * RONCA.wave.speed * STEP;
  return x < def.pool.col0 * TILE || x > (def.pool.col1 + 1) * TILE ? [] : [{ ...w, x }];
}

function touchOf(def: Ronca, r: RoncaState, player: PlayerState, world: TileGrid): number | undefined {
  const poncho = ponchoBox(player);
  if (r.mode === 'defeated' || r.mode === 'hurt') return undefined;
  // El Sorbo: her lip, at the water, from any side but below, where he meets her clapper first.
  if (r.mode === 'sip' && overlaps(poncho, { ...roncaBox(r), y0: r.y - RONCA.lip })) return r.x;
  if (echoes(r) && (player.grounded || player.swimming === true || player.clinging === true)) return r.x;
  if (boils(r) && poncho.y1 > r.surface - RONCA.wave.height && poncho.y0 < r.surface + RONCA.wave.under) return r.x;
  return r.waves.find((w) => {
    const box = waveBox(world, def, r, w);
    return box !== null && overlaps(poncho, box);
  })?.x;
}

/** Poncho after a step, over her crown and the raft: he stands on what he came down on, and a dive onto her crown throws him back up. */
export function landOnRonca(def: Ronca, r: RoncaState, carried: PlayerState, stepped: PlayerState, world: TileGrid): { player: PlayerState; tipped: boolean } {
  for (const top of roncaTops(def, r)) {
    const landed = landOn(carried, stepped, top, top, world);
    if (!landed) continue;
    if (stepped.dive === undefined || !isDown(r) || top.w !== RONCA.crown) return { player: landed, tipped: false };
    const side = stepped.x < r.x ? -1 : 1;
    const thrown: PlayerState = { ...landed, grounded: false, vx: side * RONCA.throwX, vy: -RONCA.throwY, coyote: 0, jumpBuffer: 0, pressSpent: true, facing: side };
    delete thrown.dive;
    return { player: thrown, tipped: true };
  }
  return { player: stepped, tipped: false };
}

/** GDD-BOS-01: the level is clear RONCA.defeatSteps after the ring that defeats her. */
export const roncaCleared = (r: RoncaState): boolean => r.mode === 'defeated' && r.age >= RONCA.defeatSteps;
