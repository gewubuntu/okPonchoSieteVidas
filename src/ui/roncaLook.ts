// GDD-BOS-06, GDD-ART-06: what La Ronca and her arena look like, worked out without Phaser: the bell on her chain and beam, the water she drinks and
// spills, the waves, the rings of her toll, the breaking beam and the raft. `RoncaThings.ts` draws them, herself from her sheet
// (`scripts/art/cenote/ronca.mjs`), the rest in pixel shapes of World 5's colours. Her tells are shapes and movement, never a colour alone (GDD-UI-03).
import { GRAVITY, HITBOX, RONCA, STEP, TILE } from '../config/tuning';
import type { PlayerState } from '../sim/movement';
import { banksGone, boils, clapperY, isFull, ringable, ringLine, roncaTops, waveFloor, type Ronca, type RoncaState } from '../sim/ronca';
import type { TileGrid } from '../sim/tilemap';
import type { Rect } from './cenoteLook';
import { CENOTE, OUTLINE } from './cenotePalette';
import type { Bit } from './rioLook';

export const RONCA_COLOURS = {
  outline: OUTLINE, hot: CENOTE.foam, unlit: CENOTE.near, amber: CENOTE.gold,
  chain: CENOTE.shade, chainLight: CENOTE.stone, chainShade: CENOTE.deep, beam: CENOTE.root, beamLight: CENOTE.stone, beamShade: CENOTE.near, moss: CENOTE.leaf,
  foam: CENOTE.foam, water: CENOTE.glint, deep: CENOTE.teal, dust: CENOTE.lit, shadow: CENOTE.night, light: CENOTE.bone, crack: CENOTE.night, rock: CENOTE.stone, rockLight: CENOTE.lit, rockShade: CENOTE.deep,
} as const;
export type RoncaTone = keyof typeof RONCA_COLOURS;
export type RoncaBit = Bit<RoncaTone>;

const scatter = (i: number): number => ((i * 37) % 17) / 16;
const W = RONCA.width;
const H = RONCA.height;

/** How she is drawn this step: how far each px over her lip leans across, and how far she is off her place. */
export interface Lean {
  /** Px across at her crown, the lip staying where it is; negative to the left. */
  readonly tilt: number;
  readonly dx: number;
}
/** GDD-BOS-06: how she moves in place: she swings after a ring (`rung` steps ago), shakes on her rattling chain, trembles before a toll and tips as she pours. */
export function leanOf(r: RoncaState, rung: number | null): Lean {
  const swing = rung === null || rung > 70 ? 0 : 12 * Math.exp(-rung / 22) * Math.sin(rung / 3.6);
  if (r.mode === 'rattle') return { tilt: swing, dx: r.age % 4 < 2 ? 2 : -2 };
  if (r.mode === 'tremble' || (r.mode === 'bar' && r.age >= RONCA.barSteps - RONCA.telegraphSteps[2])) return { tilt: swing, dx: r.age % 2 === 0 ? 1 : 0 };
  if (r.mode === 'pour') return { tilt: 20 * Math.sin((Math.PI * Math.min(r.age, RONCA.pourSteps)) / RONCA.pourSteps), dx: 0 };
  if (r.mode === 'toll' || (r.mode === 'bar' && r.age < RONCA.tollSteps)) return { tilt: rung === null ? 8 * Math.sin(r.age / 3) : swing, dx: 0 };
  return { tilt: swing, dx: 0 };
}

/** Whether he would ring her from here if nothing else touched him: rising under her mouth, fast enough when gravity has taken its share. Her lip glows then. */
export function wouldRing(player: PlayerState, r: RoncaState): boolean {
  if (!ringable(r) || player.grounded || player.vy >= 0 || Math.abs(player.x - r.x) > (W + HITBOX.width) / 2) return false;
  const hat = player.y - HITBOX.height;
  if (hat < clapperY(r)) return false;
  // Under water nothing slows an open poncho: gravity counts from the surface on.
  const air = Math.max(0, (player.swimming === true ? Math.min(hat, r.surface - HITBOX.height / 2) : hat) - clapperY(r));
  return player.vy * player.vy - 2 * GRAVITY.rising * air >= ringLine(r) ** 2;
}

