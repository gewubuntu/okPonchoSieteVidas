// GDD-ART-06, GDD-TEC-03: what of World 5's four layers can be seen where, a cell of 32 px at a time, so that the game draws no rock where there is none and nothing
// behind rock that hides it. Written beside the pictures (`make-cenote.mjs`) as `src/ui/scenery/caveCells.ts`.
import { PLACES } from './pictures.mjs';

export const CELL = 32;
/** A cell's layers, added up to its digit: the rock, what stands still behind it, and the two strips of cave behind both. */
const ROCK = 1;
const BACK = 2;
const STRIPS = 4;

/** Each place's cells, a hex digit a cell, a text a row. The arena's rock counts whole and with its banks gone. `skiesOf` gives the windows (`skyWindows` in `src/ui/cenoteLook.ts`) of a level, where the open sky hides the strips. */
export function cellsOf(pictures, levels, skiesOf) {
  return Object.fromEntries(Object.entries(PLACES).map(([place, id]) => {
    const skies = skiesOf(levels[id]);
    const { w, h } = pictures[`rock-${place}.png`];
    const rocks = [`rock-${place}.png`, `rock-${place}-open.png`].flatMap((name) => (pictures[name] ? [pictures[name].toRgba()] : []));
    const back = pictures[`back-${place}.png`].toRgba();
    /** The least and the most any px of a cell covers what is behind it. */
    const cover = (rgba, x0, y0) => {
      let [least, most] = [255, 0];
      for (let y = y0; y < Math.min(h, y0 + CELL); y++) for (let x = x0; x < Math.min(w, x0 + CELL); x++) { const a = rgba[(y * w + x) * 4 + 3]; least = Math.min(least, a); most = Math.max(most, a); }
      return { least, most };
    };
    const rows = Array.from({ length: Math.ceil(h / CELL) }, (_, row) => Array.from({ length: Math.ceil(w / CELL) }, (_, col) => {
      const at = [col * CELL, row * CELL];
      const rock = rocks.map((r) => cover(r, ...at));
      const behind = cover(back, ...at);
      const hidden = rock.every((r) => r.least === 255);
      const sky = skies.some((s) => at[0] >= s.x && at[0] + CELL <= s.x + s.w && at[1] >= s.y && at[1] + CELL <= s.y + s.h);
      return ((rock.some((r) => r.most > 0) ? ROCK : 0) + (behind.most > 0 && !hidden ? BACK : 0) + (behind.least < 255 && !hidden && !sky ? STRIPS : 0)).toString(16);
    }).join(''));
    return [place, rows];
  }));
}

/** The module the game reads. */
export const cellsModule = (pictures, levels, skiesOf) => `// Written by scripts/art/make-cenote.mjs with the pictures of World 5's levels: do not edit (GDD-ART-06, GDD-TEC-03).
import type { CavePlace } from './looks';

/** What is seen of a level's layers in each cell of ${CELL} px: ${ROCK} the rock, ${BACK} what stands still behind it, ${STRIPS} the strips of cave behind both, added up. */
export const CAVE_CELL = ${CELL};
export const CAVE_CELLS: Readonly<Record<CavePlace, readonly string[]>> = {
${Object.entries(cellsOf(pictures, levels, skiesOf)).map(([place, rows]) => `  ${place}: [\n${rows.map((r) => `    '${r}',\n`).join('')}  ],\n`).join('')}};
`;
