// GDD-BOS-06, GDD-AUD-02: La Ronca's sounds (the main session's, Proposed), worked out from the states before and after a step as `catorceSounds` does. Pure, no Phaser.
// Each of her tells has one of its own, on the step it starts, so the fight can be read by ear. Her toll is the one heard far below in 5-3 (GDD-WLD-30).
import { HITBOX, RONCA, RONCA_SFX } from '../config/tuning';
import { banksGone, clapperY } from '../sim/ronca';
import type { RunState } from '../sim/run';
import type { Sfx } from '../sim/sfx';

/** What the sounds read of a run. */
type SoundRun = Pick<RunState, 'ronca' | 'phase' | 'player'>;

/** Whether the step knocked him back from her clapper with no ring: he was rising, and is under it at the tunk's speed. */
const tunked = (before: SoundRun, after: SoundRun): boolean =>
  before.player.vy < 0 && after.player.vy === RONCA.tunkSpeed && Math.abs(after.player.y - HITBOX.height - clapperY(after.ronca!)) < 1;

/**
 * The sounds of the step from `before` to `after`, a step that starts in play: a ring or a tunk first, then what she begins. A true ring by its count, cracked, then
 * hoarse; the peal's three (phase 3) are pure and climb to her note. Her chain rattles before a fall, she booms on the water, her lip hums before a toll, the beam creaks as
 * she comes down to drink, she gulps while she does, what she drank pours out of her, the banks break, and in phase 3 the water boils up.
 */
export function roncaSounds(before: SoundRun, after: SoundRun): Sfx[] {
  const b = before.ronca;
  const a = after.ronca;
  if (!b || !a || before.phase !== 'playing') return [];
  const sounds: Sfx[] = [];
  const rang = a.peal > b.peal || a.hits > b.hits;
  if (a.peal > b.peal) sounds.push({ name: 'ringPure', semitones: RONCA_SFX.pealSemitones[a.peal - 1]! });
  else if (rang) sounds.push({ name: a.hits === 1 ? 'ringCracked' : 'ringHoarse' });
  else if (tunked(before, after)) sounds.push({ name: 'tunk' });
  const starts = a.mode !== b.mode;
  if (starts && a.mode === 'rattle') sounds.push({ name: 'rattle' });
  if (b.mode === 'fall' && starts && !rang) sounds.push({ name: 'bellFall' });
  if (starts && a.mode === 'tremble') sounds.push({ name: 'hum' });
  if (a.mode === 'toll' && starts) sounds.push({ name: 'toll' });
  if (starts && a.mode === 'lower') sounds.push({ name: 'creak' });
  const drinks = a.mode === 'sip' || (a.mode === 'drink' && a.age >= RONCA.drinkSteps / 2);
  if (drinks && (a.mode === 'sip' ? a.age : a.age - RONCA.drinkSteps / 2) % RONCA_SFX.gulpSteps === 0) sounds.push({ name: 'sip' });
  if (starts && a.mode === 'pour') sounds.push({ name: 'pour' });
  if (!banksGone(b) && banksGone(a)) sounds.push({ name: 'crust' });
  // Phase 3's bar (GDD-BOS-06): the boil, the hum before her own toll, and that toll, unless he rang her first.
  if (a.mode === 'bar' && !rang) {
    if (b.mode === 'bar' && a.age === 0) sounds.push({ name: 'toll' });
    if (a.age === RONCA.boil.from) sounds.push({ name: 'boil' });
    if (a.age === RONCA.barSteps - RONCA.telegraphSteps[2]) sounds.push({ name: 'hum' });
  }
  return sounds;
}
