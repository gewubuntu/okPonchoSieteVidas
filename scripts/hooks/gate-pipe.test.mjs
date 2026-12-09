import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { gateProblem, messageFile, messageFileProblem } from './gate-pipe.mjs';

describe('L-012 gate-pipe hook', () => {
  it('lets the gate and a commit joined by && through', () => {
    expect(gateProblem('node scripts/check.mjs && git commit -m "x"')).toBeNull();
    expect(gateProblem('node scripts/check.mjs 2>&1 && git add -A && git commit -m "a; b | c"')).toBeNull();
  });

  it('denies a pipe between the gate and the commit', () => {
    expect(gateProblem('node scripts/check.mjs | tail -1 && git commit -m x')).toMatch(/L-012/);
    expect(gateProblem('node scripts/check.mjs 2>&1 | tail -1 && git commit -m x')).toMatch(/L-012/);
  });

  it('denies ;, ||, & and a new line between them', () => {
    for (const join of ['; ', ' || ', ' & ', '\n']) expect(gateProblem(`node scripts/check.mjs${join}git commit -m x`)).toMatch(/L-012/);
  });

  it('denies a pipe before any git command that makes a commit: cherry-pick, merge, revert, am, rebase (L-012, third time)', () => {
    for (const git of ['GIT_EDITOR=true git cherry-pick --continue', 'git cherry-pick abc123', 'git merge --ff-only topic', 'git revert HEAD', 'git am x.patch', 'git rebase --continue'])
      expect(gateProblem(`node scripts/check.mjs 2>&1 | tail -2 && ${git}`), git).toMatch(/L-012/);
  });

  it('lets those through when && joins them to the gate, and leaves git commands that make no commit alone', () => {
    for (const git of ['git cherry-pick abc123', 'git merge --ff-only topic', 'git rebase --continue']) expect(gateProblem(`node scripts/check.mjs && ${git}`), git).toBeNull();
    for (const git of ['git status', 'git log --oneline -3', 'git push', 'git amend-notes', 'git merge-base HEAD origin/main']) expect(gateProblem(`node scripts/check.mjs | tail -1; ${git}`), git).toBeNull();
  });

  it('denies a push chained after the gate and the commit (L-078)', () => {
    expect(gateProblem('node scripts/check.mjs >/dev/null 2>&1 && git commit -qm x && git push -q')).toMatch(/L-078/);
    expect(gateProblem('node scripts/check.mjs && git commit -m x && git -C repo push origin b')).toMatch(/L-078/);
  });

  it('lets a gate and commit with no push through, and a push that is not after a gated commit (L-078)', () => {
    expect(gateProblem('node scripts/check.mjs && git commit -m x && git log -1 --oneline')).toBeNull();
    expect(gateProblem('git push -u origin b')).toBeNull();
    expect(gateProblem('git push && node scripts/check.mjs && git commit -m x')).toBeNull();
  });

  it('ignores commands without both the gate and a commit after it', () => {
    expect(gateProblem('node scripts/check.mjs | tail -1')).toBeNull();
    expect(gateProblem('git commit -m x; node scripts/check.mjs | tail')).toBeNull();
    expect(gateProblem(undefined)).toBeNull();
  });

  it('denies the npm alias and git options before commit', () => {
    expect(gateProblem('npm run check | tail -1 && git commit -m x')).toMatch(/L-012/);
    expect(gateProblem('npm run -s check; git commit -m x')).toMatch(/L-012/);
    expect(gateProblem('npm --silent run check | tail; git commit -m x')).toMatch(/L-012/);
    expect(gateProblem('node --no-warnings scripts/check.mjs | tail; git commit -m x')).toMatch(/L-012/);
    expect(gateProblem('node scripts/check.mjs | tail -1; git -C /repo commit -m x')).toMatch(/L-012/);
    expect(gateProblem('node ./scripts/check.mjs | tail -1; git -c user.name=x commit -m x')).toMatch(/L-012/);
  });

  it('ignores a path that is only mentioned, a here-document body, &> and a pipe after set -o pipefail', () => {
    expect(gateProblem('echo scripts/check.mjs; echo git commit-dryrun-probe')).toBeNull();
    expect(gateProblem("cat > p.mjs <<'EOF'\nconst c = 'node scripts/check.mjs | tail; git commit';\nEOF\nnode p.mjs")).toBeNull();
    expect(gateProblem("bash <<'EOF'\nnode scripts/check.mjs | tail; git commit -m x\nEOF")).toMatch(/L-012/);
    expect(gateProblem("cat <<'EOF' | bash\nnode scripts/check.mjs | tail; git commit -m x\nEOF")).toMatch(/L-012/);
    expect(gateProblem("cat <<'EOF' | bash>log\nnode scripts/check.mjs | tail; git commit -m x\nEOF")).toMatch(/L-012/);
    expect(gateProblem('node scripts/check.mjs &> /tmp/gate.log && git commit -m x')).toBeNull();
    expect(gateProblem('node scripts/check.mjs \\\n  && git commit -m x')).toBeNull();
    expect(gateProblem('set -o pipefail; node scripts/check.mjs | tail -1 && git commit -m x')).toBeNull();
    expect(gateProblem('set -o pipefail; node scripts/check.mjs | tail -1; git commit -m x')).toMatch(/L-012/);
  });

  it('judges each commit by the last gate run before it', () => {
    expect(gateProblem('node scripts/check.mjs | tail -1; node scripts/check.mjs && git commit -m x')).toBeNull();
    expect(gateProblem('node scripts/check.mjs && git commit -m a; node scripts/check.mjs | tail; git commit -m b')).toMatch(/L-012/);
    expect(gateProblem('git commit -m a; npm run check | tail -1; git commit -m b')).toMatch(/L-012/);
  });

  it('answers at once for a long run of git options (no regex backtracking)', () => {
    expect(gateProblem('node scripts/check.mjs | git ' + '-c -c '.repeat(40) + 'x')).toBeNull();
    expect(gateProblem('node scripts/check.mjs | git ' + '--a=b -c '.repeat(40) + 'x')).toBeNull();
  });

  it('prints a PreToolUse deny for a bad command and nothing for a good one', () => {
    const run = (command) =>
      spawnSync(process.execPath, [fileURLToPath(new URL('./gate-pipe.mjs', import.meta.url))], {
        input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
        encoding: 'utf8',
      });
    const bad = run('node scripts/check.mjs | tail -1; git commit -m x');
    expect(bad.status).toBe(0);
    expect(JSON.parse(bad.stdout).hookSpecificOutput).toMatchObject({ hookEventName: 'PreToolUse', permissionDecision: 'deny' });
    expect(run('node scripts/check.mjs && git commit -m x').stdout).toBe('');
    const runAgy = (CommandLine) =>
      spawnSync(process.execPath, [fileURLToPath(new URL('./gate-pipe.mjs', import.meta.url))], {
        input: JSON.stringify({ toolCall: { name: 'run_command', args: { CommandLine } } }),
        encoding: 'utf8',
      });
    expect(JSON.parse(runAgy('node scripts/check.mjs | tail -1 && git commit -m x').stdout)).toMatchObject({ decision: 'deny' });
    expect(JSON.parse(runAgy('node scripts/check.mjs && git commit -m x').stdout)).toEqual({ decision: 'allow' });
  });
});

