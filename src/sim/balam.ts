// GDD-BOS-05: Balam, World 4's boss: the temple's stone jaguar, who cannot let go. He leaps at whatever Poncho holds on to, and for a while his
// own claws are stuck there; only then, and only from above, a stomp hurts him. He is stone: no wall and no liana holds him for long, and he
// comes down to the floor, his claws still in it, as low as he prowls: a jump from the floor lands on him there. His arena is state of the fight: its pillars, its lianas, its vent and its air, which
// `balamWorld`, `balamAir` and `pinLianas` give to the run. Pure logic, no Phaser (GDD-TEC-02).
import { BALAM, GLIDE, HITBOX, LIANA, STEP, TILE } from '../config/tuning';
import { ponchoBox } from './boss';
import type { Corriente } from './corriente';
import { overlaps, stompBounce, type Box } from './enemy';
import { gripAt, type Liana, type LianaState } from './liana';
import type { PlayerState } from './movement';
import type { TileGrid } from './tilemap';

/** A rectangle of whole tiles, every bound included. */
export interface Block {
  readonly col0: number;
  readonly col1: number;
  readonly row0: number;
  readonly row1: number;
}

/** His arena, whose lianas are the level's. */
export interface Balam {
  /** His plinth: where he sits before each phase. */
  readonly x: number;
  /** The y of the floor's top. */
  readonly floor: number;
  /** The side walls' faces. */
  readonly walls: readonly [number, number];
  /** The pillars that hang from the lintels, until his first hit brings them down. */
  readonly pillars: readonly Block[];
  /** The slab in the middle of the floor, which breaks at his second hit, and the air that rises from there. */
  readonly slab: Block;
  readonly breath: Corriente;
  /** The air his roar lifts in phase 1. */
  readonly roar: Corriente;
  /** The xs of the stones his roar shakes down. */
  readonly stones: readonly number[];
}

/** What Poncho holds on to: a wall, a liana, or the air under his poncho. */
export type Hold = 'wall' | 'vine' | 'air';
/**
 * What he leaps at: a wall under Poncho's feet (`slash`), the foot of the side wall (`charge`), the same with nobody holding on (`rush`: his claws
 * stay in his paws, and he is not stuck), the middle of the hall, to roar (`roar`), a liana (`vine`), the rising air (`air`), and, once he has
 * missed every kind of hold, the edge of the vent (`spent`).
 */
export type BalamAttack = 'slash' | 'charge' | 'rush' | 'roar' | 'vine' | 'air' | 'spent';
/** He wakes, prowls, crouches, leaps, is stuck, comes free and prowls again; `hurt` after each of the first two hits, `defeated` after the third. */
export type BalamMode = 'wake' | 'prowl' | 'crouch' | 'leap' | 'stuck' | 'free' | 'hurt' | 'defeated';

interface Spot {
  readonly x: number;
  readonly y: number;
}

export interface BalamState {
  /** The middle of his feet. */
  readonly x: number;
  readonly y: number;
  readonly dir: 1 | -1;
  /** Phases won, 0 to BALAM.hits. */
  readonly hits: number;
  readonly mode: BalamMode;
  /** Steps in this mode: 0 on the step it starts. */
  readonly age: number;
  /** The attacks begun in this phase. */
  readonly turn: number;
  readonly attack: BalamAttack;
  /** The side of him the wall he leaps at is on. */
  readonly face: 1 | -1;
  /** Where this leap, or this coming free, starts and where it ends; `over` is where Poncho's feet were at the crouch's start. */
  readonly from: Spot;
  readonly to: Spot;
  readonly over: number;
  /** The liana he leaps at or hangs from, else -1. */
  readonly vine: number;
  /** What Poncho holds on to, which one of it, and for how many steps without a break. */
  readonly hold: Hold | null;
  readonly which: number;
  readonly held: number;
  /** Steps of prowling since anybody held on. */
  readonly bored: number;
  /** Phase 3: the kinds of hold he has leapt at and missed. */
  readonly missed: readonly Hold[];
}

/** Phase 1's pillars stand until a moment after his first hit. */
export const pillarsUp = (b: BalamState): boolean => b.hits === 0 || (b.hits === 1 && b.mode === 'hurt' && b.age < BALAM.breakAtSteps);
/** The vent is open from a moment after his second hit. */
export const ventOpen = (b: BalamState): boolean => b.hits >= 2 && !(b.hits === 2 && b.mode === 'hurt' && b.age < BALAM.breakAtSteps);
/** Whether liana `i` hangs down and can be caught: all of them in phase 2, once they have come down, and the outer ones from his second hit on. */
export const vineDown = (b: BalamState, i: number): boolean => (b.hits === 1 ? b.mode !== 'hurt' : b.hits >= 2 && i !== 1);
/** The liana he has his claws in, hanging from it or on the floor under it, or -1. */
export const caughtVine = (b: BalamState): number => (b.mode === 'stuck' && b.attack === 'vine' ? b.vine : -1);