/** How far the part of her `down` px under her crown's top is off her place, px. */
export const leanAt = (lean: Lean, down: number): number => lean.dx + lean.tilt * Math.max(0, 1 - down / H) ** 1.2;

/** Her frame in `ronca.png`: a row for each way her lip looks, in it the cracks her rings opened. `hot`: he is coming up fast enough. `flash`: just rung. */
export const bellFrame = (r: RoncaState, hot: boolean, flash: boolean): number => 3 * (flash ? 3 : isFull(r) ? 2 : hot ? 1 : 0) + Math.min(2, r.hits);

/** Her clapper, hanging under the lip where he can see what to strike: its frame and how far it has swung, px; null while she is full of water and has none to strike. */
export const clapperPose = (r: RoncaState, lean: Lean, hot: boolean, flash: boolean): { readonly frame: number; readonly dx: number } | null =>
  isFull(r) ? null : { frame: hot || flash ? 1 : 0, dx: Math.round(lean.dx - lean.tilt * 0.45) };

/** What is drawn over her: in phase 3 three studs on her waist, one lit for each ring in a row, and while she is full the drops that fall from her crack. */
export function studBits(r: RoncaState, clock: number, lean: Lean): RoncaBit[] {
  const bits: RoncaBit[] = [];
  const x = Math.round(r.x);
  const top = Math.round(r.y) - H;
  if (r.hits >= 2) {
    const at = x + Math.round(leanAt(lean, 35));
    [-12, 0, 12].forEach((dx, i) => {
      const lit = i < r.peal;
      bits.push({ x: at + dx - 4, y: top + 31, w: 8, h: 8, tone: 'outline' }, { x: at + dx - 3, y: top + 32, w: 6, h: 6, tone: lit ? 'hot' : 'unlit' });
      if (lit) bits.push({ x: at + dx - 1, y: top + 29, w: 2, h: 12, tone: 'hot', alpha: 0.8 }, { x: at + dx - 6, y: top + 34, w: 12, h: 2, tone: 'hot', alpha: 0.8 });
      else bits.push({ x: at + dx - 2, y: top + 33, w: 2, h: 2, tone: 'chain' });
    });
  }
  if (isFull(r)) {
    const drop = (clock * 1.6) % 40;
    bits.push({ x: x + 14, y: top + H + Math.round(drop), w: 2, h: 3, tone: 'water', alpha: 1 - drop / 40 });
  }
  return bits;
}

/** Her chain from the beam (or, once that broke, from the living rock over the screen) down to her crown, and the wheels she slides on. */
export function chainBits(r: RoncaState, lean: Lean): RoncaBit[] {
  const crown = Math.round(r.y) - H + 1;
  const beam = !banksGone(r);
  const x = Math.round(r.x);
  const from = beam ? 6 : -4;
  const bits: RoncaBit[] = [];
  const long = crown - from;
  for (let y = from, i = 0; y < crown; y += 5, i++) {
    const off = Math.round((lean.tilt + lean.dx) * Math.max(0, (y - from) / Math.max(1, long)) + (r.mode === 'rattle' ? (((i + r.age) % 4) - 1.5) * 0.8 : 0));
    const wide = i % 2 === 0;
    bits.push({ x: x + off - (wide ? 3 : 2), y, w: wide ? 6 : 4, h: Math.min(6, crown - y), tone: 'outline' }, { x: x + off - (wide ? 2 : 1), y: y + 1, w: wide ? 4 : 2, h: Math.min(4, Math.max(0, crown - y - 1)), tone: wide ? 'chain' : 'chainShade' });
    if (wide) bits.push({ x: x + off - 2, y: y + 1, w: 1, h: Math.min(3, Math.max(0, crown - y - 1)), tone: 'chainLight' }, { x: x + off, y: y + 2, w: 1, h: Math.min(2, Math.max(0, crown - y - 2)), tone: 'outline' });
  }
  if (beam) for (const dx of [-9, 5]) bits.push({ x: x + dx - 1, y: 0, w: 6, h: 6, tone: 'outline' }, { x: x + dx, y: 1, w: 4, h: 4, tone: 'chain' });
  return bits.filter((b) => b.h > 0);
}

