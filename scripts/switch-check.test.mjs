import { describe, expect, it } from 'vitest';
import { chainTraces, missingOnProblem, MARKERS } from './switch-check.mjs';
import { CHAIN_TEXT } from '../src/chain/text';
import { TEXT } from '../src/ui/text';

describe('GDD-CHAIN-01 switch-check', () => {
  it('GDD-CHAIN-01 finds the marker in any text', () => {
    expect(chainTraces(['a', 'x"/api/v1/config"y'])).toEqual(['/api/v1/']);
    expect(chainTraces(['a', 'b'])).toEqual([]);
    // GDD-TEC-09: the scene's recording has a marker too.
    expect(chainTraces(['x{hiloCount:3}y'])).toEqual(['hiloCount']);
    // GDD-UI-06: the player screen's texts have one too, a property name of `CHAIN_TEXT`.
    expect(chainTraces(['x{connectWallet:"Connect"}y'])).toEqual(['connectWallet']);
    expect(chainTraces(['ze=[`account`,`hero`,`back`]'])).toEqual(['account']);
    expect(chainTraces(['/api/v1/', 'hiloCount', 'connectWallet', 'account'])).toEqual(['/api/v1/', 'hiloCount', 'connectWallet', 'account']);
    expect(chainTraces([])).toEqual([]);
    // The marker ends with its slash.
    expect(chainTraces(['/api/v2/', '/api/v1'])).toEqual([]);
  });

  it('GDD-CHAIN-01 the build with the switch on must hold every marker', () => {
    expect(missingOnProblem(['/api/v1/', 'hiloCount', 'connectWallet', 'account'])).toBeNull();
    // One marker gone (GDD-TEC-09's renamed, say): the others alone do not pass.
    expect(missingOnProblem(['/api/v1/', 'connectWallet', 'account'])).toBe('the build with PONCHO_CHAIN=on lacks hiloCount, so the check cannot see it');
    expect(missingOnProblem(['hiloCount', 'connectWallet', 'account'])).toBe('the build with PONCHO_CHAIN=on lacks /api/v1/, so the check cannot see it');
    expect(missingOnProblem(['/api/v1/', 'hiloCount', 'account'])).toBe('the build with PONCHO_CHAIN=on lacks connectWallet, so the check cannot see it');
    expect(missingOnProblem(['/api/v1/', 'hiloCount', 'connectWallet'])).toBe('the build with PONCHO_CHAIN=on lacks account, so the check cannot see it');
    expect(missingOnProblem([])).toBe('the build with PONCHO_CHAIN=on lacks /api/v1/, hiloCount, connectWallet, account, so the check cannot see it');
  });

  it("GDD-UI-06 the player module's marker is in no text and in no other marker (L-114)", () => {
    // The English text of `connectWallet` holds `wallet`, so that row name could not prove the build kept `src/chain/player.ts`: its marker
    // is a name that no text, no text key and no other marker holds.
    const texts = [...Object.values(CHAIN_TEXT), ...Object.values(TEXT)].flatMap((table) => [...Object.keys(table), ...Object.values(table).map(String)]);
    expect(texts.filter((text) => text.includes('account'))).toEqual([]);
    expect(MARKERS.filter((marker) => marker !== 'account' && (marker.includes('account') || 'account'.includes(marker)))).toEqual([]);
    expect(MARKERS).toContain('account');
  });

  it('GDD-CHAIN-01 importing the check runs no build', () => {
    // Its builds run only when it is executed directly, which sets the exit code.
    expect(process.exitCode).toBeUndefined();
  });
});
