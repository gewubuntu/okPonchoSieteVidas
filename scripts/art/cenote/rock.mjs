// World 5's rock and the dark right behind it, one picture each per level (GDD-ART-06): an old sea floor, limestone in beds with shells in it, pale where it meets the
// open and darker the deeper in, hollowed out by water.
import { P, Pix, blend, hash, lumps, nearest } from './kit.mjs';

const TILE = 16;
const RAMP = ['bone', 'lit', 'stone', 'shade', 'deep', 'far', 'mid'].map((k) => P[k]);

/** What the pictures need to know of a level: where its rock is, its water and its salt, and where light falls; `closed`, none does (the boss's arena, whose light the game draws). */
export function factsOf(level, backingAt, { closed = false } = {}) {
  const { world } = level;
  const cols = world.width, rows = world.height;
  const roots = level.raices ?? [];
  const inside = (areas, tx, ty) => areas.find((p) => tx >= p.col0 && tx <= p.col1 && ty >= p.row0 && ty <= p.row1);
  const solid = (tx, ty) => tx < 0 || ty < 0 || tx >= cols || ty >= rows || (world.solidTile(tx, ty) && !inside(roots, tx, ty));
  const pools = level.pools ?? [];
  const surfaceAt = (tx, ty) => { const p = inside(pools, tx, ty); return p ? p.row0 * TILE : null; };
  const saltAt = (tx, ty) => { const p = inside(level.salts ?? [], tx, ty); return p ? p.row0 * TILE : null; };
  const light = [];
  for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) { const b = backingAt(level, tx, ty); light.push(b !== null && closed ? { kind: 'night', shade: 1 } : b); }
  const lightAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= cols || ty >= rows ? null : light[ty * cols + tx]);
  const straws = [...(level.lluvias ?? []).map((l) => ({ col0: l.col0, col1: l.col1, row0: l.row0, row1: l.row0 + 2 })), ...(level.popotes ?? [])];
  return { cols, rows, solid, surfaceAt, saltAt, lightAt, straws, inside, pools, crusts: level.lajas ?? [] };
}

/** The beds of the rock: where each begins, px down, and how much lighter or darker it lies. */
function bedsOf(h) {
  const beds = [];
  for (let y = -12, i = 0; y < h + 24; i++) {
    const thick = 6 + Math.floor(hash(i, 91) * 9);
    beds.push({ y, thick, tone: [-1, 0, 0, 1, 0.5][Math.floor(hash(i, 17) * 5)], i });
    y += thick;
  }
  const at = new Array(h + 40);
  for (const b of beds) for (let y = b.y; y < b.y + b.thick; y++) if (y >= -12 && y < h + 24) at[y + 12] = b;
  return (y) => at[Math.max(0, Math.min(h + 30, Math.round(y) + 12))];
}

/** Shells in the rock: `o` lighter than the rock round it, `x` darker. */
const FOSSILS = [
  ['..ooooo..', '.oxxxxxo.', 'oxxoooxxo', 'oxoxxxoxo', 'oxoxo.oxo', 'oxoxxxxxo', '.oxooooox', '..oxxxxo.', '...oooo..'],
  ['....o....', '..ooxoo..', '.oxoxoxo.', 'ooxoxoxoo', 'oxooxooxo', 'oxoxxxoxo', '.oxoxoxo.', '..ooooo..', '...xxx...'],
  ['..oooo...', '.oxoxxo..', 'oxoxooxo.', 'oxxoxxoxo', 'oxoxoxxoo', '.ooxxoxo.', '..oooooo.'],
  ['.o.....', 'oxo....', '.oxoo..', '..oxxo.', '..xoxxo', '...xoo.'],
  ['..ooo..', '.oxoxo.', 'oxoxoxo', 'ooxxxoo', 'oxoxoxo', '.oxoxo.', '..ooo..'],
];

