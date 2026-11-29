#!/usr/bin/env node
// PreToolUse hook for Agent and for Bash (see .claude/settings.json), the automated guard for L-097 (user, 2026-11-29: "yes, build the
// hook for L-097"). A sentence that says a thing is built, named or decided was six times written into the GDD unchecked, the last time
// because the local GDD audit of `harness-gdd-update` step 6 was not launched before the commit.
//   - Launching the `pr-reviewer` with a prompt that begins "local GDD audit" notes the GDD's version in `.gdd-audit.json` (git ignores it).
//   - A `git commit` while `docs/GDD.md` differs from HEAD in its `Version:` line, a `Status:` line or a changelog line is denied
//     unless that note names the GDD's version as it now stands.
// One audit per GDD version: a PR has one version (the gate's `gdd-one-version`), so fixing the audit's findings needs no second audit,
// and a later commit of the same PR is the `pr-reviewer`'s to read after its push. The hook cannot tell whether the audit's findings
// were fixed; it makes the step impossible to skip. Only `git commit` is read: a merge, a rebase or a cherry-pick brings commits made
// elsewhere. Not covered: a commit made in another checkout with `git -C <dir> commit` is read against this checkout's GDD, not that
// one's; and a commit made by a script or an alias that does not write the two words (`npm run release`, `git ci`). It never fails: any problem prints nothing and exits 0.

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { commandText, WORD } from './command-text.mjs';

/** The note's file, at the project's root. */
export const NOTE = '.gdd-audit.json';
// One token of a command: a shell word (quoted parts with their spaces and separators inside them), or a separator between commands.
const TOKEN = new RegExp(`${WORD}|[;&|()\\n]`, 'g');

/**
 * Whether a command makes a commit: in one simple command (up to the next `;`, `&`, `|`, parenthesis or new line), the word `git`
 * (or a path that ends in `/git`) with the word `commit` anywhere after it. Whatever stands between them is not read, so every
 * spelling of git's own options passes through here: several of them, a value that is the next word, a quoted value with a space
 * (`git -c user.name="A B" commit`). It leans to yes: `git log --grep commit` is read as a commit too, and is only ever denied
 * while the GDD waits for its audit. A word in quotes is read again as a command of its own (`bash -c "git commit -m x"`).
 */
export function makesCommit(text) {
  let git = false;
  for (const [token] of String(text).matchAll(TOKEN)) {
    if (/^[;&|)\n]$/.test(token)) git = false;
    else if (token === 'git' || token.endsWith('/git')) git = true;
    else if (git && token === 'commit') return true;
    else if (/^(["']).*\1$/s.test(token) && makesCommit(token.slice(1, -1))) return true;
  }
  return false;
}
// A line the diff adds or removes that is the version, a section's status or a changelog entry.
const AUDITED_LINE = /^[+-](?:Version: |Status: |- \*\*\d+\.\d+\.\d+\*\* )/m;

// The agents that can run the audit: the `pr-reviewer`, and the general-purpose agent `CLAUDE.md` names for a session that lacks it.
const AUDITORS = new Set(['pr-reviewer', 'general-purpose']);

/**
 * Whether the tool call launches the local GDD audit: one of those agents with a prompt that begins with those words, in any case, as
 * they stand in place of a PR number. A review prompt that only mentions them further on is no audit.
 */
export function isAuditLaunch(input) {
  return input?.tool_name === 'Agent' && AUDITORS.has(input?.tool_input?.subagent_type) && /^\s*local GDD audit\b/i.test(String(input.tool_input.prompt ?? ''));
}

/** The GDD's version from its text (`Version: 0.13.15`), or null. */
export const versionOf = (gdd) => /^Version: (\d+\.\d+\.\d+)\s*$/m.exec(String(gdd ?? ''))?.[1] ?? null;

/** Whether a diff of `docs/GDD.md` changes its version, a status line or a changelog entry (the lines' own `+++`/`---` headers do not count). */
export const changesAudited = (diff) => AUDITED_LINE.test(String(diff ?? ''));

/**
 * The reason to deny a shell command, or null. `diff` is `git diff HEAD -- docs/GDD.md`, `version` the working tree's GDD version and
 * `audited` the version the note names (null: no note).
 */
export function auditProblem(command, diff, version, audited) {
  if (typeof command !== 'string' || !makesCommit(commandText(command))) return null;
  if (!changesAudited(diff)) return null;
  if (version !== null && version === audited) return null;
  return (
    `L-097: this commit changes a status line, the version or the changelog of docs/GDD.md, and no local GDD audit has been launched for GDD ${version ?? '(no version found)'}` +
    (audited ? ` (the last one was for ${audited})` : '') +
    '. Launch the pr-reviewer subagent (or, where the session lacks it, a general-purpose agent told to follow .claude/agents/pr-reviewer.md) with a prompt that begins "local GDD audit" in place of a PR number (harness-gdd-update step 6), give it the user\'s words for each decision and the IDs and terms hunted, fix what it finds, then commit. ' +
    'None of this command ran: re-run every part of it.'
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
      const here = input?.cwd ?? process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
      const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: here, encoding: 'utf8' });
      const root = top.status === 0 && top.stdout.trim() !== '' ? top.stdout.trim() : here;
      const version = versionOf(read(join(root, 'docs/GDD.md')));
      if (isAuditLaunch(input)) {
        if (version !== null) writeFileSync(join(root, NOTE), `${JSON.stringify({ version })}\n`);
      } else if (input?.tool_name === 'Bash') {
        const diff = spawnSync('git', ['diff', 'HEAD', '--', 'docs/GDD.md'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).stdout;
        const audited = notedVersion(read(join(root, NOTE)));
        const reason = auditProblem(input.tool_input?.command, diff, version, audited);
        if (reason) {
          process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
        }
      }
    } catch {
      // Never break the session over a malformed input.
    }
    process.exit(0);
  });
}