/** The beam's ends, game px. */
const BEAM = { x0: 96, x1: 384, y: 5, h: 9 } as const;
/** A length of old wood: pale along its top, its grain in broken lines, dark beneath and weed on it here and there. */
const plank = (x: number, y: number, w: number, h: number, alpha = 1): RoncaBit[] => [
  { x, y, w, h, tone: 'outline', alpha },
  { x: x + 1, y: y + 1, w: w - 2, h: h - 2, tone: 'beam', alpha },
  { x: x + 1, y: y + 1, w: w - 2, h: 1, tone: 'beamLight', alpha },
  { x: x + 1, y: y + h - 2, w: w - 2, h: 1, tone: 'beamShade', alpha },
  ...Array.from({ length: Math.floor((w - 8) / 11) }, (_, i): RoncaBit => ({ x: x + 4 + i * 11 + Math.round(4 * scatter(i)), y: y + 3 + (i % 3), w: 3 + Math.round(4 * scatter(i + 7)), h: 1, tone: 'beamShade', alpha })),
  ...Array.from({ length: Math.floor((w - 10) / 26) }, (_, i): RoncaBit => ({ x: x + 5 + i * 26 + Math.round(9 * scatter(i + 2)), y, w: 4 + Math.round(5 * scatter(i + 4)), h: 2, tone: 'moss', alpha })),
];
/** The beam across the top; in phase 3 its pieces falling, then nothing but, after a lost life, the one he stands on. */
export function beamBits(def: Ronca, r: RoncaState, clock: number): RoncaBit[] {
  if (!banksGone(r)) {
    const bits = plank(BEAM.x0, BEAM.y, BEAM.x1 - BEAM.x0, BEAM.h);
    for (const x of [BEAM.x0 + 6, BEAM.x1 - 14]) bits.push({ x, y: 0, w: 8, h: BEAM.y + BEAM.h + 2, tone: 'outline' }, { x: x + 2, y: 0, w: 4, h: BEAM.y + BEAM.h, tone: 'chainShade' });
    return bits;
  }
  if (r.mode === 'break') {
    const t = (r.age - RONCA.breakAtSteps) * STEP;
    return [[96, 70, 0], [170, 60, 0.12], [256, 58, 0.05], [318, 66, 0.18]].flatMap(([x, w, late]) => {
      const s = Math.max(0, t - late!);
      const y = BEAM.y + 380 * s * s;
      // Into the water, where it slows and is gone.
      const deep = Math.max(0, y - r.surface);
      return deep > 260 ? [] : plank(x!, Math.round(deep > 0 ? r.surface + deep * 0.25 : y), w!, BEAM.h, Math.max(0, 1 - deep / 260));
    });
  }
  if (r.raft === null) return [];
  const [top] = roncaTops(def, { ...r, raft: 0 });
  const sunk = r.raft / RONCA.raft.sinkSteps;
  return plank(top!.x, Math.round(top!.y + (r.raft === 0 ? Math.sin(clock / 30) : 30 * sunk * sunk)), RONCA.raft.width, 9, 1 - sunk * 0.9);
}

