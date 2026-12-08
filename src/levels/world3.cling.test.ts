// GDD-PRG-01: 3-2, 3-3 and 3-4 with the wall cling on, as in every level once 3-4 is cleared (user, 2026-12-07: "Everywhere, accept skips
// (Recommended)"). Their bots are bound to their level constants, so the cling is turned on in `step` for this file only, as
// `glide-unlocked.setup.ts` turns the glide on; World 3's levels have the glide themselves. The kept records are not compared here.
import { describe, expect, it, vi } from 'vitest';
import type * as Movement from '../sim/movement';
import { startRun } from '../sim/run';
import { runBot } from './bots';
import { LEVEL_3_2 } from './level3-2';
import { bot as bot32, RIDE_KETSU, RIDE_KI, RIDE_SHO, RIDE_TEN } from './level3-2.drive';
import { LEVEL_3_3 } from './level3-3';
import { bot as bot33, RIDER } from './level3-3.drive';
import { LEVEL_3_4 } from './level3-4';
import { base, fightTasks } from './level3-4.drive';

vi.mock('../sim/movement', async (importOriginal) => {
  const m = await importOriginal<typeof Movement>();
  const step: typeof m.step = (prev, input, world, abilities, runSpeed) => m.step(prev, input, world, { ...abilities, wallCling: true }, runSpeed);
  return { ...m, step };
});

describe('GDD-PRG-01 World 3 with the wall cling unlocked', () => {
  it('GDD-PRG-01 3-2 with the wall cling unlocked the rider still reaches the exit losing no life', () => {
    const b = bot32([...RIDE_KI(), ...RIDE_SHO(), ...RIDE_TEN(), ...RIDE_KETSU()], startRun(LEVEL_3_2), 8000);
    expect(b.end.phase).toBe('clear');
    expect(b.lost).toEqual([]);
    expect(b.end.lives.lives).toBe(7);
    // He slides on the way: the cling is on.
    expect(b.states.some((r) => r.player.clinging === true)).toBe(true);
  });

  it('GDD-PRG-01 3-3 with the wall cling unlocked the rider still reaches the exit losing no life', () => {
    const b = bot33(RIDER(), startRun(LEVEL_3_3), 8000);
    expect(b.end.phase).toBe('clear');
    expect(b.lost).toEqual([]);
    expect(b.end.lives.lives).toBe(7);
    expect(b.states.some((r) => r.player.clinging === true)).toBe(true);
  });

  it('GDD-PRG-01 3-4 with the wall cling unlocked the fight is still won losing no life', () => {
    const b = runBot(fightTasks(), base(), LEVEL_3_4, 4000);
    expect(b.end.phase).toBe('clear');
    expect(b.lost).toEqual([]);
    expect(b.end.lives.lives).toBe(7);
    expect(b.end.catorce!.hits).toBe(3);
  });
});
