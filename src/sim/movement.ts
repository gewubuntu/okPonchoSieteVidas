// GDD-MOV-01 to GDD-MOV-04 and GDD-MOV-06: Poncho's movement and tile collision. Pure logic, no Phaser (GDD-TEC-02).
// The stomp bounce (GDD-MOV-03) arrives with combat. GDD-MOV-07 and GDD-MOV-08: the glide and the wall cling and kick,
// where the level allows them. GDD-MOV-09: he runs up and down sand slopes (see `slope.ts`). GDD-MOV-10: the dive, where allowed.
// GDD-WLD-24: water, where a level has it (see `water.ts`).
import { CORRIENTE, DIVE, FORGIVENESS, GLIDE, GRAVITY, HITBOX, JUMP, RUN, STEP, TILE, WALL, WATER } from '../config/tuning';
import { EDGE, HALF_WIDTH, approach, besideWall, blocked, cornerNudge, onTop, underneath } from './box';
import { groundTop, isGround, slopeTile, stepDown, stepUp } from './slope';
import type { SlopeChar } from './tilemap';
import { enterWater, hopsOff, surfaceOver, swim } from './water';

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  facing: 1 | -1;
  /** Steps left in which a jump is still allowed after leaving the ground (GDD-MOV-03). */
  coyote: number;
  /** Steps left in which an early jump press is remembered (GDD-MOV-03). */
  jumpBuffer: number;
  jumpWasHeld: boolean;
  /** Launched by a spring and still rising: releasing jump does not cut it short (GDD-WLD-05). */
  bounced: boolean;
  /** GDD-MOV-07: gliding on the spread poncho this step. Left out means no. */
  gliding?: boolean;
  /** GDD-MOV-07: steps left in which a glide cannot start, after a stomp bounce. Left out means none. */
  glideLock?: number;
  /** GDD-MOV-07: how many steps in a row jump has been held, this one included. Left out means none. */
  jumpHeldSteps?: number;
  /** GDD-MOV-08: sliding down a wall this step. Left out means no. */
  clinging?: boolean;
  /** GDD-MOV-08: the side of the wall last touched in the air (-1 left, 1 right) and the steps left to kick off it. */
  wallSide?: -1 | 1;
  wallGrace?: number;
  /** GDD-MOV-08: steps left in which sideways control is locked after a wall kick. */
  kickLock?: number;
  /** GDD-MOV-08: the side of the wall he last kicked off (-1 left, 1 right), until he lands. Left out means none. */
  kickedSide?: -1 | 1;
  /** GDD-AUD-02: set on the step a jump (GDD-MOV-02) or a wall kick (GDD-MOV-08) takes off. Left out means neither. */
  takeoff?: 'jump' | 'kick';
  /** GDD-WLD-10: held awning rebounds in a row (0 to 3), the tier of the last one. Left out means 0. */
  awningChain?: number;
  /** GDD-WLD-10: steps left in which a jump press counts as held at the last plain awning landing, and the tier it gives. Left out means none. */
  awningLate?: number;
  awningLateTier?: number;
  /**
   * GDD-WLD-15: the speed across (px/s, signed) of the rolling cart he left, carried until he lands or a wall stops him; `vx` is then his
   * speed in the world. Left out means none.
   */
  carry?: number;
  /** GDD-WLD-19: the index in Level.lianas of the liana he hangs from. Left out means none. */
  liana?: number;
  /** GDD-ENM-06: the index in Level.jicoteas of the one he rides under water. Left out means none. */
  jicotea?: number;
  // GDD-MOV-10: the dive's fields below are never written in a level without the dive, so its records stay as they were.
  /** GDD-MOV-10: the step of the dive, 1 on the step it starts; up to DIVE.tuckSteps he hangs, after that he drops. Left out means not diving. */
  dive?: number;
  /** GDD-MOV-10: steps in the air since the take-off or the ledge, counted up to DIVE.minAirSteps. */
  airSteps?: number;
  /** GDD-MOV-10: a tap made before the DIVE.minAirSteps-th step, kept for it. */
  tapKept?: true;
  /** GDD-MOV-10: this press of jump did something else (a take-off, a kick, an early jump over dry ground): letting go is no tap. */
  pressSpent?: true;
  /** GDD-MOV-10: set on the step a dive lands, cleared on the next. */
  thud?: true;
  // GDD-WLD-24: the water's fields below are never written in a level without water.
  /** GDD-WLD-24: in the water after this step. Left out means not. */
  swimming?: true;
  /** GDD-WLD-24: a jump off the water that is still in it. Left out means none. */
  hopping?: true;
  /** GDD-WLD-24: thrown out of the water and still rising: letting go of jump does not cut it. Left out means not. */
  breached?: true;
  /**
   * GDD-WLD-24, GDD-AUD-02: what happened on this step, for the sound and the drawing; cleared on the next: at the surface, through the cloud
   * over salt water (`cloud`) or a tap's dive in the salt (`plunge`).
   */
  water?: 'splash' | 'skim' | 'out' | 'cloud' | 'plunge';
}

