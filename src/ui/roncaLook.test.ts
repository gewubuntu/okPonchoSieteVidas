import { describe, expect, it } from 'vitest';
import { GRAVITY, HITBOX, RONCA, TILE } from '../config/tuning';
import { LEVEL_5_4 } from '../levels/level5-4';
import { spawn, type PlayerState } from '../sim/movement';
import { boils, clapperY, roncaStart, roncaWorld, type RoncaMode, type RoncaState } from '../sim/ronca';
import { beamBits, bellFrame, boilBits, breakBits, chainBits, clapperPose, leanAt, leanOf, poolRects, pourBits, ranOut, rattleBits, ringBits, RONCA_COLOURS, sipBits, skinAt, studBits, tollBits, waveBits, wouldRing, type RoncaBit } from './roncaLook';

// GDD-BOS-06: La Ronca as drawn, over 5-4's real arena.
const DEF = LEVEL_5_4.ronca!;
const bell = (hits: number, o: Partial<RoncaState> = {}): RoncaState => ({ ...roncaStart(DEF, hits), ...o });
const worldOf = (r: RoncaState) => roncaWorld(LEVEL_5_4.world, DEF, r);
const span = (bits: readonly RoncaBit[]) => ({ x0: Math.min(...bits.map((b) => b.x)), x1: Math.max(...bits.map((b) => b.x + b.w)), y0: Math.min(...bits.map((b) => b.y)), y1: Math.max(...bits.map((b) => b.y + b.h)) });
const still = { tilt: 0, dx: 0 };
const cat = (o: Partial<PlayerState>): PlayerState => ({ ...spawn(240, 150), grounded: false, ...o });
const lean = (hits: number, mode: RoncaMode, age: number, rung: number | null = null) => leanOf(bell(hits, { mode, age }), rung);
const skin = (r: RoncaState, x: number) => skinAt(r, x, 3);
const wave = (x: number, dir: -1 | 1) => waveBits(worldOf(bell(0)), DEF, bell(0, { waves: [{ x, dir }] }), 0);
const count = (mode: RoncaMode, bits: (r: RoncaState) => readonly RoncaBit[], hits = 0, age = 12) => bits(bell(hits, { mode, age })).length;
const rattle = (r: RoncaState) => rattleBits(r, r.surface);
/** Her age drawn on the first, sixth and last step of the wait after a lost life. */
const ages = (hits: number, mode: RoncaMode, age: number) => [0, 5, 47].map((waited) => ranOut(bell(hits, { mode, age }), waited).age);
const toll = (r: RoncaState) => tollBits(worldOf(r), DEF, r, 5);

const studs = (hits: number, o: Partial<RoncaState> = {}) => studBits(bell(hits, { mode: 'open', ...o }), 5, still);

