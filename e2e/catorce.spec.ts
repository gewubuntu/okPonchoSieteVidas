import { expect, test, type Page } from '@playwright/test';
import { LEVEL_3_4, LEVEL_3_4_HOME } from '../src/levels/level3-4';
import { catorceBox, catorceStart } from '../src/sim/catorce';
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
  const frames = await page.evaluate(
    () =>
      new Promise<{ hits: number; mode: string; age: number; flash: string | null; look: string; lamps: number; plume: unknown; pips: number; outlines: number; held: number }[]>((resolve) => {
        const d = window.__PONCHO__!;
        const out: { hits: number; mode: string; age: number; flash: string | null; look: string; lamps: number; plume: unknown; pips: number; outlines: number; held: number }[] = [];
        const tick = () => {
          const c = d.catorce()!;
          const drawn = d.catorceDrawn()!;
          out.push({ hits: c.hits, mode: c.mode, age: c.age, flash: drawn.flash, look: drawn.look, lamps: drawn.lamps, plume: drawn.plume, pips: d.bossBar().pips, outlines: d.bossBar().outlines, held: d.hitStop().held });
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
  // Drawn defeated on the hit's step (age 0): her white flash, no lamp lit, no plume, three outlines on the bar, read together (L-033).
  await page.waitForFunction(() => {
    const d = window.__PONCHO__!;
    const c = d.catorceDrawn();
    return c?.look === 'defeatedWhite' && c.lamps === 0 && c.flash === 'white' && c.plume === null && d.bossBar().pips === 0 && d.bossBar().outlines === 3;
  });
  // White for 4 steps, plain for 4, then the wreck: 8 steps on.
  const wreck = await api(page, () => {
    window.__PONCHO__!.step(8);
    return window.__PONCHO__!.catorceDrawn();
  });
  expect(wreck).toMatchObject({ look: 'wreck', lamps: 0, flash: null, plume: null });
  // 1.0 s (60 steps) after the hit: the clear screen.
  await api(page, () => window.__PONCHO__!.step(51));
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
  // Her slam's burst on screen (the sparks last 20 steps, the dust 24), the game left paused by the debug pause for the quit to start from.
  const onScreen = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.setCatorce(0);
    let prev = d.catorce()!.mode;
    for (let n = 0; n < 400; n++) {
      d.step(1);
      const mode = d.catorce()!.mode;
      if (prev === 'charge' && mode === 'rest') break;
      prev = mode;
    }
    return d.catorceFxDrawn()!.particles.length;
  });
  expect(onScreen).toBeGreaterThanOrEqual(8);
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
    for (const [code, keyCode] of [['ArrowDown', 40], ['ArrowDown', 40], ['Enter', 13]] as const) io.press(code, keyCode);
    for (let i = 0; i < 300 && !d.titleDrawn().shown; i++) await io.frame();
    await io.frame();
    await io.frame();
    return { menu, title: d.titleDrawn().shown, run: d.catorce()!, particles: d.catorceFxDrawn()!.particles };
  });
  expect(seen.menu).toBeGreaterThan(0);
  // The title over a fresh run: her phase 1 at its start, none of the burst.
  expect(seen.title).toBe(true);
  expect(seen.run).toMatchObject({ x: 400, mode: 'telegraph', age: 0, hits: 0 });
  expect(seen.particles).toEqual([]);
});