/** At the start of the fight (`hits` 0) or of the phase he is in after a lost life (GDD-BOS-01): on his plinth. */
export function balamStart(def: Balam, hits: number): BalamState {
  const at = { x: def.x, y: def.floor };
  return { ...at, dir: -1, hits, mode: 'wake', age: 0, turn: 0, attack: 'slash', face: -1, from: at, to: at, over: def.floor, vine: -1, hold: null, which: 0, held: 0, bored: 0, missed: [] };
}

const inBlock = (b: Block, tx: number, ty: number): boolean => tx >= b.col0 && tx <= b.col1 && ty >= b.row0 && ty <= b.row1;

/** The arena's tiles as he has left them. */
export function balamWorld<W extends TileGrid>(world: W, def: Balam, b: BalamState): W {
  const gone = [...(pillarsUp(b) ? [] : def.pillars), ...(ventOpen(b) ? [def.slab] : [])];
  return gone.length === 0 ? world : { ...world, solidTile: (tx: number, ty: number) => world.solidTile(tx, ty) && !gone.some((g) => inBlock(g, tx, ty)) };
}

/** Whether he roars: the first BALAM.roarSteps of his claws in the hall's floor. */
export const isRoaring = (b: BalamState): boolean => b.mode === 'stuck' && b.attack === 'roar' && b.age < BALAM.roarSteps;
/** The air that rises in his arena: from the vent once it is open, and all over the hall while he roars. */
export const balamAir = (def: Balam, b: BalamState): readonly Corriente[] => (ventOpen(b) ? [def.breath] : isRoaring(b) ? [def.roar] : []);

/** GDD-WLD-19: the arena's lianas after a step: one that is not down is out of reach, and the one he hangs from is stood at rest. */
export const pinLianas = (b: BalamState, lianas: readonly LianaState[]): LianaState[] =>
  lianas.map((s, i) => (i === caughtVine(b) ? AT_REST : vineDown(b, i) ? s : AWAY));
/** Settling from rest: free LIANA.settleSteps after he lets go of it. */
const AT_REST: LianaState = { phase: 'settling', k: 0, dir: 1, s: 0 };
/** Free on the step after it has come down. */
const AWAY: LianaState = { phase: 'settling', k: 0, dir: 1, s: LIANA.settleSteps - 1 };

/** Whether his claws are in something and his back is open: a stomp on him is a hit. */
export const isOpen = (b: BalamState): boolean => b.mode === 'stuck' && b.attack !== 'rush' && !(b.hits === 2 && b.attack !== 'spent');
/**
 * Whether a touch of him hurts nobody: as he wakes, is hurt or is defeated, on his fall to the vent's edge, and on the floor with his claws stuck
 * (not on the step he lands there), for it is his claws that hurt.
 */
export const isHarmless = (b: BalamState): boolean => b.mode === 'wake' || b.mode === 'hurt' || b.mode === 'defeated' || (b.attack === 'spent' && (b.mode === 'leap' || b.mode === 'stuck')) || (isOpen(b) && !isTall(b) && b.age > 0);
/** How long he is stuck. In phase 3 he tears himself loose at once, until he has nothing left. */
export const stuckFor = (b: BalamState): number => (isOpen(b) ? BALAM.stuckSteps[b.attack] : BALAM.ripSteps);
/** Whether his claws are in something over him: a wall or a liana. */
const isUp = (b: BalamState): boolean => b.mode === 'stuck' && (b.attack === 'slash' || b.attack === 'vine');
/** Whether he still hangs there at rest; after that he comes down, but for phase 3, where he hangs until he tears loose. */
export const isHanging = (b: BalamState): boolean => isUp(b) && (!isOpen(b) || b.age < BALAM.hangSteps);
/** Whether he is stretched out tall: until he is down. */
export const isTall = (b: BalamState): boolean => isUp(b) && (!isOpen(b) || b.age < BALAM.hangSteps + BALAM.dropSteps);
/** Where he is while his claws are stuck: where his leap ended, and then from a wall or a liana down to the floor, clear of the wall. */
function stuckAt(def: Balam, b: BalamState): Spot {
  if (!isUp(b) || isHanging(b)) return { x: b.x, y: b.y };
  const f = Math.min(1, (b.age - BALAM.hangSteps) / BALAM.dropSteps);
  const aside = b.attack === 'slash' ? b.face * (BALAM.wallGap - BALAM.tall.width / 2) : 0;
  return { x: b.to.x - aside * f, y: b.to.y + (def.floor - b.to.y) * f * f };
}

