import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels';
import { isBossLevel, levelBoss } from './bossLevel';

describe('GDD-BOS-01 boss levels', () => {
  it('GDD-BOS-01 bosslevel: 1-4 holds Don Zopilote, 2-4 La Estrella, 3-4 La Catorce, 5-4 La Ronca, every other level none', () => {
    const bosses = Object.fromEntries(LEVELS.map((e) => [e.id, levelBoss(e.level)]));
    expect(bosses).toEqual({ '0-1': null, '1-1': null, '1-2': null, '1-3': null, '1-4': 'zopilote', '2-1': null, '2-2': null, '2-3': null, '2-4': 'estrella', '3-1': null, '3-2': null, '3-3': null, '3-4': 'catorce', sandbox: null, slopes: null, 'lab-2m': null, 'lab-2e': null, 'lab-3c': null, 'lab-3t': null, 'lab-3m': null, 'lab-3a': null, 'lab-3k': null, 'lab-4r': null, 'lab-4l': null, '4-1': null, '4-2': null, '4-3': null, '4-4': 'balam', '5-1': null, '5-2': null, '5-3': null, '5-4': 'ronca' });
    expect(LEVELS.filter((e) => isBossLevel(e.level)).map((e) => e.id)).toEqual(['1-4', '2-4', '3-4', '4-4', '5-4']);
  });
});
