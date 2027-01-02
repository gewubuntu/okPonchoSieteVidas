// The Anguila (GDD-ENM-06), Ophisternon infernale, the blind eel of Yucatán's caves: flesh pink, no eyes, no fins. In the cloud only her back shows, winding; she strikes straight up out
// of it, her jaws open. In drawing px (half a game px).
import { ellipse, Grid, polygon } from '../raster.mjs';
import { layer, OUTLINE, px, W5 } from './kit.mjs';

/** Winding: 52 x 16 game px, the cloud's line at its middle. Striking: 24 x 76 game px, her snout's tip at TOP, her body down to the frame's foot, in the middle of it. */
export const FRAME = { w: 104, h: 32 };
export const LOOKS = ['wind0', 'wind1', 'wind2', 'wind3'];
export const STRIKE = { frame: { w: 48, h: 152 }, top: 6, looks: ['strike0', 'strike1'] };

const SKIN = [W5.flesh, W5.flesh, W5.wine];

/** Her back out of the cloud, its waves `phase` of the way on: her head at the right, held a little up. */
function winding(phase) {
  const g = new Grid(FRAME.w, FRAME.h);
  const line = (x) => 17 + 5 * Math.sin(x / 9.5 - phase * Math.PI * 2) * Math.min(1, (104 - x) / 26);
  const thick = (x) => (x < 6 || x > 99 ? 0 : x > 84 ? 5.4 * Math.sqrt(Math.max(0, 1 - ((x - 86) / 13.5) ** 2)) : 1 + 4.4 * ((x - 6) / 78) ** 0.6);
  layer(g, (x, y) => Math.abs(y - line(x)) <= thick(x), SKIN);
  for (let x = 12; x < 96; x++) {
    const [y, t] = [line(x), thick(x)];
    if (t > 2) g.set(x, Math.round(y - t * 0.62), W5.bone);
    // Her dark side, its edge broken, and the pores down the middle of it.
    for (let k = Math.round(t * (0.25 + 0.3 * ((x * 7) % 5) / 5)); k < t - 0.6; k++) g.set(x, Math.round(y + k), W5.wine);
    if (x % 7 === 0 && x < 82) g.set(x, Math.round(y), W5.bone);
  }
  // Her gill and her jaw's line; no eye.
  px(g, [[82, Math.round(line(82) - 2)], [81, Math.round(line(82) - 1)], [81, Math.round(line(82))], [82, Math.round(line(82) + 1)]], W5.wine);
  px(g, [88, 89, 90, 91, 92, 93, 94, 95, 96].map((x) => [x, Math.round(line(x) + 1.4)]), W5.wine);
  g.outline(OUTLINE, 1);
  return g;
}

/** Straight up out of the cloud, her body bent a little to `side`. */
function striking(side) {
  const { frame, top } = STRIKE;
  const g = new Grid(frame.w, frame.h);
  const mid = (y) => 24 + side * 2.6 * Math.sin((y - top) / 15) * Math.min(1, (y - top) / 26);
  const wide = (y) => 12.3 + Math.sin((y - top) / 21);
  layer(g, (x, y) => y > top + 20 && Math.abs(x - mid(y)) <= wide(y), SKIN);
  for (let y = top + 24; y < frame.h; y++) {
    const [m, w] = [mid(y), wide(y)];
    for (let k = 0; k < 3; k++) g.set(Math.round(m - w + 2 + k), y, k === 1 ? W5.bone : W5.flesh);
    // Her dark side, its edge broken, and the pores down the middle of her.
    for (let x = Math.round(m + w * (0.35 + 0.22 * ((Math.floor(y / 2) * 7) % 5) / 5)); x < m + w - 1; x++) g.set(x, y, W5.wine);
    if (y % 9 < 2) g.set(Math.round(m + 1), y, W5.bone);
  }
  // Her head: two jaws thrown open round a dark throat, small teeth on both.
  layer(g, ellipse(24, top + 24, 14, 12), SKIN);
  layer(g, polygon([[11, top + 24], [9, top + 8], [12, top], [18, top + 5], [21, top + 20]]), SKIN);
  layer(g, polygon([[37, top + 24], [39, top + 10], [37, top + 3], [30, top + 7], [27, top + 20]]), SKIN);
  g.fill(polygon([[17, top + 8], [24, top + 28], [31, top + 9], [30, top + 24], [24, top + 31], [18, top + 24]]), W5.wine);
  g.fill((x, y) => polygon([[18, top + 7], [24, top + 25], [30, top + 9]])(x, y) && y > top + 6, OUTLINE);
  for (const [x, y] of [[17, 7], [18, 11], [19, 15], [20, 19], [31, 9], [30, 13], [29, 17]]) px(g, [[x, top + y], [x + (x < 24 ? 1 : -1), top + y + 1]], W5.foam);
  px(g, [[11, top + 6], [11, top + 7], [11, top + 8], [12, top + 4], [12, top + 12], [12, top + 13], [13, top + 20], [14, top + 23]], W5.bone);
  g.outline(OUTLINE, 1);
  return g;
}

export const drawFrames = () => [0, 0.25, 0.5, 0.75].map(winding);
export const drawStrikes = () => [striking(1), striking(-1)];
