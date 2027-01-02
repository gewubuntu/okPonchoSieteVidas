import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BACKDROP, BACKDROP_ART, PLANTS, SIERRA, SIERRA_MINA, TILE } from '../../config/tuning';
import { LEVELS } from '../../levels';
import { cameraLimits } from '../camera';
import { artSetFor, imageKey, lookFor, LOOKS, midImage, placeFor, riseShift, textureKey, VERTICAL_FACTOR, WORLD_PLACES, type BackdropLayer } from './looks';

/** A PNG's width and height in art px, read from its header. */
const pngSize = (set: string, file: string): [number, number] => {
  const bytes = readFileSync(new URL(`../../../assets/sprites/${set}/${file}`, import.meta.url));
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
};

describe('GDD-ART-06 a look per world', () => {
  it('GDD-ART-06 World 5 is drawn in the Cenote, World 4 in the Selva, World 3 in the Sierra, World 2 in the Mercado, Worlds 0 and 1 in the desert', () => {
    // Worlds 6 and 7 are not drawn yet: they borrow the desert.
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(artSetFor)).toEqual(['desierto', 'desierto', 'mercado', 'sierra', 'selva', 'cenote', 'desierto', 'desierto']);
  });

  it('GDD-ART-06 artset of every level: World 2 levels the Mercado, World 3 labs the Sierra, the rest (the World 1 test levels too) the desert', () => {
    expect(Object.fromEntries(LEVELS.map((e) => [e.id, artSetFor(e.world)]))).toEqual({
      '0-1': 'desierto',
      '1-1': 'desierto',
      '1-2': 'desierto',
      '1-3': 'desierto',
      '1-4': 'desierto',
      '2-1': 'mercado',
      '2-2': 'mercado',
      '2-3': 'mercado',
      '2-4': 'mercado',
      '3-1': 'sierra',
      '3-2': 'sierra',
      '3-3': 'sierra',
      '3-4': 'sierra',
      sandbox: 'desierto',
      slopes: 'desierto',
      'lab-2m': 'mercado',
      'lab-2e': 'mercado',
      'lab-3c': 'sierra',
      'lab-3t': 'sierra',
      'lab-3m': 'sierra',
      'lab-3a': 'sierra',
      'lab-3k': 'sierra',
      'lab-4r': 'selva',
      'lab-4l': 'selva',
      '4-1': 'selva',
      '4-2': 'selva',
      '4-3': 'selva',
      '4-4': 'selva',
      '5-1': 'cenote',
      '5-2': 'cenote',
      '5-3': 'cenote',
      '5-4': 'cenote',
    });
  });

  it('GDD-ART-06 midimage: the plaza in World 2 boss arena only', () => {
    expect([midImage('mercado', true), midImage('mercado', false), midImage('desierto', true), midImage('desierto', false)]).toEqual(['plaza', 'mid', 'mid', 'mid']);
  });

  it('GDD-ART-06 texture keys differ per world, as Phaser texture cache is global', () => {
    expect(textureKey('desierto', 'ground')).not.toBe(textureKey('mercado', 'ground'));
  });

  it('GDD-ART-06 desert look is World 1 backdrop as before', () => {
    expect(LOOKS.desierto).toEqual({
      cloudFactor: 0.1,
      farFactor: 0.3,
      midFactor: 0.5,
      skyBands: BACKDROP_ART.skyBands,
      skyEnds: [200, 340, 480],
      stripArt: 2,
      sun: { x: 104, y: 36, half: 19 },
      clouds: BACKDROP_ART.clouds,
      farTop: 92,
      farBandArt: 488,
      footColour: 0x3a4580,
      midTop: BACKDROP.desertTop,
      midBandArt: 176,
      decor: PLANTS,
    });
  });

  it('GDD-ART-06 mercado look: a pale blue sky in three bands and no sun, the shares of World 1', () => {
    const m = LOOKS.mercado;
    expect([m.cloudFactor, m.farFactor, m.midFactor]).toEqual([0.1, 0.3, 0.5]);
    expect(m.skyBands).toEqual([0x86bee0, 0xa9d3ea, 0xcfe8f1]);
    expect(m.skyEnds).toEqual([240, 440]);
    expect(m.sun).toBeNull();
    expect(m.footColour).toBe(0x4e4a78);
    // The far band from y 84 to 200, the mid band from 148 to the floor's top at 224.
    expect([m.farTop, m.farTop + m.farBandArt / 4]).toEqual([84, 200]);
    expect([m.midTop, m.midTop + m.midBandArt / 4]).toEqual([148, 224]);
    expect(m.decor.map((d) => [d.w, d.h])).toEqual([[10, 12], [16, 20], [14, 10], [14, 14], [8, 40], [16, 24], [12, 16]]);
  });

  it('GDD-ART-06 mercado clouds: centred near x 90, 250 and 410, between y 14 and 64, clear of the strip sides', () => {
    const sizes = [0, 1, 2].map((i) => pngSize('mercado', `cloud-${i}.png`).map((n) => n / 4));
    LOOKS.mercado.clouds.forEach(({ x, y }, i) => {
      const [w, h] = sizes[i]!;
      expect(Math.abs(x + w! / 2 - [90, 250, 410][i]!), `cloud ${i}`).toBeLessThanOrEqual(1);
      expect(y, `cloud ${i}`).toBeGreaterThanOrEqual(14);
      expect(y + h!, `cloud ${i}`).toBeLessThanOrEqual(64);
      expect(x, `cloud ${i}`).toBeGreaterThan(0);
      expect(x + w!, `cloud ${i}`).toBeLessThan(480);
    });
  });

  it('GDD-ART-06 sierra look: a grey-blue sky in three bands and no sun, the shares of World 1, the foot pine deep', () => {
    const s = LOOKS.sierra;
    expect([s.cloudFactor, s.farFactor, s.midFactor]).toEqual([0.1, 0.3, 0.5]);
    // #527391 from y 0 to 60, #8AA5B8 to 110, #BFCDD2 below (240 and 440 art px).
    expect(s.skyBands).toEqual([0x527391, 0x8aa5b8, 0xbfcdd2]);
    expect(s.skyEnds).toEqual([240, 440]);
    expect(s.stripArt).toBe(2);
    expect(s.sun).toBeNull();
    expect(s.footColour).toBe(0x24403a);
    // The far band from y 84 to 200, the mid band from 148 to the floor's top at 224.
    expect([s.farTop, s.farTop + s.farBandArt / 4]).toEqual([84, 200]);
    expect([s.midTop, s.midTop + s.midBandArt / 4]).toEqual([148, 224]);
    // Pino 16 x 40, encino 16 x 28, madroño 14 x 24, maguey 16 x 12, sotol 10 x 32, tocón 14 x 8, zacatón 12 x 8.
    expect(s.decor.map((d) => [d.w, d.h])).toEqual([[16, 40], [16, 28], [14, 24], [16, 12], [10, 32], [14, 8], [12, 8]]);
  });

  it('GDD-ART-06 sierra clouds: three streaks between y 20 and 58, clear of the lives and the hilo counter', () => {
    const sizes = [0, 1, 2].map((i) => pngSize('sierra', `cloud-${i}.png`).map((n) => n / 4));
    expect(LOOKS.sierra.clouds).toHaveLength(3);
    LOOKS.sierra.clouds.forEach(({ x, y }, i) => {
      const [w, h] = sizes[i]!;
      expect(y, `cloud ${i}`).toBeGreaterThanOrEqual(20);
      expect(y + h!, `cloud ${i}`).toBeLessThanOrEqual(58);
      expect(x, `cloud ${i}`).toBeGreaterThan(100);
      expect(x + w!, `cloud ${i}`).toBeLessThan(400);
    });
  });

  it('GDD-ART-06 sierra files are the sizes the scene loads', () => {
    const s = LOOKS.sierra;
    expect(pngSize('sierra', 'sky-strips.png')).toEqual([1920, s.stripArt * s.skyEnds.length]);
    expect(pngSize('sierra', 'far-barranca.png')).toEqual([1920, s.farBandArt]);
    expect(pngSize('sierra', 'mid-barranca.png')).toEqual([1920, s.midBandArt]);
    expect(pngSize('sierra', 'ground.png')).toEqual([28 * 64, 64]);
    expect(pngSize('sierra', 'decor.png')).toEqual([7 * 16 * 4, 40 * 4]);
    expect(Math.max(...s.decor.map((d) => d.w))).toBe(16);
    expect(Math.max(...s.decor.map((d) => d.h))).toBe(40);
  });

  it('GDD-ART-06 selva look: a dusky rose, amber and apricot sky in three bands, a low sun on the left, the shares of World 1, the foot the abyss', () => {
    const s = LOOKS.selva;
    expect([s.cloudFactor, s.farFactor, s.midFactor]).toEqual([0.1, 0.3, 0.5]);
    // #936069 from y 0 to 60, #DE8448 to 110, #FCCC90 below (240 and 440 art px).
    expect(s.skyBands).toEqual([0x936069, 0xde8448, 0xfccc90]);
    expect(s.skyEnds).toEqual([240, 440]);
    expect(s.stripArt).toBe(2);
    expect(s.sun).toEqual({ x: 80, y: 90, half: 13 });
    expect(s.footColour).toBe(0x182427);
    // The far band from y 84 to 200, the mid band from 92 to the floor's top at 224.
    expect([s.farTop, s.farTop + s.farBandArt / 4]).toEqual([84, 200]);
    expect([s.midTop, s.midTop + s.midBandArt / 4]).toEqual([92, 224]);
    // Chicozapote 16 x 40, palma 16 x 30, platanillo 12 x 22, helecho 16 x 11, sillar 16 x 8, costilla 14 x 16, cascajo 12 x 6.
    expect(s.decor.map((d) => [d.w, d.h])).toEqual([[16, 40], [16, 30], [12, 22], [16, 11], [16, 8], [14, 16], [12, 6]]);
    expect(s.clouds).toEqual([{ x: 144, y: 28 }, { x: 243, y: 48 }, { x: 310, y: 20 }]);
  });

  it('GDD-ART-06 selva clouds: three streaks between y 20 and 58, clear of the lives and the hilo counter', () => {
    const sizes = [0, 1, 2].map((i) => pngSize('selva', `cloud-${i}.png`).map((n) => n / 4));
    expect(LOOKS.selva.clouds).toHaveLength(3);
    LOOKS.selva.clouds.forEach(({ x, y }, i) => {
      const [w, h] = sizes[i]!;
      expect(y, `cloud ${i}`).toBeGreaterThanOrEqual(20);
      expect(y + h!, `cloud ${i}`).toBeLessThanOrEqual(58);
      expect(x, `cloud ${i}`).toBeGreaterThan(100);
      expect(x + w!, `cloud ${i}`).toBeLessThan(400);
    });
  });

  it('GDD-ART-06 selva files are the sizes the scene loads', () => {
    const s = LOOKS.selva;
    expect(pngSize('selva', 'sky-strips.png')).toEqual([1920, s.stripArt * s.skyEnds.length]);
    expect(pngSize('selva', 'sky-strips.png')).toEqual([1920, 4]);
    expect(pngSize('selva', 'far-ruinas.png')).toEqual([1920, s.farBandArt]);
    expect(pngSize('selva', 'mid-ruinas.png')).toEqual([1920, s.midBandArt]);
    // The shared layout's 28 frames and the ruins' 18 after them (`ruinasGroundFrame`).
    expect(pngSize('selva', 'ground.png')).toEqual([46 * 64, 64]);
    expect(pngSize('selva', 'decor.png')).toEqual([7 * 16 * 4, 40 * 4]);
    expect(pngSize('selva', 'sun.png')).toEqual([s.sun!.half * 2 * 4, s.sun!.half * 2 * 4]);
    expect(pngSize('selva', 'sun.png')).toEqual([104, 104]);
    expect(Math.max(...s.decor.map((d) => d.w))).toBe(16);
    expect(Math.max(...s.decor.map((d) => d.h))).toBe(40);
  });

  it('GDD-ART-06 mercado files are the sizes the scene loads', () => {
    const m = LOOKS.mercado;
    expect(pngSize('mercado', 'sky-strips.png')).toEqual([1920, m.stripArt * m.skyEnds.length]);
    expect(pngSize('mercado', 'far-town.png')).toEqual([1920, m.farBandArt]);
    expect(pngSize('mercado', 'mid-roofs.png')).toEqual([1920, m.midBandArt]);
    expect(pngSize('mercado', 'plaza.png')).toEqual([1920, m.midBandArt]);
    // 28 ground frames of 64 art px, and seven decor frames as large as the largest item (16 x 40 game px).
    expect(pngSize('mercado', 'ground.png')).toEqual([28 * 64, 64]);
    expect(pngSize('mercado', 'decor.png')).toEqual([7 * 16 * 4, 40 * 4]);
    expect(Math.max(...m.decor.map((d) => d.w))).toBe(16);
    expect(Math.max(...m.decor.map((d) => d.h))).toBe(40);
  });
});

