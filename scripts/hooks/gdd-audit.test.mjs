// L-097: a commit that changes a status line, the version or the changelog of the GDD needs a local GDD audit launched for that version.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NOTE, auditProblem, changesAudited, isAuditLaunch, notedVersion, versionOf } from './gdd-audit.mjs';

const HOOK = fileURLToPath(new URL('./gdd-audit.mjs', import.meta.url));
const launch = (prompt, subagent_type = 'pr-reviewer', tool_name = 'Agent') => ({ tool_name, tool_input: { subagent_type, prompt } });
const STATUS = '--- a/docs/GDD.md\n+++ b/docs/GDD.md\n@@ -5 +5 @@\n-Status: Proposed\n+Status: Proposed (phase D2 built)\n';
const COMMIT = 'node scripts/check.mjs && git commit -m "feat(GDD-X-01): a thing"';

describe('L-097 the launch of the local GDD audit', () => {
  it('is the pr-reviewer, or the general-purpose agent in its place, with a prompt that begins with the words, in any case', () => {
    expect(isAuditLaunch(launch('local GDD audit. Branch x.'))).toBe(true);
    expect(isAuditLaunch(launch('  Local GDD Audit of the branch'))).toBe(true);
    expect(isAuditLaunch(launch('local GDD audit', 'general-purpose'))).toBe(true);
  });

  it('is not a PR review, another agent, another tool, or words that only look alike', () => {
    expect(isAuditLaunch(launch('Review pull request 138'))).toBe(false);
    expect(isAuditLaunch(launch('Review pull request 138. A local GDD audit of it found nothing.'))).toBe(false);
    expect(isAuditLaunch(launch('local GDD audit', 'Explore'))).toBe(false);
    expect(isAuditLaunch(launch('local GDD audit', 'implementer'))).toBe(false);
    expect(isAuditLaunch(launch('local GDD audit', 'pr-reviewer', 'Bash'))).toBe(false);
    expect(isAuditLaunch(launch('local GDD auditor'))).toBe(false);
    expect(isAuditLaunch(launch('nonlocal GDD audit'))).toBe(false);
    expect(isAuditLaunch(launch(undefined))).toBe(false);
    expect(isAuditLaunch(undefined)).toBe(false);
  });
});

describe('L-097 the GDD version', () => {
  it('is read from the Version line, and only a whole one', () => {
    expect(versionOf('# GDD\n\nVersion: 0.13.15\n\nmore')).toBe('0.13.15');
    expect(versionOf('Version: 0.13.15  \n')).toBe('0.13.15');
    expect(versionOf('Version: 0.13\n')).toBeNull();
    expect(versionOf('Version: 0.13.15 draft\n')).toBeNull();
    expect(versionOf('the Version: 0.13.15\n')).toBeNull();
    expect(versionOf(undefined)).toBeNull();
  });
});

describe('L-097 which GDD changes need the audit', () => {
  it.each([
    ['a status line added', '+Status: Decided (user, 2026-01-01)\n'],
    ['a status line removed', '-Status: Proposed\n'],
    ['the version', '-Version: 0.13.14\n+Version: 0.13.15\n'],
    ['a changelog entry', '+- **0.13.15** (2026-11-29) GDD-X-01: a thing\n'],
  ])('%s does', (_name, lines) => {
    expect(changesAudited(`--- a/docs/GDD.md\n+++ b/docs/GDD.md\n@@ -1 +1 @@\n${lines}`)).toBe(true);
  });

  it.each([
    ['a sentence of a section', '+- **Run:** he runs.\n'],
    ['a status line that is only context', ' Status: Proposed\n+a new sentence\n'],
    ['a line that mentions a status inside it', '+Its line read +Status: Proposed before.\n'],
    ['a bold list item that is no version', '+- **Phase 1:** guests.\n'],
    ['no diff at all', ''],
  ])('%s does not', (_name, lines) => {
    expect(changesAudited(lines === '' ? '' : `--- a/docs/GDD.md\n+++ b/docs/GDD.md\n@@ -1 +1 @@\n${lines}`)).toBe(false);
  });
});