/** Abilities unlocked by progression (GDD-PRG-01). Left out means none. */
export interface Abilities {
  readonly glide?: boolean;
  readonly wallCling?: boolean;
  readonly dive?: boolean;
}

export interface PlayerInput {
  /** -1 to 1. Keyboard is digital, gamepad and touch stick may be analog. */
  move: number;
  jumpHeld: boolean;
  /** The claw button is down (GDD-CMB-02). A swing starts on the press. Left out means not pressed. */
  claw?: boolean;
  /** The Fuego button is down (GDD-PWR-03). A fireball is spat on the press. Left out means not pressed. */
  fuego?: boolean;
  /**
   * The left and right buttons, before they are combined into `move` (where holding both cancels out). The screen after the
   * last life counts a press of either (GDD-LIFE-05). Left out, they are read from the sign of `move`.
   */
  left?: boolean;
  right?: boolean;
}

export interface World {
  /** Is tile (tx, ty) solid? Tile (0, 0) covers x and y from 0 to 16. */
  solidTile(tx: number, ty: number): boolean;
  /** GDD-MOV-09: the slope in tile (tx, ty), if any. Left out, a world has no slopes. */
  slopeAt?(tx: number, ty: number): SlopeChar | null;
  /** GDD-WLD-25: is tile (tx, ty) part of a whole crust? Left out, a world has no crusts. */
  crustAt?(tx: number, ty: number): boolean;
  /** GDD-WLD-24: the y of the surface of the water at (x, y), or null where there is none. Left out, a world has no water. */
  waterAt?(x: number, y: number): number | null;
  /** GDD-WLD-24: how fast the water at (x, y) runs across, px/s, to the right if positive. Left out, a world has no currents. */
  currentAt?(x: number, y: number): number;
  /** GDD-WLD-24: whether an ojo de agua holds the point (x, y). Left out, a world has no ojos. */
  ojoAt?(x: number, y: number): boolean;
  /** GDD-WLD-20: whether a corriente's air rises at the point (x, y). Left out, a world has no corrientes. */
  updraftAt?(x: number, y: number): boolean;
  /**
   * GDD-WLD-24: the y of the cloud, the top of the salt water, in this column of the pool that holds (x, y), over it or under it; null where
   * that pool has no salt in that column, or where there is no water. Left out, a world has no salt.
   */
  cloudAt?(x: number, y: number): number | null;
}

/** An endless flat floor whose top is at y = floorY (a multiple of the tile size). */
export const flatWorld = (floorY: number): World => ({ solidTile: (_tx, ty) => ty >= Math.floor(floorY / TILE) });

/** How far beside his box a wall still counts as touching it (GDD-MOV-08), in px. */
const WALL_PROBE = 0.01;

export { blocked };

export function spawn(x: number, y: number): PlayerState {
  return { x, y, vx: 0, vy: 0, grounded: true, facing: 1, coyote: 0, jumpBuffer: 0, jumpWasHeld: false, bounced: false };
}

