// La Ronca (GDD-BOS-06, GDD-ART-06), the drowned bell: green bronze under lime that dripped on her for three hundred years, a band of waves round her waist, a lip of bright amber, and two
// round amber studs that look like eyes. In drawing px (half a game px). Her outline is the box that hurts and that he stands on (`RONCA` in `src/config/tuning.ts`).
import { layer, OUTLINE, px, W5 } from '../enemies5/kit.mjs';
import { ellipse, Grid } from '../raster.mjs';
import { hash, lumps } from './kit.mjs';

/** RONCA.width x height, game px, in a frame with a little room to both sides and under it, her crown's top on the frame's. */
const W = 64, H = 56, LIP = 8;
export const FRAME = { w: 144, h: 116 };
/** Her lip's four ways, a row of the sheet each: amber; glowing, he is coming up fast enough; dull, full of water; and all of her white, just rung. Each whole, with one crack and with two. */
export const LIPS = ['amber', 'hot', 'dull', 'rung'];
export const CRACKED = 3;
export const CLAPPER = { frame: { w: 32, h: 26 }, looks: ['amber', 'hot'] };

/** Half her width `down` game px under her crown's top: a round shoulder, a straight waist and a flared lip. */
export function halfWidth(down) {
  const t = down / H;
  if (t < 0.3) return Math.round(9 + 12 * Math.sqrt(Math.max(0, t) / 0.3));
  if (t < 0.7) return Math.round(21 + 3 * ((t - 0.3) / 0.4));
  return Math.round(24 + 8 * ((t - 0.7) / 0.3) ** 1.6);
}
/** The same on the finer grid, smooth and never wider. */
const half = (y) => { const d = y / 2; const k = Math.floor(d), f = d - k; return 2 * Math.min(halfWidth(Math.min(H, d)), halfWidth(k) * (1 - f) + halfWidth(Math.min(H, k + 1)) * f) - 1; };
const C = FRAME.w / 2;

const CRACKS = [[[14, 55], [11, 49], [15, 44], [12, 38], [16, 33]], [[-15, 55], [-13, 47], [-17, 42], [-14, 36]]];