export function drawRock(facts, { seed = 0, green = 0.5 } = {}) {
  const w = facts.cols * TILE, h = facts.rows * TILE;
  const out = new Pix(w, h);
  const tile = (x) => Math.floor(x / TILE);
  const rock = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rock[y * w + x] = facts.solid(tile(x), tile(y)) ? 1 : 0;
  const isRock = (x, y) => x < 0 || y < 0 || x >= w || y >= h || rock[y * w + x] === 1;
  const { dx, dy } = nearest(w, h, (x, y) => rock[y * w + x] === 0);
  const bedAt = bedsOf(h);
  const level = new Int8Array(w * h).fill(-1);
  // The nearest water: rock lower than its surface is seen through it.
  const pool = nearest(w, h, (x, y) => rock[y * w + x] === 0 && facts.surfaceAt(tile(x), tile(y)) !== null);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!rock[i]) continue;
      const far = Math.hypot(dx[i], dy[i]);
      // Which face it belongs to, where two meet, goes by ledges rather than along a straight line.
      const beside = Math.min(w - 1, Math.max(0, x + Math.round(Math.min(far, 24) * 1.5 * (lumps(y / 3.5 + 20, Math.floor(x / 40) + seed) - 0.5))));
      const q = rock[y * w + beside] ? y * w + beside : i;
      const qx = q - y * w, vx = dx[q], vy = dy[q];
      const flat = Math.abs(vy) >= Math.abs(vx);
      const over = flat && vy < 0, under = flat && vy > 0, left = !flat && vx < 0, right = !flat && vx > 0;
      const wob = 2.4 * Math.sin((x + seed) / 43) + 1.7 * Math.sin((x + seed * 3) / 17 + 1) + 2 * (lumps(x / 13, seed + 5) - 0.5);
      const bed = bedAt(y + wob);
      const lit = facts.lightAt(tile(qx + vx), tile(y + vy));
      const bright = lit === null || lit.kind === 'night' ? 1.5 : lit.kind === 'sky' ? -4 : -3 + 3 * lit.shade;
      let t = far + (over ? -2 : under ? 7 : left ? 0 : 5) + bright + bed.tone * 3.2 + 7 * (lumps(x / 9 + seed, y / 6) - 0.5) + 9 * (lumps(x / 31, y / 23 + seed) - 0.5);
      let n = t < 5 ? 1 : t < 14 ? 2 : t < 25 ? 3 : t < 39 ? 4 : t < 58 ? 5 : 6;
      // The joint under each bed, broken, and the lit edge of the next.
      const into = Math.round(y + wob) - bed.y;
      if (n < 5 && into === 0 && hash(Math.floor((x + bed.i * 7) / 6), bed.i) > 0.24) n = Math.min(6, n + 1);
      else if (n > 1 && n < 5 && into === 1 && hash(Math.floor((x + bed.i * 5) / 9), bed.i + 50) > 0.5) n -= 1;
      level[i] = n;
    }
  }
  // Pores: pits with a lit lower lip.
  for (let cy = 0; cy < h / 8; cy++) {
    for (let cx = 0; cx < w / 8; cx++) {
      const r = hash(cx + seed * 11, cy + 300);
      if (r > 0.3) continue;
      const x0 = cx * 8 + Math.floor(hash(cx, cy + 7) * 6), y0 = cy * 8 + Math.floor(hash(cx, cy + 9) * 6);
      const [pw, ph] = r < 0.06 ? [3, 2] : r < 0.15 ? [2, 2] : [2, 1];
      const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? level[y * w + x] : -1);
      let clear = true;
      for (let y = -2; y <= ph + 1; y++) for (let x = -2; x <= pw + 1; x++) if (at(x0 + x, y0 + y) < 0) clear = false;
      if (!clear || at(x0, y0) > 4) continue;
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) level[(y0 + y) * w + x0 + x] = Math.min(6, at(x0, y0) + 2);
      for (let x = 1; x <= pw; x++) { const q = (y0 + ph) * w + x0 + x; level[q] = Math.max(1, level[q] - 1); }
    }
  }
  // Shells, in the skin of the rock.
  for (let cy = 0; cy < h / 26; cy++) {
    for (let cx = 0; cx < w / 34; cx++) {
      if (hash(cx + 41 + seed, cy + 77) > 0.62) continue;
      const f = FOSSILS[Math.floor(hash(cx + 3, cy + 19 + seed) * FOSSILS.length)];
      const flip = hash(cx, cy + 23) > 0.5;
      const x0 = cx * 34 + Math.floor(hash(cx + 5, cy) * 22), y0 = cy * 26 + Math.floor(hash(cx, cy + 5) * 14);
      let clear = true, deep = 0;
      for (let y = -2; y < f.length + 2; y++) for (let x = -2; x < f[0].length + 2; x++) {
        const q = (y0 + y) * w + x0 + x;
        if (x0 + x < 0 || x0 + x >= w || y0 + y < 0 || y0 + y >= h || level[q] < 0) clear = false; else deep = Math.max(deep, level[q]);
      }
      if (!clear || deep > 4) continue;
      const base = level[(y0 + 4) * w + x0 + 4];
      f.forEach((row, y) => [...row].forEach((c, x) => {
        if (c === '.') return;
        level[(y0 + y) * w + x0 + (flip ? row.length - 1 - x : x)] = c === 'o' ? Math.max(1, base - 1) : Math.min(5, base + 1);
      }));
    }
  }
  // The edges: the walk line on top, a lit left face, a shaded right one, a dark underside worn away.
  const gone = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!rock[i]) continue;
      const up = !isRock(x, y - 1), down = !isRock(x, y + 1), lf = !isRock(x - 1, y), rt = !isRock(x + 1, y);
      if (up) level[i] = 0;
      else if (!isRock(x, y - 2)) level[i] = hash(Math.floor(x / 3), y) > 0.7 ? 2 : 1;
      else if (lf) { level[i] = 1; if (lumps(y / 5, x + 3) > 0.62) gone[i] = 1; }
      else if (rt) { level[i] = Math.min(6, Math.max(3, level[i])); if (lumps(y / 5, x + 9) > 0.62) gone[i] = 1; }
      if (down && !up) {
        const worn = Math.floor(3 * lumps(x / 6, y + seed));
        for (let k = 0; k < worn; k++) if (isRock(x, y - k - 2)) gone[i - k * w] = 1;
        level[i - worn * w] = 4;
        if (!gone[i]) level[i] = 4;
      }
      // Round off the corners under an overhang.
      if (down && (lf || rt)) for (let k = 0; k < 4; k++) for (let m = 0; m < 4 - k; m++) gone[(y - k) * w + x + (lf ? m : -m)] = 1;
    }
  }
  const wetColour = (c, under, reach) => blend(c, under < 26 ? P.turquoise : under < 92 ? P.teal : P.blue, (under < 26 ? 0.4 : under < 58 ? 0.46 : under < 92 ? 0.54 : under < 130 ? 0.52 : 0.6) * reach);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!rock[i] || gone[i]) continue;
      let c = RAMP[level[i]];
      const wx = pool.dx[i], wy = pool.dy[i];
      // The water's colour reaches into the rock beside it, ragged, and is gone two tiles in.
      const near = Math.hypot(wx, wy) + 16 * (lumps(x / 8 + 50, y / 6 + seed) - 0.5);
      const reach = near < 42 ? 1 : near < 54 ? 0.66 : near < 66 ? 0.33 : 0;
      const surface = reach > 0 ? facts.surfaceAt(tile(x + wx), tile(y + wy)) : null;
      if (surface !== null) {
        const rag = Math.round(3 * (lumps(x / 7, 40 + seed) - 0.5));
        const under = y - surface;
        // A dark band and a pale line of lime where the water once stood; the rock under it through the water, bluer the deeper.
        if (under >= 0) { c = wetColour(c, under + 5 * rag, reach); }
        else if (Math.hypot(wx, wy) < 15 && level[i] > 0 && level[i] < 5) {
          if (-under < 5 + rag) c = RAMP[Math.min(5, level[i] + 1)];
          else if (-under === 5 + rag && hash(Math.floor(x / 4), y) > 0.3) c = RAMP[1];
        }
      }
      out.d[i] = c;
    }
  }
  growGreen(out, facts, isRock, green, seed);
  hangTeeth(out, facts, isRock, seed);
  return out;
}