describe('L-097 a commit without the audit is denied', () => {
  it('denies a commit that changes a status line when no audit was noted, and names the version', () => {
    const reason = auditProblem(COMMIT, STATUS, '0.13.15', null);
    expect(reason).toMatch(/^L-097: /);
    expect(reason).toContain('GDD 0.13.15');
    expect(reason).toContain('local GDD audit');
  });

  it('denies it when the audit noted is for another version, and says which', () => {
    expect(auditProblem(COMMIT, STATUS, '0.13.15', '0.13.14')).toContain('the last one was for 0.13.14');
  });

  it('denies it when the GDD has no version to audit, even with a note', () => {
    expect(auditProblem(COMMIT, STATUS, null, null)).toContain('(no version found)');
    expect(auditProblem(COMMIT, STATUS, null, '0.13.15')).not.toBeNull();
  });

  it('lets it through when the audit was launched for this version', () => {
    expect(auditProblem(COMMIT, STATUS, '0.13.15', '0.13.15')).toBeNull();
  });

  it('lets a commit through that changes no audited line of the GDD', () => {
    expect(auditProblem(COMMIT, '+a sentence\n', '0.13.15', null)).toBeNull();
    expect(auditProblem(COMMIT, '', '0.13.15', null)).toBeNull();
  });

  it.each([
    'git commit -m x',
    '/usr/bin/git commit -m x',
    'git -C /repo commit -m x',
    'git -c user.name=x commit --amend',
    'git add -A && git commit -F - <<EOF\nmessage\nEOF',
    'git --no-pager commit -m x',
    'git --work-tree=/repo commit -m x',
    'git -P commit -m x',
    'git -c user.name=x -c user.email=y commit -m x',
    'git  commit -m x',
    'git\tcommit -m x',
    // What the first pattern let through (the reviews of PR #138): a quoted value with a space, a value that is the next word.
    'git -c user.name="A B" commit -m x',
    "git -c user.name='A; B' -c user.email=a@b commit -m x",
    'git -C "/a b" commit -m x',
    'git --work-tree . commit -m x',
    'git --namespace= commit -m x',
    // A word in quotes is read again as a command: a shell handed its command, and a mention too (it leans to yes, L-008).
    'bash -c "git commit -m x"',
    "sh -c 'cd /repo && git commit -m x'",
    'bash -c "cd /repo\ngit commit -m x"',
    'echo "git commit"',
    // It leans to yes: `commit` as any later word of a git command.
    'git log --grep commit',
    'node scripts/check.mjs && git commit -m x',
    'node scripts/check.mjs; git commit -m x',
    '(git commit -m x)',
  ])('reads %j as a commit', (command) => {
    expect(auditProblem(command, STATUS, '0.13.15', null)).not.toBeNull();
  });

  it.each([
    'git status',
    'git commit-tree abc',
    'git commit-graph write',
    'legit commit -m x',
    'git commits',
    'git merge origin/main',
    'git cherry-pick abc',
    'cat <<EOF\nrun git commit later\nEOF',
    // The word `commit` belongs to another command: a separator stands between it and git.
    'git status; echo commit',
    'git status && npm run commit',
    'git status | grep commit',
    'git status\necho commit',
    '(git status) commit',
    'echo commit && git status',
    'commit git',
    'digit commit',
    'echo "legit commit"',
  ])('does not read %j as a commit', (command) => {
    expect(auditProblem(command, STATUS, '0.13.15', null)).toBeNull();
  });

  // The same rules under plain names, so that each can be run alone (L-026: a test's name with a pipe or a quote in it cannot be).
  const denied = (command) => auditProblem(command, STATUS, '0.13.15', null) !== null;
  it('a pipe ends a command', () => {
    expect(denied('git status | grep commit')).toBe(false);
  });
  it('a closing parenthesis ends a command', () => {
    expect(denied('(git status) commit')).toBe(false);
  });
  it('a new line ends a command', () => {
    expect(denied('git status\necho commit')).toBe(false);
  });
  it('a command in double quotes is read again', () => {
    expect(denied('bash -c "git commit -m x"')).toBe(true);
  });
  it('a command in single quotes is read again', () => {
    expect(denied("sh -c 'cd /repo && git commit -m x'")).toBe(true);
  });
  it('a quoted command with a new line in it is read again', () => {
    expect(denied('bash -c "cd /repo\ngit commit -m x"')).toBe(true);
  });
  it('the text of a here-document no shell reads is not read', () => {
    expect(denied('cat <<EOF\nrun git commit later\nEOF')).toBe(false);
  });

  it('reads the note\'s version only when it is text', () => {
    expect(notedVersion('{"version":"0.13.15"}')).toBe('0.13.15');
    expect(notedVersion('{"version":7}')).toBeNull();
    expect(notedVersion('{}')).toBeNull();
    expect(notedVersion('null')).toBeNull();
    expect(notedVersion('not json')).toBeNull();
    expect(notedVersion(null)).toBeNull();
  });

  it('a command that is no text is let through', () => {
    expect(auditProblem(undefined, STATUS, '0.13.15', null)).toBeNull();
  });
});

