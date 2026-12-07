// L-097: a commit that changes a status line, the version or the changelog of the GDD needs a local GDD audit launched for that version.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NOTE, auditProblem, changesAudited, gddMark, isAuditLaunch, isAuditResume, notedMark, notedVersion, notesAudit, shellWords, versionOf } from './gdd-audit.mjs';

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

  // Each command has a code, so that one can be run alone whatever characters it holds (L-026).
  it.each([
    ["R01", "git commit -m x"],
    ["R02", "/usr/bin/git commit -m x"],
    ["R03", "git -C /repo commit -m x"],
    ["R04", "git -c user.name=x commit --amend"],
    ["R05", "git add -A && git commit -F - <<EOF\nmessage\nEOF"],
    ["R06", "git --no-pager commit -m x"],
    ["R07", "git --work-tree=/repo commit -m x"],
    ["R08", "git -P commit -m x"],
    ["R09", "git -c user.name=x -c user.email=y commit -m x"],
    ["R10", "git  commit -m x"],
    ["R11", "git\tcommit -m x"],
    ["R12", "git -c user.name=\"A B\" commit -m x"],
    ["R13", "git -c user.name='A; B' -c user.email=a@b commit -m x"],
    ["R14", "git -C \"/a b\" commit -m x"],
    ["R15", "git --work-tree . commit -m x"],
    ["R16", "git --namespace= commit -m x"],
    ["R17", "git -C $(git rev-parse --show-toplevel) commit -m x"],
    ["R18", "git -C $(pwd) commit -am x"],
    ["R19", "git -c core.abbrev=$((4+4)) commit -m x"],
    ["R20", "git commit>/dev/null -m x"],
    ["R21", "git commit</dev/null -m x"],
    ["R22", "git commit<<<m"],
    ["R23", "git 2>&1 commit -m x"],
    ["R24", "git &>/dev/null commit -m x"],
    ["R25", "git >&2 commit -m x"],
    ["R26", "git \"commit\" -m x"],
    ["R27", "git 'commit' -m x"],
    ["R28", "\"git\" commit -m x"],
    ["R29", "\\git commit -m x"],
    ["R30", "git \\commit -m x"],
    ["R31", "git comm\"it\" -m x"],
    ["R32", "git -c user.name=a\\;b commit -m x"],
    ["R33", "git -c user.name=a\\&b commit -m x"],
    ["R34", "git -c user.name=a\\|b commit -m x"],
    ["R35", "git -c user.name=O\\'Brien commit -m 'x'"],
    ["R36", "git -c user.name=\"A \\\" B\" commit -m \"x\""],
    ["R37", "bash -c \"git commit -m x\""],
    ["R38", "sh -c 'cd /repo && git commit -m x'"],
    ["R39", "bash -c \"cd /repo\ngit commit -m x\""],
    ["R40", "bash -c \"git commit\"' -m x'"],
    ["R41", "sh -c 'git commit -m '\"x\""],
    ["R42", "sh -c git\\ commit\\ -m\\ x"],
    ["R43", "bash -c $'git commit -m x'"],
    ["R44", "echo \"git commit\""],
    ["R45", "git log --grep commit"],
    ["R46", "node scripts/check.mjs && git commit -m x"],
    ["R47", "node scripts/check.mjs; git commit -m x"],
    ["R48", "(git commit -m x)"],
    ["R49", "(git status) commit"],
    ["R50", "git -c x=a#b commit -m x"],
    ["R51", "git commit -m \"fix #12\""],
    ["R52", "git status # one\ngit commit -m x"],
    ["R53", "git commit -m 'unclosed"],
    ["R54", "git commit\\"],
    ["R55", "git\\ commit"],
    ["R56", "bash -c $\"git commit -m x\""],
    ["R57", "(git commit)"],
    ["R58", "git commit"],
  ])('%s is read as a commit', (_code, command) => {
    expect(auditProblem(command, STATUS, '0.13.15', null)).not.toBeNull();
  });

  it.each([
    ["D01", "git status"],
    ["D02", "git commit-tree abc"],
    ["D03", "git commit-graph write"],
    ["D04", "legit commit -m x"],
    ["D05", "git commits"],
    ["D06", "git merge origin/main"],
    ["D07", "git cherry-pick abc"],
    ["D08", "cat <<EOF\nrun git commit later\nEOF"],
    ["D09", "git status; echo commit"],
    ["D10", "git status && npm run commit"],
    ["D11", "git status & echo commit"],
    ["D12", "git status | grep commit"],
    ["D13", "git status\necho commit"],
    ["D14", "echo commit && git status"],
    ["D15", "commit git"],
    ["D16", "digit commit"],
    ["D17", "echo \"legit commit\""],
    ["D18", "git add -A # for the commit"],
    ["D19", "git status #commit"],
    ["D20", "# git commit -m x"],
    ["D21", "git status 'unclosed commit"],
    ["D22", "git status \"unclosed commit"],
    ["D23", "git'' status; x commit"],
    ["D24", "git log --grep=commit"],
    ["D25", "cmd=\"git commit\"; echo $cmd"],
    ["D26", "git status # x\necho commit"],
  ])('%s is not read as a commit', (_code, command) => {
    expect(auditProblem(command, STATUS, '0.13.15', null)).toBeNull();
  });

  it('the words of a command are what the shell hands on, with null where a command ends', () => {
    expect([...shellWords('git -c a="b c" \\commit>out 2>&1; x \'y z\' # note\nq')]).toEqual(['git', '-c', 'a=b c', 'commit', 'out', '2', '1', null, 'x', 'y z', null, 'q']);
    expect([...shellWords('a "" b')]).toEqual(['a', '', 'b']);
    expect([...shellWords('')]).toEqual([]);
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

describe('L-094 a commit of a GDD edited after its audit is denied', () => {
  const resume = (message, tool_name = 'SendMessage') => ({ tool_name, tool_input: { to: 'a1b2c3', message } });

  it('the mark of the GDD is the same for the same text, another for another, and null for no text', () => {
    expect(gddMark('Version: 0.1.1\n')).toBe(gddMark('Version: 0.1.1\n'));
    expect(gddMark('Version: 0.1.1\n')).toMatch(/^[0-9a-f]{64}$/);
    expect(gddMark('Version: 0.1.1\nA sentence.\n')).not.toBe(gddMark('Version: 0.1.1\nA sentence rewritten.\n'));
    expect(gddMark(null)).toBeNull();
    expect(gddMark(undefined)).toBeNull();
  });

  it('lets the commit through when the GDD is the text the audit was launched on', () => {
    expect(auditProblem(COMMIT, STATUS, '0.13.25', '0.13.25', 'aa', 'aa')).toBeNull();
  });

  it('denies it when the GDD was edited after the audit of this version was launched, and says how to have it read again', () => {
    const reason = auditProblem(COMMIT, STATUS, '0.13.25', '0.13.25', 'bb', 'aa');
    expect(reason).toContain('L-094');
    expect(reason).toContain('edited after the last local GDD audit of GDD 0.13.25');
    expect(reason).toContain('begins "local GDD audit"');
    expect(reason).not.toContain('L-097');
  });

  it('denies it when the note holds no mark, as one written before the mark was kept', () => {
    expect(auditProblem(COMMIT, STATUS, '0.13.25', '0.13.25', 'bb', null)).toContain('L-094');
  });

  it('an audit for another version is still the first thing asked for, whatever the marks', () => {
    const reason = auditProblem(COMMIT, STATUS, '0.13.25', '0.13.24', 'aa', 'aa');
    expect(reason).toContain('L-097');
    expect(reason).not.toContain('L-094');
  });

  it('a commit that changes no audited line, and a command that makes no commit, pass with a stale mark', () => {
    const wording = '--- a/docs/GDD.md\n+++ b/docs/GDD.md\n@@ -9 +9 @@\n-A sentence.\n+A sentence rewritten.\n';
    expect(auditProblem(COMMIT, wording, '0.13.25', '0.13.25', 'bb', 'aa')).toBeNull();
    expect(auditProblem(COMMIT, '', '0.13.25', '0.13.25', 'bb', 'aa')).toBeNull();
    expect(auditProblem('git status', STATUS, '0.13.25', '0.13.25', 'bb', 'aa')).toBeNull();
  });

  it("reads the note's mark only when it is text", () => {
    expect(notedMark('{"version":"0.1.1","gdd":"abc"}')).toBe('abc');
    expect(notedMark('{"version":"0.1.1"}')).toBeNull();
    expect(notedMark('{"version":"0.1.1","gdd":7}')).toBeNull();
    expect(notedMark('not json')).toBeNull();
    expect(notedMark(null)).toBeNull();
  });

  it('a SendMessage whose message begins with the words continues the audit; any other message or tool does not', () => {
    expect(isAuditResume(resume('local GDD audit, second pass: the fixed sentences'))).toBe(true);
    expect(isAuditResume(resume('  Local GDD Audit again'))).toBe(true);
    expect(isAuditResume(resume('Please post the review. The local GDD audit is done.'))).toBe(false);
    expect(isAuditResume(resume('local GDD auditor'))).toBe(false);
    expect(isAuditResume(resume('local GDD audit', 'Bash'))).toBe(false);
    expect(isAuditResume(resume(undefined))).toBe(false);
    expect(isAuditResume(undefined)).toBe(false);
    // A launch is no continued audit, and a continued audit no launch.
    expect(isAuditResume(launch('local GDD audit'))).toBe(false);
    expect(isAuditLaunch(resume('local GDD audit'))).toBe(false);
  });
});

describe('L-097 a continued audit does not stand in for the launch', () => {
  const launched = { tool_name: 'Agent', tool_input: { subagent_type: 'pr-reviewer', prompt: 'local GDD audit of the branch' } };
  const continued = { tool_name: 'SendMessage', tool_input: { to: 'a1b2c3', message: 'local GDD audit, second pass' } };

  it('a launch notes the audit whatever the note holds; a continued audit only when the note names the version', () => {
    expect(notesAudit(launched, '0.1.1', null)).toBe(true);
    expect(notesAudit(launched, '0.1.1', '0.1.0')).toBe(true);
    expect(notesAudit(continued, '0.1.1', '0.1.1')).toBe(true);
    expect(notesAudit(continued, '0.1.1', null)).toBe(false);
    expect(notesAudit(continued, '0.1.1', '0.1.0')).toBe(false);
  });

  it('nothing is noted for a GDD with no version, nor by a call that neither launches nor continues an audit', () => {
    expect(notesAudit(launched, null, null)).toBe(false);
    expect(notesAudit(continued, null, null)).toBe(false);
    expect(notesAudit({ tool_name: 'Bash', tool_input: { command: 'git status' } }, '0.1.1', '0.1.1')).toBe(false);
    expect(notesAudit({ tool_name: 'SendMessage', tool_input: { to: 'a1b2c3', message: 'Thanks.' } }, '0.1.1', '0.1.1')).toBe(false);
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
      expect(JSON.parse(readFileSync(join(dir, NOTE), 'utf8'))).toEqual({
        version: '0.1.1',
        gdd: gddMark('# GDD\n\nVersion: 0.1.1\n\n### GDD-X-01 A thing\n\nStatus: Proposed (built)\n'),
      });
      expect(run(dir, bash).stdout).toBe('');
      writeFileSync(join(dir, 'docs/GDD.md'), '# GDD\n\nVersion: 0.1.2\n\n### GDD-X-01 A thing\n\nStatus: Proposed (built)\n');
      expect(JSON.parse(run(dir, bash).stdout).hookSpecificOutput.permissionDecisionReason).toContain('the last one was for 0.1.1');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('a continued audit with no launch for this version notes nothing, and the commit is still denied with L-097', () => {
    const dir = repo();
    const send = { tool_name: 'SendMessage', tool_input: { to: 'a1b2c3', message: 'local GDD audit' } };
    try {
      writeFileSync(join(dir, 'docs/GDD.md'), '# GDD\n\nVersion: 0.1.1\n\n### GDD-X-01 A thing\n\nStatus: Proposed (built)\n');
      // No note: no audit was ever launched.
      expect(run(dir, send).stdout).toBe('');
      expect(() => readFileSync(join(dir, NOTE), 'utf8')).toThrow();
      expect(JSON.parse(run(dir, bash).stdout).hookSpecificOutput.permissionDecisionReason).toContain('L-097');
      // A note for another version: the message to that version's auditor is not this version's audit.
      writeFileSync(join(dir, NOTE), '{"version":"0.1.0","gdd":"abc"}\n');
      expect(run(dir, send).stdout).toBe('');
      expect(JSON.parse(readFileSync(join(dir, NOTE), 'utf8'))).toEqual({ version: '0.1.0', gdd: 'abc' });
      expect(JSON.parse(run(dir, bash).stdout).hookSpecificOutput.permissionDecisionReason).toContain('L-097');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('L-094 as it runs: an edit after the audit denies the commit until the audit is launched again or continued', () => {
    const dir = repo();
    const first = '# GDD\n\nVersion: 0.1.1\n\n### GDD-X-01 A thing\n\nStatus: Proposed (built)\n\nHe swings on with the grip.\n';
    const fixed = first.replace('He swings on with the grip.', 'He lets go at step 60.');
    const again = fixed.replace('step 60', 'step 61');
    try {
      writeFileSync(join(dir, 'docs/GDD.md'), first);
      expect(run(dir, launch('local GDD audit of the branch')).stdout).toBe('');
      expect(JSON.parse(readFileSync(join(dir, NOTE), 'utf8'))).toEqual({ version: '0.1.1', gdd: gddMark(first) });
      expect(run(dir, bash).stdout).toBe('');
      // The audit's finding is fixed: the same version, another text. The commit is denied until the fix is read.
      writeFileSync(join(dir, 'docs/GDD.md'), fixed);
      const denied = JSON.parse(run(dir, bash).stdout);
      expect(denied.hookSpecificOutput.permissionDecision).toBe('deny');
      expect(denied.hookSpecificOutput.permissionDecisionReason).toContain('L-094');
      // A message that does not begin with the words notes nothing; the same auditor continued with one that does: the note takes the
      // new text, and the commit passes.
      expect(run(dir, { tool_name: 'SendMessage', tool_input: { to: 'a1b2c3', message: 'Thanks. Post nothing.' } }).stdout).toBe('');
      expect(JSON.parse(run(dir, bash).stdout).hookSpecificOutput.permissionDecision).toBe('deny');
      expect(run(dir, { tool_name: 'SendMessage', tool_input: { to: 'a1b2c3', message: 'local GDD audit, second pass' } }).stdout).toBe('');
      expect(JSON.parse(readFileSync(join(dir, NOTE), 'utf8'))).toEqual({ version: '0.1.1', gdd: gddMark(fixed) });
      expect(run(dir, bash).stdout).toBe('');
      // Edited once more, and launched again: the same.
      writeFileSync(join(dir, 'docs/GDD.md'), again);
      expect(JSON.parse(run(dir, bash).stdout).hookSpecificOutput.permissionDecisionReason).toContain('L-094');
      expect(run(dir, launch('local GDD audit, third pass')).stdout).toBe('');
      expect(run(dir, bash).stdout).toBe('');
      // A note written before the mark was kept is stale.
      writeFileSync(join(dir, NOTE), '{"version":"0.1.1"}\n');
      expect(JSON.parse(run(dir, bash).stdout).hookSpecificOutput.permissionDecisionReason).toContain('L-094');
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

  it('supports Antigravity invoke_subagent (pr-reviewer and self) and run_command', () => {
    const dir = repo();
    try {
      const agyRun = (input) =>
        spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ ...input, workspacePaths: [dir] }), encoding: 'utf8' });
      const agyCommit = { toolCall: { name: 'run_command', args: { CommandLine: COMMIT, Cwd: dir } } };
      const agyAudit = { toolCall: { name: 'invoke_subagent', args: { Subagents: [{ TypeName: 'self', Prompt: 'local GDD audit of branch' }] } } };
      expect(JSON.parse(agyRun(agyCommit).stdout)).toEqual({ decision: 'allow' });
      writeFileSync(join(dir, 'docs/GDD.md'), '# GDD\n\nVersion: 0.1.1\n\n### GDD-X-01 A thing\n\nStatus: Proposed (built)\n');
      expect(JSON.parse(agyRun(agyCommit).stdout)).toMatchObject({ decision: 'deny' });
      expect(JSON.parse(agyRun(agyAudit).stdout)).toEqual({ decision: 'allow' });
      expect(JSON.parse(readFileSync(join(dir, NOTE), 'utf8'))).toEqual({
        version: '0.1.1',
        gdd: gddMark('# GDD\n\nVersion: 0.1.1\n\n### GDD-X-01 A thing\n\nStatus: Proposed (built)\n'),
      });
      expect(JSON.parse(agyRun(agyCommit).stdout)).toEqual({ decision: 'allow' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
