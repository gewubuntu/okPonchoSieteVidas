// GDD-AUD-02: which sound effects a simulation step asks for, worked out from the states before and after it. Pure logic,
// no Phaser (GDD-TEC-02). The scene plays them.
import { AWNING, SFX, TILE } from '../config/tuning';
import { drips } from './dama';
import { isStunned } from './enemy';
import { hilosCollected } from './hilo';
import { isOutOfLives } from './lives';
import { flipPose } from './respawnFlip';
import { revealedLines } from './results';
import { heardAt, tolls, type Lluvia } from './lluvia';
import type { Fish } from './pejelagarto';
import { fellIn } from './rio';
import { takenByAir } from './corriente';
import type { Level, RunState } from './run';

export type SfxName =
  | 'lifeLost' | 'meow' | 'jump' | 'land' | 'claw' | 'stomp' | 'hilo' | 'tick' | 'hiss' | 'grunt' | 'bossDefeat'
  // GDD-BOS-04: La Catorce's cycle (`src/ui/catorceSounds.ts`, not worked out here).
  | 'whistle' | 'purga' | 'chuff' | 'idle' | 'brake' | 'brakeClang' | 'creak' | 'firebox'
  // GDD-BOS-04: her hits and her defeat (`src/ui/catorceSounds.ts`).
  | 'crash' | 'clang' | 'splinter' | 'whistleFall' | 'sigh' | 'bell'
  // GDD-BOS-04: the hoist's chain (`src/ui/catorceSounds.ts`).
  | 'rattle'
  // GDD-MOV-10, GDD-WLD-24, GDD-WLD-25: the dive, into and out of the water, and a crust breaking. GDD-WLD-29: a popote rings, and breaks.
  | 'dive' | 'splash' | 'breach' | 'crust' | 'ring' | 'straws'
  // GDD-ENM-06: a drip on the water, a Dama Blanca's warning, and a dive on a Jicotea.
  | 'drip' | 'feelers' | 'shell'
  // GDD-WLD-24: through the cloud, and a tap's dive in the salt. GDD-WLD-30: the bell's strokes and the straws' fall. GDD-ENM-06: an Anguila's warning and her strike.
  | 'cloud' | 'plunge' | 'toll' | 'rain' | 'whirl' | 'eel'
  // GDD-WLD-31: a loose stone wakes. GDD-ENM-05: a Rana opens her eyes.
  | 'sillar' | 'croak'
  // GDD-ENM-05: a Pejelagarto rings the water, and a Tejedora's thread quivers.
  | 'bubbles' | 'quiver'
  // GDD-WLD-20: rising air fills his poncho.
  | 'updraft'
  | 'growl' | 'roar' | 'clawsIn' | 'rubble' | 'purr'
  // GDD-BOS-06: La Ronca (`src/ui/roncaSounds.ts`).
  | 'bellFall' | 'hum' | 'tunk' | 'ringCracked' | 'ringHoarse' | 'ringPure' | 'sip' | 'pour' | 'boil';

export interface Sfx {
  readonly name: SfxName;
  /** For 'hilo': semitones above the root G5. For 'jump' on an awning's held rebound: semitones above the jump sound (GDD-WLD-10). For 'whistle': semitones above La Catorce's D5 and F#5 (GDD-BOS-04). */
  readonly semitones?: number;
}

/** The climb of the hilo notes: the last note played and how long ago. */
export interface HiloCombo {
  /** Position in `SFX.hiloScale` of the last note, or -1 before the first hilo. */
  readonly degree: number;
  /** Steps since the last hilo was collected. */
  readonly since: number;
}

export const NO_COMBO: HiloCombo = { degree: -1, since: 0 };

const TOP = SFX.hiloScale.length - 1;

/**
 * Advances the combo by one simulation step in which `collected` hilos were collected. A hilo within 0.75 s of the previous
 * one plays the next note up the scale, two in one step move on by two; after a longer pause it starts at the root again.
 * The note stays on the octave. Returns the note (semitones above the root) if a hilo was collected.
 */
export function stepHiloCombo(combo: HiloCombo, collected: number): { combo: HiloCombo; semitones: number | null } {
  if (collected === 0) return { combo: { degree: combo.degree, since: combo.since + 1 }, semitones: null };
  const climbs = combo.degree >= 0 && combo.since + 1 <= SFX.hiloWindowSteps;
  const degree = Math.min(TOP, climbs ? combo.degree + collected : collected - 1);
  return { combo: { degree, since: 0 }, semitones: SFX.hiloScale[degree]! };
}

/** The playback rate that raises a sound by `semitones` (equal temperament): an octave, 12, doubles it. */
export const noteRate = (semitones: number): number => 2 ** (semitones / 12); // sim-determinism: a playback rate handed to the sound, never read by a step