/** Moss and fern where light falls on a floor: a carpet with drips, tufts over it; under water a pale felt. */
function growGreen(out, facts, isRock, green, seed) {
  const tile = (v) => Math.floor(v / TILE);
  for (let ty = 0; ty < facts.rows; ty++) {
    for (let tx = 0; tx < facts.cols; tx++) {
      if (!facts.solid(tx, ty) || facts.solid(tx, ty - 1) || ty === 0) continue;
      const wet = facts.surfaceAt(tx, ty - 1) !== null;
      for (let x = tx * TILE; x < (tx + 1) * TILE; x++) {
        let near = 99;
        for (let k = -7; k <= 7; k++) {
          const l = facts.lightAt(tile(x) + k, ty - 1);
          if (l && l.kind !== 'night') near = Math.min(near, k === 0 ? 0 : Math.abs(k) * TILE - (k > 0 ? x % TILE : TILE - 1 - (x % TILE)));
        }
        const want = (near === 0 ? 0.95 : near < 99 ? 0.8 - near / 120 : 0) * green * 2;
        if (lumps(x / 8, ty + seed) * 0.6 + lumps(x / 3, ty + 60) * 0.4 > want) continue;
        const y = ty * TILE;
        if (wet) { if (hash(x, ty) > 0.3) out.set(x, y, blend(P.fern, P.turquoise, 0.45)); if (hash(x, ty + 1) > 0.5) out.set(x, y + 1, blend(P.leaf, P.teal, 0.5)); continue; }
        const long = 2 + Math.floor(5 * lumps(x / 2.3, ty + 33) ** 2);
        out.set(x, y, P.fern);
        for (let k = 1; k <= long; k++) out.set(x, y + k, k === long ? P.moss : P.leaf);
        const tuft = hash(x, ty + 5);
        if (tuft > 0.72) { out.set(x, y - 1, P.fern); if (tuft > 0.9) out.set(x, y - 2, P.leaf); }
      }
    }
  }
}

