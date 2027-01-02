// Every picture of World 5's rooms by file name (GDD-ART-06), from its levels as the game has them: for each place its two strips of cave, its rock and what stands still
// behind it, for the open sky its two strips, and the net of light on the water. A level's pictures fit its tiles, so they are drawn again when its map changes.
import { drawRim, drawSky } from './boca.mjs';
import { CAVES, drawFar, drawNear } from './cueva.mjs';
import { drawDrowned, drawRoots } from './hundidos.mjs';
import { drawRock, factsOf } from './rock.mjs';
import { drawScene } from './scene.mjs';
import { drawLaja, drawMuro } from './things.mjs';
import { drawNet, drawSalt, drawWater } from './water.mjs';

/** The screen's height, and the far and the near strip's shares of the camera's rise (`BACKDROP_RISE` in `src/config/tuning.ts`): a strip is as tall as it is ever seen. */
const SCREEN = 270;
const RISE = { far: 0.1, near: 0.2 };
const TILE = 16;

/** Each place's level. */
export const PLACES = { boca: '5-1', rio: '5-2', aguas: '5-3', campanario: '5-4' };

/** How tall the far and the near strip of a level `rows` tiles tall are. */
export const stripHeight = (rows, share) => SCREEN + Math.ceil(share * Math.max(0, rows * TILE - SCREEN));

/** The arena with its banks broken away (GDD-BOS-06). */
const broken = (level) => ({ ...level, world: { ...level.world, solidTile: (x, y) => level.world.solidTile(x, y) && !level.ronca.banks.some((b) => x >= b.col0 && x <= b.col1 && y >= b.row0 && y <= b.row1) } });

/** `levels` by id, `backingAt` from `src/ui/cenoteLook.ts`; `only`, some of the places. */
export function buildPictures(levels, backingAt, only = Object.keys(PLACES)) {
  const out = {};
  for (const [n, place] of Object.keys(PLACES).entries()) {
    if (!only.includes(place)) continue;
    const level = levels[PLACES[place]];
    const seed = n * 7;
    const arena = level.ronca !== undefined;
    const facts = factsOf(level, backingAt, { closed: arena });
    const rock = drawRock(facts, { seed });
    drawRoots(rock, level, facts);
    out[`rock-${place}.png`] = rock;
    // The arena's water moves, so the game draws it; what hangs behind it is that of the arena without its banks, which hide the rest until they break.
    const open = arena ? factsOf(broken(level), backingAt, { closed: true }) : facts;
    if (arena) {
      out[`rock-${place}-open.png`] = drawRock(open, { seed });
      // As tall as the arena: at the end the water lifts him up to her.
      out['water.png'] = drawWater(facts.cols * TILE, facts.rows * TILE);
      out['salt.png'] = drawSalt(facts.cols * TILE, (facts.rows - level.ronca.pool.row0) * TILE);
    }
    out[`back-${place}.png`] = drawScene(open, { seed, still: !arena, drowned: (c) => drawDrowned(c, level, facts) });
    out[`far-${place}.png`] = drawFar(stripHeight(facts.rows, RISE.far), CAVES[place]);
    out[`near-${place}.png`] = drawNear(stripHeight(facts.rows, RISE.near), CAVES[place]);
  }
  return out;
}

/** The pictures no level's map has a say in. */
export const buildShared = () => ({ 'sky.png': drawSky(SKY_HEIGHT), 'rim.png': drawRim(SKY_HEIGHT), 'net.png': drawNet(128, 64), 'laja.png': drawLaja(), 'muro.png': drawMuro() });
/** The open sky's strips go down to the bottom of 5-1's open cenote, its last row 31. */
export const SKY_HEIGHT = 32 * TILE;
