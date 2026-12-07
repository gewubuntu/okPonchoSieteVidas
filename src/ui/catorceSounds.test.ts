import { describe, expect, it } from 'vitest';
import { runBot } from '../levels/bots';
import { base, fightTasks } from '../levels/level3-4.drive';
import { LEVEL_1_1 } from '../levels/level1-1';
import { LEVEL_3_4 } from '../levels/level3-4';
import { SHAKE } from '../config/tuning';
import { fallingBox, rollCarts, type CartState } from '../sim/cart';
import { catorceStart, moveCatorce, type CatorceMode, type CatorceState } from '../sim/catorce';
import { spawn } from '../sim/movement';
import { startRun, stepRun, type RunState } from '../sim/run';
import type { Sfx } from '../sim/sfx';
import { shakeStarts } from '../sim/shake';
import { heldCart, missed, puffBorn, stepCatorceFx, stepCatorceStops, stopsFresh, type CatorceFx, type CatorceStops } from './catorceFx';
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
/** The bot's whole fight, run once for the tests that read it: the run's state before the first step and after each one. */
let fightMemo: RunState[] | null = null;
const fight = (): RunState[] => (fightMemo ??= [base(), ...runBot(fightTasks(), base(), LEVEL_3_4, 4000).states]);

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

// GDD-BOS-04 phase H2 (GDD-AUD-02, the main session's readings, Proposed): the hoist's chain rattle plays once, on the hoist's first step: a step that ends with a cart of her arena at
// hoist age 0 (its count from 149 to 150) and began in play. The cart set rolling at m 16 from the level's start leaves its rail on step 32, breaks on step 60 (its count 28) and is
// hoisted on steps 182 to 211 (`hoist.test.ts`).
/** The run of the hoist's tests: from the level's start, the carts of `rails` set rolling at m 16, Poncho away on home and invulnerable. */
const rollingFrom = (rails: readonly number[]): RunState => ({ ...base(), carts: base().carts.map((c, k) => (rails.includes(k) ? { phase: 'rolling' as const, m: 16 } : c)), invulnerable: 1e9 });
/** The sounds heard on each step 1 to `steps` of a run from `from`, Poncho standing still. */
const heardFrom = (from: RunState, steps: number): { step: number; names: string[] }[] => {
  let run = from;
  const out: { step: number; names: string[] }[] = [];
  for (let i = 1; i <= steps; i++) {
    const before = run;
    run = stepRun(before, { move: 0, jumpHeld: false }, LEVEL_3_4);
    out.push({ step: i, names: names(catorceSounds(before, run, LEVEL_3_4)) });
  }
  return out;
};
const rattles = (heard: { step: number; names: string[] }[]) => heard.filter((h) => h.names.includes('rattle')).map((h) => h.step);
/** Gone carts with these counts (from rail 0). */
const goneCarts = (...empty: number[]): CartState[] => empty.map((e) => ({ phase: 'gone' as const, m: 16, empty: e }));
describe('GDD-BOS-04 3-4 the hoist rattles', () => {
  it('GDD-BOS-04 3-4 the hoist rattles once as it begins', () => {
    // Rail 0's cart: the rattle on step 182 alone over steps 1 to 260, the first of its 30 hoist steps, and on no step before, during or after it.
    expect(rattles(heardFrom(rollingFrom([0]), 260))).toEqual([182]);
    // Both carts set rolling together begin their hoists together: one rattle, a sound once a step.
    const both = heardFrom(rollingFrom([0, 1]), 260);
    expect(rattles(both)).toEqual([182]);
    expect(both.find((h) => h.step === 182)!.names.filter((n) => n === 'rattle')).toHaveLength(1);
  });

  it('GDD-BOS-04 3-4 the hoist does not rattle again as the cart comes down, nor as the sling goes up', () => {
    const all = heardFrom(rollingFrom([0]), 260);
    // The hoist's steps 183 to 211, the step it is back (212) and the sling's rise (213 to 224) are all silent of it.
    for (const h of all.filter((x) => x.step > 182)) expect(h.names, `step ${h.step}`).not.toContain('rattle');
  });

  it('GDD-BOS-04 3-4 a lost life during a hoist plays no rattle, on the step or in the respawn', () => {
    // Rail 0's cart is gone with its count at 140, hoisting from 10 steps on; Poncho falls out of the level's bottom with no shield and loses the life.
    const start = { ...rollingFrom([]), carts: base().carts.map((c, i) => (i === 0 ? { phase: 'gone' as const, m: 16, empty: 140 } : c)), invulnerable: 0 };
    const doomed: RunState = { ...start, player: { ...start.player, x: 240, y: 400, grounded: false } };
    const heard = heardFrom(doomed, 200);
    expect(rattles(heard)).toEqual([]);
    // It was lost: the run went to a respawn and back (the wait, then every cart at its start).
    let run = doomed;
    const phases: string[] = [];
    for (let i = 0; i < 200; i++) {
      run = stepRun(run, { move: 0, jumpHeld: false }, LEVEL_3_4);
      if (phases.at(-1) !== run.phase) phases.push(run.phase);
    }
    expect(phases).toEqual(['respawning', 'playing']);
    expect(run.carts[0]!.phase).toBe('waiting');
  });

  it('GDD-BOS-04 3-4 a step that does not begin in play plays no rattle', () => {
    // Her in the middle of her rest, which sounds nothing of its own (a telegraph's first step would whistle).
    const quiet = she({ mode: 'rest', age: 5, x: 80, dir: 1 });
    const hoist = (from: RunState['phase'], to: RunState['phase']) => catorceSounds({ ...play(quiet, from), carts: goneCarts(149, 0) }, { ...play(quiet, to), carts: goneCarts(150, 0) }, LEVEL_3_4);
    // The same step in play, before and after: the rattle.
    expect(hoist('playing', 'playing')).toEqual([{ name: 'rattle' }]);
    // A respawn's last step ends in play, with its before respawning: the count by hand from 149 to 150 is no first step of a hoist there.
    expect(hoist('respawning', 'playing')).toEqual([]);
    // A step that ends out of play (the one that loses the life or clears the level) none.
    expect(hoist('playing', 'respawning')).toEqual([]);
    expect(hoist('playing', 'clear')).toEqual([]);
  });
});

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
    const seen = Object.fromEntries(['whistle', 'purga', 'chuff', 'idle', 'brake', 'brakeClang', 'creak', 'firebox', 'crash', 'clang', 'splinter', 'whistleFall', 'sigh', 'bell', 'rattle'].map((n) => [n, { total: total(n), first: firstOf(n) }]));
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
    // A falling cart gone in a level without her (the rails, no her): none, whatever her state in the run (phase D4b).
    const hit = breakOn({});
    expect(heard(hit)).toEqual([{ name: 'crash' }]);
    expect(heard(hit, { rails: LEVEL_3_4.rails! })).toEqual([]);
    const far = breakOn({ x: 400, dir: -1, hit: false, mode: 'rest' });
    expect(heard(far)).toEqual([{ name: 'splinter' }]);
    expect(heard(far, { rails: LEVEL_3_4.rails! })).toEqual([]);
    expect(heard(far, LEVEL_1_1)).toEqual([]);
    // And her defeat's steps in a level without her: none.
    expect(catorceSounds(play(lying(0)), play(lying(1)), LEVEL_1_1)).toEqual([]);
    expect(catorceSounds(play(lying(13)), play(lying(14)), LEVEL_1_1)).toEqual([]);
  });
});

