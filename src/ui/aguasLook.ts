// GDD-WLD-28, GDD-WLD-24, GDD-WLD-30, GDD-ENM-06: what 5-3's things look like, worked out without Phaser: the cloud over the salt and how it opens,
// the Anguila in it, the straws that hang, shiver and fall, and the bones and drowned trees. Plain pixel shapes until World 5 is drawn (Open
// Question 73). `CenoteThings.ts` draws them.
import { ANGUILA, LLUVIA, STEP, TILE } from '../config/tuning';
import type { Anguila, AnguilaState } from '../sim/anguila';
import { fallsAt, strawFloor, strawsAt, type Lluvia } from '../sim/lluvia';
import type { Hundido, Level } from '../sim/run';
import type { TileGrid } from '../sim/tilemap';
import { CENOTE_FX_STEPS, openRects, type CenoteFx, type Rect } from './cenoteLook';
import type { Bit } from './rioLook';

/** The colours of 5-3's things. */
export const AGUAS_COLOURS = {
  salt: 0x06202e, mist: 0xd6e8e0, mistLight: 0xf7fff8, mistShade: 0x8db8b6,
  eel: 0xc9707f, eelLight: 0xf0aeab, eelDark: 0x7c3346, mouth: 0x33101c, bubble: 0xe6fffa,
  straw: 0xe4dcc6, strawLight: 0xfffbea, strawDark: 0xa89a7c, drop: 0xcff7f2,
  bone: 0xddd0ac, boneLight: 0xfbf3d6, boneShade: 0x9c8d6c, boneDark: 0x3d3a35, tree: 0x0a2832, treeLight: 0x1b4a50,
} as const;
export type AguasTone = keyof typeof AGUAS_COLOURS;
export type AguasBit = Bit<AguasTone>;

/** The same scatter for every shape: a fraction, 0 to 1, for the number `i`, so nothing here is random. */
const scatter = (i: number): number => ((i * 37) % 17) / 16;

/** GDD-WLD-24: the salt that is seen, as the water is. */
export const saltRects = (level: Level): Rect[] => openRects(level, level.salts ?? []);

/** A stretch of cloud, in game px: its line `y`; `under` says rock is right over it, so it cannot swell up there. */
export interface Cloud {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly under: boolean;
}

/** GDD-WLD-24: the clouds: a salt's top edge wherever its top row is no rock. */
export function clouds(level: Level): Cloud[] {
  const { world } = level;
  return (level.salts ?? []).flatMap((s) => {
    const found: Cloud[] = [];
    for (let col = s.col0; col <= s.col1; col++) {
      if (world.solidTile(col, s.row0)) continue;
      const under = world.solidTile(col, s.row0 - 1);
      const last = found.at(-1);
      if (last && last.under === under && last.x + last.w === col * TILE) found[found.length - 1] = { ...last, w: last.w + TILE };
      else found.push({ x: col * TILE, y: s.row0 * TILE, w: TILE, under });
    }
    return found;
  });
}

/** How the mist lies: drawn in bits this wide; so far over its line and under it, px, thinnest and thickest; how wide a hole he leaves, and how long it stays wide open, a share of its life. */
export const MIST = { bit: 4, over: [3, 9], below: [3, 8], hole: 20, openFor: 0.35 } as const;

/** How thick the mist is at `x`, 0 to 1: gone where he went through it a moment ago, and closing again. */
export function mistAt(x: number, y: number, fx: readonly CenoteFx[]): number {
  return fx.reduce((most, e) => {
    if (e.kind !== 'mist' || e.y !== y) return most;
    const age = e.age / CENOTE_FX_STEPS.mist;
    const open = age < MIST.openFor ? Math.min(1, e.age / 4) : 1 - (age - MIST.openFor) / (1 - MIST.openFor);
    const far = Math.min(1, Math.abs(x - e.x) / MIST.hole);
    return Math.min(most, 1 - open * (1 - far * far));
  }, 1);
}

/** How far a wave, -1 to 1, swells the mist between its `least` and `most`. */
const swell = ([least, most]: readonly [number, number], wave: number): number => least + ((most - least) * (wave + 1)) / 2;

