import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DIVE, GLIDE } from '../config/tuning';
import { ABILITY_OFF_TESTS } from './all-abilities.setup';
import { flatWorld, spawn, step } from './movement';

// L-024: the opt-out list of the all-abilities run names real tests, so a renamed or deleted test cannot leave a stale
// entry behind. (The setup's `Required<Abilities>` covers the other direction: a new ability must be switched on there.)
describe('L-024 the all-abilities run', () => {
  const sources = readdirSync(new URL('.', import.meta.url))
    .filter((f) => f.endsWith('.test.ts'))
    .map((f) => readFileSync(new URL(f, import.meta.url), 'utf8'));

  it('opts out only tests that exist, each with a reason', () => {
    expect(ABILITY_OFF_TESTS.size).toBeGreaterThan(0);
    for (const [name, reason] of ABILITY_OFF_TESTS) {
      const parts = name.split(' > ');
      // All in one file, each part after the one before it, as a describe's name comes before its tests'.
      const inOrder = (s: string) => parts.reduce((at, part) => (at < 0 ? -1 : s.indexOf(`'${part}'`, at)), 0) >= 0;
      expect(sources.some(inOrder), name).toBe(true);
      expect(reason.length).toBeGreaterThan(0);
    }
  });

  it.runIf(process.env['PONCHO_ALL_ABILITIES'] === '1')('switches the abilities on for a test that names none', () => {
    const falling = { ...spawn(0, 0), y: -400, vy: 300, grounded: false, jumpWasHeld: true, jumpHeldSteps: GLIDE.holdSteps };
    expect(step(falling, { move: 0, jumpHeld: true }, flatWorld(0)).gliding).toBe(true);
    // GDD-MOV-10: a press let go high in the air is a dive.
    const tapped = { ...falling, jumpHeldSteps: 1, airSteps: DIVE.minAirSteps };
    expect(step(tapped, { move: 0, jumpHeld: false }, flatWorld(0)).dive).toBe(1);
  });
});
