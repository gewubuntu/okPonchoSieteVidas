// The shared kit for World 5's animals (GDD-ENM-06, GDD-ART-05, GDD-ART-06): the Cenote's 24 colours and the outline. Drawn like the other worlds', on a grid of drawing
// pixels, each 2 x 2 art pixels (half a game pixel).
import { CENOTE_PALETTE } from '../cenote/kit.mjs';
import { OUTLINE } from '../enemies1/kit.mjs';
import { layer } from '../enemies4/kit.mjs';

export { paste, px, shifted } from '../enemies1/kit.mjs';
export { layer, OUTLINE };
export const W5 = CENOTE_PALETTE;
/** Every colour an animal of World 5 may use: the Cenote's 24 and the outline. */
export const ANIMAL_COLOURS = [...Object.values(W5), OUTLINE];
