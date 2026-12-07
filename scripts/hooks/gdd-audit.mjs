#!/usr/bin/env node
// PreToolUse hook for Agent, SendMessage and Bash (see .claude/settings.json), the automated guard for L-097 and L-094 (user, 2026-11-29: "yes, build the
// hook for L-097"). A sentence that says a thing is built, named or decided was six times written into the GDD unchecked, the last time
// because the local GDD audit of `harness-gdd-update` step 6 was not launched before the commit.
//   - Launching the `pr-reviewer` with a prompt that begins "local GDD audit" notes the GDD's version, and a mark of its text, in
//     `.gdd-audit.json` (git ignores it).
//   - A `git commit` while `docs/GDD.md` differs from HEAD in its `Version:` line, a `Status:` line or a changelog line is denied
//     unless that note names the GDD's version as it now stands, and its text as it now stands.
// The note also holds a mark of the GDD's text as it stood at the launch (L-094; user, 2026-12-07: "Yes, build it (Recommended)", to "the
// hook compares the audit's launch with the last change to docs/GDD.md and refuses a stale one"): a sentence rewritten after the audit
// was committed unread, as a review of an older head does not cover new commits (L-043). So such a commit is also denied when the GDD's
// text is no longer the text the last audit was launched on: the audit is launched again, or the same auditor is continued with a
// `SendMessage` whose message begins "local GDD audit" (a continued auditor reads the diff again; the hook cannot see who receives the
// message, and in Antigravity only a new launch is noted). Such a message only moves the mark of a version whose audit was launched:
// with no note, or one for another version, it notes nothing, so the launch L-097 asks for cannot be skipped by it. The hook cannot tell whether the audit's findings
// were fixed; it keeps the step from being forgotten (it is no guard against a command written to get round it). Only `git commit` is read: a merge, a rebase or a cherry-pick brings commits made
// elsewhere. Not covered: a commit made in another checkout with `git -C <dir> commit` is read against this checkout's GDD, not that
// one's; and what `makesCommit` names as not read (a word made by expansion, an alias, a script that commits). It never fails: any problem prints nothing and exits 0.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { commandText } from './command-text.mjs';
import { hookCwd, preToolOutput, shellCommand, subagentLaunches } from './hook-io.mjs';

/** The note's file, at the project's root. */
export const NOTE = '.gdd-audit.json';
/**
 * The words of a command as the shell would hand them on, quotes and backslashes taken out, with `null` where one simple command ends
 * (`;`, `|`, a lone `&`, a new line). A redirection (`<`, `>`, and the `&` beside a `>`) and a parenthesis end a word and not the
 * command, so `git -C $(pwd) commit` and `git commit>/dev/null` stay one command. A `#` that opens a word opens a comment.
 */
export function* shellWords(text) {
  let word = null;
  const flush = function* () {
    if (word !== null) yield word;
    word = null;
  };
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '\\') {
      word = (word ?? '') + (text[i + 1] ?? '');
      i += 1;
    } else if (c === "'") {
      const close = text.indexOf("'", i + 1);
      const end = close === -1 ? text.length : close;
      word = (word ?? '') + text.slice(i + 1, end);
      i = end;
    } else if (c === '"') {
      word ??= '';
      for (i += 1; i < text.length && text[i] !== '"'; i += 1) {
        if (text[i] === '\\') i += 1;
        word += text[i] ?? '';
      }
    } else if (c === '$' && (text[i + 1] === "'" || text[i + 1] === '"')) {
      // `$'...'` and `$"..."` are quoted words: the `$` is no part of them.
      word ??= '';
    } else if (c === '#' && word === null) {
      const line = text.indexOf('\n', i);
      i = (line === -1 ? text.length : line) - 1;
    } else if (' \t<>()'.includes(c) || (c === '&' && (text[i - 1] === '>' || text[i + 1] === '>'))) {
      yield* flush();
    } else if (';&|\n'.includes(c)) {
      yield* flush();
      yield null;
    } else {
      word = (word ?? '') + c;
    }
  }
  yield* flush();
}

/**
 * Whether a command makes a commit: in one simple command, the word `git` (or a path that ends in `/git`) with the word `commit`
 * anywhere after it, each as the shell reads it (`"git"`, `\git`, `comm"it"`). What stands between them is not read, so git's own
 * options pass however they are written. A word that still holds white space (a quoted or escaped command, `bash -c "git commit"`)
 * is read again as a command. It leans to yes, and so denies some commands that make no commit while the GDD waits for its audit:
 * `commit` as any later word (`git log --grep commit`, `git help commit`), a mention in quotes (`grep "git commit" scripts`).
 * It is a guard against forgetting the audit, not against getting round it. Not read: a word the shell makes by expansion
 * (`c=commit; git $c`, `$(which git) commit`, `git {commit,-m,x}`, `xargs git`), an alias or a script that commits.
 */
export function makesCommit(text) {
  let git = false;
  for (const word of shellWords(String(text))) {
    if (word === null) git = false;
    else if (word === 'git' || word.endsWith('/git')) git = true;
    else if (git && word === 'commit') return true;
    else if (/\s/.test(word) && makesCommit(word)) return true;
  }
  return false;
}
// A line the diff adds or removes that is the version, a section's status or a changelog entry.
const AUDITED_LINE = /^[+-](?:Version: |Status: |- \*\*\d+\.\d+\.\d+\*\* )/m;

// The words an audit's prompt, or a message that continues one, begins with, in any case.
const AUDIT_WORDS = /^\s*local GDD audit\b/i;

// The agents that can run the audit: `pr-reviewer`, and the fallback agents (`general-purpose` in Claude Code, `self` in Antigravity).
const AUDITORS = new Set(['pr-reviewer', 'general-purpose', 'self']);