/** GDD-MOV-10: is there dry ground (a level tile or a slope, no crust, no water over it) less than DIVE.dryPx under feet at (x, y), under any part of his box? */
export function overDryGround(world: World, x: number, y: number): boolean {
  for (let ty = Math.floor(y / TILE); ty * TILE < y + DIVE.dryPx; ty++) {
    // A slope counts as its whole tile: at most 16 px early, on the side of the early jump.
    for (let tx = Math.floor((x - HALF_WIDTH) / TILE); tx <= Math.floor((x + HALF_WIDTH - EDGE) / TILE); tx++) {
      if (isGround(world, tx, ty) && world.crustAt?.(tx, ty) !== true) return true;
    }
    // What lies deeper is under water.
    if ((world.waterAt?.(x, (ty + 0.5) * TILE) ?? null) !== null) return false;
  }
  return false;
}

/** GDD-MOV-10: Poncho without his dive and his kept tap, for what ends them outside `step`; himself when he has neither. */
export function endDive(p: PlayerState): PlayerState {
  if (p.dive === undefined && p.tapKept === undefined) return p;
  const out: PlayerState = { ...p };
  delete out.dive;
  delete out.tapKept;
  return out;
}

/**
 * Advances one fixed step. Returns a new state and never mutates its input. `runSpeed` is the top running speed in px/s: RUN.maxSpeed, or
 * FANTASMA.runSpeed while the Chile Fantasma runs (GDD-PWR-04); above it with the stick held he slows back at the acceleration's rate.
 */
