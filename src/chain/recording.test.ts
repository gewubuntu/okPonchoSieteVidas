import { describe, expect, it } from 'vitest';
import { LEVEL_1_2 } from '../levels/level1-2';
import { withUnlocks } from '../levels';
import { startOf } from '../sim/replay';
import { restartRun, resumeRun, startRun } from '../sim/run';
import type { SavedRun } from '../sim/save';
import { stateHash } from '../sim/stateHash';
import { sceneHeader } from './recording';

const hashOf = (header: ReturnType<typeof sceneHeader>) => stateHash(startOf(header, LEVEL_1_2).run);

describe('GDD-TEC-09 sceneHeader', () => {
  it('GDD-TEC-09 a start gives its lives and hilos', () => {
    expect(sceneHeader({ id: '1-2', how: 'start', lives: 5, hilos: [true, false, true], hiloCount: 3, abilities: { glide: true }, sim: 'v1' })).toEqual({
      format: 1,
      sim: 'v1',
      level: '1-2',
      seed: 0,
      token: null,
      start: 'start',
      lives: 5,
      hilos: '101',
      abilities: { glide: true },
      resume: null,
    });
  });

  it('GDD-TEC-09 a start with no lives given has seven', () => {
    expect(sceneHeader({ id: '1-2', how: 'start', hiloCount: 0, abilities: {}, sim: 'v1' }).lives).toBe(7);
  });

  it('GDD-TEC-09 a restart has seven lives whatever lives it is given, and no hilos saved read as none taken', () => {
    expect(sceneHeader({ id: '1-2', how: 'restart', lives: 3, hiloCount: 2, abilities: {}, sim: 'v1' })).toEqual({
      format: 1,
      sim: 'v1',
      level: '1-2',
      seed: 0,
      token: null,
      start: 'restart',
      lives: 7,
      hilos: '00',
      abilities: {},
      resume: null,
    });
  });

  it('GDD-TEC-09 a resume keeps the saved run without its level', () => {
    const header = sceneHeader({
      id: '2-1',
      how: 'resume',
      hilos: [false, true],
      hiloCount: 2,
      abilities: {},
      resume: { level: '2-1', checkpoint: 1, lives: 4, livesIn: 6, used: ['ofrenda:a'], hilos: [false, true], clock: 300 },
      sim: 'v1',
    });
    expect(header.start).toBe('resume');
    expect(header.lives).toBe(7);
    expect(header.hilos).toBe('01');
    expect(header.resume).toEqual({ checkpoint: 1, lives: 4, livesIn: 6, used: ['ofrenda:a'], hilos: [false, true], clock: 300 });
    expect(header.resume).not.toHaveProperty('level');
  });

  it('GDD-TEC-09 only a resume holds a saved run, and a resume with none saved holds null', () => {
    const saved: SavedRun = { level: '2-1', checkpoint: 1, lives: 4, livesIn: 6, used: [], hilos: [], clock: 3 };
    expect(sceneHeader({ id: '2-1', how: 'start', hiloCount: 0, abilities: {}, resume: saved, sim: 'v1' }).resume).toBeNull();
    expect(sceneHeader({ id: '2-1', how: 'restart', hiloCount: 0, abilities: {}, resume: saved, sim: 'v1' }).resume).toBeNull();
    expect(sceneHeader({ id: '2-1', how: 'resume', hiloCount: 0, abilities: {}, sim: 'v1' }).resume).toBeNull();
  });

  describe('the header begins the very run the scene began with', () => {
    const hilos = Array.from({ length: LEVEL_1_2.hilos!.length }, (_, i) => i % 3 === 1);
    const hiloCount = hilos.length;
    const played = withUnlocks(LEVEL_1_2, { glide: true });

    it('GDD-TEC-09 a start with lives and hilos saved', () => {
      expect(hiloCount).toBeGreaterThan(2);
      const header = sceneHeader({ id: '1-2', how: 'start', lives: 4, hilos, hiloCount, abilities: { glide: true }, sim: 'v1' });
      expect(hashOf(header)).toBe(stateHash(startRun(played, hilos, 4)));
      expect(startOf(header, LEVEL_1_2).level.abilities?.glide).toBe(true);
    });

    it('GDD-TEC-09 a start with nothing saved and no lives given', () => {
      const header = sceneHeader({ id: '1-2', how: 'start', hiloCount, abilities: {}, sim: 'v1' });
      expect(hashOf(header)).toBe(stateHash(startRun(LEVEL_1_2, undefined, undefined)));
    });

    it('GDD-TEC-09 a restart', () => {
      const header = sceneHeader({ id: '1-2', how: 'restart', lives: 3, hilos, hiloCount, abilities: {}, sim: 'v1' });
      expect(hashOf(header)).toBe(stateHash(restartRun(LEVEL_1_2, hilos)));
      const bare = sceneHeader({ id: '1-2', how: 'restart', hiloCount, abilities: { glide: true }, sim: 'v1' });
      expect(stateHash(startOf(bare, LEVEL_1_2).run)).toBe(stateHash(restartRun(played, undefined)));
    });

    it('GDD-TEC-09 a resume at an ofrenda', () => {
      const saved: SavedRun = { level: '1-2', checkpoint: 1, lives: 4, livesIn: 6, used: [`ofrenda:${LEVEL_1_2.ofrendas[0]!.id}`, `ofrenda:${LEVEL_1_2.ofrendas[1]!.id}`], hilos: hilos.map((h) => !h), clock: 777 };
      const header = sceneHeader({ id: '1-2', how: 'resume', hilos, hiloCount, abilities: { glide: true }, resume: saved, sim: 'v1' });
      expect(hashOf(header)).toBe(stateHash(resumeRun(played, saved, hilos)));
      const none = sceneHeader({ id: '1-2', how: 'resume', hiloCount, abilities: {}, resume: saved, sim: 'v1' });
      expect(hashOf(none)).toBe(stateHash(resumeRun(LEVEL_1_2, saved, undefined)));
    });
  });
});
