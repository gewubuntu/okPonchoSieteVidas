// GDD-WLD-28, GDD-WLD-24, GDD-WLD-30, GDD-ENM-06: what 5-3's things look like, worked out without Phaser: the cloud over the salt and how it opens,
// the Anguila in it, which frame of her sheets she shows and where (`scripts/art/enemies5/anguila.mjs`), and the straws that hang, shiver and fall. `CenoteThings.ts` draws
// them; the bones and the drowned trees are in the level's picture (`scripts/art/cenote/hundidos.mjs`).
import { ANGUILA, CENOTE_ANIMALS, LLUVIA, STEP, TILE } from '../config/tuning';
import type { Anguila, AnguilaState } from '../sim/anguila';
import { fallsAt, strawFloor, strawsAt, type Lluvia } from '../sim/lluvia';
import type { Level } from '../sim/run';
import type { TileGrid } from '../sim/tilemap';
import { CENOTE_FX_STEPS, type CenoteFx } from './cenoteLook';
import { CENOTE } from './cenotePalette';
import type { Bit, Pose } from './rioLook';

/** The colours of 5-3's things. */
export const AGUAS_COLOURS = {
  mist: CENOTE.foam, mistLight: CENOTE.foam, mistShade: CENOTE.glint, eel: CENOTE.flesh, eelDark: CENOTE.wine, bubble: CENOTE.foam,
  straw: CENOTE.lit, strawLight: CENOTE.bone, strawDark: CENOTE.shade, drop: CENOTE.foam,
} as const;
export type AguasTone = keyof typeof AGUAS_COLOURS;
export type AguasBit = Bit<AguasTone>;

/** The same scatter for every shape: a fraction, 0 to 1, for the number `i`, so nothing here is random. */
const scatter = (i: number): number => ((i * 37) % 17) / 16;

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

/** How many steps the Anguila shows going down after a strike and when scared off. */
export const EEL = { sinkSteps: 10, fleeSteps: 30 } as const;

/** How she is drawn: a frame of her winding or her striking, see-through by `alpha`; `left` and `right`, how much of the frame is cut off at each side, where rock is; `tall`, how much of it from its top is drawn. */
export interface EelPose extends Pose {
  readonly sheet: 'anguila' | 'strike';
  readonly alpha: number;
  readonly left: number;
  readonly right: number;
  readonly tall: number;
}

/** Her back in the mist, `lift` px higher than it rests. */
function winding(a: Anguila, s: AnguilaState, clock: number, lift: number, alpha: number, flip: boolean, open: (x: number) => boolean): EelPose {
  const { w, h, x, y, windSteps } = CENOTE_ANIMALS.anguila;
  const x0 = Math.round(s.x) - x;
  let left = 0;
  let right = 0;
  for (let dx = x; dx >= 0; dx--) if (!open(x0 + dx)) { left = dx + 1; break; }
  for (let dx = x; dx < w; dx++) if (!open(x0 + dx)) { right = w - dx; break; }
  return { sheet: 'anguila', frame: Math.floor(clock / windSteps) % 4, x: x0, y: Math.round(a.y - lift) - y, flip, alpha, left, right, tall: h };
}

/** Upright, `up` px over the cloud, her foot in the torn mist. */
function rearing(a: Anguila, s: AnguilaState, up: number, clock: number, alpha: number): EelPose {
  const { h, x, y, windSteps } = CENOTE_ANIMALS.strike;
  return { sheet: 'strike', frame: Math.floor(clock / windSteps) % 2, x: Math.round(s.x) - x, y: Math.round(a.y - up) - y, flip: false, alpha, left: 0, right: 0, tall: Math.min(h, Math.round(up) + 8) };
}

/**
 * GDD-ENM-06: an Anguila: her back in the mist, higher the longer he stands still, her head to him (`flip`, he is at her left); her strike; her going down again; and her
 * flight down into the salt. Null while only the whirling mist is seen, or nothing.
 */
export function eelPose(a: Anguila, s: AnguilaState, clock: number, flip: boolean, open: (x: number) => boolean): EelPose | null {
  if (s.phase === 'strike') return rearing(a, s, s.up, clock, 1);
  if (s.phase === 'gone') {
    if (s.t < EEL.fleeSteps) return winding(a, s, clock * 3, -1.6 * s.t, 1 - s.t / EEL.fleeSteps, flip, open);
    // Back in the mist for the last of it, a little at a time.
    const back = 1 - (ANGUILA.goneSteps - s.t) / EEL.fleeSteps;
    return back > 0 ? winding(a, s, clock, -4, back, flip, open) : null;
  }
  if (s.phase === 'settle' && s.t < EEL.sinkSteps) return rearing(a, s, 1.5 * TILE * (1 - s.t / EEL.sinkSteps), clock, 0.55);
  if (s.phase === 'whirl') return null;
  return winding(a, s, clock, s.phase === 'follow' ? Math.min(3, s.still / 10) : -2, 1, flip, open);
}

/** GDD-ENM-06: what she does to the mist: it whirls, with bubbles as high as she is about to reach, and in her strike it is torn up round her. */
export function eelBits(a: Anguila, s: AnguilaState, open: (x: number) => boolean): AguasBit[] {
  const bits: AguasBit[] = [];
  if (s.phase === 'strike') {
    const [x0, w] = [Math.round(s.x - ANGUILA.width / 2), ANGUILA.width];
    for (const [dx, dy, size] of [[-4, -3, 6], [w - 4, -4, 8], [2, 0, 9], [-7, 1, 4], [w + 3, 1, 4]] as const) if (s.up > 12) bits.push({ x: x0 + dx, y: a.y + dy, w: size, h: size, tone: 'mistLight', alpha: 0.9 });
    return bits;
  }
  if (s.phase !== 'whirl') return bits;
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
