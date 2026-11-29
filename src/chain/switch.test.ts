import { expect, it } from 'vitest';
import { CHAIN_FEATURES } from './switch';

it('GDD-CHAIN-01 the features are on under the tests', () => {
  expect(CHAIN_FEATURES).toBe(true);
});
