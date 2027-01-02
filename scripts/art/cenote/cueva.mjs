// The cave behind World 5's levels (GDD-ART-06): two strips that repeat every 480 game px and lag behind the camera, a far hall in the haze of a light somewhere and
// nearer pillars before it, and the dark that stands right behind each level's own rock.
import { P, Pix, blend, hash, lumps, nearest } from './kit.mjs';

const TILE = 16;
const WIDE = 480;
/** How far `x` is from `at` on a strip that repeats, px. */
const around = (x, at) => Math.abs(((x - at + WIDE * 1.5) % WIDE) - WIDE / 2);
/** How far down (or up) stone reaches at `x`: the longest of the cones, each [middle, length, half its width at the root, how slender]. */
const reach = (cones, x, base = 0) => cones.reduce((most, [at, long, half, slim = 1.7]) => { const d = around(x, at) / half; return d >= 1 ? most : Math.max(most, base + long * (1 - d) ** slim); }, base);

/** A ragged edge: small teeth among the big ones. */
const rag = (x, seed) => 13 * hash(Math.floor(x / 5), seed + 70) ** 3 * (1 - Math.abs((x % 5) - 2) / 3) * 2 + 4 * hash(Math.floor(x / 2), seed + 80);

/** Random cones across the strip: every `step` px or so, `least` to `most` long. */
const cones = (seed, step, least, most, wide) => Array.from({ length: Math.floor(WIDE / step) }, (_, i) => {
  const long = least + (most - least) * hash(i, seed) ** 2;
  return [i * step + hash(i, seed + 1) * step, long, wide * (0.5 + 0.7 * hash(i, seed + 2)) + long * 0.09, 1.4 + 1.4 * hash(i, seed + 3)];
});

/** Fills the strip where `rock(x, y)` holds with `body`, `lit` on its left edges, `seam` in its beds. */
function stone(c, rock, body, lit, seam, seed) {
  for (let y = 0; y < c.h; y++) {
    for (let x = 0; x < c.w; x++) {
      if (!rock(x, y)) continue;
      const wob = Math.round(y + 3 * Math.sin((x / WIDE) * Math.PI * 4) + 2 * Math.sin((x / WIDE) * Math.PI * 14 + seed));
      const left = !rock((x + WIDE - 1) % WIDE, y) || !rock((x + WIDE - 2) % WIDE, y);
      const bed = hash(Math.floor(wob / 9), seed + 9);
      c.set(x, y, left ? lit : wob % 9 === 0 && hash(Math.floor(x / 7), Math.floor(wob / 9) + seed) > 0.45 + 0.3 * bed ? seam : body);
    }
  }
}

/**
 * The cave of each level, back to front: the haze's three tones, from its edges to its middle, what the far hall's stone is painted with (its body, its lit edge, its
 * seams) and the nearer pillars', and where light falls far away, as [middle, half its width], and what it turns the haze to.
 */
export const CAVES = {
  // 5-1: light gets in everywhere.
  boca: { seed: 0, haze: [P.near, P.mid, P.far], hall: [P.mid, P.deep, P.near], pillars: [P.near, P.far, P.night], shafts: [[150, 13], [186, 4], [372, 8]], glow: P.deep },
  // 5-2: none does.
  rio: { seed: 40, haze: [P.night, P.near, P.mid], hall: [P.near, P.far, P.night], pillars: [P.night, P.mid, P.near], shafts: [], glow: P.far },
  // 5-3: a blue haze over the two waters.
  aguas: { seed: 80, haze: [P.near, P.mid, P.depth], hall: [P.mid, P.depth, P.near], pillars: [P.near, P.depth, P.night], shafts: [[96, 7], [300, 15], [330, 4]], glow: blend(P.depth, P.blue, 0.4) },
  // 5-4: what light there is has the bell's green.
  campanario: { seed: 120, haze: [P.near, P.mid, P.moss], hall: [P.mid, P.deep, P.near], pillars: [P.near, P.moss, P.night], shafts: [[240, 40], [150, 5], [326, 8]], glow: P.deep },
};

