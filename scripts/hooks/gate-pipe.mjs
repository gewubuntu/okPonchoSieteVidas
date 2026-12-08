#!/usr/bin/env node
// PreToolUse hook for Bash (see .claude/settings.json), the automated check for L-012, and for L-085's missing message file.
// Denies a command that runs the gate and then commits when anything but `&&` joins them: a pipe (`| tail`) keeps only the
// last command's exit status, and `;`, `||` or a new line go on after a failure, so a failing gate could be committed.
// It never fails: any problem prints nothing and exits 0.

import { existsSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { commandText, WORD } from './command-text.mjs';
import { hookCwd, preToolOutput, shellCommand } from './hook-io.mjs';

// A run of the gate, by path or by its npm alias; a mention in `echo`, `grep` or `sed` is not a run.
const GATE = /\bnode\s+(?:-\S+\s+)*(?:[^\s;&|<>()]*\/)?scripts\/check\.mjs\b|\bnpm\s+(?:-\S+\s+)*run(?:-script)?\s+(?:-\S+\s+)*check\b/g;
// A git command that makes a commit: `git commit`, and since L-012's third time (a `git cherry-pick --continue` after a piped gate) also
// `cherry-pick`, `merge`, `revert`, `am` and `rebase` (not `merge-base`, which commits nothing); also with options before it (`git -C <dir> commit`, `git -c key=value commit`).
const COMMIT = /\bgit(?:\s+-[cC]\s+[^\s-]\S*|\s+--?[^\s-][^\s=]*(?:=\S*)?)*\s+(?:commit|cherry-pick|merge|revert|am|rebase)(?![\w-])/g;
// A push, with options before it as for COMMIT (L-078).
const PUSH = /\bgit(?:\s+-[cC]\s+[^\s-]\S*|\s+--?[^\s-][^\s=]*(?:=\S*)?)*\s+push(?![\w-])/;

// L-085: the file a commit reads its message from (`-F <file>`, `--file <file>`, `--file=<file>`), within the commit's own command.
const MESSAGE_FILE = new RegExp(String.raw`^[^;&|\n]*?\s(?:-F\s+|--file(?:=|\s+))(${WORD})`);

/**
 * L-085: the reason to deny a command that runs the gate and then commits with a message file that is not there, or null. Such a command
 * runs the whole gate and then fails at the commit; it happened when the command that wrote the file was denied by a hook and only its gate
 * and commit were run again. A file the command names before the commit (it writes it) and `-` (the message comes from stdin) are fine.
 */
export function messageFileProblem(command, exists = existsSync, cwd = process.cwd()) {
  if (typeof command !== 'string') return null;
  const text = commandText(command);
  for (const commit of text.matchAll(COMMIT)) {
    const before = text.slice(0, commit.index);
    if ([...before.matchAll(GATE)].length === 0) continue;
    const word = MESSAGE_FILE.exec(text.slice(commit.index))?.[1];
    if (word === undefined) continue;
    const file = word.replace(/^(['"])(.*)\1$/, '$2');
    if (file === '-' || before.includes(file)) continue;
    if (!exists(isAbsolute(file) ? file : join(cwd, file))) {
      return `L-085: this command runs the gate and then commits with the message file ${file}, which does not exist, so the commit would fail after the whole gate. Write the file first (if an earlier command that wrote it was denied, none of that command ran), then run this again.`;
    }
  }
  return null;
}

/** The reason to deny a shell command, or null when it is fine. */
export function gateProblem(command) {
  if (typeof command !== 'string') return null;
  // Here-document bodies no shell reads are text (commandText, shared with the other hooks).
  const text = commandText(command);
  for (const commit of text.matchAll(COMMIT)) {
    const gate = [...text.slice(0, commit.index).matchAll(GATE)].at(-1);
    if (!gate) continue;
    // Redirections such as `2>&1` and `&> log` are fine, and so is a pipe after `set -o pipefail`; every other `|`, `;`,
    // `&` on its own or new line between them is not.
    let between = text.slice(gate.index, commit.index).replace(/\d?>&\d|&>>?|&&/g, '');
    if (/\bset\s+-[a-z]*o\s+pipefail\b/.test(text.slice(0, gate.index))) between = between.replace(/(?<!\|)\|(?!\|)/g, '');
    if (/[|;&\n]/.test(between)) {
      return (
        'L-012: this command commits after the gate with something other than `&&` between them, so a failing gate could be ' +
        'committed (a pipe keeps only the last exit status; `;`, `||` and new lines go on after a failure). Run ' +
        '`node scripts/check.mjs && git commit ...` with no pipe (or after `set -o pipefail`), and read the output from a separate run if needed.'
        // L-085: that none of the command ran is added to every denied command's reason by `preToolOutput` (scripts/hooks/hook-io.mjs).
      );
    }
    // L-078: the push is its own command, made after reading that the gate passed and the head moved; chained after the commit, a
    // failed gate's output is easy to miss and the push goes on in the next command as if the commit had been made.
    if (PUSH.test(text.slice(commit.index))) {
      return (
        'L-078: this command runs the gate, commits and pushes in one go. Run `node scripts/check.mjs && git commit ...` first, read ' +
        'that the gate passed and `git log -1 --oneline` shows the new commit, then push in its own command.'
      );
    }
  }
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => (raw += chunk));
  process.stdin.on('end', () => {
    try {
      const input = JSON.parse(raw);
      const cmd = shellCommand(input);
      const reason = cmd === null ? null : (gateProblem(cmd) ?? messageFileProblem(cmd, existsSync, hookCwd(input)));
      const out = preToolOutput(input, reason ? 'deny' : null, reason);
      if (out) process.stdout.write(out);
    } catch {
      // Never break the session over a malformed input.
    }
    process.exit(0);
  });
}
