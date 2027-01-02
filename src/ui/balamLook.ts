// GDD-BOS-05, GDD-ART-06: what Balam and his sanctuary look like, worked out without Phaser: which frame he is drawn in, the claw mark that shows where
// he will land, the crack that opens while he can be hurt, the rosettes of phase 3, and what he breaks. `BalamThings.ts` draws it. Every
// tell is a shape and a movement, never a colour alone (GDD-UI-03).
import { BALAM, STEP, TILE } from '../config/tuning';
import { balamBox, isDone, isOpen, isRoaring, isTall, roarStones, stuckFor, ventEdge, vineDown, type Balam, type BalamState, type Block } from '../sim/balam';
import { gripAt, type Liana } from '../sim/liana';
import type { Bit } from './rioLook';

/** His frames, in the sheet's order (`scripts/art/balam.mjs`), and how many stand side by side in it. */
export const BALAM_LOOKS = ['stone', 'sit', 'walk0', 'walk1', 'walk2', 'walk3', 'crouch', 'leap', 'wall', 'wallPull', 'vine', 'vinePull', 'roar', 'roarPull', 'spent', 'hurt', 'calm', 'dig', 'digPull'] as const;
export type BalamLook = (typeof BALAM_LOOKS)[number];
/** A frame, game px: the middle of his feet is at the middle of its bottom. */
export const BALAM_FRAME = { w: 88, h: 76 } as const;

const FOUR = [[-13.5, -25], [-4, -23.5], [5.5, -25.5]] as const;
const FOUR_UP = [[-13.5, -25.5], [-4, -24], [5.5, -26]] as const;
const SAT = [[-3, -37], [-6.5, -28.5], [-7.5, -13]] as const;
const TALL = [[-4, -43], [-3.5, -35], [-5, -23]] as const;
const TALL_DOWN = [[-4, -41.5], [-3.5, -33.5], [-5, -21.5]] as const;
const FLOWN = [[-13, -23.5], [-3, -22], [6, -24.5]] as const;
/** The middles of the three rosettes on his back in each frame, game px from the middle of his feet, facing right. */
export const ROSETTES: Readonly<Record<BalamLook, readonly (readonly [number, number])[]>> = {
  stone: SAT, sit: SAT, calm: SAT, walk0: FOUR, walk1: FOUR_UP, walk2: FOUR, walk3: FOUR_UP,
  crouch: [[-13.5, -18], [-4, -16.5], [5.5, -18.5]],
  leap: FLOWN, hurt: FLOWN, wall: TALL, wallPull: TALL_DOWN, vine: TALL, vinePull: TALL_DOWN,
  roar: [[-13.5, -21], [-4, -19.5], [5.5, -21.5]],
  roarPull: [[-13.5, -20], [-4, -18.5], [5.5, -20.5]],
  spent: [[-13.5, -15.5], [-4, -14], [5.5, -16]],
  dig: [[-13.5, -19], [-4, -17.5], [5.5, -19.5]],
  digPull: [[-13.5, -18], [-4, -16.5], [5.5, -18.5]],
};

/** The Selva's colours he and his arena are drawn in, and the telegraph's red (GDD-ENM-01). */
export const BALAM_COLOURS = {
  outline: 0x070509, lit: 0xead899, stone: 0xc6ab84, shade: 0x84757b, deep: 0x543030, dark: 0x182427, moss: 0x789642,
  red: 0xe23b3b, glow: 0xf6bd24, hot: 0xffedb4, dust: 0xfccc90, inlay: 0xc77e9c,
} as const;
export type BalamTone = keyof typeof BALAM_COLOURS;
export type BalamBit = Bit<BalamTone>;

const scatter = (i: number): number => ((i * 37 + 11) % 53) / 52;
const WALK = ['walk0', 'walk1', 'walk2', 'walk3'] as const;
/** The last steps before he comes free he pulls at his claws: the warning that the chance is going. */
const PULL = 30;
const pulls = (b: BalamState): boolean => b.age >= stuckFor(b) - PULL || b.age % 40 >= 32;

/** Whether he stands at a side wall, so that his claws reach it; the pillars end over his head. */
const atWall = (b: BalamState): boolean => Math.min(b.x - BALAM.minX, BALAM.maxX - b.x) < TILE / 2;

