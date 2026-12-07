import { describe, expect, it } from 'vitest';
import { CATORCE_FX } from '../config/tuning';
import { runBot } from '../levels/bots';
import { base, fightTasks } from '../levels/level3-4.drive';
import { LEVEL_3_4 } from '../levels/level3-4';
import { LEVEL_1_1 } from '../levels/level1-1';
import { catorceStart, moveCatorce, type CatorceMode, type CatorceState } from '../sim/catorce';
import { freshCrumbles } from '../sim/crumble';
import { spawn } from '../sim/movement';
import type { RunState } from '../sim/run';
import { catorceFxLook, catorceTells, dropSleeperLooks, heldCart, shedFloorLooks, steamBorn, stepCatorceFx, stepCatorceStops, stopLooks, stopsFresh, studsBox, type CatorceFx, type CatorceStops } from './catorceFx';
import { CATORCE_FX_LOOKS } from './catorceLooks';

// GDD-BOS-04: La Catorce's tells, drawn only (the simulation reads none of them): la purga along the floor ahead of her in her telegraph, her rock
// back, the sparks under her wheels, the studs' white, a smoke ring every 0.5 s at rest, a puff on every chuff, her slam's brake sparks and floor
// dust. The expected numbers are the GDD's and the plan's, worked out here: she is 64 x 32 on the floor (y 192 to 224), her wheels are at 15, 27.5 and
// 40 px from her box's left facing right, her stack's top 18 px ahead of her middle (measured on the drawing, `scripts/art/catorce-fx.test.mjs`) and
// at her box's top; her speeds are 80, 110 and 150 px/s, a step 1/60 s, a chuff one turn of her wheels, 8 pi px.
const DEF = LEVEL_3_4.catorce!;
const STACK_AHEAD = 18;
const CHUFF = 8 * Math.PI;
/** She at middle `x` facing `dir` in `mode` at `age`, her phase's `hits` taken, not armoured unless said. */
const she = (o: Partial<CatorceState> & { mode: CatorceMode }): CatorceState => ({ ...catorceStart(DEF, 0), x: 400, dir: -1, armoured: false, ...o });
/** The run's parts `stepCatorceFx` reads. */
const play = (catorce: CatorceState, phase: RunState['phase'] = 'playing'): Pick<RunState, 'catorce' | 'phase'> => ({ catorce, phase });
/** The effects after each step from `states[i - 1]` to `states[i]`, from none. */
function drive(states: readonly CatorceState[], from: readonly CatorceFx[] = []): CatorceFx[][] {
  const out: CatorceFx[][] = [];
  let fx = from;
  for (let i = 1; i < states.length; i++) {
    fx = stepCatorceFx(fx, play(states[i - 1]!), play(states[i]!), LEVEL_3_4);
    out.push([...fx]);
  }
  return out;
}
/** The effects of `kind` born on each step (their age is 0), with the step's index in `states` less one. */
const births = (out: CatorceFx[][], kind: CatorceFx['kind']): { step: number; fx: CatorceFx }[] => out.flatMap((fx, step) => fx.filter((p) => p.kind === kind && p.age === 0).map((p) => ({ step, fx: p })));
/** Her states from `from`, `n` steps of her pattern with Poncho away on home. */
function pattern(from: CatorceState, n: number): CatorceState[] {
  const out = [from];
  const player = spawn(240, 160);
  for (let i = 0; i < n; i++) out.push(moveCatorce(DEF, out[i]!, player).catorce);
  return out;
}

// GDD-BOS-04's floor and phase 3's turn (the plan's readings, Proposed). Her phase 3 starts at x 80 after a hit (hurt keeps her x), running right, towards the
// farther stop (|80 - 32| = 48 against |80 - 448| = 368).
const hurt3 = (x: number): CatorceState => she({ mode: 'hurt', hits: 2, x, age: 59, dir: 1, armoured: false });
/** The states from the step her hurt at `x` ends (phase 3's telegraph, age 0), then `n - 1` steps of her pattern. */
const phase3 = (x: number, n: number): CatorceState[] => pattern(hurt3(x), n).slice(1);
/** The stops and the shake after each step from `states[i - 1]` to `states[i]`, from `stops`, her states as the run's. */
function stopsWalk(states: readonly CatorceState[], stops: CatorceStops = stopsFresh) {
  const out: { stops: CatorceStops; shake: ReturnType<typeof stepCatorceStops>['shake'] }[] = [];
  for (let i = 1; i < states.length; i++) {
    const r = stepCatorceStops(out.at(-1)?.stops ?? stops, { catorce: states[i]! }, DEF);
    out.push(r);
  }
  return out;
}

