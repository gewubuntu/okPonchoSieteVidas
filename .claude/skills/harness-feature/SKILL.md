---
name: harness-feature
description: "Implement one GDD ID end to end for PONCHO: Siete Vidas, from plan to tested commit. Use when asked to build, implement, change or fix how the game behaves or looks: a mechanic, enemy, level, screen, menu, HUD, sound or art, or a part of the game server or of replays (GDD-TEC-09, GDD-TEC-10). Takes a GDD ID such as GDD-MOV-02; a request with no ID goes through harness-gdd-update first."
---

# Feature

Implements one GDD ID (or a small named group of them) from spec to tested code, by the light or the full process (`AGENTS.md`, Light and full).

## Before either

1. **Resolve the ID.** Find the `### GDD-XXX-NN` section in `docs/GDD.md`. If it does not exist, stop and use `harness-gdd-update`. If `Status: Proposed`, continue only if the user asked for this feature; if `Deprecated`, stop.
2. **Check blockers.** Read the section's Open Questions. Anything that needs an unmade user decision: ask, or build with a clearly marked placeholder. Before drawing new art, ask the user for their reference images and save any they share under `assets/` with a README (L-039).
3. **Read the rules** for your kind of change, one file to a row (each a page):

| The change | Read |
| --- | --- |
| every plan: its mutants, worked cases, existing fixtures, families and size | `.claude/skills/harness-feature/rules/plan.md` |
| reads a button (a press, a release, a hold) or adds a tap target | `.claude/skills/harness-feature/rules/input.md` |
| places things in a level by a rule, claims where things are or what a path costs, or drives a level in a test | `.claude/skills/harness-feature/rules/levels.md` |
| draws or redraws art, pins a property of approved art or of a level's tile frames, or replaces a stand-in (a stub level, a placeholder drawing or sound) | `.claude/skills/harness-feature/rules/art.md` |
| sets each frame something other code reads, or shows the player a new text | `.claude/skills/harness-feature/rules/screen.md` |
| touches `server/`, or builds a wallet, token or chain feature of the GDD's section 16 | `.claude/skills/harness-feature/rules/server.md` |

## Light

You build it yourself, with no plan file, no `implementer`, no mutants and no audit.

1. **Build.** Pure logic gets a Vitest test with its GDD ID in the name, expected values from the GDD; a new press-driven action gets its one-task tap in `e2e/subframe.spec.ts`; an interactive change gets one playtest (`harness-playtest`). Run only the tests of what you change.
2. **Look at it.** If anything visible changed, follow the screenshot approval rule in `AGENTS.md`: run the scenario of what changed (`npm run shots -- e2e/shots/<topic>.spec.ts`), look at the images, show them to the user, and go on while you wait. A new or redrawn sprite sheet goes beside its neighbours first (`node scripts/art-lineup.mjs`, L-066).
3. **Docs.** If a rule or a number changed, edit its GDD section with `harness-gdd-update`. Update the backlog row if its status changed.
4. **Commit** (`node scripts/check.mjs && git commit ...`), **push**, open the draft PR, and let CI run every test. Fix what it finds; when it is green and the work is done, launch the `pr-reviewer` once.

## Full

You plan and check; the `implementer` subagent writes the tests and the code from your plan (`docs/HARNESS.md`). "harness-feature step 5" in a lesson, a hook message or a review means step 1 here and the rules files.

1. **Plan.** Read `.claude/skills/harness-feature/rules/plan.md`, then write `.plans/<GDD-ID>.md` (gitignored). The implementer starts cold and builds only what it lists, so make it self-contained:
   - the GDD IDs and sections, and the user's decisions from this session, quoted;
   - the files to touch, with the functions or line ranges, and the tuning numbers with their GDD source;
   - every test, by name, with its setup and expected values written from the GDD, not from code;
   - the mutant list in the `scripts/mutate.mjs` format, each naming the test that must kill it;
   - whether the change is visible (a change that moves what is drawn is, L-007) and which playtests to run;
   - the lessons that apply, by ID, found with `node scripts/check.mjs --lessons <area,...>`, and the rules files the plan followed.
2. **Build.** Launch the `implementer` subagent with the plan's path: in Claude Code use the `Agent` tool (`subagent_type` `implementer`, `model` set to the tier one below the main session's model, never the smallest tier); in Antigravity use `invoke_subagent` (`TypeName` `implementer`, `Model` `inherit` unless the user requested another tier). If the custom agent type is unavailable, launch a fallback (`general-purpose` in Claude Code, `self` in Antigravity) told to follow `.claude/agents/implementer.md` / `.agents/agents/implementer.md` exactly. If it stops on a question, answer it (ask the user when the decision is theirs), update the plan, and continue it with `SendMessage` / `send_message`.
3. **Check its work.** The report is a claim, not proof:
   - Read the whole diff against the plan: nothing missing, nothing extra, expected values from the GDD, code that reads like its neighbours.
   - Every planned mutant must have been killed by its named test, run alone (L-026, L-034). Re-run any the report does not account for with `node scripts/mutate.mjs <mutants.json>` (L-020), never by hand. A surviving guard that another rule covers is deleted, with the covering rule named in a comment (L-025), unless it stops a queue, a loop or a timer from growing with what a client sends: that one is kept and says what it bounds (L-106).
   - Run `node scripts/mutate.mjs --suggest`: a bound, a clause or a pattern on a changed line that no mutant covers gets its mutant and test now, or the reason it changes nothing (L-010), and so does every change the plan did not list.
   - Fix small things yourself; send larger ones back to the implementer with `SendMessage` / `send_message`. List the mutants in the PR description.
4. **Look at it, docs, commit, push and review** as in the light steps 2 to 4, with these added:
   - **Hunt the stale sentences (L-013)** with step 1 of `harness-gdd-update`, also when the feature edits no GDD section (then give the hunt the feature's IDs). A claim about where things are in a level needs a test over that level's real data in `src/levels/` (L-014).
   - A `Status:` line of a full-process section waits for the local GDD audit (`harness-gdd-update` step 5; a hook denies the commit until then).
   - A figure the description quotes from a run is measured on the head it describes (L-084), and each later push gets a re-review of its commits (L-043).
