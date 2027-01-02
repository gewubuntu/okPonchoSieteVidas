import { describe, expect, it } from 'vitest';
import { BALAM, LIANA, STOMP, TILE } from '../config/tuning';
import { LEVEL_4_4 } from '../levels/level4-4';
import { balamAir, balamBox, balamCleared, balamStart, balamWorld, caughtVine, hurtBalam, isHarmless, isOpen, isRoaring, isTall, pillarsUp, pinLianas, roarStones, stepBalam, stuckFor, ventOpen, vineDown, type BalamAttack, type BalamMode, type BalamState, type Hold } from './balam';
import { spawn, type PlayerState } from './movement';

// GDD-BOS-05: Balam's own rules, on 4-4's arena: 30 x 17 tiles, the floor at y 240, the walls at x 16 and 464. The fight itself is in level4-4.test.ts.
const DEF = LEVEL_4_4.balam!;
const DEFS = LEVEL_4_4.lianas!;
const FREE = DEFS.map(() => ({ phase: 'free' as const }));
const jaguar = (hits: number, o: Partial<BalamState> = {}): BalamState => ({ ...balamStart(DEF, hits), ...o });
const cat = (x: number, y: number, o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(x, y), grounded: false, ...o });
/** Out of his way in every attack but the charge. */
const FAR = cat(240, 60);
const step = (b: BalamState, after: PlayerState = FAR, before: PlayerState = after) => stepBalam(DEF, b, { before, after, jumpHeld: false, defs: DEFS, lianas: FREE });
const run = (b: BalamState, n: number, player: PlayerState = FAR): BalamState => {
  let out = b;
  for (let i = 0; i < n; i++) out = step(out, player).balam;
  return out;
};
/** The modes he goes through in `n` steps with what he leaps at, each once per visit, and how long each lasts. */
const modes = (b: BalamState, n: number, player: PlayerState = FAR): string[] => {
  const seen: [BalamMode, BalamAttack, number][] = [[b.mode, b.attack, 0]];
  let s = b;
  for (let i = 0; i < n; i++) {
    s = step(s, player).balam;
    const at = seen.at(-1)!;
    if (s.mode === at[0]) at[2]++;
    else seen.push([s.mode, s.attack, 1]);
  }
  return seen.map(([mode, attack, steps]) => (mode === 'crouch' || mode === 'leap' || mode === 'stuck' ? `${mode} ${attack} ${steps}` : `${mode} ${steps}`));
};
/** What Poncho holds: the left wall, the middle liana, the breath. */
const HOLDS: Readonly<Record<Hold, PlayerState>> = {
  wall: cat(22, 120, { clinging: true, wallSide: -1 }),
  vine: cat(240, 200, { liana: 1 }),
  air: cat(240, 130, { gliding: true }),
};
const stuck = (hits: number, attack: BalamAttack, o: Partial<BalamState> = {}): BalamState => jaguar(hits, { mode: 'stuck', attack, x: 240, y: 240, ...o });
/** Lands on his top from 3 px over it. */
const stomp = (b: BalamState, deep = 1, x = b.x) => step(b, cat(x, balamBox(b).y0 + deep, { vy: 300 }), cat(x, balamBox(b).y0 - 3, { vy: 300 }));

/** Whether a touch of his side hurts. */
const touched = (b: BalamState): boolean => step(b, cat(b.x + 10, b.y - 4)).touch !== undefined;
const solid = (b: BalamState, col: number, row: number): boolean => balamWorld(LEVEL_4_4.world, DEF, b).solidTile(col, row);

const down = (b: BalamState): boolean[] => DEFS.map((_, i) => vineDown(b, i));

