// The Jicotea (GDD-ENM-06), Trachemys venusta, the painted slider of Yucatán's cenotes: a low shell of scutes ringed in yellow, a striped head and flippers. Asleep she floats with
// her head drawn down and her eye shut; ridden she is awake and beats her flippers, up on the way down and down on the way up. Facing right, in drawing px (half a game px).
import { ellipse, Grid, polygon, stroke } from '../raster.mjs';
import { layer, OUTLINE, px, W5 } from './kit.mjs';

/** 56 x 32 game px, of which she fills 48 across, the width of the wells she floats in (GDD-WLD-27); her shell, JICOTEA.width x height (36 x 14 game px), lies in it at BOX, its top the line he stands on. */
export const FRAME = { w: 112, h: 64 };
export const BOX = { x0: 16, y0: 16, x1: 88, y1: 44 };
export const LOOKS = ['sleep0', 'sleep1', 'level', 'sink', 'rise'];

const SHELL = [W5.leaf, W5.leaf, W5.moss];
const SKIN = [W5.fern, W5.leaf, W5.moss];
const BELLY = [W5.bone, W5.lit, W5.stone];

/** The shell's top line, px under the box's top, at `u`, -1 to 1 along it: nearly flat where he stands, falling away to both ends. */
const dome = (u) => 1 + 17 * Math.abs(u) ** 3.6;

function shell(g) {
  const { x0, x1, y0 } = BOX;
  const mid = (x0 + x1) / 2, half = (x1 - x0) / 2;
  // The belly's plate, the shell over it, and the ring of plates between them.
  layer(g, polygon([[x0 + 7, y0 + 19], [x1 - 7, y0 + 19], [x1 - 15, y0 + 27], [x0 + 15, y0 + 27]]), BELLY);
  layer(g, (x, y) => Math.abs((x - mid) / half) < 1 && y >= y0 + dome((x - mid) / half) && y < y0 + 20, SHELL);
  layer(g, (x, y) => x > x0 + 1 && x < x1 - 1 && y >= y0 + 17 && y < y0 + 22, [W5.gold, W5.gold, W5.root]);
  for (let x = x0 + 8; x < x1 - 2; x += 8) px(g, [[x, y0 + 18], [x, y0 + 19], [x, y0 + 20], [x, y0 + 21]], W5.root);
  // Its scutes: five along it, each with rings of growth, lit at the upper left.
  const edges = [-0.99, -0.62, -0.22, 0.22, 0.62, 0.99].map((u) => mid + u * half);
  edges.slice(1, -1).forEach((x, i) => { const lean = (i - 1.5) * 2.2; for (let y = 0; y < 17; y++) { const at = Math.round(x + lean * (y / 17)); if (g.get(at, y0 + y) === W5.leaf || g.get(at, y0 + y) === W5.moss) g.set(at, y0 + y, OUTLINE); } });
  for (let i = 0; i < 5; i++) {
    const [a, b] = [edges[i] + 3, edges[i + 1] - 3];
    for (let x = Math.ceil(a); x < b; x++) {
      const top = y0 + Math.ceil(dome((x - mid) / half));
      for (const [d, colour] of [[1, W5.fern], [2, i === 2 || x < (a + b) / 2 ? W5.fern : W5.leaf], [6, W5.gold], [10, W5.moss]]) {
        const inset = d > 2 ? (d - 2) * 0.55 : 0;
        if (x > a + inset && x < b - inset && top + d < y0 + 16 && g.get(x, top + d) !== OUTLINE) g.set(x, top + d, colour);
      }
    }
  }
  for (let x = x0; x < x1; x++) for (let y = y0 + 15; y < y0 + 17; y++) if (g.get(x, y) === W5.leaf) g.set(x, y, W5.moss);
}

/** Her head, over the shell's edge, `dy` px lower, asleep or awake. */
function head(g, dy, awake) {
  layer(g, (x, y) => ellipse(89, 28 + dy, 8.5, 6.6)(x, y) || polygon([[89, 23 + dy], [99, 27 + dy], [99, 31 + dy], [89, 34.5 + dy]])(x, y), SKIN);
  // The yellow stripes of her kind, along her neck and behind her eye.
  for (const [x, y, w] of [[81, 30, 5], [88, 33, 8]]) for (let k = 0; k < w; k++) if (g.get(x + k, Math.round(y + dy - k * 0.2)) && g.get(x + k, Math.round(y + dy - k * 0.2)) !== OUTLINE) g.set(x + k, Math.round(y + dy - k * 0.2), W5.gold);
  px(g, [[81, 26 + dy], [82, 26 + dy], [83, 26 + dy]], W5.flesh);
  if (awake) {
    layer(g, ellipse(91, 26 + dy, 3.4, 3.4), [W5.foam, W5.foam, W5.glint]);
    px(g, [[91, 25 + dy], [92, 25 + dy], [91, 26 + dy], [92, 26 + dy], [91, 27 + dy], [92, 27 + dy]], OUTLINE);
  } else px(g, [[88, 26 + dy], [89, 27 + dy], [90, 27 + dy], [91, 27 + dy], [92, 27 + dy], [93, 26 + dy]], OUTLINE);
  px(g, [[95, 31 + dy], [96, 31 + dy], [97, 31 + dy], [98, 31 + dy]], W5.moss);
}

/** A flipper from her side at (x, y), its tip `dx`, `dy` from there. */
function flipper(g, x, y, dx, dy, w) {
  const flat = Math.abs(dx) > 20;
  layer(g, polygon(flat ? [[x, y - 5], [x + dx * 0.7, y - 4], [x + dx, y + 1], [x + dx * 0.8, y + 5], [x, y + 4]] : [[x - w, y - 3], [x + w, y - 3], [x + dx + 5, y + dy], [x + dx, y + dy + 4], [x + dx - 5, y + dy + 1]]), SKIN);
  for (let k = 2; k < 6; k++) { const t = k / 7; const [a, b] = [Math.round(x + dx * t), Math.round(y + dy * t)]; if (g.get(a, b) && g.get(a, b) !== OUTLINE) px(g, [[a, b]], W5.gold); }
}

function drawn({ awake = false, nod = 0, beat = 0 }) {
  const g = new Grid(FRAME.w, FRAME.h);
  layer(g, polygon([[22, 33], [8, 36], [20, 40]]), SKIN);
  // Thrown out to both sides on the way down, pushed under her on the way up.
  const [out, tip] = beat < 0 ? [23, 0] : beat > 0 ? [8, 16] : [13, 9];
  flipper(g, 29, 42, -out, tip, 7);
  flipper(g, 74, 42, out, tip, 7);
  shell(g);
  head(g, awake ? 2 : 4 + nod, awake);
  g.outline(OUTLINE, 1);
  return g;
}

export const drawFrames = () => [drawn({}), drawn({ nod: 2 }), drawn({ awake: true }), drawn({ awake: true, beat: -1 }), drawn({ awake: true, beat: 1 })];