/** Whether Poncho is on screen: playing, or in the flip of a respawn that is not the wait after the last life (GDD-LIFE-02, GDD-LIFE-05). */
export const shown = (run: RunState): boolean =>
  run.phase === 'playing' || (run.phase === 'respawning' && !isOutOfLives(run.lives) && flipPose(run.wait).visible);

/**
 * The sounds a step asks for, in the order lifeLost, meow, jump, land, dive, crust, splash, breach, straws, ring, hiss, claw, stomp, grunt, bossDefeat, hilo, tick, and the combo after it.
 * A drip, a Dama's warning, the shell, then the cloud, the plunge, the bell, the rain and an Anguila, a loose stone, a Rana, a Pejelagarto, a Tejedora and rising air come after the ring. Of `level` the drips and the roofs
 * whose straws fall are read; those, the Damas and the Anguilas are heard only within SFX.nearPx of him, which is on screen.
 * Everything but the meow and the tick is for a step that starts in play (GDD-AUD-02: sounds play only while Poncho is in play).
 */
export function stepSounds(before: RunState, after: RunState, combo: HiloCombo, level: Pick<Level, 'goteras' | 'lluvias' | 'crumblesByGrip' | 'rios'> & Parameters<typeof takenByAir>[0] = {}): { sounds: Sfx[]; combo: HiloCombo } {
  const playing = before.phase === 'playing';
  // Hilos and lives change only on a step that starts in play (GDD-WLD-04, GDD-LIFE-02), so these two need no gate of their own.
  const note = stepHiloCombo(combo, hilosCollected(after.hilosTaken) - hilosCollected(before.hilosTaken));
  const sounds: Sfx[] = [];
  if (after.lives.lives < before.lives.lives) sounds.push({ name: 'lifeLost' });
  // GDD-AUD-02: Poncho meows as he appears again. GDD-BOS-03: and when La Estrella is defeated; a hit on her comes only on a step that
  // starts in play (stepRun), so her defeat needs no gate of its own (L-025). Don Zopilote's defeat has his own sound (GDD-BOS-02, below).
  const defeated = after.estrella?.mode === 'defeated' && before.estrella?.mode !== 'defeated';
  if ((!shown(before) && shown(after)) || defeated) sounds.push({ name: 'meow' });
  if (playing) {
    if (after.player.takeoff !== undefined) sounds.push({ name: 'jump' });
    // GDD-WLD-10: an awning's held rebound plays the jump sound, a step higher for each tier; a plain rebound the land sound (below).
    const rebound = after.awningBounce !== null && after.awningBounce.at === before.clock ? after.awningBounce : null;
    if (rebound !== null && rebound.tier > 0) sounds.push({ name: 'jump', semitones: AWNING.reboundSemitones[rebound.tier - 1]! });
    // From the air: a body on the ground has no downward speed, so the 60 px/s fall speed covers "was not grounded".
    // GDD-BOS-02: the boss's landing in the sand after a dive thumps too, once a step with Poncho's own.
    // GDD-BOS-03: so does La Estrella's landing at the end of her drop, the thud on the floor and the drop onto an awning.
    const slam = (before.boss?.mode === 'dive' && after.boss?.mode === 'stuck') || (before.estrella?.mode === 'drop' && (after.estrella?.mode === 'rest' || after.estrella?.mode === 'bounce'));
    if ((after.phase === 'playing' && after.player.grounded && before.player.vy >= SFX.landMinSpeed) || slam || rebound?.tier === 0) sounds.push({ name: 'land' });
    // GDD-MOV-10: his poncho snaps shut on the step a dive starts. GDD-WLD-25: a crust breaks. GDD-WLD-24: in at more than 200 px/s he
    // splashes, slower he makes no sound, and thrown out he does.
    if (after.player.dive === 1) sounds.push({ name: 'dive' });
    if (after.lajasBroken !== undefined && after.lajasBroken.some((b, i) => b && !before.lajasBroken![i])) sounds.push({ name: 'crust' });
    // GDD-WLD-05, GDD-ENM-05: into World 4's river he splashes at any speed, and so does a Pejelagarto near him as it falls back in.
    const fish = (phase: Fish['phase']): boolean => after.enemies.some((e, i) => e.alive && e.fish?.phase === phase && before.enemies[i]!.fish!.phase !== phase && Math.abs(e.x - after.player.x) <= SFX.nearPx);
    if (after.player.water === 'splash' || fellIn(level.rios ?? [], before.player, after.player) !== undefined || fish('under')) sounds.push({ name: 'splash' });
    if (after.player.water === 'out' || fish('leap')) sounds.push({ name: 'breach' });
    // GDD-WLD-29: a popote he comes near rings, and one that breaks tinkles.
    const hung = after.popotes ?? [];
    if (hung.some((p, i) => p.broken && !before.popotes![i]!.broken)) sounds.push({ name: 'straws' });
    if (hung.some((p) => p.near === 1)) sounds.push({ name: 'ring' });
    // GDD-ENM-06: what he can see he hears: a drip as it meets the water, and a Dama's warning as she turns to a sound. A dive on a Jicotea
    // knocks. GDD-WLD-25: the wall a Dama breaks sounds as a crust does.
    const near = (x: number): boolean => Math.abs(x - after.player.x) <= SFX.nearPx;
    const nearSpan = (l: Lluvia): boolean => near(Math.max(l.col0 * TILE, Math.min(after.player.x, (l.col1 + 1) * TILE)));
    if (level.goteras?.some((g) => near(g.x) && drips(g, after.platformTick))) sounds.push({ name: 'drip' });
    if (after.damas?.some((d, i) => d.phase === 'hears' && before.damas![i]!.phase !== 'hears' && near(d.x))) sounds.push({ name: 'feelers' });
    if (after.jicoteas?.some((t, i) => t === 1 && before.jicoteas![i] === 0)) sounds.push({ name: 'shell' });
    if (after.murosBroken?.some((b, i) => b && !before.murosBroken![i])) sounds.push({ name: 'crust' });
    // GDD-WLD-24: a breath as he goes through the cloud, down or up, and a dull thump for a tap's dive in the salt.
    if (after.player.water === 'cloud') sounds.push({ name: 'cloud' });
    if (after.player.water === 'plunge') sounds.push({ name: 'plunge' });
    // GDD-WLD-30: the bell tolls for whoever is near the stretch, and the straws are heard where they fall.
    const rounds = level.lluvias?.map((l, i) => ({ l, t: after.lluvias![i]! })) ?? [];
    if (rounds.some(({ l, t }) => tolls(t) && nearSpan(l))) sounds.push({ name: 'toll' });
    if (rounds.some(({ l, t }) => heardAt(l, t) !== null && (l.wait === 0 ? nearSpan(l) : near((heardAt(l, t)! + 0.5) * TILE)))) sounds.push({ name: 'rain' });
    // GDD-ENM-06: the mist whirls over an Anguila, her warning, and she strikes.
    const eel = (phase: 'whirl' | 'strike') => after.anguilas?.some((a, i) => a.phase === phase && before.anguilas![i]!.phase !== phase && near(a.x));
    if (eel('whirl')) sounds.push({ name: 'whirl' });
    if (eel('strike')) sounds.push({ name: 'eel' });
    // GDD-WLD-31: a loose stone wakes under him or in his claws. GDD-ENM-05: a Rana he can see opens her eyes.
    if (level.crumblesByGrip === true && after.crumbles.some((c, i) => c.phase === 'warning' && before.crumbles[i]!.phase === 'idle')) sounds.push({ name: 'sillar' });
    if (after.enemies.some((e, i) => e.alive && e.frog?.phase === 'awake' && before.enemies[i]!.frog!.phase === 'sleep' && near(e.x) && Math.abs(e.frog.y - after.player.y) <= SFX.nearPx)) sounds.push({ name: 'croak' });
    // GDD-ENM-05: the Pejelagarto's rings and the Tejedora's quiver, each half a second of warning.
    if (fish('rings')) sounds.push({ name: 'bubbles' });
    if (after.enemies.some((e, i) => e.alive && e.thread?.phase === 'quiver' && before.enemies[i]!.thread!.phase === 'wait')) sounds.push({ name: 'quiver' });
    if (takenByAir(level, before, after)) sounds.push({ name: 'updraft' });
    // GDD-BOS-02: a hiss at the start of every telegraph of his, a warning before each attack.
    if (before.boss?.mode !== 'telegraph' && after.boss?.mode === 'telegraph') sounds.push({ name: 'hiss' });
    if (before.claw.phase === 'idle' && after.claw.phase === 'windup') sounds.push({ name: 'claw' });
    // A stomp thuds. GDD-ENM-03: so does a Trompo the claw or a fireball topples. GDD-BOS-03: and a hit on La Estrella.
    const toppled = after.enemies.some((e, i) => isStunned(e) && !isStunned(before.enemies[i]!));
    const struck = (after.estrella?.hits ?? 0) > (before.estrella?.hits ?? 0);
    if (after.stomped || toppled || struck) sounds.push({ name: 'stomp' });
    // GDD-BOS-02: a hit on the boss grunts, the hit that defeats him gives his long deflating hiss instead; a hit comes only on a step
    // that starts in play (stepRun), once a step.
    if ((after.boss?.hits ?? 0) > (before.boss?.hits ?? 0)) sounds.push({ name: after.boss?.mode === 'defeated' ? 'bossDefeat' : 'grunt' });
    if (note.semitones !== null) sounds.push({ name: 'hilo', semitones: note.semitones });
  }
  // GDD-UI-02: a step of the clear screen that shows a new line ticks once, however many lines it shows (a skip shows several). The
  // step that reaches the exit starts in play with `wait` 0, which shows no line, and the press that leaves comes after all three are up.
  if (after.phase === 'clear' && revealedLines(after) > revealedLines(before)) sounds.push({ name: 'tick' });
  return { sounds, combo: note.combo };
}
