// The Dama Blanca (GDD-ENM-06), Typhliasina pearsei, the white lady of Yucatán's caves: a pale fish with no eyes and no colour, one long fin round her tail, and feelers with which she
// hears. At home her feelers hang; when she hears they stand out straight; in her rush they lie back. Facing right, in drawing px (half a game px).
import { Grid, polygon, stroke } from '../raster.mjs';
import { layer, OUTLINE, px, W5 } from './kit.mjs';

/** 48 x 28 game px, centred on the 22 x 10 game px box both ways (tuning DAMA). */
export const FRAME = { w: 96, h: 56 };
export const BOX = { x0: 26, y0: 18, x1: 70, y1: 38 };
export const LOOKS = ['calm0', 'calm1', 'hear0', 'hear1', 'rush0', 'rush1'];

const BODY = [W5.foam, W5.bone, W5.flesh];
const FIN = [W5.bone, W5.flesh, W5.wine];
const C = 28;

/** The line of her back's middle at `x`, her tail swung by `sway`. */
const spine = (x, sway) => C + sway * Math.max(0, (52 - x) / 40) ** 1.6;
/** Her half height along her length: a big blunt head, a body that runs out into her tail. */
const half = (x) => (x > 72 || x < 12 ? 0 : x > 56 ? 9 * Math.sqrt(Math.max(0, 1 - ((x - 56) / 16) ** 2)) : 1.6 + 7.4 * ((x - 12) / 44) ** 0.85);

function drawn({ sway = 0, feel = 'hang', mouth = false }) {
  const g = new Grid(FRAME.w, FRAME.h);
  const body = (grow, from, to) => (x, y) => x >= from && x <= to && Math.abs(y - spine(x, sway)) <= half(x) + grow;
  // The one long fin over her back, round her tail and under her.
  layer(g, (x, y) => { const wave = 1.3 * Math.sin(x / 3.1 + sway); return x >= 6 && x <= 54 && Math.abs(y - spine(x, sway)) <= (Math.max(2.2, half(x)) + 4.2 * Math.min(1, (56 - x) / 14) + wave * 0.5) * Math.sqrt(Math.min(1, (x - 6) / 13)); }, FIN);
  for (let x = 10; x < 52; x += 3) for (const s of [-1, 1]) { const y = Math.round(spine(x, sway) + s * (half(x) + 2.4)); if (g.get(x, y) && g.get(x, y) !== OUTLINE) g.set(x, y, W5.wine); }
  layer(g, body(0, 12, 73), BODY);
  // What is inside her shows through: her gills and the dark of her belly.
  g.fill((x, y) => x > 20 && x < 54 && y > spine(x, sway) + 1.5 && y < spine(x, sway) + half(x) * 0.62, W5.flesh, true);
  for (const x of [57, 60]) px(g, [[x + 1, C - 5], [x, C - 4], [x, C - 3], [x, C - 2], [x, C - 1], [x, C], [x + 1, C + 1], [x + 1, C + 2]], W5.wine);
  px(g, [[64, C - 6], [65, C - 6], [66, C - 5], [61, C - 7]], W5.foam);
  // Where eyes would be, two pale dents; her wide mouth.
  px(g, [[66, C - 2], [67, C - 2], [66, C - 1]], W5.flesh);
  if (mouth) { px(g, [[67, C + 3], [68, C + 3], [69, C + 3], [70, C + 3], [68, C + 4], [69, C + 4], [70, C + 4]], W5.wine); } else px(g, [[65, C + 4], [66, C + 4], [67, C + 3], [68, C + 3], [69, C + 2], [70, C + 2]], W5.wine);
  layer(g, feel === 'back' ? polygon([[56, 31], [44, 36], [42, 33], [54, 28]]) : polygon([[57, 31], [48, 42], [44, 40], [52, 29]]), FIN);
  const lines = { hang: [[[69, 33], [72, 38], [70, 45]], [[66, 35], [67, 41], [64, 46]], [[72, 29], [77, 33], [77, 39]]], out: [[[70, 32], [80, 34], [92, 33]], [[67, 35], [78, 41], [90, 44]], [[71, 24], [80, 20], [92, 20]]], back: [[[69, 33], [60, 40], [46, 42]], [[71, 23], [62, 16], [48, 14]]] }[feel];
  g.outline(OUTLINE, 1);
  // Her feelers, thinner than an outline can go round: pale, dark at one side.
  for (const l of lines) { g.fill((x, y) => stroke(l.map(([a, b]) => [a + 0.5, b + 1.2]), 1.5)(x, y) && g.get(Math.floor(x), Math.floor(y)) === null, OUTLINE); g.fill(stroke(l, 1.5), W5.bone); }
  return g;
}

export const drawFrames = () => [drawn({ sway: -5 }), drawn({ sway: 5 }), drawn({ sway: -2, feel: 'out' }), drawn({ sway: 2, feel: 'out', mouth: true }), drawn({ sway: -8, feel: 'back', mouth: true }), drawn({ sway: 8, feel: 'back', mouth: true })];