describe('L-085 a commit after the gate with a message file that is not there', () => {
  const none = () => false;

  it('is denied for -F, --file and --file= when the file does not exist', () => {
    for (const flag of ['-F msg.txt', '--file msg.txt', '--file=msg.txt', '-q -F msg.txt']) {
      expect(messageFileProblem(`node scripts/check.mjs > log 2>&1 && git commit ${flag}`, none, '/repo')).toMatch(/^L-085: .*message file msg\.txt, which does not exist/);
    }
    expect(messageFileProblem('npm run check && git merge --no-ff -F msg.txt topic', none, '/repo')).toMatch(/^L-085: /);
  });

  it('is let through when the file exists', () => {
    expect(messageFileProblem('node scripts/check.mjs && git commit -F msg.txt', () => true, '/repo')).toBeNull();
  });

  it('is let through when the command names the file before the commit, as one that writes it does', () => {
    expect(messageFileProblem("cat > msg.txt <<'EOF'\nfeat: x\nEOF\nnode scripts/check.mjs && git commit -F msg.txt", none, '/repo')).toBeNull();
  });

  it('is let through when the message comes from stdin', () => {
    expect(messageFileProblem('node scripts/check.mjs && git commit -F - <<EOF\nfeat: x\nEOF', none, '/repo')).toBeNull();
  });

  it('is let through without a run of the gate before it: a commit that fails at once costs nothing', () => {
    expect(messageFileProblem('git commit -F msg.txt', none, '/repo')).toBeNull();
    expect(messageFileProblem('git commit -F msg.txt && node scripts/check.mjs', none, '/repo')).toBeNull();
  });

  it('reads the flag in the commit\'s own command only, not in one chained after it', () => {
    expect(messageFileProblem('node scripts/check.mjs && git commit -m x && grep -F nope docs/GDD.md', none, '/repo')).toBeNull();
    expect(messageFileProblem('node scripts/check.mjs && git commit -m x; grep -F nope docs/GDD.md', none, '/repo')).toBeNull();
  });

  it('reads a relative file under the working directory and an absolute one as given', () => {
    const only = (path) => (p) => p === path;
    expect(messageFileProblem('node scripts/check.mjs && git commit -F msg.txt', only('/repo/msg.txt'), '/repo')).toBeNull();
    expect(messageFileProblem('node scripts/check.mjs && git commit -F msg.txt', only('/repo/msg.txt'), '/other')).toMatch(/^L-085: /);
    expect(messageFileProblem('node scripts/check.mjs && git commit -F /tmp/s/msg.txt', only('/tmp/s/msg.txt'), '/repo')).toBeNull();
  });

  it('reads a quoted name without its quotes', () => {
    expect(messageFileProblem('node scripts/check.mjs && git commit -F "my msg.txt"', (p) => p === '/repo/my msg.txt', '/repo')).toBeNull();
    expect(messageFileProblem("node scripts/check.mjs && git commit -F 'my msg.txt'", (p) => p === '/repo/my msg.txt', '/repo')).toBeNull();
  });

  it('takes a -F inside a quoted message, a quoted mention and a here-document as text (L-008)', () => {
    expect(messageFileProblem('node scripts/check.mjs && git commit -m "fix: read -F msg.txt in the hook"', none, '/repo')).toBeNull();
    expect(messageFileProblem('node scripts/check.mjs && echo "then git commit -F msg.txt"', none, '/repo')).toBeNull();
    expect(messageFileProblem("node scripts/check.mjs && git commit -F - <<'EOF'\nfix: git commit -F msg.txt was denied\nEOF", none, '/repo')).toBeNull();
  });

  it('ends the commit\'s own command at |, a new line, && and ;', () => {
    for (const sep of [' | ', '\n', ' && ', '; ']) {
      expect(messageFileProblem(`node scripts/check.mjs && git commit -m x${sep}grep -F nope docs/GDD.md`, none, '/repo'), sep).toBeNull();
    }
  });

  it('judges every commit of the command, not only the first', () => {
    expect(messageFileProblem('node scripts/check.mjs && git commit -m x && git commit --amend -F msg.txt', none, '/repo')).toMatch(/^L-085: /);
  });

  it('reads the flag only after git and a subcommand that commits', () => {
    expect(messageFileProblem('node scripts/check.mjs && git grep -F msg.txt', none, '/repo')).toBeNull();
    expect(messageFileProblem('node scripts/check.mjs && svn commit -F msg.txt', none, '/repo')).toBeNull();
    expect(messageFileProblem('node scripts/check.mjs && legit commit -F msg.txt', none, '/repo')).toBeNull();
    expect(messageFileProblem('node scripts/check.mjs && /usr/bin/git commit -F msg.txt', none, '/repo')).toMatch(/^L-085: /);
    for (const sub of ['commit', 'cherry-pick', 'merge', 'revert', 'am', 'rebase']) expect(messageFile(['git', sub, '-F', 'm']), sub).toBe('m');
    expect(messageFile(['git', 'commit', '-F'])).toBeNull();
    expect(messageFileProblem('node scripts/check.mjs && git commit -F', none, '/repo')).toBeNull();
  });

  it('leaves a git pointed at another folder alone: -C, --git-dir, --work-tree, and no other option', () => {
    for (const opt of ['-C ../other', '--git-dir=../other/.git', '--work-tree ../other']) {
      expect(messageFileProblem(`node scripts/check.mjs && git ${opt} commit -F msg.txt`, none, '/repo'), opt).toBeNull();
    }
    // After the subcommand `-C` is the commit's own option (the message of another commit), not git's folder.
    expect(messageFileProblem('node scripts/check.mjs && git commit -C HEAD -F msg.txt', none, '/repo')).toMatch(/^L-085: /);
    // `-c key=value` sets a config value and points nowhere; a `-C` inside a value is no option.
    for (const opt of ['-c core.editor=true', '-c user.name=A-C', '--no-pager']) {
      expect(messageFileProblem(`node scripts/check.mjs && git ${opt} commit -F msg.txt`, none, '/repo'), opt).toMatch(/^L-085: /);
    }
  });

  it('leaves a relative name after a cd or a pushd alone, and judges an absolute one there and a relative one before it', () => {
    expect(messageFileProblem('cd server && node ../scripts/check.mjs && git commit -F msg.txt', none, '/repo')).toBeNull();
    expect(messageFileProblem('pushd server && node ../scripts/check.mjs && git commit -F msg.txt', none, '/repo')).toBeNull();
    expect(messageFileProblem('cd /repo && node scripts/check.mjs > log 2>&1 && git commit -q -F /tmp/s/msg.txt', none, '/repo')).toMatch(/^L-085: .*\/tmp\/s\/msg\.txt/);
    expect(messageFileProblem('cd /repo && node scripts/check.mjs && git commit -F /tmp/s/msg.txt', (p) => p === '/tmp/s/msg.txt', '/repo')).toBeNull();
    expect(messageFileProblem('node scripts/check.mjs && git commit -F msg.txt && cd server', none, '/repo')).toMatch(/^L-085: /);
    expect(messageFileProblem('echo cd && node scripts/check.mjs && git commit -F msg.txt', none, '/repo')).toMatch(/^L-085: /);
    expect(messageFileProblem('echo pushd && node scripts/check.mjs && git commit -F msg.txt', none, '/repo')).toMatch(/^L-085: /);
  });

  it('leaves a name the shell expands alone: a variable, a home folder, a command in backticks, a glob', () => {
    for (const name of ['"$MSG"', '~/msg.txt', '`mktemp`', 'msg*.txt', 'msg?.txt']) {
      expect(messageFileProblem(`node scripts/check.mjs && git commit -F ${name}`, none, '/repo'), name).toBeNull();
    }
  });

  it('takes a file as written by the command only when an earlier word is its whole name', () => {
    expect(messageFileProblem('node scripts/check.mjs > msg.txt.log && git commit -F msg.txt', none, '/repo')).toMatch(/^L-085: /);
    expect(messageFileProblem('node scripts/check.mjs && git commit -F msg.txt && echo done > msg.txt', none, '/repo')).toMatch(/^L-085: /);
  });

  it('counts as the gate node with its path, or the npm alias', () => {
    for (const gate of ['node scripts/check.mjs', 'node ./scripts/check.mjs', 'node /repo/scripts/check.mjs', 'CI=1 node scripts/check.mjs > log 2>&1', '/usr/bin/node scripts/check.mjs', 'npm run check', 'npm run-script check']) {
      expect(messageFileProblem(`${gate} && git commit -F msg.txt`, none, '/repo'), gate).toMatch(/^L-085: /);
    }
  });

  it('counts nothing else as the gate: another check script, an npm script named like it, a command that names its file', () => {
    const others = [
      'echo check', // the alias's word without npm
      'npm test', // npm without the alias
      'node scripts/server-log-check.mjs', // another script whose name ends in check.mjs
      'node tools/myscripts/check.mjs', // another folder whose name ends in scripts
      'npm run server:check', // npm scripts whose names hold the word
      'npm run switch:check',
      'npm run typecheck',
      'pnpm check', // another tool whose name ends in npm
      'git add scripts/check.mjs', // the gate's file named, not run
      'cat scripts/check.mjs',
      'nodemon scripts/check.mjs', // another tool whose name begins with node
      'ts-node scripts/check.mjs', // another tool whose name ends in node
    ];
    for (const other of others) expect(messageFileProblem(`${other} && git commit -F msg.txt`, none, '/repo'), other).toBeNull();
    // The gate's file named in the commit's own command is no run of it before the commit.
    expect(messageFileProblem('git commit -F msg.txt -- scripts/check.mjs', none, '/repo')).toBeNull();
    expect(messageFileProblem('git commit -F msg.txt -- node scripts/check.mjs', none, '/repo')).toBeNull();
  });

  it('takes no command and a command with no commit as fine', () => {
    expect(messageFileProblem(null, none, '/repo')).toBeNull();
    expect(messageFileProblem('node scripts/check.mjs', none, '/repo')).toBeNull();
  });

  it('is denied by the hook itself, with the sentence that none of the command ran', () => {
    const out = spawnSync(process.execPath, [fileURLToPath(new URL('./gate-pipe.mjs', import.meta.url))], {
      input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'node scripts/check.mjs && git commit -F /no-such-folder-poncho/msg.txt' } }),
      encoding: 'utf8',
    });
    const shown = JSON.parse(out.stdout).hookSpecificOutput;
    expect(shown.permissionDecision).toBe('deny');
    expect(shown.permissionDecisionReason).toMatch(/^L-085: .*\/no-such-folder-poncho\/msg\.txt, which does not exist.* None of this command ran: /);
  });

  it('is read by the hook under the working directory its input names', () => {
    const dir = mkdtempSync(join(tmpdir(), 'poncho-gate-pipe-'));
    try {
      writeFileSync(join(dir, 'msg.txt'), 'feat: x\n');
      const run = (cwd) =>
        spawnSync(process.execPath, [fileURLToPath(new URL('./gate-pipe.mjs', import.meta.url))], {
          input: JSON.stringify({ cwd, tool_name: 'Bash', tool_input: { command: 'node scripts/check.mjs && git commit -F msg.txt' } }),
          encoding: 'utf8',
          env: { ...process.env, CLAUDE_PROJECT_DIR: '' },
        });
      // The file is in `dir` and not in the folder the test runs in: only the input's `cwd` finds it.
      expect(run(dir).stdout).toBe('');
      expect(JSON.parse(run(join(dir, 'none')).stdout).hookSpecificOutput.permissionDecision).toBe('deny');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
