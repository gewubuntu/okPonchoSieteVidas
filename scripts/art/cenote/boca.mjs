// What is seen where a level of World 5 stands open to the sky (GDD-ART-06; 5-1's start and its open cenote): two strips that repeat every 480 game px and lag
// behind the camera, both as high in the level as they are drawn here. Behind, a golden late sky with the jungle in its haze; before it the cenote's own far wall, pale
// limestone in the sun with the forest on its rim and its vines and roots hanging to the water.
import { P, Pix, hash, lumps } from './kit.mjs';

const WIDE = 480;
/** `x` from `at` on a strip that repeats, px, negative to its left. */
const off = (x, at) => ((((x - at + WIDE * 1.5) % WIDE) + WIDE) % WIDE) - WIDE / 2;

/** A crown of leaves: an oval lump in three tones, lit from the upper left, its edge and its shades broken into leaves. */
function crown(c, at, top, rx, ry, tones, seed) {
  for (let y = Math.floor(top - ry); y <= top + ry; y++) {
    for (let dx = -rx - 3; dx <= rx + 3; dx++) {
      const u = dx / rx, v = (y - top) / ry;
      const leaf = lumps((at + dx) / 3.2 + seed, y / 2.6);
      const far = u * u + v * v;
      if (far > 0.72 + 0.34 * leaf) continue;
      const light = -0.55 * u - 0.9 * v + 1.3 * (leaf - 0.5) + 0.25 * (hash(at + dx, y + seed) - 0.5);
      c.set((((at + dx) % WIDE) + WIDE) % WIDE, y, tones[light > 0.42 ? 0 : light > -0.18 ? 1 : 2]);
    }
  }
}

/** A palm: a thin bent trunk and its fronds. */
function palm(c, at, foot, tall, tones, seed) {
  const bend = 7 * (hash(at, seed) - 0.5);
  const put = (x, y, t) => c.set((((Math.round(x)) % WIDE) + WIDE) % WIDE, Math.round(y), t);
  for (let k = 0; k < tall; k++) { const x = at + bend * (k / tall) ** 2; put(x, foot - k, tones[2]); put(x + 1, foot - k, tones[2]); if (k % 3 === 0) put(x, foot - k, tones[1]); }
  const hx = at + bend, hy = foot - tall;
  for (let f = 0; f < 7; f++) {
    const a = Math.PI * (1.02 + f * 0.16) + (f > 3 ? 0.02 : -0.02);
    const long = 13 + 5 * hash(f, at);
    for (let k = 0; k < long; k++) {
      const x = hx + Math.cos(a) * k, y = hy + Math.sin(a) * k * 0.7 + (k * k) / 17;
      put(x, y, tones[f < 4 ? 0 : 1]);
      put(x, y + 1, tones[1]);
      if (k > 3 && k % 2 === 0) { put(x, y + 2, tones[1]); put(x, y + 3, tones[2]); }
    }
  }
}

/** The sky: gold, paler to the horizon, the sun low in it, two rows of jungle in the haze. `height` px. */
export function drawSky(height) {
  const c = new Pix(WIDE, height);
  const bands = [[0, P.gold], [80, P.lit], [112, P.bone]];
  for (let y = 0; y < height; y++) for (let x = 0; x < WIDE; x++) {
    let n = 0;
    bands.forEach(([from], i) => { const wave = 2 * Math.sin((x / WIDE) * Math.PI * 4 + i); if (y + wave >= from + ((x + y) % 2 === 0 && i > 0 ? 7 : 0)) n = i; });
    c.set(x, y, bands[n][1]);
  }
  // The sun, and thin clouds across it.
  for (let y = -17; y <= 17; y++) for (let x = -17; x <= 17; x++) { const d = Math.hypot(x, y); if (d < 15.4 || (d < 17.4 && (x + y) % 2 === 0)) c.set(330 + x, 82 + y, P.foam); }
  for (const [at, y, long] of [[310, 77, 46], [352, 88, 34], [60, 62, 70], [110, 66, 44], [210, 36, 60], [430, 48, 52]]) for (let x = 0; x < long; x++) {
    const thick = Math.round(2.6 * Math.sin((x / long) * Math.PI));
    for (let k = 0; k < thick; k++) c.set((at + x) % WIDE, y + k - (x % 11 < 4 ? 1 : 0), k === 0 ? P.foam : y > 70 ? P.gold : P.bone);
  }
  const row = (base, tones, seed, step, rx, ry) => {
    for (let i = 0; i < WIDE / step; i++) crown(c, Math.round(i * step + step * hash(i, seed)), Math.round(base - 7 * hash(i, seed + 1)), Math.round(rx * (0.75 + 0.6 * hash(i, seed + 2))), Math.round(ry * (0.7 + 0.7 * hash(i, seed + 3))), tones, seed + i);
    for (let y = base + 3; y < height; y++) for (let x = 0; x < WIDE; x++) c.set(x, y, tones[1]);
  };
  const farTones = [P.glint, P.bronzeLit, P.bronzeLit].map((t, i) => (i === 0 ? P.bronzeLit : t));
  row(132, farTones, 21, 22, 16, 9);
  for (const at of [40, 196, 284, 447]) palm(c, at, 128, 26 + Math.round(8 * hash(at, 4)), [P.bronzeLit, P.bronzeLit, P.bronzeLit], 5);
  row(150, [P.bronzeLit, P.bronze, P.bronze], 51, 27, 20, 12);
  return c;
}

