#!/usr/bin/env node
// PreToolUse hook for launching the implementer subagent (see .claude/settings.json), the automated check for L-077.
// The implementer builds only from a plan in .plans/. Before it starts, the plan must show the main session worked the new rules' own
// cases through by hand (harness-feature step 5): a "## Worked cases" section with at least two lines that carry numbers, and an
// "## Existing fixtures" section that says what the new rules do to the fixtures already in the files they land in (L-077, recurrence 4:
// a new validator rule failed 13 existing fixtures the plan never named), and a "## Families" section that lists the members of each family
// word its rules use (L-080, recurrence 3: "buttons" narrowed to Jump, "ground" to tile tops), and, for a plan that names a server/ file, a
// "## Client input" section with the fixtures for what a client sends (L-102, recurrence 2: a far-over-size fixture was left out of D5's plan),
// and, for a plan that names a level's data file, a "## Driven" section that names the test driving each claim about the level on the real
// sim (L-014, recurrence 9: lab-4r's doorway, planned "to walk under", was a cell no walk passed). The hook cannot tell whether either is right; it makes the step
// impossible to skip, which is how L-077 recurred.
// It denies the launch with the reason, also when the plan it names cannot be read; a launch that names no plan, or a malformed input,
// prints nothing and exits 0.

import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hookCwd, preToolOutput, subagentLaunches } from './hook-io.mjs';

/** The heading the plan must carry. */
export const HEADING = '## Worked cases';
/** The heading of what the plan's new rules do to the existing fixtures of the files they land in ("none newly fail", with why, counts). */
export const FIXTURES = '## Existing fixtures';
/** The heading of the family words the plan's rules use and their members from the code (L-080: "ground", "buttons"), or "none". */
export const FAMILIES = '## Families';
/** The heading of a server plan's fixtures for what a client sends (L-102, recurrence 2), or "none" when the change reads no client input. */
export const CLIENT = '## Client input';

/** The heading of a level plan's claims about the level (where he walks, reaches, lands, what a path costs), each with the test that drives it on the real level (L-014, recurrence 9), or "none". */
export const DRIVEN = '## Driven';

/** The phrases any one of which names a value that is not text or not of its type, as `clientInputMissing` reads them, in lower case. */
export const NOT_OF_TYPE = ['not text', 'not a text', 'non-text', 'wrong type', 'not of its type'];

/** Whether `plan` names a path under `server/`: the text `server/` with no letter, digit, `_` or `-` before it (`notserver/` is no such path). */
export function namesServer(plan) {
  for (let at = plan.indexOf('server/'); at >= 0; at = plan.indexOf('server/', at + 1)) {
    if (at === 0 || !/[\w-]/.test(plan[at - 1])) return true;
  }
  return false;
}

/**
 * L-102: whether a plan that names a `server/` file lacks the fixtures for what a client sends: a "## Client input" section whose one line
 * says "none", or whose text names a value that is not text (or not of its type), a value far over the usual size, and a clock that is not
 * a time. A plan that names no `server/` path is not read. Gives the missing items' names, or null. Written with few parts, as L-100 asks of
 * a check: the section is read in lower case once, and each item is a plain phrase.
 */
export function clientInputMissing(plan) {
  if (!namesServer(plan)) return null;
  const lines = sectionLines(plan, CLIENT);
  if (lines === null) return ['the section'];
  const items = lines.map((l) => l.trim().toLowerCase()).filter((l) => l !== '');
  // "none" counts only as the section's one line, followed by nothing, `:` or `.` ("- none: the change reads nothing a client sends"),
  // never inside a longer list and never as "none of ..." (the review of 8eae1cd).
  if (items.length === 1 && /^(?:- )?none(?:$|[:.])/.test(items[0])) return null;
  const text = items.join('\n');
  const missing = [];
  if (!NOT_OF_TYPE.some((phrase) => text.includes(phrase))) missing.push('a value that is not text or not of its type');
  if (!text.includes('far over')) missing.push('a value far over the usual size');
  if (!text.includes('clock')) missing.push('a clock that is not a time');
  return missing.length === 0 ? null : missing;
}

/**
 * Whether `plan` names a level's data file: `src/levels/` then a level (`level1-2`), a lab (`lab4r`), the sandbox or the slopes level, then
 * `.ts`, with no letter, digit, `_` or `-` before `src/` and no `.` or word character after `.ts` (a test file, `lab4r.test.ts`, is no such
 * file, nor is the validator or the index).
 */
export const namesLevelData = (plan) => /(?:^|[^\w-])src\/levels\/(?:level\d+-\d+|lab[\w-]*|sandbox|slopes)\.ts(?![\w.])/.test(plan);

/**
 * L-014: what a plan that names a level's data file lacks in its "## Driven" section, or null: the section itself, or, unless its one line
 * says "none", a line that names a test file (`.test.ts`) driving a claim. A plan that names no level data file is not read.
 */
