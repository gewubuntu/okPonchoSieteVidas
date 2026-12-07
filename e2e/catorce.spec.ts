import { expect, test, type Page } from '@playwright/test';
import { LEVEL_3_4, LEVEL_3_4_HOME } from '../src/levels/level3-4';
import type { PonchoDebug } from '../src/scenes/PlayScene';
import { catorceBox, catorcePlate, catorceStart } from '../src/sim/catorce';
import { CATORCE_FX } from '../src/config/tuning';
import { catorceFxLook, type CatorceFx } from '../src/ui/catorceFx';
import { cartPose } from '../src/ui/cartPose';
import { hoistPose } from '../src/ui/hoist';
import { mineGroundFrame } from '../src/ui/groundTiles';
import { boot, clearOfButtons, nearHex, openGame, pixelsAt, stepUntil, tapAt, waitForResults } from './helpers';

// GDD-BOS-04: La Catorce in her arena, level 3-4, World 3's last level after 3-3 (GDD-UI-02, user, 2026-11-21: "Link 3-3 to 3-4 now"; 3-3's
// Next level into it is played in `e2e/level3-3.spec.ts`), opened here by its address, drawn from her sheet
// (`assets/sprites/boss/la-catorce.png`, her look picked by `catorcePose`) and her armour's plume. Timed in simulation steps, never by polling around an event (L-042): the stepped tests pause
// the game and step it in the page; two run through the game's own frames (L-021). What is drawn is read back through `catorceDrawn()`,
// `homeDrawn()` and `rails()`, always in the same callback as the state it must agree with (L-033). Where things are comes from the GDD's numbers
// and `src/levels/level3-4.ts` (L-062): her box 64 x 32 on the floor (y 192 to 224), her stops at x 80 and 400 in phases 1 and 2, home at columns 14
// and 15 (x 224 and 240), her first slam at the left stop on step 270, her second at 1170, and a cart set rolling at m 16 hits her 55 steps later.
const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
/** One drawn particle of `catorceFxDrawn()` and one cart of `carts()`, as the debug hooks give them. */
type Particle = NonNullable<ReturnType<PonchoDebug['catorceFxDrawn']>>['particles'][number];
type CartRead = ReturnType<PonchoDebug['carts']>[number];
/** Whether two figures are the same to 0.01 px. */
const within = (a: number, b: number) => Math.abs(a - b) < 0.01;
const DEF = LEVEL_3_4.catorce!;
const SAVE_KEY = 'poncho-siete-vidas';
/** The step of her second slam at the left stop in phase 1 (her first, on step 270, is the one that ends her armour). */
const SECOND_LEFT_SLAM = 1170;
/** GDD-ART-06: the solid tiles of 3-4's floor, each with the frame the mine's rule gives it (the shed's floor is the mine's). */
const FLOOR = (() => {
  const { world } = LEVEL_3_4;
  const tiles: { tx: number; ty: number; frame: number }[] = [];
  for (let ty = 0; ty < world.height; ty++) for (let tx = 0; tx < world.width; tx++) if (world.solidTile(tx, ty)) tiles.push({ tx, ty, frame: mineGroundFrame(world, tx, ty) });
  return tiles;
})();

/** Boots 3-4 from its title screen and pauses it a few steps in, Poncho at the start (x 240, on home). */
async function arena(page: Page): Promise<string[]> {
  const errors = await boot(page, '/?level=3-4');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await api(page, () => window.__PONCHO__!.pause(true));
  return errors;
}

test('GDD-BOS-04 3-4 opens by its address and plays La Catorce: bar, pips, her frame at her box', async ({ page, isMobile }) => {
  const errors = await openGame(page, '/?level=3-4');
  expect(await api(page, () => window.__PONCHO__!.level())).toBe('3-4');
  expect((await api(page, () => window.__PONCHO__!.titleDrawn())).shown).toBe(true);
  if (isMobile) await tapAt(page, 240, 60, true);
  else await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown && window.__PONCHO__!.ticks() > 5 && window.__PONCHO__!.catorceDrawn() !== null);
  // Her phase 1 is started afresh and stepped once in the same call that reads (L-042: a slow frame after the wait could take her past her
  // 30-step telegraph at x 400), and the run's state, her drawn box and the bar are read together (L-033).
  const seen = await api(page, () => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.setCatorce(0);
    d.step(1);
    return { run: d.catorce()!, drawn: d.catorceDrawn()!, bar: d.bossBar(), scenery: d.scenery() };
  });
  expect(seen.bar).toMatchObject({ shown: true, name: 'La Catorce', nameY: 10, pips: 3, outlines: 0 });
  // GDD-ART-06: drawn in the engine shed: its back wall in the mid band, and its floor tiles in the mine's frames from the mine's sheet
  // (`sierra:ground-mina`, `imageKey`): tile (0, 15) is deep rock, frame 31, which the canyon's 28-frame sheet does not have.
  expect(seen.scenery).toEqual({ set: 'sierra', midKey: 'sierra:mid-casa', place: 'casa' });
  const frames = await page.evaluate((tiles) => tiles.map(({ tx, ty }) => window.__PONCHO__!.groundFrame(tx, ty)), FLOOR);
  expect(frames).toEqual(FLOOR.map((t) => t.frame));
  expect(FLOOR.find((t) => t.tx === 0 && t.ty === 15)?.frame).toBe(31);
  // She starts phase 1 at the right stop (x 400), armoured, facing left: her drawn body is her box, 64 x 32 on the floor (y 192 to 224), to 0.5 px,
  // but one step into her telegraph she rocks 1 px back on her springs (GDD-BOS-04, the first 4 steps of a telegraph): she faces left, so back is
  // right, and she is drawn at 369 to 433 (her box does not move).
  expect(seen.run).toMatchObject({ x: 400, hits: 0, armoured: true, dir: -1 });
  expect(seen.drawn.body.x0).toBeCloseTo(369, 0);
  expect(seen.drawn.body.x1).toBeCloseTo(433, 0);
  expect(seen.drawn.body.y0).toBeCloseTo(192, 0);
  expect(seen.drawn.body.y1).toBeCloseTo(224, 0);
  const box = catorceBox(DEF, { ...catorceStart(DEF, 0), x: seen.run.x + 1 });
  for (const key of ['x0', 'x1', 'y0', 'y1'] as const) expect(Math.abs(seen.drawn.body[key] - box[key]), key).toBeLessThanOrEqual(0.5);
  // Her telegraph's first look one step in (age 1: floor(1 / 4) is even, so red; floor(1 / 2) % 4 = 0, her wheels' first quarter), facing left,
  // three lamps lit; her plume over her middle stud while armoured, 1.25 px left of her middle (398.75), rocked 1 px right with her (399.75), 6 x
  // 10 px, its foot 4 px under her top (y 196), its first frame.
  expect(seen.drawn).toMatchObject({ look: 'spinRed3_0', left: true, lamps: 3, flash: 'red', plume: { x0: 396.75, x1: 402.75, y0: 186, y1: 196, frame: 0 } });
  expect(await api(page, () => window.__PONCHO__!.hilos())).toMatchObject({ taken: 0, total: 0 });
  expect(await api(page, () => window.__PONCHO__!.exitDrawn())).toBe(false);
  // Home's two tiles drawn whole at columns 14 and 15, row 10 (x 224 and 240).
  const home = await api(page, () => window.__PONCHO__!.homeDrawn());
  expect(home.map((h) => [h.col, h.row, h.x, h.frame, h.visible, h.phase])).toEqual(LEVEL_3_4_HOME.map((h) => [h.col, h.row, h.col * 16, 0, true, 'idle']));
  expect(errors).toEqual([]);
});

test("GDD-ART-06 3-4 the shed's wall is drawn behind the arena, the sky through its arches", async ({ page }) => {
  const errors = await arena(page);
  // Her phase fresh and one step, as the first test, so the picture holds still while it is read.
  const seen = await api(page, () => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.step(1);
    return { cam: d.camera(), scenery: d.scenery() };
  });
  // One screen: the camera does not move, so a game point is the same point on the screen (GDD-UI-04).
  expect([seen.cam.viewX, seen.cam.viewY]).toEqual([0, 0]);
  expect(seen.scenery).toMatchObject({ place: 'casa' });
  // Points from the drawing (`scripts/art/sierra-casa.mjs`), measured on both viewports (L-072): the pier between the first and the middle
  // arch at (170, 60), peak base; the roof's boards at (300, 3), timber dark; the middle arch's head at (240, 80), between the gantry's
  // rods (x 227 and 252), the sky's middle band. Each is clear of the HUD (the lives at the left, the boss bar's name and pips round
  // x 215 to 265 down to y 23, the hilo counter and the phone's pause button right of x 440), of the touch buttons (all below y 180 but
  // pause), of the perches (x 0 to 64 and 416 to 480, y 96 to 112), the rails (y 112 on) and of her and Poncho (home, y 160 down).
  const points = [{ x: 170, y: 60 }, { x: 300, y: 3 }, { x: 240, y: 80 }];
  const [stone, roof, arch] = await pixelsAt(page, points);
  const STONE = ['#7F9488', '#A9B8AC', '#5B7067'];
  const TIMBER = ['#43362F', '#221D2E', '#A89480', '#75614F'];
  expect(STONE.some((c) => nearHex(stone!, c)), `stone ${JSON.stringify(stone)}`).toBe(true);
  expect(['#43362F', '#221D2E'].some((c) => nearHex(roof!, c)), `roof ${JSON.stringify(roof)}`).toBe(true);
  // Through the arch: not the wall (sky or far strip, the shed draws no clouds; measured: the sky's middle band, #8AA5B8).
  expect([...STONE, ...TIMBER].some((c) => nearHex(arch!, c)), `arch ${JSON.stringify(arch)}`).toBe(false);
  expect(nearHex(arch!, '#8AA5B8'), `arch ${JSON.stringify(arch)}`).toBe(true);
  expect(await clearOfButtons(page, points)).toHaveLength(3);
  expect(errors).toEqual([]);
});

