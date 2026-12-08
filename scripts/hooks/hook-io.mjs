// Shared stdin/stdout adapter for project hooks, supporting both Claude Code (.claude/settings.json)
// and Google Antigravity (.agents/hooks.json). Keeps each hook's decision logic platform-neutral.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));

/** Bound on queued reminders per conversation so a stuck loop never grows a temp file unboundedly (L-106). */
export const MAX_REMINDERS = 10;

/** Whether a parsed hook payload came from Antigravity rather than Claude Code. */
export function isAntigravity(input) {
  if (!input || typeof input !== 'object' || 'tool_name' in input) return false;
  return 'toolCall' in input || 'conversationId' in input || 'workspacePaths' in input;
}

/** The shell command text from a Bash (Claude Code) or run_command (Antigravity) tool call, or null. */
export function shellCommand(input) {
  if (input?.tool_name === 'Bash' && typeof input.tool_input?.command === 'string') return input.tool_input.command;
  if (input?.toolCall?.name === 'run_command' && typeof input.toolCall?.args?.CommandLine === 'string') {
    return input.toolCall.args.CommandLine;
  }
  return null;
}

/** Subagent launches in a Claude Code Agent call or an Antigravity invoke_subagent call. */
export function subagentLaunches(input) {
  if (input?.tool_name === 'Agent') {
    return [{ type: input.tool_input?.subagent_type, prompt: input.tool_input?.prompt }];
  }
  if (input?.toolCall?.name === 'invoke_subagent' && Array.isArray(input.toolCall?.args?.Subagents)) {
    return input.toolCall.args.Subagents
      .filter((s) => s && typeof s === 'object')
      .map((s) => ({ type: s.TypeName, prompt: s.Prompt }));
  }
  return [];
}

/** Picks this repository's workspace from Antigravity's `workspacePaths`, avoiding guessing across unrelated folders (L-112). */
export function workspaceRoot(input, repoRoot = REPO_ROOT, isRepo = (p) => existsSync(join(p, '.git'))) {
  if (!Array.isArray(input?.workspacePaths)) return undefined;
  const paths = input.workspacePaths.filter((p) => typeof p === 'string' && p);
  const target = resolve(repoRoot);
  const own = paths.find((p) => resolve(p) === target);
  if (own) return own;
  const repos = paths.filter((p) => isRepo(p));
  if (repos.length === 1) return repos[0];
  return paths.length === 1 ? paths[0] : undefined;
}

/** Working directory for a hook invocation across both platforms. */
export function hookCwd(input, fallback = process.cwd(), projectDir = process.env.CLAUDE_PROJECT_DIR, repoRoot = REPO_ROOT) {
  return (
    input?.toolCall?.args?.Cwd ||
    workspaceRoot(input, repoRoot) ||
    input?.cwd ||
    projectDir ||
    fallback
  );
}

/** Repository root for a hook invocation across both platforms. */
export function projectRoot(input, fallback = '/', projectDir = process.env.CLAUDE_PROJECT_DIR, repoRoot = REPO_ROOT) {
  return workspaceRoot(input, repoRoot) || projectDir || fallback;
}

/** L-085: what every denied shell command's reason ends with, so the retry re-runs the parts the reason does not name. */
export const NONE_RAN =
  'None of this command ran: re-run every part of it (its edits, a file it writes such as a commit message, each step before the one named here), not only the part named here (L-085).';

/** A hook's reason as the agent reads it: a denied shell command's ends with NONE_RAN; an ask, another tool's denial or no reason is as given. */
export const reasonShown = (input, decision, reason) =>
  decision === 'deny' && reason && shellCommand(input) !== null ? `${reason} ${NONE_RAN}` : reason;

/** Serialized stdout for a PreToolUse hook decision ('deny' | 'ask' | null to allow); the reason goes out as `reasonShown` gives it. */
export function preToolOutput(input, decision, given) {
  const reason = reasonShown(input, decision, given);
  if (isAntigravity(input)) {
    if (!decision) return JSON.stringify({ decision: 'allow' });
    // In Antigravity, `force_ask` always prompts even when the user cached Always Allow for git/gh.
    const mapped = decision === 'ask' ? 'force_ask' : decision;
    return JSON.stringify(reason ? { decision: mapped, reason } : { decision: mapped });
  }
  if (!decision) return '';
  return JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: decision,
      permissionDecisionReason: reason,
    },
  });
}

/** Temp file path holding pending Antigravity PostToolUse reminders for one conversation. */
export function reminderFile(conversationId, dir = tmpdir()) {
  const hash = createHash('sha256').update(String(conversationId)).digest('hex').slice(0, 24);
  return join(dir, `poncho-hook-reminder-${hash}.json`);
}

function readQueue(file) {
  const parsed = JSON.parse(readFileSync(file, 'utf8'));
  return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string' && item !== '') : [];
}

/** Queues a reminder for Antigravity's next PreInvocation turn; never throws. */
export function enqueueReminder(conversationId, text, dir = tmpdir()) {
  if (typeof conversationId !== 'string' || !conversationId || typeof text !== 'string' || !text) return;
  const file = reminderFile(conversationId, dir);
  let list = [];
  try {
    list = readQueue(file);
  } catch {
    // Missing or unreadable queue starts fresh.
  }
  if (!list.includes(text) && list.length < MAX_REMINDERS) list.push(text);
  try {
    writeFileSync(file, `${JSON.stringify(list)}\n`);
  } catch {
    // Best effort: hooks never fail on write errors.
  }
}

/** Reads and removes queued Antigravity reminders for one conversation. */
export function takeReminders(conversationId, dir = tmpdir()) {
  if (typeof conversationId !== 'string' || !conversationId) return [];
  const file = reminderFile(conversationId, dir);
  let list = [];
  try {
    list = readQueue(file);
  } catch {
    return [];
  }
  try {
    rmSync(file, { force: true });
  } catch {
    // Best effort cleanup.
  }
  return list;
}

/** Serialized stdout for a PostToolUse reminder hook (Antigravity queues for PreInvocation and returns {}). */
export function postToolOutput(input, context, queue = enqueueReminder) {
  if (isAntigravity(input)) {
    if (context && typeof input.conversationId === 'string' && input.conversationId) {
      queue(input.conversationId, context);
    }
    return '{}';
  }
  if (!context) return '';
  return JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: context,
    },
  });
}
