// GDD-ART-06: each world's look: which art a level is drawn with and the numbers that put its backdrop together. Pure, no Phaser and
// no image imports (those are in `files.ts`), so it is unit-tested. World 1 (and the tutorial, the World 1 test levels and any world not
// drawn yet) is the desert; World 2 the Mercado; World 3 the Sierra, in the place its level chooses (the canyon, the mine, the peaks or the engine shed);
// World 4 the Selva, in the place its level chooses (Las Ruinas for now); World 5 the Cenote, each level a place of its own, drawn whole (`cave.ts`).
import { ART_SCALE, BACKDROP, BACKDROP_ART, BACKDROP_RISE, MERCADO, PLANTS, SELVA, SIERRA, SIERRA_CASA, SIERRA_CUMBRES, SIERRA_MINA } from '../../config/tuning';

/** The art sets, by their folder under `assets/sprites/`. */
export type ArtSet = BandSet | 'cenote';
/** Those whose backdrop is a sky and bands over a ground of tiles (`LOOKS`, `scenery.ts`): all but World 5's, a cave. */
export type BandSet = 'desierto' | 'mercado' | 'sierra' | 'selva';

/** A world's backdrop and decor, in the units of `BACKDROP` and `BACKDROP_ART` (game px, art px where the name says so). */
export interface Look {
  /** The clouds', the far layer's and the mid layer's shares of the camera's scroll. */
  readonly cloudFactor: number;
  readonly farFactor: number;
  readonly midFactor: number;
  /** The sky's flat bands, top down, the last the camera's background; each but the last ends `skyEnds` art px from the top under a dither strip `stripArt` px tall. */
  readonly skyBands: readonly number[];
  readonly skyEnds: readonly number[];
  readonly stripArt: number;
  /** The sun's centre (game px) and how far its image reaches from it, or null for no sun. */
  readonly sun: { readonly x: number; readonly y: number; readonly half: number } | null;
  /** Each cloud image's top left in the cloud layer, game px. */
  readonly clouds: readonly { readonly x: number; readonly y: number }[];
  /** The far band's top (game px) and height (art px), the flat foot's colour below it, the mid band's top and height. */
  readonly farTop: number;
  readonly farBandArt: number;
  readonly footColour: number;
  readonly midTop: number;
  readonly midBandArt: number;
  /** The decor's sizes by kind (World 1's plants), game px. */
  readonly decor: readonly { readonly w: number; readonly h: number }[];
}

export const LOOKS: Readonly<Record<BandSet, Look>> = {
  desierto: {
    cloudFactor: BACKDROP.cloudFactor,
    farFactor: BACKDROP.mountainFactor,
    midFactor: BACKDROP.desertFactor,
    skyBands: BACKDROP_ART.skyBands,
    skyEnds: BACKDROP_ART.skyEnds,
    stripArt: BACKDROP_ART.stripArt,
    sun: { x: BACKDROP.sunX, y: BACKDROP.sunY, half: BACKDROP_ART.sunHalf },
    clouds: BACKDROP_ART.clouds,
    farTop: BACKDROP.mountainTop,
    farBandArt: BACKDROP_ART.mountainBandArt,
    footColour: BACKDROP_ART.footColour,
    midTop: BACKDROP.desertTop,
    midBandArt: BACKDROP_ART.desertBandArt,
    decor: PLANTS,
  },
  mercado: {
    cloudFactor: MERCADO.cloudFactor,
    farFactor: MERCADO.farFactor,
    midFactor: MERCADO.midFactor,
    skyBands: MERCADO.skyBands,
    skyEnds: MERCADO.skyEnds,
    stripArt: MERCADO.stripArt,
    sun: null,
    clouds: MERCADO.clouds,
    farTop: MERCADO.farTop,
    farBandArt: MERCADO.farBandArt,
    footColour: MERCADO.footColour,
    midTop: MERCADO.midTop,
    midBandArt: MERCADO.midBandArt,
    decor: MERCADO.decor,
  },
  sierra: {
    cloudFactor: SIERRA.cloudFactor,
    farFactor: SIERRA.farFactor,
    midFactor: SIERRA.midFactor,
    skyBands: SIERRA.skyBands,
    skyEnds: SIERRA.skyEnds,
    stripArt: SIERRA.stripArt,
    sun: null,
    clouds: SIERRA.clouds,
    farTop: SIERRA.farTop,
    farBandArt: SIERRA.farBandArt,
    footColour: SIERRA.footColour,
    midTop: SIERRA.midTop,
    midBandArt: SIERRA.midBandArt,
    decor: SIERRA.decor,
  },
  selva: {
    cloudFactor: SELVA.cloudFactor,
    farFactor: SELVA.farFactor,
    midFactor: SELVA.midFactor,
    skyBands: SELVA.skyBands,
    skyEnds: SELVA.skyEnds,
    stripArt: SELVA.stripArt,
    sun: SELVA.sun,
    clouds: SELVA.clouds,
    farTop: SELVA.farTop,
    farBandArt: SELVA.farBandArt,
    footColour: SELVA.footColour,
    midTop: SELVA.midTop,
    midBandArt: SELVA.midBandArt,
    decor: SELVA.decor,
  },
};

