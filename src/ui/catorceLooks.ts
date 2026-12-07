// GDD-BOS-04: La Catorce's looks, in the order of her sheet, and what a frame of it shows. Pure, no Phaser.
import { CATORCE_ART } from '../config/tuning';

/**
 * Her looks, in the order of `scripts/art/catorce.mjs` (a test compares them): `rest`, `spin` (her telegraph), `spinRed` (its red flash),
 * `run` (her charge) and `slam`, each with the lamps still lit (3, 2 or 1) and, where her wheels turn, the quarter turn (0 to 3); `hurt`
 * with the lamps left after the hit and its white flash; then defeated, its white flash and the wreck; then the wreck with its lens at three stages of
 * the fade from her headlamp's cold flame to lamp amber (`wreckCold`, `wreckOut`, `wreckEmber`; the wreck is the last stage).
 */
export const CATORCE_LOOKS = [
  'rest3', 'rest2',
  'spin3_0', 'spinRed3_0', 'spin3_1', 'spinRed3_1', 'spin3_2', 'spinRed3_2', 'spin3_3', 'spinRed3_3',
  'spin2_0', 'spinRed2_0', 'spin2_1', 'spinRed2_1', 'spin2_2', 'spinRed2_2', 'spin2_3', 'spinRed2_3',
  'spin1_0', 'spinRed1_0', 'spin1_1', 'spinRed1_1', 'spin1_2', 'spinRed1_2', 'spin1_3', 'spinRed1_3',
  'run3_0', 'run3_1', 'run3_2', 'run3_3', 'run2_0', 'run2_1', 'run2_2', 'run2_3', 'run1_0', 'run1_1', 'run1_2', 'run1_3',
  'slam3', 'slam2', 'slam1', 'slamRed1',
  'hurt2', 'hurtWhite2', 'hurt1', 'hurtWhite1', 'defeated', 'defeatedWhite', 'wreck', 'wreckCold', 'wreckOut', 'wreckEmber',
] as const;
export type CatorceLook = (typeof CATORCE_LOOKS)[number];

/** Where the left-facing looks start in her sheet: the right-facing ones fill whole rows of `CATORCE_ART.columns` first (56). */
export const CATORCE_LEFT = Math.ceil(CATORCE_ART.looks / CATORCE_ART.columns) * CATORCE_ART.columns;

/**
 * What frame `frame` of her sheet shows, to read back what was drawn (L-010): its look, whether it faces left, the lamps it shows lit (the
 * digit in the look's name; none defeated) and its flash ('red' or 'white' by the look's name).
 */
export function lookInfo(frame: number): { look: CatorceLook; left: boolean; lamps: number; flash: 'red' | 'white' | null } {
  const look = CATORCE_LOOKS[frame % CATORCE_LEFT]!;
  const digit = /\d/.exec(look);
  return { look, left: frame >= CATORCE_LEFT, lamps: digit ? Number(digit[0]) : 0, flash: look.includes('Red') ? 'red' : look.includes('White') ? 'white' : null };
}

/**
 * How far a look draws her body from its plain place on her sheet's frame, in game px (a drawing px is half), her wheels staying on the rail:
 * `dx` forward (the way she faces), `dy` down. The squash 1 forward and 2 down, a run frame's bob 0.5 down on an odd quarter turn, hurt 0.5,
 * defeated 1 and the wreck, whatever its lens, 1.5. `scripts/art/catorce.mjs` is the source (`catorce-fx.test.mjs` compares them over every look).
 */
export function lookOffset(look: CatorceLook): { dx: number; dy: number } {
  if (look === 'defeated' || look === 'defeatedWhite') return { dx: 0, dy: 1 };
  if (look.startsWith('wreck')) return { dx: 0, dy: 1.5 };
  if (look.startsWith('slam')) return { dx: 1, dy: 2 };
  if (look.startsWith('hurt')) return { dx: 0, dy: 0.5 };
  if (look.startsWith('run')) return { dx: 0, dy: (Number(look.slice(-1)) % 2) * 0.5 };
  return { dx: 0, dy: 0 };
}

/**
 * The frames of her effects' sheet (`assets/sprites/boss/catorce-fx.png`, `scripts/art/catorce-fx.mjs`), in its order (a test compares them):
 * her stack's smoke ring (three frames), a chuff's puff, the sparks under her wheels, a brake spark, the floor dust, la purga's steam and the
 * overlay that whitens her three studs; then the shed's floor and her phase 3's turn: the wheel stop whole and broken, the pair of pale sleepers
 * of a drop spot, a brake shoe, a mote of the trusses' dust (two frames) and a grain of grit; then her hits' polish: the impact star, the burst's two
 * planks, a nail, the coal ring's three frames, a glass shard and a broken cart's two halves (the screen's left one and the right one of the cart drawn
 * rolling right); then her defeat's three frames of white steam, growing; then the carts' hoist: its chain, a strip of links hung from the tie beam, and the
 * sling at its foot, the hook with its two short chains that carry the cart.
 */