describe('GDD-BOS-05 his cycle', () => {
  it('GDD-BOS-05 wakes in 1 s and prowls from end to end, faster in each phase, in phase 3 on his side of the vent', () => {
    expect(modes(jaguar(0), BALAM.wakeSteps)).toEqual(['wake 59', 'prowl 1']);
    expect([0, 1, 2].map((hits) => Math.round(400 - run(jaguar(hits, { mode: 'prowl', x: 400 }), 60).x))).toEqual([50, 60, 70]);
    const xs = Array.from({ length: 239 }, (_, i) => run(jaguar(0, { mode: 'prowl', x: 60 }), i).x);
    expect([Math.min(...xs), Math.max(...xs) > 150]).toEqual([BALAM.minX, true]);
    const right = Array.from({ length: 239 }, (_, i) => run(jaguar(2, { mode: 'prowl', x: 400 }), i).x);
    expect(Math.min(...right)).toBe((DEF.slab.col1 + 1) * TILE + BALAM.width / 2);
  });

  it('GDD-BOS-05 marks a hold of 0.5 s without a break, crouches 0.5 s, leaps 0.5 s, is stuck and pulls free', () => {
    expect(modes(jaguar(0, { mode: 'prowl', x: 300 }), 114 + BALAM.stuckSteps.slash, HOLDS.wall).slice(0, 5)).toEqual(['prowl 30', 'crouch slash 30', 'leap slash 30', `stuck slash ${BALAM.stuckSteps.slash}`, 'free 20']);
    const broken = run(run(jaguar(0, { mode: 'prowl', x: 300 }), 29, HOLDS.wall), 1);
    expect(modes(broken, 29, HOLDS.wall)).toEqual(['prowl 29']);
    // Another wall is another hold.
    const across = run(run(jaguar(0, { mode: 'prowl', x: 300 }), 29, HOLDS.wall), 29, cat(90, 120, { clinging: true, wallSide: 1 }));
    expect([across.mode, across.held]).toEqual(['prowl', 29]);
  });

  it('GDD-BOS-05 phase 1: the slash under his feet, the charge, the roar, and the slash again; the place does not follow him', () => {
    const plan = (turn: number): BalamState => run(jaguar(0, { mode: 'prowl', x: 300, turn }), 31, HOLDS.wall);
    expect([0, 1, 2, 3].map((turn) => plan(turn).attack)).toEqual(['slash', 'charge', 'roar', 'slash']);
    expect([plan(0).to, plan(1).to, plan(2).to]).toEqual([{ x: 32, y: 120 + BALAM.under + BALAM.tall.height }, { x: 16 + BALAM.wallGap, y: 240 }, { x: 240, y: 240 }]);
    expect(run(plan(0), 60, cat(90, 60))).toMatchObject({ mode: 'stuck', x: 32, y: 120 + BALAM.under + BALAM.tall.height });
  });

  it('GDD-BOS-05 rushes the wall on Poncho\'s side once nobody has held on for 4 s, and is not stuck in it', () => {
    for (const [x, to] of [[100, 44], [400, 436]] as const) {
      const late = run(jaguar(0, { mode: 'prowl', x: 240 }), BALAM.patienceSteps, cat(x, 100));
      expect([late.mode, late.attack, late.to]).toEqual(['crouch', 'rush', { x: to, y: 240 }]);
      const rammed = run(late, BALAM.crouchSteps + BALAM.leapSteps, cat(x, 60));
      expect([rammed.mode, rammed.x, isOpen(rammed), stuckFor(rammed)]).toEqual(['stuck', to, false, BALAM.ripSteps]);
    }
  });
});