/**
 * Whether the tool call launches the local GDD audit: one of those agents with a prompt that begins with those words, in any case, as
 * they stand in place of a PR number. A review prompt that only mentions them further on is no audit.
 */
export function isAuditLaunch(input) {
  return subagentLaunches(input).some((s) => AUDITORS.has(s.type) && AUDIT_WORDS.test(String(s.prompt ?? '')));
}

/**
 * Whether the tool call continues an auditor (L-094): Claude Code's `SendMessage` with a message that begins with the same words. The
 * hook cannot see which agent receives it; it is a guard against forgetting the second audit, not against getting round it.
 */
export function isAuditResume(input) {
  return input?.tool_name === 'SendMessage' && AUDIT_WORDS.test(String(input.tool_input?.message ?? ''));
}

/** A mark of the GDD's text, the same for the same text: what the audit was launched on, and what a commit holds. Null for no text. */
export const gddMark = (gdd) => (typeof gdd === 'string' ? createHash('sha256').update(gdd).digest('hex') : null);

/** The GDD's version from its text (`Version: 0.13.15`), or null. */
export const versionOf = (gdd) => /^Version: (\d+\.\d+\.\d+)\s*$/m.exec(String(gdd ?? ''))?.[1] ?? null;

/** Whether a diff of `docs/GDD.md` changes its version, a status line or a changelog entry (the lines' own `+++`/`---` headers do not count). */
export const changesAudited = (diff) => AUDITED_LINE.test(String(diff ?? ''));

/**
 * The reason to deny a shell command, or null. `diff` is `git diff HEAD -- docs/GDD.md`, `version` the working tree's GDD version and
 * `audited` the version the note names (null: no note); `mark` is the mark of the GDD's text now and `auditedMark` the one the note
 * holds (null: a note written before the mark was kept).
 */
export function auditProblem(command, diff, version, audited, mark, auditedMark) {
  if (typeof command !== 'string' || !makesCommit(commandText(command))) return null;
  if (!changesAudited(diff)) return null;
  if (version !== null && version === audited) {
    if (mark === auditedMark) return null;
    return (
      `L-094: docs/GDD.md was edited after the last local GDD audit of GDD ${version} was launched, so that audit did not read the text this commit holds. ` +
      'Launch it again, or continue the same auditor with a SendMessage whose message begins "local GDD audit" and names the sentences changed since (in Antigravity, launch it again); fix what it finds and have it read those fixes too, then commit. ' +
      'If this command only names a commit and makes none (a search, a comment), run it without the word. None of this command ran: re-run every part of it.'
    );
  }
  return (
    `L-097: this commit changes a status line, the version or the changelog of docs/GDD.md, and no local GDD audit has been launched for GDD ${version ?? '(no version found)'}` +
    (audited ? ` (the last one was for ${audited})` : '') +
    '. Launch the pr-reviewer subagent (or, where the session lacks it, a general-purpose / self agent told to follow .claude/agents/pr-reviewer.md or .agents/agents/pr-reviewer.md) with a prompt that begins "local GDD audit" in place of a PR number (harness-gdd-update step 6), give it the user\'s words for each decision and the IDs and terms hunted, fix what it finds, then commit. ' +
    'If this command only names a commit and makes none (a search, a comment), launch the audit or run it without the word. None of this command ran: re-run every part of it.'
  );
}

/** The version a note's text names, or null: no note, one that does not read, or one whose version is no text. */
export function notedVersion(note) {
  try {
    const version = JSON.parse(note ?? 'null')?.version;
    return typeof version === 'string' ? version : null;
  } catch {
    return null;
  }
}

/**
 * Whether a tool call notes the audit of the GDD as it stands: a launch does, and a message that continues an auditor does only when
 * the note already names this version, so that it moves the mark and never stands in for the launch (L-097). `audited` is the version
 * the note names.
 */
export function notesAudit(input, version, audited) {
  if (version === null) return false;
  return isAuditLaunch(input) || (isAuditResume(input) && audited === version);
}

/** The mark of the GDD's text a note holds, or null: no note, one that does not read, or one written before the mark was kept. */
export function notedMark(note) {
  try {
    const gdd = JSON.parse(note ?? 'null')?.gdd;
    return typeof gdd === 'string' ? gdd : null;
  } catch {
    return null;
  }
}

const read = (path) => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => (raw += chunk));
  process.stdin.on('end', () => {
    try {
      const input = JSON.parse(raw);
      // The repository's top, not the folder the session stands in: from `scripts/` the GDD would not be found and every commit would pass.
      const here = hookCwd(input);
      const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: here, encoding: 'utf8' });
      const root = top.status === 0 && top.stdout.trim() !== '' ? top.stdout.trim() : here;
      const gdd = read(join(root, 'docs/GDD.md'));
      const version = versionOf(gdd);
      const note = read(join(root, NOTE));
      let reason = null;
      if (isAuditLaunch(input) || isAuditResume(input)) {
        if (notesAudit(input, version, notedVersion(note))) writeFileSync(join(root, NOTE), `${JSON.stringify({ version, gdd: gddMark(gdd) })}\n`);
      } else {
        const cmd = shellCommand(input);
        if (cmd !== null) {
          const diff = spawnSync('git', ['diff', 'HEAD', '--', 'docs/GDD.md'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).stdout;
          reason = auditProblem(cmd, diff, version, notedVersion(note), gddMark(gdd), notedMark(note));
        }
      }
      const out = preToolOutput(input, reason ? 'deny' : null, reason);
      if (out) process.stdout.write(out);
    } catch {
      // Never break the session over a malformed input.
    }
    process.exit(0);
  });
}