/** His body's box. */
export function balamBox(b: BalamState): Box {
  const { width, height } = isTall(b) ? BALAM.tall : BALAM;
  return { x0: b.x - width / 2, x1: b.x + width / 2, y0: b.y - height, y1: b.y };
}

/** The stones his roar shakes down the chimneys, each by its middle: where they are `age` steps into it. */
export function roarStones(def: Balam, b: BalamState): readonly Spot[] {
  if (!isRoaring(b)) return [];
  const { speed, everySteps } = BALAM.stone;
  const top = TILE * 2;
  const falls = Math.ceil((def.floor - top) / (speed * STEP));
  return def.stones.flatMap((x, i) => {
    const age = b.age - (i % 2) * (everySteps / 2);
    return Array.from({ length: Math.floor(BALAM.roarSteps / everySteps) }, (_, n) => age - n * everySteps)
      .filter((t) => t >= 0 && t < falls)
      .map((t) => ({ x, y: top + t * speed * STEP }));
  });
}
const stoneBox = (s: Spot): Box => {
  const half = BALAM.stone.size / 2;
  return { x0: s.x - half, x1: s.x + half, y0: s.y - half, y1: s.y + half };
};

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** What Poncho holds on to after a step, and which wall, liana or column of air it is. */
export function holdOf(def: Balam, b: BalamState, p: PlayerState): { hold: Hold; which: number } | null {
  if (p.liana !== undefined) return { hold: 'vine', which: p.liana };
  if (p.clinging === true && p.wallSide) return { hold: 'wall', which: Math.round((p.x + (p.wallSide * HITBOX.width) / 2) / TILE) * TILE * p.wallSide };
  const { breath } = def;
  const col = Math.floor(p.x / TILE);
  return ventOpen(b) && p.gliding === true && col >= breath.col0 && col <= breath.col1 ? { hold: 'air', which: 0 } : null;
}

/** Where he prowls: the whole floor, or in phase 3 his side of the vent. */
function beat(def: Balam, b: BalamState): readonly [number, number] {
  if (!ventOpen(b)) return [BALAM.minX, BALAM.maxX];
  const [left, right] = [def.slab.col0 * TILE - BALAM.width / 2, (def.slab.col1 + 1) * TILE + BALAM.width / 2];
  return b.x < (left + right) / 2 ? [BALAM.minX, left] : [right, BALAM.maxX];
}

/** The attack he crouches for, and where it takes him. */
function aim(def: Balam, b: BalamState, player: PlayerState, lianas: readonly Liana[]): Partial<BalamState> {
  const side = player.x < (def.walls[0] + def.walls[1]) / 2 ? -1 : 1;
  const charge = { attack: 'charge' as const, vine: -1, face: side, to: { x: def.walls[side < 0 ? 0 : 1] - side * BALAM.wallGap, y: def.floor } } as const;
  if (b.hold === 'vine') {
    const grip = gripAt(lianas[b.which]!, { phase: 'free' });
    return { attack: 'vine', vine: b.which, to: { x: grip.x, y: grip.y - 2 + BALAM.tall.height } };
  }
  if (b.hold === 'air') return { attack: 'air', vine: -1, to: { x: clamp(def.walls[0] + def.walls[1] - b.x, BALAM.minX, BALAM.maxX), y: def.floor } };
  if (b.hold === null) return { ...charge, attack: 'rush' };
  const first = b.hits === 0 ? BALAM.attacks[b.turn % BALAM.attacks.length]! : 'slash';
  if (first === 'charge') return charge;
  if (first === 'roar') return { attack: 'roar', vine: -1, to: { x: (def.walls[0] + def.walls[1]) / 2, y: def.floor } };
  // `which` is the wall's face, signed by the side of him it is on.
  return { attack: 'slash', vine: -1, face: b.which < 0 ? -1 : 1, to: { x: Math.abs(b.which) - Math.sign(b.which) * (BALAM.tall.width / 2), y: Math.min(player.y + BALAM.under + BALAM.tall.height, def.floor) } };
}