/** The frame he is drawn in, whether it is mirrored, and how far he trembles off his place. */
export function balamPose(b: BalamState): { look: BalamLook; flip: boolean; dx: number } {
  const tremble = Math.floor(b.age / 2) % 2 === 0 ? 1 : 0;
  const way = b.to.x < b.from.x ? -1 : 1;
  const on = (look: BalamLook, dir: number, dx = 0): { look: BalamLook; flip: boolean; dx: number } => ({ look, flip: dir < 0, dx });
  switch (b.mode) {
    case 'wake':
      return b.age < BALAM.wakeSteps / 2 ? on('stone', b.dir, b.age > BALAM.wakeSteps / 4 ? tremble : 0) : on('sit', b.dir);
    case 'prowl':
      return on(WALK[Math.floor(b.x / 7) % WALK.length]!, b.dir);
    case 'crouch':
      return on('crouch', b.dir, b.age > BALAM.crouchSteps / 2 ? tremble : 0);
    case 'leap':
      return on('leap', way);
    case 'stuck': {
      const pull = pulls(b);
      const shake = pull ? tremble : 0;
      if (b.attack === 'vine' && isTall(b)) return on(pull ? 'vinePull' : 'vine', way, shake);
      if (isRoaring(b)) return on(Math.floor(b.age / 4) % 2 === 0 ? 'roar' : 'roarPull', way);
      // Down with the vine, out of breath or with nothing left: he lies there.
      if (b.attack === 'vine' || b.attack === 'roar' || b.attack === 'spent') return on('spent', way, shake);
      if (b.attack === 'air' || b.attack === 'rush') return on('crouch', way);
      if (isTall(b)) return on(pull ? 'wallPull' : 'wall', b.face, shake);
      return on(atWall(b) ? (pull ? 'digPull' : 'dig') : 'spent', b.face, shake);
    }
    case 'free':
      return on('crouch', b.dir);
    case 'hurt':
      return b.age < 12 ? on('hurt', -way) : b.age < BALAM.backSteps ? on('leap', way) : on('crouch', -way);
    default:
      // Defeated.
      return b.age < 12 ? on('hurt', -way) : b.age < BALAM.backSteps ? on('leap', way) : on('calm', -1);
  }
}

/** Three grooves of a paw, `tall` px long, their middle at (x, y), glowing brighter the nearer the leap. */
function grooves(x: number, y: number, tall: number, near: number): BalamBit[] {
  const bits: BalamBit[] = [];
  for (const [i, dx] of [-6, 0, 6].entries()) {
    const high = tall - Math.abs(dx) / 2;
    for (let k = 0; k < high; k += 2) {
      const at = { x: Math.round(x + dx + (k - high / 2) * 0.35), y: Math.round(y - high / 2 + k) };
      bits.push({ ...at, x: at.x - 1, w: 4, h: 2, tone: 'outline', alpha: 0.5 + near / 2 });
    }
    for (let k = 0; k < high * Math.min(1, near * 3 - i * 0.4); k += 2) {
      const at = { x: Math.round(x + dx + (k - high / 2) * 0.35), y: Math.round(y - high / 2 + k) };
      bits.push({ ...at, w: 2, h: 2, tone: k % 6 < 2 && near > 0.5 ? 'glow' : 'red' });
    }
  }
  return bits;
}

/** Where he comes down on the floor, his middle at x: both his paws' grooves, as wide as he lands. */
const paws = (def: Balam, x: number, tall: number, near: number): BalamBit[] => [-14, 14].flatMap((dx) => grooves(x + dx, def.floor - 7, tall, Math.min(1, near)));

