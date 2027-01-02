import { describe, expect, it } from 'vitest';
import { BALAM } from '../config/tuning';
import { LEVEL_4_4 } from '../levels/level4-4';
import { balamStart, hurtBalam, stepBalam, type BalamState } from '../sim/balam';
import { spawn, type PlayerState } from '../sim/movement';
import { balamSounds } from './balamSounds';

// GDD-BOS-05, GDD-AUD-02: what Balam's fight sounds like, over his own rules on 4-4's arena.
const DEF = LEVEL_4_4.balam!;
const WALL: PlayerState = { ...spawn(22, 120), grounded: false, clinging: true, wallSide: -1 };
const AWAY: PlayerState = { ...spawn(240, 40), grounded: false };
const jaguar = (hits: number, o: Partial<BalamState> = {}): BalamState => ({ ...balamStart(DEF, hits), ...o });
const said = (before: BalamState, after: BalamState, phase: 'playing' | 'respawning' = 'playing'): string[] =>
  balamSounds({ balam: before, phase }, { balam: after, phase: 'playing' }).map((s) => (s.semitones ? `${s.name} ${s.semitones}` : s.name));
/** Every sound of `n` steps from `b`, as "step name", with Poncho holding the left wall until he growls. */
const heard = (b: BalamState, n: number): string[] => {
  const all: string[] = [];
  let now = b;
  for (let i = 1; i <= n; i++) {
    const player = now.mode === 'prowl' ? WALL : AWAY;
    const next = stepBalam(DEF, now, { before: player, after: player, jumpHeld: false, defs: LEVEL_4_4.lianas!, lianas: [] }).balam;
    all.push(...said(now, next).map((s) => `${i} ${s}`));
    now = next;
  }
  return all;
};

describe('GDD-BOS-05 his sounds', () => {
  it('GDD-BOS-05 a growl as he crouches, 1 s before his claws go in; the roar in its place for the third', () => {
    const from = (turn: number): string[] => heard(jaguar(0, { mode: 'prowl', x: 300, turn }), 200);
    expect(from(0)).toEqual(['31 growl', '91 clawsIn', `${91 + BALAM.hangSteps + BALAM.dropSteps} land -5`]);
    expect(from(2)).toEqual(['31 growl', '91 roar', '148 roar -2']);
    // Nobody held on: he stops at the wall with no claws in it.
    expect(said(jaguar(0, { mode: 'leap', attack: 'rush', age: 29 }), jaguar(0, { mode: 'stuck', attack: 'rush' }))).toEqual(['land -5']);
    expect(heard(jaguar(2, { mode: 'prowl', x: 300 }), 92)[0]).toBe('31 growl 4');
  });

  it('GDD-BOS-05 a hit cracks him, what he held up falls half a second later, and he purrs once after the last', () => {
    for (const hits of [0, 1]) {
      const b = jaguar(hits, { mode: 'stuck' });
      expect(said(b, hurtBalam(DEF, b))).toEqual(['crust']);
      expect(heard(hurtBalam(DEF, b), BALAM.hurtSteps - 1)).toEqual(['30 rubble']);
    }
    const last = jaguar(2, { mode: 'stuck', attack: 'spent' });
    expect([said(last, hurtBalam(DEF, last)), heard(hurtBalam(DEF, last), 300)]).toEqual([['crust'], ['40 purr']]);
  });

  it('GDD-LIFE-02 nothing is heard of a step that does not start in play', () => {
    expect(said(jaguar(0, { mode: 'prowl' }), jaguar(0, { mode: 'crouch' }), 'respawning')).toEqual([]);
    expect(balamSounds({ phase: 'playing' }, { phase: 'playing' })).toEqual([]);
  });
});
