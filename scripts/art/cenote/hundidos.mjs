// What lies drowned or asleep in World 5's caves and what hangs into them, drawn into each level's pictures (GDD-WLD-27, GDD-WLD-28, GDD-ART-06): the trees that stood in the
// hole before the water came, the bones of the beasts that fell in, and the jungle's roots. Animals' bones only, nothing like a person's (GDD-VIS-04).
import { P, Pix, blend, hash, lumps } from './kit.mjs';
import { toneAt } from './scene.mjs';

const TILE = 16;

/** A line from point to point, `w` px thick, thinning to `thinTo`. */
function stroked(c, points, w, colour, thinTo = w) {
  const count = points.length - 1;
  points.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = points[i];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let k = 0; k <= steps; k++) {
      const size = Math.max(1, Math.round(w + (thinTo - w) * ((i + k / steps) / count)));
      c.rect(Math.round(ax + ((bx - ax) * k) / steps - size / 2), Math.round(ay + ((by - ay) * k) / steps - size / 2), size, size, colour);
    }
  });
}

/** A bone: its dark side, its body, the light along its top. */
function bone(c, points, w, thinTo = w) {
  stroked(c, points.map(([x, y]) => [x + 0.5, y + 1]), w + 1, P.far, thinTo + 1);
  stroked(c, points, w, P.stone, thinTo);
  if (w > 2) stroked(c, points.map(([x, y]) => [x, y + w / 4]), Math.max(1, w / 2), P.shade, Math.max(1, thinTo / 2));
  stroked(c, points.map(([x, y]) => [x - 0.4, y - w / 3]), w > 4 ? 2 : 1, P.bone, 1);
}

/** A filled oval, a row of pixels at a time. */
function oval(c, cx, cy, rx, ry, colour) {
  for (let i = -ry; i <= ry; i++) { const half = Math.max(1, Math.round(rx * Math.sqrt(1 - (i / (ry + 0.5)) ** 2))); c.rect(cx - half, cy + i, 2 * half, 1, colour); }
}

/** The giant sloth asleep on her side, her head on her paws, 80 x 38. */
function sloth() {
  const c = new Pix(80, 38);
  bone(c, [[13, 24], [6, 30], [2, 35]], 5, 2);
  for (const [x, y, long] of [[26, 9, 17], [31, 7, 21], [36, 6, 23], [41, 6, 23], [46, 8, 20], [51, 10, 15]]) bone(c, [[x, y], [x - 3, y + long * 0.5], [x + 1, y + long]], 2, 1);
  bone(c, [[14, 21], [20, 12], [30, 7], [41, 6], [51, 10], [58, 18], [63, 25]], 4);
  for (let k = 0; k < 9; k++) { const t = k / 8; c.set(Math.round(18 + 36 * t), Math.round(9 - 5 * Math.sin(t * Math.PI) + (t > 0.7 ? 6 * (t - 0.7) / 0.3 : 0)) - 1, P.bone); }
  bone(c, [[11, 21], [18, 24]], 10);
  bone(c, [[17, 26], [31, 31]], 6, 5);
  bone(c, [[31, 32], [16, 35]], 5, 4);
  bone(c, [[54, 15], [49, 30]], 5, 4);
  bone(c, [[49, 31], [62, 35]], 4);
  for (const [dy, long] of [[33, 9], [35, 11], [36, 8]]) stroked(c, [[63, dy], [63 + long, dy + 1]], 1, P.bone);
  bone(c, [[64, 25], [72, 27]], 9, 7);
  bone(c, [[72, 28], [77, 30]], 5);
  c.rect(66, 23, 3, 3, P.near);
  c.rect(77, 27, 2, 2, P.near);
  c.rect(67, 31, 11, 1, P.far);
  return c;
}