/** The banks and the steps breaking: cracks and falling grit as they give, then lumps of them that sink through the water and are gone. */
export function breakBits(def: Ronca, r: RoncaState): RoncaBit[] {
  if (r.mode !== 'break') return [];
  const t = (r.age - RONCA.breakAtSteps) * STEP;
  return def.banks.flatMap((b, k) => {
    const cols = b.col1 - b.col0 + 1;
    const x0 = b.col0 * TILE;
    const y0 = b.row0 * TILE;
    if (t < 0) {
      const grown = r.age / RONCA.breakAtSteps;
      const tall = Math.min(40, (b.row1 - b.row0 + 1) * TILE - 2);
      // One crack to a tile, from its top down, a jag every 4 px and a short branch here and there.
      return Array.from({ length: cols }, (_, i): RoncaBit[] => {
        const bits: RoncaBit[] = [];
        let x = x0 + 5 + i * TILE + Math.round(6 * scatter(i + k * 3));
        for (let j = 0; j * 4 < tall * grown; j++) {
          const to = x + Math.round(6 * (scatter(j * 5 + i * 7 + k) - 0.5));
          const y = y0 + j * 4;
          bits.push({ x, y, w: j < 4 ? 2 : 1, h: 4, tone: 'crack' }, { x: Math.min(x, to), y: y + 3, w: Math.abs(to - x) + 1, h: 1, tone: 'crack' });
          if (j % 3 === 1) bits.push({ x: to + (i % 2 === 0 ? 1 : -4), y: y + 4, w: 4, h: 1, tone: 'crack' });
          x = to;
        }
        return bits;
      }).flat();
    }
    const life = 1 - (r.age - RONCA.breakAtSteps) / (RONCA.breakSteps - RONCA.breakAtSteps);
    return Array.from({ length: cols * 2 * Math.min(5, b.row1 - b.row0 + 1) }, (_, i): RoncaBit[] => {
      const col = i % (cols * 2);
      const row = Math.floor(i / (cols * 2));
      const size = 5 + (i % 4) * 2;
      const inward = b.col0 < 15 ? 1 : -1;
      const x = Math.round(x0 + col * 8 + inward * 34 * scatter(i) * t);
      const y = Math.round(y0 + row * 16 + (40 + 90 * scatter(i + 5)) * t + 60 * t * t);
      const alpha = Math.min(1, life * 1.6);
      // Its corners knocked off, lit from above.
      return [{ x: x + 1, y, w: size - 2, h: 1, tone: 'rockLight', alpha }, { x, y: y + 1, w: size, h: size - 3, tone: 'rock', alpha }, { x: x + size - 2, y: y + 1, w: 2, h: size - 3, tone: 'rockShade', alpha }, { x: x + 1, y: y + size - 2, w: size - 2, h: 2, tone: 'rockShade', alpha }];
    }).flat();
  });
}

/** The water that is seen: a rectangle per run of columns with one floor, from the surface to the first ground under it. */
export function poolRects(world: TileGrid, def: Ronca, surface: number): Rect[] {
  const rects: { x: number; y: number; w: number; h: number }[] = [];
  for (let col = def.pool.col0; col <= def.pool.col1; col++) {
    let row = Math.floor(surface / TILE);
    if (world.solidTile(col, row)) continue;
    while (!world.solidTile(col, row)) row++;
    const last = rects.at(-1);
    if (last && last.x + last.w === col * TILE && last.y + last.h === row * TILE) last.w += TILE;
    else rects.push({ x: col * TILE, y: surface, w: TILE, h: row * TILE - surface });
  }
  return rects;
}

/** GDD-BOS-06: how far the water's skin at `x` stands off its line besides its own waves, whole px down: it is sucked up to her in the sip, hollows round her as she drinks, shivers before a toll and is thrown up when it boils. */
export function skinAt(r: RoncaState, x: number, clock: number): number {
  const d = Math.abs(x - r.x);
  if (r.mode === 'lower') return Math.round(-(r.age / RONCA.lowerSteps) * 5 * Math.exp(-((d / 40) ** 2)));
  if (r.mode === 'sip') return Math.round(-7 * Math.exp(-((d / 44) ** 2)) + 1.6 * Math.sin(d / 7 + clock / 3));
  if (r.mode === 'drink') return Math.round(9 * Math.exp(-((d / 60) ** 2)) + 1.5 * Math.sin(d / 9 + clock / 3));
  if (r.mode === 'pour') return Math.round(3 * Math.sin(d / 10 - clock / 3));
  if (r.mode === 'tremble' || r.mode === 'toll') return Math.round(1.5 * Math.sin(d / 4 - clock / 1.5));
  if (r.mode !== 'bar') return 0;
  if (boils(r)) return -Math.round(7 + 7 * Math.abs(Math.sin(x / 9 + clock / 2)));
  if (r.age < RONCA.tollSteps || r.age >= RONCA.barSteps - RONCA.telegraphSteps[2]) return Math.round(1.5 * Math.sin(d / 4 - clock / 1.5));
  // The breath before the skin is thrown up: it is drawn down and flat, deeper as the time comes.
  if (r.age < RONCA.boil.from) return Math.round(5 * ((r.age - RONCA.tollSteps) / (RONCA.boil.from - RONCA.tollSteps)));
  return 0;
}