test('GDD-BOS-04 3-4 she telegraphs red, then charges left in real time', async ({ page }) => {
  const errors = await arena(page);
  // Her first 30 steps are her telegraph, then she charges: every frame of the game's own loop is read in one evaluate (L-073), her state and what
  // was drawn together (L-033), until she has charged for 20 steps (her wheels turn as she runs: 80 px/s is 1.33 px a step, a quarter turn every
  // 2 pi px, so every 4.7 steps). Her phase 1 is started afresh and the game resumed in the same evaluate, so
  // the read starts at her telegraph's first step however long the boot took (CI's slow runner had played most of it before the read).
  const frames = await page.evaluate(
    () =>
      new Promise<{ mode: string; age: number; x: number; flash: string | null; look: string; plume: number | null }[]>((resolve) => {
        const d = window.__PONCHO__!;
        d.setCatorce(0);
        d.pause(false);
        const out: { mode: string; age: number; x: number; flash: string | null; look: string; plume: number | null }[] = [];
        const tick = () => {
          const c = d.catorce()!;
          const drawn = d.catorceDrawn()!;
          out.push({ mode: c.mode, age: c.age, x: c.x, flash: drawn.flash, look: drawn.look, plume: drawn.plume?.frame ?? null });
          if ((c.mode === 'charge' && c.age >= 20) || out.length > 600) resolve(out);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  const telegraph = frames.filter((f) => f.mode === 'telegraph');
  expect(telegraph.length).toBeGreaterThan(3);
  // Red 4 steps on and 4 off (GDD-BOS-04): the drawn flash is red where floor(age / 4) is even, else none, on every frame read; her wheels spin a
  // quarter turn every 2 steps (floor(age / 2) % 4).
  for (const f of telegraph) {
    const red = Math.floor(f.age / 4) % 2 === 0;
    expect([f.flash, f.look], `age ${f.age}`).toEqual([red ? 'red' : null, `${red ? 'spinRed3_' : 'spin3_'}${Math.floor(f.age / 2) % 4}`]);
  }
  expect(new Set(telegraph.map((f) => f.flash))).toEqual(new Set(['red', null]));
  // Then she charges left from the right stop (x 400): her middle falls, she is not flashing, and her wheels turn.
  const charge = frames.filter((f) => f.mode === 'charge');
  expect(charge.length).toBeGreaterThan(0);
  expect(frames.at(-1)!.x).toBeLessThan(400);
  expect(charge.every((f) => f.flash === null && f.look.startsWith('run3_'))).toBe(true);
  expect(new Set(charge.map((f) => f.look)).size).toBeGreaterThanOrEqual(2);
  // Armoured through all of it: her plume shows, its frame changing every 8 steps of her telegraph and of her charge (each counts from 0).
  for (const f of frames) expect(f.plume, `${f.mode} age ${f.age} plume`).toBe(Math.floor(f.age / 8) % 2);
  expect(new Set(frames.map((f) => f.plume))).toEqual(new Set([0, 1]));
  expect(errors).toEqual([]);
});

test('GDD-BOS-04 3-4 a cart that lands on her takes a pip and flashes her white', async ({ page }) => {
  test.setTimeout(90_000);
  await arena(page);
  // Her phase 1 started afresh (as after a lost life: the page ran a few steps before it was paused), and her second slam at the left stop is
  // step 1170 on (she is unarmoured, resting there): the left cart is set rolling at m 16 (boarded, as the arena's unit test does), and it breaks
  // on her roof 55 steps later.
  await page.evaluate((n) => {
    window.__PONCHO__!.setCatorce(0);
    window.__PONCHO__!.step(n);
  }, SECOND_LEFT_SLAM);
  expect(await api(page, () => window.__PONCHO__!.catorce())).toMatchObject({ x: 80, hits: 0, mode: 'rest', age: 0, armoured: false });
  await api(page, () => window.__PONCHO__!.setCart(0, 'rolling', 16));
  const staged = await api(page, () => window.__PONCHO__!.hitStop().held);
  // Then the game's own loop runs the hit, read once a frame (L-073), her state, drawing, bar and the hold's count together (L-033).
  type Frame = { hits: number; mode: string; age: number; flash: string | null; look: string; lamps: number; plume: unknown; pips: number; outlines: number; held: number; left: number; particles: Particle[]; cart: CartRead };
  const frames = await page.evaluate(
    () =>
      new Promise<Frame[]>((resolve) => {
        const d = window.__PONCHO__!;
        const out: Frame[] = [];
        const tick = () => {
          const c = d.catorce()!;
          const drawn = d.catorceDrawn()!;
          // The hold's count, the effects drawn and the left cart, read with her state in this one callback (L-033).
          out.push({ hits: c.hits, mode: c.mode, age: c.age, flash: drawn.flash, look: drawn.look, lamps: drawn.lamps, plume: drawn.plume, pips: d.bossBar().pips, outlines: d.bossBar().outlines, held: d.hitStop().held, left: d.hitStop().left, particles: d.catorceFxDrawn()!.particles, cart: d.carts()[0]! });
          // Read to the end of her hurt time, whatever the frames' pace (L-042): the first frame past it ends the read.
          if ((c.hits > 0 && c.mode !== 'hurt') || out.length > 600) {
            d.pause(true);
            resolve(out);
          } else requestAnimationFrame(tick);
        };
        d.pause(false);
        requestAnimationFrame(tick);
      }),
  );
  const first = frames.find((f) => f.hits === 1)!;
  expect(first).toBeDefined();
  // On the hit's frame: hurt, her white flash, two lamps lit, no plume, two pips filled and one outline.
  expect(first).toMatchObject({ hits: 1, mode: 'hurt', age: 0, flash: 'white', look: 'hurtWhite2', lamps: 2, plume: null, pips: 2, outlines: 1 });
  expect(frames.every((f) => f.hits <= 1)).toBe(true);
  // Through her hurt time, on every frame read: white at ages 0 to 3, plain at 4 to 7 (and so on, 4 on and 4 off), two lamps lit, no plume.
  // Only frames in her hurt time: the read ends on the first frame past its 60 steps, phase 2's telegraph (L-042). Both a white and a plain frame are seen.
  const hurt = frames.filter((g) => g.hits === 1 && g.mode === 'hurt');
  expect(new Set(hurt.map((f) => f.flash))).toEqual(new Set(['white', null]));
  for (const f of hurt) {
    expect([f.look, f.flash, f.lamps, f.plume], `age ${f.age}`).toEqual(Math.floor(f.age / 4) % 2 === 0 ? ['hurtWhite2', 'white', 2, null] : ['hurt2', null, 2, null]);
  }
  // The hit-stop holds 4 loop ticks, no more (HIT_STOP.hurtSteps, GDD-BOS-01).
  expect(frames.at(-1)!.held - staged).toBe(4);
  // GDD-BOS-04, "Hit feedback": the frame the hold keeps is the cart's first touch on her roof (the cart's box x 38.5 to 70.5, y 179.125 to 195.125, the left
  // rail's cart 23 steps after it leaves its broken end) with the impact star at the middle of the overlap with her box (x 48 to 112, y 192 to 224): x
  // (48 + 70.5) / 2 = 59.25, y (192 + 195.125) / 2 = 193.5625. The star is in front of the cart's front layer (3.2) and of her (3), at 3.25; her body is white.
  // On every frame read while the hold runs: exactly one star, the cart drawn gone but held (its drawn box), none of the burst. The hold is 4 ticks
  // (about 67 ms), so a slow frame can run the hit, the hold and the next step at once and no frame sees it (L-042): its drawing is pinned by the debug
  // steps in the burst's test below, and here each frame the loop does show inside it is checked.
  const hold = frames.filter((f) => f.hits === 1 && f.left > 0);
  const NEW_KINDS = ['plank', 'nail', 'coal', 'shard'];
  for (const f of hold) {
    const stars = f.particles.filter((p) => p.kind === 'impact');
    expect(stars, `left ${f.left}`).toHaveLength(1);
    expect(stars[0]!.look).toBe('star');
    expect(stars[0]!.x).toBeCloseTo(59.25, 2);
    expect(stars[0]!.y).toBeCloseTo(193.5625, 2);
    expect(stars[0]!.depth).toBe(3.25);
    expect(f.particles.filter((p) => NEW_KINDS.includes(p.kind))).toEqual([]);
    expect(f.cart).toMatchObject({ phase: 'gone', held: true });
    expect(f.cart.x).toBeCloseTo(38.5, 2);
    expect(f.cart.y).toBeCloseTo(179.125, 2);
    expect(f.cart.w).toBeCloseTo(32, 2);
    expect(f.cart.h).toBeCloseTo(16, 2);
    expect(f.cart.flip, 'the left rail rolls left, its cart is mirrored').toBe(true);
    expect(f.cart.layers!.front).toBeLessThan(3.25);
    expect(f.look).toBe('hurtWhite2');
  }
  // Every frame that shows the star is a held one (the cart drawn with it), and the star is on no frame with no hit.
  for (const f of frames) expect([f.hits, f.particles.some((p) => p.kind === 'impact')], `age ${f.age}`).not.toEqual([0, true]);
  for (const f of frames.filter((g) => g.particles.some((p) => p.kind === 'impact'))) expect(f.cart).toMatchObject({ held: true });
  // The first frame after the hold's step: the star is gone, the cart is not drawn, and the burst is out (the frame may have run more than one step, which
  // the counts do not show: a plank, a nail or a shard lives far longer than a frame): 6 planks, 4 nails, 1 coal ring, 3 shards, in their looks.
  const after = frames.find((f) => f.hits === 1 && f.left === 0 && !f.particles.some((p) => p.kind === 'impact'))!;
  expect(after).toBeDefined();
  const count = (kind: string) => after.particles.filter((p) => p.kind === kind);
  expect([count('plank').length, count('nail').length, count('coal').length, count('shard').length]).toEqual([6, 4, 1, 3]);
  expect(new Set(count('plank').map((p) => p.look))).toEqual(new Set(['plank0', 'plank1']));
  expect(count('nail')[0]!.look).toBe('nail');
  expect(count('coal')[0]!.look).toBe('coal0');
  expect(count('shard')[0]!.look).toBe('shard');
  expect(after.cart).toEqual({ phase: 'gone' });
  expect(after.cart.held).toBeUndefined();
  // And no frame after the hold's end shows the cart held again.
  for (const f of frames.slice(frames.indexOf(after))) expect(f.cart.held, `age ${f.age}`).toBeUndefined();
});

// GDD-BOS-01: the hit-stop keeps the frame of the hit's step on screen, the other cart with it (GDD-WLD-15): rolling, falling off its broken end or coming down
// on the hoist, it is drawn where the run has it on the hit's step on every frame of the hold, not between its last two steps. Her defeat takes both carts
// away, so this is her first hit (4 held ticks): the left cart as in the test above, and the right one set 50 steps after it, 5 steps before the hit.
// Rolling from m 40 it is at m 52.5 on the hit's step; from m 95 it has left its broken end (at m 96) and is falling; gone with 155 steps counted it is
// 160, 10 steps into the hoist's 30. A 4-tick hold can pass inside one frame of the real loop (L-042), so the loop's ticks are run by `tick()` and each
// held tick is drawn as frames a quarter and three quarters of the way between steps would draw it (`drawAt`), the drawing read right after.
const OTHER_CART = [
  { name: 'rolling', phase: 'rolling', set: ['rolling', 40, undefined] },
  { name: 'falling off its broken end', phase: 'falling', set: ['rolling', 95, undefined] },
  { name: 'coming down on the hoist', phase: 'gone', set: ['gone', 0, 155] },
] as const;
for (const other of OTHER_CART) {
  test(`GDD-BOS-01 3-4 the hit-stop draws the other cart ${other.name} still, where it is on the hit's step`, async ({ page }) => {
    await arena(page);
    type Frame = { left: number; alpha: number; cart: CartRead };
    const read = await page.evaluate(
      ({ slam, set }) => {
        const d = window.__PONCHO__!;
        d.setCatorce(0);
        d.step(slam);
        d.setCart(0, 'rolling', 16);
        d.step(50);
        d.setCart(1, set[0], set[1], set[2] ?? undefined);
        // The loop's ticks to the hit's (at most 20), then each tick of its hold.
        let n = 0;
        while (n < 20 && d.catorce()!.hits < 1) {
          d.tick(1);
          n++;
        }
        const frames: Frame[] = [];
        while (frames.length < 40 && d.hitStop().left > 0) {
          for (const alpha of [0.25, 0.75]) {
            d.drawAt(alpha);
            frames.push({ left: d.hitStop().left, alpha, cart: d.carts()[1]! });
          }
          d.tick(1);
        }
        // And the first step after the hold, drawn halfway to it: between its last two steps again, as at any other time.
        d.tick(1);
        d.drawAt(0.5);
        return { n, frames, after: d.carts()[1]! };
      },
      { slam: SECOND_LEFT_SLAM, set: other.set },
    );
    expect(read.n).toBe(5);
    // Every held tick, 4 to 1 steps of the hold left, at both fractions.
    expect(read.frames.map((f) => f.left)).toEqual([4, 4, 3, 3, 2, 2, 1, 1]);
    const rail = LEVEL_3_4.rails![1]!;
    for (const f of read.frames) {
      const at = `left ${f.left}, alpha ${f.alpha}`;
      expect(f.cart.phase, at).toBe(other.phase);
      if (other.phase === 'rolling') {
        // Its back image at its pose on the hit's step (`cartPose`, as `renderCarts` places it), the run's m.
        expect(f.cart.m).toBeCloseTo(52.5, 6);
        const pose = cartPose(rail, { phase: 'rolling', m: f.cart.m! });
        expect(f.cart.at!.x, at).toBeCloseTo(pose.x, 6);
        expect(f.cart.at!.y, at).toBeCloseTo(pose.y, 6);
      } else if (other.phase === 'falling') {
        // Its back image at the middle of its falling box on the hit's step.
        expect(f.cart.at!.x, at).toBeCloseTo(f.cart.x! + f.cart.w! / 2, 6);
        expect(f.cart.at!.y, at).toBeCloseTo(f.cart.y! + f.cart.h! / 2, 6);
      } else {
        // Its drawn box's top at the hoist's pose on the hit's step (`hoistPose`), from its count in the run.
        expect(f.cart).toMatchObject({ hoist: true, empty: 160 });
        expect(f.cart.y!, at).toBeCloseTo(hoistPose(LEVEL_3_4, 1, { phase: 'gone', m: 0, empty: 160 })!.cartTop, 6);
      }
    }
    if (other.phase === 'rolling') {
      // A step on, at m 55 (2.5 px a step), it is drawn at m 53.75, halfway from 52.5.
      expect(read.after).toMatchObject({ phase: 'rolling', m: 55 });
      expect(read.after.at!.x).toBeCloseTo(cartPose(rail, { phase: 'rolling', m: 53.75 }).x, 6);
    }
  });
}

test("GDD-BOS-04 3-4 a scoring cart's burst is drawn where its pieces are", async ({ page }) => {
  await arena(page);
  // The first hit by the debug steps (no hold), then the burst step by step, what is drawn read after each step (every step redraws what it stepped, L-042).
  // Phase 1 afresh, her slam at the left stop is step 270 (her armour ends there): the left cart set rolling 55 steps before the step after it, and the steps
  // to the first hit counted, as the shots' `hitHer(1)` does.
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.step(270 - 54);
    d.setCart(0, 'rolling', 16);
    let n = 0;
    while (n < 100 && d.catorce()!.hits < 1) {
      d.step(1);
      n++;
    }
    const hit = { n, hits: d.catorce()!.hits, left: d.hitStop().left, look: d.catorceDrawn()!.look, particles: d.catorceFxDrawn()!.particles, cart: d.carts()[0]! };
    const ages: { age: number; particles: typeof hit.particles }[] = [];
    for (let age = 0; age <= 45; age++) {
      d.step(1);
      ages.push({ age, particles: d.catorceFxDrawn()!.particles });
    }
    return { hit, ages, run: d.catorce()! };
  });
  expect(seen.hit).toMatchObject({ n: 55, hits: 1, left: 0 });
  // The star is born at the hit's step and drawn there; no burst yet.
  const star = seen.hit.particles.filter((p) => p.kind === 'impact');
  expect(star).toHaveLength(1);
  expect(star[0]!.x).toBeCloseTo(59.25, 2);
  expect(star[0]!.y).toBeCloseTo(193.5625, 2);
  expect(seen.hit.particles.filter((p) => ['plank', 'nail', 'coal', 'shard'].includes(p.kind))).toEqual([]);
  expect(seen.hit.cart).toMatchObject({ phase: 'gone', held: true });
  // The frame the hold keeps, as the loop's test above reads it when a frame lands in the hold: the star in front of the held cart's front layer and of her,
  // the cart at its touch box (x 38.5 to 70.5, y 179.125 to 195.125), mirrored as the left rail rolls left, and her white (L-042: pinned here by steps).
  expect(star[0]!.look).toBe('star');
  expect(star[0]!.depth).toBe(3.25);
  expect(seen.hit.cart.x).toBeCloseTo(38.5, 2);
  expect(seen.hit.cart.y).toBeCloseTo(179.125, 2);
  expect(seen.hit.cart.w).toBeCloseTo(32, 2);
  expect(seen.hit.cart.h).toBeCloseTo(16, 2);
  expect(seen.hit.cart.flip, 'the left rail rolls left, its cart is mirrored').toBe(true);
  expect(seen.hit.cart.layers!.front).toBeLessThan(3.25);
  expect(seen.hit.look).toBe('hurtWhite2');
  // The burst's pieces as the logic has them (a plank, a nail and a shard are born at the impact's middle, the shards at her front lamp: her box's x 48 and
  // 41.5 across, 15 down from her roof, 192, her phase at the left stop facing right), and each one's drawn place against `catorceFxLook` at its age.
  const at = { x: star[0]!.x, y: star[0]!.y };
  const { burst, shards } = CATORCE_FX;
  const born: CatorceFx[] = [
    ...burst.vx.map((vx, i): CatorceFx => ({ kind: i < 6 ? 'plank' : 'nail', ...at, vx, vy: -burst.vy[i]!, age: 0, dir: vx < 0 ? -1 : 1, i })),
    ...shards.vx.map((vx, i): CatorceFx => ({ kind: 'shard', x: 89.5, y: 207, vx, vy: -shards.vy[i]!, age: 0, dir: 1, i })),
  ];
  const oracle = (kind: string, age: number) => born.filter((p) => p.kind === kind).map((p) => catorceFxLook({ ...p, age }));
  let planksGone = -1;
  let shardsGone = -1;
  for (const { age, particles } of seen.ages) {
    expect(particles.map((p) => p.kind), `age ${age}`).not.toContain('stale');
    expect(particles.map((p) => p.kind), `age ${age}`).not.toContain('impact');
    for (const kind of ['plank', 'nail', 'shard']) {
      const drawn = particles.filter((p) => p.kind === kind);
      const want = oracle(kind, age);
      // The pieces still alive are a part of the burst in the order they were born: each drawn one is the next of them that sits where it should (a piece
      // that reached the floor, the wall or its age is gone), on its bottom middle: y1 and y are the look's y, the middle of its box is its x, depth 3.1.
      let k = 0;
      for (const p of drawn) {
        while (k < want.length && !(want[k]!.look === p.look && within((p.x0 + p.x1) / 2, want[k]!.x) && within(p.y1, want[k]!.y))) k++;
        expect(k, `age ${age} ${kind} at ${p.x0}, ${p.y1}`).toBeLessThan(want.length);
        k++;
        expect(p.y, `age ${age} ${kind}`).toBeCloseTo(p.y1, 6);
        expect(p.depth).toBe(3.1);
      }
    }
    const coal = particles.filter((p) => p.kind === 'coal');
    if (age < 24) {
      expect(coal, `age ${age}`).toHaveLength(1);
      expect(coal[0]!.look).toBe(['coal0', 'coal1', 'coal2'][Math.floor(age / 8)]);
      expect([coal[0]!.y1, coal[0]!.depth, (coal[0]!.x0 + coal[0]!.x1) / 2]).toEqual([194.5, 3.1, 59.25]);
    } else expect(coal, `age ${age}`).toEqual([]);
    if (planksGone < 0 && !particles.some((p) => p.kind === 'plank' || p.kind === 'nail')) planksGone = age;
    if (shardsGone < 0 && !particles.some((p) => p.kind === 'shard')) shardsGone = age;
  }
  // Born with her step after the hit: 6 planks, 4 nails, 1 coal ring (her drawn roof at the impact, 192 + 2 + her hurt look's 0.5 = 194.5) and 3 shards at her front lamp (x 89.5, the glass 207), none of them alike.
  const first = seen.ages[0]!.particles;
  expect(['plank', 'nail', 'coal', 'shard'].map((k) => first.filter((p) => p.kind === k).length)).toEqual([6, 4, 1, 3]);
  expect(first.filter((p) => p.kind === 'shard').map((p) => [(p.x0 + p.x1) / 2, p.y1])).toEqual([[89.5, 207], [89.5, 207], [89.5, 207]]);
  const spread = seen.ages[3]!.particles.filter((p) => p.kind === 'plank' || p.kind === 'nail').map((p) => `${p.x} ${p.y}`);
  expect(new Set(spread).size).toBe(10);
  // The coal ring's last frame on its age 23. Measured over the run: every plank and nail has reached the floor by their age 18 (the first nails at 13, the
  // last at 17; so the age 40 never ends one here), the last shard at 28 (under its lighter gravity, a shard lives longer), and none is left showing after.
  expect(seen.ages[23]!.particles.find((p) => p.kind === 'coal')!.look).toBe('coal2');
  expect([12, 13, 17].map((a) => ['plank', 'nail'].map((k) => seen.ages[a]!.particles.filter((p) => p.kind === k).length))).toEqual([[6, 4], [6, 3], [0, 2]]);
  expect([planksGone, shardsGone]).toEqual([18, 28]);
  expect(seen.ages.at(-1)!.particles.filter((p) => ['plank', 'nail', 'coal', 'shard'].includes(p.kind))).toEqual([]);
});

test('GDD-BOS-04 3-4 a cart that does not count breaks in two halves', async ({ page }) => {
  await arena(page);
  // A cart that breaks on her while she is armoured: phase 1 afresh, 205 steps (her slam, that ends her armour, is step 270), the left cart set rolling,
  // and it breaks on her roof 55 steps later, on step 260. No hit: no impact, no hold, no white flash.
  const armoured = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.step(205);
    d.setCart(0, 'rolling', 16);
    let n = 0;
    while (n < 100 && d.carts()[0]!.phase !== 'gone') {
      d.step(1);
      n++;
    }
    const broke = { n, run: d.catorce()!, left: d.hitStop().left, drawn: d.catorceDrawn()!, particles: d.catorceFxDrawn()!.particles, cart: d.carts()[0]! };
    let gone = 0;
    while (gone < 60 && d.catorceFxDrawn()!.particles.some((p) => p.kind === 'half')) {
      d.step(1);
      gone++;
    }
    return { broke, gone, after: d.catorceFxDrawn()!.particles, cart: d.carts()[0]! };
  });
  expect(armoured.broke.n).toBe(55);
  // Still armoured, no hit: her hits stay 0, no hold, her look is not white.
  expect(armoured.broke.run).toMatchObject({ hits: 0, armoured: true });
  expect(armoured.broke.left).toBe(0);
  expect(armoured.broke.drawn.flash).toBeNull();
  const halves = armoured.broke.particles.filter((p) => p.kind === 'half');
  expect(armoured.broke.particles.filter((p) => ['impact', 'plank', 'nail', 'coal', 'shard'].includes(p.kind))).toEqual([]);
  // Two halves of 16 x 16, the screen's left one the cart's front (the left rail's cart rolls left, drawn mirrored), their bottoms where the cart's box ends (y
  // 195.125), their middles 8 px either side of the box's middle (54.5): 46.5 and 62.5, in front of the cart's layers' place but behind her sprite, 3.1.
  expect(halves.map((p) => [p.look, p.flip])).toEqual([['halfR', true], ['halfL', true]]);
  expect(halves.map((p) => (p.x0 + p.x1) / 2)).toEqual([46.5, 62.5]);
  for (const h of halves) expect([h.y1, h.x1 - h.x0, h.y1 - h.y0, h.depth]).toEqual([195.125, 16, 16, 3.1]);
  // The cart is not drawn, and not held.
  expect(armoured.broke.cart).toEqual({ phase: 'gone' });
  // They drop straight down (x unchanged) until their bottoms reach the floor: gone on the 5th step.
  expect(armoured.gone).toBe(5);
  expect(armoured.after.filter((p) => p.kind === 'half')).toEqual([]);
  expect(armoured.after.map((p) => p.kind)).not.toContain('stale');

  // The same while she is hurt, her 60 steps after the first hit (the cart set again 1 step after it, and breaking on her 55 steps later, her age 56).
  const hurt = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.step(270 - 54);
    d.setCart(0, 'rolling', 16);
    let n = 0;
    while (n < 100 && d.catorce()!.hits < 1) {
      d.step(1);
      n++;
    }
    d.step(1);
    d.setCart(0, 'rolling', 16);
    n = 0;
    while (n < 100 && d.carts()[0]!.phase !== 'gone') {
      d.step(1);
      n++;
    }
    return { n, run: d.catorce()!, particles: d.catorceFxDrawn()!.particles, cart: d.carts()[0]!, left: d.hitStop().left };
  });
  expect(hurt.n).toBe(55);
  expect(hurt.run).toMatchObject({ hits: 1, mode: 'hurt' });
  expect(hurt.left).toBe(0);
  expect(hurt.particles.filter((p) => p.kind === 'half').map((p) => [p.look, (p.x0 + p.x1) / 2, p.y1])).toEqual([['halfR', 46.5, 195.125], ['halfL', 62.5, 195.125]]);
  expect(hurt.particles.filter((p) => p.kind === 'impact')).toEqual([]);
  expect(hurt.cart).toEqual({ phase: 'gone' });
});