describe('GDD-BOS-06 the bell drawn', () => {
  it('GDD-BOS-06 her frame says how her lip looks and how often she was rung; full of water she is dull and has no clapper to strike', () => {
    const frames = (hits: number, o: Partial<RoncaState> = {}) => [[false, false], [true, false], [false, true]].map(([hot, flash]) => bellFrame(bell(hits, o), hot!, flash!));
    expect([0, 1, 2, 3].map((hits) => frames(hits, { mode: 'open' }))).toEqual([[0, 3, 9], [1, 4, 10], [2, 5, 11], [2, 5, 11]]);
    const full = bell(1, { mode: 'slump' });
    expect([bellFrame(full, false, false), clapperPose(full, still, false, false)]).toEqual([7, null]);
    expect([[false, false], [true, false], [false, true]].map(([hot, flash]) => clapperPose(bell(0), still, hot!, flash!)!.frame)).toEqual([0, 1, 1]);
    // It swings against her lean.
    expect(clapperPose(bell(0), { tilt: 10, dx: 0 }, false, false)!.dx).toBeLessThan(0);
  });

  it('GDD-BOS-06 she leans over her lip, which stays where it is, the more the higher up', () => {
    const over = [0, 14, 28, 42, 56, 57].map((down) => leanAt({ tilt: 10, dx: 2 }, down));
    expect([over[0], over[4], over[5]]).toEqual([12, 2, 2]);
    over.slice(1).forEach((x, i) => expect(x).toBeLessThanOrEqual(over[i]!));
  });

  it('GDD-BOS-06 three studs in phase 3, one lit for each ring in a row; drops while she is full', () => {
    expect([studs(0), studs(1)]).toEqual([[], []]);
    for (const peal of [0, 1, 2]) expect(studs(2, { peal }).filter((b) => b.tone === 'hot' && b.w === 6)).toHaveLength(peal);
    expect(studs(2).filter((b) => b.tone === 'outline')).toHaveLength(3);
    expect(studs(1, { mode: 'slump' }).map((b) => b.tone)).toEqual(['water']);
  });

  it('GDD-BOS-06 uses only colours of her palette, in whole px, in every mode', () => {
    const modes: readonly [number, RoncaMode][] = [[0, 'slide'], [0, 'rattle'], [0, 'fall'], [0, 'wind'], [0, 'tremble'], [0, 'toll'], [0, 'sip'], [0, 'hurt'], [1, 'drink'], [1, 'slump'], [1, 'pour'], [1, 'open'], [2, 'break'], [2, 'bar'], [2, 'defeated']];
    for (const [hits, mode] of modes) {
      for (const age of [0, 7, 18, 50]) {
        const r = bell(hits, { mode, age, waves: [{ x: 200, dir: -1 }, { x: 280, dir: 1 }] });
        const bits = [
          ...studBits(r, age, leanOf(r, null)), ...chainBits(r, still), ...beamBits(DEF, r, age), ...breakBits(DEF, r), ...waveBits(worldOf(r), DEF, r, age),
          ...rattleBits(r, r.surface), ...tollBits(worldOf(r), DEF, r, age), ...sipBits(worldOf(r), r, age), ...boilBits(DEF, r, age), ...pourBits(r, age), ...ringBits(240, 60, age, 1),
        ];
        for (const b of bits) {
          expect(Object.hasOwn(RONCA_COLOURS, b.tone), `${mode} ${b.tone}`).toBe(true);
          expect(b.w > 0 && b.h > 0 && [b.x, b.y, b.w, b.h].every(Number.isInteger), `${mode} ${age} ${JSON.stringify(b)}`).toBe(true);
        }
      }
    }
  });

  it('GDD-BOS-06 shakes on her chain before a fall, trembles before a toll, swings after a ring, and hangs still between', () => {
    expect(new Set([0, 1, 2, 3].map((a) => lean(0, 'rattle', a).dx))).toEqual(new Set([2, -2]));
    expect(new Set([0, 1].map((a) => lean(0, 'tremble', a).dx))).toEqual(new Set([1, 0]));
    expect(lean(0, 'slide', 10)).toEqual(still);
    expect(Math.abs(lean(0, 'slide', 10, 6).tilt)).toBeGreaterThan(5);
    expect(lean(0, 'slide', 10, 200)).toEqual(still);
    // Phase 3: from step 70 of a bar, the hum's 30 steps.
    expect([69, 70].map((a) => lean(2, 'bar', a).dx)).toEqual([0, 1]);
  });
});

describe('GDD-BOS-06 her lip glows for a launch that will ring her', () => {
  const r = bell(0, { mode: 'dazed' });
  const line = RONCA.line[0];
  it('GDD-BOS-06 under her mouth, as fast as the climb that is left needs, and no slower', () => {
    const y = clapperY(r) + HITBOX.height + 40;
    const needs = Math.sqrt(line * line + 2 * GRAVITY.rising * 40);
    expect(wouldRing(cat({ x: r.x, y, vy: -needs - 1 }), r)).toBe(true);
    expect(wouldRing(cat({ x: r.x, y, vy: -needs + 1 }), r)).toBe(false);
  });
  it('GDD-BOS-06 not beside her, over her clapper, falling, or while she cannot be rung', () => {
    const p = { x: r.x, y: clapperY(r) + HITBOX.height + 10, vy: -500 };
    expect(wouldRing(cat(p), r)).toBe(true);
    expect(wouldRing(cat({ ...p, x: r.x + 60 }), r)).toBe(false);
    expect(wouldRing(cat({ ...p, y: clapperY(r) + HITBOX.height - 1 }), r)).toBe(false);
    expect(wouldRing(cat({ ...p, vy: 500 }), r)).toBe(false);
    expect(wouldRing(cat({ ...p, grounded: true }), r)).toBe(false);
    expect(wouldRing(cat(p), bell(0, { mode: 'hurt' }))).toBe(false);
  });
});

