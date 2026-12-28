// L-097, L-094: a commit that changes the status of a full-process section of the GDD needs a local GDD audit of the text it holds.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NOTE, auditProblem, auditedSections, FULL_SECTIONS, gddMark, isAuditLaunch, isAuditResume, notedMark, notesAudit, shellWords } from './gdd-audit.mjs';

const HOOK = fileURLToPath(new URL('./gdd-audit.mjs', import.meta.url));
const launch = (prompt, subagent_type = 'pr-reviewer', tool_name = 'Agent') => ({ tool_name, tool_input: { subagent_type, prompt } });
const MOV = ['GDD-MOV-01'];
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

describe('L-097 which GDD changes need the audit', () => {
  const gdd = (...sections) => ['# GDD', '', ...sections.flatMap(([id, status, body = 'A sentence.']) => [`### ${id} A thing`, '', ...(status ? [`Status: ${status}`, ''] : []), body, ''])].join('\n');
  const base = gdd(['GDD-MOV-01', 'Proposed'], ['GDD-WLD-01', 'Proposed']);

  it('the status of a full-process section, changed, added with its section or removed with it', () => {
    expect(auditedSections(base, gdd(['GDD-MOV-01', 'Decided'], ['GDD-WLD-01', 'Proposed']))).toEqual(MOV);
    expect(auditedSections(gdd(['GDD-WLD-01', 'Proposed']), base)).toEqual(MOV);
    expect(auditedSections(base, gdd(['GDD-WLD-01', 'Proposed']))).toEqual(MOV);
    expect(auditedSections(gdd(['GDD-WLD-01', 'Proposed']), gdd(['GDD-WLD-01', 'Proposed'], ['GDD-MOV-01', null]))).toEqual(MOV);
  });

  it("not a sentence of it, nor another section's status", () => {
    expect(auditedSections(base, base)).toEqual([]);
    expect(auditedSections(base, gdd(['GDD-MOV-01', 'Proposed', 'Another. It read Status: Decided before.'], ['GDD-WLD-01', 'Proposed']))).toEqual([]);
    expect(auditedSections(base, gdd(['GDD-MOV-01', 'Proposed'], ['GDD-WLD-01', 'Decided']))).toEqual([]);
  });

  it('in a merge, not a status that stands as it does on the merged side, but one that stands so on neither', () => {
    const decided = gdd(['GDD-MOV-01', 'Decided'], ['GDD-WLD-01', 'Proposed']);
    expect(auditedSections(base, decided, decided)).toEqual([]);
    expect(auditedSections(base, decided, base)).toEqual(MOV);
    expect(auditedSections(base, gdd(['GDD-MOV-01', 'Deprecated'], ['GDD-WLD-01', 'Proposed']), decided)).toEqual(MOV);
    expect(auditedSections(gdd(['GDD-WLD-01', 'Proposed']), base, base), 'a section the merged side added').toEqual([]);
    expect(auditedSections(base, gdd(['GDD-WLD-01', 'Proposed']), gdd(['GDD-WLD-01', 'Proposed'])), 'one it removed').toEqual([]);
  });

  it.each(['GDD-MOV-09', 'GDD-CHAIN-01', 'GDD-LIFE-06', 'GDD-PRG-02', 'GDD-TEC-02', 'GDD-TEC-08', 'GDD-TEC-09', 'GDD-TEC-10', 'GDD-UI-06'])('%s takes the full process', (id) => {
    expect(FULL_SECTIONS.test(id)).toBe(true);
  });

  it.each(['GDD-LIFE-01', 'GDD-PRG-01', 'GDD-TEC-06', 'GDD-UI-02', 'GDD-CTL-03', 'GDD-WLD-19', 'GDD-ENM-04', 'GDD-ART-06', `${'GDD-TEC-02'}0`, `X${'GDD-MOV-01'}`])('%s takes the light one', (id) => {
    expect(FULL_SECTIONS.test(id)).toBe(false);
  });
});

