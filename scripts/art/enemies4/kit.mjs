// The shared kit for World 4's enemy sprites (GDD-ENM-05, GDD-ART-05, GDD-ART-06): the Selva's 24 colours, the outline and the telegraph's
// red, which every world keeps (GDD-ENM-01). Drawn like the other worlds', on a grid of drawing pixels, each 2 x 2 art pixels (half a game
// pixel); the helpers are World 1's.
import { FLASH, flashed as redden, shaded } from '../enemies1/kit.mjs';
import { Grid } from '../raster.mjs';
import { OUTLINE, SELVA_PALETTE } from '../selva.mjs';

export { paste, px, shaded, shifted } from '../enemies1/kit.mjs';
export { FLASH, OUTLINE };
export const W4 = SELVA_PALETTE;

/** Every colour a World 4 enemy may use: the Selva's 24, the outline and the flash's two reds. */
export const ENEMY_COLOURS = [...Object.values(W4), OUTLINE, FLASH.colour, FLASH.shade];

/** The colours that turn the flash's darker red (the shadows); the rest turn its red. */
const DARKS = [W4.mossDeep, W4.jade, W4.jadeDeep, W4.abyss, W4.terraShade, W4.bark, W4.stoneShade, W4.reserve2];
export const flashed = (src) => redden(src, FLASH, DARKS);

/** Paints `test` with `mat` on its own layer, with an outline where it lies over what is already there. */
export function layer(g, test, mat) {
  const l = new Grid(g.width, g.height);
  shaded(l, test, mat);
  const beside = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => l.get(x + dx, y + dy));
  for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) if (!l.get(x, y) && g.get(x, y) && beside(x, y)) g.set(x, y, OUTLINE);
  for (let i = 0; i < l.cells.length; i++) if (l.cells[i]) g.cells[i] = l.cells[i];
}

/** `src` turned upside down. */
export function upended(src) {
  const g = new Grid(src.width, src.height);
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) g.cells[(src.height - 1 - y) * src.width + x] = src.get(x, y);
  return g;
}