describe('GDD-BOS-05 the hit', () => {
  it('GDD-BOS-05 lands only while he is stuck, and only from above', () => {
    for (const attack of ['slash', 'charge', 'roar'] as const) expect(stomp(stuck(0, attack)).balam).toMatchObject({ hits: 1, mode: 'hurt' });
    for (const mode of ['prowl', 'crouch', 'leap', 'free'] as const) {
      const on = stomp(jaguar(0, { mode, x: 240, y: 240, from: { x: 240, y: 240 }, to: { x: 240, y: 240 } }), 4);
      expect([on.balam.hits, on.touch !== undefined], mode).toEqual([0, true]);
    }
    const b = stuck(0, 'slash');
    const side = cat(b.x + 18, b.y - 10, { vy: 300 });
    expect(step(b, side)).toMatchObject({ balam: { hits: 0 }, touch: b.x });
    const rising = cat(b.x, balamBox(b).y0 - 1, { vy: -200 });
    expect(step(b, rising, cat(b.x, balamBox(b).y0 + 2, { vy: -200 })).balam.hits).toBe(0);
  });

  it('GDD-BOS-05 hangs tall from a wall or a liana, then comes down to the floor, as low there as he prowls', () => {
    for (const [attack, hits, x, y, foot] of [['slash', 0, 32, 190, 44], ['vine', 1, 240, 218, 240]] as const) {
      const b = jaguar(hits, { mode: 'stuck', attack, face: -1, x, y, to: { x, y }, vine: 1 });
      expect([isTall(b), balamBox(b)], attack).toEqual([true, { x0: x - 16, x1: x + 16, y0: y - 60, y1: y }]);
      expect(run(b, BALAM.hangSteps), attack).toMatchObject({ x, y });
      const falling = run(b, BALAM.hangSteps + BALAM.dropSteps - 1);
      expect([isTall(falling), falling.y > y && falling.y < 240], attack).toEqual([true, true]);
      // In phase 3 he hangs there until he tears loose.
      expect(run({ ...b, hits: 2 }, BALAM.ripSteps - 1), attack).toMatchObject({ mode: 'stuck', x, y });
      const low = run(b, BALAM.hangSteps + BALAM.dropSteps);
      expect([isOpen(low), balamBox(low)], attack).toEqual([true, { x0: foot - 24, x1: foot + 24, y0: 208, y1: 240 }]);
      expect(run(b, BALAM.stuckSteps[attack] - 1), attack).toMatchObject({ mode: 'stuck', x: foot, y: 240 });
    }
    for (const b of [jaguar(0), stuck(0, 'charge'), stuck(0, 'roar'), stuck(2, 'spent')]) expect(balamBox(b)).toEqual({ x0: b.x - 24, x1: b.x + 24, y0: 208, y1: 240 });
  });

  it('GDD-BOS-05 low with his claws stuck a touch of him hurts nobody; landing, hanging, prowling and rushing it does', () => {
    for (const b of [stuck(0, 'charge', { age: 1 }), stuck(0, 'roar', { age: 1 }), stuck(0, 'slash', { age: 60, to: { x: 240, y: 200 } }), stuck(2, 'spent')]) expect([isHarmless(b), touched(b)], b.attack).toEqual([true, false]);
    for (const b of [stuck(0, 'slash', { to: { x: 240, y: 240 } }), stuck(0, 'rush'), stuck(2, 'air'), jaguar(0, { mode: 'prowl' })]) expect([isHarmless(b), touched(b)], `${b.mode} ${b.attack}`).toEqual([false, true]);
  });

  it('GDD-BOS-05 bounces Poncho off, and he springs to the far side, harmless until he prowls again', () => {
    const { balam, player, touch } = stomp(stuck(0, 'slash', { x: 32, y: 190 }));
    expect([player.vy, touch, balam.to.x]).toEqual([-STOMP.bounce, undefined, 336]);
    expect(hurtBalam(DEF, stuck(1, 'vine', { x: 344 })).to.x).toBe(144);
    for (const n of [0, 20, 39, 58]) {
      const b = run(balam, n);
      expect([b.mode, step(b, cat(b.x, b.y)).touch], `${n}`).toEqual(['hurt', undefined]);
    }
    expect(run(balam, BALAM.hurtSteps)).toMatchObject({ mode: 'prowl', x: 336, y: 240, turn: 0 });
  });

  it('GDD-BOS-01 the third defeats him, in his niche, and the level is clear 1 s later', () => {
    const done = stomp(stuck(2, 'spent', { x: 192 })).balam;
    expect(done).toMatchObject({ mode: 'defeated', hits: 3, to: { x: DEF.x, y: 240 } });
    expect([balamCleared(run(done, BALAM.defeatSteps - 1)), balamCleared(run(done, BALAM.defeatSteps))]).toEqual([false, true]);
    expect(run(done, 200)).toMatchObject({ mode: 'defeated', x: DEF.x, y: 240 });
  });
});