describe('L-097 the hook as it runs', () => {
  const run = (cwd, input) => spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ ...input, cwd }), encoding: 'utf8' });
  const repo = () => {
    const dir = mkdtempSync(join(tmpdir(), 'gdd-audit-'));
    const git = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
    git('init', '-q');
    git('config', 'user.email', 'a@b.c');
    git('config', 'user.name', 'a');
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, 'docs/GDD.md'), '# GDD\n\nVersion: 0.1.0\n\n### GDD-X-01 A thing\n\nStatus: Proposed\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'first');
    return dir;
  };
  const bash = { tool_name: 'Bash', tool_input: { command: COMMIT } };

  it('denies the commit, notes the version at the audit\'s launch, then lets the commit through; a new version is denied again', () => {
    const dir = repo();
    try {
      expect(run(dir, bash).stdout).toBe(''); // nothing changed yet
      writeFileSync(join(dir, 'docs/GDD.md'), '# GDD\n\nVersion: 0.1.1\n\n### GDD-X-01 A thing\n\nStatus: Proposed (built)\n');
      const denied = JSON.parse(run(dir, bash).stdout);
      expect(denied.hookSpecificOutput.permissionDecision).toBe('deny');
      expect(denied.hookSpecificOutput.permissionDecisionReason).toContain('GDD 0.1.1');
      // From a folder inside the repository the hook still finds the GDD at the top: the commit is denied there too, and the launch notes there.
      mkdirSync(join(dir, 'scripts'));
      expect(JSON.parse(run(join(dir, 'scripts'), bash).stdout).hookSpecificOutput.permissionDecision).toBe('deny');
      expect(run(join(dir, 'scripts'), launch('local GDD audit of the branch')).stdout).toBe('');
      expect(JSON.parse(readFileSync(join(dir, NOTE), 'utf8'))).toEqual({ version: '0.1.1' });
      expect(run(dir, bash).stdout).toBe('');
      writeFileSync(join(dir, 'docs/GDD.md'), '# GDD\n\nVersion: 0.1.2\n\n### GDD-X-01 A thing\n\nStatus: Proposed (built)\n');
      expect(JSON.parse(run(dir, bash).stdout).hookSpecificOutput.permissionDecisionReason).toContain('the last one was for 0.1.1');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('a PR review launch notes nothing, and a malformed input prints nothing and exits 0, and a note that does not read is no note', () => {
    const dir = repo();
    try {
      run(dir, launch('Review pull request 1'));
      expect(() => readFileSync(join(dir, NOTE), 'utf8')).toThrow();
      const bad = spawnSync(process.execPath, [HOOK], { input: 'not json', encoding: 'utf8' });
      expect([bad.status, bad.stdout]).toEqual([0, '']);
      writeFileSync(join(dir, NOTE), 'not json');
      writeFileSync(join(dir, 'docs/GDD.md'), '# GDD\n\nVersion: 0.1.1\n\nStatus: Decided\n');
      // A note that does not read is no note: the commit is denied, never let through by the failure.
      expect(JSON.parse(run(dir, bash).stdout).hookSpecificOutput.permissionDecision).toBe('deny');
      writeFileSync(join(dir, NOTE), '{"version":7}');
      expect(JSON.parse(run(dir, bash).stdout).hookSpecificOutput.permissionDecision).toBe('deny');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