/** The mark of where he will land, from the crouch's first step until he is there (GDD-ENM-01). The one tell of every attack. */
export function markBits(def: Balam, b: BalamState, lianas: readonly Liana[]): BalamBit[] {
  // Spent, he comes down at the vent's edge: the mark is on the floor there, from the step he begins to tear loose.
  if (isDone(b) || (b.mode === 'leap' && b.attack === 'spent')) return grooves(ventEdge(def, b.mode === 'leap' ? { ...b, x: b.from.x } : b).x, def.floor - 7, 14, b.mode === 'leap' ? 1 : (b.age + 1) / BALAM.ripSteps);
  // Under a wall or a liana he comes down a moment after his claws go in: both his paws' grooves are on the floor there too, from the growl on.
  const foot = b.attack === 'slash' ? b.to.x - b.face * (BALAM.wallGap - BALAM.tall.width / 2) : b.to.x;
  if (isOpen(b) && isTall(b)) return paws(def, foot, 12, 1);
  if (b.mode !== 'crouch' && b.mode !== 'leap') return [];
  const near = b.mode === 'leap' ? 1 : (b.age + 1) / BALAM.crouchSteps;
  const beat = b.mode === 'leap' && b.age % 6 < 3 ? 2 : 0;
  const top = b.to.y - BALAM.tall.height;
  const below = b.hits < 2 ? paws(def, foot, 12 + beat, near) : [];
  if (b.attack === 'slash') return [...grooves(b.to.x + b.face * (BALAM.tall.width / 2 + 7), top + 10, 20 + beat, near), ...below];
  if (b.attack === 'charge' || b.attack === 'rush') return grooves(b.to.x + b.face * (BALAM.wallGap + 7), def.floor - 12, 20 + beat, near);
  if (b.attack === 'roar') return [...def.stones.flatMap((x, i) => [60, 120].flatMap((y) => grooves(x + (i % 2 === 0 ? -16 : 16), y, 20 + beat, near))), ...paws(def, b.to.x, 12 + beat, near)];
  if (b.attack === 'vine') {
    const grip = gripAt(lianas[b.vine]!, { phase: 'free' });
    return [...grooves(grip.x, grip.y, 22 + beat, near), ...below];
  }
  // Through the air: three streaks across the column at the height he will pass.
  const [x0, x1] = [def.breath.col0 * TILE, (def.breath.col1 + 1) * TILE];
  const streaks = [-24, -16, -8].flatMap((dy, i) => {
    const w = Math.round((x1 - x0 + 16) * Math.min(1, near * 1.6 - i * 0.2));
    const x = b.from.x < b.to.x ? x0 - 8 : x1 + 8 - w;
    return w <= 0 ? [] : [{ x, y: Math.round(b.over + dy) - 1, w, h: 4, tone: 'outline' as const, alpha: 0.5 }, { x, y: Math.round(b.over + dy), w, h: 2, tone: beat > 0 ? ('glow' as const) : ('red' as const) }];
  });
  return [...streaks, ...paws(def, b.to.x, 12 + beat, near)];
}

/** While he can be hurt: a crack of light across his shoulders and sparks over it, at his top, where the stomp goes. Faster when the chance is going. */
export function openBits(b: BalamState, clock: number): BalamBit[] {
  if (!isOpen(b)) return [];
  const box = balamBox(b);
  const fast = b.age >= stuckFor(b) - PULL;
  const on = Math.floor(clock / (fast ? 3 : 8)) % 2 === 0;
  // Low on the floor his back is under his head's top, and broader.
  const y = Math.round(box.y0) + (isTall(b) ? 0 : 6);
  const crack = (isTall(b) ? [-12, -8, -4, 0, 4, 8] : [-20, -16, -12, -8, -4, 0, 4, 8]).map((dx, i): BalamBit => ({ x: Math.round(b.x) + dx, y: y + (i % 2 === 0 ? 1 : 4), w: 5, h: 2, tone: on ? 'hot' : 'glow' }));
  const sparks = [0, 1, 2].map((i): BalamBit => {
    const t = ((clock + i * 13) % 40) / 40;
    return { x: Math.round(b.x) - 11 + i * 10, y: Math.round(y - 4 - 16 * t), w: 2, h: 3, tone: 'glow', alpha: 1 - t };
  });
  // A chevron that points down at him.
  const bob = on ? 0 : 2;
  const arrow = [0, 1, 2, 3].flatMap((k): BalamBit[] => [-1, 1].map((s) => ({ x: Math.round(b.x) + s * (6 - k * 2) - 1, y: y - 22 + k * 2 + bob, w: 3, h: 2, tone: 'hot' })));
  return [...crack, ...sparks, ...arrow.map((a): BalamBit => ({ ...a, x: a.x - 1, y: a.y + 1, w: 5, h: 2, tone: 'outline', alpha: 0.6 })), ...arrow];
}

/** Phase 3: the rosettes still lit on his back, one for each kind of hold he has yet to miss. */
export function rosetteBits(b: BalamState, clock: number): BalamBit[] {
  if (b.hits !== 2 || b.mode === 'hurt') return [];
  const { look, flip, dx } = balamPose(b);
  return ROSETTES[look].slice(b.missed.length).flatMap(([rx, ry], i): BalamBit[] => {
    const [x, y] = [Math.round(b.x + dx + (flip ? -rx : rx)), Math.round(b.y + ry)];
    const wide = Math.floor(clock / 10 + i) % 2;
    return [{ x: x - 2, y: y - 2, w: 4, h: 4, tone: 'glow' }, { x: x - 1, y: y - 1, w: 2, h: 2, tone: 'hot' }, { x: x - 4 - wide, y: y - 1, w: 8 + 2 * wide, h: 2, tone: 'glow', alpha: 0.5 }, { x: x - 1, y: y - 4 - wide, w: 2, h: 8 + 2 * wide, tone: 'glow', alpha: 0.5 }];
  });
}

