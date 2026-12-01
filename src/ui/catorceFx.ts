// GDD-BOS-04: La Catorce's tells, drawn only (the simulation reads none of them): the smoke rings of her rest, the puffs of her chuffing, the brake
// sparks and floor dust of her slam, and, from her state alone, la purga's steam, the sparks under her wheels, her rock back and her white studs.
// Pure, no Phaser, like `defeatFx.ts`: the scene draws what this says.
import { BASE_WIDTH, CATORCE, CATORCE_FX, TICK_HZ } from '../config/tuning';
import { catorceBox, catorcePhaseIndex, type Catorce, type CatorceState } from '../sim/catorce';
import type { Box } from '../sim/enemy';
import type { Level, RunState } from '../sim/run';
import { catorcePose, catorceSlammed } from './catorcePose';
import { CATORCE_FX_FRAMES, lookOffset, type CatorceFxLook } from './catorceLooks';

export type CatorceFxKind = 'ring' | 'puff' | 'brake' | 'dust';

/** One particle. */
export interface CatorceFx {
  readonly kind: CatorceFxKind;
  /** Where it was born: its middle (dust: its bottom middle). */
  readonly x: number;
  readonly y: number;
  /** Its speed in px/s. */
  readonly vx: number;
  readonly vy: number;
  /** Steps since it was born (0 on the step it is born). */
  readonly age: number;
  /** The way it faces, or flies, or drifts. */
  readonly dir: 1 | -1;
  /** Its index in its burst. */
  readonly i: number;
}

/** The brake sparks' launch speeds, px/s: across the way she ran and up, one pair per spark. A table, not chance: a run comes out the same. */
const BRAKE_VX = [60, 90, 120, 150, 75, 135, 45, 165, 105, 130] as const;
const BRAKE_VY = [150, 120, 90, 60, 135, 105, 180, 75, 165, 95] as const;
/** The frames a ring, a puff and a dust puff go through as they age: every 20, 10 and 8 steps. */
const RING = ['ring0', 'ring1', 'ring2'] as const;
const PUFF = ['puff0', 'puff1', 'puff2'] as const;
const DUST = ['dust0', 'dust1', 'dust2'] as const;
const FRAME3 = [0, 1, 2] as const;
const FRAME2 = [0, 1] as const;
/** Her three wheels' middles (box px from the left, facing right): `WHEELS` of `scripts/art/catorce.mjs`, half. */
const WHEEL_X = [15, 27.5, 40] as const;
/** How many steps each kind lives. */
const LIFE: Record<CatorceFxKind, number> = { ring: CATORCE_FX.ringLife, puff: CATORCE_FX.puffLife, brake: CATORCE_FX.brake.life, dust: CATORCE_FX.dust.life };

/** Her stack's top in `c`: where her smoke leaves (`CATORCE_FX.stack`, the drawing's). */
export const stackAt = (def: Catorce, c: CatorceState): { x: number; y: number } => ({ x: c.x + (c.dir < 0 ? -1 : 1) * CATORCE_FX.stack.ahead, y: catorceBox(def, c).y0 + CATORCE_FX.stack.top });

/** A brake spark's height after `age` steps: launched up at `vy` px/s from `y0` under gravity (whole steps, so the sums stay exact). */
const brakeY = (p: CatorceFx, age: number): number => p.y + (p.vy * age) / TICK_HZ + (CATORCE_FX.brake.gravity * age * age) / (2 * TICK_HZ * TICK_HZ);

/**
 * The particles after one step from `before` to `after`: each ages a step and is dropped at its life, a brake spark also when it is back at the
 * floor; a step that loses a life clears them all, as `stepDefeats` does. Then what the step emits, from her states: a ring on every
 * `CATORCE_FX.ringSteps`th step of her rest, a puff each time her run crosses a turn of her wheels, and at her slam (a charge that ends at a stop,
 * not in a hit) the brake sparks and the two dust puffs. The shed's walls stop them: her arena is one screen wide (GDD-BOS-04), and a particle
 * whose middle is past a wall (x below 0 or above `BASE_WIDTH`) is dropped, so at a wall stop the dust on the wall's side is never born and a brake
 * spark that reaches the wall ends there (the main session's reading, Proposed).
 */