test('GDD-BOS-04 3-4 her defeat clears the level 1.0 s later, 3-4 saved, Next level greyed', async ({ page }) => {
  await arena(page);
  // Phase 3 from its start: she slams at the left stop on step 197 (30 of telegraph, 167 of charge), her armour ending then. A cart set rolling
  // on step 143 breaks on her roof 55 steps later, one step after the slam.
  await api(page, () => {
    window.__PONCHO__!.setCatorce(2);
    window.__PONCHO__!.step(143);
    window.__PONCHO__!.setCart(0, 'rolling', 16);
  });
  // Her armour still holds, 54 steps before her slam: the cart lands one step after it.
  expect(await api(page, () => window.__PONCHO__!.catorce())).toMatchObject({ hits: 2, armoured: true, mode: 'charge' });
  const steps = await api(page, () => {
    const d = window.__PONCHO__!;
    let n = 0;
    while (n < 100 && d.catorce()!.hits < 3) {
      d.step(1);
      n++;
    }
    return n;
  });
  expect(steps).toBe(55);
  expect(await api(page, () => window.__PONCHO__!.catorce())).toMatchObject({ hits: 3, mode: 'defeated', age: 0 });
  // GDD-BOS-04, "Hit feedback": her third hit is a scoring cart too. On its step (stepped, so no hold) the star is drawn at the middle of the overlap of
  // the cart's box (x 38.5 to 70.5, y 179.125 to 195.125) and her box at the left wall (x 0 to 64, y 192 to 224): x (38.5 + 64) / 2 = 51.25, y 193.5625, with
  // the cart held there and her body white; no burst yet.
  const hitStep = await api(page, () => ({ particles: window.__PONCHO__!.catorceFxDrawn()!.particles, cart: window.__PONCHO__!.carts()[0]!, drawn: window.__PONCHO__!.catorceDrawn()! }));
  expect(hitStep.drawn).toMatchObject({ look: 'defeatedWhite', flash: 'white' });
  const stars = hitStep.particles.filter((p) => p.kind === 'impact');
  expect(stars).toHaveLength(1);
  expect([stars[0]!.look, stars[0]!.x, stars[0]!.y, stars[0]!.depth]).toEqual(['star', 51.25, 193.5625, 3.25]);
  expect(hitStep.cart).toMatchObject({ phase: 'gone', held: true });
  expect(hitStep.particles.filter((p) => ['plank', 'nail', 'coal', 'shard'].includes(p.kind))).toEqual([]);
  // One step later: the star and the held cart are gone, the burst is out, and the shards leave her rear lamp, the last one lit (24.5 across from her box's
  // back, x 0 at the wall, facing right after the slam that turned her round), 15 px down from her roof: x 24.5, y 207.
  const burst = await api(page, () => {
    window.__PONCHO__!.step(1);
    return { particles: window.__PONCHO__!.catorceFxDrawn()!.particles, cart: window.__PONCHO__!.carts()[0]!, drawn: window.__PONCHO__!.catorceDrawn()!, run: window.__PONCHO__!.catorce()! };
  });
  expect(burst.run).toMatchObject({ x: 32, dir: 1, mode: 'defeated', age: 1 });
  expect(['impact', 'plank', 'nail', 'coal', 'shard'].map((k) => burst.particles.filter((p) => p.kind === k).length)).toEqual([0, 6, 4, 1, 3]);
  expect(burst.particles.filter((p) => p.kind === 'shard').map((p) => [(p.x0 + p.x1) / 2, p.y1])).toEqual([[24.5, 207], [24.5, 207], [24.5, 207]]);
  expect(burst.cart).toEqual({ phase: 'gone' });
  // Her coal ring is on her drawn roof at the impact (x 51.25, column 51, 0 px down) in her defeated look (1 down): 192 + 0 + 1 = 193.
  expect(burst.particles.filter((p) => p.kind === 'coal').map((p) => [(p.x0 + p.x1) / 2, p.y1])).toEqual([[51.25, 193]]);
  // Drawn defeated on the hit's step (age 0): her white flash, no lamp lit, no plume, three outlines on the bar, read together (L-033).
  await page.waitForFunction(() => {
    const d = window.__PONCHO__!;
    const c = d.catorceDrawn();
    return c?.look === 'defeatedWhite' && c.lamps === 0 && c.flash === 'white' && c.plume === null && d.bossBar().pips === 0 && d.bossBar().outlines === 3;
  });
  // White for 4 steps, plain for 4, then the fade of her headlamp's cold flame to lamp amber in four looks (GDD-BOS-04, "Her defeat"): the wreck with the lens
  // cold from age 8, out from 16, an ember from 24 and the amber eye of the wreck from 30. Each read after the steps to it, in one task (one step is stepped above, age 1).
  const fade = await api(page, () => {
    const d = window.__PONCHO__!;
    return [7, 8, 8, 6].map((n) => {
      d.step(n);
      return { age: d.catorce()!.age, drawn: d.catorceDrawn() };
    });
  });
  expect(fade.map((f) => [f.age, f.drawn!.look])).toEqual([[8, 'wreckCold'], [16, 'wreckOut'], [24, 'wreckEmber'], [30, 'wreck']]);
  for (const f of fade) expect(f.drawn).toMatchObject({ lamps: 0, flash: null, plume: null });
  // 1.0 s (60 steps) after the hit: the clear screen.
  await api(page, () => window.__PONCHO__!.step(29));
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('playing');
  await api(page, () => window.__PONCHO__!.step(1));
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('clear');
  await api(page, () => window.__PONCHO__!.pause(false));
  await waitForResults(page);
  // 3-4, World 3's last level, names no next level: Next level is greyed and the menu opens on Retry.
  const clear = await api(page, () => window.__PONCHO__!.clearDrawn());
  expect(clear).toMatchObject({ shown: true, hilos: 'Hilos 0/0', medal: 'Gold medal' });
  expect(clear.menu).toMatchObject({ chosen: 'retry', colors: ['#5c6178', '#fff3dc', '#9ba3c4'] });
  const saved: { levels: Record<string, unknown>; progress: { worldAt: Record<string, string> } } = JSON.parse((await page.evaluate((key) => window.localStorage.getItem(key), SAVE_KEY))!);
  expect(saved.levels['3-4']).toMatchObject({ hilos: '', medal: 'gold', cleared: true });
  // The run of World 3 starts anew at 3-1, whatever level it was in.
  expect(saved.progress.worldAt).toMatchObject({ '3': '3-1' });
});

/** What `catorcePlate` has for her at `age` in the run read at the left wall (the oracle: her state, the plate's rule). */
const plateAt = (run: { x: number; dir: number; age: number }) => catorcePlate(DEF, { ...catorceStart(DEF, 2), x: run.x, dir: run.dir < 0 ? -1 : 1, hits: 3, mode: 'defeated', age: run.age })!;

test('GDD-BOS-04 3-4 her plate pops off at her defeat and tumbles to the floor, shaking the shed 3 px', async ({ page }) => {
  await arena(page);
  // By debug steps from the hit (no hold), her ages 0 to 59 (the clear screen is age 60): at each the plate as drawn, the shake and her look, read in one task (L-042).
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    // Phase 3 from its start, the left cart sent so that it breaks on her one step after her slam at the left wall (step 197), as the defeat test above: her third hit.
    d.setCatorce(2);
    d.step(143);
    d.setCart(0, 'rolling', 16);
    let n = 0;
    while (n < 100 && d.catorce()!.hits < 3) {
      d.step(1);
      n++;
    }
    const ages = [];
    for (let age = 0; age < 60; age++) {
      if (age > 0) d.step(1);
      const fx = d.catorceFxDrawn()!.particles;
      ages.push({ run: d.catorce()!, plate: d.catorcePlateDrawn(), shake: d.shake(), look: d.catorceDrawn()!.look, body: d.catorceDrawn()!.body, others: fx.filter((p) => p.kind !== 'impact').map((p) => p.depth), impact: fx.filter((p) => p.kind === 'impact').map((p) => p.depth) });
    }
    return { n, ages, phase: d.phase() };
  });
  expect(seen.n).toBe(55);
  expect(seen.phase).toBe('playing');
  const at = (age: number) => seen.ages[age]!;
  // Age 0, the hit's step: her third hit at the left wall facing right (x 32, her box x 0 to 64), the plate at its start on her cab: its bottom middle 9.75 across from her
  // back and 192 + 21 + 1 (her drop in the defeatedWhite look) = 214, level, drawn over her (3) and under the impact star (3.25).
  expect(at(0).run).toMatchObject({ x: 32, dir: 1, mode: 'defeated', hits: 3, age: 0 });
  expect(at(0).look).toBe('defeatedWhite');
  expect(at(0).plate).toMatchObject({ x: 9.75, y: 214, look: 'plate0', depth: 3.15 });
  expect(at(0).plate!.x0).toBeGreaterThanOrEqual(at(0).body.x0);
  expect(at(0).plate!.x1).toBeLessThanOrEqual(at(0).body.x1);
  expect(at(0).plate!.y1).toBeCloseTo(214, 6);
  expect(at(0).plate!.y0).toBeCloseTo(202, 6);
  expect(at(0).plate!.depth, 'over her (depth 3)').toBeGreaterThan(3);
  expect(at(0).impact, 'the star is over the plate').toEqual([3.25]);
  // Every age against the logic's plate (the oracle), drawn on its bottom middle in its 12 px cell, level or tilted, in front of the burst's pieces (3.1) and of her.
  for (const { run, plate, others } of seen.ages) {
    const want = plateAt(run);
    const label = `age ${run.age}`;
    expect(plate, label).not.toBeNull();
    expect(plate!.x, label).toBeCloseTo(want.x, 6);
    expect(plate!.y, label).toBeCloseTo(want.y, 6);
    expect(plate!.look, label).toBe(want.tilted ? 'plate1' : 'plate0');
    expect((plate!.x0 + plate!.x1) / 2, label).toBeCloseTo(plate!.x, 6);
    expect(plate!.x1 - plate!.x0, label).toBeCloseTo(12, 6);
    expect(plate!.y1, label).toBeCloseTo(plate!.y, 6);
    expect(plate!.y1 - plate!.y0, label).toBeCloseTo(12, 6);
    expect(plate!.depth, label).toBe(3.15);
    for (const depth of others) expect(depth, label).toBeLessThan(3.15);
  }
  // The tumble (worked at the left wall): up at 180 px/s under 1800 px/s², across 45 px/s towards the middle: the first touch at age 14 at x 9.75 + 45 * 14 / 60 = 20.25
  // on the floor (224), the bounce at 0.3 of its speed and the rest from age 18 at x 9.75 + 45 * 18 / 60 = 23.25, for good.
  expect(seen.ages.slice(0, 14).every((a) => a.plate!.y < 224), 'in the air before age 14').toBe(true);
  expect([at(14).plate!.x, at(14).plate!.y]).toEqual([20.25, 224]);
  expect(seen.ages.slice(15, 18).every((a) => a.plate!.y <= 224), 'the bounce').toBe(true);
  expect(seen.ages.slice(14, 18).some((a) => a.plate!.y < 224), 'lifted by the bounce').toBe(true);
  for (let age = 18; age < 60; age++) expect([at(age).plate!.x, at(age).plate!.y, at(age).plate!.look], `age ${age}`).toEqual([23.25, 224, 'plate0']);
  // The frame is tilted on every other 4 steps in the air, level from 16 and at rest (it is still tilted at the touch on 14 and through the bounce).
  expect(seen.ages.map((a) => a.plate!.look === 'plate1').flatMap((tilted, age) => (tilted ? [age] : []))).toEqual([4, 5, 6, 7, 12, 13, 14, 15]);
  // The shake: 3 px for 16 steps from the step her plate first touches the floor (age 14): none of 3 px before it, `{ px: 3 }` on it at its age 0 and the 15 after,
  // and gone on the 16th (age 30). Her slam's shake of 1 px a step before the hit is what the first steps read.
  expect(seen.ages.slice(0, 14).map((a) => a.shake?.px ?? 0).every((px) => px !== 3), 'no 3 px shake before the touch').toBe(true);
  expect(at(13).shake?.px === 3).toBe(false);
  expect(at(14).shake).toMatchObject({ px: 3, age: 0, dying: false });
  for (let age = 14; age < 30; age++) expect(at(age).shake, `age ${age}`).toMatchObject({ px: 3, age: age - 14, dying: false });
  expect(seen.ages.slice(30).map((a) => a.shake)).toEqual(Array(30).fill(null));
});

test("GDD-BOS-04 3-4 her plate's shake is drawn level with Screen shake Off", async ({ page }) => {
  // The save with the Screen shake row Off (GDD-UI-02, GDD-PRG-02), as `e2e/shake.spec.ts`: the shake is tracked but drawn at 0, by the path every shake takes.
  await page.addInitScript(
    ([key, text]) => localStorage.setItem(key!, text!),
    [SAVE_KEY, '{"version":1,"settings":{"master":10,"effects":10,"language":"en","shake":"off"},"progress":{"tutorialPlayed":true}}'],
  );
  await arena(page);
  expect(await api(page, () => window.__PONCHO__!.settings().shake)).toBe('off');
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    // Phase 3 from its start, the left cart sent so that it breaks on her one step after her slam at the left wall (step 197), as the defeat test above: her third hit.
    d.setCatorce(2);
    d.step(143);
    d.setCart(0, 'rolling', 16);
    let n = 0;
    while (n < 100 && d.catorce()!.hits < 3) {
      d.step(1);
      n++;
    }
    d.step(14);
    return { run: d.catorce()!, shake: d.shake(), scrollY: d.cameraScrollY() };
  });
  expect(seen.run).toMatchObject({ mode: 'defeated', age: 14 });
  expect(seen.shake).toMatchObject({ px: 3, age: 0, offset: 0 });
  expect(seen.scrollY).toBe(0);
});