export const CATORCE_FX_LOOKS = [
  'ring0', 'ring1', 'ring2', 'puff0', 'puff1', 'puff2', 'spark0', 'spark1', 'brake0', 'brake1', 'dust0', 'dust1', 'dust2', 'purga0', 'purga1', 'purga2', 'studs',
  'stop', 'stopBroken', 'sleeper', 'shoe', 'mote0', 'mote1', 'grit',
  'star', 'plank0', 'plank1', 'nail', 'coal0', 'coal1', 'coal2', 'shard', 'halfL', 'halfR',
  'steam0', 'steam1', 'steam2',
  'chain', 'sling',
] as const;
export type CatorceFxLook = (typeof CATORCE_FX_LOOKS)[number];

/**
 * Each effect frame's cell in the sheet, in game px (`FX_FRAMES` of `scripts/art/catorce-fx.mjs`, which the scene cannot import; a test compares
 * them): a row for each family, its frames side by side.
 */
export const CATORCE_FX_FRAMES: Record<CatorceFxLook, { readonly x: number; readonly y: number; readonly w: number; readonly h: number }> = {
  ring0: { x: 0, y: 0, w: 18, h: 9 },
  ring1: { x: 18, y: 0, w: 18, h: 9 },
  ring2: { x: 36, y: 0, w: 18, h: 9 },
  puff0: { x: 0, y: 9, w: 16, h: 16 },
  puff1: { x: 16, y: 9, w: 16, h: 16 },
  puff2: { x: 32, y: 9, w: 16, h: 16 },
  spark0: { x: 0, y: 25, w: 6, h: 4 },
  spark1: { x: 6, y: 25, w: 6, h: 4 },
  brake0: { x: 0, y: 29, w: 3, h: 3 },
  brake1: { x: 3, y: 29, w: 3, h: 3 },
  dust0: { x: 0, y: 32, w: 22, h: 12 },
  dust1: { x: 22, y: 32, w: 22, h: 12 },
  dust2: { x: 44, y: 32, w: 22, h: 12 },
  purga0: { x: 0, y: 44, w: 48, h: 12 },
  purga1: { x: 48, y: 44, w: 48, h: 12 },
  purga2: { x: 96, y: 44, w: 48, h: 12 },
  studs: { x: 0, y: 56, w: 7, h: 4 },
  stop: { x: 0, y: 60, w: 16, h: 8 },
  stopBroken: { x: 16, y: 60, w: 16, h: 8 },
  sleeper: { x: 0, y: 68, w: 12, h: 3 },
  shoe: { x: 0, y: 71, w: 8, h: 4 },
  mote0: { x: 0, y: 75, w: 2, h: 2 },
  mote1: { x: 2, y: 75, w: 2, h: 2 },
  grit: { x: 0, y: 77, w: 1, h: 2 },
  star: { x: 0, y: 79, w: 16, h: 16 },
  plank0: { x: 0, y: 95, w: 6, h: 3 },
  plank1: { x: 6, y: 95, w: 6, h: 3 },
  nail: { x: 0, y: 98, w: 1, h: 3 },
  coal0: { x: 0, y: 101, w: 24, h: 6 },
  coal1: { x: 24, y: 101, w: 24, h: 6 },
  coal2: { x: 48, y: 101, w: 24, h: 6 },
  shard: { x: 0, y: 107, w: 2, h: 2 },
  halfL: { x: 0, y: 109, w: 16, h: 16 },
  halfR: { x: 16, y: 109, w: 16, h: 16 },
  steam0: { x: 0, y: 125, w: 6, h: 6 },
  steam1: { x: 0, y: 131, w: 8, h: 8 },
  steam2: { x: 0, y: 139, w: 10, h: 10 },
  chain: { x: 0, y: 149, w: 3, h: 64 },
  sling: { x: 0, y: 213, w: 32, h: 10 },
};

/** The frames of her plate's sheet (`assets/sprites/boss/catorce-plate.png`, `scripts/art/catorce.mjs`): level and turned a quarter, each a `CATORCE_ART.plate` cell, standing on its bottom middle (a test compares them). */
export const CATORCE_PLATE_LOOKS = ['plate0', 'plate1'] as const;
export type CatorcePlateLook = (typeof CATORCE_PLATE_LOOKS)[number];
export const CATORCE_PLATE_FRAMES: Record<CatorcePlateLook, { readonly x: number; readonly y: number; readonly w: number; readonly h: number }> = {
  plate0: { x: 0, y: 0, w: 12, h: 12 },
  plate1: { x: 12, y: 0, w: 12, h: 12 },
};
