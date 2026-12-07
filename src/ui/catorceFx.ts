// GDD-BOS-04: La Catorce's tells, drawn only (the simulation reads none of them): the smoke rings of her rest, the puffs of her chuffing, the brake
// sparks and floor dust of her slam, and, from her state alone, la purga's steam, the sparks under her wheels, her rock back and her white studs.
// And the shed's floor and her phase 3's turn: the wheel stops (whole, then broken by her first charge), the pale sleepers of the drop spots, her
// brake shoes dropped as phase 3 starts, the dust that sifts from the trusses at her slams once a stop is broken and the grit from a home tile's warning.
// And her hits' polish (GDD-BOS-04, "Hit feedback"): the impact star a scoring cart's first touch holds, the burst of planks, nails, coal and glass shards
// that follows it, and the two halves of a cart that does not count. And her defeat (GDD-BOS-04, "Her defeat"): the column of white steam that rises from her valve.
// Pure, no Phaser, like `defeatFx.ts`: the scene draws what this says.
import { BASE_WIDTH, CATORCE, CATORCE_ART, CATORCE_FX, CRUMBLE, GRAVITY, SHAKE, STEP, TICK_HZ, TILE } from '../config/tuning';
import { fallingBox, rollCarts } from '../sim/cart';
import { catorceBox, catorcePhaseIndex, type Catorce, type CatorceState } from '../sim/catorce';
import { overlaps, type Box } from '../sim/enemy';
import type { Level, RunState } from '../sim/run';
import type { ShakeDef } from '../sim/shake';
import { catorcePose, catorceSlammed } from './catorcePose';
import { CATORCE_FX_FRAMES, lookOffset, type CatorceFxLook } from './catorceLooks';
import { hoistPose, slingRest, slingRise } from './hoist';
import { BUFFER_SIZE, RAIL_ART } from './railLook';

export type CatorceFxKind = 'ring' | 'puff' | 'brake' | 'dust' | 'shoe' | 'mote' | 'grit' | 'impact' | 'plank' | 'nail' | 'coal' | 'shard' | 'half' | 'steam' | 'sling';

/** One particle. */
export interface CatorceFx {
  readonly kind: CatorceFxKind;
  /** Where it was born: its middle (dust, a shoe, a grain of grit, the burst's pieces, the coal ring and a half: its bottom middle; a sling: its hook's top at rest). */
  readonly x: number;
  readonly y: number;
  /** Its speed in px/s. */
  readonly vx: number;
  readonly vy: number;
  /** Steps since it was born (0 on the step it is born). */
  readonly age: number;
  /** The way it faces, or flies, or drifts (a half: the way its cart rolled). */
  readonly dir: 1 | -1;
  /** Its index in its burst (a half: 0 the screen's left one, 1 the right one; an impact: its cart's rail; a sling: its cart's rail). */
  readonly i: number;
}

/** The frames a ring, a puff and a dust puff go through as they age: a new one every `CATORCE_FX.ringFrame`, `puffFrame` and `dust.dustFrame` steps. */
const RING = ['ring0', 'ring1', 'ring2'] as const;
const PUFF = ['puff0', 'puff1', 'puff2'] as const;
const DUST = ['dust0', 'dust1', 'dust2'] as const;
const FRAME3 = [0, 1, 2] as const;
const FRAME2 = [0, 1] as const;
/** Her three wheels' middles (box px from the left, facing right; `CATORCE_FX.wheels`). */
const WHEEL_X = CATORCE_FX.wheels;
const { vx: BRAKE_VX, vy: BRAKE_VY } = CATORCE_FX.brake;
const { stops: STOPS, shoe: SHOE, truss: TRUSS, grit: GRIT, burst: BURST, shards: SHARDS, coal: COAL, steam: STEAM } = CATORCE_FX;
/**
 * How many steps each kind lives: a shoe lies until a lost life, a grain of grit ends at the floor, a brake spark too (a life bounds its table's), the
 * impact star one step (the hit's frame), the burst's pieces, the coal ring and the shards by their tables, a half at the floor, a puff of steam at the top of the
 * screen (`stepCatorceFx`) or by its life, an empty sling when it is up through the tie beam (`hoist.riseSteps`).
 */
