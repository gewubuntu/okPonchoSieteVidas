// GDD-WLD-27, GDD-ENM-06, GDD-WLD-24, GDD-WLD-25: what 5-2's things look like, worked out without Phaser: the Jicotea and the Dama Blanca, the
// drips, an ojo de agua's bubbles, the hanging roots, the upright crusts and the hall a splash lights. Plain pixel shapes until World 5 is
// drawn (Open Question 73). `CenoteThings.ts` draws them.
import { DAMA, JICOTEA, STEP, TILE, WATER } from '../config/tuning';
import type { Dama, DamaState, Gotera } from '../sim/dama';
import { shellTop, type Jicotea } from '../sim/jicotea';
import type { Muro } from '../sim/laja';
import type { Level, RunState } from '../sim/run';
import type { Pool } from '../sim/water';

/** The colours of 5-2's things. */
export const RIO_COLOURS = {
  shell: 0x5f7d3f, shellLight: 0x8fae57, shellDark: 0x35491f, rim: 0xd9c46a, belly: 0xe9dca6, skin: 0x7ea36b, skinDark: 0x4d6b43, stripe: 0xf0dc6e, eye: 0x1d2418, eyeWhite: 0xfffbe8,
  fish: 0xfff1ec, fishShade: 0xf2c6bc, fin: 0xf0a59b, gill: 0xd9857b, feeler: 0xffd9d0, sound: 0xe6fffa,
  drop: 0xcff7f2, bubble: 0xe6fffa, rootDark: 0x3a281a, root: 0x5e4329, rootLight: 0x86633f, wall: 0xf0d9a4, wallLight: 0xfff3cf, wallDark: 0xb98a4c, crack: 0x6e4a26, worm: 0x9ff5e6,
} as const;
export type RioTone = keyof typeof RIO_COLOURS;

/** A rectangle of one colour, in game px. */
export interface Bit<Tone extends string = RioTone> {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly tone: Tone;
  readonly alpha?: number;
}

/** The same scatter for every shape: a fraction, 0 to 1, for the number `i`, so nothing here is random. */
const scatter = (i: number): number => ((i * 37) % 17) / 16;
/** A wilder scatter for many: no two neighbours in a row. */
const strew = (i: number): number => ((i * i * 31 + i * 57 + 11) % 211) / 211;

/** A drawing in letters, each a tone, `.` nothing: its bits, runs of one letter in a row, its top left corner at (`x`, `y`), turned round with `left`. */
function sprite(rows: readonly string[], tones: Readonly<Record<string, RioTone>>, x: number, y: number, left: boolean): Bit[] {
  return rows.flatMap((row, r) =>
    [...row.matchAll(/([^.])\1*/g)].map((run) => ({ x: x + (left ? row.length - run.index - run[0].length : run.index), y: y + r, w: run[0].length, h: 1, tone: tones[run[1]!]! })),
  );
}

/** The shell from above its rim to its belly, JICOTEA.width x JICOTEA.height. */
const SHELL = [
  '.......dddddddddddddddddddddd.......',
  '....dddllllllllllllllllllllllddd....',
  '..ddlllllldlllllllldlllllllldlllldd.',
  '.dllllllldgllllllldglllllllldgllllld',
  '.dggggggdggggggggdggggggggggdggggggd',
  'dgggggggdggggggggdggggggggggdggggggd',
  'dggggggdggggggggdgggggggggggdggggggd',
  'dgggggdgggggggggdggggggggggggdgggggd',
  'dggggdggggggggggdggggggggggggdgggggd',
  'dddddddddddddddddddddddddddddddddddd',
  '.rrrdrrrrdrrrrdrrrrdrrrrdrrrrdrrrrd.',
  '..bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb..',
  '....bbbbbbbbbbbbbbbbbbbbbbbbbbbb....',
  '........bbbbbbbbbbbbbbbbbbbb........',
] as const;
const SHELL_TONES = { d: 'shellDark', l: 'shellLight', g: 'shell', r: 'rim', b: 'belly' } as const;
/** Her head, facing right: asleep, her eye a line; and awake. */
const HEAD_ASLEEP = ['...ssss...', '.ssssssss.', 'ssssssssss', 'yyyyskkkss', 'ssssssssss', 'yyyyssDDD.', '.ssssss...'] as const;
const HEAD_AWAKE = ['...sswww..', '.ssswwkks.', 'ssssswkkss', 'yyyysswsss', 'ssssssssss', 'yyyysDDDD.', '.ssssss...'] as const;
const HEAD_TONES = { s: 'skin', y: 'stripe', k: 'eye', w: 'eyeWhite', D: 'skinDark' } as const;

