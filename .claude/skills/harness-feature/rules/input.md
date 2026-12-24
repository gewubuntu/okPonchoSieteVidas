# Buttons and tap targets

Rules for step 5 of the `harness-feature` skill, one to a line, each with the lesson it came from. Read when the change reads a button (a press, a release, a hold) or adds a tap target.

## Input rules (L-019)

- When a rule reads buttons (presses, releases, holds), list every source that produces each one (keyboard keys, touch buttons, the slide stick, each gamepad button and stick on every connected pad, raw-event latches; look in `src/ui/` for a source added since) and the pairs that combine (left and right into `move`), and plan a test for each source and each pair.
- Read single buttons raw, never from a combined value.
- A rule that depends on a pointer's path (a follow, a stroke, a swipe), not only where it is, reads every sample of a move event with `getCoalescedEvents`, guarded for a page where it is missing (not a secure context), and has a playtest that dispatches one move event coalescing a path whose last place alone reads differently (L-134).

## Shared buttons (L-024)

- List every existing rule that already reads the same button (jump buffer, coyote time, variable jump, stomp boost, the spring launch that no press replaces, GDD-WLD-05, and the "already held" marks left by the respawn and by the pause resume, GDD-UI-02; search the whole GDD for the button's name, not only section 4) and plan a test for each one with the new rule on.
- For a press made on a menu or screen, look up what that screen does with the button (the `*Event` and `*Frame` functions in `src/sim/`): a button that picks a row (Space, Z, south) picks there too, so a hold-back test holds the press that picked (L-041).
- A new rule on a held button counts the hold from a press the simulation saw, never from any held input.
- A rule that makes a button "do nothing until released" is applied where the input is read (the key or finger), not as a flag some readers check, and is tested through every reader of the button, `move` included, and every source of it: each key, each touch button held by CDP, the pad. That holds for anything that reads the held buttons, as a run's record of a held mark does (L-035).
- Such a rule tracks each press by its source and its down (`Key.timeDown` for a key, a finger's `key` in `src/ui/fingers.ts`, new at every down), never by the key or pointer slot alone, and is tested with a key re-pressed while paused and a release and press inside one frame (L-036).

## Touch areas (L-032)

- A new tap target on screen (a menu row, a button) is checked against the area each touch control reads, not only the box it draws: the move control and Jump, Claw and Fuego read touch zones that cover the lower two thirds of the screen and the bars beside the picture (GDD-CTL-03, "Touch zones"), not their boxes.
- List which controls read a finger there and plan a held-touch playtest (CDP, several frames) on the overlap.
- A tap target or button that moves off the canvas (onto the bars beside the picture) is read only by listeners on the window, not by Phaser's `this.input`, which sees the canvas alone: list every reader of a tap at its place with the element it listens on, and plan a playtest that taps it there (L-131).
- State that outlives a frame and is kept in coordinates a layout defines (a finger's place or a stick's centre in game px, a canvas's corner) is listed in the plan and mapped to the new frame wherever the layout changes; its resize test changes the scale itself (k), not only the picture's place (L-133).