export function stepCatorceFx(fx: readonly CatorceFx[], before: Pick<RunState, 'catorce' | 'phase'>, after: Pick<RunState, 'catorce' | 'phase'>, level: Pick<Level, 'catorce'>): readonly CatorceFx[] {
  const def = level.catorce;
  if (!def || after.phase === 'respawning') return [];
  // The aged ones. A brake spark falling to the floor ends its life early; the life bounds the table's sparks whatever their speeds.
  const aged = fx.map((p) => ({ ...p, age: p.age + 1 })).filter((p) => p.age < LIFE[p.kind] && (p.kind !== 'brake' || brakeY(p, p.age) < def.floor));
  const b = before.catorce!;
  const a = after.catorce!;
  const fresh: CatorceFx[] = [];
  if (a.mode === 'rest' && a.age > 0 && a.age % CATORCE_FX.ringSteps === 0) {
    const { x, y } = stackAt(def, a);
    fresh.push({ kind: 'ring', x, y, vx: 0, vy: -CATORCE_FX.ringRise * TICK_HZ, age: 0, dir: a.dir, i: 0 });
  }
  if (a.mode === 'charge' && b.mode === 'charge') {
    // The distance run after charge age n: she does not move on the step into the charge.
    const dist = (n: number) => (n * CATORCE.speed[catorcePhaseIndex(a.hits)]) / TICK_HZ;
    if (Math.floor(dist(a.age) / CATORCE_FX.chuffPx) > Math.floor(dist(a.age - 1) / CATORCE_FX.chuffPx)) {
      const { x, y } = stackAt(def, a);
      fresh.push({ kind: 'puff', x, y, vx: 0, vy: -CATORCE_FX.puffRise * TICK_HZ, age: 0, dir: a.dir, i: 0 });
    }
  }
  // A slam is an arrival while playing: the step a respawn ends resets her from a frozen charge to her phase's telegraph, which is no slam.
  if (before.phase === 'playing' && b.mode === 'charge' && (a.mode === 'rest' || a.mode === 'telegraph')) {
    // Her front wheel (the way she ran, 8 px from her middle) on the floor, the sparks flying on the way she ran.
    for (let i = 0; i < CATORCE_FX.brake.count; i++) {
      fresh.push({ kind: 'brake', x: a.x + b.dir * (WHEEL_X[2] - CATORCE.width / 2), y: def.floor, vx: b.dir * BRAKE_VX[i]!, vy: -BRAKE_VY[i]!, age: 0, dir: b.dir, i });
    }
    const out = CATORCE.width / 2 + CATORCE_FX.dust.gap;
    fresh.push({ kind: 'dust', x: a.x - out, y: def.floor, vx: 0, vy: 0, age: 0, dir: -1, i: 0 }, { kind: 'dust', x: a.x + out, y: def.floor, vx: 0, vy: 0, age: 0, dir: 1, i: 1 });
  }
  return [...aged, ...fresh].filter((p) => {
    const { x } = catorceFxLook(p);
    return x >= 0 && x <= BASE_WIDTH;
  });
}

/**
 * The frame a particle shows and where: the middle of its cell (dust: its bottom middle), and whether it is drawn mirrored. A ring and a puff
 * rise from where they were born; a brake spark flies and falls (its frame dims after 10 steps); the dust drifts outwards on the floor.
 */
export function catorceFxLook(p: CatorceFx): { look: CatorceFxLook; x: number; y: number; flip: boolean } {
  const rise = (p.vy * p.age) / TICK_HZ;
  if (p.kind === 'ring') return { look: RING[Math.min(2, Math.floor(p.age / 20))]!, x: p.x, y: p.y + rise, flip: false };
  if (p.kind === 'puff') return { look: PUFF[Math.min(2, Math.floor(p.age / 10))]!, x: p.x, y: p.y + rise, flip: false };
  if (p.kind === 'brake') return { look: p.age < 10 ? 'brake0' : 'brake1', x: p.x + (p.vx * p.age) / TICK_HZ, y: brakeY(p, p.age), flip: p.dir < 0 };
  return { look: DUST[Math.min(2, Math.floor(p.age / 8))]!, x: p.x + p.dir * CATORCE_FX.dust.spread * p.age, y: p.y, flip: p.dir < 0 };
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
