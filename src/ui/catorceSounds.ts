// GDD-BOS-04, GDD-AUD-02: La Catorce's cycle sounds (phase D4a, the main session's readings, Proposed), worked out from the states before and after a step as
// `stepSounds` does for the others. Pure, no Phaser: the scene plays what this says. Each one is born on the step its drawn tell is (`catorceFx.ts`: one
// definition for the drawing and the sound), once a step, only while Poncho is in play (GDD-AUD-02).
import { CATORCE_SFX } from '../config/tuning';
import { catorcePhaseIndex } from '../sim/catorce';
import type { Level, RunState } from '../sim/run';
import type { Sfx } from '../sim/sfx';
import { phase3Started, puffBorn, ringBorn, slammed } from './catorceFx';

/** What the sounds read of a run and of a level. */
type SoundRun = Pick<RunState, 'catorce' | 'phase' | 'clock'>;
type SoundLevel = Pick<Level, 'catorce'>;

/**
 * The sounds of the step from `before` to `after`, in the order firebox, whistle, purga, chuff, idle, brake or brakeClang, creak; none in a level without her.
 * The whistle (and la purga's hiss with it, never raised) is on the first step of each of her telegraphs shown in play (the main session's reading, Proposed): the step
 * that ends in her telegraph at age 0 (a cycle's, phase 3's after a slam, phase 3's start, the one a lost life resets her to when play resumes), and the first step of the
 * level, since the telegraph she starts in is the run's state before any step and no step ends in it. Its pitch is her phase's after the step (`CATORCE_SFX`). The other
 * sounds are for a step that starts and ends in play: a step that loses the life leaves her as she was, so her drawn tells are not born again there (`stepCatorceFx` draws
 * none), and a step in a lost life's wait plays only the respawn's whistle.
 */
export function catorceSounds(before: SoundRun, after: SoundRun, level: SoundLevel): Sfx[] {
  const b = before.catorce;
  const a = after.catorce;
  if (!level.catorce || !a || !b || after.phase !== 'playing') return [];
  const sounds: Sfx[] = [];
  const phase = catorcePhaseIndex(a.hits);
  // Phase 3's start and a slam read whether the step started in play themselves (`phase3Started`, `slammed`).
  if (phase3Started(before, after)) sounds.push({ name: 'firebox' });
  if ((a.mode === 'telegraph' && a.age === 0) || before.clock === 0) sounds.push({ name: 'whistle', semitones: CATORCE_SFX.whistleSemitones[phase] }, { name: 'purga' });
  if (before.phase === 'playing') {
    if (puffBorn(b, a)) sounds.push({ name: 'chuff' });
    if (ringBorn(a)) sounds.push({ name: 'idle' });
  }
  if (slammed(before, after)) sounds.push(...(phase === 0 ? [{ name: 'brake' as const }] : [{ name: 'brakeClang' as const }, { name: 'creak' as const }]));
  return sounds;
}

/**
 * The loop that plays now, or null: the armour's steady hiss while she is armoured in play, from the step her plume first shows to her first slam in the phase (`armoured`),
 * stopped while the game is paused (the pause menu and its settings screen, the title), in a lost life's wait, on the clear screen and on the game over screen.
 */
export function catorceLoop(run: SoundRun, level: SoundLevel, paused: boolean): 'armour' | null {
  return level.catorce && run.phase === 'playing' && run.catorce?.armoured && !paused ? 'armour' : null;
}