/** A gomphothere's long low skull and its two tusks, 112 x 80. One small eye and no teeth. */
function tusks() {
  const c = new Pix(112, 80);
  bone(c, [[46, 60], [66, 55], [86, 39], [101, 12]], 6, 2);
  bone(c, [[12, 70], [30, 76], [58, 75]], 6, 4);
  stroked(c, [[58, 74], [72, 71]], 3, P.bone, 2);
  const parts = [[15, 60, 13, 11], [30, 58, 16, 9], [45, 62, 11, 7]];
  for (const [x, y, rx, ry] of parts) oval(c, x + 1, y + 1, rx, ry, P.far);
  for (const [x, y, rx, ry] of parts) oval(c, x, y, rx, ry, P.shade);
  for (const [x, y, rx, ry] of parts) oval(c, x - 1, y - 2, rx - 1, ry - 2, P.stone);
  for (const [x, y, rx, ry] of parts) oval(c, x - 2, y - Math.round(ry * 0.55), rx - 4, Math.max(1, Math.round(ry * 0.25)), P.bone);
  for (let i = 0; i < 26; i++) { const x = 6 + Math.round(44 * hash(i, 3)), y = 52 + Math.round(14 * hash(i, 4)); if (c.get(x, y) === P.stone) c.set(x, y, P.shade); }
  stroked(c, [[12, 64], [22, 66], [32, 64]], 3, P.far, 2);
  oval(c, 37, 57, 2, 2, P.near);
  bone(c, [[48, 65], [70, 64], [92, 52], [108, 32]], 7, 2);
  return c;
}

/** A drowned tree, bare, `tall` px high and `wide` across: a leaning trunk on spread roots, its branches forked and broken off, pale where the water's stone has covered it. */
function tree(wide, tall, seed) {
  const c = new Pix(wide, tall);
  const body = new Pix(wide, tall);
  const limb = (x, y, angle, long, thick, depth) => {
    let [px, py, a] = [x, y, angle];
    for (let k = 0; k < long; k++) {
      const w = Math.max(1, Math.round(thick * (1 - (0.55 * k) / long)));
      body.rect(Math.round(px - w / 2), Math.round(py), w, 1 + (Math.abs(Math.cos(a)) > 0.6 ? 1 : 0), P.far);
      a += 0.11 * (hash(Math.floor(k / 5) + depth * 31, seed + long) - 0.5);
      px += Math.cos(a);
      py += Math.sin(a);
      if (depth < 3 && k > long * 0.3 && hash(k, seed * 7 + depth * 13 + Math.round(x)) > 0.87 - 0.01 * depth) {
        const side = hash(k, seed + 5) > 0.5 ? 1 : -1;
        limb(px, py, a + side * (0.5 + 0.5 * hash(k, seed + 6)), (long - k) * (0.55 + 0.3 * hash(k, seed + 7)), Math.max(1, w * 0.6), depth + 1);
      }
    }
  };
  const lean = 0.24 * (hash(seed, 8) - 0.5);
  for (const s of [-1, -0.45, 0.5, 1]) limb(wide / 2, tall - 9, Math.PI / 2 - s * 0.95, 11, 4, 3);
  limb(wide / 2, tall - 6, -Math.PI / 2 + lean, tall * 0.84, Math.min(8, wide / 8), 0);
  limb(wide / 2, tall * 0.62, -Math.PI / 2 + lean - 0.75, tall * 0.4, 4, 1);
  limb(wide / 2, tall * 0.5, -Math.PI / 2 + lean + 0.7, tall * 0.36, 4, 1);
  for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) {
    if (!body.get(x, y)) continue;
    const left = !body.get(x - 1, y), right = !body.get(x + 1, y), top = !body.get(x, y - 1);
    const bark = lumps(x / 1.6, y / 6 + seed) > 0.62;
    c.set(x, y, left || top ? (lumps(x / 5, y / 9 + seed) > 0.4 ? P.stone : P.shade) : right ? P.mid : bark ? P.deep : P.far);
  }
  return c;
}