describe('L-097 a commit without the audit is denied', () => {
  it('denies a commit when no audit was noted, and names the sections', () => {
    const reason = auditProblem(COMMIT, ['GDD-MOV-01', 'GDD-PRG-02'], 'aa', null);
    expect(reason).toContain('the status of GDD-MOV-01, GDD-PRG-02,');
    expect(reason).toContain('no local GDD audit has been launched');
  });

  it('denies it when the GDD was edited after the audit was launched, and says so', () => {
    const reason = auditProblem(COMMIT, MOV, 'bb', 'aa');
    expect(reason).toContain('edited after the last local GDD audit');
    expect(reason).toContain('SendMessage');
  });

  it('lets it through when the GDD is the text the audit was launched on, when it changes no such status, and when no commit is made', () => {
    expect(auditProblem(COMMIT, MOV, 'aa', 'aa')).toBeNull();
    expect(auditProblem(COMMIT, [], 'bb', null)).toBeNull();
    expect(auditProblem(COMMIT, [], 'bb', 'aa')).toBeNull();
    expect(auditProblem('git status', MOV, 'bb', null)).toBeNull();
    expect(auditProblem(undefined, MOV, 'bb', null)).toBeNull();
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
    expect(auditProblem(command, MOV, 'aa', null)).not.toBeNull();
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
    expect(auditProblem(command, MOV, 'aa', null)).toBeNull();
  });

  it('the words of a command are what the shell hands on, with null where a command ends', () => {
    expect([...shellWords('git -c a="b c" \\commit>out 2>&1; x \'y z\' # note\nq')]).toEqual(['git', '-c', 'a=b c', 'commit', 'out', '2', '1', null, 'x', 'y z', null, 'q']);
    expect([...shellWords('a "" b')]).toEqual(['a', '', 'b']);
    expect([...shellWords('')]).toEqual([]);
  });
});

