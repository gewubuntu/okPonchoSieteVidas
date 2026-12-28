// GDD-UI-07, GDD-TEC-03: the world map's bosses are the frames of their own sheets that the map shows.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOSS_ART, CATORCE_ART, ESTRELLA_ART } from '../../src/config/tuning';
import { MAP_BOSS_FRAMES } from '../../src/ui/mapArt';
import { buildMapBosses, MAP_BOSSES } from './make-map-bosses.mjs';

describe('GDD-UI-07 the map\'s bosses', () => {
  it('GDD-UI-07 the committed pictures are cut from the sheets as they are now', () => {
    buildMapBosses().forEach((bytes, i) => expect(bytes.equals(readFileSync(new URL(`../../assets/sprites/boss/map-${i}.png`, import.meta.url))), `map-${i}.png`).toBe(true));
  });

  it('GDD-UI-07 they are the frames and the sizes the map draws', () => {
    expect(MAP_BOSSES.map((b) => b.frame)).toEqual([...MAP_BOSS_FRAMES]);
    const sizes = [[BOSS_ART.frameW, BOSS_ART.frameH], [ESTRELLA_ART.frame, ESTRELLA_ART.frame], [CATORCE_ART.frameW, CATORCE_ART.frameH]];
    expect(MAP_BOSSES.map((b) => [b.w, b.h])).toEqual(sizes.map(([w, h]) => [w * 4, h * 4]));
  });
});