describe('GDD-BOS-06 the water and what crosses it', () => {
  it('GDD-BOS-06 is drawn from its surface to the ground, full, drunk and over the broken banks', () => {
    const inWater = (r: RoncaState, x: number, y: number) => poolRects(worldOf(r), DEF, r.surface).some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    const full = bell(0);
    expect([[240, 127], [240, 129], [240, 255], [240, 257]].map(([x, y]) => inWater(full, x!, y!))).toEqual([false, true, true, false]);
    // The banks stand out of it until they break.
    expect(inWater(full, 60, 140)).toBe(false);
    expect(inWater(bell(2, { mode: 'bar', raft: null }), 60, 140)).toBe(true);
    const low = bell(1);
    expect([191, 193].map((y) => inWater(low, 240, y))).toEqual([false, true]);
    // No two of its rectangles lie over each other: it is seen through, so an overlap would show.
    const rects = poolRects(worldOf(full), DEF, 128);
    for (const [i, a] of rects.entries()) for (const b of rects.slice(i + 1)) expect(a.x + a.w <= b.x || b.x + b.w <= a.x).toBe(true);
  });

  it('GDD-BOS-06 its skin rises to her as she sips, hollows as she drinks, and is thrown up a tile at most as it boils', () => {
    expect(skin(bell(0, { mode: 'sip', age: 30 }), 240)).toBeLessThan(-4);
    expect(Math.abs(skin(bell(0, { mode: 'sip', age: 30 }), 400))).toBeLessThanOrEqual(2);
    expect(skin(bell(1, { mode: 'drink', age: 30 }), 240)).toBeGreaterThan(5);
    const bar = (age: number) => bell(2, { mode: 'bar', raft: null, age });
    // Drawn down first, the warning, then up from wall to wall for as long as it hurts.
    expect(skin(bar(RONCA.boil.from - 1), 240)).toBeGreaterThanOrEqual(4);
    for (let age = 0; age < RONCA.barSteps; age++) {
      for (let x = 20; x < 460; x += 20) {
        if (boils(bar(age))) expect(skin(bar(age), x)).toBeLessThanOrEqual(-7);
        else expect(skin(bar(age), x)).toBeGreaterThanOrEqual(-2);
        expect(skin(bar(age), x)).toBeGreaterThanOrEqual(-TILE);
      }
    }
  });

  it('GDD-BOS-06 a wave is a tile high on what it runs over, curling the way it runs', () => {
    const right = span(wave(300, 1));
    expect(right.y1).toBe(128);
    expect(right.y0).toBe(128 - TILE);
    // Its foam reaches further back than ahead.
    expect(right.x1 - 300).toBeLessThan(300 - right.x0);
    const left = span(wave(300, -1));
    expect(300 - left.x0).toBe(right.x1 - 300);
    // On the bank it runs on the bank's top.
    expect(span(wave(60, -1)).y1).toBe(112);
  });

  it('GDD-BOS-06 each warning is drawn while it warns and not in the pause before it', () => {
    expect([count('rattle', rattle) > 0, count('slide', rattle)]).toEqual([true, 0]);
    expect([count('tremble', toll) > 0, count('toll', toll) > 0, count('slide', toll)]).toEqual([true, true, 0]);
    expect([0, RONCA.tollSteps - 1, RONCA.tollSteps].map((age) => count('toll', toll, 0, age) > 0)).toEqual([true, true, false]);
    expect([count('sip', (r) => sipBits(worldOf(r), r, 5)) > 0, count('slide', (r) => sipBits(worldOf(r), r, 5))]).toEqual([true, 0]);
    expect([count('pour', (r) => pourBits(r, 5), 1) > 0, count('slump', (r) => pourBits(r, 5), 1)]).toEqual([true, 0]);
  });

  it('GDD-BOS-06, GDD-LIFE-02 the toll or the boil that took a life runs out while he waits, and nothing else of hers moves on', () => {
    expect(ages(0, 'toll', 0)).toEqual([0, 5, RONCA.tollSteps]);
    expect(ages(2, 'bar', 3)).toEqual([3, 8, RONCA.tollSteps]);
    expect(ages(2, 'bar', RONCA.boil.from)).toEqual([50, 55, RONCA.boil.to]);
    for (const [hits, mode, age] of [[2, 'bar', RONCA.tollSteps], [2, 'bar', RONCA.boil.to], [0, 'tremble', 12], [0, 'fall', 4], [0, 'sip', 30]] as const) expect(ages(hits, mode, age), `${mode} ${age}`).toEqual([age, age, age]);
  });
});