describe('GDD-BOS-04 La Catorce tells', () => {
  it('GDD-BOS-04 la purga: her front edge, 48 out, y 212 to 224, every telegraph step', () => {
    const start = catorceStart(DEF, 0);
    expect([start.x, start.dir]).toEqual([400, -1]);
    for (const age of [0, 29]) {
      expect(catorceTells(DEF, { ...start, age }).purga, `age ${age}`).toEqual({ box: { x0: 320, x1: 368, y0: 212, y1: 224 }, frame: age === 0 ? 0 : 1, flip: true });
    }
    const right = { ...start, x: 80, dir: 1 as const };
    for (const age of [0, 29]) expect(catorceTells(DEF, { ...right, age }).purga!.box, `right age ${age}`).toEqual({ x0: 112, x1: 160, y0: 212, y1: 224 });
    expect(catorceTells(DEF, right).purga!.flip).toBe(false);
    // Phase 3's two walls: inside the screen.
    expect(catorceTells(DEF, { ...start, hits: 2, x: 32, dir: 1, age: 7 }).purga!.box).toEqual({ x0: 64, x1: 112, y0: 212, y1: 224 });
    expect(catorceTells(DEF, { ...start, hits: 2, x: 448, dir: -1, age: 7 }).purga!.box).toEqual({ x0: 368, x1: 416, y0: 212, y1: 224 });
    for (const mode of ['rest', 'charge', 'hurt', 'defeated'] as const) expect(catorceTells(DEF, she({ mode })).purga, mode).toBeNull();
    // A frame every 4 steps, three frames: 0, 0, 0, 0, 1 at ages 0 to 4, and 0 again at age 12.
    const frames = [0, 1, 2, 3, 4, 8, 11, 12, 29].map((age) => catorceTells(DEF, { ...start, age }).purga!.frame);
    expect(frames).toEqual([0, 0, 0, 0, 1, 2, 2, 0, 1]);
  });

  it('GDD-BOS-04 she rocks back 1 px for the telegraph\'s first 4 steps', () => {
    const start = catorceStart(DEF, 0);
    const rock = (c: CatorceState) => catorceTells(DEF, c).rock;
    // The start (dir -1): back is to the right, +1.
    expect([0, 1, 2, 3, 4, 5, 29].map((age) => rock({ ...start, age }))).toEqual([1, 1, 1, 1, 0, 0, 0]);
    // dir 1: back is to the left, -1.
    expect([0, 3, 4].map((age) => rock({ ...start, dir: 1, age }))).toEqual([-1, -1, 0]);
    // Phase 3 after a slam (not armoured, no rest): her squash shows there, she does not rock.
    for (const age of [0, 1, 2, 3, 4]) expect(rock({ ...start, hits: 2, armoured: false, x: 32, dir: 1, age }), `slam age ${age}`).toBe(0);
    // Phase 3's armoured first telegraph: no squash before it, she rocks.
    expect(rock({ ...start, hits: 2, armoured: true, x: 32, dir: 1, age: 0 })).toBe(-1);
    // Phases 1 and 2 telegraph after a rest: she rocks, not armoured.
    expect(rock(she({ mode: 'telegraph', hits: 1, dir: 1, age: 2 }))).toBe(-1);
    for (const mode of ['rest', 'charge', 'hurt', 'defeated'] as const) expect(rock(she({ mode, age: 1 })), mode).toBe(0);
  });

  it('GDD-BOS-04 sparks under her wheels while they spin and run', () => {
    const start = catorceStart(DEF, 0);
    // x 400, dir -1: her box from 368; the wheels 49, 36.5 and 24 in (mirrored), the sparks 4 px behind each (to the right), on the floor.
    expect(catorceTells(DEF, start).sparks.map((s) => [s.x, s.y])).toEqual([[421, 224], [408.5, 224], [396, 224]]);
    expect(catorceTells(DEF, { ...start, age: 7 }).sparks.map((s) => s.flip)).toEqual([true, true, true]);
    // dir 1 at x 80: her box from 48, the wheels 15, 27.5 and 40 in, the sparks 4 px behind (to the left).
    const right = { ...start, x: 80, dir: 1 as const };
    expect(catorceTells(DEF, right).sparks.map((s) => [s.x, s.y, s.flip])).toEqual([[59, 224, false], [71.5, 224, false], [84, 224, false]]);
    // Telegraph and charge alike; a frame every 2 steps, two frames.
    for (const mode of ['telegraph', 'charge'] as const) {
      expect([0, 1, 2, 3, 4, 5].map((age) => catorceTells(DEF, she({ mode, age })).sparks[0]!.frame), mode).toEqual([0, 0, 1, 1, 0, 0]);
      expect(catorceTells(DEF, she({ mode })).sparks, mode).toHaveLength(3);
    }
    for (const mode of ['rest', 'hurt', 'defeated'] as const) expect(catorceTells(DEF, she({ mode })).sparks, mode).toEqual([]);
  });

  it('GDD-BOS-04 her studs show white while her armour holds', () => {
    const studs = (c: CatorceState) => catorceTells(DEF, c).studs;
    const start = catorceStart(DEF, 0);
    // Only while armoured.
    expect(studs({ ...start, age: 9 })).not.toBeNull();
    expect(studs({ ...start, age: 9, armoured: false })).toBeNull();
    expect(studs(she({ mode: 'charge' }))).toBeNull();
    // The telegraph's spin frames are plain: the studs move with her rock only, 1 px back (dir -1: to the right) for 4 steps.
    expect([0, 3, 4, 20].map((age) => studs({ ...start, age }))).toEqual([{ dx: 1, dy: 0 }, { dx: 1, dy: 0 }, { dx: 0, dy: 0 }, { dx: 0, dy: 0 }]);
    expect(studs({ ...start, dir: 1, x: 80, age: 0 })).toEqual({ dx: -1, dy: 0 });
    // Her charge frames bob half a px down on an odd quarter turn of her wheels (the turn is floor(x / 2 pi), backwards for the left: odd is odd).
    expect(studs(she({ mode: 'charge', armoured: true, x: 400, dir: -1, age: 40 }))).toEqual({ dx: 0, dy: 0.5 });
    expect(studs(she({ mode: 'charge', armoured: true, x: 393, dir: -1, age: 40 }))).toEqual({ dx: 0, dy: 0 });
    expect(studs(she({ mode: 'charge', armoured: true, x: 87, dir: 1, age: 40 }))).toEqual({ dx: 0, dy: 0.5 });
    expect(studs(she({ mode: 'charge', armoured: true, x: 80, dir: 1, age: 40 }))).toEqual({ dx: 0, dy: 0 });
    // The phase 3 armoured first telegraph: studs with her rock.
    expect(studs({ ...start, hits: 2, x: 32, dir: 1, age: 1 })).toEqual({ dx: -1, dy: 0 });
  });

  it('GDD-BOS-04 the studs overlay box', () => {
    const start = catorceStart(DEF, 0);
    // The start (x 400, dir -1, her box 368 to 432, y 192 to 224, telegraph age 0, rocked 1 px back to the right): mirrored in from her right, x1
    // 432 - 30 - 7 + 1 = 396, 7 x 4 game px, 3 down from her top.
    expect(studsBox(DEF, start)).toEqual({ x0: 396, x1: 403, y0: 195, y1: 199 });
    // Age 4: no rock.
    expect(studsBox(DEF, { ...start, age: 4 })).toEqual({ x0: 395, x1: 402, y0: 195, y1: 199 });
    // Facing right (x 80, her box 48 to 112), rocked 1 px back to the left: 48 + 30 - 1 = 77.
    expect(studsBox(DEF, { ...start, x: 80, dir: 1, age: 0 })).toEqual({ x0: 77, x1: 84, y0: 195, y1: 199 });
    expect(studsBox(DEF, { ...start, x: 80, dir: 1, age: 4 })).toEqual({ x0: 78, x1: 85, y0: 195, y1: 199 });
    // A charge frame with an odd quarter turn bobs half a px down.
    expect(studsBox(DEF, she({ mode: 'charge', armoured: true, x: 400, dir: -1, age: 40 }))).toEqual({ x0: 395, x1: 402, y0: 195.5, y1: 199.5 });
    // Not armoured: none.
    expect(studsBox(DEF, { ...start, armoured: false })).toBeNull();
  });

  it('GDD-BOS-04 a smoke ring every 0.5 s at rest', () => {
    // Phase 1: she slams at the left stop (x 80, dir turned to 1), rests ages 0 to 179, then her telegraph.
    const rest1 = (age: number): CatorceState => she({ mode: 'rest', hits: 0, x: 80, dir: 1, age });
    const states = [she({ mode: 'charge', hits: 0, x: 81.3333, dir: -1, age: 59 }), ...Array.from({ length: 180 }, (_, age) => rest1(age)), she({ mode: 'telegraph', hits: 0, x: 80, dir: 1, age: 0 })];
    const rings = births(drive(states), 'ring');
    // Her slam is step 0; step i then is rest age i - 1... step 0 is age 0.
    expect(rings.map((r) => r.step)).toEqual([30, 60, 90, 120, 150]);
    for (const r of rings) expect(r.fx).toEqual({ kind: 'ring', x: 80 + STACK_AHEAD, y: 192, vx: 0, vy: -15, age: 0, dir: 1, i: 0 });
    // Phase 2: ages 0 to 59, one ring at 30.
    const rest2 = (age: number): CatorceState => she({ mode: 'rest', hits: 1, x: 400, dir: -1, age });
    const two = [she({ mode: 'charge', hits: 1, x: 401, dir: 1, age: 99 }), ...Array.from({ length: 60 }, (_, age) => rest2(age)), she({ mode: 'telegraph', hits: 1, x: 400, dir: -1, age: 0 })];
    const ring2 = births(drive(two), 'ring');
    expect(ring2.map((r) => r.step)).toEqual([30]);
    expect(ring2[0]!.fx).toMatchObject({ x: 400 - STACK_AHEAD, y: 192, dir: -1 });
    // A ring rises 15 px a second for its life of 60 steps (a second): at 60 it is 15 px up, and it is gone on the step it reaches 60.
    const born = ring2[0]!.fx;
    expect(catorceFxLook({ ...born, age: 60 })).toMatchObject({ x: born.x, y: born.y - 15 });
    const lived = (age: number) => stepCatorceFx([{ ...born, age: age - 1 }], play(rest2(0)), play(rest2(1)), LEVEL_3_4).some((p) => p.kind === 'ring' && p.age === age);
    expect(lived(59)).toBe(true);
    expect(lived(60)).toBe(false);
    // Only at rest: over her whole pattern from phase 2's start (telegraph, charge, slam, rest, ...) a ring is born only in a step into a rest age.
    const walk = pattern(catorceStart(DEF, 1), 500);
    const walked = births(drive(walk), 'ring');
    expect(walked.length).toBeGreaterThan(1);
    for (const r of walked) expect([walk[r.step + 1]!.mode, walk[r.step + 1]!.age % 30], `step ${r.step}`).toEqual(['rest', 0]);
    // A frame every 20 steps, three frames.
    expect([0, 19, 20, 39, 40, 59, 60].map((age) => catorceFxLook({ ...born, age }).look)).toEqual(['ring0', 'ring0', 'ring1', 'ring1', 'ring2', 'ring2', 'ring2']);
    expect(catorceFxLook({ ...born, age: 0 })).toEqual({ look: 'ring0', x: born.x, y: 192, flip: false });
  });

  it('GDD-BOS-04 a chuff on every wheel turn, its tempo in step with her speed', () => {
    // Phase 1: the floor-free bot's first charge from 400 to 80, Poncho waiting on home (`level3-4.drive.ts`).
    const bot = runBot(fightTasks(), base(), LEVEL_3_4, 4000);
    const states = [base(), ...bot.states].map((r) => r.catorce!);
    const speeds = [80, 110, 150];
    /** The puffs of her first charge in `all` (a run of her states), checked against her run's distance. */
    function check(all: readonly CatorceState[], phase: 0 | 1 | 2, gaps: number[]) {
      const first = all.findIndex((c) => c.mode === 'charge');
      const end = all.findIndex((c, i) => i > first && c.mode !== 'charge');
      expect(first, 'a charge').toBeGreaterThan(0);
      // From the step into the charge: her phase 3 telegraph chuffs too (its own test), the charge's count is the charge's alone.
      const run = all.slice(first - 1, end + 1);
      const puffs = births(drive(run), 'puff');
      const last = all[end - 1]!;
      expect(last.mode).toBe('charge');
      // One puff per turn of her wheels: the distance after charge age n is n * speed / 60.
      const dist = (n: number) => (n * speeds[phase]!) / 60;
      expect(puffs.length, `phase ${phase + 1} count`).toBe(Math.floor(dist(last.age) / CHUFF));
      expect(puffs.length).toBeGreaterThan(5);
      // None on the step into her charge or the step she stops; each born at her stack's top in the state it was born in.
      for (const p of puffs) {
        const c = run[p.step + 1]!;
        expect(c.mode, `step ${p.step}`).toBe('charge');
        expect(run[p.step]!.mode).toBe('charge');
        expect(p.fx, `step ${p.step}`).toEqual({ kind: 'puff', x: c.x + c.dir * STACK_AHEAD, y: 192, vx: 0, vy: -30, age: 0, dir: c.dir, i: 0 });
      }
      const spans = puffs.slice(1).map((p, i) => p.step - puffs[i]!.step);
      for (const g of spans) expect(gaps, `phase ${phase + 1} gap ${g}`).toContain(g);
    }
    check(states, 0, [18, 19]);
    // Phases 2 and 3 from their starts: 110 and 150 px/s.
    check(pattern(catorceStart(DEF, 1), 400), 1, [13, 14]);
    check(pattern(catorceStart(DEF, 2), 400), 2, [10, 11]);
  });

  it('GDD-BOS-04 the trail fades in 0.5 s', () => {
    // A puff of the first charge: it lives 30 steps (ages 0 to 29), never moves across, and has three frames of 10 steps.
    const all = pattern(catorceStart(DEF, 0), 200);
    const out = drive(all);
    const first = births(out, 'puff')[0]!;
    const track = out.slice(first.step).map((fx) => fx.find((p) => p.kind === 'puff' && p.x === first.fx.x && p.y === first.fx.y));
    expect(track.slice(0, 30).every((p) => p !== undefined)).toBe(true);
    expect(track.slice(0, 30).map((p) => p!.age)).toEqual(Array.from({ length: 30 }, (_, i) => i));
    expect(track[30]).toBeUndefined();
    // Where it left her stack: vx 0, so its x never changes however she runs on.
    expect(track.slice(0, 30).every((p) => p!.vx === 0 && p!.x === first.fx.x)).toBe(true);
    const at = (age: number) => catorceFxLook({ ...first.fx, age });
    expect([0, 9, 10, 19, 20, 29].map((age) => at(age).look)).toEqual(['puff0', 'puff0', 'puff1', 'puff1', 'puff2', 'puff2']);
    expect([0, 10, 29].map((age) => at(age).x)).toEqual([first.fx.x, first.fx.x, first.fx.x]);
    // It rises slowly: 30 px a second.
    expect(at(30).y).toBe(first.fx.y - 15);
    expect(at(0)).toEqual({ look: 'puff0', x: first.fx.x, y: first.fx.y, flip: false });
  });

  it('GDD-BOS-04 her slam throws brake sparks ahead and floor dust either side', () => {
    // Phase 1's first slam in the bot's fight: the charge left ends at the stop x 80 and the burst is born on that step.
    const bot = runBot(fightTasks(), base(), LEVEL_3_4, 4000);
    const states = [base(), ...bot.states].map((r) => r.catorce!);
    const slam = states.findIndex((c, i) => i > 0 && states[i - 1]!.mode === 'charge' && c.mode === 'rest');
    expect(states[slam]!.x).toBe(80);
    const out = drive(states.slice(slam - 3, slam + 30));
    const burst = out[2]!.filter((p) => p.age === 0);
    const brake = burst.filter((p) => p.kind === 'brake');
    const dust = burst.filter((p) => p.kind === 'dust');
    expect(burst).toHaveLength(12);
    // The front wheel (the way she ran, left) 8 px from her middle on the floor; the ten sparks fly the way she ran: 45 to 165 px/s across, 60 to 180 up.
    expect(brake.map((p) => [p.x, p.y, p.vx, p.vy, p.dir, p.i])).toEqual([
      [72, 224, -60, -150, -1, 0], [72, 224, -90, -120, -1, 1], [72, 224, -120, -90, -1, 2], [72, 224, -150, -60, -1, 3], [72, 224, -75, -135, -1, 4], [72, 224, -135, -105, -1, 5],
      [72, 224, -45, -180, -1, 6], [72, 224, -165, -75, -1, 7], [72, 224, -105, -165, -1, 8], [72, 224, -130, -95, -1, 9],
    ]);
    // Dust either side of her box, 6 px out: 80 - 32 - 6 and 80 + 32 + 6.
    expect(dust.map((p) => [p.x, p.y, p.dir, p.i])).toEqual([[42, 224, -1, 0], [118, 224, 1, 1]]);
    // Nothing else is born on the steps around it.
    expect(out.slice(0, 2).flat()).toEqual(out.slice(0, 2).flat().filter((p) => p.kind === 'puff'));
    // A hit in the charge (hurt) is no slam.
    const hit = stepCatorceFx([], play(she({ mode: 'charge', x: 81, dir: -1, age: 100 })), play(she({ mode: 'hurt', x: 81, dir: -1, hits: 1, age: 0 })), LEVEL_3_4);
    expect(hit.filter((p) => p.kind === 'brake' || p.kind === 'dust')).toEqual([]);
    const defeat = stepCatorceFx([], play(she({ mode: 'charge', x: 81, dir: -1, age: 100 })), play(she({ mode: 'defeated', x: 81, dir: -1, hits: 3, age: 0 })), LEVEL_3_4);
    expect(defeat.filter((p) => p.kind === 'brake' || p.kind === 'dust')).toEqual([]);
    // Phase 3's slam arrives in a telegraph: at the right wall x 448 the front wheel is 8 px to the right (the way she ran).
    const wall = stepCatorceFx([], play(she({ mode: 'charge', hits: 2, x: 446, dir: 1, age: 150 })), play(she({ mode: 'telegraph', hits: 2, x: 448, dir: -1, age: 0 })), LEVEL_3_4);
    expect(wall.filter((p) => p.kind === 'brake').map((p) => [p.x, p.dir])).toEqual(Array.from({ length: 10 }, () => [456, 1]));
    // At the left wall (x 32, running left) the dust on the wall's side would be at 32 - 38 = -6: never born either.
    const left = stepCatorceFx([], play(she({ mode: 'charge', hits: 2, x: 34, dir: -1, age: 150 })), play(she({ mode: 'telegraph', hits: 2, x: 32, dir: 1, age: 0 })), LEVEL_3_4);
    expect(left.filter((p) => p.kind === 'dust').map((p) => p.x)).toEqual([70]);
    // The shed's walls stop them: the dust on the wall's side (x 486) is never born.
    expect(wall.filter((p) => p.kind === 'dust').map((p) => p.x)).toEqual([410]);
    // And a brake spark ends at the wall: spark 5 (135 px/s across from x 456) is at 478.5 on its 10th step and past 480 on its 11th, before it
    // falls back to the floor (2 * 105 / 900 s, 14 steps).
    let fx5: readonly CatorceFx[] = wall;
    const idle = play(she({ mode: 'telegraph', hits: 2, x: 448, dir: -1, age: 1 }));
    for (let n = 1; n <= 10; n++) fx5 = stepCatorceFx(fx5, idle, idle, LEVEL_3_4);
    expect(fx5.some((p) => p.kind === 'brake' && p.i === 5)).toBe(true);
    fx5 = stepCatorceFx(fx5, idle, idle, LEVEL_3_4);
    expect(fx5.some((p) => p.kind === 'brake' && p.i === 5)).toBe(false);
    // A brake spark falls back to the floor: gone the step its y reaches 224, or at age 24 (the life). i 3 (60 px/s up, 900 down) is back at 8 steps (0.133 s); i 0 at 20.
    const ages = (i: number) => out.slice(2).findIndex((fx) => !fx.some((p) => p.kind === 'brake' && p.i === i));
    expect(ages(3)).toBe(8);
    expect(ages(5)).toBe(14);
    expect(ages(0)).toBe(20);
    // The highest throw, i 6 (180 px/s up): back at 2 * 180 / 900 s, 24 steps.
    expect(ages(6)).toBe(24);
    expect(out.slice(2 + 24).flat().filter((p) => p.kind === 'brake')).toEqual([]);
    // The step a respawn ends (she was frozen in her charge, and is put back to her phase's telegraph) is no slam: no burst.
    expect(stepCatorceFx([], play(she({ mode: 'charge', hits: 1, x: 300, dir: 1, age: 50 }), 'respawning'), play(catorceStart(DEF, 1)), LEVEL_3_4)).toEqual([]);
    // The spark's path: up and out, then down under gravity; at age 8 the third is at the floor.
    const fall = (i: number, age: number) => catorceFxLook({ ...brake[i]!, age });
    expect(fall(3, 0)).toMatchObject({ x: 72, y: 224, flip: true });
    expect(fall(3, 6).y).toBeCloseTo(224 - 6 + 900 * (6 / 60) ** 2 / 2, 9);
    expect(fall(3, 6).x).toBeCloseTo(72 - 15, 9);
    expect(fall(3, 8).y).toBe(224);
    expect([fall(3, 9).look, fall(3, 10).look]).toEqual(['brake0', 'brake1']);
    expect(catorceFxLook({ ...brake[3]!, dir: 1, age: 0 }).flip).toBe(false);
    // The dust: 6 px out at once, drifting outwards half a px a step, on the floor, a frame every 8 steps.
    const d = (age: number) => catorceFxLook({ ...dust[0]!, age });
    expect(d(0)).toEqual({ look: 'dust0', x: 42, y: 224, flip: true });
    expect(d(10)).toEqual({ look: 'dust1', x: 37, y: 224, flip: true });
    expect([7, 8, 15, 16, 23].map((age) => d(age).look)).toEqual(['dust0', 'dust1', 'dust1', 'dust2', 'dust2']);
    expect(catorceFxLook({ ...dust[1]!, age: 10 })).toEqual({ look: 'dust1', x: 123, y: 224, flip: false });
    // The dust lives 24 steps (ages 0 to 23).
    const dustAges = (age: number) => out.slice(2).some((fx) => fx.some((p) => p.kind === 'dust' && p.i === 0 && p.age === age));
    expect([dustAges(23), dustAges(24)]).toEqual([true, false]);
  });

  it('GDD-BOS-04 a lost life clears her effects', () => {
    const fx: CatorceFx[] = [
      { kind: 'ring', x: 98, y: 192, vx: 0, vy: -15, age: 5, dir: 1, i: 0 },
      { kind: 'puff', x: 98, y: 192, vx: 0, vy: -30, age: 5, dir: 1, i: 0 },
      { kind: 'brake', x: 72, y: 224, vx: -60, vy: -150, age: 2, dir: -1, i: 0 },
      { kind: 'dust', x: 44, y: 224, vx: 0, vy: 0, age: 2, dir: -1, i: 0 },
      { kind: 'shoe', x: 63, y: 224, vx: 0, vy: 0, age: 40, dir: 1, i: 0 },
      { kind: 'mote', x: 420, y: 45, vx: -4, vy: 40, age: 40, dir: 1, i: 0 },
      { kind: 'grit', x: 243, y: 176, vx: 0, vy: 120, age: 3, dir: 1, i: 0 },
    ];
    const c = she({ mode: 'rest', x: 80, dir: 1, age: 10 });
    expect(stepCatorceFx(fx, play(c), play(c, 'playing'), LEVEL_3_4)).toHaveLength(7);
    expect(stepCatorceFx(fx, play(c), play(c, 'respawning'), LEVEL_3_4)).toEqual([]);
    // A level with no Catorce has none either.
    expect(stepCatorceFx(fx, { catorce: null, phase: 'playing' }, { catorce: null, phase: 'playing' }, LEVEL_1_1)).toEqual([]);
  });

  it('GDD-BOS-04 her chuffing never stops in phase 3, even through her telegraph', () => {
    // 150 px/s is 2.5 px a step and a chuff 8 pi = 25.133 px: floor(age * 2.5 / 25.133) is 0 at age 10 (25.0), 1 at 11 (27.5), 2 at 21 (52.5) and still 2 at 29 (72.5):
    // a puff at ages 11 and 21.
    // The pattern goes on a step past the telegraph's age 29 into her charge's age 0, which is no chuff either.
    const telegraph = pattern(catorceStart(DEF, 2), 30);
    expect(telegraph.slice(-2).map((c) => [c.mode, c.age])).toEqual([['telegraph', 29], ['charge', 0]]);
    const puffs = births(drive(telegraph), 'puff');
    expect(puffs.map((p) => [telegraph[p.step + 1]!.mode, telegraph[p.step + 1]!.age])).toEqual([['telegraph', 11], ['telegraph', 21]]);
    // Nor is the step of her slam, a charge into her telegraph's age 0.
    const slam = stepCatorceFx([], play(she({ mode: 'charge', hits: 2, x: 446, dir: 1, age: 150 })), play(she({ mode: 'telegraph', hits: 2, x: 448, dir: -1, age: 0 })), LEVEL_3_4);
    expect(slam.filter((p) => p.kind === 'puff')).toEqual([]);
    // At her stack's top, in the state it was born in, rising as a charge's puff does.
    for (const p of puffs) expect(p.fx).toEqual({ kind: 'puff', x: 448 - STACK_AHEAD, y: 192, vx: 0, vy: -30, age: 0, dir: -1, i: 0 });
    // Phases 1 and 2 have no puffs in their telegraphs, as before.
    for (const hits of [0, 1]) expect(births(drive(pattern(catorceStart(DEF, hits), 30)), 'puff'), `phase ${hits + 1}`).toEqual([]);
  });

  it('GDD-BOS-04 phase 3 first charge breaks the wheel stop ahead of her, with a 2 px shake', () => {
    // From x 80 she runs right (dir 1): her box's front edge x + 32 passes the right stop's 432 once x is above 400. She runs 2.5 px a step from 80, so x is exactly
    // 400 (touching the stop, no overlap) after 128 steps of her charge and 402.5 after 129: the stop breaks on that step. Then she slams at 448, turns, and on her
    // way back her rear box edge x - 32 passes the left stop's 48 once x is below 80: 448 - 2.5 * 148 = 78.
    const states = phase3(80, 800);
    expect(states[0]).toMatchObject({ mode: 'telegraph', hits: 2, x: 80, dir: 1, age: 0 });
    const out = stopsWalk(states);
    const first = states.findIndex((c) => c.mode === 'charge' && c.x === 402.5);
    expect([states[first]!.age, states[first - 1]!.x]).toEqual([129, 400]);
    // Every step but two keeps its stops and has no shake; the two are the stops breaking, the right one then the left.
    const SHAKE_2PX = { px: 2, steps: 10, dying: false };
    const shaken = out.flatMap((r, i) => (r.shake ? [{ step: i + 1, stops: r.stops, shake: r.shake }] : []));
    expect(shaken).toHaveLength(2);
    expect(shaken[0]).toEqual({ step: first, stops: [false, true], shake: SHAKE_2PX });
    const second = states.findIndex((c, i) => i > first && c.mode === 'charge' && c.dir === -1 && c.x === 78);
    expect([states[second]!.age, states[second - 1]!.x]).toEqual([148, 80.5]);
    expect(shaken[1]).toEqual({ step: second, stops: [true, true], shake: SHAKE_2PX });
    // Whole until the first, and the stops it sets are kept to the end of the leg and beyond.
    expect(out.slice(0, first - 1).every((r) => !r.stops[0] && !r.stops[1])).toBe(true);
    expect(out.slice(first - 1, second - 1).every((r) => !r.stops[0] && r.stops[1])).toBe(true);
    expect(out.slice(second - 1).every((r) => r.stops[0] && r.stops[1])).toBe(true);
  });

  it('GDD-BOS-04 the broken stops stay broken after a lost life, and a restart in phase 3 breaks the right stop with no shake', () => {
    const restart = { catorce: catorceStart(DEF, 2) };
    // Both broken: a restart (she starts at x 448, her box 416 to 480 over the right stop) keeps them so, with no shake.
    expect(stepCatorceStops([true, true], restart, DEF)).toEqual({ stops: [true, true], shake: null });
    // Neither broken: the restart breaks the right stop at once, in her telegraph: no shake. The left stays whole.
    expect(stepCatorceStops(stopsFresh, restart, DEF)).toEqual({ stops: [false, true], shake: null });
    // Phase 2's restart (hits 1) makes them whole, and so does her phase 1's.
    for (const hits of [0, 1]) expect(stepCatorceStops([true, true], { catorce: catorceStart(DEF, hits) }, DEF), `hits ${hits}`).toEqual({ stops: [false, false], shake: null });
    // Defeated (hits 3, at the left wall over the left stop): they stay broken.
    expect(stepCatorceStops([true, true], { catorce: she({ mode: 'defeated', hits: 3, x: 32, dir: 1 }) }, DEF)).toEqual({ stops: [true, true], shake: null });
    // The left stop alone, with her at the left wall in her charge's end: broken at that step, and in her telegraph with no shake.
    expect(stepCatorceStops(stopsFresh, { catorce: she({ mode: 'telegraph', hits: 2, x: 32, dir: 1 }) }, DEF)).toEqual({ stops: [true, false], shake: null });
    expect(stepCatorceStops(stopsFresh, { catorce: she({ mode: 'charge', hits: 2, x: 77.5, dir: -1, age: 60 }) }, DEF)).toEqual({ stops: [true, false], shake: { px: 2, steps: 10, dying: false } });
  });

  it('GDD-BOS-04 phases 1 and 2 never break a stop', () => {
    // Her phase 1 and 2 stops sit just outside her box: her box at x 80 is 48 to 112 and at x 400 it is 368 to 432, touching the stops at 48 and 432.
    for (const hits of [0, 1]) {
      const out = stopsWalk(pattern(catorceStart(DEF, hits), 1500));
      expect(out.every((r) => r.shake === null && !r.stops[0] && !r.stops[1]), `phase ${hits + 1}`).toBe(true);
    }
    // Stops that were broken are whole again on her first step in phase 2.
    expect(stopsWalk(pattern(catorceStart(DEF, 1), 3), [true, true])[0]!.stops).toEqual([false, false]);
  });

  it('GDD-BOS-04 her brake shoes drop on the step phase 3 starts and lie there until a lost life', () => {
    // Hurt to telegraph at x 80 facing right: her box from 48, the rear wheel (0) 15 px in and the front wheel (2) 40 px in.
    const start = (x: number) => [hurt3(x), moveCatorce(DEF, hurt3(x), spawn(240, 160)).catorce] as const;
    const [before, after] = start(80);
    expect(after).toMatchObject({ mode: 'telegraph', hits: 2, age: 0, dir: 1 });
    const born = stepCatorceFx([], play(before), play(after), LEVEL_3_4);
    const shoes = born.filter((p) => p.kind === 'shoe');
    expect(shoes).toHaveLength(2);
    expect(shoes.map((p) => [p.x, p.y, p.age, p.dir, p.i])).toEqual([[63, 224, 0, 1, 0], [88, 224, 0, 1, 1]]);
    // Facing left (hurt at x 400: 368 to 432): the wheels 15 and 40 in from the right.
    const [b2, a2] = start(400);
    expect(a2.dir).toBe(-1);
    expect(stepCatorceFx([], play(b2), play(a2), LEVEL_3_4).filter((p) => p.kind === 'shoe').map((p) => [p.x, p.dir])).toEqual([[417, -1], [392, -1]]);
    // Each is at y 220 at age 0 (the wheels' middle, 4 over the floor), falls to the floor in 6 steps and lies there.
    const at = (age: number) => catorceFxLook({ ...shoes[0]!, age });
    expect([at(0).y, at(3).y, at(5).y, at(6).y, at(7).y, at(1000).y]).toEqual([220, 222, 224 - 4 / 6, 224, 224, 224]);
    expect(at(0)).toEqual({ look: 'shoe', x: 63, y: 220, flip: false });
    expect(catorceFxLook({ ...shoes[1]!, dir: -1, age: 6 }).flip).toBe(true);
    // It lies still for a thousand steps of her pattern, both shoes where they were.
    let fx: readonly CatorceFx[] = born;
    const idle = play(she({ mode: 'telegraph', hits: 2, x: 80, dir: 1, age: 3 }));
    for (let n = 0; n < 1000; n++) fx = stepCatorceFx(fx, idle, idle, LEVEL_3_4);
    expect(fx.filter((p) => p.kind === 'shoe').map((p) => [p.x, p.age])).toEqual([[63, 1000], [88, 1000]]);
    // Her hurt time in phase 3 (a hit's hurt, up to its last step) drops none: only the step it ends in her telegraph does.
    const hurting = she({ mode: 'hurt', hits: 2, x: 80, age: 10, dir: 1 });
    expect(stepCatorceFx([], play(hurting), play({ ...hurting, age: 11 }), LEVEL_3_4)).toEqual([]);
    // Phase 2's start (hurt to telegraph at hits 1) drops none.
    const one = she({ mode: 'hurt', hits: 1, x: 80, age: 59, dir: 1 });
    expect(stepCatorceFx([], play(one), play(moveCatorce(DEF, one, spawn(240, 160)).catorce), LEVEL_3_4)).toEqual([]);
    // A lost life clears them, and the step a respawn ends does not drop them again (it puts her back to her phase's telegraph from the frozen state).
    expect(stepCatorceFx(born, play(after), play(after, 'respawning'), LEVEL_3_4)).toEqual([]);
    expect(stepCatorceFx([], play(before, 'respawning'), play(after), LEVEL_3_4)).toEqual([]);
  });

  it('GDD-BOS-04 dust sifts from the trusses at each slam once a stop is broken', () => {
    // Her phase 3 slam at the right wall: she ran in to x 448 (box 416 to 480) and turns.
    const run = she({ mode: 'charge', hits: 2, x: 446, dir: 1, age: 150 });
    const slam = she({ mode: 'telegraph', hits: 2, x: 448, dir: -1, age: 0 });
    const motes = (stops?: CatorceStops) => stepCatorceFx([], play(run), play(slam), LEVEL_3_4, stops).filter((p) => p.kind === 'mote');
    const some = motes([true, false]);
    // 8 motes along her box, 8 px apart from 420, from the tie beam's underside (y 45) down by their own px (0, 6, 2, 9, 4, 1, 7, 3, so they are not in a line),
    // each falling and drifting by its own place in the tables.
    expect(some.map((p) => [p.x, p.y, p.vx, p.vy, p.i])).toEqual(
      [420, 428, 436, 444, 452, 460, 468, 476].map((x, i) => [x, 45 + [0, 6, 2, 9, 4, 1, 7, 3][i]!, [-4, 3, -2, 4, -3, 2, -4, 3][i], [34, 46, 40, 50, 36, 44, 38, 48][i], i]),
    );
    // At the left wall (her box 0 to 64) the same: 8 motes from x 4, 8 px apart.
    const leftSlam = stepCatorceFx([], play(she({ mode: 'charge', hits: 2, x: 34, dir: -1, age: 150 })), play(she({ mode: 'telegraph', hits: 2, x: 32, dir: 1, age: 0 })), LEVEL_3_4, [true, true]);
    expect(leftSlam.filter((p) => p.kind === 'mote').map((p) => p.x)).toEqual([4, 12, 20, 28, 36, 44, 52, 60]);
    // None with no stop broken, by the default or by the argument.
    expect(motes()).toEqual([]);
    expect(motes([false, false])).toEqual([]);
    expect(motes([false, true])).toHaveLength(8);
    // Not at a step that is no slam, nor at the step a respawn ends.
    const idle = play(she({ mode: 'telegraph', hits: 2, x: 448, dir: -1, age: 4 }));
    expect(stepCatorceFx([], idle, idle, LEVEL_3_4, [true, true])).toEqual([]);
    expect(stepCatorceFx([], play(run, 'respawning'), play(slam), LEVEL_3_4, [true, true]).filter((p) => p.kind === 'mote')).toEqual([]);
    // A mote falls at its own px/s (34, 46, 40, 50, ...): at age 30 mote 0 (born y 45, drifting -4 px/s) is 17 px lower, mote 1 (born y 51, 46 px/s, drifting 3) 23 px lower;
    // mote 3 (born y 54, 50 px/s, drifting 4) at age 60 is 50 px lower and 4 px across; its frame thins at 75 steps.
    const m = some[0]!;
    expect(catorceFxLook({ ...m, age: 30 })).toEqual({ look: 'mote0', x: 418, y: 62, flip: false });
    expect(catorceFxLook({ ...some[1]!, age: 30 })).toEqual({ look: 'mote0', x: 429.5, y: 74, flip: false });
    expect(catorceFxLook({ ...some[3]!, age: 60 })).toMatchObject({ x: 448, y: 104 });
    expect([74, 75].map((age) => catorceFxLook({ ...m, age }).look)).toEqual(['mote0', 'mote1']);
    // It lives 150 steps (ages 0 to 149), every one still over the floor (the fastest, mote 3, at 54 + 50 x 149 / 60 = 178.2).
    const lived = (age: number) => stepCatorceFx([{ ...m, age: age - 1 }], idle, idle, LEVEL_3_4).some((p) => p.kind === 'mote' && p.age === age);
    expect([lived(149), lived(150)]).toEqual([true, false]);
    for (const p of some) expect(catorceFxLook({ ...p, age: 149 }).y).toBeLessThan(224);
  });

  it('GDD-BOS-04 the home tile her slam starts trickles grit through its warning', () => {
    // Phase 2's slam at the right stop (x 400): the tile on her side, the right one (column 15, row 10, its underside y 176), warns 30 steps (`CRUMBLE.warningSteps`).
    // The step that starts it counts 30 left and each later step one fewer, so the steps left are 30, 24, 18, 12 and 6 on steps 0, 6, 12, 18 and 24 after the slam.
    const charge = she({ mode: 'charge', hits: 1, x: 399, dir: 1, age: 50, home: freshCrumbles(DEF.home) });
    const states = pattern(charge, 40);
    expect(states[1]!.home[1]).toEqual({ phase: 'warning', steps: 30 });
    expect(states[30]!.home[1]).toEqual({ phase: 'warning', steps: 1 });
    const out = drive(states);
    const grit = births(out, 'grit');
    expect(grit.map((g) => g.step)).toEqual([0, 6, 12, 18, 24]);
    // Each from the tile's underside, 3, 7, 11 and 14 px in from its left (x 240) and round again, falling 120 px/s.
    expect(grit.map((g) => [g.fx.x, g.fx.y, g.fx.vy, g.fx.i])).toEqual([[243, 176, 120, 0], [247, 176, 120, 1], [251, 176, 120, 2], [254, 176, 120, 3], [243, 176, 120, 0]]);
    // The tile gone after its 30 steps, the grains it let go of fall on: at step 36 those born at steps 18 and 24 are 18 and 12 steps old.
    expect(states[31]!.home[1]!.phase).toBe('gone');
    expect(out[36]!.filter((p) => p.kind === 'grit').map((p) => p.age)).toEqual([18, 12]);
    // 2 px a step from 176 (120 px/s), gone as it reaches 224 (age 24).
    const g = grit[0]!.fx;
    expect([0, 1, 12, 23].map((age) => catorceFxLook({ ...g, age }).y)).toEqual([176, 178, 200, 222]);
    expect(catorceFxLook({ ...g, age: 0 })).toEqual({ look: 'grit', x: 243, y: 176, flip: false });
    const idle = play(she({ mode: 'rest', hits: 1, x: 400, dir: -1, age: 30 }));
    const lived = (age: number) => stepCatorceFx([{ ...g, age: age - 1 }], idle, idle, LEVEL_3_4).some((p) => p.kind === 'grit' && p.age === age);
    expect([lived(23), lived(24)]).toEqual([true, false]);
    // The left tile (column 14) warns at the left stop: the same from x 224.
    const left = pattern(she({ mode: 'charge', hits: 1, x: 81, dir: -1, age: 50, home: freshCrumbles(DEF.home) }), 2);
    expect(left[1]!.home[0]).toEqual({ phase: 'warning', steps: 30 });
    expect(births(drive(left), 'grit').map((p) => [p.fx.x, p.fx.y])).toEqual([[227, 176]]);
    // A tile that is idle or gone trickles none, and one in its warning does at once.
    const still = (home: CatorceState['home']) => stepCatorceFx([], play(she({ mode: 'rest', hits: 1, x: 400, dir: -1, age: 1 })), play(she({ mode: 'rest', hits: 1, x: 400, dir: -1, age: 2, home })), LEVEL_3_4);
    expect(still([{ phase: 'idle', steps: 0 }, { phase: 'idle', steps: 0 }]).filter((p) => p.kind === 'grit')).toEqual([]);
    expect(still([{ phase: 'gone', steps: 60 }, { phase: 'gone', steps: 0 }]).filter((p) => p.kind === 'grit')).toEqual([]);
    expect(still([{ phase: 'idle', steps: 0 }, { phase: 'warning', steps: 12 }]).filter((p) => p.kind === 'grit').map((p) => [p.x, p.i])).toEqual([[254, 3]]);
  });

  it('GDD-BOS-04 the stops and the drop spots sleepers are drawn where the GDD puts them', () => {
    // The wheel stops: 8 wide at x 40 and 432, so the middles are 44 and 436, their bottom on the floor (y 224).
    expect(stopLooks([false, false], DEF)).toEqual([{ look: 'stop', x: 44, y: 224 }, { look: 'stop', x: 436, y: 224 }]);
    expect(stopLooks([true, false], DEF).map((s) => s.look)).toEqual(['stopBroken', 'stop']);
    expect(stopLooks([false, true], DEF).map((s) => s.look)).toEqual(['stop', 'stopBroken']);
    // The drop spots: the cart's middle at 54.5 and 425.5 when it first passes her roof.
    expect(dropSleeperLooks(DEF)).toEqual([{ look: 'sleeper', x: 54.5, y: 224 }, { look: 'sleeper', x: 425.5, y: 224 }]);
    for (const l of [...stopLooks(stopsFresh, DEF), ...stopLooks([true, true], DEF), ...dropSleeperLooks(DEF)]) expect(CATORCE_FX_LOOKS).toContain(l.look);
  });

  it('GDD-BOS-04 the low rail lies wall to wall with a timber buffer at each wall', () => {
    const looks = shedFloorLooks(DEF);
    // The rail: its `level` frame in every one of the screen's 30 tile columns (480 / 16), x 0, 16, ..., 464 (a 31st would start at the right edge, x 480), its
    // rail ground 20 px down the 24 px frame on the floor's top (y 224), so the frame's top is at y 204; not flipped.
    const rail = looks.filter((l) => l.sheet === 'rail');
    expect(rail.map((l) => l.x)).toEqual(Array.from({ length: 30 }, (_, i) => i * 16));
    for (const l of rail) expect(l, `x ${l.x}`).toEqual({ sheet: 'rail', frame: 'level', x: l.x, y: 204, flip: false });
    // A buffer at each wall (16 x 16, its bottom on the floor: y 208), its plate toward the shed as `railLook` draws a rail's end: the right one's at x 464
    // unflipped, the left one's at x 0 flipped.
    expect(looks.filter((l) => l.sheet === 'buffer')).toEqual([
      { sheet: 'buffer', frame: 'buffer', x: 0, y: 208, flip: true },
      { sheet: 'buffer', frame: 'buffer', x: 464, y: 208, flip: false },
    ]);
    expect(looks).toHaveLength(32);
  });

  it('GDD-BOS-04 the effects have their looks in the sheet', () => {
    for (const age of [0, 5, 15, 25, 59]) {
      for (const kind of ['ring', 'puff', 'brake', 'dust', 'shoe', 'mote', 'grit'] as const) {
        const look = catorceFxLook({ kind, x: 100, y: 200, vx: 0, vy: -10, age, dir: 1, i: 0 }).look;
        expect(CATORCE_FX_LOOKS, `${kind} ${age}`).toContain(look);
      }
    }
    expect(CATORCE_FX.ringSteps).toBe(30);
    expect(CATORCE_FX.purga).toEqual({ w: 48, h: 12, steps: 4 });
    expect(CATORCE_FX.rock).toEqual({ steps: 4, px: 1 });
  });
});

