# PONCHO: Siete Vidas

A 2D pixel-art platformer. The hero is **Poncho**, a cat in a Mexican poncho (serape), the origin
character of Poncho on Base ("PB"). The game is built on **Phaser 4 + TypeScript 7 + Vite 8 + Vitest 5**,
linted with Oxlint, targeting **web and mobile browsers**. The stack tracks the latest stable releases
(`GDD-TEC-01`, `GDD-TEC-07`, `docs/decisions/0002-state-of-the-art-stack.md`). Do not reintroduce ESLint or Phaser 3.

This rulebook is shared by **Claude Code** (via `CLAUDE.md`, which imports `@AGENTS.md`) and **Antigravity** (which reads `AGENTS.md` directly).

## The anchor rule

`docs/GDD.md` is the single source of truth. Every feature, test, backlog row and
commit refers to a stable GDD ID such as `GDD-MOV-02`; a harness-only commit is `chore(harness): <what>`.

- No GDD ID, no feature. If an idea has no ID, use the `harness-gdd-update` skill first.
- Never present a guess as a decision. Each GDD section has `Status: Decided | Proposed | Deprecated`.
  Only the user turns `Proposed` into `Decided`.
- Tuning numbers live in the GDD and in one code file (`src/config/tuning.ts`).
  Change both together, in the same commit.
- Poncho's look is defined by the user's reference images (`GDD-ART-02`): the pixel drawing `sprite-pixel.jpg` is the main one and wins over the side-view sprite sheets and the illustration. Never invent visual
  details those images might contradict.

## Light and full

Work takes one of two processes (user, 2026-12-28: "Faster checks and lighter rules"). Both keep every test.

- **Full**, where a mistake is hard to see or to undo: how Poncho moves and collides, the fixed step and replays (GDD-MOV, GDD-TEC-02, GDD-TEC-09), what is saved and how it loads (GDD-PRG-02), and the wallet, chain, server and deploy work (GDD-CHAIN, GDD-LIFE-06, GDD-UI-06, GDD-TEC-08, GDD-TEC-10, `server/`, `src/chain/`).
- **Light**, everything else: levels, enemies, bosses, items, screens, controls, art, sound, texts, tuning, docs and the harness. No plan file, no `implementer`, no mutants, no local GDD audit, no lessons to read first, one review.

A change that touches both takes the full process for its full part. When unsure, take the light one and say so in the PR. A skill step marked **Full** is skipped in the light process.

## Work loop (every task)

1. **Start** from a fresh `origin/main` (`git fetch origin main`; L-030) and read the GDD section(s) you are implementing. **Full:** also the lessons of the areas you touch (`node scripts/check.mjs --lessons <area,...>`).
2. **Plan** briefly. Name the GDD IDs touched. Ask the user only when blocked on a decision that is theirs.
3. **Test** what is testable with the change, first where that helps. While working, run only the tests of the files you change: `npx vitest related --run <files>`, a level's own test file, or one playtest spec.
4. **Implement** the smallest change that satisfies the GDD text. **Full:** by plan and `implementer` (`harness-feature`).
5. **Commit** when `node scripts/check.mjs` passes (about a minute), with the GDD IDs in the message, e.g. `feat(GDD-MOV-02): variable jump height`.
6. **Push** and let CI run the rest: every slow test and every playtest, side by side, in about 10 minutes. Do not run those suites here first; go on with other work meanwhile, and fix what CI finds.

## Lessons

`docs/LESSONS.md` holds past mistakes and the rules that came out of them. It is a reference, not a step of each task: the `harness-retro` skill runs only when the user asks for it or a mistake reached `main`. New rules, checks and hooks are added only with the user's yes: each one slows every later task.

## Commands

