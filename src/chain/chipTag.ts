// GDD-UI-06: the player chip's picture, a woven tag hung on two threads from the top band's fringe, with its text in the middle: the filled
// rectangles that make it, in drawing px (2 to a game px). Pure data, no Phaser and no canvas, so it can be unit tested (L-010);
// `playerView.ts` paints them. Its sizes are `PLAYER_CHIP`'s, its colours `UI_LOOK`'s, with the near-black outline (GDD-ART-07).
import { PLAYER_CHIP, UI_LOOK } from '../config/tuning';
import { textLayers, textWidth, type Rect } from '../ui/pixelFont';

/** From the cloth's top to the text's capitals' top, in game px. */
export const TAG_TEXT_TOP = 8;

/** The tag's picture in drawing px: what to fill, bottom first. */
export interface TagPicture {
  readonly width: number;
  readonly height: number;
  readonly rects: readonly (Rect & { readonly color: string })[];
}

/**
 * The tag for `label`, on a cloth `w` game px wide whose top lies `drop` game px under the threads'. The picture's origin is the outline's
 * left edge, 1 game px left of the cloth's, and the threads' top.
 */
export function chipTag(label: string, chosen: boolean, w: number, drop: number): TagPicture {
  const { cloth, point, thread } = PLAYER_CHIP;
  const { ink, navy, cream, red, redLight, blue, crimson } = UI_LOOK;
  const rects: (Rect & { color: string })[] = [];
  // In drawing px, from the cloth's top left.
  const fine = (x: number, y: number, width: number, height: number, color: string) => rects.push({ x: x + 2, y: y + 2 * drop, w: width, h: height, color });
  // The same in game px.
  const fill = (x: number, y: number, width: number, height: number, color: string) => fine(2 * x, 2 * y, 2 * width, 2 * height, color);
  // A row of points, one each `point.w` along the whole width from `y` down, `rows` drawing rows of each, each row a px in from both sides of
  // the one above; `grow` widens them for their outline and moves them down as far.
  const points = (y: number, rows: number, color: string, grow = 0) => {
    for (let i = 0; i < w / point.w; i++) {
      for (let k = 0; k < rows; k++) fine(2 * point.w * i + k - grow, 2 * y + k + grow, 2 * (point.w - k + grow), 1, color);
    }
  };
  // The threads, 3 px wide with their outline, their core a square a game px from the top down. Their lower ends lie under the cloth's
  // outline and the cloth, which are painted over them.
  const twist = [red, red, redLight];
  for (const x of [thread.in, w - thread.in - 3]) {
    fill(x, -drop, 3, drop + 1, ink);
    for (let i = 0; i <= drop; i++) fill(x + 1, i - drop, 1, 1, twist[i % twist.length]!);
  }
  // The outline: 1 game px round the cloth and under the points. The points grown by 1 drawing px as well would lie wholly under these and the
  // cloth's (L-025).
  fill(-1, -1, w + 2, cloth + 2, ink);
  points(cloth, 2 * point.h, ink, 2);
  points(cloth, 2 * point.h, chosen ? cream : red);
  fill(0, 0, w, cloth, chosen ? red : navy);
  // Along the top a cream line and a band with cream points; along the bottom a cream line.
  fill(0, 0, w, 1, cream);
  fill(0, 1, w, point.h, chosen ? crimson : blue);
  points(1, 2 * point.h - 1, cream);
  fill(0, cloth - 1, w, 1, cream);
  // The text, its box centred across the cloth.
  for (const layer of textLayers([label], { color: cream, outline: chosen ? ink : null }).layers) {
    for (const r of layer.rects) fine(r.x + w - textWidth(label), r.y + 2 * TAG_TEXT_TOP, r.w, r.h, layer.color);
  }
  return { width: 2 * (w + 2), height: 2 * (drop + cloth + point.h + 1), rects };
}