/** GDD-ENM-06: a Jicotea at count `t`: asleep with her head on the water; ridden, awake, her flippers up on the way down and down on the way up. */
export function jicoteaBits(def: Jicotea, t: number, clock: number): Bit[] {
  const top = shellTop(def, t);
  const awake = t > 0;
  // Asleep she breathes: her head goes down a px and comes up, every 3 s.
  const nod = awake ? 2 : clock % 180 < 90 ? 0 : 1;
  const x = Math.round(top.x);
  const y = Math.round(top.y);
  const rising = t > JICOTEA.downSteps + JICOTEA.bottomSteps;
  const beat = awake ? (rising ? 3 : -3) : 0;
  const flipper = (at: number, w: number): Bit[] => [
    { x: at, y: y + 10 + beat, w, h: 3, tone: 'skin' },
    { x: at + 1, y: y + 13 + beat, w: w - 2, h: 1, tone: 'skinDark' },
  ];
  return [
    ...flipper(x - 2, 9),
    ...flipper(x + JICOTEA.width - 8, 9),
    { x: x - 4, y: y + 9, w: 6, h: 2, tone: 'skin' },
    ...sprite(SHELL, SHELL_TONES, x, y, false),
    ...sprite(awake ? HEAD_AWAKE : HEAD_ASLEEP, HEAD_TONES, x + JICOTEA.width - 4, y + nod, false),
  ];
}

/** The Dama Blanca facing right, DAMA.width x DAMA.height, her tail to one side and the other. She has no eyes. */
const FISH = [
  ['.........aaa..........', '.......aaaaaaaa.......', 'a....ffffffffffff.....', 'aa.fffffffffffgfff....', 'aaaffffffffffffgfffff.', '.aaffffffffffffgffffff', 'aa.sffffffffffgfffffk.', 'a...sssssffffffffff...', '......sssssssssss.....', '.......aa....aa.......'],
  ['.........aaa..........', 'a......aaaaaaaa.......', 'aa...ffffffffffff.....', 'aaafffffffffffgfff....', '.aaffffffffffffgfffff.', 'aaaffffffffffffgffffff', 'aa.sffffffffffgfffffk.', '....sssssffffffffff...', '......sssssssssss.....', '........aa....aa......'],
] as const;
const FISH_TONES = { f: 'fish', s: 'fishShade', a: 'fin', g: 'gill', k: 'gill' } as const;

/**
 * GDD-ENM-06: a Dama Blanca. At home she sways and her feelers hang; when she hears, they snap out to where it came from, rings of sound
 * stand before them and dashes show the lane she is about to take; in her rush they lie back and lines follow her.
 */
export function damaBits(def: Dama, s: DamaState, clock: number): Bit[] {
  const left = s.dir < 0;
  const fast = s.phase === 'rush';
  const calm = s.phase === 'idle' || s.phase === 'home';
  const x = Math.round(s.x - DAMA.width / 2);
  const y = Math.round(def.y - DAMA.height / 2 + (calm ? 1.4 * Math.sin(clock / 28) : 0));
  const frame = FISH[Math.floor(clock / (fast ? 3 : 14)) % 2]!;
  const nose = left ? x : x + DAMA.width;
  /** A bit `dx` px before her nose, `w` long. */
  const ahead = (dx: number, dy: number, w: number, tone: RioTone, h = 1, alpha = 1): Bit => ({ x: left ? nose - dx - w : nose + dx, y: y + dy, w, h, tone, alpha });
  const bits = sprite(frame, FISH_TONES, x, y, left);
  if (s.phase === 'hears') {
    bits.push(ahead(-2, 4, 9, 'feeler'), ahead(-2, 7, 9, 'feeler'), ahead(6, 3, 3, 'feeler'), ahead(6, 8, 3, 'feeler'));
    // Three rings one after another, each taller and further off.
    for (let k = 0; k < 3; k++) {
      const at = (s.t + k * 5) % 15;
      const tall = 6 + at;
      bits.push(ahead(10 + at, 5 - Math.floor(tall / 2), 1, 'sound', tall, 1 - at / 18));
    }
    // The lane to where she will stop, dashed.
    const end = s.to + s.dir * DAMA.pastPx;
    for (let px = 14; px < Math.abs(end - s.x) - DAMA.width / 2; px += 12) bits.push(ahead(px, 5, 6, 'sound', 1, 0.45));
  } else if (fast) {
    bits.push(ahead(-9, 1, 8, 'feeler'), ahead(-9, 9, 8, 'feeler'));
    for (const [back, dy, w] of [[8, 2, 16], [14, 5, 26], [9, 8, 18]] as const) bits.push(ahead(-DAMA.width - back - w, dy, w, 'sound', 1, 0.5));
  } else {
    bits.push(ahead(-2, 7, 3, 'feeler'), ahead(0, 8, 2, 'feeler'), ahead(1, 9, 1, 'feeler', 3), ahead(-3, 8, 1, 'feeler', 4));
  }
  return bits;
}