export function drivenMissing(plan) {
  if (!namesLevelData(plan)) return null;
  const lines = sectionLines(plan, DRIVEN);
  if (lines === null) return 'the section';
  const items = lines.map((l) => l.trim().toLowerCase()).filter((l) => l !== '');
  if (items.length === 1 && /^(?:- )?none(?:$|[:.])/.test(items[0])) return null;
  return items.some((l) => l.includes('.test.ts')) ? null : 'a line naming the test that drives a claim';
}

/**
 * The plan path a prompt names: any path with a `.plans` folder in it and a `.md` file, relative or absolute, bare or wrapped in quotes,
 * backticks, brackets, parentheses or bold (`./.plans/x.md`, `**.plans/a/x.md**`, `[.plans/x.md]`), or null. The name after `.plans/` ends at
 * the first `.md` not followed by a word character, so what wraps it after (`]`, `**`, `)`) is never part of it.
 */
export const planPath = (prompt) => /((?:[^\s`'"()[\]*<>]*\/)?\.plans\/\S+?\.md)(?![\w-])/.exec(prompt ?? '')?.[1] ?? null;

/** Where a plan path is read from: as given if absolute, else under `cwd` (the hook input's working directory, or the project's). */
export const planFile = (path, cwd) => (isAbsolute(path) || !cwd ? path : join(cwd, path));

/** The lines under the plan's "## Worked cases" heading, up to the next heading of the same or a higher level, that carry a digit. */
export function workedLines(plan) {
  return sectionLines(plan, HEADING)?.filter((l) => /\d/.test(l)) ?? null;
}

/** The lines under the plan's `heading` (alone, or with a note after it), up to the next heading of the same or a higher level, or null. */
export function sectionLines(plan, heading) {
  const lines = plan.split('\n');
  const start = lines.findIndex((l) => l.trim() === heading || l.trim().startsWith(`${heading} `));
  if (start < 0) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^#{1,2}\s/.test(l));
  return end < 0 ? rest : rest.slice(0, end);
}

/**
 * The reason to deny a launch of the implementer, or null. `read` reads a file's text (it throws if the file is missing); a relative plan
 * path is read under `cwd`. Checks every implementer launch in a Claude Code Agent call or an Antigravity invoke_subagent call whose
 * prompt names a plan file (L-111); a plan it names that cannot be read is denied too (a typo would otherwise skip the check).
 */
export function workedCasesProblem(input, read = (p) => readFileSync(p, 'utf8'), cwd = hookCwd(input, undefined)) {
  for (const launch of subagentLaunches(input)) {
    if (launch.type !== 'implementer') continue;
    const path = planPath(launch.prompt);
    if (path === null) continue;
    let plan;
    try {
      plan = read(planFile(path, cwd));
    } catch {
      return `L-077: the plan ${path} named in the launch cannot be read from ${cwd ?? 'the working directory'}. Name a plan file that exists, with its "${HEADING}" section (harness-feature step 5).`;
    }
    const worked = workedLines(plan);
    if (worked === null) return `L-077: the plan ${path} has no "${HEADING}" section. Work two cases of each new rule through its definition, one that must pass and one that must fail, with the numbers, before the implementer starts (harness-feature step 5).`;
    if (worked.length < 2) return `L-077: the "${HEADING}" section of ${path} has fewer than two lines with numbers. Each case is worked with its numbers (harness-feature step 5).`;
    const fixtures = sectionLines(plan, FIXTURES);
    if (fixtures === null || !fixtures.some((l) => l.trim() !== '')) {
      return `L-077: the plan ${path} has no "${FIXTURES}" section with a line in it. Grep the test files each new rule lands in for fixtures it would newly fail (the same world, kind or flag) and say what happens to each, or that none fail and why (harness-feature step 5).`;
    }
    const families = sectionLines(plan, FAMILIES);
    if (families === null || !families.some((l) => l.trim() !== '')) {
      return `L-080: the plan ${path} has no "${FAMILIES}" section with a line in it. For each word in its rules that names a family (ground, buttons, enemies, a floor), list the members from the code that builds it and say which the rule includes; or write "none" (harness-feature step 5).`;
    }
    const client = clientInputMissing(plan);
    if (client !== null) {
      return `L-102: the plan ${path} names a server/ file, and its "${CLIENT}" section lacks ${client.join(', ')}. List the fixtures for what a client sends: a value that is not text or not of its type, a value far over the usual size and a clock that is not a time; or write "none" when the change reads no client input (.claude/skills/harness-feature/rules/server.md).`;
    }
    const driven = drivenMissing(plan);
    if (driven !== null) {
      return `L-014: the plan ${path} names a level's data file, and its "${DRIVEN}" section lacks ${driven}. List each claim the plan makes about the level (where he walks, passes, reaches or lands, what a path costs) with the test that drives it with startRun and stepRun on the real level, the lives and where he ends asserted; or write "none" when the plan makes no such claim (.claude/skills/harness-feature/rules/levels.md).`;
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
      const reason = workedCasesProblem(input);
      const out = preToolOutput(input, reason ? 'deny' : null, reason);
      if (out) process.stdout.write(out);
    } catch {
      // Never break the session over a malformed input.
    }
    process.exit(0);
  });
}