const LIFE: Record<CatorceFxKind, number> = {
  ring: CATORCE_FX.ringLife, puff: CATORCE_FX.puffLife, brake: CATORCE_FX.brake.life, dust: CATORCE_FX.dust.life, shoe: Infinity, mote: TRUSS.life, grit: Infinity,
  impact: 1, plank: BURST.life, nail: BURST.life, coal: COAL.life, shard: SHARDS.life, half: Infinity, steam: STEAM.life, sling: CATORCE_FX.hoist.riseSteps,
};
/** The frames the coal ring goes through, a new one every `coal.frame` steps. */
const COALS = ['coal0', 'coal1', 'coal2'] as const;
/** The kinds that fall to the floor and end there, and the frames of a plank, in turn. */
const FALLERS: ReadonlySet<CatorceFxKind> = new Set(['plank', 'nail', 'shard', 'half']);
const PLANKS = ['plank0', 'plank1'] as const;
/** The frames a puff of steam goes through, from the ages in `steam.frames`. */
const STEAMS = ['steam0', 'steam1', 'steam2'] as const;

/** Her stack's top in `c`: where her smoke leaves (`CATORCE_FX.stack`, the drawing's). */
export const stackAt = (def: Catorce, c: CatorceState): { x: number; y: number } => ({ x: c.x + (c.dir < 0 ? -1 : 1) * CATORCE_FX.stack.ahead, y: catorceBox(def, c).y0 + CATORCE_FX.stack.top });

/** A brake spark's height after `age` steps: launched up at `vy` px/s from `y0` under gravity (whole steps, so the sums stay exact). */
const brakeY = (p: CatorceFx, age: number): number => p.y + (p.vy * age) / TICK_HZ + (CATORCE_FX.brake.gravity * age * age) / (2 * TICK_HZ * TICK_HZ);

/** A grain of grit's height after `age` steps: it falls `grit.fall` px/s from the home tile's underside. */
const gritY = (p: CatorceFx, age: number): number => p.y + (p.vy * age) / TICK_HZ;

/**
 * Where a thing launched from height `y0` at `vy0` px/s (down is positive) is after `age` steps of falling under `gravity` px/s squared, its speed capped at
 * `cap` px/s: one step at a time, as `rollCarts` does a cart's fall (the speed after the step, then the height by the average of the two).
 */
export function fallY(y0: number, vy0: number, age: number, gravity: number, cap: number): number {
  let y = y0;
  let vy = vy0;
  for (let k = 0; k < age; k++) {
    const next = Math.min(vy + gravity * STEP, cap);
    y += ((vy + next) / 2) * STEP;
    vy = next;
  }
  return y;
}

/** The height of a falling piece's bottom after `age` steps: a shard falls like a brake spark (light glass), everything else like a cart. */
const fellY = (p: CatorceFx, age: number): number => (p.kind === 'shard' ? fallY(p.y, p.vy, age, CATORCE_FX.brake.gravity, Infinity) : fallY(p.y, p.vy, age, GRAVITY.falling, GRAVITY.terminalVelocity));

/** A cart that broke on her this step: its rail, its touch box, the speed it fell at, the way it rolled and whether it is the one that scored. */
interface Breaking {
  readonly rail: number;
  readonly box: Box;
  readonly vy: number;
  readonly dir: 1 | -1;
  readonly scores: boolean;
}

type CartRun = Pick<RunState, 'catorce' | 'phase'> & Partial<Pick<RunState, 'carts'>>;
type CartLevel = Pick<Level, 'catorce'> & Partial<Pick<Level, 'rails'>>;

/**
 * The carts that broke on her on the step from `before` to `after` (the main session's reading of GDD-BOS-04, Proposed): a cart that was falling and is gone,
 * its touch box (the falling box after this step's roll, which is what `stepRun` hands `stepCatorce`) over her box after the step (shared edges do not
 * overlap), the step playing before and after. The one that scores is the first in rail order that was not ridden off, when she was hit: `stepCatorce`'s order.
 */
function breaking(before: CartRun, after: CartRun, level: CartLevel): Breaking[] {
  const def = level.catorce;
  const rails = level.rails;
  if (!def || !rails || !before.carts || !after.carts || before.phase !== 'playing' || after.phase !== 'playing') return [];
  const her = catorceBox(def, after.catorce!);
  const rolled = rollCarts(rails, before.carts);
  const hit = after.catorce!.hits > before.catorce!.hits;
  let scored = false;
  const out: Breaking[] = [];
  rails.forEach((rail, i) => {
    if (before.carts![i]!.phase !== 'falling' || after.carts![i]!.phase !== 'gone') return;
    const b = fallingBox(rail, rolled[i]!)!;
    const box = { x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h };
    if (!overlaps(box, her)) return;
    const scores = hit && !scored && before.carts![i]!.ridden !== true;
    scored ||= scores;
    out.push({ rail: i, box, vy: rolled[i]!.fall!.vy, dir: rail.dir, scores });
  });
  return out;
}

