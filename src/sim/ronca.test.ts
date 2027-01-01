import { describe, expect, it } from 'vitest';
import { RONCA, TILE } from '../config/tuning';
import { LEVEL_5_4 } from '../levels/level5-4';
import { spawn, type PlayerState } from './movement';
import { banksGone, boils, echoes, floatWith, isDown, isFull, ringable, ringRonca, roncaSpawn, roncaStart, roncaTops, roncaWorld, saltTop, stepRonca, waveBox, waveFloor, type RoncaMode, type RoncaState } from './ronca';

// GDD-BOS-06: La Ronca's own rules, on 5-4's arena: 30 x 17 tiles, the pool's surface at y 128 full and 192 drunk, the banks' tops at 112, the
// steps' at 160, the floor at 256. The fight itself is in level5-4.test.ts.
const DEF = LEVEL_5_4.ronca!;
const WORLD = LEVEL_5_4.world;
const bell = (hits: number, o: Partial<RoncaState> = {}): RoncaState => ({ ...roncaStart(DEF, hits), ...o });
const cat = (x: number, y: number, o: Partial<PlayerState> = {}): PlayerState => ({ ...spawn(x, y), grounded: false, ...o });
const FAR = cat(440, 60);
/** Her state after `n` steps with nobody near her. */
const run = (r: RoncaState, n: number, player: PlayerState = FAR): RoncaState => {
  let out = r;
  for (let i = 0; i < n; i++) out = stepRonca(DEF, out, { before: player, after: player, tipped: false, world: roncaWorld(WORLD, DEF, out) }).ronca;
  return out;
};
/** The modes she goes through in `n` steps, each once per visit. */
const modes = (r: RoncaState, n: number): RoncaMode[] => {
  const seen = [r.mode];
  let s = r;
  for (let i = 0; i < n; i++) {
    s = run(s, 1);
    if (s.mode !== seen.at(-1)) seen.push(s.mode);
  }
  return seen;
};
const struck = (r: RoncaState, vy: number, x = r.x): ReturnType<typeof stepRonca> => {
  const under = r.y + RONCA.clapper + 32;
  return stepRonca(DEF, r, { before: cat(x, under + 3), after: cat(x, under - 3, { vy }), tipped: false, world: WORLD });
};
const touch = (r: RoncaState, player: PlayerState): number | undefined => stepRonca(DEF, r, { before: player, after: player, tipped: false, world: roncaWorld(WORLD, DEF, r) }).touch;
const breaking = (age: number): RoncaState => bell(2, { mode: 'break', age, raft: null });

describe('her attacks, in their order', () => {
  it('phase 1: she falls, tolls and sucks, and starts over', () => {
    expect(modes(bell(0), 1000).slice(0, 14)).toEqual(['slide', 'rattle', 'fall', 'wind', 'slide', 'tremble', 'toll', 'dazed', 'slide', 'lower', 'sip', 'wind', 'slide', 'rattle']);
  });
  it('phase 2: the wave before the echo, then the echo before the wave, and a slump after both', () => {
    expect(modes(bell(1), 1100).slice(0, 14)).toEqual(['slide', 'rattle', 'fall', 'low', 'tremble', 'toll', 'slump', 'wind', 'slide', 'tremble', 'toll', 'rattle', 'fall', 'slump']);
  });
  it('drinks the pool after her first ring and breaks everything after her second', () => {
    expect(modes(ringRonca(bell(0)), 300).slice(0, 4)).toEqual(['hurt', 'drink', 'wind', 'slide']);
    expect(run(ringRonca(bell(0)), RONCA.hurtSteps + RONCA.drinkSteps).surface).toBe(DEF.low);
    expect(modes(ringRonca(bell(1)), 300)).toEqual(['hurt', 'break', 'wait', 'bar']);
    expect(run(ringRonca(bell(1, { surface: 150 })), RONCA.hurtSteps + RONCA.breakSteps).surface).toBe(128);
  });
  it('follows him along her beam in phase 1, no further than its ends, and hangs in the middle in phase 2', () => {
    expect(run(bell(0), 30).x).toBe(270);
    expect(run(bell(0, { x: 320 }), 50).x).toBe(RONCA.maxX);
    expect(run(bell(1, { x: 200 }), 50).x).toBe(240);
  });
  it('drifts a tile a bar in phase 3, never more than two from the middle', () => {
    const xs = Array.from({ length: 9 }, (_, k) => run(bell(2, { mode: 'bar', raft: null, turn: k + 1 }), RONCA.driftSteps).x - 240);
    expect(xs.every((x) => Math.abs(Math.abs(x) - TILE) < 1e-6)).toBe(true);
    let r = bell(2, { mode: 'bar', raft: null, turn: 1 });
    let far = 0;
    for (let i = 0; i < 20 * RONCA.barSteps; i++) {
      r = run(r, 1);
      far = Math.max(far, Math.abs(r.x - 240));
    }
    expect(far).toBeCloseTo(2 * TILE, 6);
  });
});