/** The cenote's far wall, its rim at about y 166, down to `height`; see-through over the forest on it. */
export function drawRim(height) {
  const c = new Pix(WIDE, height);
  const rim = (x) => 168 + 5 * Math.sin((x / WIDE) * Math.PI * 4) + 3 * Math.sin((x / WIDE) * Math.PI * 14 + 2);
  const tones = [P.stone, P.shade, P.deep, P.far, P.mid];
  for (let x = 0; x < WIDE; x++) {
    const top = Math.round(rim(x));
    for (let y = top; y < height; y++) {
      const down = y - top;
      const wob = y + 3 * Math.sin((x / WIDE) * Math.PI * 6) + 2 * (lumps(x / 9, 7) - 0.5);
      const bed = Math.floor(wob / 11);
      const into = wob - bed * 11;
      // Long low hollows in it; the deeper, the further it draws back from the light.
      const hollow = 0.65 * lumps(x / 30 + 40, y / 9) + 0.35 * lumps(x / 9, y / 5 + 70);
      let t = -0.1 + down / 88 + 1.1 * (lumps(x / 19, y / 8 + 30) - 0.5) + 0.5 * (lumps(x / 5, y / 3) - 0.5) + 0.35 * (hash(bed, 61) - 0.5) + (hollow > 0.66 ? 1 : 0);
      if (into < 1 && hash(Math.floor(x / 7), bed + 11) > 0.3) t += 1;
      else if (into < 2 && hash(Math.floor(x / 11), bed + 12) > 0.5) t -= 0.8;
      c.set(x, y, tones[Math.max(0, Math.min(4, Math.floor(t + 0.35)))]);
    }
    // Rain's dark streaks down the stone.
    const streak = lumps(x / 5, 90);
    if (streak > 0.66) for (let k = 0; k < 90 * (streak - 0.5) * 2; k++) if (hash(x, k) > 0.25) c.set(x, top + k, c.get(x, top + k) === P.stone ? P.shade : P.deep);
  }
  // Roots of the trees on the rim, down the wall to the water, and vines with their leaves.
  const hang = (at, long, body, edge, leaves, seed) => {
    let x = at;
    for (let k = 0; k < long; k++) {
      x = at + 2.2 * Math.sin(k / 17 + seed) + 1.1 * Math.sin(k / 6 + seed * 2);
      const y = Math.round(rim(at)) + k - 2;
      const wide = leaves ? 1 : k < long * 0.35 ? 3 : k < long * 0.75 ? 2 : 1;
      for (let m = 0; m < wide; m++) c.set((Math.round(x) + m + WIDE) % WIDE, y, m === 0 ? edge : body);
      if (leaves && k % 3 === 0) { const s = hash(k, seed) > 0.5 ? 1 : -1; c.set((Math.round(x) + s + WIDE) % WIDE, y, P.fern); c.set((Math.round(x) + 2 * s + WIDE) % WIDE, y + 1, P.leaf); c.set((Math.round(x) + s + WIDE) % WIDE, y + 1, P.leaf); }
    }
  };
  for (let i = 0; i < 17; i++) hang(Math.round(i * 28 + 20 * hash(i, 71)), 40 + Math.round(150 * hash(i, 72)), P.root, P.stone, false, i);
  for (let i = 0; i < 44; i++) hang(Math.round(i * 11 + 9 * hash(i, 81)), 16 + Math.round(90 * hash(i, 82) ** 2), P.leaf, P.moss, true, i + 30);
  // The forest on the rim.
  const green = [P.fern, P.leaf, P.moss];
  for (const [at, tall] of [[28, 52], [170, 60], [262, 44], [395, 56]]) palm(c, at, 166, tall, green, 9);
  for (let i = 0; i < 20; i++) crown(c, Math.round(i * 24 + 16 * hash(i, 101)), Math.round(158 - 9 * hash(i, 102)), 15 + Math.round(9 * hash(i, 103)), 9 + Math.round(8 * hash(i, 104)), green, i + 3);
  for (let i = 0; i < 48; i++) crown(c, Math.round(i * 10 + 8 * hash(i, 111)), Math.round(168 + 5 * hash(i, 112)), 8 + Math.round(4 * hash(i, 113)), 5 + Math.round(3 * hash(i, 114)), i % 3 === 0 ? [P.leaf, P.moss, P.moss] : green, i + 60);
  return c;
}