/**
 * What the carts that broke on her this step did, one definition for the drawing and the sounds (`catorceSounds.ts`, GDD-BOS-04): whether one scored (its impact star is born and the
 * hit-stop holds it: `heldCart`) and whether one broke in halves, which does not count (armoured, hurt, ridden off, or the second cart on a scoring step).
 */
export function cartBreaks(before: CartRun, after: CartRun, level: CartLevel): { scores: boolean; halves: boolean } {
  const broke = breaking(before, after, level);
  return { scores: broke.some((c) => c.scores), halves: broke.some((c) => !c.scores) };
}

/**
 * A cart that fell and broke, and not on her: a rail whose cart was falling before the step and is gone after it, both steps playing, that `breaking` does not list (it broke on a tile, the
 * floor or a home tile: 3-4 has no spikes and its floor is solid but for its springs' cells, which a cart 2 tiles wide never falls through, so these are all a cart can break on). Not on the
 * step that defeats her: every cart and anything falling is gone at once there (`stepRun`), with no break drawn. No cart, no rails or no her in the level: false.
 */
export function missed(before: CartRun, after: CartRun, level: CartLevel): boolean {
  const rails = level.rails;
  if (!level.catorce || !rails || !before.carts || !after.carts || before.phase !== 'playing' || after.phase !== 'playing') return false;
  if (after.catorce!.mode === 'defeated') return false;
  const onHer = new Set(breaking(before, after, level).map((c) => c.rail));
  return rails.some((_, i) => before.carts![i]!.phase === 'falling' && after.carts![i]!.phase === 'gone' && !onHer.has(i));
}

/**
 * The scoring cart's first touch, the frame the hit-stop holds: its rail and its touch box on the step it scores, and null on every other step. The scene keeps
 * it through the hit-stop and draws the cart there with the vagoneta's frames, under the impact star (GDD-BOS-04).
 */
export function heldCart(before: CartRun, after: CartRun, level: CartLevel): { rail: number; box: Box } | null {
  const held = breaking(before, after, level).find((c) => c.scores);
  return held ? { rail: held.rail, box: held.box } : null;
}

/**
 * Where her drawn tells are born, one definition for the drawing and the sounds (`catorceSounds.ts`, GDD-BOS-04): a smoke ring on every `CATORCE_FX.ringSteps`th step of her rest
 * (her state after the step).
 */
export const ringBorn = (a: CatorceState): boolean => a.mode === 'rest' && a.age > 0 && a.age % CATORCE_FX.ringSteps === 0;

/**
 * A puff each time her run crosses a turn of her wheels, in her charge and in her phase 3 telegraph as if she ran on (the main session's reading, Proposed): the chuffs of the
 * speed of her phase. `b` is her state before the step and `a` after it. None at her age 0, where she has run nothing: the step a lost life resets her frozen phase 3 telegraph
 * to a fresh one, so every puff drawn has its chuff (GDD-BOS-04).
 */
export function puffBorn(b: CatorceState, a: CatorceState): boolean {
  const chuffing = (a.mode === 'charge' && b.mode === 'charge') || (a.mode === 'telegraph' && b.mode === 'telegraph' && catorcePhaseIndex(a.hits) === 2);
  if (!chuffing || a.age === 0) return false;
  // The distance run after age n: she does not move on the step into the charge.
  const dist = (n: number) => (n * CATORCE.speed[catorcePhaseIndex(a.hits)]) / TICK_HZ;
  return Math.floor(dist(a.age) / CATORCE_FX.chuffPx) > Math.floor(dist(a.age - 1) / CATORCE_FX.chuffPx);
}

/**
 * A puff of her defeat's steam is born (`a` her state after the step, in play): on every `steam.every`th step from the first after the hit (her age 1, 3, 5 ..., never the hit's step, age 0,
 * which the hit-stop holds). The column's first puff, at her age 1, is where her defeat's falling whistle and sigh begin (`catorceSounds.ts`).
 */
export const steamBorn = (a: CatorceState, after: Pick<RunState, 'phase'>): boolean => a.mode === 'defeated' && after.phase === 'playing' && (a.age - 1) % STEAM.every === 0;