/** The far hall: a haze brightest a little over the middle, pillars in it, and light that falls far off. */
export function drawFar(height, cave) {
  const c = new Pix(WIDE, height);
  const { seed } = cave;
  const middle = height * 0.56;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < WIDE; x++) {
      const near = 1 - Math.abs(y - middle - 7 * Math.sin((x / WIDE) * Math.PI * 4)) / (height * 0.5);
      const v = Math.max(0, Math.min(1.999, near * 2.5 - 0.25));
      const n = Math.floor(v), f = v - n;
      // Two bands meet in a checker, denser towards the next.
      const next = f > 0.86 ? (x + y) % 2 === 0 : f > 0.74 ? x % 2 === 0 && y % 2 === 0 : false;
      c.set(x, y, cave.haze[Math.min(2, n + (next ? 1 : 0))]);
    }
  }
  // The light far away, thinning out as it falls.
  for (const [at, half] of cave.shafts) {
    for (let y = 0; y < height; y++) for (let k = -half; k <= half; k++) {
      const x = (at + k + WIDE) % WIDE;
      const fade = y / height + 0.05 * Math.sin(k * 1.7);
      const edge = Math.abs(k) > half - 2;
      if (fade > 0.82 || ((edge || fade > 0.6) && (x + y) % 2 === 0) || (fade > 0.72 && y % 2 === 0)) continue;
      c.set(x, y, cave.glow);
    }
  }
  const top = [...cones(210 + seed, 13, 8, 96, 5), [60, 150, 30, 2], [255, 128, 26, 2.2], [410, 170, 34, 1.9]];
  const foot = [...cones(260 + seed, 21, 5, 44, 8), [62, 120, 34, 2], [258, 74, 30, 1.8], [408, 128, 40, 1.9]];
  const turn = (list) => list.map(([at, ...rest]) => [(at + seed * 1.7) % WIDE, ...rest]);
  const [roof, floor] = [turn(top), turn(foot)];
  const roofLine = (x) => 26 + 9 * Math.sin((x / WIDE) * Math.PI * 6) + reach(roof, x) + rag(x, 1 + seed);
  const floorLine = (x) => height - 26 - 8 * Math.sin((x / WIDE) * Math.PI * 4 + 1) - reach(floor, x) - rag(x, 2 + seed);
  stone(c, (x, y) => y < roofLine(x) || y > floorLine(x), ...cave.hall, 3);
  return c;
}

/** The nearer pillars: dark against the haze, see-through between them. In the sleeping river roots hang between them. */
export function drawNear(height, cave) {
  const c = new Pix(WIDE, height);
  const { seed } = cave;
  const turn = (list) => list.map(([at, ...rest]) => [(at + seed * 2.3) % WIDE, ...rest]);
  const roof = turn([...cones(310 + seed, 23, 12, 124, 7), [150, 260, 42, 2.1], [330, 190, 30, 2], [20, 150, 26, 2.3]]);
  const floor = turn([...cones(360 + seed, 31, 6, 54, 11), [152, 190, 50, 2], [334, 96, 38, 1.8], [438, 120, 34, 2.2]]);
  const roofLine = (x) => 20 + 10 * Math.sin((x / WIDE) * Math.PI * 4) + reach(roof, x) + rag(x, 3 + seed);
  const floorLine = (x) => height - 20 - 7 * Math.sin((x / WIDE) * Math.PI * 6) - reach(floor, x) - rag(x, 4 + seed);
  if (cave === CAVES.rio) {
    for (let i = 0; i < 46; i++) {
      const at = i * 10.4 + 9 * hash(i, 500), long = 60 + (height * 0.62 - 60) * hash(i, 501) ** 1.6, wide = hash(i, 502) > 0.7 ? 3 : 2;
      for (let y = 0; y < long; y++) {
        const x = Math.round(at + 3 * Math.sin(y / 23 + i) + 1.4 * Math.sin(y / 7 + i * 2));
        for (let m = 0; m < (y > long * 0.7 ? 1 : wide); m++) c.set((x + m + WIDE) % WIDE, y, m === 0 ? P.mid : P.near);
      }
    }
  }
  stone(c, (x, y) => y < roofLine(x) || y > floorLine(x), ...cave.pillars, 5);
  return c;
}