/** GDD-WLD-24: a cloud's mist from `from` to `to`: a lumpy bank behind him, or, with `front`, the thin veil his feet stand in. It drifts with `clock`. */
export function mistBits(c: Cloud, clock: number, fx: readonly CenoteFx[], from: number, to: number, front = false): AguasBit[] {
  const bits: AguasBit[] = [];
  for (let x = Math.max(c.x, Math.floor(from / MIST.bit) * MIST.bit); x < Math.min(c.x + c.w, to); x += MIST.bit) {
    const thick = mistAt(x + MIST.bit / 2, c.y, fx);
    if (thick < 0.15) continue;
    const lumps = 0.6 * Math.sin(x / 15 + clock / 70) + 0.4 * Math.sin(x / 6.1 - clock / 95);
    const sag = 0.6 * Math.sin(x / 19 - clock / 80 + 2) + 0.4 * Math.sin(x / 7.3 + clock / 60);
    const up = c.under ? 0 : Math.round(thick * swell(MIST.over, lumps));
    const down = Math.round(thick * swell(MIST.below, sag));
    if (front) {
      bits.push({ x, y: c.y - Math.round(up / 3), w: MIST.bit, h: Math.round(up / 3) + down + 3, tone: 'mist', alpha: 0.42 * thick });
      continue;
    }
    bits.push({ x, y: c.y - up, w: MIST.bit, h: up + down, tone: 'mist', alpha: 0.92 });
    if (up > 1) bits.push({ x, y: c.y - up, w: MIST.bit, h: 2, tone: 'mistLight' });
    bits.push({ x, y: c.y + down, w: MIST.bit, h: 2, tone: 'mistShade', alpha: 0.7 }, { x, y: c.y + down + 2, w: MIST.bit, h: 3, tone: 'mistShade', alpha: 0.25 });
  }
  return bits;
}

/** How the Anguila is drawn: her line's length and the bits it is made of, px; how many steps she shows going down after a strike and when scared off. */
export const EEL = { long: 44, bit: 2, sinkSteps: 10, fleeSteps: 30 } as const;

/** Her line in the mist, `lift` px over its middle and thin at both ends; `open` says where there is no rock. */
function eelLine(a: Anguila, x: number, clock: number, lift: number, alpha: number, open: (x: number) => boolean): AguasBit[] {
  const bits: AguasBit[] = [];
  for (let dx = -EEL.long / 2; dx < EEL.long / 2; dx += EEL.bit) {
    const at = Math.round(x + dx);
    if (!open(at) || !open(at + EEL.bit - 1)) continue;
    const thick = 2 + Math.round(4 * (1 - (2 * dx) / EEL.long) * (1 + (2 * dx) / EEL.long));
    const y = Math.round(a.y + 2 - lift + 2.6 * Math.sin(dx / 6 - clock / 9) - thick / 2);
    bits.push({ x: at, y: y - 1, w: EEL.bit, h: thick + 2, tone: 'eelDark', alpha }, { x: at, y, w: EEL.bit, h: thick, tone: 'eel', alpha });
    if (thick > 3) bits.push({ x: at, y, w: EEL.bit, h: 1, tone: 'eelLight', alpha });
  }
  return bits;
}

