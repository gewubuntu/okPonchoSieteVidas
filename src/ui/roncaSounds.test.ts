import { describe, expect, it } from 'vitest';
import { HITBOX, RONCA } from '../config/tuning';
import { LEVEL_5_4 } from '../levels/level5-4';
import { spawn, type PlayerState } from '../sim/movement';
import { clapperY, ringRonca, roncaStart, roncaWorld, stepRonca, type RoncaState } from '../sim/ronca';
import { roncaSounds } from './roncaSounds';

// GDD-BOS-06, GDD-AUD-02: what La Ronca's fight sounds like, over her own rules on 5-4's arena, with Poncho out of her way.
const DEF = LEVEL_5_4.ronca!;
const FAR: PlayerState = { ...spawn(440, 60), grounded: false };
const bell = (hits: number, o: Partial<RoncaState> = {}): RoncaState => ({ ...roncaStart(DEF, hits), ...o });
const shot = (ronca: RoncaState, player: PlayerState = FAR, phase: 'playing' | 'respawning' = 'playing') => ({ ronca, player, phase });
const said = (sounds: ReturnType<typeof roncaSounds>): string[] => sounds.map((s) => (s.semitones === undefined ? s.name : `${s.name} ${s.semitones}`));
/** Every sound of `n` steps from `r`, as "step name", the step that ends in her state after it being 1. */
const heard = (r: RoncaState, n: number): string[] => {
  const all: string[] = [];
  let now = r;
  for (let i = 1; i <= n; i++) {
    const next = stepRonca(DEF, now, { before: FAR, after: FAR, tipped: false, world: roncaWorld(LEVEL_5_4.world, DEF, now) }).ronca;
    all.push(...said(roncaSounds(shot(now), shot(next))).map((s) => `${i} ${s}`));
    now = next;
  }
  return all;
};
const ring = (r: RoncaState) => said(roncaSounds(shot(r), shot(ringRonca(r))));

describe('GDD-BOS-06 her sounds', () => {
  it('GDD-BOS-06 phase 1: the chain, then the boom; the hum, then the toll; the beam, then two gulps', () => {
    // 60 to slide, 30 and 12 to fall, 100 to wind; 60, 30, 20, 100 for the echo; 60, 30, 120 for the sip.
    expect(heard(bell(0), 600)).toEqual(['60 rattle', '102 bellFall', '262 hum', '292 toll', '472 creak', '502 sip', '556 sip', '610 sip'].filter((s) => parseInt(s, 10) <= 600));
  });

  it('GDD-BOS-06 phase 2: both warnings of a phrase are heard, in the order they come', () => {
    const names = heard(bell(1), 1000).map((s) => s.split(' ')[1]);
    expect(names.slice(0, 8)).toEqual(['rattle', 'bellFall', 'hum', 'toll', 'hum', 'toll', 'rattle', 'bellFall']);
  });

  it('GDD-BOS-06 phase 3: a bar is the boil, the hum and her own toll', () => {
    const r = bell(2, { mode: 'bar', raft: null, turn: 1, age: 0 });
    expect(heard(r, 200)).toEqual(['45 boil', '75 hum', '100 toll', '145 boil', '175 hum', '200 toll']);
  });

  it('GDD-BOS-06 her true rings: cracked, hoarse, then the peal, pure and climbing to her note', () => {
    expect(ring(bell(0))).toEqual(['ringCracked']);
    expect(ring(bell(1))).toEqual(['ringHoarse']);
    const bar = (peal: number) => bell(2, { mode: 'bar', raft: null, turn: 3, age: 70, peal });
    expect([0, 1, 2].flatMap((p) => ring(bar(p)))).toEqual(['ringPure -7', 'ringPure -3', 'ringPure 0']);
  });

  it('GDD-BOS-06 after her first ring she drinks the pool, and after her second the banks break', () => {
    expect(heard(ringRonca(bell(0)), RONCA.hurtSteps + RONCA.drinkSteps)).toEqual([`${RONCA.hurtSteps + RONCA.drinkSteps / 2} sip`]);
    expect(heard(ringRonca(bell(1)), RONCA.hurtSteps + RONCA.breakSteps)).toEqual([`${RONCA.hurtSteps + RONCA.breakAtSteps} crust`]);
  });

  it('GDD-BOS-06 tipped she pours, and a launch too slow is a dull tunk', () => {
    const down = bell(1, { mode: 'slump', y: DEF.low + RONCA.slumpUnder, age: 20 });
    expect(said(roncaSounds(shot(down), shot({ ...down, mode: 'pour', age: 0 })))).toEqual(['pour']);
    const r = bell(0, { mode: 'dazed', age: 20 });
    const next = { ...r, age: 21 };
    const hat = clapperY(r) + HITBOX.height;
    const rising = { ...FAR, x: r.x, y: hat + 3, vy: -200 };
    expect(said(roncaSounds(shot(r, rising), shot(next, { ...rising, y: hat, vy: RONCA.tunkSpeed })))).toEqual(['tunk']);
    // Falling through the same place, or rising past her, says nothing.
    expect(said(roncaSounds(shot(r, { ...rising, vy: 56 }), shot(next, { ...rising, y: hat, vy: RONCA.tunkSpeed })))).toEqual([]);
    expect(said(roncaSounds(shot(r, rising), shot(next, { ...rising, y: hat, vy: -180 })))).toEqual([]);
  });

  it('GDD-BOS-06 says nothing while a lost life waits, nor in a level without her', () => {
    const a = bell(0, { age: RONCA.slideSteps - 1 });
    const b = { ...a, mode: 'rattle' as const, age: 0 };
    expect(said(roncaSounds(shot(a), shot(b)))).toEqual(['rattle']);
    expect(roncaSounds(shot(a, FAR, 'respawning'), shot(b))).toEqual([]);
    expect(roncaSounds({ phase: 'playing', player: FAR }, { phase: 'playing', player: FAR })).toEqual([]);
  });
});
