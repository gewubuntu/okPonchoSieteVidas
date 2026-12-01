#!/usr/bin/env node
// PreToolUse hook for Bash (see .claude/settings.json), the automated check for L-100: the pr-reviewer is read-only, and its
// tool list cannot scope `Bash`. It acts only on a call made inside that subagent (the input's `agent_type`), and denies
//   - a command that publishes or decides, from any folder: `git push`, a git command that makes a commit (`pull` among
//     them), `gh pr merge|close|review|ready|edit`, and through `gh api` a merge, an approval or a request for changes, and
//     any call with the method PATCH, PUT or DELETE (a close is one);
//   - a command that changes a working tree (`git checkout|switch|reset|restore|stash|clean|apply|rm|mv|bisect`, `gh pr checkout`)
//     and does not begin with `cd <dir> &&` for a folder outside the main checkout: every call starts in it. The `cd`
//     counts only while `&&` alone chains the command: after `;`, `||`, a single `&` or a new line the shell may be there;
//   - a run of a `scripts/mutate.mjs` that lies in the main checkout, whatever folder the command starts in: the runner
//     mutates the tree its own file is in.
// A command word is read at the start, after a separator, after `if`, `elif`, `while`, `until`, `then`, `do`, `else`, `time`
// or `!`, and as the text of `sh -c`. Quoted text is read as written, so a review's body goes in a here-document or a file, never in the command.
// It reads a command word in the places listed here and no other (not after `eval`, `xargs` or a `case` arm, in backticks,
// or written with a path), and an approval only as `event=` among `gh api`'s arguments, not in a JSON body.
// It does not read what a command writes by other means (a redirection, `sed -i`, a script, a `cd` later in the command,
// git's `-C <dir>` or `--work-tree`), nor a flag between `gh pr` and its verb (`gh pr -R o/r merge`):
// that stays the agent's rule. It never fails: any problem prints nothing and exits 0.

import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { commandText, WORD } from './command-text.mjs';
import { preToolOutput, projectRoot, shellCommand } from './hook-io.mjs';

/** The subagent the hook acts on. */
export const REVIEWER = 'pr-reviewer';