/** GDD-ENM-06: how a drip falls: its pull, px/s², and for how many steps it swells on the roof before it lets go. */
export const DRIP = { fall: 900, swellSteps: 45 } as const;

/** The bottom edge of the rock over the drip's place. */
export function roofOver(level: Level, g: Gotera): number {
  const col = Math.floor(g.x / TILE);
  let row = g.y / TILE - 1;
  while (row >= 0 && !level.world.solidTile(col, row)) row--;
  return (row + 1) * TILE;
}

/** GDD-ENM-06: a drip on step `tick`: it swells under the roof at `roof`, and falls so that it is on the water on the step she hears it. */
export function dripBits(g: Gotera, tick: number, roof: number): Bit[] {
  const falls = Math.round(Math.sqrt((2 * (g.y - roof)) / DRIP.fall) / STEP);
  const left = tick < g.first ? g.first - tick : g.every - ((tick - g.first) % g.every);
  if (left > falls + DRIP.swellSteps) return [];
  const x = Math.round(g.x);
  if (left > falls) {
    const size = 1 + Math.floor((3 * (falls + DRIP.swellSteps - left)) / DRIP.swellSteps);
    return [{ x: x - 1, y: roof, w: 3, h: size, tone: 'drop' }];
  }
  const t = (falls - left) * STEP;
  const y = Math.min(g.y - 5, Math.round(roof + (DRIP.fall / 2) * t * t));
  return [{ x, y, w: 1, h: 2, tone: 'drop' }, { x: x - 1, y: y + 2, w: 3, h: 3, tone: 'drop' }];
}

/** GDD-WLD-24: an ojo de agua's bubbles, `perTile` to a tile, each going up its own column at its own speed and round again; none in rock. */
export const OJO = { perTile: 0.6, slowest: 0.6 } as const;
export function ojoBits(level: Level, clock: number, from: number, to: number): Bit[] {
  return (level.ojos ?? []).flatMap((o) => {
    const wide = (o.col1 - o.col0 + 1) * TILE;
    const tall = (o.row1 - o.row0 + 1) * TILE;
    if (o.col0 * TILE > to || o.col0 * TILE + wide < from) return [];
    const n = Math.round(((wide * tall) / TILE / TILE) * OJO.perTile);
    return Array.from({ length: n }, (_, i): Bit => {
      const size = 1 + ((i * 7) % 4);
      const up = WATER.ojo * STEP * clock * (OJO.slowest + (1 - OJO.slowest) * scatter(i + 3)) + strew(i) * tall;
      const x = o.col0 * TILE + 2 + Math.round(strew(i + 77) * (wide - 8)) + Math.round(1.5 * Math.sin(up / 13 + i));
      return { x, y: (o.row1 + 1) * TILE - size - Math.floor(up % tall), w: size, h: size, tone: 'bubble', alpha: size > 2 ? 0.7 : 0.5 };
    }).filter((b) => !level.world.solidTile(Math.floor(b.x / TILE), Math.floor(b.y / TILE)));
  });
}