/** Her body upright, from `up` px over the cloud down into the torn mist, her jaws open at its top. It winds a little, inside the box that hurts. She has no eyes. */
function eelUp(a: Anguila, x: number, up: number, alpha: number): AguasBit[] {
  const w = ANGUILA.width;
  const x0 = Math.round(x - w / 2);
  const top = Math.round(a.y - up);
  const tall = Math.round(up) + 6;
  const bits: AguasBit[] = [];
  for (let y = 0; y < tall; y += 2) {
    // The head fills the box; below it the body is thinner and winds from side to side.
    const head = y < 10;
    const wide = head ? (y < 2 ? w : w - 2 + (y < 6 ? 2 : 0)) : w - 4;
    const at = x0 + Math.round((w - wide) / 2 + (head ? 0 : 1.6 * Math.sin((a.y - up + y) / 7)));
    const h = Math.min(2, tall - y);
    bits.push({ x: at, y: top + y, w: wide, h, tone: 'eelDark', alpha }, { x: at + 1, y: top + y, w: wide - 3, h, tone: 'eel', alpha }, { x: at + 2, y: top + y, w: 2, h, tone: 'eelLight', alpha });
    if (!head && y % 8 === 2) bits.push({ x: at + 6, y: top + y, w: wide - 7, h: 1, tone: 'eelDark', alpha: alpha * 0.7 });
  }
  // The open mouth between two jaws with a tooth each, and the mist she tears up round her.
  for (const [y, gap, h] of [[0, 3, 4], [4, 4, 2], [6, 5, 2]] as const) if (y + h <= tall) bits.push({ x: x0 + gap, y: top + y, w: w - 2 * gap, h, tone: 'mouth', alpha });
  bits.push({ x: x0 + 3, y: top, w: 1, h: 2, tone: 'mistLight', alpha }, { x: x0 + w - 4, y: top, w: 1, h: 2, tone: 'mistLight', alpha });
  for (const [dx, dy, size] of [[-2, -3, 6], [w - 5, -4, 7], [3, 0, 8], [6, -7, 3]] as const) if (up > 12) bits.push({ x: x0 + dx, y: a.y + dy, w: size, h: size, tone: 'mistLight', alpha: alpha * 0.9 });
  return bits;
}

/**
 * GDD-ENM-06: an Anguila: her line in the mist, higher the longer he stands still; the mist whirling, with bubbles as high as she is about to
 * reach; her strike; her going down again; and her flight down into the salt.
 */
export function eelBits(a: Anguila, s: AnguilaState, clock: number, open: (x: number) => boolean): AguasBit[] {
  if (s.phase === 'strike') return eelUp(a, s.x, s.up, 1);
  if (s.phase === 'gone') {
    if (s.t < EEL.fleeSteps) return eelLine(a, s.x, clock * 3, -1.6 * s.t, 1 - s.t / EEL.fleeSteps, open);
    // Back in the mist for the last of it, a little at a time.
    const back = 1 - (ANGUILA.goneSteps - s.t) / EEL.fleeSteps;
    return back > 0 ? eelLine(a, s.x, clock, -4, back, open) : [];
  }
  if (s.phase === 'settle' && s.t < EEL.sinkSteps) return eelUp(a, s.x, 1.5 * TILE * (1 - s.t / EEL.sinkSteps), 0.55);
  if (s.phase !== 'whirl') return eelLine(a, s.x, clock, s.phase === 'follow' ? Math.min(3, s.still / 10) : -2, 1, open);
  const bits: AguasBit[] = [];
  const grown = s.t / ANGUILA.whirlSteps;
  // Three arms that turn faster and closer, dark over light.
  for (let arm = 0; arm < 3; arm++) {
    for (let k = 0; k < 7; k++) {
      const r = (30 - 13 * grown) * (0.35 + 0.65 * (k / 6));
      const angle = s.t * (0.16 + 0.12 * grown) + (arm * Math.PI * 2) / 3 - k * 0.3;
      const x = Math.round(s.x + r * Math.cos(angle));
      if (!open(x) || !open(x + 3)) continue;
      const y = Math.round(a.y - 1 + 0.38 * r * Math.sin(angle));
      bits.push({ x, y: y + 1, w: 4, h: 2, tone: 'eelDark' }, { x, y, w: 3, h: 1, tone: k > 3 ? 'mistLight' : 'eel' });
    }
  }
  // Bubbles up to where she will reach.
  const high = ANGUILA.height * Math.min(1, s.t / 14);
  for (let i = 0; i < 8; i++) {
    const at = ((i / 8) * ANGUILA.height + s.t * 1.5) % ANGUILA.height;
    if (at <= high) bits.push({ x: Math.round(s.x - ANGUILA.width / 2 + 1 + (ANGUILA.width - 4) * scatter(i)), y: Math.round(a.y - 6 - at), w: 2 + (i % 2), h: 2 + (i % 2), tone: 'bubble', alpha: 0.85 });
  }
  return bits;
}

/** GDD-WLD-30: how long the straws shiver after a stroke of the bell, steps; how long and wide they are, px; how fast they grow back, how long their landing shows, and how fast the dust falls, px a step, slowest and fastest. */
export const RAIN = { shiverSteps: 12, shortest: 9, perTile: 3, growSteps: 120, landSteps: 12, dust: [2.2, 3.4] } as const;

