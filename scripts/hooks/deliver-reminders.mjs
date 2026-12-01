#!/usr/bin/env node
// PreInvocation hook for Antigravity (.agents/hooks.json): delivers any one-shot reminders queued by
// PostToolUse hooks (after-pr.mjs, after-push.mjs) as systemMessage injectSteps, then clears the queue
// so each reminder is injected once without repeating on later turns. Never fails: prints {} and exits 0.

import { pathToFileURL } from 'node:url';
import { takeReminders } from './hook-io.mjs';

/** Builds the PreInvocation stdout JSON for queued reminders, or '{}' when none are pending. */
export function buildPreInvocation(input, take = takeReminders) {
  if (!input || typeof input.conversationId !== 'string' || !input.conversationId) return '{}';
  const reminders = take(input.conversationId);
  if (!Array.isArray(reminders) || reminders.length === 0) return '{}';
  return JSON.stringify({
    injectSteps: reminders.map((text) => ({ systemMessage: { systemMessage: text } })),
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => (raw += chunk));
  process.stdin.on('end', () => {
    try {
      process.stdout.write(buildPreInvocation(JSON.parse(raw)));
    } catch {
      process.stdout.write('{}');
    }
    process.exit(0);
  });
}