/** His leap: a curve from where he crouched to where it ends. Along the floor and up a wall; through the air at the height Poncho had; else an arc. */
function leapAt(b: BalamState, def: Balam): Spot {
  const t = b.age / BALAM.leapSteps;
  const mid = (b.from.x + b.to.x) / 2;
  const over =
    b.attack === 'slash' ? { x: b.to.x, y: def.floor }
    : b.attack === 'charge' || b.attack === 'rush' ? { x: mid, y: def.floor }
    : b.attack === 'air' ? { x: mid, y: 2 * b.over - (b.from.y + b.to.y) / 2 }
    : { x: mid, y: Math.min(b.from.y, b.to.y) - 2 * TILE };
  const at = (p: number, q: number, r: number): number => (1 - t) * (1 - t) * p + 2 * t * (1 - t) * q + t * t * r;
  return { x: at(b.from.x, over.x, b.to.x), y: at(b.from.y, over.y, b.to.y) };
}

/** One step of his cycle. `player` is Poncho at the step's start. */
function moveBalam(def: Balam, b: BalamState, player: PlayerState, lianas: readonly Liana[]): BalamState {
  const age = b.age + 1;
  const to = (mode: BalamMode, more: Partial<BalamState> = {}): BalamState => ({ ...b, mode, age: 0, ...more });
  switch (b.mode) {
    case 'wake':
      return age < BALAM.wakeSteps ? { ...b, age } : to('prowl', { bored: 0 });
    case 'prowl': {
      const bored = b.hold === null ? b.bored + 1 : 0;
      if (b.held >= BALAM.holdSteps || bored >= BALAM.patienceSteps) {
        const plan = aim(def, b, player, lianas);
        return to('crouch', { ...plan, dir: plan.to!.x < b.x ? -1 : 1, from: { x: b.x, y: b.y }, over: player.y, turn: b.turn + 1, bored: 0 });
      }
      const [lo, hi] = beat(def, b);
      const x = clamp(b.x + b.dir * BALAM.prowlSpeed[Math.min(b.hits, 2)]! * STEP, lo, hi);
      return { ...b, age, x, bored, dir: x <= lo ? 1 : x >= hi ? -1 : b.dir };
    }
    case 'crouch':
      return age < BALAM.crouchSteps ? { ...b, age } : to('leap');
    case 'leap':
      return age < BALAM.leapSteps ? { ...b, age, ...leapAt({ ...b, age }, def) } : landed({ ...b, ...b.to, mode: 'stuck', age: 0 });
    case 'stuck': {
      if (age < stuckFor(b)) return { ...b, age, ...stuckAt(def, { ...b, age }) };
      // Phase 3: with every kind missed he lets himself fall to the vent's edge; and if nobody came for him there, he has one of them back.
      if (isDone(b)) return to('leap', { attack: 'spent', vine: -1, from: { x: b.x, y: b.y }, to: ventEdge(def, b) });
      return to('free', { from: { x: b.x, y: b.y }, to: freed(def, b), ...(b.attack === 'spent' ? { missed: b.missed.slice(0, 2) } : {}) });
    }
    case 'free': {
      const f = age / BALAM.freeSteps;
      if (f < 1) return { ...b, age, x: b.from.x + (b.to.x - b.from.x) * f, y: b.from.y + (b.to.y - b.from.y) * f * f };
      return to('prowl', { ...b.to, vine: -1, bored: 0 });
    }
    case 'hurt':
      return age < BALAM.hurtSteps ? { ...b, age, ...backOff({ ...b, age }) } : to('prowl', { ...b.to, turn: 0, vine: -1, bored: 0 });
    default:
      // Defeated.
      return { ...b, age, ...backOff({ ...b, age }) };
  }
}
/** After a hit he springs off, away from Poncho. */
function backOff(b: BalamState): Spot {
  const t = Math.min(1, b.age / BALAM.backSteps);
  const over = { x: (b.from.x + b.to.x) / 2, y: Math.min(b.from.y, b.to.y) - TILE };
  const at = (p: number, q: number, r: number): number => (1 - t) * (1 - t) * p + 2 * t * (1 - t) * q + t * t * r;
  return { x: at(b.from.x, over.x, b.to.x), y: at(b.from.y, over.y, b.to.y) };
}

