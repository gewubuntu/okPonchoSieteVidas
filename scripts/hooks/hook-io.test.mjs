import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MAX_REMINDERS,
  enqueueReminder,
  hookCwd,
  isAntigravity,
  NONE_RAN,
  postToolOutput,
  preToolOutput,
  projectRoot,
  reasonShown,
  reminderFile,
  shellCommand,
  subagentLaunches,
  takeReminders,
  workspaceRoot,
} from './hook-io.mjs';

describe('hook-io adapter (Claude Code and Antigravity)', () => {
  it('detects Antigravity payloads without misclassifying Claude Code or bad input', () => {
    expect(isAntigravity({ toolCall: { name: 'run_command', args: { CommandLine: 'ls' } } })).toBe(true);
    expect(isAntigravity({ conversationId: 'v1/default/conv-1' })).toBe(true);
    expect(isAntigravity({ workspacePaths: ['/repo'] })).toBe(true);
    expect(isAntigravity({ tool_name: 'Bash', tool_input: { command: 'ls' } })).toBe(false);
    expect(isAntigravity({ tool_name: 'Bash', conversationId: 'x' })).toBe(false);
    expect(isAntigravity({})).toBe(false);
    expect(isAntigravity('not-an-object')).toBe(false);
    expect(isAntigravity(null)).toBe(false);
  });

  it('extracts shell commands from both Bash and run_command and rejects non-string commands', () => {
    expect(shellCommand({ tool_name: 'Bash', tool_input: { command: 'git status' } })).toBe('git status');
    expect(shellCommand({ toolCall: { name: 'run_command', args: { CommandLine: 'git push' } } })).toBe('git push');
    expect(shellCommand({ tool_name: 'Bash', tool_input: { command: 42 } })).toBeNull();
    expect(shellCommand({ toolCall: { name: 'run_command', args: { CommandLine: 42 } } })).toBeNull();
    expect(shellCommand({ tool_name: 'Read', tool_input: { command: 'git push' } })).toBeNull();
    expect(shellCommand({ toolCall: { name: 'view_file', args: { CommandLine: 'git push' } } })).toBeNull();
    expect(shellCommand({ toolCall: { name: 'run_command', args: {} } })).toBeNull();
    expect(shellCommand(null)).toBeNull();
  });

  it('extracts subagent launches from both Agent and invoke_subagent and skips invalid entries', () => {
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
    expect(subagentLaunches({ toolCall: { name: 'invoke_subagent', args: { Subagents: [null, 'str', { TypeName: 'pr-reviewer', Prompt: 'local GDD audit' }] } } })).toEqual([
      { type: 'pr-reviewer', prompt: 'local GDD audit' },
    ]);
    expect(subagentLaunches({ toolCall: { name: 'invoke_subagent', args: { Subagents: 'not-an-array' } } })).toEqual([]);
    expect(subagentLaunches({ tool_name: 'Bash', tool_input: {} })).toEqual([]);
    expect(subagentLaunches(null)).toEqual([]);
  });

  it('picks the repository workspace in multi-workspace Antigravity sessions without guessing across unrelated folders (L-112)', () => {
    const noGit = () => false;
    expect(workspaceRoot(null, '/repo', noGit)).toBeUndefined();
    expect(workspaceRoot({ workspacePaths: 'not-array' }, '/repo', noGit)).toBeUndefined();
    expect(workspaceRoot({ workspacePaths: ['', 42] }, '/repo', noGit)).toBeUndefined();
    // Exact match with the hook's own repo root wins over earlier workspaces (even if earlier ones are git repos).
    expect(workspaceRoot({ workspacePaths: ['/home/antigravity', '/repo'] }, '/repo', () => true)).toBe('/repo');
    // Otherwise, a unique git repo in workspacePaths is chosen.
    expect(workspaceRoot({ workspacePaths: ['/home/antigravity', '/tmp/worktree'] }, '/repo', (p) => p === '/tmp/worktree')).toBe('/tmp/worktree');
    // Ambiguous multiple git repos or multiple non-repo workspaces return undefined rather than guessing.
    expect(workspaceRoot({ workspacePaths: ['/a', '/b'] }, '/repo', () => true)).toBeUndefined();
    expect(workspaceRoot({ workspacePaths: ['/a', '/b'] }, '/repo', noGit)).toBeUndefined();
    // A single workspace entry is unambiguous even if it does not exist on disk.
    expect(workspaceRoot({ workspacePaths: ['/only'] }, '/repo', noGit)).toBe('/only');
  });

  it('resolves working directory and project root across both platforms including multi-workspace, CLAUDE_PROJECT_DIR and fallback', () => {
    expect(hookCwd({ toolCall: { args: { Cwd: '/sub' } }, workspacePaths: ['/repo'] }, '/fallback', '/env', '/repo')).toBe('/sub');
    expect(hookCwd({ workspacePaths: ['/home/antigravity', '/repo'] }, '/fallback', '/env', '/repo')).toBe('/repo');
    expect(hookCwd({ workspacePaths: ['/repo'] }, '/fallback', '/env', '/other')).toBe('/repo');
    expect(hookCwd({ cwd: '/claude-cwd' }, '/fallback', '/env')).toBe('/claude-cwd');
    expect(hookCwd({}, '/fallback', '/env')).toBe('/env');
    expect(hookCwd({}, '/fallback', '')).toBe('/fallback');
    expect(projectRoot({ workspacePaths: ['/home/antigravity', '/repo'] }, '/', '/env', '/repo')).toBe('/repo');
    expect(projectRoot({ workspacePaths: ['/other', '/another'] }, '/', '', '/repo')).toBe('/');
    expect(projectRoot({ workspacePaths: ['/repo'] }, '/', '/env', '/other')).toBe('/repo');
    expect(projectRoot({}, '/', '/env')).toBe('/env');
    expect(projectRoot({}, '/fallback', '')).toBe('/fallback');
  });

  it('formats PreToolUse output for Claude Code and Antigravity (mapping ask to force_ask)', () => {
    const claude = { tool_name: 'Bash', tool_input: { command: 'git push' } };
    const agy = { toolCall: { name: 'run_command', args: { CommandLine: 'git push' } } };
    expect(preToolOutput(claude, null, null)).toBe('');
    expect(JSON.parse(preToolOutput(claude, 'deny', 'bad'))).toEqual({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `bad ${NONE_RAN}` },
    });
    expect(JSON.parse(preToolOutput(claude, 'ask', 'check'))).toEqual({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: 'check' },
    });
    expect(JSON.parse(preToolOutput(agy, null, null))).toEqual({ decision: 'allow' });
    expect(JSON.parse(preToolOutput(agy, 'ask', 'check'))).toEqual({ decision: 'force_ask', reason: 'check' });
    expect(JSON.parse(preToolOutput(agy, 'deny', ''))).toEqual({ decision: 'deny' });
  });

  it('L-085 ends a denied shell command with the sentence that none of it ran, on both platforms', () => {
    const claude = { tool_name: 'Bash', tool_input: { command: 'cat > msg <<EOF\nx\nEOF\nnode scripts/check.mjs && git commit -F msg' } };
    const agy = { toolCall: { name: 'run_command', args: { CommandLine: 'git commit -m x' } } };
    expect(NONE_RAN).toMatch(/^None of this command ran: re-run every part of it .*\(L-085\)\.$/);
    expect(reasonShown(claude, 'deny', 'no audit')).toBe(`no audit ${NONE_RAN}`);
    expect(JSON.parse(preToolOutput(agy, 'deny', 'no audit'))).toEqual({ decision: 'deny', reason: `no audit ${NONE_RAN}` });
  });

  it('L-085 leaves an ask as given: the command runs whole once the user allows it', () => {
    expect(reasonShown({ tool_name: 'Bash', tool_input: { command: 'git push' } }, 'ask', 'main moved')).toBe('main moved');
  });

  it('L-085 leaves a denial of a tool that is no shell command as given: an Agent launch has no other parts', () => {
    expect(reasonShown({ tool_name: 'Agent', tool_input: { subagent_type: 'implementer', prompt: 'x' } }, 'deny', 'no plan')).toBe('no plan');
  });

  it('L-085 leaves a denial with no reason without one', () => {
    expect(reasonShown({ tool_name: 'Bash', tool_input: { command: 'git push' } }, 'deny', '')).toBe('');
  });

  it('queues and drains Antigravity PostToolUse reminders once per conversation, filtering bad items, bounding size, and never throwing on write failure', () => {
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
      // Corrupt and mixed queue files filter out non-strings and empty strings.
      writeFileSync(reminderFile(id, dir), JSON.stringify([42, '', 'kept']));
      expect(takeReminders(id, dir)).toEqual(['kept']);
      writeFileSync(reminderFile(id, dir), JSON.stringify({ not: 'array' }));
      expect(takeReminders(id, dir)).toEqual([]);
      writeFileSync(reminderFile(id, dir), 'not-json');
      expect(takeReminders(id, dir)).toEqual([]);
      // Non-string or empty conversationId / text are ignored and never read/written.
      enqueueReminder(123, 'ignored', dir);
      enqueueReminder('', 'ignored', dir);
      expect(existsSync(reminderFile(123, dir))).toBe(false);
      expect(existsSync(reminderFile('', dir))).toBe(false);
      writeFileSync(reminderFile(123, dir), JSON.stringify(['should-not-read']));
      writeFileSync(reminderFile('', dir), JSON.stringify(['should-not-read']));
      expect(takeReminders(123, dir)).toEqual([]);
      expect(takeReminders('', dir)).toEqual([]);
      const id2 = 'fresh-conv';
      enqueueReminder(id2, 99, dir);
      enqueueReminder(id2, '', dir);
      expect(existsSync(reminderFile(id2, dir))).toBe(false);
      // Unwritable/missing directory never throws.
      expect(() => enqueueReminder(id, 'ignored', join(dir, 'no-such-subdir'))).not.toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('formats PostToolUse output for Claude Code and queues reminders for Antigravity only with string conversationId', () => {
    const queued = [];
    const queue = (id, text) => queued.push([id, text]);
    expect(postToolOutput({ tool_name: 'Bash' }, null, queue)).toBe('');
    expect(JSON.parse(postToolOutput({ tool_name: 'Bash' }, 'note', queue))).toEqual({
      hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: 'note' },
    });
    expect(postToolOutput({ toolCall: { name: 'run_command' }, conversationId: 'c1' }, 'remind', queue)).toBe('{}');
    expect(queued).toEqual([['c1', 'remind']]);
    expect(postToolOutput({ toolCall: { name: 'run_command' }, conversationId: 'c1' }, null, queue)).toBe('{}');
    expect(postToolOutput({ toolCall: { name: 'run_command' }, conversationId: '' }, 'remind', queue)).toBe('{}');
    expect(postToolOutput({ toolCall: { name: 'run_command' }, conversationId: 123 }, 'remind', queue)).toBe('{}');
    expect(queued).toHaveLength(1);
  });
});