describe('GDD-ART-06 a World 3 or World 4 level chooses its place', () => {
  it('GDD-ART-06 place of every World 3 and World 4 level: 3-1 and the canyon labs the barranca, 3-2, lab-3m, lab-3a and lab-3k the mine, 3-3 the cumbres, 3-4 the casa, World 4\'s 4-1 to 4-4, lab-4r and lab-4l the ruinas, World 5\'s each its own, none outside Worlds 3 to 5', () => {
    const places = Object.fromEntries(LEVELS.map((e) => [e.id, placeFor(e.world, e.place)]));
    expect(Object.fromEntries(Object.entries(places).filter(([, p]) => p !== null))).toEqual({ '3-1': 'barranca', '3-2': 'mina', '3-3': 'cumbres', '3-4': 'casa', 'lab-3c': 'barranca', 'lab-3t': 'barranca', 'lab-3m': 'mina', 'lab-3a': 'mina', 'lab-3k': 'mina', 'lab-4r': 'ruinas', 'lab-4l': 'ruinas', '4-1': 'ruinas', '4-2': 'ruinas', '4-3': 'ruinas', '4-4': 'ruinas', '5-1': 'boca', '5-2': 'rio', '5-3': 'aguas', '5-4': 'campanario' });
    // Each world's places, its first the one a level gets when it names none.
    expect(WORLD_PLACES).toEqual({ 3: ['barranca', 'mina', 'cumbres', 'casa'], 4: ['ruinas'], 5: ['boca', 'rio', 'aguas', 'campanario'] });
    // Left out, a World 3 level's place is the barranca and a World 4 level's the ruinas; a World 5 level's the boca; outside Worlds 3 to 5 there is none, whatever is asked.
    expect([placeFor(3), placeFor(3, 'mina'), placeFor(3, 'casa'), placeFor(3, 'cumbres'), placeFor(2), placeFor(2, 'mina'), placeFor(2, 'casa'), placeFor(2, 'cumbres'), placeFor(1, 'barranca')]).toEqual(['barranca', 'mina', 'casa', 'cumbres', null, null, null, null, null]);
    expect([placeFor(4), placeFor(4, 'ruinas'), placeFor(5), placeFor(5, 'aguas'), placeFor(6)]).toEqual(['ruinas', 'ruinas', 'boca', 'aguas', null]);
  });

  it('GDD-ART-06 the ruins look is the Selva look, with the set\'s own texture keys', () => {
    expect(lookFor('selva', 'ruinas')).toBe(LOOKS.selva);
    expect(imageKey('selva', 'ruinas', 'far')).toBe('selva:far');
    expect(imageKey('selva', 'ruinas', 'ground')).toBe('selva:ground');
    // The Sierra's canyon keeps its own.
    expect(imageKey('sierra', 'barranca', 'far')).toBe('sierra:far');
    expect(imageKey('selva', 'ruinas', 'far')).not.toBe(imageKey('sierra', 'barranca', 'far'));
  });

  it('GDD-ART-06 the canyon look is the Sierra look, every other set keeps its own', () => {
    expect(lookFor('sierra', 'barranca')).toBe(LOOKS.sierra);
    expect(lookFor('mercado', null)).toBe(LOOKS.mercado);
    expect(lookFor('desierto', null)).toBe(LOOKS.desierto);
  });

  it('GDD-ART-06 mine look: the roof band and the gallery wall, no sun and no cloud layer, the foot gallery deep, the mine decor', () => {
    const m = lookFor('sierra', 'mina');
    expect([m.cloudFactor, m.farFactor, m.midFactor]).toEqual([0.1, 0.3, 0.5]);
    // Gallery deep from y 0 to 40 (160 art px), gallery base below it, the camera's background.
    expect(m.skyBands).toEqual([0x221d2e, 0x3d3650]);
    expect(m.skyEnds).toEqual([160]);
    expect(m.stripArt).toBe(2);
    expect(m.sun).toBeNull();
    expect(m.clouds).toEqual([]);
    expect(m.footColour).toBe(0x221d2e);
    // The far band from y 40 to 200, the mid band from 100 to the floor's top at 224.
    expect([m.farTop, m.farTop + m.farBandArt / 4]).toEqual([40, 200]);
    expect([m.midTop, m.midTop + m.midBandArt / 4]).toEqual([100, 224]);
    // Ore heap 14 x 8, timber stack 16 x 10, barrel 10 x 12, pick and shovel 12 x 16, ore bucket 10 x 10, lantern on a peg post 8 x 24, ore sacks 14 x 10.
    expect(m.decor.map((d) => [d.w, d.h])).toEqual([[14, 8], [16, 10], [10, 12], [12, 16], [10, 10], [8, 24], [14, 10]]);
    expect(m.decor).toBe(SIERRA_MINA.decor);
  });

  it('GDD-ART-06 the mine images have texture keys of their own, the canyon ones keep theirs', () => {
    const images = ['sky-strips', 'far', 'mid', 'ground', 'decor'];
    expect(images.map((i) => imageKey('sierra', 'barranca', i))).toEqual(['sierra:sky-strips', 'sierra:far', 'sierra:mid', 'sierra:ground', 'sierra:decor']);
    expect(images.map((i) => imageKey('sierra', 'mina', i))).toEqual(['sierra:sky-strips-mina', 'sierra:far-mina', 'sierra:mid-mina', 'sierra:ground-mina', 'sierra:decor-mina']);
    expect(imageKey('mercado', null, 'plaza')).toBe('mercado:plaza');
  });

  it('GDD-ART-06 casa look: the canyon look with the shed back wall from the screen top to the floor, the mine decor', () => {
    const c = lookFor('sierra', 'casa');
    const s = LOOKS.sierra;
    // The back wall from y 0 down to the floor's top at 224 (row 14), the mine's seven decor kinds.
    expect([c.midTop, c.midTop + c.midBandArt / 4]).toEqual([0, 224]);
    expect(c.decor).toBe(SIERRA_MINA.decor);
    // No clouds: the canyon's rest above y 52 (their lowest rows 31, 51 and 39), behind the roof and the wall's top, and the arches open from y 64.
    expect(c.clouds).toEqual([]);
    expect(s.clouds.length).toBe(3);
    // Everything else is the canyon's: its sky bands, their ends and strips, no sun, its shares, its far strip and foot.
    expect([c.skyBands, c.skyEnds, c.stripArt, c.sun]).toEqual([s.skyBands, s.skyEnds, s.stripArt, s.sun]);
    expect([c.cloudFactor, c.farFactor, c.midFactor]).toEqual([s.cloudFactor, s.farFactor, s.midFactor]);
    expect([c.farTop, c.farBandArt, c.footColour]).toEqual([s.farTop, s.farBandArt, s.footColour]);
  });

  it('GDD-ART-06 casa keys: its own mid, the mine ground and decor, the canyon sky and far strip', () => {
    const images = ['sky-strips', 'far', 'mid', 'ground', 'decor'];
    expect(images.map((i) => imageKey('sierra', 'casa', i))).toEqual(['sierra:sky-strips', 'sierra:far', 'sierra:mid-casa', 'sierra:ground-mina', 'sierra:decor-mina']);
  });

  it('GDD-ART-06 casa file size: the back wall is the size the scene loads', () => {
    expect(pngSize('sierra', 'mid-casa.png')).toEqual([1920, 896]);
    expect(pngSize('sierra', 'mid-casa.png')).toEqual([1920, lookFor('sierra', 'casa').midBandArt]);
  });

  it('GDD-ART-06 cumbres look: the canyon look with the low bank as a fourth cloud and a peak shade foot', () => {
    const c = lookFor('sierra', 'cumbres');
    const s = LOOKS.sierra;
    // The foot is peak shade (#5B7067), hazier than the canyon's pine deep.
    expect(c.footColour).toBe(0x5b7067);
    // The canyon's three streaks, then the low bank between y 96 and 106.
    expect(c.clouds).toHaveLength(4);
    expect(c.clouds.slice(0, 3)).toEqual(s.clouds);
    expect(c.clouds[3]!.y).toBeGreaterThanOrEqual(96);
    expect(c.clouds[3]!.y).toBeLessThanOrEqual(106);
    // Everything else is the canyon's: the far band from y 84 to 200, the mid band from 148 to the floor's top at 224, its sky, its shares and decor.
    expect([c.farTop, c.farTop + c.farBandArt / 4]).toEqual([84, 200]);
    expect([c.midTop, c.midTop + c.midBandArt / 4]).toEqual([148, 224]);
    expect(c.skyBands).toEqual([0x527391, 0x8aa5b8, 0xbfcdd2]);
    expect(c.skyEnds).toEqual([240, 440]);
    expect(c.sun).toBeNull();
    expect([c.cloudFactor, c.farFactor, c.midFactor]).toEqual([0.1, 0.3, 0.5]);
    expect(c.decor).toBe(SIERRA.decor);
  });

  it('GDD-ART-06 cumbres texture keys: its own far and mid, the canyon\'s sky, clouds, ground and decor', () => {
    const images = ['sky-strips', 'cloud-3', 'far', 'mid', 'ground', 'decor'];
    expect(images.map((i) => imageKey('sierra', 'cumbres', i))).toEqual(['sierra:sky-strips', 'sierra:cloud-3', 'sierra:far-cumbres', 'sierra:mid-cumbres', 'sierra:ground', 'sierra:decor']);
    // The canyon keeps its own.
    expect(imageKey('sierra', 'barranca', 'far')).toBe('sierra:far');
    expect(imageKey('sierra', 'barranca', 'mid')).toBe('sierra:mid');
  });

  it('GDD-ART-06 cumbres files are the sizes the scene loads', () => {
    const c = lookFor('sierra', 'cumbres');
    expect(pngSize('sierra', 'far-cumbres.png')).toEqual([1920, c.farBandArt]);
    expect(pngSize('sierra', 'far-cumbres.png')).toEqual([1920, 464]);
    expect(pngSize('sierra', 'mid-cumbres.png')).toEqual([1920, c.midBandArt]);
    expect(pngSize('sierra', 'mid-cumbres.png')).toEqual([1920, 304]);
    // The low bank: 98 x 10 game px as measured on the drawing (`CUMBRES_BANK`, asserted in `sierra-cumbres.test.mjs`), four art px each.
    expect(pngSize('sierra', 'cloud-3.png')).toEqual([98 * 4, 10 * 4]);
  });

  it('GDD-ART-06 mine files are the sizes the scene loads', () => {
    const m = lookFor('sierra', 'mina');
    expect(pngSize('sierra', 'sky-mina.png')).toEqual([1920, m.stripArt * m.skyEnds.length]);
    expect(pngSize('sierra', 'far-mina.png')).toEqual([1920, m.farBandArt]);
    expect(pngSize('sierra', 'mid-mina.png')).toEqual([1920, m.midBandArt]);
    // The shared layout's 28 frames and the mine's 7 after them (`mineGroundFrame`).
    expect(pngSize('sierra', 'ground-mina.png')).toEqual([35 * 64, 64]);
    expect(pngSize('sierra', 'decor-mina.png')).toEqual([7 * 16 * 4, 40 * 4]);
    expect(Math.max(...m.decor.map((d) => d.w))).toBe(16);
    expect(Math.max(...m.decor.map((d) => d.h))).toBe(24);
  });
});