// GDD-BOS-04's hit polish (the main session's readings, Proposed; the numbers worked out here from the plan and the GDD, not read from the code under test).
// The left rail's cart leaves its broken end at x 112 rolling left at 150 px/s and first passes her roof 23 steps later, its middle at x 54.5 (box 38.5 to
// 70.5), its bottom at 195.125 (box y 179.125 to 195.125: the fall is at 360 px/s by then, 6 px a step), against her at x 80 (box 48 to 112, y 192 to 224): the
// overlap is x 48 to 70.5 across, so its middle 59.25, and y 192 to 195.125, so its middle 193.5625. The right rail mirrors it about x 240.
type Carted = Pick<RunState, 'catorce' | 'phase' | 'carts'>;
const withCarts = (catorce: CatorceState, carts: RunState['carts'], phase: RunState['phase'] = 'playing'): Carted => ({ catorce, phase, carts });
const gone = (m: number) => ({ phase: 'gone' as const, m });
const ofKind = (fx: readonly CatorceFx[], kind: CatorceFx['kind']) => fx.filter((p) => p.kind === kind);
/** The coal ring a hand-built impact at `x` becomes on her at the left stop, hurt, as [x, y]. */
const coalAt = (x: number) => {
  const her = she({ mode: 'hurt', hits: 1, x: 80, dir: 1, armoured: false, age: 0 });
  const held = withCarts(her, [{ phase: 'gone', m: 0 }, { phase: 'waiting', m: 16 }]);
  const impact: CatorceFx = { kind: 'impact', x, y: 193, vx: 0, vy: 0, age: 1, dir: 1, i: 0 };
  const [coal] = ofKind(stepCatorceFx([impact], held, held, LEVEL_3_4), 'coal');
  return [coal!.x, coal!.y];
};
/** A particle's drawn y after `age` steps. */
const yAt = (p: CatorceFx, age: number) => catorceFxLook({ ...p, age }).y;

