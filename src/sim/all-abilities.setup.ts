// L-024: the simulation tests run a second time (`npm run test:abilities`, in the gate) with every progression ability on,
// so a new ability meets every older rule's tests and a new rule meets every ability. A test that may not run with an
// ability on is listed in ABILITY_OFF_TESTS with its reason; `all-abilities.test.ts` fails when a listed test is gone.
import { expect, vi } from 'vitest';
import type * as Movement from './movement';
import type { Abilities } from './movement';

/** Every ability on. `Required` makes the typecheck fail here when a new ability is added and left out. */
export const ALL_ABILITIES = { glide: true, wallCling: true, dive: true } as const satisfies Required<Abilities>;

/** Full names (`describe > test`) of the tests that keep the abilities their own code gives. */
export const ABILITY_OFF_TESTS: ReadonlyMap<string, string> = new Map([
  ['GDD-MOV-08 wall cling > only with the ability', 'tests the ability off'],
  ['GDD-WLD-20 corrientes: the lift > GDD-WLD-20 only with the glide', 'tests the ability off'],
  ['GDD-MOV-08 wall kick > only with the ability: without it a jump in the air beside a wall does nothing', 'tests the ability off'],
  ['GDD-MOV-08 in a run > a level turns it on; left out, it is off', 'tests the ability off'],
  [
    'GDD-MOV-07 glide in a run > a level can turn the glide on (the sandbox does, until worlds unlock it, GDD-PRG-01); a level that does not, does not glide',
    'tests the ability off',
  ],
  ['GDD-MOV-10 the dive: the tap > GDD-MOV-10 only with the ability', 'tests the ability off'],
  ['GDD-MOV-10 the dive in a run > GDD-MOV-10 a stomp in a level without the dive keeps no note of the press', 'tests the ability off'],
  ['GDD-WLD-24 water: the salt under the cloud > GDD-WLD-24 without the dive no tap dives in the salt', 'tests the ability off'],
  [
    'GDD-WLD-10 awning: held rebounds, the hold ladder > a jump pressed in the 0.1 s buffer before the landing counts as held, even if let go before it',
    'the dive over awnings is written before its unlock (Open Question 72 (d))',
  ],
  ['GDD-WLD-05 moving block is solid on every side > its side is not a wall to cling to: no cling, no wall kick', 'a tap in the air now dives where the test taps'],
  [
    'GDD-WLD-05 jumping from a moving block (jump buffer, coyote time) > a press 3 steps before landing on it jumps on landing',
    'a tap in the air now dives where the test taps: a moving block is no dry ground (the dive over blocks is written before its unlock, Open Question 72 (d))',
  ],
  ['GDD-WLD-19 the let-go > GDD-WLD-19 the let-go is a jump only on a press the game saw', 'a tap in the air now dives where the test taps'],
  ['GDD-WLD-19 a hit takes him off the liana > GDD-WLD-19 after a hit takes him off, the air gives no jump', 'a tap in the air now dives where the test taps'],
  ['GDD-AUD-02 sound triggers > a wall kick plays jump', 'compares a wall kick with a bare world that has no wall cling'],
  ['GDD-MOV-02 and GDD-WLD-03 against real tiles > a running jump cannot cross a gap 6 tiles wide', 'holds jump while falling, so the glide carries him'],
  [
    'GDD-TEC-05 derived jump numbers (GDD section 4) > full jump at full run speed covers about 66 to 68 px, within one step of travel',
    'holds jump while falling, so the glide carries him',
  ],
  [
    'GDD-WLD-05 spring > a jump pressed just before landing (a timed press) > a press 6 or more steps early, or after the landing, gives the plain 480',
    'holds jump while falling, so the glide changes when he lands',
  ],
  ['GDD-WLD-10 awning: the chain > goes on from one awning to the next: 480 on A, then 540 on B', 'holds jump while falling, so the glide carries him past B'],
  ['GDD-WLD-10 awning: the other rules on the jump button (L-024) > wall cling off: the same press is the late press', 'tests the ability off'],
  ['GDD-TEC-09 record and replay > GDD-TEC-09 a replay adds the abilities of the header to the level', 'tests the ability off'],
]);

vi.mock('./movement', async (importOriginal) => {
  const m = await importOriginal<typeof Movement>();
  const step: typeof m.step = (prev, input, world, abilities, runSpeed) =>
    ABILITY_OFF_TESTS.has(expect.getState().currentTestName ?? '')
      ? m.step(prev, input, world, abilities, runSpeed)
      : m.step(prev, input, world, { ...ALL_ABILITIES, ...abilities }, runSpeed);
  return { ...m, step };
});