/** Stone teeth under a roof: cones with a broad root, lit at their left, some with a drop at the tip. None where straws hang, which hurt: these never do. */
function hangTeeth(out, facts, isRock, seed) {
  for (let ty = 0; ty < facts.rows - 1; ty++) {
    for (let tx = 0; tx < facts.cols; tx++) {
      if (!facts.solid(tx, ty) || facts.solid(tx, ty + 1)) continue;
      if (facts.straws.some((s) => tx >= s.col0 - 1 && tx <= s.col1 + 1 && ty + 1 >= s.row0 - 1 && ty + 1 <= s.row1)) continue;
      const wet = facts.surfaceAt(tx, ty + 1) !== null;
      const room = (() => { let n = 0; while (!facts.solid(tx, ty + 1 + n) && n < 9) n++; return n; })();
      for (let k = 0; k < 3; k++) {
        const r = hash(tx * 3 + k, ty + 400 + seed);
        if (r > (room > 3 ? 0.5 : 0.25)) continue;
        const long = room > 3 ? 3 + Math.floor(9 * hash(tx + k * 50, ty + 410) ** 1.6) : 2 + Math.floor(3 * r * 2);
        const half = Math.max(1, Math.round(long / 3.4));
        const cx = tx * TILE + 2 + Math.floor(hash(tx, ty + k * 31) * 12);
        if (!isRock(cx - half, ty * TILE + 15) || !isRock(cx + half, ty * TILE + 15)) continue;
        for (let y = -3; y < long; y++) {
          const wide = y < 0 ? half : Math.round(half * (1 - y / long));
          for (let x = -wide; x <= wide; x++) {
            const c = x === -wide && wide > 0 ? P.shade : x === wide && wide > 0 ? P.far : P.deep;
            out.set(cx + x, (ty + 1) * TILE + y, wet ? blend(c, P.teal, 0.5) : c);
          }
        }
        if (!wet && r < 0.14) out.set(cx, (ty + 1) * TILE + long, P.glint);
      }
    }
  }
}
