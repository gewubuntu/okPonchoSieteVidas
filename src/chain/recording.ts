// GDD-TEC-09: the header of the record the scene writes of a level it plays. Pure, no Phaser; it lives outside `src/sim/`, `src/levels/`
// and `src/config/` (the simulation version's folders) and behind the switch of GDD-CHAIN-01, as `switch.ts` is.
import { LIVES_MAX } from '../config/tuning';
import type { Abilities } from '../sim/movement';
import { RECORD_FORMAT, type RecordHeader } from '../sim/replay';
import type { SavedRun } from '../sim/save';

/** What the scene began a run with: the arguments of its `startRun`, `restartRun` or `resumeRun` and the abilities it added to the level. */
export interface SceneStart {
  /** The level's id. */
  readonly id: string;
  readonly how: 'start' | 'restart' | 'resume';
  /** A 'start''s lives (`startRun`'s third argument); left out, `LIVES_MAX`. */
  readonly lives?: number | undefined;
  /** The saved hilos the scene passed to `startRun`, `restartRun` or `resumeRun`; left out, none saved. */
  readonly hilos?: readonly boolean[] | undefined;
  /** How many hilos the level has. */
  readonly hiloCount: number;
  /** `unlockedAbilities(progress)`: what the scene adds to the level with `withUnlocks`. */
  readonly abilities: Abilities;
  /** The saved run of a 'resume'. */
  readonly resume?: SavedRun | undefined;
  /** `SIM_VERSION`. */
  readonly sim: string;
}

/** The header a record of the run the scene began holds, so that `startOf` gives that very run. */
export function sceneHeader(s: SceneStart): RecordHeader {
  // `restartRun` and `resumeRun` begin a fresh run at `LIVES_MAX` before their own changes, whatever lives the scene was given.
  const lives = s.how === 'start' ? (s.lives ?? LIVES_MAX) : LIVES_MAX;
  const hilos = s.hilos === undefined ? '0'.repeat(s.hiloCount) : s.hilos.map((h) => (h ? '1' : '0')).join('');
  let resume: RecordHeader['resume'] = null;
  if (s.how === 'resume' && s.resume !== undefined) {
    const { level: _level, ...rest } = s.resume;
    resume = rest;
  }
  return { format: RECORD_FORMAT, sim: s.sim, level: s.id, seed: 0, token: null, start: s.how, lives, hilos, abilities: s.abilities, resume };
}