/** A wave, row by row from its crest down to the water: from its back to its front, px ahead of its middle, and where its curl hangs over, if it does. */
const CURL: readonly (readonly [number, number, number?, number?])[] = [
  [-1, 5], [-4, 8], [-6, 10], [-8, 5, 7, 11], [-9, 2, 8, 11], [-11, 1, 9, 11], [-12, 0, 9, 10], [-14, 0], [-15, 0], [-17, 1], [-19, 2], [-21, 3], [-23, 4], [-26, 6], [-29, 8], [-33, 11],
];
/** The waves of La Caída: a curl a tile high with spray behind it, on whatever it runs over. */
export function waveBits(world: TileGrid, def: Ronca, r: RoncaState, clock: number): RoncaBit[] {
  return r.waves.flatMap((w): RoncaBit[] => {
    const floor = waveFloor(world, def, r, w.x);
    if (floor === null) return [];
    const x = Math.round(w.x);
    const span = (from: number, to: number, y: number, h: number, tone: RoncaTone, alpha = 1): RoncaBit => ({ x: x + (w.dir > 0 ? from : -to), y: Math.round(floor) - y, w: to - from, h, tone, alpha });
    const rows = CURL.flatMap(([back, front, curl, tip], i): RoncaBit[] => {
      const y = CURL.length - i;
      const body = i < 3 ? [span(back, front, y, 1, 'foam')] : [span(back, front, y, 1, 'water'), span(back, back + 3, y, 1, 'foam'), span(front - 2, front, y, 1, 'deep', 0.6)];
      return curl === undefined ? body : [...body, span(curl, tip!, y, 1, 'foam')];
    });
    const streak = clock % 6;
    return [...rows, span(-20 + streak, -8 + streak, 6, 1, 'foam', 0.7), span(-26 + streak, -14 + streak, 3, 1, 'foam', 0.6), span(-24 - streak, -21 - streak, 9 + (clock % 3), 2, 'foam', 0.6), span(-34 - streak, -31 - streak, 5 + (clock % 2), 2, 'foam', 0.45)];
  });
}

/** Before she falls: her shadow closes in on the water under her, and dust falls from the beam. */
export function rattleBits(r: RoncaState, floor: number): RoncaBit[] {
  if (r.mode !== 'rattle') return [];
  const t = r.age / RONCA.telegraphSteps[r.hits === 0 ? 0 : 1];
  const w = Math.round(120 - 56 * t);
  const bits: RoncaBit[] = [{ x: Math.round(r.x - w / 2), y: floor, w, h: 3, tone: 'shadow', alpha: 0.4 + 0.5 * t }, { x: Math.round(r.x - w / 2) + 6, y: floor + 3, w: w - 12, h: 3, tone: 'shadow', alpha: 0.2 + 0.4 * t }];
  for (let i = 0; i < 18; i++) {
    const y = 14 + ((r.age * (1.4 + scatter(i)) + 40 * scatter(i + 3)) % 90);
    bits.push({ x: Math.round(r.x + (scatter(i * 3 + 1) - 0.5) * 110), y: Math.round(y), w: 2 + (i % 2), h: 2 + (i % 2), tone: 'dust', alpha: 1 - y / 120 });
  }
  return bits;
}

/** The dots of a ring round (x, y) at radius `far`, drawn every few px. */
function circle(x: number, y: number, far: number, tone: RoncaTone, alpha: number, size: number): RoncaBit[] {
  const n = Math.max(8, Math.round(far / 1.5));
  return Array.from({ length: n }, (_, i): RoncaBit => {
    const a = (i / n) * Math.PI * 2;
    return { x: Math.round(x + far * Math.cos(a)), y: Math.round(y + far * Math.sin(a)), w: size, h: size, tone, alpha };
  });
}
/**
 * El Eco: before it fine rings tremble on the water, close under her; then the toll's three rings run out from her mouth through the whole arena, and
 * everything it runs through, the water's skin and the edge of every bank, shines while it hurts.
 */