describe('GDD-ART-06 the backdrop up and down in a tall level', () => {
  const LAYERS: readonly BackdropLayer[] = ['sky', 'sun', 'clouds', 'far', 'foot', 'mid'];
  const shifts = (cameraY: number, lowestY: number) => Object.fromEntries(LAYERS.map((l) => [l, riseShift(l, cameraY, lowestY)]));

  it('GDD-ART-06 in a tall level the far layers shift by 0.1 and the mid by 0.2 of the camera rise, downwards, and the sky does not move', () => {
    // A level 40 rows tall: the camera's lowest y is 368. 100 px above it the far strip and its foot are drawn 10 px lower, the mid 20.
    const lowest = cameraLimits(40 * TILE).bottom;
    expect(lowest).toBe(368);
    expect(shifts(268, lowest)).toEqual({ sky: 0, sun: 0, clouds: 0, far: 10, foot: 10, mid: 20 });
    // At the level's top, 368 px above it: 36.8 and 73.6, at whole art pixels (a quarter px).
    expect(shifts(0, lowest)).toEqual({ sky: 0, sun: 0, clouds: 0, far: 36.75, foot: 36.75, mid: 73.5 });
    // A 51-row level, the tallest: at most 54 and 109 px (54.4 and 108.8, at whole art pixels).
    expect(shifts(0, cameraLimits(51 * TILE).bottom)).toMatchObject({ far: 54.5, mid: 108.75 });
    // Only ever down from the rest, and never more than its share.
    for (let y = 0; y <= lowest; y += 0.25) {
      for (const l of LAYERS) {
        const s = riseShift(l, y, lowest);
        expect(s, `${l} at ${y}`).toBeGreaterThanOrEqual(0);
        expect(Math.abs(s - VERTICAL_FACTOR[l] * (lowest - y)), `${l} at ${y}`).toBeLessThanOrEqual(1 / 8);
        expect(s * 4, `${l} at ${y}`).toBe(Math.round(s * 4));
      }
    }
  });

  it('GDD-ART-06 at the camera lowest every layer is at its approved place', () => {
    expect(shifts(368, 368)).toEqual({ sky: 0, sun: 0, clouds: 0, far: 0, foot: 0, mid: 0 });
    expect(shifts(128, 128)).toEqual({ sky: 0, sun: 0, clouds: 0, far: 0, foot: 0, mid: 0 });
  });

  it('GDD-ART-06 a 17-row level: no vertical shift', () => {
    const lowest = cameraLimits(17 * TILE).bottom;
    expect(shifts(0, lowest)).toEqual({ sky: 0, sun: 0, clouds: 0, far: 0, foot: 0, mid: 0 });
  });
});