test('GDD-BOS-04 3-4 a column of white steam rises from her valve to the top of the screen', async ({ page }) => {
  await arena(page);
  // By debug steps from the hit, her ages 0 to 59: the steam puffs drawn at each, with her look and the whole count drawn, read in one task (L-042).
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    // Phase 3 from its start, the left cart sent so that it breaks on her one step after her slam at the left wall (step 197), as the defeat test above: her third hit.
    d.setCatorce(2);
    d.step(143);
    d.setCart(0, 'rolling', 16);
    let n = 0;
    while (n < 100 && d.catorce()!.hits < 3) {
      d.step(1);
      n++;
    }
    const ages = [];
    for (let age = 0; age < 60; age++) {
      if (age > 0) d.step(1);
      const fx = d.catorceFxDrawn()!.particles;
      ages.push({ age, steam: fx.filter((p) => p.kind === 'steam'), total: fx.length, stale: fx.filter((p) => p.kind === 'stale').length, look: d.catorceDrawn()!.look });
    }
    return ages;
  });
  const { steam } = CATORCE_FX;
  // None on the hit's step (the hold keeps age 0). One puff born on every second step after it, at her middle stud: x 32 + 1.25 (the plume's place ahead of her middle,
  // facing right) + the table's offset, y 192 + 3 (the studs' top) + her look's drop (1 in her white and plain looks, 1.5 in the wreck's), rising at the table's speed.
  expect(seen[0]!.steam).toEqual([]);
  const born = (k: number): CatorceFx => ({ kind: 'steam', x: 33.25 + steam.dx[k % 8]!, y: 192 + 3 + (1 + 2 * k < 8 ? 1 : 1.5), vx: 0, vy: -steam.vy[k % 8]!, age: 0, dir: 1, i: k });
  expect(seen[1]!.steam).toHaveLength(1);
  expect(seen[1]!.steam[0]).toMatchObject({ look: 'steam0', x: 33.25, y: 196, y1: 196, depth: 2.9, flip: false });
  expect((seen[1]!.steam[0]!.x0 + seen[1]!.steam[0]!.x1) / 2).toBeCloseTo(33.25, 6);
  expect(seen[1]!.steam[0]!.x1 - seen[1]!.steam[0]!.x0, 'steam0 is 6 px across').toBeCloseTo(6, 6);
  // Each age against `catorceFxLook` over the puffs born by then (k born at age 2k + 1), the ones whose bottom has not passed the screen's top, in the order they were born.
  const looks = new Set<string>();
  let peak = 0;
  let steamPeak = 0;
  for (const { age, steam: drawn, total, stale } of seen) {
    const want = Array.from({ length: Math.ceil(age / 2) }, (_, k) => k)
      .map((k) => catorceFxLook({ ...born(k), age: age - (2 * k + 1) }))
      .filter((l) => l.y >= 0);
    expect(drawn.map((p) => [p.look, p.x, p.y1]), `age ${age}`).toEqual(want.map((l) => [l.look, l.x, l.y]));
    for (const p of drawn) {
      expect([p.depth, p.flip, p.y, p.x1 - p.x0 > 0], `age ${age}`).toEqual([2.9, false, p.y1, true]);
      looks.add(p.look);
    }
    expect(stale, `age ${age}`).toBe(0);
    peak = Math.max(peak, total);
    steamPeak = Math.max(steamPeak, drawn.length);
  }
  // The column rises from y 196 at 4 px a step: the first puff's bottom is at the screen's top (y 0) on her age 50 (its age 49) and it is gone on 51; the column is whole
  // before the clear screen.
  expect(seen[50]!.steam[0]).toMatchObject({ look: 'steam2', x: 33.25, y1: 0 });
  expect(seen[51]!.steam[0]!.y1, 'the first is gone, the second is the oldest').toBeGreaterThan(0);
  expect(seen[51]!.steam.length, 'one born, one gone').toBe(seen[50]!.steam.length);
  // Its frames by age: steam0 from 0, steam1 from 10, steam2 from 25.
  expect(looks, 'the three frames are seen').toEqual(new Set(['steam0', 'steam1', 'steam2']));
  expect(seen[10]!.steam.map((p) => p.look), 'puff 0 is 9 steps old').toEqual(['steam0', 'steam0', 'steam0', 'steam0', 'steam0']);
  expect(seen[11]!.steam[0]!.look, 'puff 0 is 10 steps old').toBe('steam1');
  expect(seen[25]!.steam[0]!.look, 'puff 0 is 24 steps old').toBe('steam1');
  expect(seen[26]!.steam[0]!.look, 'puff 0 is 25 steps old').toBe('steam2');
  // The most puffs on screen at once is 25 (first on her age 49; later one is born on each odd age as the oldest goes), all drawn: the pool of effect images grows
  // as needed and shows none stale (read above at every age), and the whole count of particles with the phase 3's motes and shoes is 33 here (not asserted).
  expect(steamPeak).toBe(25);
  expect(peak).toBeGreaterThanOrEqual(steamPeak);
  expect(seen[59]!.steam.length).toBeGreaterThan(15);
});

test('GDD-BOS-04 3-4 a lost life keeps her hits and starts her phase at its right stop', async ({ page }) => {
  await arena(page);
  // Phase 2 from its start (one hit taken): she telegraphs at the right stop, x 400, then charges left. Poncho on the floor at x 300 is in her lane.
  await api(page, () => {
    window.__PONCHO__!.setCatorce(1);
    window.__PONCHO__!.teleport(300, 224);
  });
  expect(await stepUntil(page, { phase: 'respawning' }, 400)).toBeLessThan(400);
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(6);
  expect(await api(page, () => window.__PONCHO__!.catorce()!.hits)).toBe(1);
  expect(await stepUntil(page, { phase: 'playing' }, 100)).toBeLessThan(100);
  // Her phase 2 again at its right stop: x 400, armoured, telegraphing, every home tile whole; Poncho back on home.
  expect(await api(page, () => window.__PONCHO__!.catorce())).toMatchObject({ x: 400, hits: 1, mode: 'telegraph', age: 0, dir: -1, armoured: true, home: ['idle', 'idle'] });
  expect(await api(page, () => window.__PONCHO__!.catorce()!.x)).toBe(catorceStart(DEF, 1).x);
  expect(await api(page, () => window.__PONCHO__!.state())).toMatchObject({ x: 240, y: 160 });
  // Drawn there (L-033): her body at x 369 to 433, 1 px right of her box (368 to 432): she rocks back in the first 4 steps of her telegraph, this
  // armoured first one of the phase too (GDD-BOS-04); her telegraph's spinning wheels, two lamps lit, two pips, her plume.
  await page.waitForFunction(() => {
    const d = window.__PONCHO__!;
    const c = d.catorceDrawn()!;
    return d.catorce()!.age === 0 && c.body.x0 === 369 && c.body.x1 === 433 && c.look.startsWith('spin') && c.lamps === 2 && c.plume !== null && d.bossBar().pips === 2 && d.bossBar().outlines === 1;
  });
});

test('GDD-BOS-04 a level without her draws none of her tells', async ({ page }) => {
  const errors = await boot(page, '/?level=3-3');
  expect(await api(page, () => window.__PONCHO__!.catorce())).toBeNull();
  expect(await api(page, () => window.__PONCHO__!.catorceDrawn())).toBeNull();
  expect(await api(page, () => window.__PONCHO__!.catorceFxDrawn())).toBeNull();
  expect(await api(page, () => window.__PONCHO__!.catorcePlateDrawn())).toBeNull();
  expect(errors).toEqual([]);
});

test('GDD-BOS-04 3-4 no warning post is drawn', async ({ page }) => {
  const errors = await arena(page);
  // The two rails (6 tiles each) and their two broken ends are drawn; a post, which any other broken end has 6 tiles before it (at each rail's
  // start here), is not: the boss arena is exempt (GDD-WLD-15).
  expect(await api(page, () => window.__PONCHO__!.rails())).toMatchObject({ tiles: 12, brokenEnds: 2, buffers: 0, posts: 0 });
  expect(errors).toEqual([]);
});

test('GDD-BOS-04 3-4 a home tile her slam starts is drawn warning, then gone', async ({ page }) => {
  await arena(page);
  // Phase 2 (her slam shakes home): she slams at the left stop on step 205 (30 of telegraph, 175 of charge) and the tile on her side, column 14
  // (x 224), starts its 0.5 s of warning. Poncho moves onto the other tile (x 248) so that he does not fall with it.
  await api(page, () => {
    window.__PONCHO__!.setCatorce(1);
    window.__PONCHO__!.teleport(248, 160);
  });
  const read = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let before = 0;
    while (before < 400 && d.catorce()!.home[0] !== 'warning') {
      d.step(1);
      before++;
    }
    // From the slam's step on, one reading of the drawn tile after every step (`step()` draws what it stepped).
    const tiles = Array.from({ length: 40 }, () => {
      const t = d.homeDrawn()[0]!;
      const other = d.homeDrawn()[1]!;
      const row = { phase: t.phase, x: t.x, frame: t.frame, visible: t.visible, other: [other.x, other.frame, other.visible] };
      d.step(1);
      return row;
    });
    return { before, tiles, hits: d.catorce()!.hits };
  });
  expect(read.before).toBeLessThan(400);
  const warning = read.tiles.filter((t) => t.phase === 'warning');
  // It warns for 30 steps (GDD-WLD-05): drawn the whole time, shaking 1 px left and right of its column's edge (x 224) and flashing pale; then gone, not drawn.
  expect(warning).toHaveLength(30);
  expect(read.tiles.slice(0, 30).every((t) => t.phase === 'warning' && t.visible)).toBe(true);
  expect(new Set(warning.map((t) => t.x))).toEqual(new Set([223, 225]));
  expect(new Set(warning.map((t) => t.frame))).toEqual(new Set([0, 1]));
  expect(read.tiles.slice(30).every((t) => t.phase === 'gone' && !t.visible)).toBe(true);
  // The other tile stays whole at x 240 through all of it.
  expect(read.tiles.every((t) => t.other[0] === 240 && t.other[1] === 0 && t.other[2] === true)).toBe(true);
});

// GDD-BOS-04: her tells (phase D3a), drawn from `catorceFx` and `catorceTells` and read back through `catorceFxDrawn()` and `catorceDrawn()`. The
// numbers are the GDD's and its plan's: her stack's top 18 px ahead of her middle and level with her box's top (y 192), her wheels 15, 27.5 and 40
// px in from her box's left facing right, 80, 110 and 150 px/s, a chuff per turn of her wheels (8 pi px), a ring every 30 steps at rest. Each test
// pauses the game and steps it in one `page.evaluate`, reading state and drawing together (L-033).
const near = (got: number, want: number, digits = 0) => expect(got).toBeCloseTo(want, digits);

test('GDD-BOS-04 3-4 her telegraph: la purga ahead of her, her rock back, sparks under her wheels, her studs white', async ({ page }) => {
  const errors = await arena(page);
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    const read = () => ({ run: d.catorce()!, drawn: d.catorceDrawn()!, fx: d.catorceFxDrawn()! });
    d.setCatorce(0);
    d.step(1);
    const one = read();
    d.step(1);
    const two = read();
    d.step(3);
    return { one, two, five: read() };
  });
  // Age 1 of phase 1's telegraph (x 400, facing left, her box 368 to 432): la purga from her front edge (368) 48 px out (320), 12 tall on the floor
  // (212 to 224), mirrored for the left, its first frame.
  expect(seen.one.run).toMatchObject({ x: 400, mode: 'telegraph', age: 1, dir: -1, armoured: true });
  const purga = seen.one.fx.purga!;
  expect(purga).toMatchObject({ look: 'purga0', flip: true });
  near(purga.x0, 320);
  near(purga.x1, 368);
  near(purga.y0, 212);
  near(purga.y1, 224);
  // Three sparks under her wheels, 4 px behind each (her wheels are 49, 36.5 and 24 px in from her left, mirrored: 421, 408.5 and 396), on the
  // floor, mirrored, the first frame at age 1 and the second at age 2.
  expect(seen.one.fx.sparks).toHaveLength(3);
  for (const x of [396, 408.5, 421]) {
    const spark = seen.one.fx.sparks.find((s) => Math.abs(s.x - x) < 0.01);
    expect(spark, `a spark at ${x}`).toBeDefined();
    near(spark!.y, 224);
    expect([spark!.look, spark!.flip], `spark at ${x}`).toEqual(['spark0', true]);
  }
  expect(seen.two.fx.sparks.map((s) => s.look)).toEqual(['spark1', 'spark1', 'spark1']);
  // Her studs white, over her frame, 30 px in from her right edge less their 7 px, rocked 1 px with her: x 396 to 403, y 195 to 199.
  const studs = seen.one.fx.studs!;
  near(studs.x0, 396);
  near(studs.x1, 403);
  near(studs.y0, 195);
  near(studs.y1, 199);
  expect(studs.flip).toBe(true);
  // The rock: 1 px back (to the right, she runs left), her sprite and her plume with it (plume x0 395.75 + 1), her box still where it was.
  near(seen.one.drawn.rock, 1, 3);
  near(seen.one.drawn.plume!.x0, 396.75);
  expect(seen.one.fx.particles).toEqual([]);
  // Age 5 (past the first 4 steps): no rock, drawn on her box (368 to 432), her studs 1 px nearer, la purga's second frame.
  expect(seen.five.run).toMatchObject({ mode: 'telegraph', age: 5 });
  near(seen.five.drawn.rock, 0, 3);
  near(seen.five.drawn.body.x0, 368);
  near(seen.five.fx.studs!.x0, 395);
  expect(seen.five.fx.purga!.look).toBe('purga1');
  expect(seen.five.fx.studs!.flip).toBe(true);
  expect(errors).toEqual([]);
});

test('GDD-BOS-04 3-4 her charge leaves a trail of puffs that stay where they left her', async ({ page }) => {
  await arena(page);
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    const read = () => ({ run: d.catorce()!, fx: d.catorceFxDrawn()! });
    d.setCatorce(0);
    let n = 0;
    while (n < 100 && d.catorce()!.mode !== 'charge') {
      d.step(1);
      n++;
    }
    d.step(40);
    const first = read();
    d.step(5);
    return { first, later: read() };
  });
  // Charge age 40 at 80 px/s (1.333 px a step): a chuff on every turn of her wheels (25.13 px), so the first puff at age 19 (x 374.67, 18 px behind
  // her middle: 356.67) and the second at 38 (x 349.33: 331.33), born at her stack's top (y 192) and rising 0.5 px a step: 21 and 2 steps old.
  expect(seen.first.run).toMatchObject({ mode: 'charge', age: 40, hits: 0 });
  const puffs = seen.first.fx.particles.filter((p) => p.kind === 'puff');
  expect(puffs).toHaveLength(2);
  near(puffs[0]!.x, 356.667, 1);
  near(puffs[0]!.y, 181.5, 1);
  near(puffs[1]!.x, 331.333, 1);
  near(puffs[1]!.y, 191, 1);
  expect(puffs.map((p) => p.look)).toEqual(['puff2', 'puff0']);
  expect(puffs.map((p) => p.depth), 'smoke behind her (3), with her plume').toEqual([2.9, 2.9]);
  // Five steps on they have stayed where they left her and risen 2.5 px.
  expect(seen.later.run.age).toBe(45);
  const later = seen.later.fx.particles.filter((p) => p.kind === 'puff');
  expect(later).toHaveLength(2);
  for (const [i, p] of later.entries()) {
    near(p.x, puffs[i]!.x, 3);
    near(p.y, puffs[i]!.y - 2.5, 3);
  }
  // Sparks under her wheels while she runs, no la purga.
  expect(seen.first.fx.sparks).toHaveLength(3);
  expect(seen.first.fx.purga).toBeNull();
});

test('GDD-BOS-04 3-4 her slam throws brake sparks and dust, and her armour\'s studs go', async ({ page }) => {
  await arena(page);
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    let prev = d.catorce()!.mode;
    let n = 0;
    while (n < 400) {
      d.step(1);
      n++;
      const mode = d.catorce()!.mode;
      if (prev === 'charge' && mode === 'rest') break;
      prev = mode;
    }
    const slam = { n, run: d.catorce()!, fx: d.catorceFxDrawn()!, shake: d.shake() };
    // Her phase set again: the effects of the slam are gone from the picture at once.
    d.setCatorce(0);
    d.step(0);
    return { slam, again: d.catorceFxDrawn()! };
  });
  // Phase 1's first slam, step 270 (30 of telegraph, 240 of charge), at the left stop (x 80): her armour ended, no shake in phase 1.
  expect(seen.slam.n).toBe(270);
  expect(seen.slam.run).toMatchObject({ x: 80, mode: 'rest', age: 0, hits: 0, armoured: false, dir: 1 });
  expect(seen.slam.shake).toBeNull();
  const { particles } = seen.slam.fx;
  // Ten brake sparks at her front wheel's floor contact (she ran left: 80 - 8 = 72), flying left; two dust puffs on the floor 6 px outside her box
  // (80 - 38 = 42 and 80 + 38 = 118), each drifting outwards.
  const brake = particles.filter((p) => p.kind === 'brake');
  expect(brake).toHaveLength(10);
  for (const p of brake) {
    near(p.x, 72);
    near(p.y, 224);
    expect([p.look, p.flip]).toEqual(['brake0', true]);
  }
  const dust = particles.filter((p) => p.kind === 'dust');
  expect(dust).toHaveLength(2);
  const [left, right] = [dust.find((p) => p.x < 80)!, dust.find((p) => p.x > 80)!];
  near(left.x, 42);
  near(right.x, 118);
  expect([left, right].map((p) => [p.look, p.flip, Math.round(p.y)])).toEqual([['dust0', true, 224], ['dust0', false, 224]]);
  expect([left, right].map((p) => Math.round(p.y1)), 'the dust stands on its bottom middle').toEqual([224, 224]);
  // Nothing else is new: the last puff of her charge (it lives 30 steps) is still there, and no ring.
  expect(particles.filter((p) => p.kind !== 'brake' && p.kind !== 'dust').map((p) => p.kind)).toEqual(['puff']);
  // Her armour's studs are gone with it, and no la purga or sparks at rest.
  expect(seen.slam.fx.studs).toBeNull();
  expect(seen.slam.fx.purga).toBeNull();
  expect(seen.slam.fx.sparks).toEqual([]);
  // The debug setter that puts her back at the phase's start clears them.
  expect(seen.again.particles).toEqual([]);
});

