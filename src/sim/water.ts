// GDD-WLD-24: the cenote's water: the pools, swimming in them, the way in and out, the hop, the currents, the ojos de agua and the salt under
// the cloud. Pure logic, no Phaser (GDD-TEC-02).
import { DIVE, GLIDE, GRAVITY, HITBOX, STEP, TILE, WATER } from '../config/tuning';
import { EDGE, approach, besideWall, blocked, cornerNudge, onTop, underneath } from './box';
import type { PlayerInput, PlayerState, World } from './movement';
import type { TileGrid } from './tilemap';

/** A pool: a rectangle of whole tiles, every bound included; its surface is the top edge of row0. Solid tiles may stand in it (a flooded gallery is rock and water of one rectangle). */
export interface Pool {
  readonly col0: number;
  readonly col1: number;
  readonly row0: number;
  readonly row1: number;
}

/** GDD-WLD-24: a current: a rectangle of whole tiles in a pool, every bound included, whose water runs across at `speed` px/s, to the right if positive. */
export interface Current {
  readonly col0: number;
  readonly col1: number;
  readonly row0: number;
  readonly row1: number;
  readonly speed: number;
}

/** From his feet up to the middle of his body box, whose place says whether he is in the water. */
const HALF_HEIGHT = HITBOX.height / 2;

/** Whether the point (x, y) is in the rectangle of tiles `r`: its left and top edges are, its right and bottom edges are not. */
const holds = (r: Pool, x: number, y: number): boolean => x >= r.col0 * TILE && x < (r.col1 + 1) * TILE && y >= r.row0 * TILE && y < (r.row1 + 1) * TILE;

/**
 * The level's tiles plus the water of its pools and, in a level with currents, how fast it runs, with ojos de agua, where they are and, with
 * salt, where the cloud over it lies.
 */
export function withPools(world: TileGrid, pools: readonly Pool[], currents: readonly Current[] = [], ojos: readonly Pool[] = [], salts: readonly Pool[] = []): TileGrid {
  if (pools.length === 0) return world;
  const poolAt = (x: number, y: number) => pools.find((p) => holds(p, x, y));
  // The cloud is the top edge of the salt in this column of the pool at (x, y), wherever in that pool y is.
  const cloudAt = (x: number, y: number) => {
    const at = poolAt(x, y);
    const salt = at && salts.find((r) => holds(r, x, r.row0 * TILE) && holds(at, x, r.row0 * TILE));
    return salt ? salt.row0 * TILE : null;
  };
  return {
    ...world,
    waterAt: (x, y) => {
      const at = poolAt(x, y);
      return at ? at.row0 * TILE : null;
    },
    ...(currents.length > 0 ? { currentAt: (x: number, y: number) => currents.find((c) => holds(c, x, y))?.speed ?? 0 } : {}),
    ...(ojos.length > 0 ? { ojoAt: (x: number, y: number) => ojos.some((o) => holds(o, x, y)) } : {}),
    ...(salts.length > 0 ? { cloudAt } : {}),
  };
}

/**
 * The y of the surface over him if he is in the water at the start of a step, else null: the middle of his box is under it, or he is
 * swimming with it on the surface (floating). Somebody standing on a floor a tile under the surface has it on the surface and is not in it;
 * during a hop the water does nothing to him.
 */
export function surfaceOver(p: PlayerState, world: World): number | null {
  if (p.hopping) return null;
  return world.waterAt?.(p.x, p.y - HALF_HEIGHT - (p.swimming ? 0 : EDGE)) ?? null;
}

/** Whether he rests on the cloud over the salt: swimming, still up and down, the middle of his box on it. */
export const onCloud = (p: PlayerState, world: World): boolean => p.swimming === true && p.vy === 0 && world.cloudAt?.(p.x, p.y - HALF_HEIGHT) === p.y - HALF_HEIGHT;

/** Whether a press in the water is a jump: his hat is dry and he moves up or down no faster than he floats. */
export function hopsOff(p: PlayerState, pressed: boolean, surface: number): boolean {
  return pressed && p.y - HITBOX.height <= surface && Math.abs(p.vy) <= WATER.floatSpeed;
}

/**
 * What the water ends (GDD-WLD-24): everything of the ground, the wall and the air. A press that was on in the water is no tap (GDD-MOV-10).
 * A hop needs no line here: `enterWater` ends one before it calls this, and `swim` never runs during one (`surfaceOver`).
 */
export function wet(s: PlayerState): void {
  s.grounded = false;
  s.coyote = 0;
  s.jumpBuffer = 0;
  s.bounced = false;
  s.gliding = false;
  s.clinging = false;
  s.wallGrace = 0;
  s.kickLock = 0;
  s.pressSpent = true;
  delete s.dive;
  delete s.tapKept;
  delete s.carry;
  delete s.kickedSide;
  delete s.breached;
  delete s.airSteps;
}

/**
 * His move across in the water: he steers at WATER.run, on top of a current's `flow` px/s, and a wall stops him. Changes `s`, a step's own
 * copy. Shared by the swim and the ride on a Jicotea (GDD-ENM-06), which no current carries.
 */