/** A slam is an arrival while playing: the step a respawn ends resets her from a frozen charge to her phase's telegraph, which is no slam. */
export const slammed = (before: CartRun, after: CartRun): boolean => before.phase === 'playing' && before.catorce!.mode === 'charge' && (after.catorce!.mode === 'rest' || after.catorce!.mode === 'telegraph');

/** Phase 3 starts: her brake shoes drop under her rear and front wheels (a respawn that ends in her hurt, which is no start, is not while playing). */
export const phase3Started = (before: CartRun, after: CartRun): boolean =>
  before.phase === 'playing' && before.catorce!.mode === 'hurt' && after.catorce!.mode === 'telegraph' && catorcePhaseIndex(after.catorce!.hits) === 2;

/**
 * The particles after one step from `before` to `after`: each ages a step and is dropped at its life, a brake spark and a grain of grit also when
 * it is at the floor; a step that loses a life clears them all, as `stepDefeats` does. Then what the step emits, from her states: a ring on every
 * `CATORCE_FX.ringSteps`th step of her rest, a puff each time her run crosses a turn of her wheels (in her phase 3 telegraph too: "her chuffing never
 * stops", as if she still ran at her charge's speed), at her slam (a charge that ends at a stop, not in a hit) the brake sparks and the two dust
 * puffs, and, once a wheel stop is broken (`stops`, as `stepCatorceStops` has it after this step), the motes of dust from the trusses over her; her two
 * brake shoes on the step phase 3 starts (a hurt that ends in her telegraph with two hits, while playing) and a grain of grit under each home tile in
 * its warning, every `grit.every` steps of it. A shoe is born at her wheels 0 and 2 (the rear and the front) at her x. The shed's walls stop them: her arena is one screen wide (GDD-BOS-04), and a particle
 * whose middle is past a wall (x below 0 or above `BASE_WIDTH`) is dropped, so at a wall stop the dust on the wall's side is never born and a brake
 * spark that reaches the wall ends there (the main session's reading, Proposed). Her defeat's steam (the main session's reading, Proposed): while she is defeated and the run is in play a puff is born at her
 * valve on every `steam.every`th step from the first after the hit (her age 1, 3, 5 ..., never the hit's step, age 0, which the hit-stop holds), and it is gone once its bottom is above the screen's top.
 */
