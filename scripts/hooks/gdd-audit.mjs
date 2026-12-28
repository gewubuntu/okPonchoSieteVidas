#!/usr/bin/env node
// PreToolUse hook for Agent, SendMessage and Bash (see .claude/settings.json), the automated guard for L-097 and L-094 (user, 2026-11-29: "yes, build the
// hook for L-097"). A sentence that says a thing is built, named or decided was six times written into the GDD unchecked, the last time
// because the local GDD audit of `harness-gdd-update` was not launched before the commit. Since 2026-12-28 (user: "Faster checks and
// lighter rules") only the full process has that audit: the sections `FULL_SECTIONS` names (AGENTS.md, Light and full).
//   - Launching the `pr-reviewer` with a prompt that begins "local GDD audit" notes a mark of the GDD's text in `.gdd-audit.json` (git
//     ignores it); so does continuing an auditor with a `SendMessage` whose message begins with the same words, once an audit was launched.
//   - A `git commit` that changes the `Status:` line of such a section, or adds or removes one, is denied unless that note holds the mark
//     of the GDD's text as it now stands (a sentence rewritten after the audit was committed unread, L-094).
// The hook cannot tell whether the audit's findings were fixed, nor who receives a message (in Antigravity only a new launch is noted); it
// keeps the step from being forgotten, and is no guard against a command written to get round it. Only `git commit` is read: a merge, a
// rebase or a cherry-pick brings commits made elsewhere, and so does the commit that ends a merge with conflicts: a status it takes as it
// stands on the merged side is not its own. Not covered: a commit made in another checkout with `git -C <dir> commit` is read
// against this checkout's GDD; and what `makesCommit` names as not read. It never fails: any problem prints nothing and exits 0.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sectionTexts } from '../gdd-sections.mjs';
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
/** The sections whose changes take the full process: how Poncho moves, the fixed step and its replays, saves, and the wallet and server work. */
export const FULL_SECTIONS = /^GDD-(?:MOV-\d+|CHAIN-\d+|LIFE-06|PRG-02|TEC-02|TEC-08|TEC-09|TEC-10|UI-06)$/;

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
 * hook cannot see which agent receives it.
 */
export function isAuditResume(input) {
  return input?.tool_name === 'SendMessage' && AUDIT_WORDS.test(String(input.tool_input?.message ?? ''));
}

/** A mark of the GDD's text, the same for the same text: what the audit was launched on, and what a commit holds. Null for no text. */
export const gddMark = (gdd) => (typeof gdd === 'string' ? createHash('sha256').update(gdd).digest('hex') : null);

/** A section's `Status:` line, or undefined with no section or no such line. */
const statusOf = (section) => /^Status: .*$/m.exec(section ?? '')?.[0];

/**
 * The full-process sections whose `Status:` line differs between two texts of the GDD, those only one of them has included. In the middle
 * of a merge `merged` is the GDD of the side being merged in, and a section that stands as it does there is left out.
 */
export function auditedSections(before, after, merged = null) {
  const now = sectionTexts(after);
  const differs = (text) => {
    const old = sectionTexts(text);
    return (id) => statusOf(old.get(id)) !== statusOf(now.get(id)) || old.has(id) !== now.has(id);
  };
  const ids = [...new Set([...now.keys(), ...sectionTexts(before).keys()])].filter((id) => FULL_SECTIONS.test(id)).filter(differs(before));
  return merged === null ? ids : ids.filter(differs(merged));
}

/**
 * The reason to deny a shell command, or null. `sections` are the `auditedSections` the commit changes, `mark` is the mark of the GDD's
 * text now and `audited` the one the last audit was noted with (null: no audit).
 */
export function auditProblem(command, sections, mark, audited) {
  if (typeof command !== 'string' || !makesCommit(commandText(command))) return null;
  if (sections.length === 0 || mark === audited) return null;
  const what = audited === null
    ? 'and no local GDD audit has been launched'
    : 'and docs/GDD.md was edited after the last local GDD audit was launched, so that audit did not read the text this commit holds';
  return (
    `L-097, L-094: this commit changes the status of ${sections.join(', ')}, which takes the full process (AGENTS.md, Light and full), ${what}. ` +
    'Launch the pr-reviewer subagent (or, where the session lacks it, a general-purpose / self agent told to follow .claude/agents/pr-reviewer.md or .agents/agents/pr-reviewer.md) with a prompt that begins "local GDD audit" in place of a PR number, or continue the same auditor with a SendMessage that begins with those words and names the sentences changed since; give it the user\'s words for each decision, fix what it finds, then commit. ' +
    'If this command only names a commit and makes none (a search, a comment), run it without the word.'
  );
}

/** The mark of the GDD's text a note holds, or null: no note, or one that does not read. */
export function notedMark(note) {
  try {
    const gdd = JSON.parse(note ?? 'null')?.gdd;
    return typeof gdd === 'string' ? gdd : null;
  } catch {
    return null;
  }
}

/** Whether a tool call notes the audit of the GDD as it stands: a launch does, and a message that continues an auditor once one was launched. */
export const notesAudit = (input, audited) => isAuditLaunch(input) || (isAuditResume(input) && audited !== null);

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
      const mark = gddMark(gdd);
      const audited = notedMark(read(join(root, NOTE)));
      let reason = null;
      if (mark !== null && notesAudit(input, audited)) writeFileSync(join(root, NOTE), `${JSON.stringify({ gdd: mark })}\n`);
      const cmd = shellCommand(input);
      if (cmd !== null && gdd !== null) {
        const head = spawnSync('git', ['show', 'HEAD:docs/GDD.md'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
        // In the middle of a merge, the other side's text; no such commit otherwise.
        const merged = spawnSync('git', ['show', 'MERGE_HEAD:docs/GDD.md'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
        if (head.status === 0) reason = auditProblem(cmd, auditedSections(head.stdout, gdd, merged.status === 0 ? merged.stdout : null), mark, audited);
      }
      const out = preToolOutput(input, reason ? 'deny' : null, reason);
      if (out) process.stdout.write(out);
    } catch {
      // Never break the session over a malformed input.
    }
    process.exit(0);
  });
}
