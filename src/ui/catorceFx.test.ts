import { describe, expect, it } from 'vitest';
import { CATORCE_FX } from '../config/tuning';
import { runBot } from '../levels/bots';
import { base, fightTasks } from '../levels/level3-4.drive';
import { LEVEL_3_4 } from '../levels/level3-4';
import { LEVEL_1_1 } from '../levels/level1-1';
import { catorceStart, moveCatorce, type CatorceMode, type CatorceState } from '../sim/catorce';
import { spawn } from '../sim/movement';
import type { RunState } from '../sim/run';
import { catorceFxLook, catorceTells, stepCatorceFx, studsBox, type CatorceFx } from './catorceFx';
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
      const run = all.slice(0, end + 1);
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
    ];
    const c = she({ mode: 'rest', x: 80, dir: 1, age: 10 });
    expect(stepCatorceFx(fx, play(c), play(c, 'playing'), LEVEL_3_4)).toHaveLength(4);
    expect(stepCatorceFx(fx, play(c), play(c, 'respawning'), LEVEL_3_4)).toEqual([]);
    // A level with no Catorce has none either.
    expect(stepCatorceFx(fx, { catorce: null, phase: 'playing' }, { catorce: null, phase: 'playing' }, LEVEL_1_1)).toEqual([]);
  });

  it('GDD-BOS-04 the effects have their looks in the sheet', () => {
    for (const age of [0, 5, 15, 25, 59]) {
      for (const kind of ['ring', 'puff', 'brake', 'dust'] as const) {
        const look = catorceFxLook({ kind, x: 100, y: 200, vx: 0, vy: -10, age, dir: 1, i: 0 }).look;
        expect(CATORCE_FX_LOOKS, `${kind} ${age}`).toContain(look);
      }
    }
    expect(CATORCE_FX.ringSteps).toBe(30);
    expect(CATORCE_FX.purga).toEqual({ w: 48, h: 12, steps: 4 });
    expect(CATORCE_FX.rock).toEqual({ steps: 4, px: 1 });
  });
});