export function stepCatorceFx(fx: readonly CatorceFx[], before: CartRun, after: CartRun, level: CartLevel, stops: CatorceStops = stopsFresh): readonly CatorceFx[] {
  const def = level.catorce;
  if (!def || after.phase === 'respawning') return [];
  // The aged ones. A brake spark falling to the floor ends its life early; the life bounds the table's sparks whatever their speeds. A mote's life (150
  // steps, 100 px of its fall) ends it long before the floor.
  const grown = fx.map((p) => ({ ...p, age: p.age + 1 }));
  const aged = grown.filter((p) => p.age < LIFE[p.kind] && (p.kind !== 'brake' || brakeY(p, p.age) < def.floor) && (p.kind !== 'grit' || gritY(p, p.age) < def.floor) && (!FALLERS.has(p.kind) || fellY(p, p.age) < def.floor) && (p.kind !== 'steam' || catorceFxLook(p).y >= 0));
  const b = before.catorce!;
  const a = after.catorce!;
  const fresh: CatorceFx[] = [];
  if (ringBorn(a)) {
    const { x, y } = stackAt(def, a);
    fresh.push({ kind: 'ring', x, y, vx: 0, vy: -CATORCE_FX.ringRise * TICK_HZ, age: 0, dir: a.dir, i: 0 });
  }
  // Her charge, and her phase 3 telegraph as if she ran on (the main session's reading, Proposed): the chuffs of the speed of her phase.
  if (puffBorn(b, a)) {
    const { x, y } = stackAt(def, a);
    fresh.push({ kind: 'puff', x, y, vx: 0, vy: -CATORCE_FX.puffRise * TICK_HZ, age: 0, dir: a.dir, i: 0 });
  }
  // A slam (`slammed`).
  if (slammed(before, after)) {
    // Where her front wheel was as she ran in (8 px ahead of her middle the way she ran; drawn, she has turned round by then), on the floor,
    // the sparks flying on the way she ran.
    for (let i = 0; i < CATORCE_FX.brake.count; i++) {
      fresh.push({ kind: 'brake', x: a.x + b.dir * (WHEEL_X[2] - CATORCE.width / 2), y: def.floor, vx: b.dir * BRAKE_VX[i]!, vy: -BRAKE_VY[i]!, age: 0, dir: b.dir, i });
    }
    const out = CATORCE.width / 2 + CATORCE_FX.dust.gap;
    fresh.push({ kind: 'dust', x: a.x - out, y: def.floor, vx: 0, vy: 0, age: 0, dir: -1, i: 0 }, { kind: 'dust', x: a.x + out, y: def.floor, vx: 0, vy: 0, age: 0, dir: 1, i: 1 });
    // The roof's dust sifts down over her, along her box, from the tie beam's underside, each mote a little lower and falling at its own speed (the tables).
    if (stops.some(Boolean)) {
      const { x0 } = catorceBox(def, a);
      for (let i = 0; i < TRUSS.count; i++) fresh.push({ kind: 'mote', x: x0 + ((i + 0.5) * CATORCE.width) / TRUSS.count, y: TRUSS.y + TRUSS.dy[i]!, vx: TRUSS.sway[i]!, vy: TRUSS.fall[i]!, age: 0, dir: 1, i });
    }
  }
  // Phase 3 starts (`phase3Started`): her brake shoes drop under her rear and front wheels.
  if (phase3Started(before, after)) {
    const body = catorceBox(def, a);
    SHOE.wheels.forEach((w, i) => fresh.push({ kind: 'shoe', x: a.dir < 0 ? body.x1 - WHEEL_X[w] : body.x0 + WHEEL_X[w], y: def.floor, vx: 0, vy: 0, age: 0, dir: a.dir, i }));
  }
  // A home tile's warning: a grain of grit leaves its underside every `grit.every` steps of it, from the tile's left across the cycle's positions.
  def.home.forEach((tile, t) => {
    const h = a.home[t];
    if (h?.phase === 'warning' && h.steps % GRIT.every === 0) {
      const k = Math.floor((CRUMBLE.warningSteps - h.steps) / GRIT.every) % GRIT.at.length;
      fresh.push({ kind: 'grit', x: tile.col * TILE + GRIT.at[k]!, y: (tile.row + 1) * TILE, vx: 0, vy: GRIT.fall, age: 0, dir: 1, i: k });
    }
  });
  // Her defeat's sigh: a puff of white steam from her valve (over her middle stud, where her armour's plume stands: `plume.ahead` ahead of her middle the way she faces, with its table's offset mirrored when she faces left, under the studs' top by the
  // look's drop on this step), puff k of the column rising at its table's speed. Not on the hit's step (age 0: `(0 - 1) % every` is not 0) and only while the run is in play.
  if (steamBorn(a, after)) {
    const k = Math.floor((a.age - 1) / STEAM.every);
    const body = catorceBox(def, a);
    const across = CATORCE_ART.plume.ahead + STEAM.dx[k % STEAM.dx.length]!;
    fresh.push({ kind: 'steam', x: a.x + a.dir * across, y: body.y0 + CATORCE_FX.studs.y + lookOffset(catorcePose(def, a).look).dy, vx: 0, vy: -STEAM.vy[k % STEAM.vy.length]!, age: 0, dir: a.dir, i: k });
  }
  // A cart's hit (GDD-BOS-04, "Hit feedback"). The one that scores is held: its impact star is born with a life of one step, so it is there through the
  // hit-stop and gone on the next step, and the burst is born as it ages out, at its middle. A cart that broke on her and does not count breaks in halves.
  for (const c of breaking(before, after, level)) {
    if (c.scores) {
      const her = catorceBox(def, a);
      fresh.push({ kind: 'impact', x: (Math.max(c.box.x0, her.x0) + Math.min(c.box.x1, her.x1)) / 2, y: (Math.max(c.box.y0, her.y0) + Math.min(c.box.y1, her.y1)) / 2, vx: 0, vy: 0, age: 0, dir: a.dir, i: c.rail });
    } else {
      for (const i of [0, 1]) fresh.push({ kind: 'half', x: c.box.x0 + (i + 0.5) * (c.box.x1 - c.box.x0) / 2, y: c.box.y1, vx: 0, vy: c.vy, age: 0, dir: c.dir, i });
    }
  }
  // The carts' hoist (GDD-BOS-04, "The return"): a cart that was hoisting and is back, the step in play before and after (a lost life puts every cart back at once, on a step
  // that is not in play before, and is no hoist's end), sends its empty sling up through the tie beam: born where its hook hung at rest, over the cart's start.
  if (before.phase === 'playing' && after.phase === 'playing' && before.carts && after.carts) {
    level.rails?.forEach((rail, i) => {
      if (hoistPose(level, i, before.carts![i]!) && after.carts![i]!.phase === 'waiting') fresh.push({ kind: 'sling', ...slingRest(rail), vx: 0, vy: 0, age: 0, dir: rail.dir, i });
    });
  }
  // (An impact lives one step, `LIFE.impact`, so every impact in `grown` has aged out: the first test of the held cart covers it.)
  for (const hit of grown.filter((p) => p.kind === 'impact')) {
    for (let i = 0; i < BURST.planks + BURST.nails; i++) {
      fresh.push({ kind: i < BURST.planks ? 'plank' : 'nail', x: hit.x, y: hit.y, vx: BURST.vx[i]!, vy: -BURST.vy[i]!, age: 0, dir: BURST.vx[i]! < 0 ? -1 : 1, i });
    }
    const body = catorceBox(def, a);
    // The coal ring's bottom is on her drawn top at the impact's x, in the look she shows on this step: her roof's table at the whole px column from her back, and her look's drop.
    const col = Math.min(63, Math.max(0, Math.floor(a.dir < 0 ? body.x1 - hit.x : hit.x - body.x0)));
    fresh.push({ kind: 'coal', x: hit.x, y: body.y0 + CATORCE_FX.roof[col]! + lookOffset(catorcePose(def, a).look).dy, vx: 0, vy: 0, age: 0, dir: 1, i: 0 });
    // The lamp that goes out: her hits' count is the lamps out, the front one first (rear to front in `lamps`).
    const lamp = CATORCE_FX.lamps[CATORCE_FX.lamps.length - a.hits]!;
    for (let i = 0; i < SHARDS.count; i++) {
      fresh.push({ kind: 'shard', x: a.dir < 0 ? body.x1 - lamp : body.x0 + lamp, y: body.y0 + CATORCE_FX.lampY, vx: SHARDS.vx[i]!, vy: -SHARDS.vy[i]!, age: 0, dir: a.dir, i });
    }
  }
  return [...aged, ...fresh].filter((p) => {
    const { x } = catorceFxLook(p);
    return x >= 0 && x <= BASE_WIDTH;
  });
}