/** Lays what is drowned in the level over its picture, each on the bottom of its box of tiles, in the middle of it, the water's blue over what lies in it. */
export function drawDrowned(c, level, facts) {
  for (const h of level.hundidos ?? []) {
    const wide = (h.col1 - h.col0 + 1) * TILE, tall = (h.row1 - h.row0 + 1) * TILE;
    const pic = h.kind === 'arbol' ? tree(wide, tall, h.col0) : h.kind === 'perezoso' ? sloth() : tusks();
    const x0 = h.col0 * TILE + Math.round((wide - pic.w) / 2), y0 = (h.row1 + 1) * TILE - pic.h;
    for (let y = 0; y < pic.h; y++) for (let x = 0; x < pic.w; x++) {
      const from = pic.get(x, y);
      if (!from) continue;
      const [tx, ty] = [Math.floor((x0 + x) / TILE), Math.floor((y0 + y) / TILE)];
      const surface = facts.surfaceAt(tx, ty);
      const salt = facts.saltAt(tx, ty) !== null;
      c.set(x0 + x, y0 + y, surface === null ? from : blend(from, salt ? P.depth : P.teal, h.kind === 'arbol' ? 0.55 : 0.3));
    }
  }
}

/** The jungle's roots over the solid tiles of each of the level's `raices`: a thick hank of them, lit at each one's left, frayed at its foot. */
export function drawRoots(c, level, facts) {
  for (const r of level.raices ?? []) {
    const x0 = r.col0 * TILE, y0 = r.row0 * TILE, wide = (r.col1 - r.col0 + 1) * TILE, tall = (r.row1 - r.row0 + 1) * TILE;
    const hank = new Pix(wide, tall + 6);
    // The dark between them, ending higher here and lower there.
    for (let x = 2; x < wide - 3; x++) for (let y = 0; y < tall - 4 - Math.round(30 * hash(x >> 1, 41)); y++) hank.set(x, y, P.near);
    const strand = (at, w, long, tones, seed) => {
      for (let y = 0; y < long; y++) {
        const thin = y > long * 0.82 ? Math.max(1, w - Math.ceil((w * (y - long * 0.82)) / (long * 0.18))) : w;
        const x = Math.max(0, Math.min(wide - thin, Math.round(at + 2.4 * Math.sin(y / 19 + seed) + 1.1 * Math.sin(y / 7.3 + seed * 2.1))));
        for (let m = 0; m < thin; m++) hank.set(x + m, y, m === 0 ? tones[0] : m === thin - 1 && thin > 2 ? tones[2] : (y + seed * 5) % 13 < 1 ? tones[2] : tones[1]);
      }
    };
    const dull = [P.root, P.far, P.near], lit = [P.stone, P.root, P.near], pale = [P.lit, P.shade, P.near];
    for (let i = 0; i * 5 < wide; i++) strand(i * 5 + 2 * hash(i, r.col0), 4, tall - 2 + Math.round(6 * hash(i, 31)), dull, i * 1.7 + r.col0);
    for (let i = 0; i * 9 < wide; i++) strand(i * 9 + 4 * hash(i, r.col0 + 1), 5, tall - 6 + Math.round(10 * hash(i, 32)), lit, i * 2.3 + r.col0 + 4);
    for (let i = 0; i * 15 < wide; i++) strand(3 + i * 14 + 5 * hash(i, r.col0 + 2), 2, tall * (0.5 + 0.5 * hash(i, 33)), pale, i * 3.1 + r.col0 + 9);
    for (let y = 0; y < hank.h; y++) for (let x = 0; x < wide; x++) {
      const from = hank.get(x, y);
      if (!from) continue;
      const surface = facts.surfaceAt(r.col0 - 1, Math.floor((y0 + y) / TILE)) ?? facts.surfaceAt(r.col1 + 1, Math.floor((y0 + y) / TILE));
      c.set(x0 + x, y0 + y, surface !== null && y0 + y >= surface ? blend(from, toneAt(x0 + x, y0 + y, Math.max(3, y0 + y - surface))[1], 0.42) : from);
    }
  }
}