/** A stone's four tones in a square of `size` px, its middle at (x, y). */
const block = (x: number, y: number, size: number, alpha = 1): BalamBit[] => {
  const [l, t] = [Math.round(x - size / 2), Math.round(y - size / 2)];
  return [{ x: l, y: t, w: size, h: size, tone: 'outline', alpha }, { x: l + 1, y: t + 1, w: size - 2, h: size - 2, tone: 'stone', alpha }, { x: l + 1, y: t + 1, w: size - 2, h: 2, tone: 'lit', alpha }, { x: l + 1, y: t + size - 3, w: size - 2, h: 2, tone: 'shade', alpha }];
};

/** What falls where `blocks` stood, `age` steps after they broke: each tile a stone of its own, down to `floor`, and the dust it throws up there. */
export function rubbleBits(blocks: readonly Block[], age: number, floor: number, deep = 0): BalamBit[] {
  if (age < 0 || age > 60) return [];
  return blocks.flatMap((c) =>
    Array.from({ length: (c.row1 - c.row0 + 1) * (c.col1 - c.col0 + 1) }, (_, i) => {
      const [col, row] = [c.col0 + (i % (c.col1 - c.col0 + 1)), c.row0 + Math.floor(i / (c.col1 - c.col0 + 1))];
      const t = Math.max(0, age - (c.row1 - row) * 1.5) * STEP;
      const y = row * TILE + TILE / 2 + 700 * t * t;
      const x = col * TILE + TILE / 2 + (scatter(i + col) - 0.5) * 50 * t;
      const down = y > floor + deep;
      const since = age - 22 - scatter(i * 3 + col) * 8;
      const dust: BalamBit[] = since > 0 && since < 26 ? [{ x: Math.round(col * TILE + 8 + (scatter(i * 5 + col) - 0.5) * (30 + since * 2)), y: Math.round(floor - 4 - since * 0.5 * scatter(i * 7 + 2)), w: 5, h: 4, tone: 'dust', alpha: 0.8 * (1 - since / 26) }] : [];
      return [...(down ? [] : block(x, y, 14)), ...dust];
    }).flat(),
  );
}

/** What his roar shakes down the chimneys, each stone with a trail of dust, and the dust that warns of it while he crouches. */
export function stoneBits(def: Balam, b: BalamState): BalamBit[] {
  const warned = (b.mode === 'crouch' || b.mode === 'leap') && b.attack === 'roar';
  if (warned) {
    const age = b.age + (b.mode === 'leap' ? BALAM.crouchSteps : 0);
    return def.stones.flatMap((x, i) => [0, 1, 2].map((k): BalamBit => ({ x: Math.round(x - 6 + k * 5), y: 32 + ((age * 2 + i * 9 + k * 23) % 60), w: 2, h: 3, tone: 'dust', alpha: 0.9 })));
  }
  return roarStones(def, b).flatMap((s, i) => [
    { x: Math.round(s.x) - 1, y: Math.round(s.y) - 20, w: 2, h: 10, tone: 'dust' as const, alpha: 0.5 },
    ...block(s.x + (i % 2), s.y, BALAM.stone.size),
  ]);
}

/** The roar, seen: arcs of sound that widen from his mouth. */
export function roarBits(b: BalamState): BalamBit[] {
  if (!isRoaring(b)) return [];
  const [x, y] = [b.x + (b.to.x < b.from.x ? -20 : 20), b.y - 26];
  return [0, 1, 2].flatMap((i): BalamBit[] => {
    const t = ((b.age + i * 10) % 30) / 30;
    const r = 14 + 60 * t;
    return Array.from({ length: 14 }, (_, k) => {
      const a = Math.PI * (1.05 + (0.9 * k) / 13);
      return { x: Math.round(x + r * Math.cos(a)) - 1, y: Math.round(y + r * Math.sin(a) * 0.8) - 1, w: 3, h: 3, tone: 'hot', alpha: 0.8 * (1 - t) };
    });
  });
}