export function step(prev: PlayerState, input: PlayerInput, world: World, abilities: Abilities = {}, runSpeed: number = RUN.maxSpeed): PlayerState {
  const s: PlayerState = { ...prev };
  // GDD-WLD-15: a carried speed ends with any landing, also one this step does not see (a moving block's top, an awning).
  if (prev.grounded) delete s.carry;
  // GDD-MOV-08: so does the side he kicked off (a moving platform, a moving block, a cart's floor, an awning he settles on).
  if (prev.grounded) delete s.kickedSide;
  // GDD-MOV-10: and a dive, or a tap kept for one.
  if (prev.grounded) delete s.dive;
  if (prev.grounded) delete s.tapKept;
  delete s.takeoff;
  delete s.thud;
  delete s.water;
  const vx0 = prev.vx;
  const move = Math.max(-1, Math.min(1, input.move));

  // GDD-MOV-08: a wall right beside him, checked where he starts the step. On the ground it changes nothing: a jump there is a
  // normal jump, and standing ends a slide. Running into a wall snaps him flush against it
  // (GDD-MOV-06), so his box moved a hair that way overlaps a tile only while he touches it.
  const touching: -1 | 0 | 1 = blocked(world, prev.x - WALL_PROBE, prev.y) ? -1 : blocked(world, prev.x + WALL_PROBE, prev.y) ? 1 : 0;
  if (touching !== 0) {
    s.wallSide = touching;
    s.wallGrace = WALL.graceSteps;
  }
  s.kickLock = Math.max(0, (prev.kickLock ?? 0) - 1);

  // GDD-MOV-03: forgiveness windows. A jump press is an edge: holding the button never rejumps (GDD-MOV-02).
  const pressed = input.jumpHeld && !prev.jumpWasHeld;
  if (s.grounded) s.coyote = FORGIVENESS.coyoteSteps;
  s.jumpBuffer = pressed ? FORGIVENESS.bufferSteps : Math.max(0, s.jumpBuffer - 1);
  // How long jump has been held, counted only from a press this simulation saw: a button marked as already held (after a respawn, or
  // pressed while paused, GDD-UI-02) neither glides (GDD-MOV-07) nor taps (GDD-MOV-10) until it is pressed again.
  const heldFor = prev.jumpHeldSteps ?? 0;
  s.jumpHeldSteps = input.jumpHeld && (pressed || heldFor > 0) ? heldFor + 1 : 0;
  // GDD-MOV-10: this step let go of a press short enough to be a tap, in the air or in salt water (GDD-WLD-24).
  const letGo = abilities.dive === true && !input.jumpHeld && heldFor >= 1 && heldFor <= DIVE.tapSteps;

  // GDD-WLD-24: in the water he swims, but for the hop: a press with his hat dry is an ordinary jump, on the buffer and the coyote time.
  const surface = surfaceOver(prev, world);
  if (surface !== null) {
    if (!hopsOff(prev, pressed, surface)) return swim(s, input, world, surface, letGo);
    s.coyote = 1;
    s.hopping = true;
    delete s.swimming;
  }

  // GDD-MOV-10: the tap, the start of the dive and the way out of it.
  if (abilities.dive === true) {
    s.airSteps = prev.grounded ? 0 : Math.min(DIVE.minAirSteps, (prev.airSteps ?? 0) + 1);
    if (pressed) delete s.pressSpent;
    // A press let go in the air is a tap, unless it did something else, a dive is on already, or a spring's launch is still rising.
    // `prev.grounded` counts too: the step he walks off a ledge starts on the ground.
    if (letGo && prev.pressSpent !== true && prev.dive === undefined && !prev.bounced && !prev.grounded) s.tapKept = true;
    if (s.tapKept === true && s.airSteps >= DIVE.minAirSteps) {
      s.dive = 1;
      delete s.tapKept;
      delete s.carry;
      s.kickLock = 0;
      // The tap's own press is forgotten, so it can neither jump on landing nor time a spring's launch. Nor can it take off: the coyote
      // time (6 steps, as DIVE.minAirSteps) has run out by the step a dive can start (L-025).
      s.jumpBuffer = 0;
    } else if (s.dive !== undefined) {
      s.dive += 1;
    }
    // Jump held past the glide's start opens the poncho: the rest of the step is a normal fall, which glides.
    if (abilities.glide === true && s.jumpHeldSteps > GLIDE.holdSteps) delete s.dive;
  }

  // GDD-MOV-01: horizontal movement. Locked for a moment after a wall kick (GDD-MOV-08).
  if (s.dive !== undefined) {
    // GDD-MOV-10: whatever carried or locked him, his speed across comes down to what he steers.
    s.vx = approach(s.vx, move * DIVE.steer, (s.dive <= DIVE.tuckSteps ? DIVE.tuckBrake : RUN.airAccel) * STEP);
    if (move !== 0) s.facing = move > 0 ? 1 : -1;
  } else if ((prev.kickLock ?? 0) > 0) {
    // keep the kick's speed
  } else if (s.carry !== undefined) {
    // GDD-WLD-15: in the air from a rolling cart, no input and forward input both hold the carried speed, and holding against the roll
    // slows him by up to RUN.maxSpeed (also while the Chile Fantasma runs), always at the air acceleration.
    const roll = Math.sign(s.carry);
    s.vx = approach(s.vx, move * roll < 0 ? s.carry - roll * RUN.maxSpeed : s.carry, RUN.airAccel * STEP);
    if (move !== 0) s.facing = move > 0 ? 1 : -1;
  } else if (move === 0) {
    s.vx = approach(s.vx, 0, (s.grounded ? RUN.groundDecel : RUN.airDecel) * STEP);
  } else {
    const turning = s.vx !== 0 && Math.sign(s.vx) !== Math.sign(move);
    const accel = s.grounded ? (turning ? RUN.turnAccel : RUN.groundAccel) : RUN.airAccel;
    s.vx = approach(s.vx, move * runSpeed, accel * STEP);
    s.facing = move > 0 ? 1 : -1;
  }

  // GDD-MOV-02: takeoff
  if (s.jumpBuffer > 0 && s.coyote > 0) {
    s.vy = -JUMP.velocity;
    s.jumpBuffer = 0;
    s.coyote = 0;
    s.grounded = false;
    s.takeoff = 'jump';
  } else if (pressed && abilities.wallCling === true && !s.bounced && (s.wallGrace ?? 0) > 0 && s.wallSide !== undefined && s.wallSide !== s.kickedSide) {
    // GDD-MOV-08: a jump press in the air beside a wall, or just after leaving it, kicks away from it (on the ground the
    // press is a normal jump, above). Not while rising from a spring: that launch is fixed once it starts (GDD-WLD-05; user,
    // 2026-10-23). Only a press the
    // simulation saw counts, so a jump held through a respawn or a pause (GDD-UI-02) does not kick. One kick for each side:
    // not off a wall on the side he last kicked off until he lands. A grace always comes with its side, so `wallSide !== undefined`
    // decides nothing: it is kept to narrow the type for the lines below.
    const away = s.wallSide === -1 ? 1 : -1;
    s.vx = away * WALL.kickX;
    s.vy = -WALL.kickY;
    s.facing = away;
    s.kickLock = WALL.lockSteps;
    s.takeoff = 'kick';
    // A kick off the other side frees the first. One kick for each side also covers a second press on the way out (L-025).
    s.kickedSide = s.wallSide;
  }
  // GDD-WLD-24: a jump or a kick ends the breach: it is cut as any jump.
  if (s.takeoff !== undefined) delete s.breached;

  // GDD-MOV-10: a take-off or a kick wins over a dive and a kept tap. Such a press, and an early jump over dry ground, is no tap.
  if (abilities.dive === true) {
    if (s.takeoff !== undefined) {
      delete s.dive;
      delete s.tapKept;
      s.airSteps = 0;
      s.pressSpent = true;
    } else if (pressed && s.vy > 0 && overDryGround(world, s.x, s.y)) {
      s.pressSpent = true;
    }
  }

  // GDD-MOV-02: variable jump height, cut once on release while rising. GDD-WLD-24: the rise out of the water is not cut.
  if (prev.jumpWasHeld && !input.jumpHeld && s.vy < 0 && !prev.bounced && !prev.breached) s.vy *= JUMP.cutMultiplier;

  // GDD-MOV-04: gravity, then terminal velocity, then move. Movement uses the average of the old and new
  // velocity (exact for constant acceleration), so jump height does not depend on the step rate.
  const vy0 = s.vy;
  if (s.dive !== undefined) {
    // GDD-MOV-10: no gravity: he hangs in the tuck, then drops.
    s.vy = s.dive <= DIVE.tuckSteps ? 0 : DIVE.speed;
  } else {
    let g = vy0 < 0 ? GRAVITY.rising : GRAVITY.falling;
    if (Math.abs(vy0) < GRAVITY.hangSpeed) g *= GRAVITY.hangMultiplier;
    s.vy = Math.min(vy0 + g * STEP, GRAVITY.terminalVelocity);
  }
  if (s.vy >= 0) {
    s.bounced = false;
    delete s.breached;
  }

  // GDD-MOV-07: holding jump while falling glides: the fall is capped, sideways movement is as in any fall. It cannot start
  // until jump has been held longer than the jump buffer, nor until the lock after a stomp bounce has run out.
  // GDD-WLD-20: the middle of his body box in a corriente. In a level with any, the poncho, once open, stays open while he rises.
  s.glideLock = Math.max(0, (prev.glideLock ?? 0) - 1);
  // GDD-MOV-08: pressing toward a wall while falling slides down it slowly. The cling wins over the glide, and there is none in a dive
  // (GDD-MOV-10). With no wall beside him `touching` is 0, so `move * touching > 0` needs no check of its own (L-025).
  s.clinging = abilities.wallCling === true && s.dive === undefined && move * touching > 0 && s.vy > 0;
  if (s.clinging) s.vy = Math.min(s.vy, WALL.slideSpeed);
  const aloft = world.updraftAt?.(s.x, s.y - HITBOX.height / 2) === true;
  s.gliding = abilities.glide === true && !s.clinging && s.jumpHeldSteps > GLIDE.holdSteps && s.glideLock === 0 && (s.vy > 0 || (world.updraftAt !== undefined && prev.gliding === true));
  if (s.gliding) s.vy = aloft ? approach(Math.min(vy0, GLIDE.fallSpeed), -CORRIENTE.lift, CORRIENTE.accel * STEP) : Math.min(s.vy, GLIDE.fallSpeed);

  // GDD-MOV-06: move one axis at a time and snap to the tile edge that was hit. The fastest speed is the dive's 480 px/s
  // (GDD-MOV-10), 8 px per step and less than a 16 px tile, so the box can never jump over a tile (a test guards this against
  // the tuning values).
  const dx = ((vx0 + s.vx) / 2) * STEP;
  // GDD-MOV-10: a dive moves at its speed for the whole step, not the average with the step before.
  const dy = (s.dive === undefined ? (vy0 + s.vy) / 2 : s.vy) * STEP;

  // GDD-MOV-09: on the ground at the start of the step and not taking off.
  const standing = s.grounded;
  const fromX = s.x;
  const fromY = s.y;

  s.x += dx;
  // GDD-MOV-09: feet the sideways move put into the ground step up onto it by up to SLOPE.stepPx: on the ground always, in the air only
  // out of a level tile (the tile at a slope's top), never while they are in a slope tile, so a jump from a slope rises as from flat
  // ground. A higher rise is a wall: a slope's high side stops the middle of his feet.
  let lifted = false;
  const up = stepUp(world, s.x, s.y);
  if (up === 'wall') {
    s.x = fromX;
    s.vx = 0;
    delete s.carry; // GDD-WLD-15: a wall ends a carried speed, and he drops down its face
  } else if (up !== null && (standing || slopeTile(world, s.x, s.y) === null)) {
    s.y = up;
    lifted = true;
  }
  if (blocked(world, s.x, s.y)) {
    if (lifted) {
      // GDD-MOV-09: a step up that puts his box into a tile (his head under a ceiling over a slope) is not taken: he stays where he was.
      s.x = fromX;
      s.y = fromY;
    } else {
      s.x = besideWall(s.x, dx);
    }
    s.vx = 0;
    delete s.carry; // GDD-WLD-15: a wall ends a carried speed, and he drops down its face
  }

  s.y += dy;
  let landed = false;
  if (blocked(world, s.x, s.y)) {
    if (dy > 0) {
      s.y = onTop(s.y); // stand on top of the tile
      landed = true;
      s.vy = 0;
    } else {
      const nudge = cornerNudge(world, s.x, s.y, s.breached ? WATER.cornerPx : FORGIVENESS.cornerPx);
      if (nudge !== 0) {
        s.x += nudge; // GDD-MOV-03: slide around the corner and keep rising
      } else {
        s.y = underneath(s.y); // bump the underside
        s.vy = 0;
      }
    }
  }
  // GDD-MOV-09: feet that end the move inside the ground (below a slope's surface) are put on its top: he lands.
  const top = groundTop(world, s.x, s.y);
  if (top !== null) {
    s.y = top;
    s.vy = 0;
    landed = true;
  }
  // GDD-MOV-09: standing at the start of the step, feet that left the ground by up to SLOPE.stepPx are put back on it, so he runs down a
  // slope and over its ends on the ground.
  if (!landed && standing) {
    const down = stepDown(world, s.x, s.y);
    if (down !== null) {
      s.y = down;
      s.vy = 0;
      landed = true;
    }
  }

  s.grounded = landed;
  if (landed) {
    s.gliding = false; // GDD-MOV-07: standing (or landing) ends a glide
    s.clinging = false; // GDD-MOV-08: and a wall slide
    delete s.carry; // GDD-WLD-15: and a carried speed
    delete s.kickedSide; // GDD-MOV-08: and frees the side he kicked off (a spring's tile too: it launches him on this step)
    if (s.dive !== undefined) s.thud = true; // GDD-MOV-10: a dive ends on its feet
    delete s.dive;
    delete s.tapKept;
    delete s.breached; // GDD-WLD-24: and a breach
  }
  s.wallGrace = Math.max(0, (s.wallGrace ?? 0) - 1);
  if (!landed) s.coyote = Math.max(0, s.coyote - 1);

  s.jumpWasHeld = input.jumpHeld;
  enterWater(s, world);
  return s;
}