/**
 * The frame a particle shows and where: the middle of its cell (dust, a shoe and a grain of grit: its bottom middle), and whether it is drawn mirrored. A ring and a puff
 * rise from where they were born; a brake spark flies and falls (its frame dims after 10 steps); the dust drifts outwards on the floor. A shoe
 * drops `shoe.drop` px to the floor in `shoe.fallSteps` steps and lies; a mote falls and drifts sideways, its second frame from `truss.frame`; a grain falls.
 * The impact star stays at the middle of the overlap; the coal ring stays on her roof, a frame every `coal.frame` steps; a plank, a nail and a shard fly at
 * their speed across and fall (`fallY`); a half drops straight down. A puff of steam rises from where it was born, its frame by its age (`steam.frames`). An empty sling
 * (its look's top middle is its hook's top, `y`) goes up from where it hung at rest until its bottom is at the tie beam (`slingRise`; the scene cuts it off at the beam).
 */
export function catorceFxLook(p: CatorceFx): { look: CatorceFxLook; x: number; y: number; flip: boolean } {
  const rise = (p.vy * p.age) / TICK_HZ;
  if (p.kind === 'ring') return { look: RING[Math.min(2, Math.floor(p.age / CATORCE_FX.ringFrame))]!, x: p.x, y: p.y + rise, flip: false };
  if (p.kind === 'puff') return { look: PUFF[Math.min(2, Math.floor(p.age / CATORCE_FX.puffFrame))]!, x: p.x, y: p.y + rise, flip: false };
  if (p.kind === 'brake') return { look: p.age < CATORCE_FX.brake.dimAge ? 'brake0' : 'brake1', x: p.x + (p.vx * p.age) / TICK_HZ, y: brakeY(p, p.age), flip: p.dir < 0 };
  if (p.kind === 'shoe') return { look: 'shoe', x: p.x, y: p.y - SHOE.drop * (1 - Math.min(p.age, SHOE.fallSteps) / SHOE.fallSteps), flip: p.dir < 0 };
  if (p.kind === 'mote') return { look: p.age < TRUSS.frame ? 'mote0' : 'mote1', x: p.x + (p.vx * p.age) / TICK_HZ, y: p.y + rise, flip: false };
  if (p.kind === 'grit') return { look: 'grit', x: p.x, y: gritY(p, p.age), flip: false };
  if (p.kind === 'impact') return { look: 'star', x: p.x, y: p.y, flip: false };
  if (p.kind === 'coal') return { look: COALS[Math.min(2, Math.floor(p.age / COAL.frame))]!, x: p.x, y: p.y, flip: false };
  if (p.kind === 'steam') return { look: STEAMS[STEAM.frames.filter((from) => p.age >= from).length - 1]!, x: p.x, y: p.y + rise, flip: false };
  if (p.kind === 'sling') return { look: 'sling', x: p.x, y: slingRise(p.age, p.y), flip: false };
  // The pieces fall from where they were thrown (a half straight down): their bottom middle.
  const at = { x: p.x + (p.vx * p.age) / TICK_HZ, y: fellY(p, p.age) };
  if (p.kind === 'plank') return { look: PLANKS[p.i % 2]!, ...at, flip: false };
  if (p.kind === 'nail') return { look: 'nail', ...at, flip: false };
  if (p.kind === 'shard') return { look: 'shard', ...at, flip: false };
  // A half of a cart that rolled left is drawn mirrored, the screen's left half being the cart's front, the sheet's right one.
  if (p.kind === 'half') return { look: (p.i === 0) === (p.dir > 0) ? 'halfL' : 'halfR', ...at, flip: p.dir < 0 };
  return { look: DUST[Math.min(2, Math.floor(p.age / CATORCE_FX.dust.dustFrame))]!, x: p.x + p.dir * CATORCE_FX.dust.spread * p.age, y: p.y, flip: p.dir < 0 };
}

