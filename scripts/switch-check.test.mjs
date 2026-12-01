import { describe, expect, it } from 'vitest';
import { chainTraces, missingOnProblem } from './switch-check.mjs';

describe('GDD-CHAIN-01 switch-check', () => {
  it('GDD-CHAIN-01 finds the marker in any text', () => {
    expect(chainTraces(['a', 'x"/api/v1/config"y'])).toEqual(['/api/v1/']);
    expect(chainTraces(['a', 'b'])).toEqual([]);
    // GDD-TEC-09: the scene's recording has a marker too.
    expect(chainTraces(['x{hiloCount:3}y'])).toEqual(['hiloCount']);
    // GDD-UI-06: the player screen's texts have one too, a property name of `CHAIN_TEXT`.
    expect(chainTraces(['x{connectWallet:"Connect"}y'])).toEqual(['connectWallet']);
    expect(chainTraces(['ze=[`wallet`,`hero`,`back`]'])).toEqual(['wallet']);
    expect(chainTraces(['/api/v1/', 'hiloCount', 'connectWallet', 'wallet'])).toEqual(['/api/v1/', 'hiloCount', 'connectWallet', 'wallet']);
    expect(chainTraces([])).toEqual([]);
    // The marker ends with its slash.
    expect(chainTraces(['/api/v2/', '/api/v1'])).toEqual([]);
  });

  it('GDD-CHAIN-01 the build with the switch on must hold every marker', () => {
    expect(missingOnProblem(['/api/v1/', 'hiloCount', 'connectWallet', 'wallet'])).toBeNull();
    // One marker gone (GDD-TEC-09's renamed, say): the others alone do not pass.
    expect(missingOnProblem(['/api/v1/', 'connectWallet', 'wallet'])).toBe('the build with PONCHO_CHAIN=on lacks hiloCount, so the check cannot see it');
    expect(missingOnProblem(['hiloCount', 'connectWallet', 'wallet'])).toBe('the build with PONCHO_CHAIN=on lacks /api/v1/, so the check cannot see it');
    expect(missingOnProblem(['/api/v1/', 'hiloCount', 'wallet'])).toBe('the build with PONCHO_CHAIN=on lacks connectWallet, so the check cannot see it');
    expect(missingOnProblem(['/api/v1/', 'hiloCount', 'connectWallet'])).toBe('the build with PONCHO_CHAIN=on lacks wallet, so the check cannot see it');
    expect(missingOnProblem([])).toBe('the build with PONCHO_CHAIN=on lacks /api/v1/, hiloCount, connectWallet, wallet, so the check cannot see it');
  });

  it('GDD-CHAIN-01 importing the check runs no build', () => {
    // Its builds run only when it is executed directly, which sets the exit code.
    expect(process.exitCode).toBeUndefined();
  });
});