| Command | Purpose |
| --- | --- |
| `node scripts/check.mjs` | The gate, about a minute: the harness checks listed in `docs/HARNESS.md`, then `npm run lint`, `typecheck`, `test:quick` and `test:abilities`. Must pass before every commit. `--full` runs every unit test instead (about half an hour; CI runs the same ones on every pull request), `--static` none. |
| `npm install` | Install dependencies (needed once; CI runs `npm ci`). |
| `npm run dev` | Dev server on port 5173. It passes `/api` on to the game server on port 8787 (`npm run server`, run beside it), for requests from this machine only: a phone on the network opens the game with no server (user, 2026-11-29; `scripts/api-local.mjs`); without one the game still opens and Vite logs a proxy error for the config it asks for (GDD-CHAIN-01, GDD-TEC-10). |
| `npm run build` | Typecheck and production build into `dist/`. |
| `npm run test:quick` | `npm test` without the slowest files (the big levels' sweeps, the server's socket tests, the art generators), which `vitest.quick.config.ts` lists. CI runs those: run the ones your change is about by name. |
| `npm test` | All the Vitest unit tests (`src/**/*.test.ts`, `server/**/*.test.ts`, `scripts/**/*.test.mjs`). A level test fails when its bot's run no longer matches its kept record in `e2e/records/`; after a deliberate change to a run, `PONCHO_RECORDS=write npx vitest run src/levels` rewrites them (GDD-TEC-09). |
| `npm run test:abilities` | The simulation tests again with every progression ability on (L-024); opt-outs with reasons in `src/sim/all-abilities.setup.ts`. |
| `npm run test:glide` | The level tests of Worlds 0 to 2 again with the glide unlocked, as after clearing 2-4 (GDD-PRG-01); opt-outs with reasons in `src/levels/glide-unlocked.setup.ts`. |
| `npm run test:cling` | The level tests of Worlds 0 to 3 again with the wall cling unlocked, as after clearing 3-4, and in Worlds 0 to 2 the glide with it (GDD-PRG-01); four test files of 3-3, its enemy and vulture sweeps, are left out (`vitest.cling.config.ts`); opt-outs with reasons in `CLING_OFF_TESTS`, beside the glide's. Minutes: CI runs it. |
| `npm run test:sight` | The sight sweep of World 3's levels (GDD-WLD-03, L-014): every flight a level invites, failing on a life lost to something off screen at the take-off; accepted families with their GDD sentence in `src/levels/sight.test.ts`. Minutes: CI runs it. |
| `npm run shots` | Screenshots for visual review: desktop and phone viewport, into `shots/` (not committed). Scenarios live in `e2e/shots/`. |
| `node scripts/overview.mjs docs/screenshots/<slug>` | Compose the approved screenshots in that folder into its `overview.png` sheet (L-031). |
| `node scripts/art-lineup.mjs <out.png> <folder or file>...` | New art beside its neighbours and the user's references on one image: sheets at one scale, references at one height, to judge it before the user sees it (L-066). |
| `node scripts/pr-screenshots.mjs [base]` | Warn if visible files changed and no screenshot was added under `docs/screenshots/`. |
| `npm run test:e2e` | Playwright playtests on desktop and phone viewports (see the `harness-playtest` skill): all of them take most of an hour here, so run one spec (`npm run test:e2e -- e2e/<topic>.spec.ts`) and leave the whole suite to CI. It starts the game server beside the dev server, which passes `/api` on to it (GDD-TEC-10). It replays each kept bot record (`e2e/records/`) in Chromium, Firefox and WebKit against Node (GDD-TEC-09, `e2e/replay-engines.spec.ts`), so Firefox and WebKit must be installed (`npx playwright install firefox webkit` and `npx playwright install-deps firefox webkit`). |
| `npm run switch:check` | Build the game twice into temporary folders: the build as deployed must hold no trace of the lives, wallet and Pal features, and the one made with `PONCHO_CHAIN=on` must hold every text the check looks for (GDD-CHAIN-01). A CI step. |
| `npm run server` | Build the game server into the `dist` folder under `server/` (git ignores it) and start it on 127.0.0.1 (GDD-TEC-10): the mock chain, a memory store unless `PONCHO_STORE` names a SQLite file, a token key made for the run unless `PONCHO_TOKEN_KEY` is set. Not deployed. |
| `npm run server:check` | Build the server, boot it on a free port, probe its config, nonce, session and lives routes through the socket, and exit; then run `scripts/server-log-check.mjs` on the bundle: a log that cannot be written (a full file, or one node would write nowhere, included) stops it with one line, a check that fails exits 1, and a server stopped twice writes every line first. The CI step. |
| `node scripts/mutate.mjs --suggest [base]` | Print a mutants file for the lines changed since the merge base with `origin/main` (or `base`): each bound moved a step and its right side moved by 1 each way, each `&&` or `||` operand dropped, each statement that sets a field of `this` dropped, each argument of a `set...` method other than a literal made 0, each regular expression widened a step (a negated class under `*` or `+` made `.`, a `+` made `*`, its opening `^` or closing `$` dropped), each arrow function of one expression handed to a call made to give back its first parameter (L-010). Full process only: give each mutant its test. |
| `node scripts/mutate.mjs <mutants.json>` | Run mutants (L-010) and restore each file; `--restore` after an interrupted run, which the gate otherwise fails on (L-020). Each test command is one of the documented forms (`npx vitest run [-c vitest.<abilities|glide|cling|sight>.config.ts] <file> -t '<name>'`, `npx playwright test <spec> -g '<name>' --project <project>`, `npm run server:check`, `node scripts/<check>.mjs`), and is run once on the unmutated code first and must pass running the one test that must kill the mutant (L-026). |
| `node scripts/check.mjs --backlog-stub` | Print backlog rows for GDD IDs missing from `docs/BACKLOG.md`. |
| `node scripts/check.mjs --gdd-hunt [GDD-ID,...] [term,...]` | Print the sentences to read after a GDD change or a feature (L-013): those that name a section the branch changed, a GDD ID given or a term, in the GDD, the backlog, `AGENTS.md`, `CLAUDE.md`, `docs/HARNESS.md`, `.claude/` and `.agents/`. |
| `node scripts/check.mjs --lessons [area,...]` | Print each lesson's title, areas and rule from `docs/LESSONS.md`, only those areas' if named. |
| `node scripts/check.mjs --lesson L-NNN[,L-NNN...]` | Print those lessons' entries, each with its last three occurrences only. |