/** The end of a leap that met nobody: in phase 3 that kind of hold is one he has missed. */
function landed(b: BalamState): BalamState {
  const kind = b.attack === 'slash' ? 'wall' : b.attack === 'vine' ? 'vine' : b.attack === 'air' ? 'air' : null;
  return b.hits === 2 && kind !== null && !b.missed.includes(kind) ? { ...b, missed: [...b.missed, kind] } : b;
}
/** Where he comes down when his claws are out: on his feet on the floor, right under him. */
const freed = (def: Balam, b: BalamState): Spot => {
  const [lo, hi] = beat(def, b);
  return { x: clamp(b.x, lo, hi), y: def.floor };
};
/** Phase 3: whether he has missed every kind of hold, and will fall to the vent's edge once he tears loose. */
export const isDone = (b: BalamState): boolean => b.mode === 'stuck' && b.attack !== 'spent' && b.missed.length === 3;
/** The edge of the vent he is nearer to. */
export const ventEdge = (def: Balam, b: BalamState): Spot => ({ x: b.x < (def.walls[0] + def.walls[1]) / 2 ? def.slab.col0 * TILE - BALAM.width / 2 : (def.slab.col1 + 1) * TILE + BALAM.width / 2, y: def.floor });

/** What one step of the fight did, for the run to apply. */
export interface BalamStep {
  readonly balam: BalamState;
  readonly player: PlayerState;
  readonly lianas: readonly LianaState[];
  /** The x of what touched him this step, to push him away from (GDD-CMB-03); undefined for none. */
  readonly touch: number | undefined;
}

/** Whether Poncho came down on his top in this step. */
function stomps(before: PlayerState, after: PlayerState, b: BalamState): boolean {
  const box = balamBox(b);
  const over = after.x + HITBOX.width / 2 > box.x0 && after.x - HITBOX.width / 2 < box.x1;
  return over && after.liana === undefined && after.y > before.y && before.y <= box.y0 + BALAM.stompReach && after.y >= box.y0;
}

/** A hit: the end of his phase, or of the fight. He springs to his plinth, or to the place across from it if he was hit on that side. */
export function hurtBalam(def: Balam, b: BalamState): BalamState {
  const hits = b.hits + 1;
  const across = def.walls[0] + def.walls[1] - def.x;
  const x = hits >= BALAM.hits || Math.abs(b.x - def.x) > Math.abs(b.x - across) ? def.x : across;
  return { ...b, hits, mode: hits >= BALAM.hits ? 'defeated' : 'hurt', age: 0, hold: null, held: 0, bored: 0, missed: [], dir: x < b.x ? -1 : 1, from: { x: b.x, y: b.y }, to: { x, y: def.floor } };
}

/**
 * One step of the fight (GDD-BOS-05). `before` is Poncho at the step's start, `after` as he moved in it. A stomp is settled before his touch,
 * so the step that hits him does not hurt Poncho through him.
 */
export function stepBalam(
  def: Balam,
  b: BalamState,
  input: { readonly before: PlayerState; readonly after: PlayerState; readonly jumpHeld: boolean; readonly defs: readonly Liana[]; readonly lianas: readonly LianaState[] },
): BalamStep {
  const { before, after } = input;
  const moved = moveBalam(def, b, before, input.defs);
  const lianas = pinLianas(moved, input.lianas);
  if (isOpen(moved) && stomps(before, after, moved)) {
    const player: PlayerState = { ...after, y: Math.min(after.y, balamBox(moved).y0), vy: -stompBounce(input.jumpHeld, after.jumpBuffer), grounded: false, coyote: 0, jumpBuffer: 0, gliding: false, clinging: false, glideLock: GLIDE.stompLockSteps };
    return { balam: hurtBalam(def, moved), player, lianas, touch: undefined };
  }
  const held = after.grounded ? null : holdOf(def, moved, after);
  const same = held !== null && held.hold === b.hold && held.which === b.which;
  const balam: BalamState = { ...moved, hold: held?.hold ?? null, which: held?.which ?? 0, held: held === null ? 0 : same ? b.held + 1 : 1 };
  // He has the liana Poncho still hangs from: that is a hit, and whoever cannot be hit now falls off it.
  if (after.liana !== undefined && after.liana === caughtVine(moved)) {
    const player: PlayerState = { ...after };
    delete player.liana;
    return { balam: { ...balam, hold: null, held: 0 }, player, lianas, touch: moved.x };
  }
  return { balam, player: after, lianas, touch: touchOf(def, balam, after) };
}

function touchOf(def: Balam, b: BalamState, player: PlayerState): number | undefined {
  const poncho = ponchoBox(player);
  if (!isHarmless(b) && overlaps(poncho, balamBox(b))) return b.x;
  return roarStones(def, b).find((s) => overlaps(poncho, stoneBox(s)))?.x;
}

/** GDD-BOS-01: the level is clear BALAM.defeatSteps after the hit that defeats him. */
export const balamCleared = (b: BalamState): boolean => b.mode === 'defeated' && b.age >= BALAM.defeatSteps;
