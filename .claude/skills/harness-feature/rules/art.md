# Sprites and stand-ins

Rules for step 5 of the `harness-feature` skill, one to a line, each with the lesson it came from. Read when the change draws or redraws art, pins a property of approved art or of a level's tile frames, or replaces a stand-in (a stub level, a placeholder drawing or sound).

## Sprite frames (L-059)

- For a sprite with several frames, list for each frame every place the game shows it (in the air, resting on the floor, rising from it, against a wall, on a sand slope, whose sand counts as ground), and plan two tests: an art test that pins how far each frame reaches past its box (and that no frame is cut off by its frame's edge, an edge counting as empty in the outline test), and a test over the real level or fight that, at every step, the frame shown fits the room it has there, with the player placed so that every frame the game shows is posed (a test that only idles at the spawn never sees a reaction; assert the looks it posed) (`scripts/art/boss.test.mjs`, `src/levels/level1-4.test.ts`).

## Stand-ins (L-062)

- A change that replaces a stand-in (a stub level, a placeholder drawing, a placeholder sound) greps `e2e/` and `src/` for what pins the stand-in's details (its colours, sizes, positions, frame pixels) and lists in the plan each spec that will break and how it is rewritten to check the same rule on the real thing; never "must stay green unchanged" for a spec that pins the stand-in.
- When the stand-in was drawn beside the thing tests assert (a bar beside the sprite) and the real thing changes it (the sprite's own frames), the plan also greps `e2e/` and `src/` for specs that assert that thing and enter the state by their inputs (for the glide, jump held past the top in a level with the glide on), and runs each before the push (L-126).

## Approved art (L-072)

- Every property the plan pins of a drawing the user approved, or of the frames a level's tiles take (a colour set, a count, where it is see-through, which rows differ), is measured on the drawing or the level first, a few lines over its draw function, and the plan writes each claim with its measured figure; a claim written from how the drawing was meant to work is left out or measured. Where an effect touches a drawn body (smoke on a roof, dust at the feet, a ring on a cab), the place is read on the body's drawing in the look it shows then, never taken from its box's edge, and an art test derives it from the frame (L-072, La Catorce's coal ring).

## The art rules (L-119)

- A plan that draws new art (a sprite, a tile, scenery, an effect) lists GDD-ART-05's rules (outline, dither, light, palette) and says how the new art keeps each one, or asks the user for an exception before the build. Every number it invents for the art's logic (a size, a life, a cadence, a table) goes into `src/config/tuning.ts`, and the GDD's section names it. A number measured from a drawing goes there too, compared with the drawing by an art test.

## Particle bursts (L-120)

- A plan for a burst of particles (dust, sparks, debris) gives each particle its own birth offset and speed from a fixed table, so that the burst never forms a regular row or grid. It names the backdrop details it falls past that it must not look like (bolts, rivets, studs). Its shot scenario asserts that the particles' positions differ, and the main session judges the burst over its backdrop in the game's screenshot, not only in the lineup.