export function tollBits(world: TileGrid, def: Ronca, r: RoncaState, clock: number): RoncaBit[] {
  const inBar = r.mode === 'bar';
  const warn = r.mode === 'tremble' ? r.age / RONCA.telegraphSteps[r.hits === 0 ? 0 : 1] : inBar && r.age >= RONCA.barSteps - RONCA.telegraphSteps[2] ? 1 - (RONCA.barSteps - r.age) / RONCA.telegraphSteps[2] : 0;
  if (warn > 0) {
    return [0, 1, 2].flatMap((k) => {
      const half = 20 + 52 * k * warn + ((clock * 2) % 26);
      return [-1, 1].map((s): RoncaBit => ({ x: Math.round(r.x + s * half - 5), y: Math.round(r.surface) - 1, w: 10, h: 1, tone: 'light', alpha: 0.4 + 0.5 * warn }));
    }).concat(
      // And her lip hums: short strokes to either side of it, more of them as the toll comes near.
      [0, 1, 2].slice(0, 1 + Math.floor(warn * 3)).flatMap((k) => [-1, 1].map((s): RoncaBit => ({ x: Math.round(r.x + s * (W / 2 + 6 + 6 * k + (clock % 4 < 2 ? 1 : 0))) - 1, y: Math.round(r.y) - 14 - 2 * k, w: 2, h: 12 + 4 * k, tone: 'light', alpha: 0.9 - 0.2 * k }))),
    );
  }
  const { age } = r;
  if (age >= RONCA.tollSteps || (r.mode !== 'toll' && !inBar)) return [];
  const left = 1 - age / RONCA.tollSteps;
  const bits = [0, 1, 2].flatMap((k) => (age - 3 * k > 0 ? circle(r.x, r.y - 4, (age - 3 * k) * 17, 'light', 0.75 * left + 0.2, 3) : []));
  const shine = age % 6 < 3 ? 0.9 : 0.55;
  for (let col = def.pool.col0; col <= def.pool.col1; col++) {
    const y = waveFloor(world, def, r, col * TILE + 8);
    if (y !== null) for (const dx of [0, 8]) bits.push({ x: col * TILE + dx, y: Math.round(y) - ((col * 2 + dx / 8 + age) % 2), w: 6, h: 2, tone: 'light', alpha: shine });
  }
  for (const x of [def.pool.col0 * TILE, (def.pool.col1 + 1) * TILE - 2]) for (let y = 24; y < r.surface; y += 10) bits.push({ x, y, w: 2, h: 6, tone: 'light', alpha: shine });
  return bits;
}

/** Her state `waited` steps after a toll or the boil took a life: what hit him runs out while everything else stands still, and no further. */
export function ranOut(r: RoncaState, waited: number): RoncaState {
  const end = r.mode === 'toll' || (r.mode === 'bar' && r.age < RONCA.tollSteps) ? RONCA.tollSteps : boils(r) ? RONCA.boil.to : r.age;
  return { ...r, age: Math.min(r.age + waited, end) };
}

/** El Sorbo: bits of water run to her along the top of the pool, and drops bend to her through the air. */
export function sipBits(world: TileGrid, r: RoncaState, clock: number): RoncaBit[] {
  if (r.mode !== 'sip' && r.mode !== 'lower' && r.mode !== 'drink') return [];
  const pull = r.mode === 'sip' ? 1 : 0.5;
  const bits: RoncaBit[] = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const span = 190;
    const d = span - ((clock * 1.5 * pull + span * scatter(i * 5 + 1)) % span);
    if (d < 34) continue;
    const y = r.surface + 5 + (RONCA.sipDeep - 8) * scatter(i + 4) * (0.35 + (0.65 * d) / span);
    const x = Math.round(r.x + side * d - 6);
    if ([x, x + 11].some((px) => world.solidTile(Math.floor(px / TILE), Math.floor(y / TILE)))) continue;
    bits.push({ x, y: Math.round(y), w: 12, h: 1, tone: 'foam', alpha: 0.65 * Math.min(1, (span - d) / 40) });
  }
  return bits;
}

