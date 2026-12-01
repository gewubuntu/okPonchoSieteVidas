import { describe, expect, it } from 'vitest';
import { chainTraces, missingOnProblem } from './switch-check.mjs';

describe('GDD-CHAIN-01 switch-check', () => {
  it('GDD-CHAIN-01 finds the marker in any text', () => {
    expect(chainTraces(['a', 'x"/api/v1/config"y'])).toEqual(['/api/v1/']);
    expect(chainTraces(['a', 'b'])).toEqual([]);
    // GDD-TEC-09: the scene's recording has a marker too.
    expect(chainTraces(['x{hiloCount:3}y'])).toEqual(['hiloCount']);
    expect(chainTraces(['/api/v1/', 'hiloCount'])).toEqual(['/api/v1/', 'hiloCount']);
    expect(chainTraces([])).toEqual([]);
    // The marker ends with its slash.
    expect(chainTraces(['/api/v2/', '/api/v1'])).toEqual([]);
  });

  it('GDD-CHAIN-01 the build with the switch on must hold every marker', () => {
    expect(missingOnProblem(['/api/v1/', 'hiloCount'])).toBeNull();
    // One marker gone (GDD-TEC-09's renamed, say): the other one alone does not pass.
    expect(missingOnProblem(['/api/v1/'])).toBe('the build with PONCHO_CHAIN=on lacks hiloCount, so the check cannot see it');
    expect(missingOnProblem(['hiloCount'])).toBe('the build with PONCHO_CHAIN=on lacks /api/v1/, so the check cannot see it');
    expect(missingOnProblem([])).toBe('the build with PONCHO_CHAIN=on lacks /api/v1/, hiloCount, so the check cannot see it');
  });

  it('GDD-CHAIN-01 importing the check runs no build', () => {
    // Its builds run only when it is executed directly, which sets the exit code.
    expect(process.exitCode).toBeUndefined();
  });
});