## Repository map

- `AGENTS.md` shared rulebook (loaded directly by Antigravity and imported by `CLAUDE.md` for Claude Code)
- `docs/GDD.md` game design document (anchor); `docs/GDD-CHANGELOG.md` its closed history to 2026-12-24
- `docs/BACKLOG.md` GDD ID to status
- `docs/LESSONS.md` lessons log
- `docs/HARNESS.md` how the harness works
- `docs/decisions/` architecture decision records
- `.claude/skills/` project skills, all prefixed `harness-`: `harness-feature`, `harness-gdd-update`, `harness-playtest`, `harness-retro` (shared with Antigravity via `.agents/skills.json`)
- `.claude/agents/pr-reviewer.md` and `.agents/agents/pr-reviewer.md` the subagent that reviews every pull request (shared body, platform-specific tool frontmatter)
- `.claude/agents/implementer.md` and `.agents/agents/implementer.md` the subagent that builds a full-process feature from the main session's plan (`harness-feature`)
- `.claude/settings.json` and `.agents/hooks.json` project hooks for Claude Code and Antigravity, sharing scripts in `scripts/hooks/` (each with a test beside it); `docs/HARNESS.md` (Parts) says what each one guards
- `scripts/check.mjs` the gate; `.github/workflows/check.yml` CI, which runs every test
- `src/config/tuning.ts` every gameplay number, tagged with its GDD ID
- `src/sim/` pure game logic (movement, fixed-step loop), no Phaser imports
- `src/scenes/` Phaser scenes: wiring only (input, rendering, audio)
- `server/` the game server (GDD-TEC-10, `docs/decisions/0004-game-server.md`): Node and TypeScript with no browser types, not deployed; it may import `src/`, and nothing under `src/` imports it
- `e2e/` Playwright playtests; `e2e/shots/` screenshot scenarios for visual review
- `docs/screenshots/<slug>/` screenshots the user approved, embedded in PR descriptions
- `assets/` art and audio. `assets/characters/poncho/` holds Poncho's reference images (`reference.jpg`, `sprite-*.jpg`); `assets/worlds/<world>/` the world references

## Conventions

