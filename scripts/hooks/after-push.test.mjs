import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildContext, harnessSentence } from './after-push.mjs';

const push = (stderr, extra = {}) => ({ tool_name: 'Bash', tool_input: { command: 'git push -u origin feature' }, tool_response: { stdout: '', stderr, ...extra } });

describe('L-043 after-push hook', () => {
  it('reminds of the draft PR and the re-review after a push that sent commits', () => {
    const text = buildContext(push('To https://github.com/o/r\n   1eddb6b..0ab0e17  feature -> feature\n'));
    expect(text).toContain('draft PR');
    expect(text).toContain('re-review');
    expect(text).toContain('L-043');
    // L-070: the description is rewritten to match the head before the re-review.
    expect(text).toContain('rewrite the PR description');
    expect(text).toContain('L-070');
  });

  it('says nothing after a rejected, failed, interrupted or empty push', () => {
    expect(buildContext(push(' ! [rejected]        feature -> feature (fetch first)\nerror: failed to push some refs\n'))).toBeNull();
    expect(buildContext(push('fatal: unable to access the remote\n'))).toBeNull();
    expect(buildContext(push('', { interrupted: true }))).toBeNull();
    expect(buildContext(push('Everything up-to-date\n'))).toBeNull();
  });

  it('says nothing for other commands, other tools or bad input', () => {
    expect(buildContext({ tool_name: 'Bash', tool_input: { command: 'echo git push' }, tool_response: { stdout: '' } })).toBeNull();
    const message = "git commit -m \"$(cat <<'EOF'\nchore: the hook\n\ngit push now reminds of the draft PR.\nEOF\n)\"";
    expect(buildContext({ tool_name: 'Bash', tool_input: { command: message }, tool_response: { stdout: '[x 1a2b3c4] chore: the hook' } })).toBeNull();
    expect(buildContext({ tool_name: 'mcp__github__create_pull_request', tool_response: {} })).toBeNull();
    expect(buildContext(null)).toBeNull();
  });

  it('prints a PostToolUse additionalContext after a push and nothing for other commands', () => {
    const run = (input) =>
      spawnSync(process.execPath, [fileURLToPath(new URL('./after-push.mjs', import.meta.url))], { input: JSON.stringify(input), encoding: 'utf8' });
    const out = run(push('To https://github.com/o/r\n * [new branch]      feature -> feature\n'));
    expect(out.status).toBe(0);
    expect(JSON.parse(out.stdout).hookSpecificOutput).toMatchObject({ hookEventName: 'PostToolUse' });
    expect(run({ tool_name: 'Bash', tool_input: { command: 'ls' } }).stdout).toBe('');
  });

  it('queues a reminder for Antigravity run_command pushes and skips errored ones', async () => {
    const { takeReminders } = await import('./hook-io.mjs');
    const id = `after-push-test-${process.pid}-${Date.now()}`;
    expect(buildContext({ toolCall: { name: 'run_command', args: { CommandLine: 'git push' } }, error: 'exit status 1' })).toBeNull();
    const out = spawnSync(process.execPath, [fileURLToPath(new URL('./after-push.mjs', import.meta.url))], {
      input: JSON.stringify({ conversationId: id, toolCall: { name: 'run_command', args: { CommandLine: 'git push -u origin feat' } }, error: '' }),
      encoding: 'utf8',
    });
    expect(out.status).toBe(0);
    expect(out.stdout).toBe('{}');
    const reminders = takeReminders(id);
    expect(reminders).toHaveLength(1);
    expect(reminders[0]).toContain('L-043');
  });
});

describe("L-070 after-push hook: the branch's harness changes, for the description", () => {
  it('says only the parts there are, and nothing for a branch with no harness change', () => {
    const none = { bumped: [], added: [], edited: [] };
    const files = ['AGENTS.md', 'scripts/check.mjs'];
    expect(harnessSentence({ bumped: ['L-001', 'L-010'], added: ['L-011'], edited: ['L-003'] }, files)).toMatch(/: it bumps L-001, L-010; adds L-011; edits L-003; changes AGENTS\.md, scripts\/check\.mjs\.$/);
    expect(harnessSentence({ ...none, bumped: ['L-001'] }, [])).toMatch(/: it bumps L-001\.$/);
    expect(harnessSentence({ ...none, added: ['L-011'] }, [])).toMatch(/: it adds L-011\.$/);
    expect(harnessSentence({ ...none, edited: ['L-003'] }, [])).toMatch(/: it edits L-003\.$/);
    expect(harnessSentence(none, files)).toMatch(/: it changes AGENTS\.md, scripts\/check\.mjs\.$/);
    expect(harnessSentence(none, [])).toBe('');
  });

  it("reads them from the branch's own commits since it left origin/main", () => {
    const root = mkdtempSync(join(tmpdir(), 'after-push-'));
    const git = (...args) => {
      const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'init.defaultBranch=main', ...args], { cwd: root, encoding: 'utf8' });
      expect(r.status, `${args.join(' ')}: ${r.stderr}`).toBe(0);
    };
    const write = (path, text) => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    };
    const commit = () => {
      git('add', '-A');
      git('commit', '-q', '-m', 'x');
    };
    const context = (cwd = root) => {
      const out = spawnSync(process.execPath, [fileURLToPath(new URL('./after-push.mjs', import.meta.url))], {
        input: JSON.stringify({ ...push('   1eddb6b..0ab0e17  feature -> feature\n'), cwd }),
        encoding: 'utf8',
        env: { ...process.env, CLAUDE_PROJECT_DIR: '' },
      });
      return JSON.parse(out.stdout).hookSpecificOutput.additionalContext;
    };
    const lesson = (id, count, promoted = 'no') => `## ${id} A title\n\n- **Recurrence:** ${count}\n- **Promoted:** ${promoted}\n\n`;
    const lessons = (...entries) => write('docs/LESSONS.md', `# Lessons\n\n${entries.join('')}`);
    try {
      git('init', '-q');
      lessons(lesson('L-001', 1), lesson('L-002', 1));
      write('AGENTS.md', 'a');
      commit();
      // With no origin/main it says nothing, whatever the index holds.
      lessons(lesson('L-001', 2), lesson('L-002', 1));
      git('add', '-A');
      expect(context(), 'no origin/main').toMatch(/\(L-070\)\.$/);
      git('reset', '-q', '--hard');
      git('update-ref', 'refs/remotes/origin/main', 'HEAD');
      write('src/a.ts', 'a');
      write('docs/GDD.md', 'a');
      commit();
      expect(context(), 'nothing of the harness').toMatch(/\(L-070\)\.$/);
      // Two commits of the branch: the first one's changes are named after the second too.
      lessons(lesson('L-001', 2), lesson('L-002', 1, 'AGENTS.md'), lesson('L-003', 1));
      write('.github/workflows/check.yml', 'a');
      commit();
      for (const path of ['AGENTS.md', 'CLAUDE.md', 'docs/HARNESS.md', '.claude/skills/a/SKILL.md', '.agents/hooks.json', 'scripts/check.mjs']) write(path, 'b');
      commit();
      const all = /\(L-070\)\. Name there each lesson and harness file .*: it bumps L-001; adds L-003; edits L-002; changes \.agents\/hooks\.json, \.claude\/skills\/a\/SKILL\.md, \.github\/workflows\/check\.yml, AGENTS\.md, CLAUDE\.md, docs\/HARNESS\.md, scripts\/check\.mjs\.$/;
      expect(context()).toMatch(all);
      expect(context(join(root, 'docs')), 'pushed from a folder inside').toMatch(all);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