/** How many steps ago the bell tolled on step `t` of a round, and which stroke it was, from 1; or null. */
function stroke(t: number): { readonly since: number; readonly nth: number } | null {
  if (t < 1 || t > LLUVIA.strokes * LLUVIA.beatSteps) return null;
  return { since: (t - 1) % LLUVIA.beatSteps, nth: Math.floor((t - 1) / LLUVIA.beatSteps) + 1 };
}

/** GDD-WLD-30: how far the water's surface trembles at `x`, px: a little right after each stroke of the bell. */
export function trembleAt(x: number, lluvias: readonly Lluvia[], rounds: readonly number[]): number {
  for (const [i, l] of lluvias.entries()) {
    const s = stroke(rounds[i]!);
    if (s && s.since < RAIN.shiverSteps && x >= l.col0 * TILE && x < (l.col1 + 1) * TILE) return (Math.floor(x / 4) + Math.floor(s.since / 3)) % 2 === 0 ? 1 : -1;
  }
  return 0;
}

/** Three straws a tile, `x` and width: the middle one the thickest. */
const inTile = (col: number, k: number): { readonly x: number; readonly w: number } => ({ x: col * TILE + Math.round((k + 0.5) * (TILE / RAIN.perTile)) - 1, w: k === 1 ? 3 : 2 });

/** GDD-WLD-30: a stretch's straws on step `t` of its round, columns `from` to `to` (px) only: hanging, shivering when the bell tolls, falling, landing and growing again. `world` knows the water, which stops them. */
export function rainBits(world: TileGrid, l: Lluvia, t: number, from: number, to: number): AguasBit[] {
  const bits: AguasBit[] = [];
  const roof = l.row0 * TILE;
  const rung = stroke(t);
  for (let col = Math.max(l.col0, Math.floor(from / TILE)); col <= Math.min(l.col1, Math.floor(to / TILE)); col++) {
    if (world.solidTile(col, l.row0)) continue;
    const falls = fallsAt(l, col);
    const grown = t < falls ? 1 : Math.min(1, (t - falls) / Math.min(RAIN.growSteps, l.every - falls));
    const shake = rung && rung.since < RAIN.shiverSteps ? (Math.floor(rung.since / 2) % 2 === 0 ? 1 : -1) * (rung.nth === LLUVIA.strokes ? 2 : 1) : 0;
    for (let k = 0; k < RAIN.perTile; k++) {
      const { x, w } = inTile(col, k);
      const whole = k === 1 ? LLUVIA.length : RAIN.shortest + (LLUVIA.length - RAIN.shortest) * 0.8 * scatter(col * 3 + k);
      const h = Math.max(2, Math.round(whole * grown));
      bits.push({ x: x + shake, y: roof, w, h, tone: 'straw' }, { x: x + shake, y: roof, w: 1, h, tone: 'strawLight' }, { x, y: roof, w, h: Math.min(3, h), tone: 'strawDark' });
    }
    const falling = strawsAt(l, col, t, world);
    const floor = strawFloor(l, col, world);
    // Dust shaken loose by each stroke, which falls ahead of the straws the whole way down: the warning where the roof is out of sight.
    for (let nth = 0; nth < LLUVIA.strokes; nth++) {
      const y = roof + 6 + Math.round((t - 1 - nth * LLUVIA.beatSteps) * (RAIN.dust[0] + (RAIN.dust[1] - RAIN.dust[0]) * scatter(col * 7 + nth * 5)));
      if (t > nth * LLUVIA.beatSteps && y < floor - 3) bits.push({ x: col * TILE + Math.round(13 * scatter(col * 3 + nth * 5)), y, w: 1 + (nth % 2), h: 3, tone: 'straw', alpha: 0.6 });
    }
    if (falling) {
      for (let k = 0; k < RAIN.perTile; k++) {
        const { x, w } = inTile(col, k);
        const y = falling.y0 + (k === 1 ? 0 : Math.min(falling.y1 - falling.y0 - 1, 3 + Math.round(8 * scatter(col * 5 + k))));
        bits.push({ x, y, w, h: falling.y1 - y, tone: 'straw' }, { x, y, w: 1, h: falling.y1 - y, tone: 'strawLight' });
        bits.push({ x: x + w - 1, y: Math.max(y, falling.y1 - 3), w: 1, h: Math.min(3, falling.y1 - y), tone: 'strawDark' });
      }
    }
    // Where they land: drops off the water, chips off rock.
    const since = t - falls + 1 - Math.ceil((floor - roof) / (LLUVIA.speed * STEP));
    if (t >= falls && since >= 0 && since < RAIN.landSteps) {
      const wet = !world.solidTile(col, floor / TILE);
      for (let k = 0; k < 4; k++) {
        const side = k % 2 === 0 ? 1 : -1;
        const up = (2 + 2.2 * scatter(col + k * 3)) * since - 0.24 * since * since;
        if (up > 0) bits.push({ x: Math.round(col * TILE + 8 + side * (2 + since * (0.4 + scatter(col * 5 + k)))), y: Math.round(floor - up), w: 2, h: 2, tone: wet ? 'drop' : 'straw', alpha: 1 - since / RAIN.landSteps });
      }
    }
  }
  return bits;
}