// A command word's place, with env assignments before it.
const AT = String.raw`(?:^\s*|[;&|\n({]\s*|(?:^|[\s;&|(])(?:if|elif|while|until|then|do|else|time|!)\s+|\b(?:ba|z|da|k)?sh\s+-\w*c\s+["'])(?:[_a-zA-Z]\w*=(?:${WORD})?\s+)*`;
// git with its own options before the subcommand (`-C <dir>`, `-c k=v`, `--git-dir=...`), as in stale-main.mjs.
const git = (subs) => new RegExp(String.raw`${AT}git\s+(?:-[Cc]\s+${WORD}\s+|-${WORD}\s+)*(?:${subs})(?![\w-])`);
const PUBLISHES = git('push|pull|commit|cherry-pick|merge|revert|am|rebase');
const GH_PR = new RegExp(String.raw`${AT}gh\s+pr\s+(?:merge|close|review|ready|edit)`);
// One `gh api` call, up to the next separator or new line; what it does is read from its arguments.
const GH_API = new RegExp(String.raw`${AT}gh\s+api((?:${WORD}|[^\S\n])*)`, 'g');
const DECIDES = /\/pulls\/\d+\/merge|\/merges|event=["']?(?:APPROVE|REQUEST_CHANGES)|(?:-X\s*|--method[\s=]+)["']?(?:PATCH|PUT|DELETE)/i;
const CHANGES_TREE = new RegExp(`${git('checkout|switch|reset|restore|stash|clean|apply|rm|mv|bisect').source}|${AT}gh\\s+pr\\s+checkout`);
// A run of the mutant runner, with the path written before `scripts/mutate.mjs`.
const MUTANTS = /node\s+(?:-\S+\s+)*["']?(\S*\/)?["']?scripts\/mutate\.mjs/g;
const LEADING_CD = new RegExp(String.raw`^\s*cd\s+(${WORD})\s*&&`);

// Unexpanded or special shell path tokens that cannot be proven outside `root`, even when `base` itself is outside `root`.
const UNSAFE_PATH = /["'`$]|^[~-]/;

/** Whether `dir` lies in the main checkout at `root`, or is the checkout itself. */
const inside = (root, dir) => !relative(root, dir).startsWith('..');

/** Whether a path, each part written from the one before and the first from `base`, is known to lie outside `root`: no unsafe shell token left in it, and not inside. */
const outside = (root, base, ...parts) => !parts.some((part) => UNSAFE_PATH.test(part)) && !inside(root, resolve(base, ...parts));

/**
 * The folder of a leading `cd <dir> &&`, its quotes taken off; undefined when the command does not begin with one, or goes on
 * after a `;`, a `||` or a new line, where a `cd` that failed leaves the rest in the main checkout, or after a single `&`,
 * which puts the `cd` in a background job (`2>&1` and `&>` are redirections, and a pipe, `|&` too, keeps the folder).
 */
const leadingCd = (text) => (/;|\|\||\n|(?<![&>|])&(?![&>])/.test(text.trim()) ? undefined : LEADING_CD.exec(text)?.[1].replace(/^(["'])(.*)\1$/, '$2'));

/**
 * Whether the command begins with `cd <dir> &&` for a folder outside the main checkout at `root`, resolving relative
 * targets from `base` (the shell's starting directory). Unexpanded or special tokens (`$VAR`, `/tmp/$X`, `~/x`, `-`,
 * backticks, or quotes left inside the word) are rejected regardless of `base`.
 */
function leavesMain(text, root, base) {
  const dir = leadingCd(text);
  return dir !== undefined && outside(root, base, dir);
}

/** Whether the command runs a `scripts/mutate.mjs` that lies in the main checkout, its path read as written from `base` (failing closed when `leadingCd` is undefined). */
function mutatesMain(text, root, base) {
  const cd = leadingCd(text);
  return [...text.matchAll(MUTANTS)].some(([, before = '']) => {
    if (cd === undefined) return !outside(root, root, before) || !outside(root, base, before);
    return !outside(root, base, cd, before);
  });
}

/** The reason to deny a tool call of the pr-reviewer, or null when it is fine or is not its call. `root` is the main checkout. */
export function readOnlyProblem(input, root = '/') {
  if (input?.agent_type !== REVIEWER) return null;
  // Here-document bodies no shell reads are text; commandText(null) is '' so non-shell tools match nothing (L-025).
  const text = commandText(shellCommand(input));
  if (PUBLISHES.test(text) || GH_PR.test(text) || [...text.matchAll(GH_API)].some((call) => DECIDES.test(call[1]))) {
    return 'L-100: the pr-reviewer is read-only. It never commits, pulls, pushes, merges, closes, approves or asks for changes; it posts one review as a comment, and the human decides.';
  }
  const rawCwd = input?.toolCall?.args?.Cwd;
  // resolve(root, '') === root, so an empty string needs no separate guard (L-025).
  const base = typeof rawCwd === 'string' ? resolve(root, rawCwd) : root;
  if (CHANGES_TREE.test(text) && !leavesMain(text, root, base)) {
    return (
      'L-100: this command changes a working tree, and every shell call of the pr-reviewer starts in the main checkout, which ' +
      'it never writes to. Begin the command with `cd <the temporary worktree> &&`, its path written out, and chain the rest ' +
      'with `&&` alone (a pipe is fine; no `;`, `||`, single `&` or new line).'
    );
  }
  if (mutatesMain(text, root, base)) {
    return (
      'L-100: scripts/mutate.mjs mutates the tree its own file is in, and this one is the main checkout\'s, which the ' +
      'pr-reviewer never writes to. Run the temporary worktree\'s copy: `cd <worktree> && node scripts/mutate.mjs ...`, the ' +
      'rest chained with `&&` alone (a pipe is fine; no `;`, `||`, single `&` or new line).'
    );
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
      // The hook's own root comes from workspacePaths (Antigravity) or CLAUDE_PROJECT_DIR (Claude Code); without either every folder counts as the main checkout.
      const reason = readOnlyProblem(input, projectRoot(input, '/'));
      const out = preToolOutput(input, reason ? 'deny' : null, reason);
      if (out) process.stdout.write(out);
    } catch {
      // Never break the session over a malformed input.
    }
    process.exit(0);
  });
}