/** What her state alone says to draw this step. */
export interface CatorceTells {
  /** La purga's steam along the floor ahead of her in her telegraph: its box, its frame (a frame every `CATORCE_FX.purga.steps` steps) and whether it is drawn mirrored (she runs left). */
  readonly purga: { readonly box: Box; readonly frame: 0 | 1 | 2; readonly flip: boolean } | null;
  /** The sparks under her wheels, front to back as she faces left to right: each one's middle across and its bottom, its frame and whether it is mirrored. */
  readonly sparks: readonly { readonly x: number; readonly y: number; readonly frame: 0 | 1; readonly flip: boolean }[];
  /** While her armour holds: how far, in px, the white studs' overlay moves from the studs' place in her plain frame (`CATORCE_FX.studs`, mirrored for the left), across and down. */
  readonly studs: { readonly dx: number; readonly dy: number } | null;
  /** How far she rocks back, in px across (negative: left): `rock.px` the way opposite her run in the first `rock.steps` steps of a telegraph that does not start with her squash. */
  readonly rock: number;
}

/** The studs' overlay's move in `c`: her frame's own (`lookOffset`, forward is the way she faces) and her rock. */
function studsAt(def: Catorce, c: CatorceState, rocked: number): { dx: number; dy: number } {
  const off = lookOffset(catorcePose(def, c).look);
  return { dx: c.dir * off.dx + rocked, dy: off.dy };
}

/**
 * GDD-BOS-04: her tells from her state. La purga in every step of her telegraph, from her front edge `purga.w` px out, `purga.h` tall on the
 * floor. The sparks in her telegraph and her charge, one behind each wheel. The studs while armoured, moved with her frame's small moves and her rock. The
 * rock in a telegraph's first steps, but not where her slam's squash shows instead (phase 3, after a slam).
 */
export function catorceTells(def: Catorce, c: CatorceState): CatorceTells {
  const body = catorceBox(def, c);
  const { purga, rock, sparkBack, sparkSteps } = CATORCE_FX;
  const sparks = c.mode === 'telegraph' || c.mode === 'charge';
  const x0 = c.dir > 0 ? body.x1 : body.x0 - purga.w;
  const rocks = c.mode === 'telegraph' && c.age < rock.steps && !catorceSlammed(c);
  const rocked = rocks ? -c.dir * rock.px : 0;
  return {
    purga: c.mode === 'telegraph' ? { box: { x0, x1: x0 + purga.w, y0: def.floor - purga.h, y1: def.floor }, frame: FRAME3[Math.floor(c.age / purga.steps) % 3]!, flip: c.dir < 0 } : null,
    sparks: sparks ? WHEEL_X.map((w) => ({ x: body.x0 + (c.dir < 0 ? CATORCE.width - w : w) - c.dir * sparkBack, y: def.floor, frame: FRAME2[Math.floor(c.age / sparkSteps) % 2]!, flip: c.dir < 0 })) : [],
    studs: c.armoured ? studsAt(def, c, rocked) : null,
    rock: rocked,
  };
}

