import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isPush, publishes, staleDecision, staleReason } from './stale-main.mjs';

describe('L-052 stale-main hook', () => {
  it('sees a push, also with git options or after cd', () => {
    expect(isPush('git push -u origin feature')).toBe(true);
    expect(isPush('git push')).toBe(true);
    expect(isPush(' git push')).toBe(true);
    expect(isPush('cd /repo && git push -u origin x')).toBe(true);
    expect(isPush('git -C /repo push origin x')).toBe(true);
    expect(isPush('node scripts/check.mjs && git commit -m x && git push')).toBe(true);
    expect(isPush('GIT_TERMINAL_PROMPT=0 git push -u origin x')).toBe(true);
    expect(isPush('git -C "/p q" push origin x')).toBe(true);
    expect(isPush('cd /repo && git push -u origin "$(git branch --show-current)"')).toBe(true);
    expect(isPush("echo don\\'t; git push origin HEAD; echo 'x y'")).toBe(true);
    expect(isPush('git -C /repo \\\n  push origin x')).toBe(true);
    expect(isPush('git -c core.sshCommand="ssh -i ~/.ssh/k" push origin x')).toBe(true);
    expect(isPush('git --git-dir="/a b" push')).toBe(true);
    expect(isPush("git --work-tree='/a b' push")).toBe(true);
    expect(isPush('GIT_TRACE= git push')).toBe(true);
    expect(isPush('GIT_SSH_COMMAND="ssh -i ~/.ssh/k" git push')).toBe(true);
    expect(isPush("cat <<'EOF' | bash>/tmp/log\ngit push origin x\nEOF")).toBe(true);
    expect(isPush("cat <<'EOF' |/bin/sh\ngit push origin x\nEOF")).toBe(true);
    expect(isPush("cat <<'EOF' |bash\ngit push origin x\nEOF")).toBe(true);
    expect(isPush("bash</dev/null <<'EOF'\ngit push origin x\nEOF")).toBe(true);
    expect(isPush("bash <<'EOF'\ngit push origin x\nEOF")).toBe(true);
    // When unsure it asks: a quoted `; git push` reads as a push (an extra question, never a missed one).
    expect(isPush('git commit -m "fix; git push later"')).toBe(true);
  });

  it('ignores a mention of a push and other git commands', () => {
    expect(isPush('echo git push')).toBe(false);
    expect(isPush('grep -n "git push" CLAUDE.md')).toBe(false);
    expect(isPush('git pushd')).toBe(false);
    expect(isPush('git fetch origin main')).toBe(false);
    expect(isPush(undefined)).toBe(false);
    expect(isPush("git commit -m \"$(cat <<'EOF'\nchore: hook\n\ngit push now asks first.\nEOF\n)\"")).toBe(false);
    expect(isPush("cat > notes.md <<'EOF'\ngit push later\nEOF")).toBe(false);
    expect(isPush("git add scripts/x.sh && git commit -m \"$(cat <<'EOF'\nfix\n\ngit push asks first\nEOF\n)\"")).toBe(false);
  });

  it('counts a new PR by the GitHub tool, under any server name, as publishing', () => {
    expect(publishes({ tool_name: 'mcp__github__create_pull_request' })).toBe(true);
    expect(publishes({ tool_name: 'mcp__plugin_engineering_github__create_pull_request' })).toBe(true);
    expect(publishes({ tool_name: 'mcp__github__update_pull_request' })).toBe(false);
    expect(publishes({ tool_name: 'Bash', tool_input: { command: 'git push' } })).toBe(true);
    expect(publishes({ tool_name: 'Bash', tool_input: { command: 'gh pr create --draft' } })).toBe(true);
    expect(publishes({ toolCall: { name: 'run_command', args: { CommandLine: 'git push -u origin feat' } } })).toBe(true);
    expect(publishes({ toolCall: { name: 'run_command', args: { CommandLine: 'gh pr create --title x --body y' } } })).toBe(true);
    expect(publishes({ toolCall: { name: 'run_command', args: { CommandLine: "cat <<'EOF'\ngh pr create\nEOF" } } })).toBe(false);
    expect(publishes({ tool_name: 'Bash', tool_input: { command: 'git status' } })).toBe(false);
    expect(publishes(null)).toBe(false);
  });

  it('gives a reason only when origin/main has commits the branch lacks', () => {
    expect(staleReason(0)).toBeNull();
    expect(staleReason(Number.NaN)).toBeNull();
    expect(staleReason(3)).toMatch(/L-052: origin\/main has 3 commit/);
  });

  it('refuses the push while the branch lacks origin/main, and lets it through once it has it (L-052, recurrence 3)', () => {
    expect(staleDecision(staleReason(3))).toBe('deny');
    expect(staleDecision(staleReason(0))).toBeNull();
  });

  it('refuses a push from a clone whose main moved on, end to end, and lets the same push through once it is merged', () => {
    // A bare origin, a clone that pushed main's first commit, and a second clone that adds a commit to main the first lacks.
    const root = mkdtempSync(join(tmpdir(), 'stale-main-'));
    const git = (cwd, ...args) => {
      const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'init.defaultBranch=main', ...args], { cwd, encoding: 'utf8' });
      expect(r.status, `${args.join(' ')}: ${r.stderr}`).toBe(0);
    };
    try {
      git(root, 'init', '-q', '--bare', 'origin.git');
      git(root, 'clone', '-q', join(root, 'origin.git'), 'work');
      const work = join(root, 'work');
      writeFileSync(join(work, 'a.txt'), 'a');
      git(work, 'add', 'a.txt');
      git(work, 'commit', '-q', '-m', 'a');
      git(work, 'push', '-q', 'origin', 'HEAD:main');
      git(root, 'clone', '-q', join(root, 'origin.git'), 'other');
      writeFileSync(join(root, 'other', 'b.txt'), 'b');
      git(join(root, 'other'), 'add', 'b.txt');
      git(join(root, 'other'), 'commit', '-q', '-m', 'b');
      git(join(root, 'other'), 'push', '-q', 'origin', 'HEAD:main');
      const hook = () =>
        spawnSync(process.execPath, [fileURLToPath(new URL('./stale-main.mjs', import.meta.url))], {
          input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git push -u origin work' }, cwd: work }),
          encoding: 'utf8',
          env: { ...process.env, CLAUDE_PROJECT_DIR: '' },
        });
      const behind = JSON.parse(hook().stdout).hookSpecificOutput;
      expect(behind.permissionDecision).toBe('deny');
      expect(behind.permissionDecisionReason).toMatch(/L-052: origin\/main has 1 commit/);
      git(work, 'merge', '-q', 'origin/main');
      expect(hook().stdout).toBe('');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('prints nothing (or allow in Antigravity), and fetches nothing, for a call that does not publish', () => {
    const out = spawnSync(process.execPath, [fileURLToPath(new URL('./stale-main.mjs', import.meta.url))], {
      input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'ls' } }),
      encoding: 'utf8',
    });
    expect(out.status).toBe(0);
    expect(out.stdout).toBe('');
    const agy = spawnSync(process.execPath, [fileURLToPath(new URL('./stale-main.mjs', import.meta.url))], {
      input: JSON.stringify({ toolCall: { name: 'run_command', args: { CommandLine: 'ls' } } }),
      encoding: 'utf8',
    });
    expect(agy.status).toBe(0);
    expect(JSON.parse(agy.stdout)).toEqual({ decision: 'allow' });
  });
});