describe('what rings her', () => {
  const HANGING = bell(0, { mode: 'dazed', age: 10 });

  it('takes 340 px/s in phases 1 and 2 and 520 in phase 3', () => {
    expect([struck(HANGING, -340), struck(HANGING, -339)].map((s) => s.struck)).toEqual(['ring', 'tunk']);
    const open = bell(1, { mode: 'open', surface: 128 });
    expect([struck(open, -340), struck(open, -339)].map((s) => s.struck)).toEqual(['ring', 'tunk']);
    const singing = bell(2, { mode: 'bar', age: 65, raft: null });
    expect([struck(singing, -520), struck(singing, -519)].map((s) => s.struck)).toEqual(['ring', 'tunk']);
  });
  it('takes any part of her mouth, and nothing beside it', () => {
    expect(struck(HANGING, -400, HANGING.x + 37).struck).toBe('ring');
    expect(struck(HANGING, -400, HANGING.x + 39).struck).toBeNull();
  });
  it('stops his rise under her, a tunk with a push down', () => {
    expect(struck(HANGING, -400).player).toMatchObject({ y: HANGING.y + RONCA.clapper + 32, vy: 0 });
    expect(struck(HANGING, -200).player).toMatchObject({ y: HANGING.y + RONCA.clapper + 32, vy: RONCA.tunkSpeed });
  });
  it('never rings her while she has the pool in her, only once it is poured out', () => {
    const phase2: readonly RoncaMode[] = ['slide', 'rattle', 'fall', 'low', 'tremble', 'toll', 'slump', 'wind'];
    expect(phase2.map((mode) => isFull(bell(1, { mode })))).toEqual(phase2.map(() => true));
    expect((['pour', 'open', 'drain'] as const).map((mode) => ringable(bell(1, { mode })))).toEqual([true, true, true]);
    expect((['hurt', 'break', 'defeated'] as const).map((mode) => ringable(bell(2, { mode })))).toEqual([false, false, false]);
  });
  it('counts three in a row in phase 3, each starting her next bar at once', () => {
    const one = ringRonca(bell(2, { mode: 'bar', age: 70, raft: null, turn: 4 }));
    expect(one).toMatchObject({ mode: 'bar', age: 0, peal: 1, hits: 2, turn: 5 });
    expect(ringRonca({ ...one, peal: 2 })).toMatchObject({ mode: 'defeated', hits: 3, peal: 3 });
  });
  it('takes back one of them for a bar nobody rings, never less than none', () => {
    const bars = bell(2, { mode: 'bar', age: 0, raft: null, turn: 1, peal: 1 });
    expect(run(bars, RONCA.barSteps)).toMatchObject({ mode: 'bar', age: 0, turn: 2, peal: 0 });
    expect(run(bars, 2 * RONCA.barSteps).peal).toBe(0);
  });
});

describe('what hurts', () => {
  it('is her fall, from any side', () => {
    const falling = bell(0, { mode: 'fall', age: 5 });
    expect(touch(falling, cat(240, 100, { vy: 100 }))).toBe(240);
    expect(touch(bell(0, { mode: 'dazed' }), cat(240, 40))).toBeUndefined();
  });
  it('is the echo in water, on stone and on a wall, for as long as she tolls', () => {
    const toll = bell(0, { mode: 'toll', age: 3 });
    expect(touch(toll, cat(400, 200, { swimming: true }))).toBe(240);
    expect(touch(toll, cat(48, 112, { grounded: true }))).toBe(240);
    expect(touch(toll, cat(22, 80, { clinging: true }))).toBe(240);
    expect(touch(toll, cat(400, 80))).toBeUndefined();
    const bar = (age: number): boolean => echoes(bell(2, { mode: 'bar', age, raft: null }));
    expect([0, RONCA.tollSteps - 1, RONCA.tollSteps].map(bar)).toEqual([true, true, false]);
  });
  it('is the skin of the water in the middle of a bar, from wall to wall, and not the deep', () => {
    const boiling = bell(2, { mode: 'bar', age: 50, raft: null });
    expect(boils(boiling)).toBe(true);
    expect(touch(boiling, cat(60, 144, { swimming: true }))).toBe(240);
    expect(touch(boiling, cat(60, 180, { swimming: true }))).toBeUndefined();
    expect(touch(boiling, cat(60, 100))).toBeUndefined();
  });
});