/** GDD-WLD-27: hanging roots over the solid tiles of `r`: strands 4 px wide, light and dark, winding a little, whose ends hang to its foot and just past it. */
export function rootBits(r: Pool): Bit[] {
  const x0 = r.col0 * TILE;
  const y0 = r.row0 * TILE;
  const wide = (r.col1 - r.col0 + 1) * TILE;
  const tall = (r.row1 - r.row0 + 1) * TILE;
  const bits: Bit[] = [{ x: x0, y: y0, w: wide, h: tall, tone: 'rootDark' }];
  for (let k = 0; k * 4 < wide; k++) {
    const tone: RioTone = k % 3 === 1 ? 'rootLight' : 'root';
    const foot = tall + Math.round(4 * scatter(k * 3 + r.col0)) - 1;
    for (let y = 0; y < foot; y += 4) {
      const wind = Math.round(1.2 * Math.sin(y / 17 + k * 1.9 + r.col0));
      const x = Math.max(x0, Math.min(x0 + wide - 3, x0 + k * 4 + wind));
      bits.push({ x, y: y0 + y, w: y > tall - 4 ? 2 : 3, h: Math.min(4, foot - y), tone });
    }
  }
  return bits;
}

/** GDD-WLD-25: an upright crust, lit at its left, and its three cracks, each across it from side to side. */
export function muroBits(m: Muro): Bit[] {
  const x = m.col0 * TILE;
  const y = m.row0 * TILE;
  const w = (m.col1 - m.col0 + 1) * TILE;
  const h = (m.row1 - m.row0 + 1) * TILE;
  const bits: Bit[] = [{ x, y, w, h, tone: 'wall' }, { x, y, w: 2, h, tone: 'wallLight' }, { x: x + w - 3, y, w: 3, h, tone: 'wallDark' }];
  for (let k = 0; k < 3; k++) {
    const middle = y + Math.round((h * (k + 0.5)) / 3);
    for (let px = 0; px < w; px++) bits.push({ x: x + px, y: middle + Math.round(3 * Math.sin(px / 4 + k * 2)) + (px % 9 < 4 ? 1 : 0), w: 1, h: px < w / 2 ? 2 : 1, tone: 'crack' });
  }
  return bits;
}

/** GDD-WLD-27: a hall lit by a splash: how dark it is, how fast it lights, for how long it is bright and how slowly it goes, in steps. */
export const SALA = { dark: 0.55, lightSteps: 6, brightSteps: 90, fadeSteps: 45 } as const;

/** How many steps ago a splash lit hall `r`, or null when none has or its light is gone; `ago` is what it was a step before. */
export function litAfter(ago: number | null, r: Pool, after: RunState): number | null {
  const p = after.player;
  const inHall = p.x >= r.col0 * TILE && p.x < (r.col1 + 1) * TILE;
  if (after.phase !== 'playing') return null;
  // A second splash in the light keeps it on, with no new flash.
  if (p.water === 'splash' && inHall) return ago === null ? 0 : Math.min(ago, SALA.lightSteps);
  return ago === null || ago + 1 >= SALA.lightSteps + SALA.brightSteps + SALA.fadeSteps ? null : ago + 1;
}

/** How dark a hall is `ago` steps after its splash, as the alpha of the night over it. */
export function hallDark(ago: number | null): number {
  if (ago === null) return SALA.dark;
  if (ago < SALA.lightSteps) return SALA.dark * (1 - ago / SALA.lightSteps);
  return SALA.dark * Math.max(0, (ago - SALA.lightSteps - SALA.brightSteps) / SALA.fadeSteps);
}

/** GDD-WLD-27: the glow-worms under a hall's roof, one to every other column: threads that shine, brighter while it is lit. */
export function wormBits(level: Level, r: Pool, clock: number, ago: number | null): Bit[] {
  const lit = 1 - hallDark(ago) / SALA.dark;
  const bits: Bit[] = [];
  for (let col = r.col0; col <= r.col1; col += 2) {
    if (level.world.solidTile(col, r.row0) || !level.world.solidTile(col, r.row0 - 1)) continue;
    const long = 5 + Math.round(16 * scatter(col));
    const x = col * TILE + Math.round(11 * scatter(col * 3 + 1));
    const alpha = Math.min(1, 0.35 + 0.15 * Math.sin(clock / 40 + col) + 0.5 * lit);
    bits.push({ x, y: r.row0 * TILE, w: 1, h: long, tone: 'worm', alpha: alpha * 0.4 }, { x: x - 1, y: r.row0 * TILE + long, w: 3, h: 3, tone: 'worm', alpha });
  }
  return bits;
}
