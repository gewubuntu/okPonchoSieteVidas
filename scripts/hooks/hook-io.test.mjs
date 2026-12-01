import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MAX_REMINDERS,
  enqueueReminder,
  hookCwd,
  isAntigravity,
  postToolOutput,
  preToolOutput,
  projectRoot,
  reminderFile,
  shellCommand,
  subagentLaunches,
  takeReminders,
} from './hook-io.mjs';

describe('hook-io adapter (Claude Code and Antigravity)', () => {
  it('detects Antigravity payloads without misclassifying Claude Code or bad input', () => {
    expect(isAntigravity({ toolCall: { name: 'run_command', args: { CommandLine: 'ls' } } })).toBe(true);
    expect(isAntigravity({ conversationId: 'v1/default/conv-1', workspacePaths: ['/repo'] })).toBe(true);
    expect(isAntigravity({ workspacePaths: ['/repo'] })).toBe(true);
    expect(isAntigravity({ tool_name: 'Bash', tool_input: { command: 'ls' } })).toBe(false);
    expect(isAntigravity({ tool_name: 'Bash', conversationId: 'x' })).toBe(false);
    expect(isAntigravity({})).toBe(false);
    expect(isAntigravity(null)).toBe(false);
  });

  it('extracts shell commands from both Bash and run_command', () => {
    expect(shellCommand({ tool_name: 'Bash', tool_input: { command: 'git status' } })).toBe('git status');
    expect(shellCommand({ toolCall: { name: 'run_command', args: { CommandLine: 'git push' } } })).toBe('git push');
    expect(shellCommand({ tool_name: 'Read', tool_input: { command: 'git push' } })).toBeNull();
    expect(shellCommand({ toolCall: { name: 'view_file', args: { CommandLine: 'git push' } } })).toBeNull();
    expect(shellCommand({ toolCall: { name: 'run_command', args: {} } })).toBeNull();
    expect(shellCommand(null)).toBeNull();
  });

  it('extracts subagent launches from both Agent and invoke_subagent', () => {
    expect(subagentLaunches({ tool_name: 'Agent', tool_input: { subagent_type: 'implementer', prompt: 'build .plans/a.md' } })).toEqual([
      { type: 'implementer', prompt: 'build .plans/a.md' },
    ]);
    expect(
      subagentLaunches({
        toolCall: {
          name: 'invoke_subagent',
          args: {
            Subagents: [
              { TypeName: 'research', Prompt: 'inspect' },
              { TypeName: 'implementer', Prompt: 'build .plans/b.md' },
            ],
          },
        },
      }),
    ).toEqual([
      { type: 'research', prompt: 'inspect' },
      { type: 'implementer', prompt: 'build .plans/b.md' },
    ]);
    expect(subagentLaunches({ toolCall: { name: 'invoke_subagent', args: { Subagents: [null, { TypeName: 'pr-reviewer', Prompt: 'local GDD audit' }] } } })).toEqual([
      { type: 'pr-reviewer', prompt: 'local GDD audit' },
    ]);
    expect(subagentLaunches({ tool_name: 'Bash', tool_input: {} })).toEqual([]);
    expect(subagentLaunches(null)).toEqual([]);
  });

  it('resolves working directory and project root across both platforms', () => {
    expect(hookCwd({ toolCall: { args: { Cwd: '/sub' } }, workspacePaths: ['/repo'] }, '/fallback')).toBe('/sub');
    expect(hookCwd({ workspacePaths: ['/repo'] }, '/fallback')).toBe('/repo');
    expect(hookCwd({ cwd: '/claude-cwd' }, '/fallback')).toBe('/claude-cwd');
    expect(projectRoot({ workspacePaths: ['/repo'] }, '/')).toBe('/repo');
  });

  it('formats PreToolUse output for Claude Code and Antigravity', () => {
    const claude = { tool_name: 'Bash', tool_input: { command: 'git push' } };
    const agy = { toolCall: { name: 'run_command', args: { CommandLine: 'git push' } } };
    expect(preToolOutput(claude, null, null)).toBe('');
    expect(JSON.parse(preToolOutput(claude, 'deny', 'bad'))).toEqual({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'bad' },
    });
    expect(JSON.parse(preToolOutput(agy, null, null))).toEqual({ decision: 'allow' });
    expect(JSON.parse(preToolOutput(agy, 'ask', 'check'))).toEqual({ decision: 'ask', reason: 'check' });
    expect(JSON.parse(preToolOutput(agy, 'deny', ''))).toEqual({ decision: 'deny' });
  });

  it('queues and drains Antigravity PostToolUse reminders once per conversation, safely hashing slashes and bounding size', () => {
    const dir = mkdtempSync(join(tmpdir(), 'poncho-hook-io-'));
    try {
      const id = 'v1/default/jetski_remote_agents/abc-123';
      expect(reminderFile(id, dir).startsWith(dir)).toBe(true);
      expect(reminderFile(id, dir).slice(dir.length + 1)).not.toContain('/');
      enqueueReminder(id, 'first reminder', dir);
      enqueueReminder(id, 'first reminder', dir); // deduplicated
      enqueueReminder(id, 'second reminder', dir);
      expect(takeReminders(id, dir)).toEqual(['first reminder', 'second reminder']);
      // Drained once: second read is empty.
      expect(takeReminders(id, dir)).toEqual([]);
      // Bounded at MAX_REMINDERS (L-106).
      for (let i = 0; i < MAX_REMINDERS + 5; i += 1) enqueueReminder(id, `msg-${i}`, dir);
      expect(takeReminders(id, dir)).toHaveLength(MAX_REMINDERS);
      // Corrupt file returns empty without throwing.
      writeFileSync(reminderFile(id, dir), 'not-json');
      expect(takeReminders(id, dir)).toEqual([]);
      // Empty conversationId or text does nothing.
      enqueueReminder('', 'ignored', dir);
      expect(takeReminders('', dir)).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('formats PostToolUse output for Claude Code and queues reminders for Antigravity', () => {
    const queued = [];
    const queue = (id, text) => queued.push([id, text]);
    expect(postToolOutput({ tool_name: 'Bash' }, null, queue)).toBe('');
    expect(JSON.parse(postToolOutput({ tool_name: 'Bash' }, 'note', queue))).toEqual({
      hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: 'note' },
    });
    expect(postToolOutput({ toolCall: { name: 'run_command' }, conversationId: 'c1' }, 'remind', queue)).toBe('{}');
    expect(queued).toEqual([['c1', 'remind']]);
    expect(postToolOutput({ toolCall: { name: 'run_command' }, conversationId: 'c1' }, null, queue)).toBe('{}');
    expect(queued).toHaveLength(1);
  });
});