function bell(lip, cracks) {
  const g = new Grid(FRAME.w, FRAME.h);
  const tall = H * 2;
  const metal = [W5.bronzeLit, W5.bronze, W5.moss, W5.near];
  const rim = { amber: [W5.bone, W5.gold, W5.root, W5.root], hot: [W5.foam, W5.foam, W5.bone, W5.gold], dull: [W5.stone, W5.shade, W5.deep, W5.far], rung: null }[lip];
  for (let y = 0; y < tall; y++) {
    const w = half(y);
    for (let x = Math.ceil(C - w); x < C + w; x++) {
      const u = (x + 0.5 - C) / w;
      // Lit at the left, a dark flank at the right with a thin light thrown back along its edge.
      let n = u < -0.9 ? 1 : u < -0.58 ? 0 : u < 0.22 ? 1 : u < 0.9 ? 2 : 1;
      const wear = lumps(x / 7 + 3, y / 5) - 0.5;
      if (u > -0.5 && u < 0.5 && wear > 0.3) n = Math.max(0, n - 1);
      if (wear < -0.34) n = Math.min(3, n + 1);
      g.set(x, y, metal[n]);
    }
  }
  const at = (x, y) => g.get(x, y) !== null;
  const row = (y, colour, from = -1, to = 1) => { const w = half(y); for (let x = Math.ceil(C - w); x < C + w; x++) { const u = (x - C) / w; if (u >= from && u <= to && at(x, y)) g.set(x, y, colour); } };
  // Ribs: a dark groove with a lit edge under it, where they always were.
  for (const y of [22, 52, 54, 84, 92]) { row(y, W5.near); row(y + 1, W5.bronzeLit, -0.85, 0.1); }
  // The waves round her waist, between the two ribs.
  for (let x = Math.ceil(C - half(70)) + 2; x < C + half(70) - 2; x++) {
    const y = 69 + Math.round(3.4 * Math.sin((x - C) / 4.1));
    if (!at(x, y)) continue;
    g.set(x, y, x < C + 12 ? W5.bronzeLit : W5.bronze);
    g.set(x, y + 1, W5.near);
    if (Math.round(x - C) % 26 === 0) for (const [dx, dy] of [[0, -8], [-1, -7], [1, -7], [0, -6]]) g.set(x + dx, y + dy, x < C + 12 ? W5.bronzeLit : W5.bronze);
  }
  // Lime, in runs down from her crown and off the upper rib.
  for (let i = 0; i < 26; i++) {
    const from = i < 15 ? 3 : 56, x = Math.round(C + (i < 15 ? 32 : 78) * (hash(i, 5) - 0.5)), long = (i < 15 ? 9 : 6) + Math.round((i < 15 ? 24 : 15) * hash(i, 6) ** 2);
    for (let k = 0; k < long; k++) if (at(x, from + k)) { g.set(x, from + k, k > long - 3 ? W5.stone : W5.bone); if (k < long * 0.5 && at(x + 1, from + k)) g.set(x + 1, from + k, W5.stone); }
  }
  for (let y = 2; y < 8; y++) for (let x = Math.ceil(C - half(y)) + 1; x < C + half(y) - 1; x++) if (lumps(x / 3, y / 2 + 9) > 0.35) g.set(x, y, x < C + 6 ? W5.bone : W5.stone);
  // Weed on her shoulder.
  for (let i = 0; i < 9; i++) { const x = Math.round(C + 22 + 12 * hash(i, 15)), long = 4 + Math.round(9 * hash(i, 16)); for (let k = 0; k < long; k++) if (at(x, 24 + k)) g.set(x, 24 + k, k === 0 ? W5.fern : W5.leaf); }
  // Her lip.
  for (let y = tall - 2 * LIP; y < tall; y++) {
    const w = half(y);
    for (let x = Math.ceil(C - w); x < C + w && rim; x++) { const u = (x + 0.5 - C) / w; g.set(x, y, y === tall - 2 * LIP ? W5.near : rim[y === tall - 2 * LIP + 1 || (u > -0.84 && u < -0.5) ? 0 : u < 0.3 ? 1 : u < 0.94 ? 2 : 1]); }
  }
  if (rim) for (let i = -7; i <= 7; i++) { const x = Math.round(C + i * 8); for (let y = tall - 9; y < tall - 5; y++) if (at(x, y)) { g.set(x, y, rim[2]); g.set(x - 1, y, rim[0]); } }
  // The two studs; they never blink.
  for (const s of [-1, 1]) {
    layer(g, ellipse(C + s * 20, 36.5, 7.6, 7.6), [W5.bone, W5.gold, W5.root]);
    px(g, [[C + s * 20 - 4, 32], [C + s * 20 - 3, 32], [C + s * 20 - 4, 33], [C + s * 20 - 5, 34]], W5.foam);
    for (let y = 34; y < 41; y++) px(g, [[C + s * 20 - 1, y], [C + s * 20, y]], W5.root);
  }
  // The cracks her rings opened.
  CRACKS.slice(0, cracks).forEach((points) => points.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = points[i];
    for (let y = by * 2; y < ay * 2; y++) { const x = Math.round(C + 2 * (ax + ((bx - ax) * (ay - y / 2)) / (ay - by))); px(g, [[x - 2, y], [x + 2, y]].filter(([a, b]) => at(a, b)), W5.near); px(g, [[x - 1, y], [x, y], [x + 1, y]].filter(([a, b]) => at(a, b)), lip === 'dull' ? W5.glint : OUTLINE); }
  }));
  // Just rung: all of her light, her lines still in it.
  if (lip === 'rung') g.cells.forEach((c, i) => { if (c) g.cells[i] = c === W5.near || c === OUTLINE ? W5.bronzeLit : c === W5.moss ? W5.bone : W5.foam; });
  // The outline lies inside her box.
  const edge = [];
  for (let y = 0; y < FRAME.h; y++) for (let x = 0; x < FRAME.w; x++) if (at(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !at(x + dx, y + dy))) edge.push([x, y]);
  px(g, edge, OUTLINE);
  return g;
}

/** Her clapper, hanging from the middle of her lip: what he rings her by. */
function clapper(hot) {
  const g = new Grid(CLAPPER.frame.w, CLAPPER.frame.h);
  const tones = hot ? [W5.foam, W5.foam, W5.bone] : [W5.bone, W5.gold, W5.root];
  layer(g, (x, y) => Math.abs(x - 16) < 2.5 && y < 10, tones);
  layer(g, ellipse(16, 15.5, 10, 7.6), tones);
  px(g, [[10, 13], [11, 12], [12, 11], [13, 11]], W5.foam);
  g.outline(OUTLINE, 1);
  return g;
}

export const drawFrames = () => LIPS.flatMap((lip) => Array.from({ length: CRACKED }, (_, n) => bell(lip, n)));
export const drawClapper = () => [clapper(false), clapper(true)];