describe('GDD-BOS-04 La Catorce hit polish', () => {
  const all = [base(), ...runBot(fightTasks(), base(), LEVEL_3_4, 4000).states];
  /** The real run's step into the first hit (her phase 1 at the left stop): the cart falling on the left rail, then gone. */
  const [hitBefore, hitAfter] = [all[351]!, all[352]!];
  const falling = hitBefore.carts[0]!;
  /** A step in which a falling cart (the real one, on rail `rail`) breaks on her at `x`, facing `dir`, from `hitsBefore` hits: scoring unless said (`hit` false), her `mode` before. */
  function breakOn(o: { rail?: 0 | 1; x?: number; dir?: 1 | -1; hitsBefore?: number; hit?: boolean; mode?: CatorceMode; armoured?: boolean; ridden?: boolean }) {
    const rail = o.rail ?? 0;
    const b = she({ mode: o.mode ?? 'rest', hits: o.hitsBefore ?? 0, x: o.x ?? (rail === 0 ? 80 : 400), dir: o.dir ?? 1, armoured: o.armoured ?? false, age: 10 });
    const a: CatorceState = o.hit === false ? b : { ...b, hits: b.hits + 1, mode: b.hits + 1 >= 3 ? 'defeated' : 'hurt', age: 0 };
    const cart = { ...falling, ...(o.ridden ? { ridden: true } : {}) };
    const before = rail === 0 ? [cart, { phase: 'waiting' as const, m: 16 }] : [{ phase: 'waiting' as const, m: 16 }, cart];
    const after = rail === 0 ? [gone(cart.m), { phase: 'waiting' as const, m: 16 }] : [{ phase: 'waiting' as const, m: 16 }, gone(cart.m)];
    return { before: withCarts(b, before), after: withCarts(a, after) };
  }
  /** The coal ring born on the burst step of a break from `o`. */
  const coalOf = (o: Parameters<typeof breakOn>[0]) => {
    const { before, after } = breakOn(o);
    return ofKind(stepCatorceFx(stepCatorceFx([], before, after, LEVEL_3_4), after, after, LEVEL_3_4), 'coal').map((p) => [p.x, p.y]);
  };
  const NEW = ['impact', 'plank', 'nail', 'coal', 'shard', 'half'] as const;
  const news = (fx: readonly CatorceFx[]) => fx.filter((p) => (NEW as readonly string[]).includes(p.kind));

  it("GDD-BOS-04 a scoring cart's first touch is held with a star at the boxes' overlap and the cart drawn there", () => {
    // The real run's first hit, from the left rail.
    expect([hitBefore.catorce!.hits, hitAfter.catorce!.hits, hitAfter.catorce!.x, hitAfter.carts[0]!.phase]).toEqual([0, 1, 80, 'gone']);
    const fx = stepCatorceFx([], hitBefore, hitAfter, LEVEL_3_4);
    const star = ofKind(fx, 'impact');
    expect(star).toHaveLength(1);
    expect([star[0]!.x, star[0]!.y, star[0]!.age]).toEqual([59.25, 193.5625, 0]);
    expect(catorceFxLook(star[0]!)).toEqual({ look: 'star', x: 59.25, y: 193.5625, flip: false });
    expect(heldCart(hitBefore, hitAfter, LEVEL_3_4)).toEqual({ rail: 0, box: { x0: 38.5, x1: 70.5, y0: 179.125, y1: 195.125 } });
    // Nothing else of the polish is born on the hit step.
    expect(news(fx).map((p) => p.kind)).toEqual(['impact']);
    // On the next step it is gone, and the held cart with it.
    expect(ofKind(stepCatorceFx(fx, hitAfter, all[353]!, LEVEL_3_4), 'impact')).toEqual([]);
    expect(heldCart(hitAfter, all[353]!, LEVEL_3_4)).toBeNull();
    // The right rail, mirrored: her at x 400 (box 368 to 432); the box 409.5 to 441.5, overlap 409.5 to 432, middle 420.75.
    const right = breakOn({ rail: 1, dir: -1 });
    const mirrored = ofKind(stepCatorceFx([], right.before, right.after, LEVEL_3_4), 'impact');
    expect(mirrored).toHaveLength(1);
    expect([mirrored[0]!.x, mirrored[0]!.y]).toEqual([420.75, 193.5625]);
    expect(heldCart(right.before, right.after, LEVEL_3_4)).toEqual({ rail: 1, box: { x0: 409.5, x1: 441.5, y0: 179.125, y1: 195.125 } });
    // The second and third hits of the real run (her moving in her charge, the third her defeat: a scoring cart too) hold their star the same way.
    for (const step of [877, 1307]) {
      const held = heldCart(all[step - 1]!, all[step]!, LEVEL_3_4);
      const her = all[step]!.catorce!;
      expect(held, `step ${step}`).toEqual({ rail: 0, box: { x0: 38.5, x1: 70.5, y0: 179.125, y1: 195.125 } });
      const impact = ofKind(stepCatorceFx([], all[step - 1]!, all[step]!, LEVEL_3_4), 'impact');
      expect(impact, `step ${step}`).toHaveLength(1);
      expect(impact[0]!.x, `step ${step}`).toBeCloseTo((Math.max(38.5, her.x - 32) + Math.min(70.5, her.x + 32)) / 2, 9);
    }
    // And the box is the cart rolled this step, not the one the step began with (a step higher: y 173.125 to 189.125, which does not meet her roof at 192).
    expect(heldCart(hitBefore, hitAfter, LEVEL_3_4)!.box.y1).toBe(195.125);
  });

  it('GDD-BOS-04 a scoring cart bursts on the first step after the hit-stop', () => {
    const fx1 = stepCatorceFx([], hitBefore, hitAfter, LEVEL_3_4);
    const fx2 = stepCatorceFx(fx1, hitAfter, all[353]!, LEVEL_3_4);
    // Nothing of the burst on the hit step itself.
    for (const kind of ['plank', 'nail', 'coal', 'shard'] as const) expect(ofKind(fx1, kind), kind).toEqual([]);
    const born = (kind: CatorceFx['kind']) => ofKind(fx2, kind).filter((p) => p.age === 0);
    expect([born('plank').length, born('nail').length, born('coal').length, born('shard').length]).toEqual([6, 4, 1, 3]);
    // Six planks then four nails, each at the impact's middle with the launch speeds of its table entry (px/s across, the speed up taken off y): half each way.
    const vx = [-60, 90, -120, 45, -90, 135, 75, -45, 105, -135];
    const up = [150, 180, 120, 195, 135, 165, 210, 105, 225, 90];
    const pieces = [...born('plank'), ...born('nail')];
    expect(pieces.map((p) => p.kind)).toEqual([...Array(6).fill('plank'), ...Array(4).fill('nail')]);
    pieces.forEach((p, i) => expect([p.x, p.y, p.vx, p.vy, p.i], `piece ${i}`).toEqual([59.25, 193.5625, vx[i], -up[i]!, i]));
    expect(vx.filter((v) => v < 0)).toHaveLength(5);
    expect(new Set(vx.map((v, i) => `${v},${up[i]}`)).size).toBe(10);
    // The coal ring sits on her drawn roof at the impact's x: her box's top 192, her roof there 2 px down (column 11 from her back, x 59.25 - 48) and her hurt look's
    // 0.5; the ring and the shards sit there on the burst step.
    expect(born('coal').map((p) => [p.x, p.y])).toEqual([[59.25, 194.5]]);
    // Falling like a cart: 2250 px/s squared, 360 at most (a step is a 60th of a second: the speed grows 37.5 a step, and `rollCarts` moves a cart by the mean of
    // its speed before and after). Plank 3, thrown up at 195 px/s from 193.5625, is at 190.625 after one step, 188.3125 after two, 215.0625 after 15 (it reaches
    // 360 on step 15), 221.0625 after 16 and 227.0625 after 17: past the floor (224), so it is gone on step 17.
    const plank3 = pieces[3]!;
    [[1, 190.625], [2, 188.3125], [15, 215.0625], [16, 221.0625]].forEach(([age, want]) => expect(yAt(plank3, age!), `plank 3 age ${age}`).toBeCloseTo(want!, 9));
    expect(catorceFxLook({ ...plank3, age: 2 }).x).toBeCloseTo(59.25 + (45 * 2) / 60, 9);
    const walk = (p: CatorceFx, n: number) => {
      let now: readonly CatorceFx[] = [p];
      const seen: number[] = [];
      for (let k = 1; k <= n; k++) {
        now = stepCatorceFx(now, hitAfter, hitAfter, LEVEL_3_4);
        seen.push(now.length);
      }
      return seen;
    };
    // Gone at the floor, the step its bottom reaches it: plank 3 on step 17 (alive on 16), the first nail (210 up: 223.3125 on step 17 and 229.3125 on step 18)
    // on step 18. With no cap on the fall it would be 224.375 on step 17, past the floor, and gone a step early.
    const plankSeen = walk(pieces[3]!, 18);
    expect([plankSeen[15], plankSeen[16]]).toEqual([1, 0]);
    expect(yAt(pieces[6]!, 17)).toBeCloseTo(223.3125, 9);
    expect(yAt(pieces[6]!, 18)).toBeCloseTo(229.3125, 9);
    const nailSeen = walk(pieces[6]!, 19);
    expect([nailSeen[16], nailSeen[17]]).toEqual([1, 0]);
    // A piece high above the floor is gone at age 40, not before: a plank thrown up from y -1000 is alive at age 39 and gone at 40.
    const high: CatorceFx = { kind: 'plank', x: 100, y: -1000, vx: 0, vy: -100, age: 38, dir: 1, i: 0 };
    const [a39] = stepCatorceFx([high], hitAfter, hitAfter, LEVEL_3_4);
    expect(a39!.age).toBe(39);
    expect(stepCatorceFx([a39!], hitAfter, hitAfter, LEVEL_3_4)).toEqual([]);
    // A half whose bottom reaches the floor exactly is gone (218 + 6 = 224): 'reaches' is not 'is past'.
    const onFloor: CatorceFx = { kind: 'half', x: 100, y: 218, vx: 0, vy: 360, age: 0, dir: 1, i: 0 };
    expect(stepCatorceFx([onFloor], hitAfter, hitAfter, LEVEL_3_4)).toEqual([]);
    expect(stepCatorceFx([{ ...onFloor, y: 217.5 }], hitAfter, hitAfter, LEVEL_3_4)).toHaveLength(1);
    // Its fall is the cart's, not the brake sparks' (900): thrown up at 180 px/s it is at 55.125 on step 20 (y 0 start); with the brake's gravity it would be -10.
    const thrown: CatorceFx = { kind: 'plank', x: 100, y: 0, vx: 0, vy: -180, age: 0, dir: 1, i: 0 };
    expect(yAt(thrown, 20)).toBeCloseTo(55.125, 9);
    expect(yAt(thrown, 14)).toBeCloseTo(yAt({ ...thrown, kind: 'nail' }, 14), 9);
    // The coal ring keeps to her roof through its frames: coal0, coal1 from step 8, coal2 from 16, and is gone at 24.
    const coal = born('coal')[0]!;
    expect([0, 7, 8, 15, 16, 23].map((age) => catorceFxLook({ ...coal, age }).look)).toEqual(['coal0', 'coal0', 'coal1', 'coal1', 'coal2', 'coal2']);
    expect(catorceFxLook({ ...coal, age: 10 })).toEqual({ look: 'coal1', x: 59.25, y: 194.5, flip: false });
    const coalSeen = walk({ ...coal, age: 22 }, 2);
    expect(coalSeen).toEqual([1, 0]);
    // Planks and nails are in turn; the burst's pieces all differ in place a few steps on (no regular row, L-120).
    expect(pieces.slice(0, 6).map((p) => catorceFxLook({ ...p, age: 3 }).look)).toEqual(['plank0', 'plank1', 'plank0', 'plank1', 'plank0', 'plank1']);
    expect(new Set(pieces.map((p) => { const l = catorceFxLook({ ...p, age: 3 }); return `${l.x},${l.y}`; })).size).toBe(10);
  });

  it('GDD-BOS-04 the coal ring sits on her drawn roof at the impact, in the look she shows on its birth step', () => {
    // The left stop, hurt (0.5 down): her box top 192, her roof 2 px down at column 11 (impact x 59.25 less her back 48, whole px).
    expect(coalOf({})).toEqual([[59.25, 194.5]]);
    // The left wall in phase 3 (x 32, box 0 to 64): impact x (38.5 + 64) / 2 = 51.25, column 51 where she is drawn to her top, and defeated (1 down): 192 + 0 + 1.
    expect(coalOf({ x: 32, hitsBefore: 2 })).toEqual([[51.25, 193]]);
    // Facing left at the right stop (box 368 to 432): impact x 420.75, 11.25 from her back at her right, so column 11 and the same 2 px: 192 + 2 + 0.5. Indexed
    // from her left edge it would be column 52, 0 px down: 192.5.
    expect(coalOf({ rail: 1, dir: -1 })).toEqual([[420.75, 194.5]]);
    // Hurt at the wall's first hit: the same column 51, 0 + 0.5. And an impact left of her back or right of her front takes the end columns, 0 (3 down) and 63 (28.5).
    expect(coalOf({ x: 32 })).toEqual([[51.25, 192.5]]);
    // A hand-built impact at x on her at the left stop, hurt: the column is the whole px (floor), not the nearest one.
    // 68.75 is 20.75 from her back: column 20 (2.5 down), not 21 (3.5): 192 + 2.5 + 0.5.
    expect(coalAt(68.75)).toEqual([68.75, 195]);
    for (const [x, down] of [[5, 3], [200, 28.5]] as const) expect(coalAt(x), `x ${x}`).toEqual([x, 192 + down + 0.5]);
  });

  it('GDD-BOS-04 the lamp that goes out pops the shards', () => {
    // Her lamps are 24.5, 33 and 41.5 px from her box's back (rear to front) and 15 down: `LAMPS` of the art, in her box's drawing px, over 2. The front one
    // goes out first: the first hit takes the front, the second the middle, the third the rear. At x 80 (box 48 to 112, top 192) facing right the back is the left.
    const lamps = [41.5, 33, 24.5];
    for (const hitsBefore of [0, 1, 2]) {
      for (const dir of [1, -1] as const) {
        const { before, after } = breakOn({ hitsBefore, dir });
        const burst = stepCatorceFx(stepCatorceFx([], before, after, LEVEL_3_4), after, after, LEVEL_3_4);
        const shards = ofKind(burst, 'shard');
        expect(shards, `hit ${hitsBefore + 1} dir ${dir}`).toHaveLength(3);
        const want = dir > 0 ? 48 + lamps[hitsBefore]! : 112 - lamps[hitsBefore]!;
        shards.forEach((p, i) => expect([p.x, p.y, p.vx, p.vy, p.i], `hit ${hitsBefore + 1} dir ${dir} shard ${i}`).toEqual([want, 207, [-50, 25, 70][i], -([120, 165, 95][i] ?? 0), i]));
      }
    }
    // Facing right at the left stop: the first hit 89.5, the second 81, the third 72.5; facing left at x 400 the front lamp is at 432 - 41.5 = 390.5.
    const right = breakOn({ rail: 1, dir: -1 });
    expect(ofKind(stepCatorceFx(stepCatorceFx([], right.before, right.after, LEVEL_3_4), right.after, right.after, LEVEL_3_4), 'shard')[0]!.x).toBe(390.5);
    // They fall light, like the brake sparks (900 px/s squared), and end at 30 steps or at the floor: the first, thrown up at 120 from 207, is at 205.125 after
    // one step, 223.5 after 22 and 227.125 after 23, so gone on step 23.
    const shard = ofKind(stepCatorceFx(stepCatorceFx([], hitBefore, hitAfter, LEVEL_3_4), hitAfter, hitAfter, LEVEL_3_4), 'shard')[0]!;
    expect(shard.x).toBe(89.5);
    expect(catorceFxLook({ ...shard, age: 1 }).y).toBeCloseTo(205.125, 9);
    expect(catorceFxLook({ ...shard, age: 22 }).y).toBeCloseTo(223.5, 9);
    expect(catorceFxLook({ ...shard, age: 23 }).y).toBeCloseTo(227.125, 9);
    const stay = (p: CatorceFx, n: number) => {
      let now: readonly CatorceFx[] = [p];
      const seen: number[] = [];
      for (let k = 0; k < n; k++) seen.push((now = stepCatorceFx(now, hitAfter, hitAfter, LEVEL_3_4)).length);
      return seen;
    };
    const seen = stay(shard, 24);
    expect([seen[21], seen[22]]).toEqual([1, 0]);
    // A shard that is high is gone at age 30.
    const high = stay({ ...shard, y: -1000, age: 28 }, 2);
    expect(high).toEqual([1, 0]);
  });

  it('GDD-BOS-04 a cart that does not count breaks in two halves that drop straight down', () => {
    // Armoured (her phase start until the slam), hurt (her 60 steps after a hit) and ridden off: each breaks on her and she is not hit.
    const cases: [string, ReturnType<typeof breakOn>][] = [
      ['armoured', breakOn({ hit: false, mode: 'telegraph', armoured: true })],
      ['hurt', breakOn({ hit: false, mode: 'hurt' })],
      ['ridden', breakOn({ hit: false, ridden: true })],
    ];
    for (const [name, { before, after }] of cases) {
      const fx = stepCatorceFx([], before, after, LEVEL_3_4);
      const halves = ofKind(fx, 'half');
      // The left rail's cart (it rolled left): box 38.5 to 70.5, its halves' middles 46.5 and 62.5, bottom 195.125, the cart's own 360 px/s down, vx 0.
      expect(halves.map((p) => [p.x, p.y, p.vx, p.vy, p.i, p.dir]), name).toEqual([[46.5, 195.125, 0, 360, 0, -1], [62.5, 195.125, 0, 360, 1, -1]]);
      // Mirrored with the cart: the screen's left half is the cart's front, the sheet's right half.
      expect(halves.map((p) => catorceFxLook(p)), name).toEqual([{ look: 'halfR', x: 46.5, y: 195.125, flip: true }, { look: 'halfL', x: 62.5, y: 195.125, flip: true }]);
      expect(news(fx).map((p) => p.kind), name).toEqual(['half', 'half']);
      expect(heldCart(before, after, LEVEL_3_4), name).toBeNull();
      // No burst on this step or the next.
      const next = stepCatorceFx(fx, after, after, LEVEL_3_4);
      expect(news(next).map((p) => p.kind), name).toEqual(['half', 'half']);
      // They drop straight down: x stays, y falls at 360 px/s from 195.125 (6 px a step), so 201.125 after one step, 219.125 after 4 and gone on step 5.
      let now: readonly CatorceFx[] = fx;
      const seen: number[] = [];
      for (let k = 1; k <= 5; k++) {
        now = stepCatorceFx(now, after, after, LEVEL_3_4);
        seen.push(now.length);
        if (k < 5) expect(now.map((p) => [catorceFxLook(p).x, catorceFxLook(p).y]), `${name} age ${k}`).toEqual([[46.5, 195.125 + 6 * k], [62.5, 195.125 + 6 * k]]);
      }
      expect(seen, name).toEqual([2, 2, 2, 2, 0]);
    }
    // The right rail's cart rolled right, drawn unmirrored: box 409.5 to 441.5, her at x 400.
    const right = breakOn({ rail: 1, hit: false, mode: 'hurt' });
    const halves = ofKind(stepCatorceFx([], right.before, right.after, LEVEL_3_4), 'half');
    expect(halves.map((p) => catorceFxLook(p))).toEqual([{ look: 'halfL', x: 417.5, y: 195.125, flip: false }, { look: 'halfR', x: 433.5, y: 195.125, flip: false }]);
  });

  it('GDD-BOS-04 two carts on one step: the first in order that scores is held and bursts, the other breaks in halves', () => {
    // Two rails with the left rail's geometry (the arena's own cannot have both carts over her box at once), both carts breaking on her at x 80 on one step.
    const rails = [LEVEL_3_4.rails![0]!, LEVEL_3_4.rails![0]!];
    const level = { catorce: DEF, rails };
    const b = she({ mode: 'rest', hits: 0, x: 80, dir: 1, age: 10 });
    const a: CatorceState = { ...b, hits: 1, mode: 'hurt', age: 0 };
    const step = (ridden: readonly [boolean, boolean]) => {
      const before = withCarts(b, [{ ...falling, ...(ridden[0] ? { ridden: true } : {}) }, { ...falling, ...(ridden[1] ? { ridden: true } : {}) }]);
      const after = withCarts(a, [gone(falling.m), gone(falling.m)]);
      return { before, after, fx: stepCatorceFx([], before, after, level) };
    };
    const first = step([false, false]);
    expect(ofKind(first.fx, 'impact').map((p) => p.i)).toEqual([0]);
    expect(heldCart(first.before, first.after, level)!.rail).toBe(0);
    expect(ofKind(first.fx, 'half')).toHaveLength(2);
    // The first is ridden off: the second scores (the first is not the one that hit her), and the first breaks in halves.
    const second = step([true, false]);
    expect(ofKind(second.fx, 'impact').map((p) => p.i)).toEqual([1]);
    expect(heldCart(second.before, second.after, level)!.rail).toBe(1);
    expect(ofKind(second.fx, 'half')).toHaveLength(2);
    // Both ridden off: neither can have scored, so there is no impact and no held cart, and both carts break in halves (four of them).
    const none = step([true, true]);
    expect(ofKind(none.fx, 'impact')).toEqual([]);
    expect(ofKind(none.fx, 'half')).toHaveLength(4);
    expect(heldCart(none.before, none.after, level)).toBeNull();
  });

  it('GDD-BOS-04 a cart broken on a tile or out of the level gets nothing', () => {
    // A cart that goes from falling to gone with no overlap with her (she is at the other end).
    const far = breakOn({ x: 400, dir: -1, hit: false, mode: 'rest' });
    expect(news(stepCatorceFx([], far.before, far.after, LEVEL_3_4))).toEqual([]);
    expect(heldCart(far.before, far.after, LEVEL_3_4)).toBeNull();
    // A shared edge: the cart's bottom exactly on her roof (192), 186 before the roll plus the step's 6: no overlap, so no impact and no halves.
    const edge = breakOn({ hit: false, mode: 'rest' });
    const edgeBefore = withCarts(edge.before.catorce!, [{ ...falling, fall: { ...falling.fall!, y: 186 } }, { phase: 'waiting', m: 16 }]);
    expect(news(stepCatorceFx([], edgeBefore, edge.after, LEVEL_3_4))).toEqual([]);
    expect(heldCart(edgeBefore, edge.after, LEVEL_3_4)).toBeNull();
    // A shade lower (it overlaps by a thousandth of a px) it does break on her.
    const lower = withCarts(edge.before.catorce!, [{ ...falling, fall: { ...falling.fall!, y: 186.001 } }, { phase: 'waiting', m: 16 }]);
    expect(ofKind(stepCatorceFx([], lower, edge.after, LEVEL_3_4), 'half')).toHaveLength(2);
    // A cart that was not falling, or is not gone, breaks on nothing; and a step that is not played (a respawn is the clear below) gives nothing.
    const still = withCarts(edge.before.catorce!, [{ ...falling }, { phase: 'waiting', m: 16 }]);
    expect(news(stepCatorceFx([], edge.before, still, LEVEL_3_4))).toEqual([]);
    const rolling = withCarts(edge.before.catorce!, [{ phase: 'rolling', m: 60 }, { phase: 'waiting', m: 16 }]);
    expect(news(stepCatorceFx([], rolling, edge.after, LEVEL_3_4))).toEqual([]);
    for (const [bp, ap] of [['respawning', 'playing'], ['playing', 'clear'], ['clear', 'playing']] as const) {
      const b = { ...edge.before, phase: bp };
      const a = { ...edge.after, phase: ap };
      expect(news(stepCatorceFx([], b, a, LEVEL_3_4)), `${bp} to ${ap}`).toEqual([]);
      expect(heldCart(b, a, LEVEL_3_4), `${bp} to ${ap}`).toBeNull();
    }
    // Missing what a cart's break needs: a level with no rails or no boss, or a step whose run state has no carts before it or none after, gives nothing.
    const hit = breakOn({});
    expect(heldCart(hit.before, hit.after, LEVEL_3_4)).not.toBeNull();
    expect(heldCart(hit.before, hit.after, { catorce: DEF })).toBeNull();
    expect(heldCart(hit.before, hit.after, { rails: LEVEL_3_4.rails! })).toBeNull();
    expect(heldCart({ catorce: hit.before.catorce, phase: 'playing' }, hit.after, LEVEL_3_4)).toBeNull();
    expect(heldCart(hit.before, { catorce: hit.after.catorce, phase: 'playing' }, LEVEL_3_4)).toBeNull();
    // With no carts given (the older tests' states) none of the new kinds comes.
    expect(news(stepCatorceFx([], play(she({ mode: 'rest' })), play({ ...she({ mode: 'rest' }), hits: 1, mode: 'hurt' }), LEVEL_3_4))).toEqual([]);
  });

  it('GDD-BOS-04 a lost life clears the hit\'s effects', () => {
    const { before, after } = breakOn({});
    const mid = stepCatorceFx(stepCatorceFx([], before, after, LEVEL_3_4), after, after, LEVEL_3_4);
    const notCounted = breakOn({ hit: false, mode: 'hurt' });
    const halves = stepCatorceFx([], notCounted.before, notCounted.after, LEVEL_3_4);
    const lot = [...mid, ...halves, ...stepCatorceFx([], before, after, LEVEL_3_4)];
    expect(new Set(lot.map((p) => p.kind))).toEqual(new Set(['plank', 'nail', 'coal', 'shard', 'half', 'impact']));
    expect(stepCatorceFx(lot, after, { ...after, phase: 'respawning' }, LEVEL_3_4)).toEqual([]);
    // The shed's walls stop them: a plank thrown past x 0 or 480 is dropped, one on the screen is kept.
    const edge: CatorceFx = { kind: 'plank', x: 5, y: 150, vx: -135, vy: -150, age: 5, dir: -1, i: 5 };
    expect(stepCatorceFx([edge], after, after, LEVEL_3_4)).toEqual([]);
    expect(stepCatorceFx([{ ...edge, vx: 135 }], after, after, LEVEL_3_4)).toHaveLength(1);
    const far: CatorceFx = { kind: 'nail', x: 475, y: 150, vx: 135, vy: -150, age: 5, dir: 1, i: 6 };
    expect(stepCatorceFx([far], after, after, LEVEL_3_4)).toEqual([]);
    for (const kind of NEW) expect(CATORCE_FX_LOOKS).toContain(catorceFxLook({ kind, x: 100, y: 200, vx: 0, vy: 0, age: 0, dir: 1, i: 0 }).look);
  });
});