/** A line from point to point, `w` px thick, in one tone, as squares laid close enough to touch. */
function stroked(points: readonly (readonly [number, number])[], w: number, tone: AguasTone, thinTo = w): AguasBit[] {
  const bits: AguasBit[] = [];
  const count = points.length - 1;
  points.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = points[i]!;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let k = 0; k <= steps; k++) {
      const size = Math.max(1, Math.round(w + (thinTo - w) * ((i + k / steps) / count)));
      bits.push({ x: Math.round(ax + ((bx - ax) * k) / steps - size / 2), y: Math.round(ay + ((by - ay) * k) / steps - size / 2), w: size, h: size, tone });
    }
  });
  return bits;
}

/** A bone from point to point: a dark edge, its body, and light along its top. */
function bone(points: readonly (readonly [number, number])[], w: number, thinTo = w): AguasBit[] {
  const lit = points.map(([x, y]) => [x, y - w / 3] as const);
  return [...stroked(points, w + 2, 'boneDark', thinTo + 2), ...stroked(points, w, 'bone', thinTo), ...stroked(lit, 1, 'boneLight')];
}

/** The giant sloth asleep on her side, her head on her paws, in a box 80 x 38, standing on its bottom edge (GDD-VIS-04: an animal's bones, never a person's). */
function slothBones(): AguasBit[] {
  const spine = [[14, 21], [20, 12], [30, 7], [41, 6], [51, 10], [58, 18], [63, 25]] as const;
  const bits = bone([[13, 24], [6, 30], [1, 36]], 5, 2);
  // The ribs hang from the spine and bend back in.
  for (const [x, y, long] of [[26, 9, 17], [31, 7, 21], [36, 6, 23], [41, 6, 23], [46, 8, 20], [51, 10, 15]] as const) bits.push(...bone([[x, y], [x - 3, y + long * 0.5], [x + 1, y + long]], 2, 1));
  bits.push(...bone(spine, 4));
  // The haunch, the hind leg folded under it, the arm and its three long claws.
  bits.push(...bone([[11, 21], [18, 24]], 10), ...bone([[17, 26], [31, 31]], 6, 5), ...bone([[31, 32], [16, 35]], 5, 4));
  bits.push(...bone([[54, 15], [49, 30]], 5, 4), ...bone([[49, 31], [62, 35]], 4));
  for (const [dy, long] of [[33, 9], [35, 11], [36, 8]] as const) bits.push(...stroked([[63, dy], [63 + long, dy + 1]], 1, 'boneLight'));
  // The skull: a long low box, the eye's hole, the jaw a line.
  bits.push(...bone([[64, 25], [72, 27]], 9, 7), ...bone([[72, 28], [77, 30]], 5));
  bits.push({ x: 66, y: 23, w: 3, h: 3, tone: 'boneDark' }, { x: 77, y: 27, w: 2, h: 2, tone: 'boneDark' }, { x: 67, y: 31, w: 11, h: 1, tone: 'boneDark' });
  return bits;
}

