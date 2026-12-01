#!/usr/bin/env node
// PostToolUse hook for `git push` (see .claude/settings.json), the automated reminder for L-043: a review covers only the
// head commit it saw, so commits pushed after it need a re-review before the PR is reported ready or merged, and a pushed
// branch with no open PR gets a draft PR (CLAUDE.md); and for L-070, the PR description is rewritten to match the head first. It never blocks and never fails: any problem prints nothing and exits 0.

import { pathToFileURL } from 'node:url';
import { postToolOutput, shellCommand } from './hook-io.mjs';
import { isPush } from './stale-main.mjs';

/** Builds the context text after a shell command, or null when it was not a push that sent commits. */
export function buildContext(input) {
  // commandText(null) returns '', so isPush(null) is false (L-025).
  if (!isPush(shellCommand(input))) return null;
  if (typeof input.error === 'string' && input.error !== '') return null;
  const r = input.tool_response ?? {};
  const out = typeof r === 'string' ? r : `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  // A rejected push, local or remote, always ends with "error: failed to push", so that line covers it (L-025).
  if (r.interrupted || /^fatal:|^error: failed to push|Everything up-to-date/m.test(out)) return null;
  return (
    'The branch was just pushed. Under AGENTS.md / CLAUDE.md (Pull requests): a branch with no open PR gets a draft PR now, and a PR ' +
    'that already has a pr-reviewer review gets a re-review of the new commits (the pr-reviewer subagent with the PR number), ' +
    'because a review covers only the head commit it saw (L-043). The PR is not reported ready or merged before that review. ' +
    "Before launching it, rewrite the PR description's Scope, checks, Screenshots and Notes to match the head (L-070)."
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => (raw += chunk));
  process.stdin.on('end', () => {
    try {
      const input = JSON.parse(raw);
      const out = postToolOutput(input, buildContext(input));
      if (out) process.stdout.write(out);
    } catch {
      // Never break the session over a malformed input.
    }
    process.exit(0);
  });
}
