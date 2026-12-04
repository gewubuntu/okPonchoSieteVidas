import { describe, expect, it } from 'vitest';
import { runBot } from '../levels/bots';
import { base, fightTasks } from '../levels/level3-4.drive';
import { LEVEL_1_1 } from '../levels/level1-1';
import { LEVEL_3_4 } from '../levels/level3-4';
import { catorceStart, moveCatorce, type CatorceMode, type CatorceState } from '../sim/catorce';
import { spawn } from '../sim/movement';
import { startRun, stepRun, type RunState } from '../sim/run';
import type { Sfx } from '../sim/sfx';
import { puffBorn, stepCatorceFx, stepCatorceStops, stopsFresh, type CatorceFx, type CatorceStops } from './catorceFx';
import { catorceLoop, catorceSounds } from './catorceSounds';

// GDD-BOS-04, GDD-AUD-02: La Catorce's cycle sounds (phase D4a, the main session's readings, Proposed). One sound for each thing drawn: her telegraph's whistle
// (D5 then F#5, a whole tone higher in each phase: 0, 2 and 4 semitones) with la purga's hiss, a chuff for each puff, an idle hiss for each smoke ring, the brake's
// squeal for each slam (phase 1) and its squeal, clang and the timber's creak (phases 2 and 3), the firebox's bang as phase 3 starts. The expected steps are the
// GDD's and the plan's, worked out here: her rest is 180 steps in phase 1 and 60 in phase 2, a ring every 30 steps of it, a chuff on each turn of her wheels (8 pi px)
// at 80 px/s, a step 1/60 s.
const DEF = LEVEL_3_4.catorce!;
/** She at middle `x` facing `dir` in `mode` at `age`, in the phase of her `hits`, not armoured unless said. */
const she = (o: Partial<CatorceState> & { mode: CatorceMode }): CatorceState => ({ ...catorceStart(DEF, 0), x: 400, dir: -1, armoured: false, ...o });
/** The run's parts `catorceSounds` and `catorceLoop` read; a clock past the level's first step unless said. */
const play = (catorce: CatorceState | null, phase: RunState['phase'] = 'playing', clock = 500): Pick<RunState, 'catorce' | 'phase' | 'clock'> => ({ catorce, phase, clock });
/** Her state one step on, Poncho away on home. */
const next = (c: CatorceState): CatorceState => moveCatorce(DEF, c, spawn(240, 160)).catorce;
/** The sounds of the step from `c` to the state after it. */
const after = (c: CatorceState): Sfx[] => catorceSounds(play(c), play(next(c)), LEVEL_3_4);
const names = (sounds: readonly Sfx[]) => sounds.map((s) => s.name);

/** The effects after each step of `all`, from none, with the wheel stops as the scene keeps them. */
function drawn(all: readonly RunState[]): CatorceFx[][] {
  const out: CatorceFx[][] = [];
  let fx: readonly CatorceFx[] = [];
  let stops: CatorceStops = stopsFresh;
  for (let i = 1; i < all.length; i++) {
    stops = stepCatorceStops(stops, all[i]!, DEF).stops;
    fx = stepCatorceFx(fx, all[i - 1]!, all[i]!, LEVEL_3_4, stops);
    out.push([...fx]);
  }
  return out;
}

