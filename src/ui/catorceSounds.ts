// GDD-BOS-04, GDD-AUD-02: La Catorce's cycle sounds (phase D4a) and her hits' and defeat's (phase D4b), the main session's readings, Proposed, but for when her defeat's sounds play
// (the user's, 2026-12-04), worked out from the states before and after a step as `stepSounds` does for the others. Pure, no Phaser: the scene plays what this says. Each one is
// born on the step its drawn tell is (`catorceFx.ts`: one definition for the drawing and the sound), once a step, only while Poncho is in play (GDD-AUD-02).
import { CATORCE_SFX } from '../config/tuning';
import { catorcePhaseIndex, plateLanded } from '../sim/catorce';
import type { Level, RunState } from '../sim/run';
import type { Sfx } from '../sim/sfx';
import { cartBreaks, missed, phase3Started, puffBorn, ringBorn, slammed, steamBorn } from './catorceFx';
import { hoistBegun } from './hoist';

/** What the sounds read of a run and of a level: the carts and the rails only where a cart's break is read (`cartBreaks`, `missed`). */
type SoundRun = Pick<RunState, 'catorce' | 'phase' | 'clock'> & Partial<Pick<RunState, 'carts'>>;
type SoundLevel = Pick<Level, 'catorce'> & Partial<Pick<Level, 'rails'>>;

/**
 * The sounds of the step from `before` to `after`, in the order firebox, whistle, purga, chuff, idle, brake or brakeClang, creak, then her hits' and defeat's (crash to bell), then rattle; none in a level without her.
 * The whistle (and la purga's hiss with it, never raised) is on the first step of each of her telegraphs shown in play (the main session's reading, Proposed): the step
 * that ends in her telegraph at age 0 (a cycle's, phase 3's after a slam, phase 3's start, the one a lost life resets her to when play resumes), and the first step of the
 * level, since the telegraph she starts in is the run's state before any step and no step ends in it. Its pitch is her phase's after the step (`CATORCE_SFX`). The other
 * sounds are for a step that starts and ends in play: a step that loses the life leaves her as she was, so her drawn tells are not born again there (`stepCatorceFx` draws
 * none), and a step in a lost life's wait plays only the respawn's whistle.
 * Then her hits' and her defeat's, in the order crash, clang, splinter, whistleFall, sigh, bell: the crash on the step a cart scores (its impact star is born and the hit-stop
 * starts: `heldCart`), a clang on a step a cart breaks on her and does not count (its halves are born), a splinter on a step a cart falls and breaks and not on her (`missed`), each
 * once a step however many carts; her defeat's falling whistle and sigh on the first step after the hit-stop, as her steam's first puff is born (her age 1), and the bell on the step
 * her plate first touches the floor (the step the shed's shake starts: `plateLanded`). Last the hoist's chain rattle (phase H2, `hoistBegun`), once a step however many carts: on the
 * first step of a hoist, the step in play before and after (a lost life puts every cart back at once and plays none), not as the empty sling goes back up nor as the cart lands.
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
  const broke = cartBreaks(before, after, level);
  if (broke.scores) sounds.push({ name: 'crash' });
  if (broke.halves) sounds.push({ name: 'clang' });
  if (missed(before, after, level)) sounds.push({ name: 'splinter' });
  // Her defeat's steam begins on its first puff (`steamBorn`, her age 1; the later puffs make no sound), after the hit-stop.
  if (before.phase === 'playing' && steamBorn(a, after) && a.age === 1) sounds.push({ name: 'whistleFall' }, { name: 'sigh' });
  if (before.phase === 'playing' && plateLanded(level.catorce, b, a)) sounds.push({ name: 'bell' });
  if (before.phase === 'playing' && hoistBegun(before, after, level)) sounds.push({ name: 'rattle' });
  return sounds;
}

/**
 * The loop that plays now, or null: the armour's steady hiss while she is armoured in play, from the step her plume first shows to her first slam in the phase (`armoured`),
 * stopped while the game is paused (the pause menu and its settings screen, the title), in a lost life's wait, on the clear screen and on the game over screen.
 */
export function catorceLoop(run: SoundRun, level: SoundLevel, paused: boolean): 'armour' | null {
  return level.catorce && run.phase === 'playing' && run.catorce?.armoured && !paused ? 'armour' : null;
}