/**
 * GDD-ART-06: the art a level of `world` is drawn with: the Mercado for World 2, the Sierra for World 3, the Selva for World 4, the
 * Cenote for World 5, the desert for every other world until it is drawn.
 */
export const artSetFor = (world: number): ArtSet => (world === 2 ? 'mercado' : world === 3 ? 'sierra' : world === 4 ? 'selva' : world === 5 ? 'cenote' : 'desierto');

/**
 * GDD-ART-06: World 3's places, each with its own backdrop, ground sheet and decor sheet: the canyon, the mine, the peaks (3-3) and the
 * engine shed (3-4); World 4's: Las Ruinas (4-1), the only one drawn; and World 5's, one a level: the mouth (5-1), the sleeping river (5-2), the two
 * waters (5-3) and the bell's hall (5-4).
 */
export type Place = 'barranca' | 'mina' | 'cumbres' | 'casa' | 'ruinas' | CavePlace;
const CAVES = ['boca', 'rio', 'aguas', 'campanario'] as const;
export type CavePlace = (typeof CAVES)[number];
export const isCave = (place: Place | null): place is CavePlace => CAVES.some((c) => c === place);

/** GDD-ART-06: each world's places, its first the one a level gets when it names none; a world not listed has none. */
export const WORLD_PLACES: Readonly<Record<number, readonly Place[]>> = { 3: ['barranca', 'mina', 'cumbres', 'casa'], 4: ['ruinas'], 5: CAVES };

/**
 * GDD-ART-06: a level's place: in World 3 the one it chooses (the canyon, the mine, the peaks or the shed), the canyon when it chooses none;
 * in World 4 the one it chooses, the ruins when it chooses none; in World 5 the same with the mouth; no place in any other world (`WORLD_PLACES`).
 */
export const placeFor = (world: number, place?: Place): Place | null => {
  const places = WORLD_PLACES[world];
  return places === undefined ? null : (place ?? places[0]!);
};

/** GDD-ART-06: the mine's look (3-2 La Mina, underground): the sky slot is the rock, no sun and no clouds, the foot gallery deep. */
const MINA_LOOK: Look = {
  cloudFactor: SIERRA_MINA.cloudFactor,
  farFactor: SIERRA_MINA.farFactor,
  midFactor: SIERRA_MINA.midFactor,
  skyBands: SIERRA_MINA.skyBands,
  skyEnds: SIERRA_MINA.skyEnds,
  stripArt: SIERRA_MINA.stripArt,
  sun: null,
  clouds: [],
  farTop: SIERRA_MINA.farTop,
  farBandArt: SIERRA_MINA.farBandArt,
  footColour: SIERRA_MINA.footColour,
  midTop: SIERRA_MINA.midTop,
  midBandArt: SIERRA_MINA.midBandArt,
  decor: SIERRA_MINA.decor,
};

/**
 * GDD-ART-06: the engine shed's look (3-4 La Casa de Máquinas): the canyon's sky and far strip, no clouds (the roof and the wall's top
 * would hide them: they rest above y 52, the arches open from y 64, and the arena's camera does not move), its back wall in the mid band
 * from the screen's top to the floor, the mine's decor.
 */
