# Every plan

Rules for step 5 of the `harness-feature` skill, one to a line, each with the lesson it came from. Read for every plan.

## Mutants (L-010)

- Once the code is written, `node scripts/mutate.mjs --suggest` lists a mutant for every bound (`<`, `<=`, `>`, `>=`), every operand of an `&&` or `||`, every regular expression (a class, a `+`, an anchor made a step wider) and every arrow function of one expression handed to a call (`remap((x) => ..., (y) => ...)`, each made to give back its first parameter: a test of the call with functions of its own does not see these) on the lines the branch changed, including `src/scenes/` lines (never limit `--suggest` to pure unit modules alone). Of a bound it moves the operator, one side (`n > 1` made `n >= 1`, caught by a case at 1), and its right side a step each way, the other (`n > (1) + 1` and `n > (1) - 1`, caught by the cases at 2 and at 1), so the plan writes the cases on both sides of every threshold (L-010, recurrences 70 and 74; user, 2026-12-12: "Yes sounds reasonable"). Each one gets its test and is killed, or is taken out with the reason it changes nothing; none is left unanswered.
- Every code change the plan lists (each call added to a scene path too) gets its own mutant, and every mutant a test in the same plan (L-029).
- A search, parser or matcher that a test needs to read other files (which names a list holds, which files a config plays) is code: it lives in a module `--suggest` reads (under `scripts/` or `src/`, with unit tests of its own), never as a helper inside the test file, which `--suggest` leaves out, and its tests hold an input it must refuse for each way it accepts one, in the shapes the real inputs have (a template with as many `${}` parts as the real names) (L-010, recurrences 68 and 69).
- A number the scene computes and hands to Phaser (a playback rate, a position, a colour) gets a mutant too: move the computation into a pure helper with a unit test, and have the scene log what it passed so a playtest can check it.
- Go sentence by sentence through the GDD text, not bullet by bullet: split each new bullet into its clauses ("A or B wins over C" is two rules; a warning or a pose drawn on screen is a rule too) and give each clause its own mutant (remove the rule, move a threshold by one).
- A helper wrapped round several call sites (a scale on each alpha, a clamp on each value), or one new value read at several places (a timer read by the hit guards and by a defeat rule), is one change per site: give each site its own mutant, and plan a test that reaches every site, including those only drawn or run in one mode or state (L-010).
- A condition over several fields (`a.left === b.left && a.right === b.right ...`), or a revert of several (`x = fromX; y = fromY;`), is one change per field: give each field its own mutant (dropping that field alone) and a test where only that field matters (L-010).
- An exemption (a flag, a level kind or a state that skips some rules: a test level, a boss level) gets a test with it on that breaks every rule it does NOT skip, and a mutant that makes it skip everything (L-028).
- A rule that rests on a definition with a simpler or shifted neighbour (which row or column a range starts and ends on, which distance, where a moving thing is: a cart on its rail, a platform on its path) is tested where the two give different answers (a fixture that differs only in the range's first element and one only in its last; off level ground; off the start), with a mutant that takes the neighbour (L-028). A rule about any push, side or state gets its least case too, on the other side and in the other state (a walk to the left, not only half speed to the right), and what two states draw alike is compared whole between them (L-010, recurrence 77).
- Before planning a new event, state field or branch, check that it does something no existing one does; one that behaves exactly like another only adds a mutant nothing can kill (L-025).
- For each planned mutant, write the value its named test reads without it and the different value it reads with it, worked from the code and the body sizes (a 32 px box overlaps two rows); a mutant whose test would read the same value is retargeted or dropped before the plan goes out (L-081).
- A playtest planned for a scene path that can keep or replace the scene (`resumeHere`, `backToTitle`, `create` vs `syncActiveWalletSave`, anything behind a `replaceWith` branch) names the address and save under which both arms run (including the keep-scene arm where opening and target levels match), with a mutant on each arm (L-109).

## Work the cases through (L-077)

- Before the plan goes out, work two of each new rule's own test cases through its definition and its fixture as written (one that must pass, one that must fail, with the numbers), including what else the fixture's bodies touch at the edge (a Poncho standing where the enemy's box is), and check that each type, case or call the plan names compiles against the code it extends (open the function's signature).
- Write them into the plan under a `## Worked cases` heading, one line per case with its numbers.
- Work the expected values too: a speed against a speed, a line the camera or a body must reach against the limits that clamp it.
- Take every formula from the function that computes it, opened, never from memory (L-077: a camera limit 16 px off), and check a rail's line against the tiles it crosses.
- Then grep the test files each new rule lands in for fixtures it would newly fail (the same world, kind or flag; a level a new validator clause now reads) and write under an `## Existing fixtures` heading what happens to each, or that none fail and why.
- A change to a list the game walks (a menu's rows, the settings' rows, the levels, a button set) also greps `e2e/` for the names of the list's other members as texts (`'layout'`, `'shake'`), not only for the rule's own names: a spec in another feature's file may walk the list by name. Every spec found is run, or the whole `npm run test:e2e` before the first push (L-082, recurrence 2).
- When adding a staleness guard, post-`await` cache re-read, or state recomputation to one async helper or scene branch, check every sibling helper or scene init arm in the same file for the same shape and cover each in the same commit with its own test (L-107).
- A hook denies the implementer's launch without either section (`scripts/hooks/before-implementer.mjs`), a plan that names a `server/` file without its `## Client input` section (L-102, `rules/server.md`), and a plan that names a level's data file without its `## Driven` section (L-014, `rules/levels.md`).

## Name every family (L-080)

- Where the GDD's rule uses a word that names a family (ground, buttons, enemies, a floor), list its members from the code that builds it (for ground, everything `stepRun` stands him on; for buttons, everything `layoutTouchButtons` returns in every layout and mode) and say which the rule includes.
- Leaving one out narrows the GDD's word: that is the user's decision, asked for, never written into the GDD by the main session.
- Write the list under a `## Families` heading ("none" when the rule names no family); the same hook denies the launch without it.

## Plan size (L-067)

- Count the plan's independent parts (an art build, pure logic, scene wiring, playtests, rewritten specs, a second drawn thing, screenshots each count as one; count what is delivered, not the plan's headings: a headed part that holds a sheet set, a level and a scene rule counts as three).
- Existing tests and playtests the change rewrites count too: one part for every five files of them, and one more for the mutants past twenty (L-067, recurrence 5: a phase counted as four parts rewrote tests in over a dozen files and ran 22 mutants, and stopped at the turn limit).
- More than four: split it into phases, each its own plan file and implementer run with its own report, and check each before the next starts.
- A run that ends at its turn limit with no report is resumed with `SendMessage` (Claude Code) or `send_message` (Antigravity) and a list of what to finish first.