/**
 * The white studs overlay's box in `c`, in game px, or null when she is not armoured: where her plain frame's studs are (`CATORCE_FX.studs` in from her
 * box's left facing right, mirrored in from its right facing left, and down from its top), moved by `catorceTells`'s `studs`.
 */
export function studsBox(def: Catorce, c: CatorceState): Box | null {
  const studs = catorceTells(def, c).studs;
  if (!studs) return null;
  const body = catorceBox(def, c);
  const { w, h } = CATORCE_FX_FRAMES.studs;
  const x0 = c.dir < 0 ? body.x1 - CATORCE_FX.studs.x - w + studs.dx : body.x0 + CATORCE_FX.studs.x + studs.dx;
  const y0 = body.y0 + CATORCE_FX.studs.y + studs.dy;
  return { x0, x1: x0 + w, y0, y1: y0 + h };
}

/** Which of the two wheel stops are broken: the left one and the right one (GDD-BOS-04). */
export type CatorceStops = readonly [boolean, boolean];
/** Both whole, as at the start of a fight. */
export const stopsFresh: CatorceStops = [false, false];

/** Stop `i`'s box on the rail: `stops.w` x `stops.h` px from `stops.x[i]`, its bottom on the floor. */
const stopBox = (def: Catorce, i: 0 | 1): Box => ({ x0: STOPS.x[i], x1: STOPS.x[i] + STOPS.w, y0: def.floor - STOPS.h, y1: def.floor });

/**
 * The wheel stops after the step to `after` (the main session's reading of GDD-BOS-04, Proposed): in phase 3 (`hits` 2 or more) a stop breaks on the
 * first step her box overlaps its box (shared edges do not), and stays broken; the step shakes the shed `SHAKE.catorceStop` when she is in her charge
 * (the restart in phase 3 starts her at the right wall, her box over the right stop in her telegraph: broken at once, with no shake). They are whole
 * again when her hits fall below 2 (a new fight, a debug move to an earlier phase). Drawn only.
 */
export function stepCatorceStops(stops: CatorceStops, after: Pick<RunState, 'catorce'>, def: Catorce): { stops: CatorceStops; shake: ShakeDef | null } {
  const a = after.catorce!;
  if (catorcePhaseIndex(a.hits) < 2) return { stops: stopsFresh, shake: null };
  const box = catorceBox(def, a);
  const next: CatorceStops = [stops[0] || overlaps(box, stopBox(def, 0)), stops[1] || overlaps(box, stopBox(def, 1))];
  const broke = next[0] !== stops[0] || next[1] !== stops[1];
  return { stops: next, shake: broke && a.mode === 'charge' ? SHAKE.catorceStop : null };
}

/** The wheel stops to draw: each one's frame, whole or broken, and the middle of its cell across and its bottom (the floor). */
export const stopLooks = (stops: CatorceStops, def: Catorce): { look: CatorceFxLook; x: number; y: number }[] =>
  STOPS.x.map((x, i) => ({ look: stops[i]! ? 'stopBroken' : 'stop', x: x + STOPS.w / 2, y: def.floor }));

/** The pairs of pale sleepers that mark the two drop spots: the middle of each pair across and its bottom (the floor, on the low rail's own sleepers). */
export const dropSleeperLooks = (def: Catorce): { look: CatorceFxLook; x: number; y: number }[] => CATORCE_FX.dropSleepers.x.map((x) => ({ look: 'sleeper', x, y: def.floor }));

/**
 * The images of the shed's floor (GDD-BOS-04: "the low rail lies on it wall to wall, with a timber buffer drawn at each wall"), as `railLook` lists a level's
 * rails, `x` and `y` their top left: the rail sheet's `level` frame in every tile column of the screen, its rail ground on the floor's top, and a
 * buffer on the floor at each wall, its plate toward the shed as `railLook` draws a rail's end (the left one mirrored). Drawn only: nobody is blocked.
 */
export function shedFloorLooks(def: Catorce): { sheet: 'rail' | 'buffer'; frame: 'level' | 'buffer'; x: number; y: number; flip: boolean }[] {
  const rail = Array.from({ length: BASE_WIDTH / TILE }, (_, col) => ({ sheet: 'rail' as const, frame: 'level' as const, x: col * TILE, y: def.floor - RAIL_ART.ground, flip: false }));
  const y = def.floor - BUFFER_SIZE.h;
  return [...rail, { sheet: 'buffer', frame: 'buffer', x: 0, y, flip: true }, { sheet: 'buffer', frame: 'buffer', x: BASE_WIDTH - BUFFER_SIZE.w, y, flip: false }];
}