const CASA_LOOK: Look = { ...LOOKS.sierra, clouds: [], midTop: SIERRA_CASA.midTop, midBandArt: SIERRA_CASA.midBandArt, decor: SIERRA_MINA.decor };

/**
 * GDD-ART-06: the heights' look (3-3 Las Cumbres): the canyon's sky, shares, bands and decor, a fourth cloud (the low bank) and the foot in
 * peak shade; its far and mid strips are its own files (`cumbresImage`).
 */
const CUMBRES_LOOK: Look = { ...LOOKS.sierra, clouds: SIERRA_CUMBRES.clouds, footColour: SIERRA_CUMBRES.footColour };

/**
 * GDD-ART-06: the look a level is drawn with: in the mine the mine's, on the peaks theirs, in the shed the shed's, else its set's (the
 * canyon's the Sierra's, the ruins' the Selva's: each its world's default place).
 */
export const lookFor = (set: BandSet, place: Place | null): Look =>
  place === 'mina' ? MINA_LOOK : place === 'cumbres' ? CUMBRES_LOOK : place === 'casa' ? CASA_LOOK : LOOKS[set];

/**
 * GDD-ART-06: an image's name in the shed: its mid is its own (`mid-casa`), its ground and decor the mine's (the same files, so the same
 * textures), every other image the canyon's.
 */
const casaImage = (image: string): string => (image === 'mid' ? 'mid-casa' : image === 'ground' || image === 'decor' ? `${image}-mina` : image);

/** GDD-ART-06: an image's name on the peaks: its far and mid strips are its own (`far-cumbres`, `mid-cumbres`), every other image the canyon's. */
const cumbresImage = (image: string): string => (image === 'far' || image === 'mid' ? `${image}-cumbres` : image);

/**
 * GDD-ART-06: the texture key of an image of a set in a place: the mine's images have keys of their own (`sierra:far-mina`), since the
 * canyon's are `sierra:far` and Phaser's texture cache outlives a level; the peaks' are `cumbresImage`'s (`sierra:far-cumbres`), the shed's
 * `casaImage`'s (`sierra:mid-casa`); the ruins', the Selva's default place, its set's own (`selva:far`), as the canyon's are.
 */
export const imageKey = (set: ArtSet, place: Place | null, image: string): string =>
  textureKey(set, place === 'mina' ? `${image}-mina` : place === 'cumbres' ? cumbresImage(image) : place === 'casa' ? casaImage(image) : image);

/** GDD-ART-06: the mid band's image: in World 2's boss arena the plaza with the kiosco, else the world's mid layer. */
export const midImage = (set: ArtSet, bossLevel: boolean): 'mid' | 'plaza' => (set === 'mercado' && bossLevel ? 'plaza' : 'mid');

/** The texture key of an image of a set: Phaser's texture cache is global, so each world's images have keys of their own. */
export const textureKey = (set: ArtSet, image: string): string => `${set}:${image}`;

/** GDD-ART-06: the backdrop's layers, as they move up and down: the sky's bands and strips, the sun, the clouds, the far strip, its foot and the mid strip. */
export type BackdropLayer = 'sky' | 'sun' | 'clouds' | 'far' | 'foot' | 'mid';

/** GDD-ART-06: each layer's share of the camera's rise above its lowest (GDD-UI-04), drawn that much lower; the sky, the sun and the clouds are fixed. */
export const VERTICAL_FACTOR: Readonly<Record<BackdropLayer, number>> = { sky: 0, sun: 0, clouds: 0, far: BACKDROP_RISE.far, foot: BACKDROP_RISE.far, mid: BACKDROP_RISE.mid };

/**
 * GDD-ART-06: how far `layer` is drawn below where it rests (game px), with the camera's y at `cameraY` and its lowest at `lowestY`, at
 * whole art pixels: 0 at the camera's lowest, so a one-screen level (lowest 0) never shifts, and only ever down above it.
 */
export const riseShift = (layer: BackdropLayer, cameraY: number, lowestY: number): number => Math.round(VERTICAL_FACTOR[layer] * (lowestY - cameraY) * ART_SCALE) / ART_SCALE;