- Cite GDD IDs in code comments only where a number or rule comes from the GDD.
- Keep simulation logic (movement, lives, damage) free of Phaser imports so it is unit-testable.
- A run must come out the same in every browser engine and in Node (GDD-TEC-09): code under `src/sim/`, `src/levels/` and `src/config/` takes its sine, cosine and hypot from `src/sim/detmath.ts`, never from `Math`, and reads no clock and no unseeded random number. The gate's `sim-determinism` check fails otherwise; a line that never reaches a step says why in a `// sim-determinism: <reason>` comment.
- Input that starts something on a press (jump, claw, Fuego) is latched from raw key and pointer events with `src/ui/inputLatch.ts` and cleared by the step that uses it, never only polled once per frame (L-006). A new press-driven action needs a test in `e2e/subframe.spec.ts` that taps it inside one task. Pause (Escape, P) is the exception: it is applied per frame, not per step, from raw browser `keydown` events with auto-repeat ignored, so it needs no latch. It must not use Phaser `Key` `down` events, which can fire again on the release when a press and release land in one frame (L-006), and an extra event toggles the pause back. Its one-task tap tests are in `e2e/pause.spec.ts`. The gamepad is the other exception: browsers give no raw pad events, so it is polled once per frame in `src/ui/gamepad.ts` with no latch, and a press shorter than a frame can be missed (user, 2026-10-25; GDD-CTL-02, GDD-CTL-04). It needs no `e2e/subframe.spec.ts` test.
- Do not add game code that no GDD ID asks for.
- Where a general-purpose skill and a `harness-` skill or one of the two subagents serve the same purpose, the harness one is used: a pull request is reviewed by the `pr-reviewer`, the game is run and its screenshots taken with `harness-playtest`, a feature is built with `harness-feature`.
- **Full:** a dry run of a deploy step first lists what differs on the runner (a fresh build with new mtimes, overlapping runs, a re-run of the workflow itself or of the one that triggers it, several runs for the same commit, a concurrency queue that keeps one pending run, missing secrets) and reproduces each, or the PR names the ones it does not cover (L-083).
- Do not name AI models in repository files or in commit subjects and bodies. Attribution trailers (such as `Co-Authored-By`) follow the session's own instructions.
- Commit on the branch the session designates. After every push, open a draft PR for the branch if it has no open one; a merged or closed PR does not count (user, 2026-11-01). A PR is marked ready for review only when its work is done: CI green, the `pr-reviewer`'s blocking findings fixed, and for a visible change the user's screenshot approval.

## Pull requests

- Base branch is `main`. Each PR is small: a single GDD ID or a tight group of them.
- **Unrelated PRs go side by side**, each on a branch of its own from `origin/main` (user, 2026-12-28). A PR waits for another only when it builds on it. CI tests each one merged with `main`, so a branch merges `main` only when the two conflict (a hook refuses the push then) or when it needs something from there.
- Every PR keeps CI green, updates its backlog row only when the row's status or what is missing changed, and fills in `.github/pull_request_template.md` in a few lines.
- **Every PR gets one review from the `pr-reviewer` subagent**, when its work is done and CI is green: the reviewer reads CI's results and does not run the suites again. A push that only fixes what the review found needs no second one; new work pushed after it does, and so does any later push in the full process (L-043). Launch it: in Claude Code use the `Agent` tool (`subagent_type` `pr-reviewer`, no `model`), and in Antigravity use `invoke_subagent` (`TypeName` `pr-reviewer`, `Model` `inherit`), prompting with the PR number (`docs/HARNESS.md`). It reads the diff and the GDD changes, looks at the screenshots and posts one GitHub review. Fix its blocking findings and push before you tell the user the PR is ready, and include its verdict in your report. When the user says they opened a PR, launch it on that PR too. If the custom agent type is not available in the session, launch a fallback agent (`general-purpose` in Claude Code, `self` in Antigravity) with the instruction to follow `.claude/agents/pr-reviewer.md` / `.agents/agents/pr-reviewer.md` exactly.
- **Visible changes need the user's approval before the PR is marked ready.** For any UI or UX work (scenes, HUD, layout, art, colours, animation, text on screen): run `npm run shots`, look at every image yourself, then show them to the user in the session (in Claude Code via `SendUserFile` with display `render`, desktop and phone; in Antigravity by copying the PNGs to the conversation artifact directory and embedding them in a user-facing markdown artifact) and ask whether they like it. Iterate until they approve. Only then commit the approved images under `docs/screenshots/<slug>/` plus one `overview.png` sheet of them (`node scripts/overview.mjs docs/screenshots/<slug>`), embed the overview in the PR description as a markdown image with a `/raw/<commit sha>/` URL, and say "approved in session" there. Read the description back after writing it: the GitHub tool can mangle image URLs (L-009). Until then the PR stays a draft that says its screenshots await approval; never mark it ready without that approval. CI warns when visible files change and no screenshots are added (`scripts/pr-screenshots.mjs`).
- After a PR is merged, restart the working branch from `main` (same branch name) before the next piece.