export function swimAcross(s: PlayerState, input: PlayerInput, world: World, flow = 0): void {
  const vx0 = s.vx;
  const move = Math.max(-1, Math.min(1, input.move));
  s.vx = approach(vx0, move * WATER.run + flow, WATER.runAccel * STEP);
  if (move !== 0) s.facing = move > 0 ? 1 : -1;
  const dx = ((vx0 + s.vx) / 2) * STEP;
  s.x += dx;
  if (blocked(world, s.x, s.y)) {
    s.x = besideWall(s.x, dx);
    s.vx = 0;
  }
}

/**
 * A step in the water, under `surface`. `s` is the step's own copy, with the last step's place and speed and this step's `jumpHeldSteps`
 * already counted: the poncho is open for a press the game saw. `letGo` says this step let go of a press short enough to be a tap, which in
 * the salt dives again.
 */
export function swim(s: PlayerState, input: PlayerInput, world: World, surface: number, letGo = false): PlayerState {
  // He is in the salt while the middle of his box is under the cloud, where it is at the step's start.
  const from = s.y - HALF_HEIGHT;
  const cloud = world.cloudAt?.(s.x, from) ?? null;
  const salt = cloud !== null && from > cloud;
  // In the salt the button is the air's: held no longer than a jump is buffered he is still shut, and a tap dives at once, with no tuck.
  const open = (s.jumpHeldSteps ?? 0) > (salt ? GLIDE.holdSteps : 0);
  const again = salt && letGo;
  const vy0 = again ? DIVE.speed : s.vy;
  const drag = salt ? WATER.saltDrag : WATER.drag;
  // The current he is in at the step's start, before anything moves, and the speed a shut poncho makes for: down, or up in an ojo de agua
  // and in the salt.
  const flow = world.currentAt?.(s.x, from) ?? 0;
  const sink = salt ? -WATER.saltRise : world.ojoAt?.(s.x, from) ? WATER.sink - WATER.ojo : WATER.sink;
  wet(s);
  swimAcross(s, input, world, flow);

  // Open, a speed past the cap is kept: out of the salt the fresh water neither pushes him further nor slows him.
  let vy = open
    ? Math.min(vy0, Math.max(vy0 - ((salt ? WATER.saltLift : WATER.lift) + (vy0 > 0 ? drag : 0)) * STEP, -(salt ? WATER.saltCap : WATER.riseCap)))
    : approach(vy0, sink, (vy0 > Math.max(sink, 0) ? drag : WATER.sinkAccel) * STEP);
  let y = s.y + ((vy0 + vy) / 2) * STEP;
  // The cloud: it holds him, slow enough, coming down onto it and, shut, coming up under it; else he goes through.
  if (cloud !== null) {
    const to = y - HALF_HEIGHT;
    if (salt ? to <= cloud : to > cloud) {
      if (Math.abs(vy) <= WATER.cloudSpeed && !(salt && open)) {
        y = cloud + HALF_HEIGHT;
        vy = 0;
      } else s.water = 'cloud';
    }
  }
  // The step is split at the surface, water under it and air over it, so the way out mirrors the way in.
  if (y - HALF_HEIGHT < surface) {
    const middle = s.y - HALF_HEIGHT;
    const inWater = (middle - surface) / (middle - (y - HALF_HEIGHT));
    const at = vy0 + (vy - vy0) * inWater;
    if (at > -WATER.floatSpeed) {
      // Too slow to leave: he stays at the surface.
      y = surface + HALF_HEIGHT;
      vy = 0;
    } else {
      const rest = (1 - inWater) * STEP;
      vy = at + GRAVITY.rising * rest;
      y = surface + HALF_HEIGHT + ((at + vy) / 2) * rest;
    }
  }

  const down = y > s.y;
  s.y = y;
  if (blocked(world, s.x, s.y)) {
    if (down) {
      s.y = onTop(s.y);
      vy = 0;
    } else {
      const nudge = cornerNudge(world, s.x, s.y, WATER.cornerPx);
      if (nudge !== 0) {
        s.x += nudge;
      } else {
        s.y = underneath(s.y);
        vy = 0;
      }
    }
  }
  s.vy = vy;
  if (again) s.water = 'plunge';

  const middle = s.y - HALF_HEIGHT;
  if (middle < surface) {
    delete s.swimming;
    s.water = 'out';
    // Thrown out he can tap at once (GDD-MOV-10).
    s.airSteps = DIVE.minAirSteps;
    if (s.vy < 0) s.breached = true;
  } else if (middle === surface && blocked(world, s.x, s.y + 1)) {
    // A floor a tile under the surface: he stands on it, out of the water.
    s.grounded = true;
    delete s.swimming;
  } else {
    s.swimming = true;
  }
  s.jumpWasHeld = input.jumpHeld;
  return s;
}

/**
 * The end of a step out of the water: has the middle of his box gone under a surface? Changes `s`, the step's own copy. His speed stays: the
 * water slows him from the next step on. A hop that is still rising goes on; one that is not is over, out of the water or back in it.
 */
export function enterWater(s: PlayerState, world: World): void {
  const surface = world.waterAt?.(s.x, s.y - HALF_HEIGHT - EDGE) ?? null;
  if (s.hopping) {
    if (surface !== null && s.vy < 0) return;
    delete s.hopping;
  }
  if (surface === null) return;
  s.water = s.vy > WATER.splashSpeed ? 'splash' : 'skim';
  wet(s);
  s.swimming = true;
}