describe('GDD-BOS-04 3-4 her cycle sounds', () => {
  it('GDD-BOS-04 3-4 her telegraph whistles a step higher in each phase, with la purga\'s hiss', () => {
    // Phase 1: her rest's last step (age 179 of 180) ends in her telegraph at age 0.
    const rest1 = she({ mode: 'rest', age: 179, x: 80, dir: 1 });
    expect(next(rest1)).toMatchObject({ mode: 'telegraph', age: 0 });
    expect(after(rest1)).toEqual([{ name: 'whistle', semitones: 0 }, { name: 'purga' }]);
    // Phase 2: a whole tone higher; her rest is 60 steps.
    const rest2 = she({ mode: 'rest', hits: 1, age: 59, x: 80, dir: 1 });
    expect(next(rest2)).toMatchObject({ mode: 'telegraph', age: 0, hits: 1 });
    expect(after(rest2)).toEqual([{ name: 'whistle', semitones: 2 }, { name: 'purga' }]);
    // Phase 3 has no rest: her slam at the left wall (stop 32, a step of 2.5 px from 33) ends in the telegraph at once, the whistle at 4 semitones then
    // la purga, then the stop's squeal and clang and the creak.
    const slam3 = she({ mode: 'charge', hits: 2, x: 33, dir: -1, age: 100 });
    expect(next(slam3)).toMatchObject({ mode: 'telegraph', age: 0, x: 32 });
    expect(after(slam3)).toEqual([{ name: 'whistle', semitones: 4 }, { name: 'purga' }, { name: 'brakeClang' }, { name: 'creak' }]);
    // A step inside a telegraph (age 5 to 6) has none.
    expect(after(she({ mode: 'telegraph', age: 5 }))).toEqual([]);
    expect(after(she({ mode: 'telegraph', hits: 1, age: 5 }))).toEqual([]);
  });

  it('GDD-BOS-04 3-4 her slam squeals in phase 1, and squeals, clangs and creaks in phases 2 and 3', () => {
    // A charge at her left stop (80) in phase 1: 1.33 px from it, she arrives and rests there.
    const slam1 = she({ mode: 'charge', x: 81, dir: -1, age: 200 });
    expect(next(slam1)).toMatchObject({ mode: 'rest', age: 0, x: 80 });
    expect(after(slam1)).toEqual([{ name: 'brake' }]);
    const slam2 = she({ mode: 'charge', hits: 1, x: 81, dir: -1, age: 200 });
    expect(next(slam2)).toMatchObject({ mode: 'rest', age: 0, x: 80 });
    expect(after(slam2)).toEqual([{ name: 'brakeClang' }, { name: 'creak' }]);
    // The respawn's reset of a frozen charge is no slam: the step plays her new telegraph's whistle and nothing of a stop.
    const reset = catorceStart(DEF, 1);
    expect(catorceSounds(play(slam2, 'respawning'), play(reset), LEVEL_3_4)).toEqual([{ name: 'whistle', semitones: 2 }, { name: 'purga' }]);
  });

  it('GDD-BOS-04 3-4 over her real fight every telegraph whistles once at its phase\'s pitch, every puff chuffs, every ring idles, every slam stops and phase 3 bangs open once', () => {
    const b = runBot(fightTasks(), base(), LEVEL_3_4, 4000);
    expect(b.end.phase).toBe('clear');
    expect(b.lost, 'the bot\'s fight loses no life').toEqual([]);
    const all = [base(), ...b.states];
    const fx = drawn(all);
    const steps = fx.map((_, k) => k + 1);
    const heard = steps.map((i) => catorceSounds(all[i - 1]!, all[i]!, LEVEL_3_4));
    const count = (i: number, name: string) => heard[i - 1]!.filter((s) => s.name === name).length;
    const born = (i: number, kind: CatorceFx['kind']) => fx[i - 1]!.filter((p) => p.kind === kind && p.age === 0).length;
    for (const i of steps) {
      const at = `step ${i}`;
      expect(count(i, 'chuff'), `${at} chuffs`).toBe(born(i, 'puff'));
      expect(count(i, 'idle'), `${at} idles`).toBe(born(i, 'ring'));
      const slam = born(i, 'brake') > 0;
      const phase = all[i]!.catorce!.hits;
      const stop = names(heard[i - 1]!).filter((n) => n === 'brake' || n === 'brakeClang' || n === 'creak');
      expect(stop, `${at} stop`).toEqual(!slam ? [] : phase === 0 ? ['brake'] : ['brakeClang', 'creak']);
      expect(count(i, 'firebox'), `${at} firebox`).toBe(born(i, 'shoe') > 0 ? 1 : 0);
    }
    // Every telegraph whistles once, on its first step, at its phase's pitch: the one she starts in on the level's first step, every other on the step she
    // enters it (her telegraph's age 0), as the states say, one whistle and one la purga there and nowhere else.
    const first: number[] = [1];
    for (const i of steps) if (all[i]!.catorce!.mode === 'telegraph' && all[i]!.catorce!.age === 0) first.push(i);
    const whistles = steps.filter((i) => count(i, 'whistle') > 0);
    expect(whistles).toEqual(first);
    for (const i of steps) expect(count(i, 'purga'), `step ${i} la purga`).toBe(count(i, 'whistle'));
    for (const i of whistles) {
      expect(heard[i - 1]!.filter((s) => s.name === 'whistle'), `step ${i}`).toEqual([{ name: 'whistle', semitones: 2 * all[i]!.catorce!.hits }]);
    }
    // Measured over the fight (the bot's 1367 steps, hits on steps 352, 877 and 1307): how many of each, and the first step of each.
    const total = (name: string) => steps.reduce((n, i) => n + count(i, name), 0);
    const firstOf = (name: string) => steps.find((i) => count(i, name) > 0);
    const seen = Object.fromEntries(['whistle', 'purga', 'chuff', 'idle', 'brake', 'brakeClang', 'creak', 'firebox'].map((n) => [n, { total: total(n), first: firstOf(n) }]));
    expect(seen).toEqual(MEASURED);
    // Phase 3 bangs open once.
    expect(seen.firebox!.total).toBe(1);
  });

  it('GDD-BOS-04 3-4 her charge chuffs on every turn of her wheels', () => {
    // Phase 1 from her right stop: her telegraph's 30 steps, then the charge at 80 px/s, step by step with the ages as she has them.
    const states = [catorceStart(DEF, 0)];
    for (let i = 0; i < 100; i++) states.push(next(states.at(-1)!));
    const chuffs: number[] = [];
    for (let i = 1; i < states.length; i++) {
      const c = states[i]!;
      if (c.mode !== 'charge') continue;
      if (names(catorceSounds(play(states[i - 1]!), play(c), LEVEL_3_4)).includes('chuff')) chuffs.push(c.age);
    }
    // The distance after age n is 80 n / 60 px and a turn of her wheels 8 pi, about 25.13: n = 18 is 24.0 (no turn yet), 19 is 25.33 (the first), 38 is
    // 50.67 against 2 x 25.13 = 50.27 (the second), 37 is 49.33; the third is at 57 (76.0 against 75.40), the last of the 70 steps of charge read here.
    expect(states[31]).toMatchObject({ mode: 'charge', age: 1 });
    expect(chuffs.filter((age) => age <= 56)).toEqual([19, 38]);
    expect(chuffs).toEqual([19, 38, 57]);
    // Her phase 1 telegraph does not chuff (she does not run), her phase 3 one does as if she ran on at 150 px/s (2.5 px a step): the turns at 11 (27.5 px) and 21 (52.5 px,
    // past 2 x 25.13), none at 10 (25.0) or 20 (50.0), and none in the 30 steps of the telegraph before.
    const telegraph = (hits: number) => {
      const out: number[] = [];
      let c = catorceStart(DEF, hits);
      for (let i = 0; i < 29; i++) {
        const n = next(c);
        if (names(catorceSounds(play(c), play(n), LEVEL_3_4)).includes('chuff')) out.push(n.age);
        c = n;
      }
      return out;
    };
    expect(telegraph(0)).toEqual([]);
    expect(telegraph(2)).toEqual([11, 21]);
  });

  it('GDD-BOS-04 3-4 the telegraph a lost life resets her to whistles, on the step play resumes', () => {
    // Her state frozen as the life was lost (a charge, her phase's hits kept), then the wait's last step: she is back at her phase's right stop in her telegraph.
    for (const [hits, semitones] of [[0, 0], [1, 2], [2, 4]] as const) {
      const frozen = she({ mode: 'charge', hits, x: 300, dir: -1, age: 50, armoured: false });
      const resumed = catorceStart(DEF, hits);
      expect(resumed).toMatchObject({ mode: 'telegraph', age: 0 });
      expect(catorceSounds(play(frozen, 'respawning'), play(resumed), LEVEL_3_4), `hits ${hits}`).toEqual([{ name: 'whistle', semitones }, { name: 'purga' }]);
    }
    // The restart after the last life starts the fight afresh (`restarting`, her hits back to 0): her frozen phase 3 telegraph gives way to phase 1's at semitones 0, the pitch of
    // the state she is in after the step and not of the one before.
    expect(catorceSounds(play(she({ mode: 'charge', hits: 2, x: 300, dir: -1, age: 50 }), 'respawning'), play(catorceStart(DEF, 0)), LEVEL_3_4)).toEqual([{ name: 'whistle', semitones: 0 }, { name: 'purga' }]);
    // Her phase 3 telegraph frozen as the life was lost (she chuffs as she runs on in it, GDD-BOS-04): the step play resumes whistles and la purga's hiss, and draws no puff
    // (a fresh telegraph at age 0 has run nothing, `puffBorn`), so no puff is drawn without its chuff.
    const frozen3 = she({ mode: 'telegraph', hits: 2, x: 200, dir: -1, age: 10, armoured: false });
    expect(puffBorn(frozen3, catorceStart(DEF, 2))).toBe(false);
    expect(catorceSounds(play(frozen3, 'respawning'), play(catorceStart(DEF, 2)), LEVEL_3_4)).toEqual([{ name: 'whistle', semitones: 4 }, { name: 'purga' }]);
    // The wait's other steps (the same state frozen, her telegraph at age 0, the run not playing), and the step that loses the life from the step she whistled
    // on (she stays as she was while it is lost), play nothing.
    const whistled = catorceStart(DEF, 1);
    expect(catorceSounds(play(whistled, 'respawning'), play(whistled, 'respawning'), LEVEL_3_4)).toEqual([]);
    expect(catorceSounds(play(whistled), play(whistled, 'respawning'), LEVEL_3_4)).toEqual([]);
    // The level's first step (clock 0): she starts in her telegraph, which no step ends in.
    const start = catorceStart(DEF, 0);
    expect(catorceSounds(play(start, 'playing', 0), play({ ...start, age: 1 }, 'playing', 1), LEVEL_3_4)).toEqual([{ name: 'whistle', semitones: 0 }, { name: 'purga' }]);
    // The next step is no first one, and a restart's wait at clock 0 plays nothing.
    expect(catorceSounds(play({ ...start, age: 1 }, 'playing', 1), play({ ...start, age: 2 }, 'playing', 2), LEVEL_3_4)).toEqual([]);
    expect(catorceSounds(play(start, 'respawning', 0), play(start, 'respawning', 1), LEVEL_3_4)).toEqual([]);
  });

  it('GDD-BOS-04 3-4 her rest idles with each smoke ring', () => {
    /** The rest ages (after each step) at which `idle` plays, over a rest of `steps` steps from her slam. */
    const idles = (hits: number, steps: number): number[] => {
      const out: number[] = [];
      let c = she({ mode: 'rest', hits, x: 80, dir: 1, age: 0 });
      for (let i = 0; i < steps; i++) {
        const n = next(c);
        if (n.mode === 'rest' && names(catorceSounds(play(c), play(n), LEVEL_3_4)).includes('idle')) out.push(n.age);
        c = n;
      }
      return out;
    };
    // Phase 1's rest runs ages 0 to 179: a ring on every 30th, not on the slam's step (age 0); phase 2's, 60 steps, has one at 30.
    expect(idles(0, 179)).toEqual([30, 60, 90, 120, 150]);
    expect(idles(1, 59)).toEqual([30]);
    // The slam's own step (rest age 0) has no ring: the squeal only.
    expect(names(after(she({ mode: 'charge', x: 81, dir: -1, age: 200 })))).toEqual(['brake']);
    // The step that loses a life as a ring is born plays nothing: she is as she was (a ring born the step before, age 30), the run in her wait.
    const ring = she({ mode: 'rest', x: 80, dir: 1, age: 30 });
    expect(names(catorceSounds(play(ring), play(ring, 'respawning'), LEVEL_3_4))).toEqual([]);
    expect(names(catorceSounds(play({ ...ring, age: 29 }), play(ring), LEVEL_3_4))).toEqual(['idle']);
    // Only her rest rings: a charge or a telegraph reaching its age 30 plays no idle.
    expect(names(after(she({ mode: 'charge', x: 300, dir: -1, age: 29 })))).not.toContain('idle');
    expect(names(after(she({ mode: 'telegraph', x: 80, dir: 1, age: 29 })))).not.toContain('idle');
  });

  it('GDD-BOS-04 3-4 phase 3\'s turn bangs her firebox open', () => {
    // Her hurt time's last step in phase 3 (hits 2, age 59 of 60) ends in her armoured telegraph.
    const hurt = she({ mode: 'hurt', hits: 2, x: 80, dir: 1, age: 59 });
    expect(next(hurt)).toMatchObject({ mode: 'telegraph', age: 0, armoured: true });
    expect(after(hurt)).toEqual([{ name: 'firebox' }, { name: 'whistle', semitones: 4 }, { name: 'purga' }]);
    // The same step out of a respawn's wait (her frozen hurt, her phase 3 telegraph at its right stop): the telegraph's whistle only.
    expect(catorceSounds(play(hurt, 'respawning'), play(catorceStart(DEF, 2)), LEVEL_3_4)).toEqual([{ name: 'whistle', semitones: 4 }, { name: 'purga' }]);
    // A step inside her phase 3 telegraph, and the one in her hurt time, have none; phase 2's turn has no firebox.
    expect(names(after(she({ mode: 'telegraph', hits: 2, age: 5, armoured: true })))).toEqual([]);
    expect(names(after(she({ mode: 'hurt', hits: 2, x: 80, dir: 1, age: 30 })))).toEqual([]);
    expect(names(after(she({ mode: 'hurt', hits: 1, x: 80, dir: 1, age: 59 })))).toEqual(['whistle', 'purga']);
  });

  it('GDD-BOS-04 3-4 her armour hisses while it lasts', () => {
    const armoured = catorceStart(DEF, 0);
    expect(armoured.armoured).toBe(true);
    const loop = (run: ReturnType<typeof play>, paused = false, level = LEVEL_3_4) => catorceLoop(run, level, paused);
    expect(loop(play(armoured))).toBe('armour');
    // Paused (the pause menu, its settings screen, the title), in a lost life's wait, on the clear and game over screens, once her first slam has ended it.
    expect(loop(play(armoured), true)).toBeNull();
    for (const phase of ['respawning', 'clear', 'gameover'] as const) expect(loop(play(armoured, phase)), phase).toBeNull();
    expect(loop(play({ ...armoured, armoured: false }))).toBeNull();
    // A level without her stays silent even with her state in the run.
    expect(loop(play(armoured), false, LEVEL_1_1)).toBeNull();
    expect(loop(play(null))).toBeNull();
  });

  it('GDD-BOS-04 her sounds stay out of every level without her', () => {
    // The first step of a real run of 1-1 (clock 0, where her whistle would play) and her states handed to it by hand.
    const before = startRun(LEVEL_1_1);
    expect(before.catorce).toBeNull();
    const step = stepRun(before, { move: 0, jumpHeld: false }, LEVEL_1_1);
    expect(catorceSounds(before, step, LEVEL_1_1)).toEqual([]);
    const start = catorceStart(DEF, 0);
    expect(catorceSounds(play(start, 'playing', 0), play({ ...start, age: 1 }, 'playing', 1), LEVEL_1_1)).toEqual([]);
    const rest = she({ mode: 'rest', hits: 0, age: 179, x: 80, dir: 1 });
    expect(catorceSounds(play(rest), play(next(rest)), LEVEL_1_1)).toEqual([]);
    // And in her level a run with no state for her (a level reads it from the run): none, whichever side lacks it.
    expect(catorceSounds(play(rest), play(null), LEVEL_3_4)).toEqual([]);
    expect(catorceSounds(play(null), play(next(rest)), LEVEL_3_4)).toEqual([]);
    expect(catorceSounds(play(null), play(null), LEVEL_3_4)).toEqual([]);
  });
});

/** Measured over the bot's fight (`level3-4.bot.test.ts`, 1367 steps): each sound's count and the step it first plays on. */
const MEASURED = {
  whistle: { total: 5, first: 1 },
  purga: { total: 5, first: 1 },
  chuff: { total: 70, first: 49 },
  idle: { total: 3, first: 300 },
  brake: { total: 1, first: 270 },
  brakeClang: { total: 2, first: 617 },
  creak: { total: 2, first: 617 },
  firebox: { total: 1, first: 937 },
};