describe('the waves', () => {
  it('run out both ways from her lip over water, steps and banks, and end at the walls', () => {
    const fallen = run(bell(0, { mode: 'fall', age: RONCA.fallSteps - 1 }), 1);
    expect(fallen.waves).toEqual([{ x: 208, dir: -1 }, { x: 272, dir: 1 }]);
    expect(run(fallen, 10).waves).toEqual([{ x: 168, dir: -1 }, { x: 312, dir: 1 }]);
    expect(run(fallen, 60).waves).toEqual([]);
  });
  it('climb: over the full pool, onto a bank, and in the low pool over the step between', () => {
    const over = (r: RoncaState): (number | null)[] => [240, 100, 60, 8].map((x) => waveFloor(roncaWorld(WORLD, DEF, r), DEF, r, x));
    expect(over(bell(0))).toEqual([128, 128, 112, null]);
    expect(over(bell(1))).toEqual([192, 160, 112, null]);
    expect(waveBox(WORLD, DEF, bell(0), { x: 60, dir: 1 })).toEqual({ x0: 54, x1: 66, y0: 96, y1: 116 });
  });
});

describe('the water', () => {
  it('is what she leaves of it, with her pull in the sip and the salt in phase 3', () => {
    expect(roncaWorld(WORLD, DEF, bell(0)).waterAt!(240, 130)).toBe(128);
    expect(roncaWorld(WORLD, DEF, bell(1)).waterAt!(240, 130)).toBeNull();
    expect('cloudAt' in roncaWorld(WORLD, DEF, bell(0))).toBe(false);
    expect(roncaWorld(WORLD, DEF, bell(2)).cloudAt!(240, 200)).toBe(160);
    const sip = roncaWorld(WORLD, DEF, bell(0, { mode: 'sip', y: 128 }));
    expect([200, 280, 240].map((x) => sip.currentAt!(x, 150))).toEqual([RONCA.sipSpeed, -RONCA.sipSpeed, 0]);
    expect(sip.currentAt!(200, 128 + RONCA.sipDeep)).toBe(0);
  });
  it('wells up salt from the floor while the banks break', () => {
    expect([0, RONCA.breakAtSteps, 60].map((age) => saltTop(DEF, breaking(age)))).toEqual([null, null, 208]);
    expect([0, RONCA.breakAtSteps - 1, RONCA.breakAtSteps].map((age) => banksGone(breaking(age)))).toEqual([false, false, true]);
    expect(roncaWorld(WORLD, DEF, breaking(29)).solidTile(3, 7)).toBe(true);
    expect([[3, 7], [6, 12], [0, 5], [10, 16]].map(([c, r]) => roncaWorld(WORLD, DEF, breaking(30)).solidTile(c!, r!))).toEqual([false, false, true, true]);
  });
  it('takes a floating cat with it, lets a sinking one be, and sets one down on ground', () => {
    const floating = cat(240, 144, { swimming: true });
    expect(floatWith(floating, 128, 130, WORLD).y).toBe(146);
    expect(floatWith(floating, 128, 126, WORLD).y).toBe(142);
    expect(floatWith(cat(240, 200, { swimming: true }), 128, 126, WORLD).y).toBe(200);
    expect(floatWith(cat(240, 145, { swimming: true }), 128, 131, WORLD).y).toBe(147);
    expect(floatWith(cat(240, 100), 128, 130, WORLD).y).toBe(100);
    expect(floatWith(cat(96, 159, { swimming: true }), 143, 145, WORLD)).toMatchObject({ y: 160, grounded: true });
  });
});

describe('what he can stand on', () => {
  it('is her crown while she lies low in phase 2, and the raft until he leaves it', () => {
    expect(roncaTops(DEF, bell(0))).toEqual([]);
    const slumped = bell(1, { mode: 'slump', y: 200 });
    expect(isDown(slumped)).toBe(true);
    expect(roncaTops(DEF, slumped)).toEqual([{ x: 216, y: 144, w: 48 }]);
    // The echo that comes first in every other phrase she tolls from up on her beam.
    expect(isDown(bell(1, { mode: 'toll' }))).toBe(false);
    expect(roncaTops(DEF, bell(2))).toEqual([{ x: 120, y: 124, w: 48 }]);
    expect(roncaTops(DEF, bell(2, { raft: 1 }))).toEqual([]);
  });
  it('and the raft is where phase 3 starts again', () => {
    expect([0, 1, 2].map((hits) => roncaSpawn(DEF, bell(hits)))).toEqual([null, null, { x: 144, y: 124 }]);
    const left = run(bell(2), RONCA.raft.sinkSteps);
    expect(left.raft).toBe(RONCA.raft.sinkSteps);
    expect(run(left, 1).raft).toBeNull();
  });
});