describe('GDD-BOS-05 his arena', () => {
  it('GDD-BOS-05 the pillars fall 0.5 s after his first hit, the slab breaks 0.5 s after his second', () => {
    const [one, two] = [hurtBalam(DEF, stuck(0, 'slash')), hurtBalam(DEF, stuck(1, 'vine'))];
    expect([pillarsUp(jaguar(0)), pillarsUp(run(one, 29)), pillarsUp(run(one, 30)), pillarsUp(jaguar(1))]).toEqual([true, true, false, false]);
    expect([ventOpen(jaguar(1)), ventOpen(run(two, 29)), ventOpen(run(two, 30)), ventOpen(jaguar(2))]).toEqual([false, false, true, true]);
    expect([solid(jaguar(0), 6, 5), solid(jaguar(1), 6, 5), solid(jaguar(1), 14, 15), solid(jaguar(2), 14, 15), solid(jaguar(2), 14, 16), solid(jaguar(2), 12, 15)]).toEqual([true, false, true, false, true, true]);
  });

  it('GDD-BOS-05, GDD-WLD-20 the air: the whole hall while he roars, the vent\'s from his second hit on, else none', () => {
    expect([balamAir(DEF, stuck(0, 'roar')), balamAir(DEF, stuck(0, 'slash')), balamAir(DEF, jaguar(1)), balamAir(DEF, jaguar(2))]).toEqual([[DEF.roar], [], [], [DEF.breath]]);
  });

  it('GDD-BOS-05, GDD-WLD-19 the lianas: none in phase 1, all three in phase 2, the outer two after; the one he hangs from is still', () => {
    expect([down(jaguar(0)), down(hurtBalam(DEF, stuck(0, 'slash'))), down(jaguar(1)), down(jaguar(2)), down(jaguar(3, { mode: 'defeated' }))]).toEqual([[false, false, false], [false, false, false], [true, true, true], [true, false, true], [true, false, true]]);
    expect(pinLianas(jaguar(1), FREE)).toEqual(FREE);
    expect(pinLianas(jaguar(0), FREE).map((l) => l.phase)).toEqual(['settling', 'settling', 'settling']);
    const on = stuck(1, 'vine', { vine: 2 });
    expect(caughtVine(on)).toBe(2);
    expect(pinLianas(on, [FREE[0]!, FREE[1]!, { phase: 'held', k: 30, dir: 1 }])[2]).toEqual({ phase: 'settling', k: 0, dir: 1, s: 0 });
    expect(LIANA.settleSteps).toBeGreaterThan(0);
  });

  it('GDD-BOS-05 the roar\'s stones fall down both chimneys, along all four walls, the whole roar long, and hit', () => {
    const seen = Array.from({ length: BALAM.roarSteps }, (_, age) => roarStones(DEF, stuck(0, 'roar', { age })));
    for (const x of DEF.stones) {
      const starts = seen.flatMap((stones, age) => (stones.some((s) => s.x === x && s.y === 2 * TILE) ? [age] : []));
      expect(starts.slice(0, 3).map((a) => a - starts[0]!), `${x}`).toEqual([0, BALAM.stone.everySteps, 2 * BALAM.stone.everySteps]);
    }
    expect(roarStones(DEF, stuck(0, 'slash', { age: 30 }))).toEqual([]);
    // Out of breath: no stones and no air, and his claws still stuck.
    const after = stuck(0, 'roar', { age: BALAM.roarSteps });
    expect([isRoaring(after), roarStones(DEF, after), balamAir(DEF, after), isOpen(after)]).toEqual([false, [], [], true]);
    const b = stuck(0, 'roar', { age: 30 });
    const s = roarStones(DEF, b)[0]!;
    expect(step(b, cat(s.x, s.y + 20)).touch).toBe(s.x);
  });
});

describe('GDD-BOS-05 phase 3', () => {
  it('GDD-BOS-05 tears loose at once, and each kind of hold he leaps at and misses goes out, once', () => {
    let b = jaguar(2, { mode: 'prowl', x: 360 });
    for (const [hold, missed] of [['wall', ['wall']], ['wall', ['wall']], ['air', ['wall', 'air']]] as const) {
      b = run({ ...b, mode: 'prowl', x: 360, y: 240 }, 31, HOLDS[hold]);
      expect(b.mode, hold).toBe('crouch');
      b = run(b, 60, FAR);
      expect([b.mode, b.missed, isOpen(b), stuckFor(b)], hold).toEqual(['stuck', missed, false, BALAM.ripSteps]);
    }
  });

  it('GDD-BOS-05 with all three out he falls to the vent\'s edge, touching nobody on the way, lies there 5 s, and has one back if nobody came', () => {
    const tired = jaguar(2, { mode: 'stuck', attack: 'air', x: 120, missed: ['wall', 'vine', 'air'] });
    expect(modes(tired, 20 + 30 + 300 + 20).slice(0, 4)).toEqual(['stuck air 19', 'leap spent 30', 'stuck spent 300', 'free 20']);
    const falling = run(tired, 30);
    expect([falling.attack, step(falling, cat(falling.x, falling.y - 4)).touch]).toEqual(['spent', undefined]);
    expect(run(tired, 60)).toMatchObject({ mode: 'stuck', x: DEF.slab.col0 * TILE - BALAM.width / 2, y: 240 });
    expect(run(tired, 60 + 300).missed).toEqual(['wall', 'vine']);
  });

  it('GDD-BOS-05 what calls him is the open poncho over the vent, not the air elsewhere nor a fall through it', () => {
    const from = jaguar(2, { mode: 'prowl', x: 400 });
    expect([run(from, 31, HOLDS.air).attack, run(from, 31, cat(240, 130)).mode, run(from, 31, cat(150, 130, { gliding: true })).mode]).toEqual(['air', 'prowl', 'prowl']);
    expect(run(jaguar(1, { mode: 'prowl', x: 400 }), 31, HOLDS.air).mode).toBe('prowl');
  });
});
