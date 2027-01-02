// GDD-WLD-27, GDD-ENM-06, GDD-WLD-24: what 5-2's things look like, worked out without Phaser: which frame of her sheet the Jicotea and the Dama Blanca show and where
// (`scripts/art/enemies5/`), what the Dama hears and where she will go, the drips, an ojo de agua's bubbles and the hall a splash lights. `CenoteThings.ts` draws them.
import { CENOTE_ANIMALS, DAMA, JICOTEA, STEP, TILE, WATER } from '../config/tuning';
import type { Dama, DamaState, Gotera } from '../sim/dama';
import { shellTop, type Jicotea } from '../sim/jicotea';
import type { Level, RunState } from '../sim/run';
import type { Pool } from '../sim/water';
import { CENOTE } from './cenotePalette';

/** The colours of 5-2's things. */
export const RIO_COLOURS = { sound: CENOTE.foam, drop: CENOTE.foam, bubble: CENOTE.foam, worm: CENOTE.glint } as const;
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

/** Which frame of an animal's sheet is drawn, and where its frame's top left corner is, game px; `flip`, facing left. */
export interface Pose {
  readonly frame: number;
  readonly x: number;
  readonly y: number;
  readonly flip: boolean;
}

/** The Jicotea's frames, in her sheet's order. */
export const JICOTEA_LOOKS = ['sleep0', 'sleep1', 'level', 'sink', 'rise'] as const;
/** GDD-ENM-06: a Jicotea at count `t`: asleep with her head on the water, which nods; ridden, awake, her flippers out on the way down and under her on the way up. */
export function jicoteaPose(def: Jicotea, t: number, clock: number): Pose {
  const top = shellTop(def, t);
  const { x, y, nodSteps } = CENOTE_ANIMALS.jicotea;
  const look = t === 0 ? (clock % (2 * nodSteps) < nodSteps ? 'sleep0' : 'sleep1') : t <= JICOTEA.downSteps ? 'sink' : t <= JICOTEA.downSteps + JICOTEA.bottomSteps ? 'level' : 'rise';
  return { frame: JICOTEA_LOOKS.indexOf(look), x: Math.round(top.x) - x, y: Math.round(top.y) - y, flip: false };
}

/** The Dama's frames, two to each thing she does. */
export const DAMA_LOOKS = ['calm0', 'calm1', 'hear0', 'hear1', 'rush0', 'rush1'] as const;
/** GDD-ENM-06: a Dama Blanca: at home she sways and her feelers hang; when she hears, they stand out; in her rush they lie back. */
export function damaPose(def: Dama, s: DamaState, clock: number): Pose {
  const { x, y, swimSteps, hearSteps } = CENOTE_ANIMALS.dama;
  const calm = s.phase === 'idle' || s.phase === 'home';
  const [first, every] = s.phase === 'hears' ? [2, hearSteps] : s.phase === 'rush' ? [4, swimSteps[1]] : [0, swimSteps[0]];
  return { frame: first + (Math.floor(clock / every) % 2), x: Math.round(s.x) - x, y: Math.round(def.y + (calm ? 1.4 * Math.sin(clock / 28) : 0)) - y, flip: s.dir < 0 };
}

/**
 * GDD-ENM-06: what a Dama Blanca does to the water: when she hears, rings of sound stand before her and dashes show the lane she is about to take; in her rush lines
 * follow her.
 */
export function damaBits(def: Dama, s: DamaState): Bit[] {
  const nose = Math.round(s.x) + (s.dir * DAMA.width) / 2;
  const y = Math.round(def.y - DAMA.height / 2);
  /** A bit `dx` px before her nose, `w` long. */
  const ahead = (dx: number, dy: number, w: number, h = 1, alpha = 1): Bit => ({ x: s.dir < 0 ? nose - dx - w : nose + dx, y: y + dy, w, h, tone: 'sound', alpha });
  if (s.phase === 'rush') return ([[8, 2, 16], [14, 5, 26], [9, 8, 18]] as const).map(([back, dy, w]) => ahead(-DAMA.width - back - w, dy, w, 1, 0.5));
  if (s.phase !== 'hears') return [];
  const bits: Bit[] = [];
  // Three rings one after another, each taller and further off.
  for (let k = 0; k < 3; k++) {
    const at = (s.t + k * 5) % 15;
    const tall = 6 + at;
    bits.push(ahead(13 + at, 5 - Math.floor(tall / 2), 1, tall, 1 - at / 18));
  }
  // The lane to where she will stop, dashed.
  const end = s.to + s.dir * DAMA.pastPx;
  for (let px = 16; px < Math.abs(end - s.x) - DAMA.width / 2; px += 12) bits.push(ahead(px, 5, 6, 1, 0.45));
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
