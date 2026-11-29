import { describe, expect, it } from 'vitest';
import { chainOn } from './chain-switch.mjs';

/** Vite's command, PONCHO_CHAIN (undefined: unset), and whether the features are on. */
const CASES = [
  ['serve', undefined, true],
  ['build', undefined, false],
  ['build', 'on', true],
  ['serve', 'off', false],
  ['build', '', false],
  ['serve', '', true],
  ['build', 'ON', false],
  ['build', 'true', false],
  ['serve', 'no', true],
];

describe('GDD-CHAIN-01 the build switch', () => {
  it.each(CASES.map(([command, env, on]) => [command, env === undefined ? 'unset' : `=${env}`, on ? 'on' : 'off', env, on]))(
    'GDD-CHAIN-01 vite %s with PONCHO_CHAIN %s is %s',
    (command, _name, _state, env, on) => {
      expect(chainOn(command, env)).toBe(on);
    },
  );
});