// GDD-BOS-04, GDD-AUD-02: La Catorce's hits' and defeat's sounds (phase D4b, the main session's readings, Proposed, but for when her defeat's sounds play, which the user decided on
// 2026-12-04: "With what's drawn": the falling whistle and the sigh start together right after the freeze, as her first puff of steam rises; the bell rings when her plate first
// hits the floor, with the shed's shake). One sound for each thing drawn: the crash on the step a cart scores (its impact star is born, the hit-stop starts), a clang on a step
// a cart breaks on her and does not count (the halves are born), a splinter on a step a cart falls and breaks but not on her, then her defeat's falling whistle and sigh on the
// first step after the hit-stop (her age 1) and her bell on the step her plate first touches the floor (her age 14 at the left wall facing right).
//
// The cart fixtures are `catorceFx.test.ts`'s (the real run's first hit, her phase 1 at the left stop: the left rail's cart falls, 23 steps after it leaves its end its box is
// x 38.5 to 70.5, y 179.125 to 195.125 against hers x 48 to 112, y 192 to 224), copied here.
type Carted = Pick<RunState, 'catorce' | 'phase' | 'clock' | 'carts'>;
const withCarts = (catorce: CatorceState, carts: RunState['carts'], phase: RunState['phase'] = 'playing'): Carted => ({ catorce, phase, clock: 500, carts });
const gone = (m: number) => ({ phase: 'gone' as const, m });
const waiting = { phase: 'waiting' as const, m: 16 };
/** Her states in her third hit's defeat at the left wall facing right (x 32), from age 0 (the hit's step) to `age`. */
const lying = (age: number): CatorceState => she({ mode: 'defeated', hits: 3, x: 32, dir: 1, age, armoured: false });
/** The real run's first hit: the step from 351 to 352, and the falling cart (the left rail's) of the step before it. */
const falling = () => fight()[351]!.carts[0]!;
/** A step in which a falling cart (the real one, on rail `rail`) breaks on her at `x`, facing `dir`, from `hitsBefore` hits: scoring unless said (`hit` false), her `mode` before. */
function breakOn(o: { rail?: 0 | 1; x?: number; dir?: 1 | -1; hitsBefore?: number; hit?: boolean; mode?: CatorceMode; armoured?: boolean; ridden?: boolean }) {
  const rail = o.rail ?? 0;
  const b = she({ mode: o.mode ?? 'rest', hits: o.hitsBefore ?? 0, x: o.x ?? (rail === 0 ? 80 : 400), dir: o.dir ?? 1, armoured: o.armoured ?? false, age: 10 });
  const a: CatorceState = o.hit === false ? b : { ...b, hits: b.hits + 1, mode: b.hits + 1 >= 3 ? 'defeated' : 'hurt', age: 0 };
  const cart = { ...falling(), ...(o.ridden ? { ridden: true } : {}) };
  const carts = rail === 0 ? [cart, waiting] : [waiting, cart];
  const left = rail === 0 ? [gone(cart.m), waiting] : [waiting, gone(cart.m)];
  return { before: withCarts(b, carts), after: withCarts(a, left) };
}
const heard = (o: { before: Carted; after: Carted }, level: Parameters<typeof catorceSounds>[2] = LEVEL_3_4) => catorceSounds(o.before, o.after, level);