// GDD-BOS-04's defeat polish (the main session's readings, Proposed): "a column of white steam rises from her valve to the top of the screen". The expected numbers
// are the plan's, worked here. A puff is born on every other step of her defeat from its age 1 (ages 1, 3, 5, ...; never the hit's step, age 0), over her middle
// stud, where her armour's plume stands (1.25 px ahead of her middle, the way she faces; the main session's decision), 3 px under her top, and her look's drop: 1 px in `defeatedWhite` and `defeated`, ages 0 to 7, 1.5 px in the wreck's looks from age
// 8), moved by its table's x offset, rising at its table's speed (px/s). Its frame is steam0 up to age 9, steam1 from 10 and steam2 from 25; it is gone once its bottom
// is above the screen's top (y < 0) or at 90 steps. At her left wall (x 32, her box 0 to 64, y 192 to 224, facing right) puff 0, born at age 1, is at (33.25, 196)
// rising 240 px/s (4 px a step): y 196 - 4 n is 0 at n = 49 (still there: not above the top) and -4 at n = 50, so it is gone 50 steps after its birth, at her age 51,
// before the clear screen at age 60.
const STEAM_VY = [240, 228, 252, 234, 246, 222, 258, 237];
const STEAM_DX = [0, -1, 1, -0.5, 1.5, -1.5, 0.5, -1];
/** Her states from the step she is defeated (age 0) to age `n`, at `x` facing `dir`. */
const lying = (x: number, dir: 1 | -1, n: number): CatorceState[] => Array.from({ length: n + 1 }, (_, age) => she({ mode: 'defeated', hits: 3, x, dir, age, armoured: false }));
const steamBirths = (states: readonly CatorceState[]) => births(drive(states), 'steam');
/** The steam left after one step with her at rest from `q`, to read its life alone. */
const afterRest = (q: CatorceFx) => stepCatorceFx([q], play(she({ mode: 'rest' })), play(she({ mode: 'rest' })), LEVEL_3_4).filter((f) => f.kind === 'steam');
/** She at her left wall facing right in `mode` (defeated unless said), her third hit's, `age` steps on. */
const wreck = (age: number, mode: CatorceMode = 'defeated') => she({ mode, hits: 3, x: 32, dir: 1, age });
describe('GDD-BOS-04 La Catorce defeat steam', () => {
  it('GDD-BOS-04 her steam is born only while the run is in play, on her ages 1, 3, 5 of her defeat', () => {
    // The definition the drawing and her defeat's sounds share (`steamBorn`): defeated, the run in play, an odd age (1, 3, 5 ...: `steam.every` 2 from age 1).
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((age) => steamBorn(wreck(age), { phase: 'playing' }))).toEqual([false, true, false, true, false, true, false, true]);
    for (const phase of ['respawning', 'clear', 'gameover'] as const) expect(steamBorn(wreck(1), { phase }), phase).toBe(false);
    for (const mode of ['rest', 'telegraph', 'charge', 'hurt'] as const) expect(steamBorn(wreck(1, mode), { phase: 'playing' }), mode).toBe(false);
    // The drawing: a puff on her age 1 in play, none on the clear screen's step or a game over's (a respawn clears them all).
    expect(stepCatorceFx([], play(wreck(0)), play(wreck(1)), LEVEL_3_4).filter((p) => p.kind === 'steam')).toHaveLength(1);
    for (const phase of ['clear', 'gameover'] as const) expect(stepCatorceFx([], play(wreck(0)), play(wreck(1), phase), LEVEL_3_4).filter((p) => p.kind === 'steam'), phase).toEqual([]);
  });

  it('GDD-BOS-04 a column of white steam rises from her valve to the top of the screen', () => {
    const states = lying(32, 1, 60);
    const out = drive(states);
    const born = births(out, 'steam');
    // At ages 1, 3, 5 ... 59: 30 puffs, none on the hit's step (age 0) nor on an even age.
    expect(born.map((b) => states[b.step + 1]!.age)).toEqual(Array.from({ length: 30 }, (_, k) => 2 * k + 1));
    expect(out[0]!.filter((p) => p.kind === 'steam' && p.age === 0).map((p) => p.i)).toEqual([0]);
    // The step into the defeat (her charge to defeated, age 0) and every step before it: none.
    const charge = she({ mode: 'charge', hits: 2, x: 32, dir: 1, age: 90 });
    expect(stepCatorceFx([], play(charge), play(states[0]!), LEVEL_3_4).filter((p) => p.kind === 'steam')).toEqual([]);
    for (const mode of ['rest', 'telegraph', 'charge', 'hurt'] as const) {
      expect(stepCatorceFx([], play(she({ mode, hits: 2, age: 20 })), play(she({ mode, hits: 2, age: 21 })), LEVEL_3_4).filter((p) => p.kind === 'steam'), mode).toEqual([]);
    }
    // Born over her middle stud: x 32 + 1.25 = 33.25 plus the table's offset, y 192 + 3 + 1 under the first looks, on to age 7, and 192 + 3 + 1.5 from age 8 (the wreck's looks).
    born.forEach(({ fx }, k) => {
      const age = 2 * k + 1;
      expect(fx, `puff ${k}`).toEqual({ kind: 'steam', x: 33.25 + STEAM_DX[k % 8]!, y: 195 + (age < 8 ? 1 : 1.5), vx: 0, vy: -STEAM_VY[k % 8]!, age: 0, dir: 1, i: k });
    });
    expect(born[3]!.fx.y).toBe(196); // age 7: defeated, 1 px
    expect(born[4]!.fx.y).toBe(196.5); // age 9: wreckCold, 1.5 px
    // No two neighbours alike in speed or place (L-120): the column never forms a straight line of equal puffs.
    for (let k = 1; k < born.length; k++) expect([born[k]!.fx.x === born[k - 1]!.fx.x, born[k]!.fx.vy === born[k - 1]!.fx.vy], `puff ${k}`).toEqual([false, false]);
    // Its frames by age: steam0 to age 9, steam1 from 10, steam2 from 25; it rises at its speed.
    const first = (age: number) => catorceFxLook({ ...born[0]!.fx, age });
    expect([0, 9, 10, 24, 25, 49].map((age) => first(age).look)).toEqual(['steam0', 'steam0', 'steam1', 'steam1', 'steam2', 'steam2']);
    expect([first(0), first(10), first(49)].map((l) => [l.x, l.y, l.flip])).toEqual([[33.25, 196, false], [33.25, 156, false], [33.25, 0, false]]);
    // It is gone on the step its bottom is above the top: puff 0 is at y 0 at age 49 and gone at 50, i.e. at her age 51 (born at 1); the next ones by their speeds.
    const alive = (k: number, age: number) => out[born[k]!.step + age]?.some((p) => p.kind === 'steam' && p.i === k) ?? false;
    expect([alive(0, 49), alive(0, 50)]).toEqual([true, false]);
    // Puff 1: 228 px/s is 3.8 px a step from 196: 196 - 3.8 n is below 0 from n = 52 (-1.6; n = 51 is 2.2).
    expect([alive(1, 51), alive(1, 52)]).toEqual([true, false]);
    // Puff 2 (252 px/s, 4.2 a step): 196 - 4.2 n < 0 from n = 47 (-1.4; 46 is 2.8).
    expect([alive(2, 46), alive(2, 47)]).toEqual([true, false]);
    // The first leaves 51 steps into her defeat, before the clear screen's 60; none lasts to its life of 90.
    expect(states[born[0]!.step + 1 + 50]!.age).toBe(51);
    // The most puffs on screen at once over her defeat, measured over her ages 1 to 60: 25 (reached at age 49, as puff 24 is born, and again on and off to age 57; 24 at 52 and at 58 to 60).
    const most = Math.max(...out.map((fx) => fx.filter((p) => p.kind === 'steam').length));
    expect(out.map((fx) => fx.filter((p) => p.kind === 'steam').length).indexOf(most) + 1).toBe(49);
    expect(most).toBe(25);
  });

  it('GDD-BOS-04 the steam is born only while she is defeated and the run is in play', () => {
    const [a, b] = [she({ mode: 'defeated', hits: 3, x: 32, dir: 1, age: 2 }), she({ mode: 'defeated', hits: 3, x: 32, dir: 1, age: 3 })];
    const fresh = (phase: RunState['phase']) => stepCatorceFx([], play(a), play(b, phase), LEVEL_3_4).filter((p) => p.kind === 'steam');
    expect(fresh('playing')).toHaveLength(1);
    // A run that is clear or over holds none, a respawn clears them all.
    expect(fresh('clear')).toEqual([]);
    expect(fresh('gameover')).toEqual([]);
    expect(fresh('respawning')).toEqual([]);
    const old: CatorceFx = { kind: 'steam', x: 30, y: 100, vx: 0, vy: -240, age: 5, dir: 1, i: 0 };
    expect(stepCatorceFx([old], play(a), play(b, 'respawning'), LEVEL_3_4)).toEqual([]);
    // Every other age: age 4 is not a birth.
    const c = she({ mode: 'defeated', hits: 3, x: 32, dir: 1, age: 4 });
    expect(stepCatorceFx([], play(b), play(c), LEVEL_3_4).filter((p) => p.kind === 'steam')).toEqual([]);
  });

  it('GDD-BOS-04 the steam is born at her valve mirrored when she faces left', () => {
    // At the right wall (x 448, her box 416 to 480) facing left: 1.25 px ahead of her middle (to the left): 446.75, its table's offset mirrored too; the same heights and speeds.
    const born = steamBirths(lying(448, -1, 12));
    expect(born.map((b) => b.fx.x)).toEqual([0, 1, 2, 3, 4, 5].map((k) => 446.75 - STEAM_DX[k]!));
    expect(born.map((b) => b.fx.y)).toEqual([196, 196, 196, 196, 196.5, 196.5]);
    expect(born.map((b) => b.fx.vy)).toEqual([0, 1, 2, 3, 4, 5].map((k) => -STEAM_VY[k]!));
    for (const { fx } of born) expect(fx).toMatchObject({ kind: 'steam', dir: -1, vx: 0 });
    // Facing right at the same wall: 448 + 1.25, then the offset -1 of puff 1.
    expect(steamBirths(lying(448, 1, 4)).map((b) => b.fx.x)).toEqual([449.25, 448.25]);
    // The steam stays between the walls: a puff at her left wall is born at x 31.75 or more (33.25 less the table's -1.5).
    for (const { fx } of steamBirths(lying(32, 1, 60))) expect([fx.x >= 0, fx.x <= 480]).toEqual([true, true]);
  });

  it("GDD-BOS-04 the steam's look rises from where it was born, bottom middle", () => {
    const p: CatorceFx = { kind: 'steam', x: 29, y: 196, vx: 0, vy: -228, age: 0, dir: 1, i: 1 };
    expect(catorceFxLook({ ...p, age: 10 })).toEqual({ look: 'steam1', x: 29, y: 196 - 38, flip: false });
    expect(catorceFxLook({ ...p, age: 30 })).toEqual({ look: 'steam2', x: 29, y: 196 - 114, flip: false });
    expect(CATORCE_FX.steam).toEqual({ every: 2, vy: STEAM_VY, dx: STEAM_DX, frames: [0, 10, 25], life: 90 });
    // Its life of 90 steps bounds a puff that never leaves the screen (one born low and slow): gone at age 90, there at 89.
    const slow: CatorceFx = { ...p, y: 220, vy: -1, age: 88 };
    expect(afterRest(slow)).toHaveLength(1);
    expect(afterRest({ ...slow, age: 89 })).toEqual([]);
    // Only the steam goes at the top of the screen: a smoke ring above it (a ring's bottom at y -50) is not culled by the steam's rule.
    const ring: CatorceFx = { kind: 'ring', x: 100, y: -50, vx: 0, vy: -15, age: 5, dir: 1, i: 0 };
    expect(stepCatorceFx([ring], play(she({ mode: 'rest' })), play(she({ mode: 'rest' })), LEVEL_3_4).filter((f) => f.kind === 'ring')).toHaveLength(1);
  });
});