describe('L-094 the mark, and the message that continues an audit', () => {
  const resume = (message, tool_name = 'SendMessage') => ({ tool_name, tool_input: { to: 'a1b2c3', message } });

  it('the mark of the GDD is the same for the same text, another for another, and null for no text', () => {
    expect(gddMark('Version: 0.1.1\n')).toBe(gddMark('Version: 0.1.1\n'));
    expect(gddMark('Version: 0.1.1\n')).toMatch(/^[0-9a-f]{64}$/);
    expect(gddMark('Version: 0.1.1\nA sentence.\n')).not.toBe(gddMark('Version: 0.1.1\nA sentence rewritten.\n'));
    expect(gddMark(null)).toBeNull();
    expect(gddMark(undefined)).toBeNull();
  });

  it("reads the note's mark only when it is text", () => {
    expect(notedMark('{"gdd":"abc"}')).toBe('abc');
    expect(notedMark('{"version":"0.1.1"}')).toBeNull();
    expect(notedMark('{"gdd":7}')).toBeNull();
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

  it('a launch notes the audit whatever the note holds; a continued audit only once one was launched; nothing else does', () => {
    expect(notesAudit(launched, null)).toBe(true);
    expect(notesAudit(launched, 'aa')).toBe(true);
    expect(notesAudit(continued, 'aa')).toBe(true);
    expect(notesAudit(continued, null)).toBe(false);
    expect(notesAudit({ tool_name: 'Bash', tool_input: { command: 'git status' } }, 'aa')).toBe(false);
    expect(notesAudit({ tool_name: 'SendMessage', tool_input: { to: 'a1b2c3', message: 'Thanks.' } }, 'aa')).toBe(false);
  });
});

describe('L-097 the hook as it runs', () => {
  const run = (cwd, input) => spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ ...input, cwd }), encoding: 'utf8' });
  const gdd = (status, sentence = 'He runs.') => `# GDD\n\n### GDD-MOV-01 Run\n\nStatus: ${status}\n\n${sentence}\n`;
  /** A repository with that GDD committed, given to `test` with a writer of its GDD, and removed after. */
  const inRepo = (test) => {
    const dir = mkdtempSync(join(tmpdir(), 'gdd-audit-'));
    const git = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
    const write = (text) => writeFileSync(join(dir, 'docs/GDD.md'), text);
    try {
      git('init', '-q');
      git('config', 'user.email', 'a@b.c');
      git('config', 'user.name', 'a');
      mkdirSync(join(dir, 'docs'));
      write(gdd('Proposed'));
      git('add', '-A');
      git('commit', '-q', '-m', 'first');
      test(dir, write);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  const bash = { tool_name: 'Bash', tool_input: { command: COMMIT } };
  const send = { tool_name: 'SendMessage', tool_input: { to: 'a1b2c3', message: 'local GDD audit, second pass' } };
  const note = (dir) => JSON.parse(readFileSync(join(dir, NOTE), 'utf8'));
  const denied = (dir, cwd = dir) => JSON.parse(run(cwd, bash).stdout).hookSpecificOutput;

  it('denies the commit, notes the text at the launch, then lets it through; an edit denies it again until the auditor reads it', () => inRepo((dir, write) => {
    expect(run(dir, bash).stdout).toBe(''); // nothing changed yet
    write(gdd('Proposed', 'He runs fast.'));
    expect(run(dir, bash).stdout, 'a sentence alone').toBe('');
    write(gdd('Decided'));
    expect(denied(dir)).toMatchObject({ permissionDecision: 'deny' });
    expect(denied(dir).permissionDecisionReason).toContain('GDD-MOV-01');
    // From a folder inside the repository the hook still finds the GDD at the top: the commit is denied there too, and the launch notes there.
    mkdirSync(join(dir, 'scripts'));
    expect(denied(dir, join(dir, 'scripts')).permissionDecision).toBe('deny');
    // A message to an auditor when none was launched notes nothing.
    expect(run(dir, send).stdout).toBe('');
    expect(() => note(dir)).toThrow();
    expect(run(join(dir, 'scripts'), launch('local GDD audit of the branch')).stdout).toBe('');
    expect(note(dir)).toEqual({ gdd: gddMark(gdd('Decided')) });
    expect(run(dir, bash).stdout).toBe('');
    write(gdd('Decided', 'He runs at 2.2 px a step.'));
    expect(denied(dir).permissionDecisionReason).toContain('edited after the last local GDD audit');
    expect(run(dir, send).stdout).toBe('');
    expect(run(dir, bash).stdout).toBe('');
  }));

  it("lets the commit that ends a merge with conflicts through with the merged side's status, and denies one with a status of its own", () => inRepo((dir, write) => {
    const git = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
    const other = (text) => writeFileSync(join(dir, 'other.txt'), text);
    git('branch', 'theirs');
    other('ours');
    git('add', '-A');
    git('commit', '-q', '-m', 'ours');
    git('checkout', '-q', 'theirs');
    write(gdd('Decided'));
    other('theirs');
    git('add', '-A');
    git('commit', '-q', '-m', 'theirs');
    git('checkout', '-q', '-');
    expect(git('merge', 'theirs').status, 'the merge stops at a conflict').toBe(1);
    other('both');
    git('add', '-A');
    expect(run(dir, bash).stdout).toBe('');
    write(gdd('Deprecated'));
    expect(denied(dir).permissionDecisionReason).toContain('GDD-MOV-01');
    // Once the merge is over, the same status is this checkout's own change again.
    write(gdd('Decided'));
    git('merge', '--quit');
    expect(denied(dir).permissionDecision).toBe('deny');
  }));

  it('a PR review launch notes nothing, a malformed input prints nothing and exits 0, and a note that does not read is no note', () => inRepo((dir, write) => {
    run(dir, launch('Review pull request 1'));
    expect(() => note(dir)).toThrow();
    const bad = spawnSync(process.execPath, [HOOK], { input: 'not json', encoding: 'utf8' });
    expect([bad.status, bad.stdout]).toEqual([0, '']);
    write(gdd('Decided'));
    for (const text of ['not json', '{"version":"0.1.1"}']) {
      writeFileSync(join(dir, NOTE), text);
      expect(denied(dir).permissionDecision, text).toBe('deny');
    }
  }));

  it('supports Antigravity invoke_subagent (pr-reviewer and self) and run_command', () => inRepo((dir, write) => {
    const agyRun = (input) => JSON.parse(spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ ...input, workspacePaths: [dir] }), encoding: 'utf8' }).stdout);
    const agyCommit = { toolCall: { name: 'run_command', args: { CommandLine: COMMIT, Cwd: dir } } };
    const agyAudit = { toolCall: { name: 'invoke_subagent', args: { Subagents: [{ TypeName: 'self', Prompt: 'local GDD audit of branch' }] } } };
    expect(agyRun(agyCommit)).toEqual({ decision: 'allow' });
    write(gdd('Decided'));
    expect(agyRun(agyCommit)).toMatchObject({ decision: 'deny' });
    expect(agyRun(agyAudit)).toEqual({ decision: 'allow' });
    expect(agyRun(agyCommit)).toEqual({ decision: 'allow' });
  }));
});