/** A filled ellipse round (`cx`, `cy`), a row of pixels at a time. */
function oval(cx: number, cy: number, rx: number, ry: number, tone: AguasTone): AguasBit[] {
  return Array.from({ length: 2 * ry + 1 }, (_, i): AguasBit => {
    const half = Math.max(1, Math.round(rx * Math.sqrt(1 - ((i - ry) / (ry + 0.5)) ** 2)));
    return { x: cx - half, y: cy - ry + i, w: 2 * half, h: 1, tone };
  });
}

/** A gomphothere's long low skull and its two long tusks, in a box 112 x 80, standing on its bottom edge. One small eye and no teeth: nothing in it may look like a person's (GDD-VIS-04). */
function tuskBones(): AguasBit[] {
  const bits = bone([[46, 60], [66, 55], [86, 39], [101, 12]], 6, 2);
  // The long lower jaw with its own short flat tusks, then the back of the head, the brow and the snout: dark edges first, then the bone, its shade and its light.
  bits.push(...bone([[12, 70], [30, 76], [58, 75]], 6, 4), ...stroked([[58, 74], [72, 71]], 3, 'boneLight', 2));
  const lumps = [[15, 60, 13, 11], [30, 58, 16, 9], [45, 62, 11, 7]] as const;
  for (const [x, y, rx, ry] of lumps) bits.push(...oval(x, y, rx + 1, ry + 1, 'boneDark'));
  for (const [x, y, rx, ry] of lumps) bits.push(...oval(x, y, rx, ry, 'boneShade'));
  for (const [x, y, rx, ry] of lumps) bits.push(...oval(x, y - 2, rx - 1, ry - 2, 'bone'));
  bits.push(...oval(14, 52, 7, 1, 'boneLight'), ...oval(30, 51, 9, 1, 'boneLight'));
  // The cheek's arch over a long hollow, and the eye.
  bits.push(...stroked([[12, 64], [22, 66], [32, 64]], 3, 'boneDark', 2), ...oval(37, 57, 2, 2, 'boneDark'));
  bits.push(...bone([[48, 65], [70, 64], [92, 52], [108, 32]], 7, 2));
  return bits;
}

/** A drowned tree, a bare dark shape `tall` px high and `wide` across, its trunk leaning one way and its branches gone to stumps. */
function treeBits(wide: number, tall: number, seed: number): AguasBit[] {
  const lean = (scatter(seed) - 0.5) * wide * 0.4;
  const mid = wide / 2;
  const at = (up: number): readonly [number, number] => [mid + lean * up + 2 * Math.sin(up * 7 + seed), tall * (1 - up)];
  const trunk = [0, 0.25, 0.5, 0.75, 1].map(at);
  const bits: AguasBit[] = [];
  for (const [k, up] of [0.3, 0.45, 0.58, 0.72, 0.86].entries()) {
    const [x, y] = at(up);
    const side = (k + seed) % 2 === 0 ? 1 : -1;
    const long = (mid - 3) * (1 - 0.55 * up) * (0.7 + 0.3 * scatter(seed + k * 4));
    bits.push(...stroked([[x, y], [x + side * long * 0.6, y - long * 0.45], [x + side * long, y - long * 1.05]], 4 - 2 * up, 'tree', 1));
  }
  bits.push(...stroked(trunk, 7, 'tree', 2), ...stroked(trunk.map(([x, y]) => [x - 1.5, y] as const), 1, 'treeLight'));
  return bits;
}

/** The size each kind of bones is drawn in, px; a tree fills its box. */
export const HUNDIDOS = { perezoso: { w: 80, h: 38 }, colmillos: { w: 112, h: 80 } } as const;

/** GDD-WLD-28: a drowned thing, its foot on the bottom of its box of tiles, in the middle of it. */
export function hundidoBits(h: Hundido): AguasBit[] {
  const wide = (h.col1 - h.col0 + 1) * TILE;
  const tall = (h.row1 - h.row0 + 1) * TILE;
  const size = h.kind === 'arbol' ? { w: wide, h: tall } : HUNDIDOS[h.kind];
  const x = h.col0 * TILE + Math.round((wide - size.w) / 2);
  const y = (h.row1 + 1) * TILE - size.h;
  const bits = h.kind === 'arbol' ? treeBits(wide, tall, h.col0) : h.kind === 'perezoso' ? slothBones() : tuskBones();
  return bits.map((b) => ({ ...b, x: b.x + x, y: b.y + y }));
}