test('GDD-BOS-04 3-4 a smoke ring leaves her stack every 0.5 s at rest', async ({ page }) => {
  await arena(page);
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    let prev = d.catorce()!.mode;
    for (let n = 0; n < 400; n++) {
      d.step(1);
      const mode = d.catorce()!.mode;
      if (prev === 'charge' && mode === 'rest') break;
      prev = mode;
    }
    d.step(29);
    const before = d.catorceFxDrawn()!.particles.length;
    d.step(1);
    const one = { run: d.catorce()!, particles: d.catorceFxDrawn()!.particles };
    d.step(30);
    return { before, one, two: { run: d.catorce()!, particles: d.catorceFxDrawn()!.particles } };
  });
  // From the slam (rest age 0) 30 steps on: nothing before (the burst is gone, the chuffs' puffs too), then one ring, born at her stack (she faces
  // right after turning: 80 + 18 = 98, the top of her box, y 192).
  expect(seen.before).toBe(0);
  expect(seen.one.run).toMatchObject({ mode: 'rest', age: 30, x: 80, dir: 1 });
  expect(seen.one.particles).toHaveLength(1);
  const ring = seen.one.particles[0]!;
  expect([ring.kind, ring.look, ring.flip]).toEqual(['ring', 'ring0', false]);
  near(ring.x, 98);
  near(ring.y, 192);
  expect(ring.depth, 'smoke behind her (3), with her plume').toBe(2.9);
  // 30 steps later a second ring, and the first has risen 7.5 px (15 px a second) and moved to its second frame (every 20 steps).
  expect(seen.two.run).toMatchObject({ mode: 'rest', age: 60 });
  expect(seen.two.particles.map((p) => [p.kind, p.look])).toEqual([['ring', 'ring1'], ['ring', 'ring0']]);
  near(seen.two.particles[0]!.y, 184.5, 1);
  near(seen.two.particles[1]!.y, 192);
});

test('GDD-BOS-04 3-4 phase 2\'s slam shakes the shed 1 px for 6 steps', async ({ page }) => {
  await arena(page);
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(1);
    let prev = d.catorce()!.mode;
    for (let n = 0; n < 400; n++) {
      d.step(1);
      const mode = d.catorce()!.mode;
      if (prev === 'charge' && mode === 'rest') break;
      prev = mode;
    }
    const run = d.catorce()!;
    // The shake on the slam's step and on each of the 6 steps after it.
    const shakes = [d.shake()];
    for (let i = 0; i < 6; i++) {
      d.step(1);
      shakes.push(d.shake());
    }
    return { run, shakes };
  });
  expect(seen.run).toMatchObject({ hits: 1, mode: 'rest', age: 0, x: 80 });
  // 1 px, the size it holds (it does not die away), down for 2 steps then up for 2 and so on; gone once it has run its 6 steps.
  expect(seen.shakes.map((s) => s && [s.px, s.age, s.dying, s.size, s.offset])).toEqual([
    [1, 0, false, 1, 1],
    [1, 1, false, 1, 1],
    [1, 2, false, 1, -1],
    [1, 3, false, 1, -1],
    [1, 4, false, 1, 1],
    [1, 5, false, 1, 1],
    null,
  ]);
});

test('GDD-BOS-04 3-4 a lost life clears her effects', async ({ page }) => {
  await arena(page);
  // Phase 2 from its start, Poncho in her lane (as the lost-life test above): the puffs of her charge are on screen when she hits him.
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(1);
    d.teleport(300, 224);
    let last = 0;
    let n = 0;
    while (n < 400 && d.phase() !== 'respawning') {
      last = d.catorceFxDrawn()!.particles.length;
      d.step(1);
      n++;
    }
    const lost = { phase: d.phase(), particles: d.catorceFxDrawn()!.particles };
    for (let i = 0; i < 100 && d.phase() !== 'playing'; i++) d.step(1);
    return { n, last, lost, back: { phase: d.phase(), particles: d.catorceFxDrawn()!.particles } };
  });
  expect(seen.n).toBeLessThan(400);
  // Puffs on screen on the step before the hit, none on the step that takes the life, and none once she is back.
  expect(seen.last).toBeGreaterThan(0);
  expect(seen.lost).toEqual({ phase: 'respawning', particles: [] });
  expect(seen.back).toEqual({ phase: 'playing', particles: [] });
});

test('GDD-BOS-04 3-4 quitting to the title clears her effects', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await arena(page);
  // Her slam's burst on screen (the sparks last 20 steps, the dust 24), both wheel stops broken and the cart of her last hit held, the game left paused by
  // the debug pause for the quit to start from. Phase 3 from its start at x 448: the right stop breaks at once, the left at charge age 148 (x 78), her slam
  // at the left wall (x 32) is step 197 and the cart set rolling at step 143 breaks on her the step after it (her third hit, 198: stepped by hand, so the
  // cart it held is held). Poncho is kept out of her lane (her slams drop the home tile he stands on).
  const onScreen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(2);
    let n = 0;
    while (n < 400 && d.catorce()!.hits < 3) {
      if (n === 143) d.setCart(0, 'rolling', 16);
      d.teleport(240, 40);
      d.step(1);
      n++;
    }
    return { n, particles: d.catorceFxDrawn()!.particles.length, impact: d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'impact').length, plate: d.catorcePlateDrawn(), stops: d.catorceFxDrawn()!.stops.map((s) => s.look), run: d.catorce()!, cart: d.carts()[0]! };
  });
  expect(onScreen.n).toBe(198);
  expect(onScreen.run).toMatchObject({ x: 32, hits: 3, mode: 'defeated' });
  expect(onScreen.particles).toBeGreaterThanOrEqual(8);
  expect(onScreen.impact).toBe(1);
  // Her plate is on screen, at its start on her cab on the hit's step (GDD-BOS-04): the quit below must take it away.
  expect(onScreen.plate).toMatchObject({ x: 9.75, y: 214, look: 'plate0' });
  expect(onScreen.cart).toMatchObject({ phase: 'gone', held: true });
  expect(onScreen.stops).toEqual(['stopBroken', 'stopBroken']);
  const seen = await page.evaluate(async () => {
    const d = window.__PONCHO__!;
    // Key taps in one task (L-006), and the next frame, as in the hit-stop test.
    const io = {
      frame: () => new Promise<void>((r) => requestAnimationFrame(() => r())),
      press: (code: string, keyCode: number) => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code, keyCode, bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code, keyCode, bubbles: true }));
      },
    };
    d.pause(false);
    io.press('Escape', 27);
    for (let i = 0; i < 300 && !d.pauseDrawn().menu.shown; i++) await io.frame();
    // The menu is up: no step runs, her burst is as it was.
    const menu = d.catorceFxDrawn()!.particles.length;
    const menuPlate = d.catorcePlateDrawn();
    const menuRun = d.catorce()!;
    const menuCart = d.carts()[0]!;
    for (const [code, keyCode] of [['ArrowDown', 40], ['ArrowDown', 40], ['Enter', 13]] as const) io.press(code, keyCode);
    for (let i = 0; i < 300 && !d.titleDrawn().shown; i++) await io.frame();
    await io.frame();
    await io.frame();
    return { menu, menuPlate, menuRun, menuCart, title: d.titleDrawn().shown, run: d.catorce()!, plate: d.catorcePlateDrawn(), particles: d.catorceFxDrawn()!.particles, stops: d.catorceFxDrawn()!.stops.map((s) => s.look), cart: d.carts()[0]! };
  });
  expect(seen.menu).toBeGreaterThan(0);
  // The pause menu opens in her defeat's first steps (before the clear screen, her age 60): her plate is still drawn, where the logic has it, when the quit starts.
  expect(seen.menuRun).toMatchObject({ mode: 'defeated', hits: 3 });
  expect(seen.menuRun.age).toBeLessThan(60);
  expect(seen.menuPlate).not.toBeNull();
  expect(seen.menuPlate!.x).toBeCloseTo(plateAt(seen.menuRun).x, 6);
  // The hold keeps its cart through the pause menu (no step runs); the fresh run's own cart shows under the title, held no more.
  expect(seen.menuCart).toMatchObject({ phase: 'gone', held: true });
  expect(seen.cart).toMatchObject({ phase: 'waiting', look: 'standing' });
  expect(seen.cart.held).toBeUndefined();
  // The title over a fresh run: her phase 1 at its start, none of the burst, and both wheel stops whole again.
  expect(seen.title).toBe(true);
  expect(seen.run).toMatchObject({ x: 400, mode: 'telegraph', age: 0, hits: 0 });
  expect(seen.particles).toEqual([]);
  expect(seen.stops).toEqual(['stop', 'stop']);
  // Her plate follows the run, which has no defeat now: none under the title.
  expect(seen.plate).toBeNull();
  // And none once the fight starts again from the title (Enter), nor her steam: her phase 1 in its first steps.
  const again = await page.evaluate(async () => {
    const d = window.__PONCHO__!;
    const io = { frame: () => new Promise<void>((r) => requestAnimationFrame(() => r())) };
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', keyCode: 13, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', keyCode: 13, bubbles: true }));
    for (let i = 0; i < 300 && d.titleDrawn().shown; i++) await io.frame();
    const start = d.ticks();
    for (let i = 0; i < 300 && d.ticks() < start + 5; i++) await io.frame();
    return { title: d.titleDrawn().shown, plate: d.catorcePlateDrawn(), steam: d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'steam').length, run: d.catorce()! };
  });
  expect(again.title).toBe(false);
  expect(again.run).toMatchObject({ hits: 0, mode: 'telegraph' });
  expect(again.plate).toBeNull();
  expect(again.steam).toBe(0);
});

// GDD-BOS-04: the shed's floor and phase 3's turn (phase D3b), drawn only (the main session's readings, Proposed): the low rail wall to wall with a buffer
// at each wall, the two wheel stops (whole, then broken by her first charge in phase 3) and the pale sleepers of the drop spots, her brake shoes dropped
// as phase 3 starts, the dust from the trusses at her slams once a stop is broken, and the grit from a home tile's warning. Read back through
// `catorceFxDrawn()` (`stops`, `sleepers`, `floor` and each particle's drawn bottom `y1`: an origin moves `y1` and not `y`, L-010), always in the same
// callback as the state it must agree with (L-033). Her numbers: phase 3 runs at 150 px/s (2.5 px a step), her stops at 32 and 448, her box 64 wide.

/**
 * Runs in the page and takes nothing from this file. Phase 2 from its start, the left cart sent so that it hits her on her slam at the left stop (step 205:
 * 55 steps after it is set rolling, one step after the slam), and her 60 steps of hurt to the step phase 3 starts. Poncho is put out of her lane on every
 * step (above the floor, over the arena's middle): nothing in this test is his, and the home tile that her slams drop would otherwise leave him in it.
 * Returns the steps taken and what was drawn on the last step of her hurt and on the step phase 3 starts.
 */
const intoPhase3 = () => {
  const d = window.__PONCHO__!;
  const go = (n: number) => {
    for (let i = 0; i < n; i++) {
      d.teleport(240, 40);
      d.step(1);
    }
  };
  const read = () => {
    const drawn = d.catorceDrawn()!;
    const fx = d.catorceFxDrawn()!;
    return { run: d.catorce()!, look: drawn.look, lamps: drawn.lamps, left: drawn.left, stops: fx.stops.map((s) => s.look), shoes: fx.particles.filter((p) => p.kind === 'shoe').map((p) => ({ x: p.x, y1: p.y1, look: p.look })), shake: d.shake() };
  };
  d.setCatorce(1);
  go(205 - 54);
  d.setCart(0, 'rolling', 16);
  let n = 205 - 54;
  while (n < 400 && d.catorce()!.hits < 2) {
    go(1);
    n++;
  }
  const hit = read();
  let last = read();
  while (n < 600 && d.catorce()!.mode === 'hurt') {
    last = read();
    go(1);
    n++;
  }
  return { n, hit, last, first: read() };
};

test('GDD-BOS-04 3-4 the low rail lies wall to wall, a buffer at each wall, the wheel stops whole and the drop spots sleepers', async ({ page }) => {
  const errors = await arena(page);
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.step(1);
    return { fx: d.catorceFxDrawn()!, rails: d.rails() };
  });
  // The rail's `level` frame in all 30 columns, its top at y 204 (its rail ground 20 px down on the floor's top, 224), and a buffer at each wall: the left
  // one mirrored at x 0, the right one at x 464 (a buffer is 16 wide), so that each one's plate faces into the shed as `railLook` draws a rail's end.
  expect(seen.fx.floor).toEqual({ rails: 30, y: 204, buffers: [{ x: 0, flip: true }, { x: 464, flip: false }] });
  // Both wheel stops whole, the middle of their 8 px at x 44 and 436 (40 to 48 and 432 to 440), their bottom on the floor; the pairs of pale sleepers
  // centred on the drop spots, x 54.5 and 425.5, on the floor too.
  expect(seen.fx.stops).toEqual([{ look: 'stop', x: 44, y: 224 }, { look: 'stop', x: 436, y: 224 }]);
  expect(seen.fx.sleepers).toEqual([{ x: 54.5, y: 224 }, { x: 425.5, y: 224 }]);
  // The two high rails' own images are not counted with the floor's (`no warning post is drawn` above reads the same).
  expect(seen.rails).toMatchObject({ tiles: 12, brokenEnds: 2, buffers: 0, posts: 0 });
  expect(errors).toEqual([]);
});

test("GDD-BOS-04 3-4 phase 3's first charge breaks the wheel stop ahead of her, shaking the shed 2 px", async ({ page }) => {
  test.setTimeout(90_000);
  await arena(page);
  const into = await page.evaluate(intoPhase3);
  // She slammed at the left stop (x 80) and was hit there, so phase 3 starts at x 80 facing right (towards the farther stop, 448). On the step it starts
  // her firebox door is open (her hurt frames are shut): her hurt's last step (age 59: floor(59 / 4) is even, white) is the white hurt frame with one lamp, the first of phase 3 her red telegraph's
  // frame with one lamp. Her two brake shoes are at the floor's top less 4 px, drawn with their bottom there: 220, under her rear and front wheels
  // (15 and 40 px in from her box's left, 48: x 63 and 88).
  expect(into.hit.run).toMatchObject({ x: 80, mode: 'hurt', age: 0, hits: 2 });
  expect(into.last.run).toMatchObject({ x: 80, mode: 'hurt', age: 59, hits: 2 });
  expect([into.last.look, into.last.lamps]).toEqual(['hurtWhite1', 1]);
  expect(into.last.shoes).toEqual([]);
  expect(into.first.run).toMatchObject({ x: 80, mode: 'telegraph', age: 0, hits: 2, dir: 1 });
  expect([into.first.look, into.first.lamps, into.first.left]).toEqual(['spinRed1_0', 1, false]);
  expect(into.first.shoes).toEqual([{ x: 63, y1: 220, look: 'shoe' }, { x: 88, y1: 220, look: 'shoe' }]);
  expect(into.first.stops).toEqual(['stop', 'stop']);
  expect(into.first.shake).toBeNull();
  // They fall in 6 steps: 222 at age 3 and on the floor from age 6, still there in the charge.
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    const go = () => {
      d.teleport(240, 40);
      d.step(1);
    };
    const shoes = () => d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'shoe').map((p) => p.y1);
    const out: { age: number; shoes: number[] }[] = [];
    for (let i = 1; i <= 6; i++) {
      go();
      out.push({ age: d.catorce()!.age, shoes: shoes() });
    }
    const falling = out;
    // On to her charge's age 128: her box ends at 432, sharing only the stop's left edge, so the right stop still stands.
    for (let n = 0; n < 400 && !(d.catorce()!.mode === 'charge' && d.catorce()!.age === 128); n++) go();
    if (!(d.catorce()!.mode === 'charge' && d.catorce()!.age === 128)) throw new Error('her charge never reached age 128');
    const before = { run: d.catorce()!, stops: d.catorceFxDrawn()!.stops.map((s) => s.look), shake: d.shake(), shoes: shoes() };
    // Age 129: x 402.5, her box to 434.5: the right stop breaks, and the shed shakes 2 px from this step (down, so the camera scrolls up).
    go();
    const fx = d.catorceFxDrawn()!;
    const at = { run: d.catorce()!, stops: fx.stops.map((s) => s.look), shake: d.shake(), scroll: d.cameraScrollY() };
    // The shake through its 10 steps.
    const shakes = [{ offset: at.shake!.offset, scroll: at.scroll }];
    for (let i = 0; i < 10; i++) {
      go();
      const s = d.shake();
      shakes.push({ offset: s === null ? 0 : s.offset, scroll: d.cameraScrollY(), age: s?.age } as { offset: number; scroll: number });
    }
    const after = { shake: d.shake(), stops: d.catorceFxDrawn()!.stops.map((s) => s.look) };
    // On to her slam at the right wall and the charge back: the left stop breaks when her box's left edge is 46.
    let n = 0;
    while (n < 400 && d.catorceFxDrawn()!.stops[0]!.look === 'stop') {
      go();
      n++;
    }
    const left = { n, run: d.catorce()!, stops: d.catorceFxDrawn()!.stops.map((s) => s.look), shake: d.shake(), scroll: d.cameraScrollY() };
    return { falling, before, at, shakes, after, left };
  });
  expect(seen.falling).toEqual([
    { age: 1, shoes: [220 + 4 / 6, 220 + 4 / 6] },
    { age: 2, shoes: [221 + 1 / 3, 221 + 1 / 3] },
    { age: 3, shoes: [222, 222] },
    { age: 4, shoes: [222 + 2 / 3, 222 + 2 / 3] },
    { age: 5, shoes: [223 + 1 / 3, 223 + 1 / 3] },
    { age: 6, shoes: [224, 224] },
  ]);
  expect(seen.before.run).toMatchObject({ mode: 'charge', age: 128, hits: 2, dir: 1 });
  expect(seen.before.run.x).toBeCloseTo(400, 6);
  expect(seen.before.stops).toEqual(['stop', 'stop']);
  expect(seen.before.shake).toBeNull();
  expect(seen.before.shoes).toEqual([224, 224]);
  expect(seen.at.run).toMatchObject({ mode: 'charge', age: 129 });
  expect(seen.at.run.x).toBeCloseTo(402.5, 6);
  expect(seen.at.stops).toEqual(['stop', 'stopBroken']);
  expect(seen.at.shake).toEqual({ px: 2, age: 0, dying: false, size: 2, offset: 2 });
  expect(seen.at.scroll).toBe(-2);
  // 2 px, the size it holds, down for 2 steps then up for 2 and so on (age 0 to 9), gone after its 10 steps; the camera scrolls the other way.
  expect(seen.shakes.map((s) => s.offset)).toEqual([2, 2, -2, -2, 2, 2, -2, -2, 2, 2, 0]);
  expect(seen.shakes.map((s) => s.scroll + 0)).toEqual([-2, -2, 2, 2, -2, -2, 2, 2, -2, -2, 0]);
  expect(seen.after).toEqual({ shake: null, stops: ['stop', 'stopBroken'] });
  // Her charge back from 448 at age 148 (x 78, her box's left edge 46, against the stop's 40 to 48; at 147 it was 48.5, which only touches): its own 2 px shake.
  expect(seen.left.run).toMatchObject({ mode: 'charge', age: 148, dir: -1 });
  expect(seen.left.run.x).toBeCloseTo(78, 6);
  expect(seen.left.stops).toEqual(['stopBroken', 'stopBroken']);
  expect(seen.left.shake).toEqual({ px: 2, age: 0, dying: false, size: 2, offset: 2 });
  expect(seen.left.scroll).toBe(-2);
  // Then her next slam at the left wall (x 32, her box 0 to 64) with a stop broken: eight motes of dust from the tie beam's underside (y 45) down by their own px, spread along her box.
  const slam = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let n = 0;
    const motes = () => d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'mote');
    while (n < 400 && motes().length === 0) {
      d.teleport(240, 40);
      d.step(1);
      n++;
    }
    // The floor dust of the same slam stands on its bottom (the left puff is past the wall and never born): at her right, 32 + 38 = 70, y 224.
    const dust = d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'dust').map((p) => ({ x: p.x, y: p.y, y1: p.y1 }));
    return { n, run: d.catorce()!, dust, motes: motes().map((p) => ({ x: p.x, y: p.y, y1: p.y1, look: p.look })) };
  });
  expect(slam.run).toMatchObject({ x: 32, hits: 2 });
  expect(slam.dust).toEqual([{ x: 70, y: 224, y1: 224 }]);
  expect(slam.motes.map((m) => m.x)).toEqual([4, 12, 20, 28, 36, 44, 52, 60]);
  // Each from y 45 plus its own px (0, 6, 2, 9, 4, 1, 7, 3), so they hang in no line; y1 is 1 px lower (the mote's origin is its middle).
  for (const [i, m] of slam.motes.entries()) expect(m, `mote at ${m.x}`).toMatchObject({ y: 45 + [0, 6, 2, 9, 4, 1, 7, 3][i]!, y1: 46 + [0, 6, 2, 9, 4, 1, 7, 3][i]!, look: 'mote0' });
});