/** The skin of the water thrown up: foam teeth from wall to wall and spray over them; before it small bubbles come up all along. */
export function boilBits(def: Ronca, r: RoncaState, clock: number): RoncaBit[] {
  if (r.mode !== 'bar') return [];
  const x0 = def.pool.col0 * TILE;
  const x1 = (def.pool.col1 + 1) * TILE;
  const bits: RoncaBit[] = [];
  if (boils(r)) {
    for (let x = x0; x < x1; x += 8) {
      const up = -skinAt(r, x, clock);
      bits.push({ x, y: Math.round(r.surface) - up, w: 8, h: up + 4, tone: 'water', alpha: 0.95 }, { x, y: Math.round(r.surface) - up, w: 6, h: 5, tone: 'foam' }, { x: x + 3, y: Math.round(r.surface) - up + 7, w: 3, h: Math.max(0, up - 5), tone: 'foam', alpha: 0.7 }, { x: x + 2, y: Math.round(r.surface) - up - 3 - ((x / 8 + clock) % 4), w: 2, h: 2, tone: 'foam', alpha: 0.8 });
    }
    return bits;
  }
  if (r.age >= RONCA.tollSteps && r.age < RONCA.boil.from) {
    const soon = (r.age - RONCA.tollSteps) / (RONCA.boil.from - RONCA.tollSteps);
    for (let i = 0; i < 40 * soon; i++) bits.push({ x: Math.round(x0 + (x1 - x0) * ((i * 0.618) % 1)), y: Math.round(r.surface + 14 - ((clock * 0.9 + 12 * scatter(i)) % 14)), w: 2, h: 2, tone: 'foam', alpha: 0.7 });
  }
  return bits;
}

/** The water she pours out over her lip, down to the pool. */
export function pourBits(r: RoncaState, clock: number): RoncaBit[] {
  if (r.mode !== 'pour') return [];
  const tall = r.surface - r.y + 8;
  if (tall <= 0) return [];
  const y = Math.round(r.y) - 4;
  const x = Math.round(r.x);
  const h = Math.round(tall);
  // A sheet of it, its edges fraying, bright threads running down it and foam where it meets the pool.
  const bits: RoncaBit[] = [{ x: x - 24, y, w: 48, h, tone: 'water', alpha: 0.7 }];
  for (let i = 0; i * 4 < h; i++) for (const s of [-1, 1]) bits.push({ x: s < 0 ? x - 24 - ((i * 3 + clock) % 5) : x + 24, y: y + i * 4, w: 1 + ((i * 3 + clock) % 5), h: Math.min(4, h - i * 4), tone: 'water', alpha: 0.6 });
  for (let i = 0; i < 16; i++) {
    const long = 10 + Math.round(18 * scatter(i));
    const from = Math.round((clock * (4 + 2 * scatter(i + 3)) + 97 * scatter(i * 3 + 2)) % (h + long)) - long;
    const [a, b] = [Math.max(0, from), Math.min(h, from + long)];
    if (b > a) bits.push({ x: x - 22 + Math.round(2.8 * i), y: y + a, w: 1 + (i % 2), h: b - a, tone: 'foam', alpha: 0.85 });
  }
  for (let i = 0; i < 14; i++) bits.push({ x: x - 32 + Math.round(4.6 * i), y: y + h - 2 - Math.round(5 * Math.abs(Math.sin(i * 1.7 + clock / 3))), w: 3 + (i % 3), h: 3, tone: 'foam', alpha: 0.85 });
  return bits;
}

/** A true ring's own rings in the air, `age` steps after it, wider and brighter the clearer she rang (`nth`, 1 to 5). */
export function ringBits(x: number, y: number, age: number, nth: number): RoncaBit[] {
  if (age > 34) return [];
  return Array.from({ length: Math.min(4, 1 + nth) }, (_, k) => k).flatMap((k) => (age - 4 * k > 0 ? circle(x, y, (age - 4 * k) * 4.5, 'amber', 0.9 * (1 - age / 34), 2) : []));
}
