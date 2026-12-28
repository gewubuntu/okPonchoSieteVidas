---
name: harness-retro
description: "Look back over mistakes in PONCHO: Siete Vidas and turn the costly ones into lessons in docs/LESSONS.md. Use only when the user asks for a retro or a lesson, or when a mistake reached main (a broken level or save, a failed deploy, a rollback). Not a step of a normal task or of fixing review findings."
---

# Retro

Goal: make the next task cheaper and safer than this one. A lesson costs every later reader a little, so most mistakes get none: fix them and go on. Write one when the mistake reached `main`, cost hours, or came back.

## Steps

1. Review what happened: what reached `main` or the user, how, and what would have caught it. For a retro over several tasks, read the merged pull requests since the last one.
2. For each mistake worth a lesson, decide:
   - Is it already in `docs/LESSONS.md`? List the area's titles and rules (`node scripts/check.mjs --lessons <area>`), search for the area's words, and read the matches (`node scripts/check.mjs --lesson L-NNN`). If it is, increase its `Recurrence` by 1 and add the occurrence line that the file's promotion rule describes, in one or two sentences: what happened, and why the rule already in place did not stop it. The one case that is not counted: the step meant to catch that mistake caught it before the commit (the gate, a planned mutant, the `implementer`'s report, the local GDD audit). That is the guard working, and the lesson stays as it is (user, 2026-11-22: "Only after the push"). Found after the push (by the `pr-reviewer` on a pushed head, by CI, by the user), or before it by anything else (by luck, by the user in the session), it counts.
   - If it is not in the file, append a new entry using the template in that file, with the next free ID. Root cause must be a
     process or knowledge gap, never "careless". Read its rule against `AGENTS.md` and the skills it touches: a rule that contradicts one already in place is reworded, or the conflict goes to the user (L-053).
   - Never delete, renumber or reuse an entry. The one exception: a branch's lessons not yet on `main`, when merging main gives their IDs to main's (L-086: main's keep theirs, the branch's take the next free ones). A new entry that turns out to repeat an older lesson stays: bump the older one and set the new one's `Promoted:` to `merged into L-NNN`.
3. For every lesson whose `Recurrence` reached 2 or more in this retro, propose its promotion to the user, with what it would add to every task, and make it only with their yes (user, 2026-12-28). Prefer making an existing check or rule cover it, or removing one, over adding:
   1. Preferred: an automated guard. A check in `scripts/check.mjs` (name the lesson in a comment and prove it fails on a bad input; a check whose logic goes beyond one pattern match keeps it in a module with unit tests, with one mutant per condition and per argument inside that module, each caught by those tests: `docs/HARNESS.md`, Adding a check, L-010), a unit test or playtest, a hook in `scripts/hooks/` wired in `.claude/settings.json` and `.agents/hooks.json` when the mistake is a tool call (a command, a merge) rather than a file (open `docs/HARNESS.md`, Adding a check, and read its paragraph on hooks before writing the rule, also for a rule added to a hook that exists: L-008, recurrence 16), or a script that does the step.
   2. Otherwise put the rule in the relevant skill in `.claude/skills/` (shared with Antigravity via `.agents/skills.json`): tighten or replace the sentence it sharpens where there is one, and write a rule that applies only to some changes as a line in the file its kind of change reads (`.claude/skills/harness-feature/rules/`), not into the skill's steps (L-098).
   3. Otherwise add a short rule to `AGENTS.md`.
   Then set `Promoted:` to where the rule now lives, and cite the lesson ID where the rule is written. A promotion changes the harness, never a game rule: that goes to step 4. After a promotion or any other change to a harness rule, search `AGENTS.md`, `CLAUDE.md`, `docs/HARNESS.md`, `.claude/`, `.agents/`, the PR template, the hook messages and the lesson rules (`node scripts/check.mjs --lessons`) for the old rule's words and fix every sentence it now falsifies, in the same commit (L-053).
   **Escalate.** A lesson that recurs after it was promoted to a skill step or an `AGENTS.md` / `CLAUDE.md` rule shows the prose did not hold: move it up to an automated guard instead of rewording the prose. From `Recurrence` 3 its `Promoted:` names that guard, or says why none can work, in the `Guard:` form of the file's promotion rule; the gate checks it. Name every lesson that recurred with `Guard: none` to the user in the report. One that recurs past `Recurrence` 5 with `Guard: none` has shown that reading does not hold either: bring the user a proposal with the report, either a guard for one kind of the mistake (a check for the part a script can tell, a command that does the search, a reviewer's pass moved before the commit) or a change to what makes the mistake possible, and write their answer into `Promoted:`.
4. Check the GDD: did the task reveal an unclear or missing rule? If yes, use the `harness-gdd-update` skill to change the rule or to add it to the GDD Open Questions.
5. Run `node scripts/check.mjs`. It must pass. When you commit here, chain the commit on it (`node scripts/check.mjs && git commit ...`), never behind a pipe (L-012).
6. Commit the lesson and harness changes in their own commit `chore(harness): <what> (L-NNN)`.

## Output

Report in two or three lines: lessons added or bumped, anything promoted or escalated, anything left for the user.
If nothing went wrong, say so and add nothing. Do not invent lessons.