test('GDD-BOS-04 3-4 the broken stops stay broken after a lost life in phase 3, and the shoes are gone', async ({ page }) => {
  test.setTimeout(90_000);
  await arena(page);
  await page.evaluate(intoPhase3);
  // Both stops broken, as the test above gets there (the right one at her charge's age 129 and the left on her way back), her shoes on the floor.
  const broken = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let n = 0;
    while (n < 600 && d.catorceFxDrawn()!.stops.some((s) => s.look === 'stop')) {
      d.teleport(240, 40);
      d.step(1);
      n++;
    }
    const fx = d.catorceFxDrawn()!;
    return { n, stops: fx.stops.map((s) => s.look), shoes: fx.particles.filter((p) => p.kind === 'shoe').map((p) => p.y1) };
  });
  expect(broken.stops).toEqual(['stopBroken', 'stopBroken']);
  expect(broken.shoes).toEqual([224, 224]);
  // Poncho in her lane at x 300 on the floor (as the lost-life test above): she takes a life from him on her way back from the left wall.
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.teleport(300, 224);
    let n = 0;
    while (n < 600 && d.phase() !== 'respawning') {
      d.step(1);
      n++;
    }
    const read = () => {
      const fx = d.catorceFxDrawn()!;
      return { phase: d.phase(), stops: fx.stops.map((s) => s.look), shoes: fx.particles.filter((p) => p.kind === 'shoe').length, particles: fx.particles.length, shake: d.shake() };
    };
    const lost = { n, ...read(), hits: d.catorce()!.hits };
    // Through the respawn and the restart: no shake on any step.
    const shakes: unknown[] = [];
    for (let i = 0; i < 100 && d.phase() !== 'playing'; i++) {
      d.step(1);
      shakes.push(d.shake());
    }
    const back = { ...read(), run: d.catorce()!, shakes };
    const more: unknown[] = [];
    for (let i = 0; i < 40; i++) {
      d.step(1);
      more.push(d.shake());
    }
    return { lost, back, more, after: read() };
  });
  expect(seen.lost.n).toBeLessThan(600);
  // The step that takes the life: the effects are cleared (the shoes with them), the stops are drawn as they were.
  expect(seen.lost).toMatchObject({ phase: 'respawning', stops: ['stopBroken', 'stopBroken'], shoes: 0, particles: 0, shake: null, hits: 2 });
  // Back: phase 3 restarts at the right wall (x 448, her box over the right stop), both stops still broken, no shoe dropped again, and no shake ran: the
  // right stop broke already, and the left one's stays.
  expect(seen.back).toMatchObject({ phase: 'playing', stops: ['stopBroken', 'stopBroken'], shoes: 0 });
  expect(seen.back.run).toMatchObject({ x: 448, mode: 'telegraph', age: 0, hits: 2, dir: -1 });
  expect(seen.back.shakes.every((s) => s === null)).toBe(true);
  expect(seen.more.every((s) => s === null)).toBe(true);
  expect(seen.after).toMatchObject({ stops: ['stopBroken', 'stopBroken'], shoes: 0, shake: null });
  // Her phase set back to the first draws both whole at once; set to the third, the right one broken at once (her box at 416 to 480 covers 432 to 440),
  // the left one whole, and no shake.
  const set = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.step(0);
    const first = d.catorceFxDrawn()!.stops.map((s) => s.look);
    d.setCatorce(2);
    d.step(0);
    return { first, third: d.catorceFxDrawn()!.stops.map((s) => s.look), shake: d.shake() };
  });
  expect(set).toEqual({ first: ['stop', 'stop'], third: ['stop', 'stopBroken'], shake: null });
});

test('GDD-BOS-04 3-4 the home tile her slam starts trickles grit through its warning', async ({ page }) => {
  await arena(page);
  // Phase 2 (as the home tile test above): her slam at the left stop on step 205 starts column 14's warning (x 224, its underside y 176). Poncho on the
  // other tile (x 248). One reading after every step from the step before the slam: the grains drawn, each one's x and its bottom (`y1`).
  const read = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(1);
    d.teleport(248, 160);
    let before = 0;
    while (before < 400 && d.catorce()!.home[0] !== 'warning') {
      d.step(1);
      before++;
    }
    const grit = () => d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'grit').map((p) => ({ x: p.x, y1: p.y1 }));
    const reads = Array.from({ length: 40 }, () => {
      const row = { phase: d.homeDrawn()[0]!.phase, steps: d.homeDrawn()[0]!.steps, grit: grit() };
      d.step(1);
      return row;
    });
    return { before, reads };
  });
  expect(read.before).toBeLessThan(400);
  const warning = read.reads.filter((r) => r.phase === 'warning');
  expect(warning).toHaveLength(30);
  // A grain at the tile's underside on the slam's step (warning step 30) and on every 6th step of it after (24, 18, 12 and 6, the step indexes 6, 12, 18 and
  // 24 of the 30): at 3, 7, 11 and 14 px from the tile's left in turn (x 227, 231, 235, 238, then 227 again), falling 2 px a step from the underside (y 176)
  // to the floor (224), which takes 24 steps. So 1 grain for steps 0 to 5, 2 for 6 to 11, 3 for 12 to 17, 4 for 18 to 23 (the first lands at 24 as the fifth is born), 4 after.
  expect(warning.map((r) => r.steps)).toEqual(Array.from({ length: 30 }, (_, i) => 30 - i));
  expect(warning.map((r) => r.grit.length)).toEqual([...Array(6).fill(1), ...Array(6).fill(2), ...Array(6).fill(3), ...Array(12).fill(4)]);
  // Each grain stands on its bottom (an origin of 0.5 would put it 1 px lower): its bottom at 176 on its step and 2 px lower each step after.
  expect(warning[0]!.grit).toEqual([{ x: 227, y1: 176 }]);
  expect(warning[1]!.grit).toEqual([{ x: 227, y1: 178 }]);
  expect(warning[6]!.grit).toEqual([{ x: 227, y1: 188 }, { x: 231, y1: 176 }]);
  expect(warning[24]!.grit.map((g) => g.x)).toEqual([231, 235, 238, 227]);
  // Under the tile's width (x 224 to 240), from its underside down to the floor, on every step of its warning.
  for (const r of warning) for (const g of r.grit) expect(g.x >= 224 && g.x <= 240 && g.y1 >= 176 && g.y1 < 224, `${r.steps}: ${JSON.stringify(g)}`).toBe(true);
  // None while the tile is idle: the step before the slam.
  const idle = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(1);
    d.teleport(248, 160);
    d.step(100);
    return { home: d.catorce()!.home, grit: d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'grit').length };
  });
  expect(idle).toEqual({ home: ['idle', 'idle'], grit: 0 });
});

// GDD-BOS-04, GDD-AUD-02: La Catorce's cycle sounds (phase D4a, the main session's readings, Proposed), through the audio system: what `sfx()` logs and `sfxPlayed()` hands to it, and the
// armour's loop, read back from Phaser's sound object (`sfxLoops()`). Each test reads what it asserts in one task (L-042, L-073): the steps are debug steps, and the
// playing and stopping of the loop, which is per frame, is read a frame after what it follows. The default Effects volume (Master 10 times Effects 10) is 1, as `e2e/sfx.spec.ts` has it.

test("GDD-BOS-04 3-4 her telegraph whistles at her phase's pitch and her stop squeals, through the audio system", async ({ page }) => {
  test.setTimeout(90_000);
  await arena(page);
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    // The level's first step ran in real frames before the pause: her telegraph she starts the level in.
    const opening = { log: d.sfx().slice(0, 2), played: d.sfxPlayed().slice(0, 2) };
    d.setCatorce(0);
    d.pause(true);
    /** `n` debug steps, and what was handed to the audio system on them. */
    const go = (n: number) => {
      const from = d.sfx().length;
      d.step(n);
      return { log: d.sfx().slice(from), played: d.sfxPlayed().slice(from) };
    };
    // Her phase 1 from its start: the slam is step 270, her rest's 180 steps end in the telegraph on step 450; the second slam at the left stop is step 1170.
    go(269);
    const slam = { ...go(1), run: d.catorce()! };
    const rest = go(179);
    const whistle = { ...go(1), run: d.catorce()! };
    go(1170 - 450 - 1);
    const second = { ...go(1), run: d.catorce()! };
    // The left cart set rolling hits her 55 steps later (her hurt, 60 steps), and her phase 2 telegraph is on step 60 of her hurt: the whistle a whole tone higher.
    d.setCart(0, 'rolling', 16);
    go(55);
    const hit = d.catorce()!;
    go(59);
    const phase2 = { ...go(1), run: d.catorce()! };
    return { opening, slam, rest, whistle, second, hit, phase2 };
  });
  // The telegraph she starts the level in whistles on the level's first step, at semitones 0 (rate 1), with la purga's hiss, at the Effects volume.
  expect(seen.opening.log).toEqual(['whistle:0', 'purga']);
  expect(seen.opening.played).toEqual([{ key: 'sfx-whistle', rate: 1, volume: 1 }, { key: 'sfx-purga', rate: 1, volume: 1 }]);
  // Her first phase-1 slam: the brake's squeal and nothing else on that step.
  expect(seen.slam.run).toMatchObject({ mode: 'rest', age: 0, hits: 0, x: 80 });
  expect(seen.slam.log).toEqual(['brake']);
  expect(seen.slam.played).toEqual([{ key: 'sfx-brake', rate: 1, volume: 1 }]);
  // Her rest idles with each smoke ring (ages 30, 60, 90, 120 and 150 of its 180 steps: the 179 steps after the slam's step), then her telegraph's whistle at semitones 0.
  expect(seen.rest.log).toEqual(Array(5).fill('idle'));
  expect(seen.whistle.run).toMatchObject({ mode: 'telegraph', age: 0, hits: 0 });
  expect(seen.whistle.log).toEqual(['whistle:0', 'purga']);
  expect(seen.whistle.played).toEqual([{ key: 'sfx-whistle', rate: 1, volume: 1 }, { key: 'sfx-purga', rate: 1, volume: 1 }]);
  expect(seen.second.run).toMatchObject({ mode: 'rest', age: 0, hits: 0, x: 80 });
  expect(seen.second.log).toEqual(['brake']);
  // Her phase 2: the whistle a whole tone higher (2 ** (2 / 12), 1.122462), la purga's hiss at its own pitch.
  expect(seen.hit).toMatchObject({ hits: 1, mode: 'hurt' });
  expect(seen.phase2.run).toMatchObject({ mode: 'telegraph', age: 0, hits: 1 });
  expect(seen.phase2.log).toEqual(['whistle:2', 'purga']);
  expect(seen.phase2.played.map((p) => [p.key, p.volume])).toEqual([['sfx-whistle', 1], ['sfx-purga', 1]]);
  expect(seen.phase2.played[0]!.rate).toBeCloseTo(2 ** (2 / 12), 10);
  expect(seen.phase2.played[1]!.rate).toBe(1);
});

test('GDD-BOS-04 3-4 her charge chuffs as many times as it puffs', async ({ page }) => {
  await arena(page);
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    let chuffs = 0;
    let puffs = 0;
    const same: boolean[] = [];
    let n = 0;
    let prev = d.catorce()!.mode;
    // Her telegraph's 30 steps and her charge's 240 to the slam at the left stop; a chuff in the log and a puff born (age 0: at the top of her stack, y 192, a step's rise
    // above it after) are read together on each step.
    for (; n < 400; n++) {
      const from = d.sfx().length;
      d.step(1);
      const chuff = d.sfx().slice(from).filter((s) => s === 'chuff').length;
      const born = d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'puff' && Math.abs(p.y - 192) < 1e-6).length;
      chuffs += chuff;
      puffs += born;
      same.push(chuff === born);
      const mode = d.catorce()!.mode;
      if (prev === 'charge' && mode === 'rest') break;
      prev = mode;
    }
    return { n, chuffs, puffs, same: same.every(Boolean) };
  });
  // The slam is step 270; a chuff on each turn of her wheels (every 25.13 px at 80 px/s): 12 in the 240 steps of charge (the 13th turn is at 76.1 px past the 320 px run).
  expect(seen.n).toBe(269);
  expect(seen.puffs).toBe(12);
  expect(seen.chuffs).toBe(12);
  expect(seen.same).toBe(true);
});

// GDD-BOS-04, GDD-AUD-02: La Catorce's hits' and defeat's sounds (phase D4b, the main session's readings, Proposed, but for when her defeat's play: the user's, 2026-12-04), through the
// audio system, read as the cycle's are: what `sfx()` logs and `sfxPlayed()` hands to it (rate 1 and the default Effects volume, 1: Master 10 times Effects 10, as `e2e/sfx.spec.ts`). The steps
// are debug steps (no hit-stop) read one at a time in one task (L-042, L-073); the hit-stop is the game's own loop, read a frame at a time and asserted only where a frame is in it.