/** The dark right behind a level's rock: a ragged rim of it, teeth hanging from its roofs and standing on its floors, a lit edge to each. */
export function drawBack(facts, seed = 0) {
  const w = facts.cols * TILE, h = facts.rows * TILE;
  const c = new Pix(w, h);
  const open = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) open[y * w + x] = facts.solid(Math.floor(x / TILE), Math.floor(y / TILE)) ? 0 : 1;
  const { dx, dy } = nearest(w, h, (x, y) => open[y * w + x] === 0);
  const mark = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!open[i]) continue;
      const l = facts.lightAt(Math.floor(x / TILE), Math.floor(y / TILE));
      if (l?.kind === 'sky') continue;
      const far = Math.hypot(dx[i], dy[i]);
      const rag = 11 * lumps(x / 13 + seed, y / 10) + 7 * lumps(x / 4.5, y / 4 + seed);
      const side = Math.abs(dx[i]) > Math.abs(dy[i]);
      if (far < rag * (side ? 0.8 : 1) - 1) mark[i] = 1;
    }
  }
  // Where the cave ends at the open sky: a curtain of rock hangs down the line between them, ragged, its lit side to the sky.
  const sunny = (tx, ty) => facts.lightAt(tx, ty)?.kind === 'sky';
  const curtain = new Uint8Array(w * h);
  for (let ty = 0; ty < facts.rows; ty++) for (let tx = 0; tx < facts.cols; tx++) {
    if (facts.solid(tx, ty) || sunny(tx, ty)) continue;
    for (const side of [-1, 1]) {
      if (!sunny(tx + side, ty)) continue;
      const line = side > 0 ? (tx + 1) * TILE : tx * TILE;
      for (let y = ty * TILE; y < (ty + 1) * TILE; y++) {
        const into = 5 + 9 * lumps(y / 17, line + 3) + 5 * lumps(y / 5, line + 4);
        const out = 26 * lumps(y / 29, line + 5) + 5 * lumps(y / 6, line + 6);
        for (let k = -Math.round(out); k < into; k++) {
          const x = side > 0 ? line + k : line - 1 - k;
          if (x < 0 || x >= w || !open[y * w + x]) continue;
          mark[y * w + x] = 1;
          curtain[y * w + x] = k > into - 2 ? 3 : k > into - 4.5 - 3 * lumps(y / 4, line + 8) ? 2 : 1;
        }
      }
    }
  }
  // Teeth: from each roof and floor, columns where they meet.
  const tooth = (x0, y0, dir, long, half, slim) => {
    for (let x = Math.ceil(x0 - half); x <= x0 + half; x++) {
      const reachTo = long * (1 - Math.abs(x - x0) / half) ** slim;
      for (let k = 0; k < reachTo; k++) {
        const y = y0 + dir * k;
        if (x < 0 || x >= w || y < 0 || y >= h || !open[y * w + x]) break;
        mark[y * w + x] = 1;
      }
    }
  };
  for (let ty = 0; ty < facts.rows; ty++) {
    for (let tx = 0; tx < facts.cols; tx++) {
      if (facts.solid(tx, ty)) continue;
      const l = facts.lightAt(tx, ty);
      if (l?.kind === 'sky') continue;
      const r = hash(tx + 7 + seed, ty + 900);
      if (facts.solid(tx, ty - 1) && r < 0.42) tooth(tx * TILE + 16 * hash(tx, 5), ty * TILE, 1, 14 + 60 * hash(tx, ty + 11) ** 2, 5 + 9 * hash(tx, ty + 12), 1.9);
      if (facts.solid(tx, ty + 1) && r > 0.68) tooth(tx * TILE + 16 * hash(tx, 6), ty * TILE + 15, -1, 9 + 34 * hash(tx, ty + 13) ** 2, 5 + 10 * hash(tx, ty + 14), 1.7);
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mark[i]) continue;
      const left = x > 0 && open[i - 1] && !mark[i - 1];
      c.d[i] = curtain[i] === 3 ? P.shade : curtain[i] === 2 ? P.deep : left ? P.near : P.night;
    }
  }
  return c;
}