describe('GDD-BOS-04 La Catorce hits and defeat sounds', () => {
  it('GDD-BOS-04 3-4 a scoring cart crashes on the step it scores', () => {
    // The first hit from her rest at the left stop (hits 0 to 1): `heldCart` is the cart's touch box, the impact star is born and the hit-stop starts. The crash and nothing else.
    const hit = breakOn({});
    expect(heldCart(hit.before, hit.after, LEVEL_3_4)).not.toBeNull();
    expect(heard(hit)).toEqual([{ name: 'crash' }]);
    // The same from the right rail, facing left; and her third hit, her defeat's (hits 2 to 3): a scoring cart too, so the crash and nothing else on that step.
    const right = breakOn({ rail: 1, dir: -1 });
    expect(heldCart(right.before, right.after, LEVEL_3_4)).not.toBeNull();
    expect(heard(right)).toEqual([{ name: 'crash' }]);
    const third = breakOn({ hitsBefore: 2 });
    expect(third.after.catorce).toMatchObject({ hits: 3, mode: 'defeated', age: 0 });
    expect(heard(third)).toEqual([{ name: 'crash' }]);
    // The steps after it: the cart is gone, the burst's step (the hit-stop's first step, hurt at age 1) and the next ones give no crash.
    const hurt = hit.after.catorce!;
    expect(heard({ before: hit.after, after: withCarts({ ...hurt, age: 1 }, [gone(falling().m), waiting]) })).toEqual([]);
    expect(heard({ before: withCarts({ ...hurt, age: 1 }, [gone(falling().m), waiting]), after: withCarts({ ...hurt, age: 2 }, [gone(falling().m), waiting]) })).toEqual([]);
    // The real run's first hit: the step from 351 to 352 crashes, the burst's step (to 353) does not.
    expect(catorceSounds(fight()[351]!, fight()[352]!, LEVEL_3_4)).toEqual([{ name: 'crash' }]);
    expect(catorceSounds(fight()[352]!, fight()[353]!, LEVEL_3_4)).toEqual([]);
  });

  it('GDD-BOS-04 3-4 a cart that does not count clangs', () => {
    // Armoured (her phase's start until her slam), hurt (her 60 steps after a hit) and ridden off (the cart left its rail with Poncho in it): each breaks on her and she is not
    // hit, so its halves are born (`catorceFx.test.ts`), one clang and no crash. The two cases of her state are the ones the step before is in.
    const cases: [string, ReturnType<typeof breakOn>][] = [
      ['armoured', breakOn({ hit: false, mode: 'telegraph', armoured: true })],
      ['hurt', breakOn({ hit: false, mode: 'hurt' })],
      ['ridden', breakOn({ hit: false, ridden: true })],
      ['right rail, hurt', breakOn({ rail: 1, dir: -1, hit: false, mode: 'hurt' })],
    ];
    for (const [name, o] of cases) {
      expect(heldCart(o.before, o.after, LEVEL_3_4), name).toBeNull();
      expect(heard(o), name).toEqual([{ name: 'clang' }]);
    }
  });

  it('GDD-BOS-04 3-4 two carts on one step: the crash and the clang are both heard, and two clangs are one', () => {
    // Two rails with the left rail's geometry (the arena's own cannot have both carts over her box at once), both carts breaking on her at x 80 on one step.
    const rails = [LEVEL_3_4.rails![0]!, LEVEL_3_4.rails![0]!];
    const level = { catorce: DEF, rails };
    const b = she({ mode: 'rest', hits: 0, x: 80, dir: 1, age: 10 });
    const hit: CatorceState = { ...b, hits: 1, mode: 'hurt', age: 0 };
    const two = (ridden: readonly [boolean, boolean], a: CatorceState) => ({
      before: withCarts(b, [{ ...falling(), ...(ridden[0] ? { ridden: true } : {}) }, { ...falling(), ...(ridden[1] ? { ridden: true } : {}) }]),
      after: withCarts(a, [gone(falling().m), gone(falling().m)]),
    });
    // The first scores and the second breaks in halves: both heard, the crash first. The first ridden off: the second scores, the first halves: the same two.
    expect(heard(two([false, false], hit), level)).toEqual([{ name: 'crash' }, { name: 'clang' }]);
    expect(heard(two([true, false], hit), level)).toEqual([{ name: 'crash' }, { name: 'clang' }]);
    // Neither counts (she is not hit: both ridden off, or hurt): four halves are born and one clang is heard, once a step.
    expect(heard(two([true, true], hit), level)).toEqual([{ name: 'clang' }]);
    expect(heard(two([false, false], b), level)).toEqual([{ name: 'clang' }]);
  });

  it('GDD-BOS-04 3-4 a miss splinters', () => {
    // A cart that goes from falling to gone with no overlap with her (she is at the other end).
    const far = breakOn({ x: 400, dir: -1, hit: false, mode: 'rest' });
    expect(missed(far.before, far.after, LEVEL_3_4)).toBe(true);
    expect(heard(far)).toEqual([{ name: 'splinter' }]);
    // A shared edge: the cart's bottom exactly on her roof (192), 186 before the roll plus the step's 6: no overlap, so it breaks on a tile: a splinter. A thousandth of a px lower it
    // overlaps by that and breaks on her, which does not count: a clang and no splinter.
    const edge = breakOn({ hit: false, mode: 'rest' });
    const at = (y: number) => withCarts(edge.before.catorce!, [{ ...falling(), fall: { ...falling().fall!, y } }, waiting]);
    expect(heard({ before: at(186), after: edge.after })).toEqual([{ name: 'splinter' }]);
    expect(heard({ before: at(186.001), after: edge.after })).toEqual([{ name: 'clang' }]);
    // `missed` itself: what it needs of the level and the run (her, the rails, the carts before and after) and that the step is played on both sides; none of them, none.
    expect(missed(far.before, far.after, { rails: LEVEL_3_4.rails! })).toBe(false);
    expect(missed(far.before, far.after, { catorce: DEF })).toBe(false);
    expect(missed({ catorce: far.before.catorce, phase: 'playing' }, far.after, LEVEL_3_4)).toBe(false);
    expect(missed(far.before, { catorce: far.after.catorce, phase: 'playing' }, LEVEL_3_4)).toBe(false);
    expect(missed({ ...far.before, phase: 'respawning' }, far.after, LEVEL_3_4)).toBe(false);
    expect(missed(far.before, { ...far.after, phase: 'clear' }, LEVEL_3_4)).toBe(false);
    // A cart that was not falling before, or is not gone after, breaks on nothing: none.
    const still = withCarts(edge.before.catorce!, [{ ...falling() }, waiting]);
    const rolling = withCarts(edge.before.catorce!, [{ phase: 'rolling', m: 60 }, waiting]);
    expect(heard({ before: at(186), after: still })).toEqual([]);
    expect(heard({ before: rolling, after: edge.after })).toEqual([]);
    // A step that is not played on both sides: none (a respawn's end, the clear, the clear's restart).
    for (const [bp, ap] of [['respawning', 'playing'], ['playing', 'clear'], ['clear', 'playing']] as const) {
      expect(heard({ before: { ...far.before, phase: bp }, after: { ...far.after, phase: ap } }), `${bp} to ${ap}`).toEqual([]);
    }
    // Two misses on one step: one splinter, once a step. A miss and a clang on one step: both.
    const rails = [LEVEL_3_4.rails![0]!, LEVEL_3_4.rails![0]!];
    const level = { catorce: DEF, rails };
    const away = she({ mode: 'rest', hits: 0, x: 400, dir: -1, age: 10 });
    const twoMisses = { before: withCarts(away, [falling(), falling()]), after: withCarts(away, [gone(falling().m), gone(falling().m)]) };
    expect(heard(twoMisses, level)).toEqual([{ name: 'splinter' }]);
    // One cart on her, hurt (the left rail's geometry at x 80: a clang) and one well above her (its box y 100 before the step: no overlap, a miss), on one step: both heard.
    const here = she({ mode: 'hurt', hits: 1, x: 80, dir: 1, age: 10 });
    const mixed = { before: withCarts(here, [falling(), { ...falling(), fall: { ...falling().fall!, y: 100 } }]), after: withCarts(here, [gone(falling().m), gone(falling().m)]) };
    expect(heard(mixed, { catorce: DEF, rails })).toEqual([{ name: 'clang' }, { name: 'splinter' }]);
    // The step that defeats her: the scoring cart crashes and a second cart still falling well above her is gone with it at once (`stepRun`), no break drawn: no splinter.
    const third = she({ mode: 'rest', hits: 2, x: 80, dir: 1, age: 10 });
    const beaten: CatorceState = { ...third, hits: 3, mode: 'defeated', age: 0 };
    const defeat = { before: withCarts(third, [falling(), { ...falling(), fall: { ...falling().fall!, y: 100 } }]), after: withCarts(beaten, [gone(falling().m), gone(falling().m)]) };
    expect(missed(defeat.before, defeat.after, { catorce: DEF, rails })).toBe(false);
    expect(heard(defeat, { catorce: DEF, rails })).toEqual([{ name: 'crash' }]);
    // The same two carts on a step that does not defeat her (she is not hit, the first breaks on her in halves): the second is a miss.
    const spared = { ...defeat, after: withCarts(third, [gone(falling().m), gone(falling().m)]) };
    expect(missed(spared.before, spared.after, { catorce: DEF, rails })).toBe(true);
  });

  it('GDD-BOS-04 3-4 her defeat: the falling whistle and the sigh after the hit-stop, the bell as her plate lands', () => {
    // At the left stop facing right (x 32): the hit's step (her charge or rest to defeated at age 0, with the scoring cart) is the crash only. The hit-stop holds 12 steps, no step
    // runs; the next step makes her age 1: her steam's first puff is born (age 1: (1 - 1) % 2 is 0), the falling whistle and the sigh together. Ages 3 and 5 are later puffs: none.
    expect(heard(breakOn({ hitsBefore: 2 }))).toEqual([{ name: 'crash' }]);
    const step = (age: number) => catorceSounds(play(lying(age)), play(lying(age + 1)), LEVEL_3_4);
    expect(step(0)).toEqual([{ name: 'whistleFall' }, { name: 'sigh' }]);
    for (const age of [1, 2, 3, 4, 5, 6, 7]) expect(step(age), `to age ${age + 1}`).toEqual([]);
    // The bell: her plate first touches the floor on her 14th step after the hit (y 224.5 at age 14 against 220.5 at 13, `catorce.test.ts`): 13 to 14 and no other.
    expect(step(13)).toEqual([{ name: 'bell' }]);
    for (const age of [12, 14, 15, 16, 17, 18, 19]) expect(step(age), `to age ${age + 1}`).toEqual([]);
    // Over the whole defeat to the clear screen (ages 0 to 60): the three sounds each once.
    const all = Array.from({ length: 60 }, (_, age) => names(step(age)));
    expect(all.flat()).toEqual(['whistleFall', 'sigh', 'bell']);
    expect(all.map((n, i) => (n.length > 0 ? i + 1 : 0)).filter(Boolean)).toEqual([1, 14]);
    // The other side: facing left at the right wall (x 448) the plate lands on the same step, and at the middle too.
    for (const [x, dir] of [[448, -1], [240, -1], [240, 1], [100, -1]] as const) {
      const at = (age: number) => she({ mode: 'defeated', hits: 3, x, dir, age, armoured: false });
      expect(catorceSounds(play(at(13)), play(at(14)), LEVEL_3_4), `x ${x}`).toEqual([{ name: 'bell' }]);
      expect(catorceSounds(play(at(0)), play(at(1)), LEVEL_3_4), `x ${x}`).toEqual([{ name: 'whistleFall' }, { name: 'sigh' }]);
    }
    // Only while Poncho is in play: the step a respawn ends (before not playing, her defeat frozen) and the step that loses a life (after not playing) have none.
    expect(catorceSounds(play(lying(0), 'respawning'), play(lying(1)), LEVEL_3_4)).toEqual([]);
    expect(catorceSounds(play(lying(13), 'respawning'), play(lying(14)), LEVEL_3_4)).toEqual([]);
    expect(catorceSounds(play(lying(0)), play(lying(1), 'respawning'), LEVEL_3_4)).toEqual([]);
    expect(catorceSounds(play(lying(13)), play(lying(14), 'respawning'), LEVEL_3_4)).toEqual([]);
    // She is not defeated: her phase 2 rest's step 0 to 1 and 13 to 14 give none of them (her rest is 60 steps).
    expect(names(after(she({ mode: 'rest', hits: 1, age: 0, x: 80, dir: 1 })))).toEqual([]);
    expect(names(after(she({ mode: 'rest', hits: 1, age: 13, x: 80, dir: 1 })))).toEqual([]);
  });

  it('GDD-BOS-04 3-4 over her real fight every scoring cart crashes, and her defeat whistles, sighs and rings once', () => {
    const all = fight();
    const fx = drawn(all);
    const steps = fx.map((_, k) => k + 1);
    const heardAt = steps.map((i) => catorceSounds(all[i - 1]!, all[i]!, LEVEL_3_4));
    const count = (i: number, name: string) => heardAt[i - 1]!.filter((s) => s.name === name).length;
    const born = (i: number, kind: CatorceFx['kind']) => fx[i - 1]!.filter((p) => p.kind === kind && p.age === 0);
    for (const i of steps) {
      const at = `step ${i}`;
      // Each is born with its drawn tell, once a step: a crash with the held cart, a clang with the halves (however many), a splinter with a miss, her defeat's pair with the first puff of
      // her steam and the bell with the shake of her plate's touch.
      expect(count(i, 'crash'), `${at} crash`).toBe(heldCart(all[i - 1]!, all[i]!, LEVEL_3_4) !== null ? 1 : 0);
      expect(count(i, 'clang'), `${at} clang`).toBe(born(i, 'half').length > 0 ? 1 : 0);
      expect(count(i, 'splinter'), `${at} splinter`).toBe(missed(all[i - 1]!, all[i]!, LEVEL_3_4) ? 1 : 0);
      const first = born(i, 'steam').filter((p) => p.i === 0).length;
      expect(count(i, 'whistleFall'), `${at} whistleFall`).toBe(first);
      expect(count(i, 'sigh'), `${at} sigh`).toBe(first);
      expect(count(i, 'bell'), `${at} bell`).toBe(shakeStarts(all[i - 1]!, all[i]!, LEVEL_3_4) === SHAKE.catorceDefeat ? 1 : 0);
    }
    const total = (name: string) => steps.reduce((n, i) => n + count(i, name), 0);
    const where = (name: string) => steps.filter((i) => count(i, name) > 0);
    // Measured over the bot's fight (1367 steps; hits on 352, 877 and 1307; she is defeated on 1307, her steam's first puff on 1308 and her plate's first touch on 1321).
    expect(where('crash')).toEqual([352, 877, 1307]);
    expect(where('whistleFall')).toEqual([1308]);
    expect(where('sigh')).toEqual([1308]);
    expect(where('bell')).toEqual([1321]);
    expect(where('rattle')).toEqual([479, 1004]);
    expect({ clang: where('clang'), splinter: where('splinter') }).toEqual(MEASURED_HITS);
    expect([total('crash'), total('whistleFall'), total('sigh'), total('bell')]).toEqual([3, 1, 1, 1]);
  });

  it('GDD-BOS-04 3-4 every cart that misses her breaks on a tile', () => {
    // 3-4's data: no spikes (`breakCarts` also ends a cart on a spike's hurting part), and the rows under the floor's top (rows 15 and 16, to the level's bottom at 272) solid across
    // every column of the room. Row 14, the floor's top, is solid but for the two springs' cells (columns 12 and 17), which a cart 2 tiles wide never falls through: it meets the
    // tile beside the cell, and a cart falling at most 6 px a step (360 px/s) reaches row 15 (y 240) with its 16 px height whatever it does. So every cart that misses her ends on a tile.
    const { world } = LEVEL_3_4;
    expect(LEVEL_3_4.spikes).toEqual([]);
    expect(world.height).toBe(17);
    for (let tx = 0; tx < world.width; tx++) for (const ty of [15, 16]) expect(world.solidTile(tx, ty), `column ${tx} row ${ty}`).toBe(true);
    expect(Array.from({ length: world.width }, (_, tx) => tx).filter((tx) => !world.solidTile(tx, 14))).toEqual([12, 17]);
    // The real run: from the level's start (she telegraphs at the right stop, then charges left: x 360 on step 60) a cart set rolling at m 16 leaves its broken end on step 32 and breaks
    // 28 steps later, on step 60, nowhere near her (her box is x 328 to 392 there, the carts' boxes at the walls' side of the broken ends): a miss, a splinter and no clang or crash.
    // It breaks on the floor's top row (its bottom just past 224, within a step's 6 px of it), beside the walls, 80 px or more from the springs' cells (x 192 to 208 and 272 to 288).
    for (const rail of [0, 1] as const) {
      let run: RunState = { ...base(), carts: base().carts.map((c, i) => (i === rail ? { phase: 'rolling' as const, m: 16 } : c)), invulnerable: 1e9 };
      const seen: { step: number; sounds: string[]; box: ReturnType<typeof fallingBox> }[] = [];
      for (let i = 1; i <= 120; i++) {
        const before = run;
        run = stepRun(before, { move: 0, jumpHeld: false }, LEVEL_3_4);
        if (before.carts[rail]!.phase === 'falling' && run.carts[rail]!.phase === 'gone') {
          seen.push({ step: i, sounds: names(catorceSounds(before, run, LEVEL_3_4)), box: fallingBox(LEVEL_3_4.rails![rail]!, rollCarts(LEVEL_3_4.rails!, before.carts)[rail]!) });
        }
      }
      expect(seen.map(({ step, sounds }) => ({ step, sounds })), `rail ${rail}`).toEqual([{ step: 60, sounds: ['splinter'] }]);
      const box = seen[0]!.box!;
      expect(box.y + box.h, `rail ${rail} bottom`).toBeGreaterThan(224);
      expect(box.y + box.h, `rail ${rail} bottom`).toBeLessThanOrEqual(230);
      expect(rail === 0 ? box.x + box.w <= 112 : box.x >= 368, `rail ${rail} beside its wall`).toBe(true);
    }
  });
});

/** Measured over the bot's fight (`level3-4.bot.test.ts`, 1367 steps): the steps a clang and a splinter are heard on (the bot's carts all score: none of either). */
const MEASURED_HITS = { clang: [] as number[], splinter: [] as number[] };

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
  // Her hits' and defeat's (phase D4b).
  crash: { total: 3, first: 352 },
  clang: { total: 0, first: undefined },
  splinter: { total: 0, first: undefined },
  whistleFall: { total: 1, first: 1308 },
  sigh: { total: 1, first: 1308 },
  bell: { total: 1, first: 1321 },
  // The hoist's chain rattle (phase H2): on the first step of each of rail 0's two hoists (479 to 508 and 1004 to 1033).
  rattle: { total: 2, first: 479 },
};
