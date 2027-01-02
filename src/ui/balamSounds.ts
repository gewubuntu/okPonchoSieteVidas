// GDD-BOS-05, GDD-AUD-02: Balam's sounds (the main session's, Proposed), worked out from the states before and after a step as `roncaSounds` does. Pure, no Phaser.
// Each of his tells has one of its own, on the step it starts, so the fight can be read by ear.
import { isOpen, isTall, pillarsUp, ventOpen } from '../sim/balam';
import type { RunState } from '../sim/run';
import type { Sfx } from '../sim/sfx';

type SoundRun = Pick<RunState, 'balam' | 'phase'>;

/**
 * The sounds of the step from `before` to `after`, a step that starts in play: he growls as he crouches, his claws go into stone, or into the vine, and he
 * roars in the middle of the hall; a hit cracks him; the pillars and the slab break; the last hit, and he purrs as he sits down again.
 */
export function balamSounds(before: SoundRun, after: SoundRun): Sfx[] {
  const [b, a] = [before.balam, after.balam];
  if (!b || !a || before.phase !== 'playing') return [];
  const sounds: Sfx[] = [];
  const starts = a.mode !== b.mode;
  if (a.hits > b.hits) sounds.push({ name: 'crust' });
  if (starts && a.mode === 'wake') sounds.push({ name: 'growl', semitones: -3 });
  // Higher with every phase: he is angrier.
  if (starts && a.mode === 'crouch') sounds.push({ name: 'growl', ...(a.hits > 0 ? { semitones: a.hits * 2 } : {}) });
  // His roar lasts twice its sound.
  if (a.mode === 'stuck' && a.attack === 'roar' && a.age === ROAR_AGAIN) sounds.push({ name: 'roar', semitones: -2 });
  // Down from the wall or the liana; and a rush that stops at the wall with no claws in it sounds the same.
  if (isTall(b) && isOpen(b) && a.mode === 'stuck' && !isTall(a)) sounds.push({ name: 'land', semitones: -5 });
  if (starts && a.mode === 'stuck') sounds.push(a.attack === 'roar' ? { name: 'roar' } : a.attack === 'rush' ? { name: 'land', semitones: -5 } : { name: 'clawsIn', ...(a.attack === 'vine' ? { semitones: 5 } : {}) });
  if ((pillarsUp(b) && !pillarsUp(a)) || (!ventOpen(b) && ventOpen(a))) sounds.push({ name: 'rubble' });
  if (a.mode === 'defeated' && a.age === PURR_AT) sounds.push({ name: 'purr' });
  return sounds;
}
/** The step of his roar it is heard again on, and the step of his defeat he sits down on. */
const ROAR_AGAIN = 57;
const PURR_AT = 40;