test('GDD-BOS-04 3-4 a scoring cart crashes, through the audio system', async ({ page }) => {
  test.setTimeout(90_000);
  await arena(page);
  // By debug steps: her phase 1 afresh, her second slam at the left stop on step 1170 (she is unarmoured, resting there), the left cart set rolling at m 16: it breaks on her roof
  // 55 steps later, on the first hit. The hit's step logs the crash and nothing else, the burst's step (the next one) and the rest of her hurt time none.
  const stepped = await page.evaluate((n) => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.step(n);
    d.setCart(0, 'rolling', 16);
    const read = () => {
      const from = d.sfx().length;
      const playedFrom = d.sfxPlayed().length;
      d.step(1);
      return { log: d.sfx().slice(from), played: d.sfxPlayed().slice(playedFrom) };
    };
    let hit = read();
    let steps = 1;
    while (steps < 100 && d.catorce()!.hits < 1) {
      hit = read();
      steps++;
    }
    const after = Array.from({ length: 59 }, read);
    return { steps, hit, hurt: d.catorce()!, after };
  }, SECOND_LEFT_SLAM);
  expect(stepped.steps).toBe(55);
  expect(stepped.hit.log).toEqual(['crash']);
  expect(stepped.hit.played).toEqual([{ key: 'sfx-crash', rate: 1, volume: 1 }]);
  expect(stepped.hurt).toMatchObject({ hits: 1, mode: 'hurt', age: 59 });
  expect(stepped.after.flatMap((r) => r.log), 'the burst and the rest of her hurt time').toEqual([]);
  // Through the game's own loop (L-021): the hit holds 4 ticks (HIT_STOP.hurtSteps) and plays its crash once, not again in the hold, on the burst's step or after, to the end of her hurt time.
  type Frame = { hits: number; mode: string; left: number; crashes: number };
  const frames = await page.evaluate(
    (n) =>
      new Promise<{ frames: Frame[]; played: { key: string; rate: number; volume: number }[] }>((resolve) => {
        const d = window.__PONCHO__!;
        d.pause(true);
        d.setCatorce(0);
        d.step(n);
        d.setCart(0, 'rolling', 16);
        const from = d.sfx().length;
        const playedFrom = d.sfxPlayed().length;
        const out: Frame[] = [];
        const tick = () => {
          const c = d.catorce()!;
          out.push({ hits: c.hits, mode: c.mode, left: d.hitStop().left, crashes: d.sfx().slice(from).filter((s) => s === 'crash').length });
          if ((c.hits > 0 && c.mode !== 'hurt') || out.length > 600) {
            d.pause(true);
            resolve({ frames: out, played: d.sfxPlayed().slice(playedFrom).filter((p) => p.key === 'sfx-crash') });
          } else requestAnimationFrame(tick);
        };
        d.pause(false);
        requestAnimationFrame(tick);
      }),
    SECOND_LEFT_SLAM,
  );
  expect(frames.frames.filter((f) => f.hits === 0).every((f) => f.crashes === 0), 'none before the hit').toBe(true);
  expect(frames.frames.filter((f) => f.hits === 1).length).toBeGreaterThan(0);
  for (const f of frames.frames.filter((g) => g.hits === 1)) expect(f.crashes, `left ${f.left}`).toBe(1);
  expect(frames.played).toEqual([{ key: 'sfx-crash', rate: 1, volume: 1 }]);
});

test('GDD-BOS-04 3-4 a cart that does not count clangs, through the audio system', async ({ page }) => {
  test.setTimeout(90_000);
  await arena(page);
  // Armoured: phase 1 afresh, 205 steps (her slam is step 270), the left cart set rolling, and it breaks on her roof 55 steps later. The step it breaks logs the clang and nothing else
  // (no hit, no crash); the halves' fall (5 steps) and the steps after it log no clang.
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    const run = (n: number) => {
      const from = d.sfx().length;
      const playedFrom = d.sfxPlayed().length;
      d.step(n);
      return { log: d.sfx().slice(from), played: d.sfxPlayed().slice(playedFrom) };
    };
    d.setCatorce(0);
    d.step(205);
    d.setCart(0, 'rolling', 16);
    let broke = run(1);
    let n = 1;
    const before: string[] = [];
    while (n < 100 && d.carts()[0]!.phase !== 'gone') {
      before.push(...broke.log);
      broke = run(1);
      n++;
    }
    const armoured = { n, broke, before, run: d.catorce()! };
    const next = run(10);
    // Hurt: the first hit, the cart set again one step after it, and it breaks on her 55 steps later, in her hurt time.
    d.setCatorce(0);
    d.step(270 - 54);
    d.setCart(0, 'rolling', 16);
    let m = 0;
    let hit = run(1);
    while (m < 100 && d.catorce()!.hits < 1) {
      hit = run(1);
      m++;
    }
    run(1);
    d.setCart(0, 'rolling', 16);
    let hurt = run(1);
    let k = 1;
    const between: string[] = [];
    while (k < 100 && d.carts()[0]!.phase !== 'gone') {
      between.push(...hurt.log);
      hurt = run(1);
      k++;
    }
    return { armoured, next, hit, hurt: { k, hurt, between, run: d.catorce()! } };
  });
  expect(seen.armoured.n).toBe(55);
  expect(seen.armoured.run).toMatchObject({ hits: 0, armoured: true });
  expect(seen.armoured.broke.log).toEqual(['clang']);
  expect(seen.armoured.broke.played).toEqual([{ key: 'sfx-clang', rate: 1, volume: 1 }]);
  expect(seen.armoured.before, 'no crash or clang before it breaks').not.toContain('clang');
  expect(seen.armoured.before).not.toContain('crash');
  expect(seen.next.log, 'the halves falling and the steps after it').not.toContain('clang');
  expect(seen.next.log).not.toContain('crash');
  // The first hit scores (a crash, as above), and the cart that breaks on her in her hurt time clangs on its step with no second crash.
  expect(seen.hit.log).toEqual(['crash']);
  expect(seen.hurt.run).toMatchObject({ hits: 1, mode: 'hurt' });
  expect(seen.hurt.k).toBe(55);
  expect(seen.hurt.hurt.log).toEqual(['clang']);
  expect(seen.hurt.hurt.played).toEqual([{ key: 'sfx-clang', rate: 1, volume: 1 }]);
  expect(seen.hurt.between).not.toContain('crash');
  expect(seen.hurt.between).not.toContain('clang');
});

test('GDD-BOS-04 3-4 a cart that misses her splinters, through the audio system', async ({ page }) => {
  await arena(page);
  // Her phase 1 afresh: she telegraphs at the right stop and charges left (x 360 on step 60), and the left cart set rolling at once leaves its broken end on step 32 and breaks on the floor
  // 28 steps later, far from her. The step it breaks logs the splinter and nothing else; no clang, no crash on any step.
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.setCart(0, 'rolling', 16);
    const from = d.sfx().length;
    const playedFrom = d.sfxPlayed().length;
    let broke: string[] = [];
    let n = 0;
    while (n < 100 && d.carts()[0]!.phase !== 'gone') {
      const at = d.sfx().length;
      d.step(1);
      broke = d.sfx().slice(at);
      n++;
    }
    return { n, broke, log: d.sfx().slice(from), run: d.catorce()!, played: d.sfxPlayed().slice(playedFrom).filter((p) => p.key === 'sfx-splinter') };
  });
  expect(seen.n).toBe(60);
  expect(seen.run).toMatchObject({ hits: 0, mode: 'charge' });
  expect(seen.run.x).toBeCloseTo(360, 6);
  expect(seen.broke).toEqual(['splinter']);
  expect(seen.log.filter((s) => s === 'splinter')).toHaveLength(1);
  expect(seen.log).not.toContain('clang');
  expect(seen.log).not.toContain('crash');
  expect(seen.played).toEqual([{ key: 'sfx-splinter', rate: 1, volume: 1 }]);
});

test('GDD-BOS-04 3-4 her defeat whistles, sighs and rings, through the audio system', async ({ page }) => {
  await arena(page);
  // By debug steps from the hit (no hold), her ages 0 to 59: at each the sounds the step logged, the plate's place and the shake, read in one task (L-042). Phase 3 from its start, the left
  // cart sent so that it breaks on her one step after her slam at the left wall (step 197): her third hit, as the defeat's tests above.
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(2);
    d.step(143);
    d.setCart(0, 'rolling', 16);
    const read = () => {
      const from = d.sfx().length;
      const playedFrom = d.sfxPlayed().length;
      d.step(1);
      return { log: d.sfx().slice(from), played: d.sfxPlayed().slice(playedFrom), run: d.catorce()!, plate: d.catorcePlateDrawn(), shake: d.shake() };
    };
    let hit = read();
    let n = 1;
    while (n < 100 && d.catorce()!.hits < 3) {
      hit = read();
      n++;
    }
    const ages = [hit, ...Array.from({ length: 59 }, read)];
    return { n, ages };
  });
  expect(seen.n).toBe(55);
  const at = (age: number) => seen.ages[age]!;
  expect(at(0).run).toMatchObject({ hits: 3, mode: 'defeated', age: 0 });
  // The hit's step: the crash only. The hit-stop is 12 ticks of the loop (read below); the first step after it, her age 1, whistles and sighs, at rate 1 and the Effects volume.
  expect(at(0).log).toEqual(['crash']);
  expect(at(1).run.age).toBe(1);
  expect(at(1).log).toEqual(['whistleFall', 'sigh']);
  expect(at(1).played).toEqual([{ key: 'sfx-whistleFall', rate: 1, volume: 1 }, { key: 'sfx-sigh', rate: 1, volume: 1 }]);
  // The bell: on the step her plate first touches the floor (age 14, at x 20.25 on the floor, 224), the step the 3 px shake starts (age 0 of it), and no other step.
  expect(at(13).plate!.y).toBeLessThan(224);
  expect([at(14).plate!.x, at(14).plate!.y]).toEqual([20.25, 224]);
  expect(at(14).shake).toMatchObject({ px: 3, age: 0 });
  expect(at(14).log).toEqual(['bell']);
  expect(at(14).played).toEqual([{ key: 'sfx-bell', rate: 1, volume: 1 }]);
  expect(at(13).shake?.px === 3).toBe(false);
  for (let age = 2; age < 60; age++) if (age !== 14) expect(at(age).log, `age ${age}`).toEqual([]);
  // Once each over her defeat.
  const all = seen.ages.flatMap((a) => a.log);
  expect(all).toEqual(['crash', 'whistleFall', 'sigh', 'bell']);
});

test("GDD-BOS-04 3-4 her defeat's whistle and sigh wait for the end of the hit-stop", async ({ page }) => {
  test.setTimeout(90_000);
  await arena(page);
  // Phase 3 from its start, the cart sent as above, then the game's own loop: the hit holds 12 ticks (HIT_STOP.defeatSteps) in which no step runs. Read a frame at a time (L-042): on every
  // frame in the hold the crash is played and neither the falling whistle nor the sigh, and the first frame that has them has seen all 12 held ticks and her step after them.
  await api(page, () => {
    window.__PONCHO__!.setCatorce(2);
    window.__PONCHO__!.step(143);
    window.__PONCHO__!.setCart(0, 'rolling', 16);
  });
  type Frame = { hits: number; age: number; left: number; held: number; log: string[] };
  const read = await page.evaluate(
    () =>
      new Promise<{ staged: number; frames: Frame[] }>((resolve) => {
        const d = window.__PONCHO__!;
        const from = d.sfx().length;
        const staged = d.hitStop().held;
        const out: Frame[] = [];
        const tick = () => {
          const c = d.catorce()!;
          out.push({ hits: c.hits, age: c.age, left: d.hitStop().left, held: d.hitStop().held, log: d.sfx().slice(from) });
          // To her plate's first touch (age 14, the bell), read to the end of it whatever the frames' pace (L-042).
          if ((c.hits === 3 && c.age > 14) || out.length > 600) {
            d.pause(true);
            resolve({ staged, frames: out });
          } else requestAnimationFrame(tick);
        };
        d.pause(false);
        requestAnimationFrame(tick);
      }),
  );
  const count = (f: Frame, name: string) => f.log.filter((s) => s === name).length;
  const defeated = read.frames.filter((f) => f.hits === 3);
  expect(defeated.length).toBeGreaterThan(0);
  // Every frame in the hold (a slow frame may run past it whole, so none is required): the crash is in the log once, the defeat's two and the bell are not.
  for (const f of defeated.filter((g) => g.left > 0)) expect([count(f, 'crash'), count(f, 'whistleFall'), count(f, 'sigh'), count(f, 'bell')], `held ${f.held - read.staged}`).toEqual([1, 0, 0, 0]);
  // The first frame with the falling whistle: after all 12 held ticks, the sigh with it, her age 1 or more.
  const first = defeated.find((f) => count(f, 'whistleFall') > 0)!;
  expect(first).toBeDefined();
  expect(first.held - read.staged).toBe(12);
  expect(first.left).toBe(0);
  expect(first.age).toBeGreaterThanOrEqual(1);
  expect(count(first, 'sigh')).toBe(1);
  // And once each at the end of the read: the crash, the falling whistle, the sigh and the bell (her age passed 14).
  const last = defeated.at(-1)!;
  expect(last.age).toBeGreaterThan(14);
  expect([count(last, 'crash'), count(last, 'whistleFall'), count(last, 'sigh'), count(last, 'bell')]).toEqual([1, 1, 1, 1]);
});

/** One animation frame of the page, as the loop's per-frame work needs. */
const frames = (page: Page, n = 2) =>
  page.evaluate(async (count) => {
    for (let i = 0; i < count; i++) await new Promise<void>((r) => requestAnimationFrame(() => r()));
  }, n);
/** A key tap in one task (L-006): down and up inside one frame. */
const tapKey = (page: Page, code: string, keyCode: number) =>
  page.evaluate(
    ({ code: c, keyCode: k }) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: c, keyCode: k, bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: c, keyCode: k, bubbles: true }));
    },
    { code, keyCode },
  );
const loops = (page: Page) => page.evaluate(() => window.__PONCHO__!.sfxLoops());

test("GDD-BOS-04 3-4 her armour's hiss loops while it lasts and stops when the game is paused or she slams", async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  test.setTimeout(90_000);
  await arena(page);
  // Her phase 1 from its start, one step in, the game held by the debug pause (which is no player's pause): she is armoured, so the loop plays, looping, at the Effects volume,
  // and goes on playing from one start through every frame after (a start of a sound that plays starts it again from its beginning).
  await page.evaluate(() => {
    window.__PONCHO__!.setCatorce(0);
    window.__PONCHO__!.step(1);
  });
  await frames(page);
  const first = (await loops(page))[0]!;
  expect(first).toMatchObject({ key: 'sfx-armour', playing: true, loop: true, volume: 1 });
  expect(first.starts).toBeGreaterThanOrEqual(1);
  await frames(page, 5);
  expect(await loops(page)).toEqual([first]);
  // The player's pause: it stops on the next frames; resumed, it plays again, started once.
  await tapKey(page, 'Escape', 27);
  await page.waitForFunction(() => window.__PONCHO__!.playerPause().paused);
  await frames(page);
  expect(await loops(page)).toEqual([{ ...first, playing: false }]);
  // The settings screen, opened from the pause (still paused): the Effects volume one down, and the loop's volume is 0.9 at once, while it is not playing.
  for (const [code, keyCode] of [['ArrowDown', 40], ['Enter', 13]] as const) await tapKey(page, code, keyCode);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await tapKey(page, 'ArrowDown', 40);
  await tapKey(page, 'ArrowLeft', 37);
  await page.waitForFunction(() => window.__PONCHO__!.settings().effects === 9);
  await frames(page);
  expect(await loops(page)).toEqual([{ ...first, playing: false, volume: expect.closeTo(0.9, 10) }]);
  // Back out of the settings and the pause: it plays again, at the new volume, started once more.
  await tapKey(page, 'Escape', 27);
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown);
  await tapKey(page, 'Escape', 27);
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  await frames(page, 5);
  expect(await loops(page)).toEqual([{ ...first, volume: expect.closeTo(0.9, 10), starts: first.starts + 1 }]);
  // Her first slam (step 270: her armour ends): it stops, and plays again once a phase starts and she is armoured again.
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.step(270);
  });
  await frames(page);
  const slammed = await page.evaluate(() => ({ run: window.__PONCHO__!.catorce()!, loops: window.__PONCHO__!.sfxLoops() }));
  expect(slammed.run).toMatchObject({ mode: 'rest', age: 0, armoured: false });
  expect(slammed.loops[0]).toMatchObject({ playing: false, starts: first.starts + 1 });
  await page.evaluate(() => window.__PONCHO__!.setCatorce(1));
  await frames(page, 5);
  expect((await loops(page))[0]).toMatchObject({ playing: true, starts: first.starts + 2 });
});

test("GDD-BOS-04 3-4 her armour's hiss stops when the game quits to the title, and when the level is replaced", async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  test.setTimeout(90_000);
  await arena(page);
  await page.evaluate(() => {
    window.__PONCHO__!.setCatorce(0);
    window.__PONCHO__!.step(1);
  });
  await frames(page);
  expect((await loops(page))[0]!.playing).toBe(true);
  // Quit to the title from the pause menu (Escape, Down, Down, Enter), as `GDD-BOS-04 3-4 quitting to the title clears her effects`: the address names 3-4, so "Start" plays it
  // again and the scene is kept with the title over a fresh run, her armour on and the level not in play: no loop plays.
  await tapKey(page, 'Escape', 27);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  for (const [code, keyCode] of [['ArrowDown', 40], ['ArrowDown', 40], ['Enter', 13]] as const) await tapKey(page, code, keyCode);
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().shown);
  await frames(page);
  const title = await page.evaluate(() => ({ run: window.__PONCHO__!.catorce()!, phase: window.__PONCHO__!.phase(), loops: window.__PONCHO__!.sfxLoops() }));
  expect(title.run).toMatchObject({ armoured: true, hits: 0 });
  expect(title.phase).toBe('playing');
  expect(title.loops).toEqual([expect.objectContaining({ key: 'sfx-armour', playing: false, loop: true, volume: 1 })]);
});