/** The stone ring each liana comes down through, on a bar from over the screen. They hang there from the start: what the lianas will be for. */
export function ringBits(l: Liana): BalamBit[] {
  const [x, y] = [Math.round(l.x), l.y - 6];
  const hoop = Array.from({ length: 24 }, (_, k) => [x + 8 * Math.cos((k * Math.PI) / 12), y + 8 * Math.sin((k * Math.PI) / 12)] as const);
  return [
    { x: x - 3, y: 0, w: 6, h: y - 8, tone: 'outline' }, { x: x - 2, y: 0, w: 4, h: y - 8, tone: 'shade' }, { x: x - 2, y: 0, w: 1, h: y - 8, tone: 'stone' },
    ...Array.from({ length: Math.floor((y - 8) / 16) }, (_, k): BalamBit => ({ x: x - 3, y: 10 + k * 16, w: 6, h: 2, tone: 'deep' })),
    ...hoop.map(([hx, hy]): BalamBit => ({ x: Math.round(hx) - 3, y: Math.round(hy) - 3, w: 6, h: 6, tone: 'outline' })),
    ...hoop.map(([hx, hy]): BalamBit => ({ x: Math.round(hx) - 2, y: Math.round(hy) - 2, w: 4, h: 4, tone: 'stone' })),
    ...hoop.slice(13, 24).map(([hx, hy]): BalamBit => ({ x: Math.round(hx) - 2, y: Math.round(hy) - 2, w: 3, h: 2, tone: 'lit' })),
  ];
}

/** The niche he sat in, behind the hall: two posts, a lintel, the dark, and his plinth, with moss on it. */
export function nicheBits(def: Balam): BalamBit[] {
  const [x, y] = [def.x, def.floor];
  const bits: BalamBit[] = [
    { x: x - 30, y: y - 80, w: 60, h: 80, tone: 'deep' }, { x: x - 26, y: y - 72, w: 52, h: 72, tone: 'dark' },
    { x: x - 38, y: y - 90, w: 76, h: 12, tone: 'shade' }, { x: x - 38, y: y - 90, w: 76, h: 2, tone: 'stone' }, { x: x - 36, y: y - 79, w: 72, h: 1, tone: 'deep' },
    { x: x - 34, y: y - 78, w: 10, h: 78, tone: 'shade' }, { x: x + 24, y: y - 78, w: 10, h: 78, tone: 'shade' },
    { x: x - 34, y: y - 78, w: 2, h: 78, tone: 'stone' }, { x: x + 24, y: y - 78, w: 2, h: 78, tone: 'stone' },
    { x: x - 30, y: y - 6, w: 60, h: 6, tone: 'shade' }, { x: x - 30, y: y - 6, w: 60, h: 1, tone: 'stone' },
  ];
  for (let k = 0; k < 4; k++) bits.push({ x: x - 34, y: y - 20 - k * 18, w: 10, h: 1, tone: 'deep' }, { x: x + 24, y: y - 12 - k * 18, w: 10, h: 1, tone: 'deep' });
  for (let k = 0; k < 9; k++) bits.push({ x: x - 38 + k * 8, y: y - 91, w: 5, h: 2 + (k % 3), tone: 'moss' });
  return bits;
}

/** What flies off as his claws go in, and off his back as he is hit. */
export function chipBits(b: BalamState): BalamBit[] {
  const hit = b.mode === 'hurt' || b.mode === 'defeated';
  if (b.age > 20 || !(hit || (b.mode === 'stuck' && b.attack !== 'vine'))) return [];
  const t = b.age * STEP;
  const wall = b.attack === 'slash' || b.attack === 'charge';
  const { x1, y0 } = balamBox(b);
  const at = hit ? { x: b.from.x, y: b.from.y - BALAM.height } : wall ? { x: b.face * (x1 - b.x) + b.x, y: y0 + 8 } : { x: b.x, y: b.y - 4 };
  return Array.from({ length: hit ? 12 : 8 }, (_, i): BalamBit => {
    const way = wall && !hit ? -b.face * (20 + 60 * scatter(i * 3)) : (scatter(i * 3) - 0.5) * (hit ? 220 : 160);
    const size = 2 + (i % 3);
    return { x: Math.round(at.x + way * t), y: Math.round(at.y - (60 + 90 * scatter(i * 7 + 1)) * t + 450 * t * t), w: size, h: size, tone: i % 4 === 0 ? 'inlay' : i % 2 === 0 ? 'stone' : 'dust', alpha: 1 - b.age / 24 };
  });
}

/** How far down a liana has come, 0 to 1, in the moments after his first hit; after that `vineDown` says whether it hangs there. */
export const vineDrop = (b: BalamState, i: number): number => (b.hits === 1 && b.mode === 'hurt' ? Math.max(0, Math.min(1, (b.age - BALAM.breakAtSteps) / 24)) : vineDown(b, i) ? 1 : 0);
