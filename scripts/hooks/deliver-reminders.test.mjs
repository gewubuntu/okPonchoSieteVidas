import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildPreInvocation } from './deliver-reminders.mjs';
import { enqueueReminder } from './hook-io.mjs';

const HOOK = fileURLToPath(new URL('./deliver-reminders.mjs', import.meta.url));

describe('deliver-reminders PreInvocation hook (Antigravity)', () => {
  it('injects queued reminders as systemMessage steps and returns {} when none exist or conversationId is invalid', () => {
    const out = JSON.parse(buildPreInvocation({ conversationId: 'conv-1' }, () => ['Check PR #4', 'Rewrite PR body']));
    expect(out).toEqual({
      injectSteps: [
        { systemMessage: { systemMessage: 'Check PR #4' } },
        { systemMessage: { systemMessage: 'Rewrite PR body' } },
      ],
    });
    expect(buildPreInvocation({ conversationId: 'conv-1' }, () => [])).toBe('{}');
    expect(buildPreInvocation({ conversationId: '' }, () => ['ignored'])).toBe('{}');
    expect(buildPreInvocation({ conversationId: 42 }, () => ['ignored'])).toBe('{}');
    expect(buildPreInvocation({}, () => ['ignored'])).toBe('{}');
    expect(buildPreInvocation(null, () => ['ignored'])).toBe('{}');
  });

  it('delivers queued reminders once via CLI and prints {} on empty or malformed input', () => {
    const id = `deliver-test-${process.pid}-${Date.now()}`;
    enqueueReminder(id, 'Review PR #99 before reporting ready.');
    const run = (stdin) => spawnSync(process.execPath, [HOOK], { input: stdin, encoding: 'utf8' });
    const first = run(JSON.stringify({ conversationId: id, invocationNum: 1 }));
    expect(first.status).toBe(0);
    expect(JSON.parse(first.stdout)).toEqual({
      injectSteps: [{ systemMessage: { systemMessage: 'Review PR #99 before reporting ready.' } }],
    });
    // Second invocation for the same conversation injects nothing.
    expect(run(JSON.stringify({ conversationId: id, invocationNum: 2 })).stdout).toBe('{}');
    const bad = run('not json');
    expect([bad.status, bad.stdout]).toEqual([0, '{}']);
  });
});