test("GDD-BOS-04 3-4 her armour's hiss does not outlive the scene that a quit replaces", async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  test.setTimeout(90_000);
  await arena(page);
  await page.evaluate(() => {
    window.__PONCHO__!.setCatorce(0);
    window.__PONCHO__!.step(1);
  });
  await frames(page);
  expect((await loops(page))[0]!.playing).toBe(true);
  // "Quit to title" where "Start" no longer plays this level (the address now names the sandbox) takes this scene away and puts a fresh one in its place (`backToTitle`, `replaceWith`).
  // Escape and the picks of the menu come in one frame, so no frame stops the loop before the scene goes (L-109): only its leaving does.
  await page.evaluate(() => {
    history.replaceState(null, '', '/?level=sandbox');
    for (const [code, keyCode] of [['Escape', 27], ['ArrowDown', 40], ['ArrowDown', 40], ['Enter', 13]] as const) {
      window.dispatchEvent(new KeyboardEvent('keydown', { code, keyCode, bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code, keyCode, bubbles: true }));
    }
  });
  await page.waitForFunction(() => window.__PONCHO__!.level() === 'sandbox');
  await frames(page, 5);
  // Only the new scene's own hiss is in the sound manager, and it is not playing: the old one was stopped and removed.
  expect(await loops(page)).toEqual([{ key: 'sfx-armour', playing: false, loop: true, volume: 1, starts: 0 }]);
});

// GDD-BOS-04, "The return" (phase H1b): a cart that left its rail is back 180 steps after, and for the last 30 it is drawn coming down on the hoist's chain (the main session's
// reading, Proposed: `src/ui/hoist.ts`). The cart's box top is 112 - 57 * (1 - age / 30)^2 (112 the top of a cart at rest, 57 from there to the sling's top under the tie beam, y 45),
// its sling (32 x 10) right above it, the chain from the beam down to the sling's top; the cart back, the empty sling goes up in 12 steps from its top at 102 until its bottom is
// at the beam (its top at 35), easing in and out (102 - 67 x s((age + 1) / 12), s(t) = t^2 (3 - 2t), `slingRise`), cut off at the beam as it goes through it (`slingCrop`).
/** One cart, its hoist and its sling particles, read together right after a step (L-033). */
type HoistSeen = { cart: CartRead; hoist: ReturnType<PonchoDebug['hoistDrawn']>[number]; slings: Particle[] };

/**
 * Her phase 1 afresh, the cart of rail `which` rolling 6 steps (its last look is a rolling one, which the hoist must not draw it in), then set gone with its count at 149,
 * and stepped by each entry of `counts` in turn, read after each (and drawn at half and the whole way between that step and the one before). All in one evaluate (L-042).
 */
async function hoisted(page: Page, which: number, counts: number[]): Promise<{ rolling: string | undefined; seen: HoistSeen[]; alpha: HoistSeen[] }> {
  return page.evaluate(
    ({ rail, steps }) => {
      const d = window.__PONCHO__!;
      d.setCatorce(0);
      d.setCart(rail, 'rolling', 16);
      d.step(6);
      const rolling = d.carts()[rail]!.look;
      d.setCart(rail, 'gone', 0, 149);
      const read = () => ({ cart: d.carts()[rail]!, hoist: d.hoistDrawn()[rail]!, slings: d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'sling') });
      const seen: HoistSeen[] = [];
      const alpha: HoistSeen[] = [];
      for (const n of steps) {
        d.step(n);
        seen.push(read());
        // The same step drawn at half and at the whole way between it and the one before (`drawAt`), read right after it.
        d.drawAt(0.5);
        alpha.push(read());
        d.drawAt(1);
        alpha.push(read());
      }
      return { rolling, seen, alpha };
    },
    { rail: which, steps: counts },
  );
}
const close = (v: number | undefined, to: number) => expect(v).toBeCloseTo(to, 2);

test("GDD-BOS-04 catorce: a gone cart comes down on the hoist's chain over its start, slowing, and the empty sling goes back up", async ({ page }) => {
  const errors = await arena(page);
  // Ages 0 (the first step of the count 150), 15, 29, then the step it is back (waiting), the sling's ages 9, 10 and 11 and the step after, when it is gone.
  const { rolling, seen } = await hoisted(page, 0, [1, 15, 14, 1, 9, 1, 1, 1]);
  expect(['rolling0', 'rolling1']).toContain(rolling);
  const [a0, a15, a29, back, up9, up10, up11, gone] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => seen[i]!);
  if (!a0 || !a15 || !a29 || !back || !up9 || !up10 || !up11 || !gone) throw new Error('eight reads expected');
  // Age 0: in its stopped look, its chock not yet under its wheel (user, 2026-12-06: "No chock in the air (Recommended)"), mirrored (rail 0 rolls left), at the tie beam, y 55 to 71 across x 176 to 208; no hook's chain yet (the hook is at the beam); the sling right over it,
  // y 45 to 55, behind the cart's back layer (2.5).
  expect(a0.cart).toMatchObject({ phase: 'gone', hoist: true, x: 176, y: 55, w: 32, h: 16, flip: true, look: 'stopped' });
  expect(a0.hoist.sling).toMatchObject({ x0: 176, x1: 208, y0: 45, y1: 55, depth: 2.45 });
  expect(a0.hoist.sling!.depth).toBeLessThan(a0.cart.layers!.back);
  expect(a0.hoist.chain).toBeNull();
  expect(a0.slings).toEqual([]);
  // Age 15: lifted 57 x 0.25 = 14.25 over its rest (y 97.75), its sling's top at 87.75, the chain 3 px wide from the beam (45) to it.
  close(a15.cart.y, 97.75);
  expect(a15.cart).toMatchObject({ phase: 'gone', hoist: true, x: 176, w: 32, h: 16, flip: true, look: 'stopped' });
  close(a15.hoist.sling!.y0, 87.75);
  close(a15.hoist.sling!.y1, 97.75);
  close(a15.hoist.chain!.x0, 190.5);
  close(a15.hoist.chain!.x1, 193.5);
  close(a15.hoist.chain!.y0, 45);
  close(a15.hoist.chain!.y1, 87.75);
  expect(a15.hoist.chain!.depth).toBe(2.45);
  // Age 29, its last step: 57 / 900 above its rest (it slows as it lands).
  close(a29.cart.y, 112 - 57 / 900);
  expect(a29.cart.hoist).toBe(true);
  // The step it is back: waiting at its start, its box as a cart's (no hoist), the sling off the cart; the empty sling born (age 0) with its top at 102 - 67 x s(1 / 12) =
  // 100.682 and the chain from the beam to it, its crop in whole art px (55.682 x 4 = 222.7 rows, 223 shown: 55.75 px).
  expect(back.cart.phase).toBe('waiting');
  expect(back.cart.hoist).toBeUndefined();
  expect(back.cart.look).toBe('standing'); // its chock under its wheel again, once it is down
  expect(back.cart.y).toBe(120); // its floor box's top, 8 px under its rim's top (112), as for every waiting cart
  expect(back.hoist.sling).toBeNull();
  expect(back.slings).toHaveLength(1);
  expect(back.slings[0]).toMatchObject({ kind: 'sling', look: 'sling', x0: 176, x1: 208, depth: 2.45 });
  close(back.slings[0]!.y0, 100.682);
  close(back.slings[0]!.y1, 110.682);
  close(back.hoist.chain!.y1, 100.682);
  close(back.hoist.chain!.y0, 44.932);
  // The sling's age 9: its hook's top at 39.963, over the beam (45), so no chain; only its rows under the beam show, 4.963 px rounded to whole art px (20 of its 40
  // rows: 5 px), y 44.963 to 49.963. Age 10: its top at 36.318, 1.318 px under the beam (5 rows: 1.25 px), y 45.068 to 46.318.
  expect(up9.slings).toHaveLength(1);
  expect(up9.slings[0]).toMatchObject({ kind: 'sling', x0: 176, x1: 208, depth: 2.45 });
  close(up9.slings[0]!.y0, 44.963);
  close(up9.slings[0]!.y1, 49.963);
  expect(up9.hoist.chain).toBeNull();
  expect(up10.slings).toHaveLength(1);
  close(up10.slings[0]!.y0, 45.068);
  close(up10.slings[0]!.y1, 46.318);
  // Age 11, its last: its bottom at the beam (its top at 35), no row of it under the beam, so it is not drawn; the step after, it is gone.
  expect(up11.slings).toEqual([]);
  expect(up11.hoist).toEqual({ chain: null, sling: null });
  expect(gone.slings).toEqual([]);
  expect(gone.hoist).toEqual({ chain: null, sling: null });
  // The image that drew the cut-off sling (the pool's first, the sling being the only piece then) is whole again for the next piece it draws: her charge's first
  // puffs, 16 px tall, are drawn whole (no sling's crop left on a pooled image; measured: the puffs are the next pieces born).
  const next = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let n = 0;
    while (n < 300 && d.catorceFxDrawn()!.particles.length === 0) {
      d.step(1);
      n++;
    }
    return d.catorceFxDrawn()!.particles.map((p) => ({ kind: p.kind, h: p.y1 - p.y0 }));
  });
  expect(next[0]).toEqual({ kind: 'puff', h: 16 });
  expect(errors).toEqual([]);
});

test("GDD-BOS-04 catorce: rail 1's cart comes down on its own hoist, not mirrored", async ({ page }) => {
  const errors = await arena(page);
  const { rolling, seen } = await hoisted(page, 1, [16]);
  expect(['rolling0', 'rolling1']).toContain(rolling);
  // Age 15 on the right rail (it rolls right, its start at x 272 to 304, middle 288): the cart's x 272, not mirrored, the chain over its middle, x 286.5 to 289.5.
  expect(seen[0]!.cart).toMatchObject({ phase: 'gone', hoist: true, x: 272, w: 32, h: 16, flip: false, look: 'stopped' });
  close(seen[0]!.cart.y, 97.75);
  close(seen[0]!.hoist.chain!.x0, 286.5);
  close(seen[0]!.hoist.chain!.x1, 289.5);
  expect(seen[0]!.hoist.sling).toMatchObject({ x0: 272, x1: 304 });
  expect(errors).toEqual([]);
});

test('GDD-BOS-04 catorce: the hoisted cart is drawn between two steps', async ({ page }) => {
  await arena(page);
  const { alpha } = await hoisted(page, 0, [1, 15]);
  const [half, whole] = alpha.slice(-2);
  if (!half || !whole) throw new Error('two reads expected');
  // Age 15's draw at 0.5 of the way from age 14's pose (112 - 57 x (16 / 30)^2 = 95.787) to its own (97.75), halfway: 96.768, its chain's bottom 10 above it (the sling's height).
  close(half.cart.y, 96.768);
  expect(half.cart.hoist).toBe(true);
  close(half.hoist.chain!.y1, half.cart.y! - 10);
  close(half.hoist.sling!.y0, half.cart.y! - 10);
  // At 1 the step's own pose again.
  close(whole.cart.y, 97.75);
  close(whole.hoist.chain!.y1, 87.75);
});

test("GDD-BOS-04 catorce: a hoist runs through the game's own frames, and the sling goes up after it", async ({ page }) => {
  test.setTimeout(60_000);
  await arena(page);
  // The cart gone with its count at 140 (10 steps before the hoist), her phase 1 afresh and Poncho on home, 40 steps from her charge reaching him: the game resumed in the same
  // call. The hoist lasts 30 steps and the sling 12, more than the 5 a frame can catch up (L-042), so each is seen on some frame.
  const seen = await page.evaluate(
    () =>
      new Promise<{ lowering: HoistSeen | null; back: HoistSeen | null; frames: number }>((resolve) => {
        const d = window.__PONCHO__!;
        d.setCatorce(0);
        d.step(1);
        d.setCart(0, 'rolling', 16);
        d.step(6);
        d.setCart(0, 'gone', 0, 140);
        let lowering: HoistSeen | null = null;
        let seenFrames = 0;
        const read = () => ({ cart: d.carts()[0]!, hoist: d.hoistDrawn()[0]!, slings: d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'sling') });
        const tick = () => {
          seenFrames++;
          const now = read();
          // Lowering: the cart drawn by the hoist and its sling shown, in the same callback (L-033).
          if (!lowering && now.cart.hoist && now.hoist.sling) lowering = now;
          // Back: waiting, and the empty sling drawn.
          if (lowering && now.cart.phase === 'waiting' && now.slings.length > 0) return resolve({ lowering, back: now, frames: seenFrames });
          if (seenFrames > 900) return resolve({ lowering, back: null, frames: seenFrames });
          requestAnimationFrame(tick);
        };
        d.pause(false);
        requestAnimationFrame(tick);
      }),
  );
  expect(seen.lowering).not.toBeNull();
  expect(seen.lowering!.cart).toMatchObject({ phase: 'gone', hoist: true, look: 'stopped', w: 32, h: 16 });
  expect(seen.back).not.toBeNull();
  expect(seen.back!.cart.phase).toBe('waiting');
  expect(seen.back!.hoist.sling).toBeNull();
  expect(seen.back!.slings).toHaveLength(1);
});

test("GDD-BOS-04 catorce: each rail's empty sling lifts its own chain", async ({ page }) => {
  test.setTimeout(60_000);
  const errors = await arena(page);
  // Two slings at once: rail 1's cart back 5 steps before rail 0's (counts 154 and 149), read 2 steps after rail 0's (its sling's age 1, hook top 102 - 67 x s(2 / 12) =
  // 97.037; rail 1's, age 6, 102 - 67 x s(7 / 12) = 60.203): each rail's chain hangs over its own start (x 190.5 to 193.5 and 286.5 to 289.5) down to its own sling.
  const two = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.setCart(0, 'gone', 0, 149);
    d.setCart(1, 'gone', 0, 154);
    d.step(32);
    return { hoist: d.hoistDrawn(), slings: d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'sling').map((p) => ({ x0: p.x0, y0: p.y0 })), carts: d.carts().map((c) => c.phase) };
  });
  expect(two.carts).toEqual(['waiting', 'waiting']);
  expect(two.slings).toHaveLength(2);
  close(two.hoist[0]!.chain!.x0, 190.5);
  close(two.hoist[0]!.chain!.y1, 97.037);
  close(two.hoist[1]!.chain!.x0, 286.5);
  close(two.hoist[1]!.chain!.y1, 60.203);
  // A piece of another kind of the same rail's index ahead of the sling in the list (the halves of rail 0's cart that broke the step before rail 1's cart is back, both indexed 0 and
  // 1): rail 1's chain is still its sling's (x 286.5 to 289.5, hook top 100.682), not a half's.
  const halves = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.step(205);
    d.setCart(0, 'rolling', 16);
    d.setCart(1, 'gone', 0, 122);
    let n = 0;
    while (n < 100 && d.carts()[1]!.phase !== 'waiting') {
      d.step(1);
      n++;
    }
    return { n, hoist: d.hoistDrawn()[1]!, kinds: d.catorceFxDrawn()!.particles.map((p) => p.kind).filter((k) => k !== 'puff'), cart0: d.carts()[0]!.phase };
  });
  // (her charge's puffs apart)
  expect(halves.kinds).toEqual(['half', 'half', 'sling']);
  expect(halves.cart0).toBe('gone');
  close(halves.hoist.chain!.x0, 286.5);
  close(halves.hoist.chain!.y1, 100.682);
  expect(errors).toEqual([]);
});

// GDD-BOS-04 phase H2, GDD-AUD-02: the hoist's chain rattle (the main session's reading, Proposed), through the audio system, read as the cycle's are: what `sfx()` logs and `sfxPlayed()` hands to it
// (rate 1 and the default Effects volume, 1), one debug step at a time in one task (L-042).
test('GDD-BOS-04 3-4 the hoist rattles as it begins, through the audio system', async ({ page }) => {
  await arena(page);
  const seen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    d.pause(true);
    d.setCart(0, 'rolling', 16);
    d.step(6);
    // Gone with its count at 148: the next step is count 149 (no hoist yet), the one after it count 150, the hoist's first.
    d.setCart(0, 'gone', 0, 148);
    const read = () => {
      const from = d.sfx().length;
      const playedFrom = d.sfxPlayed().length;
      d.step(1);
      return { log: d.sfx().slice(from), played: d.sfxPlayed().slice(playedFrom), cart: d.carts()[0]!.phase };
    };
    const before = read();
    const first = read();
    // The hoist's other 29 steps (count 151 to 179), the step it is back (180, rest 29) and the one after it.
    const rest = Array.from({ length: 31 }, read);
    return { before, first, rest };
  });
  expect(seen.before.log).not.toContain('rattle');
  expect(seen.before.played.filter((p) => p.key === 'sfx-rattle')).toEqual([]);
  expect(seen.first.log).toEqual(['rattle']);
  expect(seen.first.played).toEqual([{ key: 'sfx-rattle', rate: 1, volume: 1 }]);
  expect(seen.rest.flatMap((r) => r.log)).not.toContain('rattle');
  expect(seen.rest.flatMap((r) => r.played).filter((p) => p.key === 'sfx-rattle')).toEqual([]);
  // The hoist did run its 30 steps: the cart was gone through its last 29 (rest 0 to 28), and back (waiting) on the step after the last (rest 29).
  expect(seen.rest.slice(0, 29).map((r) => r.cart)).toEqual(Array(29).fill('gone'));
  expect(seen.rest[29]!.cart).toBe('waiting');
});
