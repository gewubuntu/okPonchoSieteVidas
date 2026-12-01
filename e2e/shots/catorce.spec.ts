// Screenshots of La Catorce in her arena 3-4 for visual review (GDD-BOS-04): her frames (`assets/sprites/boss/la-catorce.png`) in her telegraph,
// charge, slam, hurt and defeat, her armour's plume, her home tiles and the rails without warning posts. Run with `npm run shots`; images land in shots/ (not committed).
// Each shot is reached the player's way where one exists (start the level the device's way, L-045) and by the debug setters for the fight's
// moments (her phase, a cart sent) as La Estrella's are, and asserts the state it is named for right before it is taken (L-016).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { start } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(250); // L-042: real time only lets the frame render before the picture; nothing is timed by it
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};

/** Waits until a frame has drawn La Catorce with these fields (`catorceDrawn`), read with her state in one callback (L-033). */
const drawnAs = (page: Page, want: Record<string, unknown>) =>
  page.waitForFunction((w) => {
    const d = window.__PONCHO__!.catorceDrawn() as Record<string, unknown> | null;
    return d !== null && Object.entries(w).every(([k, v]) => d[k] === v);
  }, want);

/** Starts 3-4 the device's way and pauses it, her phase `hits + 1` started afresh (as after a lost life); Poncho stays on home. */
async function fight(page: Page, isMobile: boolean, hits: number): Promise<void> {
  await start(page, isMobile, '/?level=3-4');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate((h) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.setCatorce(h);
  }, hits);
  expect(await page.evaluate(() => window.__PONCHO__!.state())).toMatchObject({ x: 240, y: 160, grounded: true });
  // GDD-ART-06: in the engine shed.
  expect(await page.evaluate(() => window.__PONCHO__!.scenery())).toMatchObject({ place: 'casa' });
}

/** Steps the paused game until her mode is `mode` (checked before each step) or `max` steps have run; the steps it took. */
const stepToMode = (page: Page, mode: string, max = 1000) =>
  page.evaluate(
    ({ m, n }) => {
      const d = window.__PONCHO__!;
      let i = 0;
      while (i < n && d.catorce()!.mode !== m) {
        d.step(1);
        i++;
      }
      return i;
    },
    { m: mode, n: max },
  );

/** Phase 1's second slam at the left stop on, a cart sent from the left rail: steps until her hits are `hits` (her phase set first). The steps the hit took. */
async function hitHer(page: Page, hits: number): Promise<number> {
  return page.evaluate((h) => {
    const d = window.__PONCHO__!;
    // Her phase `h` from its start (hits `h - 1`): the first slam at the left stop ends her armour, in phases 1 and 2 at step 270 and 205, in 3 at 197;
    // a cart set rolling 55 steps before the step after it lands one step after the slam.
    const slam = [270, 205, 197][h - 1]!;
    d.setCatorce(h - 1);
    d.step(slam - 54);
    d.setCart(0, 'rolling', 16);
    let n = 0;
    while (n < 100 && d.catorce()!.hits < h) {
      d.step(1);
      n++;
    }
    return n;
  }, hits);
}

test('GDD-BOS-04 catorce: the arena at the start, she telegraphs at the right stop, Poncho on home, no warning posts', async ({ page, isMobile }, info) => {
  await start(page, isMobile, '/?level=3-4');
  // At a fixed age, whatever the boot took (L-042): her phase 1 started afresh and stepped 5 steps in one call.
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.setCatorce(0);
    d.step(5);
  });
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ x: 400, mode: 'telegraph', age: 5, hits: 0, armoured: true });
  expect(await page.evaluate(() => window.__PONCHO__!.state())).toMatchObject({ x: 240, y: 160, grounded: true });
  expect(await page.evaluate(() => window.__PONCHO__!.rails())).toMatchObject({ posts: 0, brokenEnds: 2 });
  expect(await page.evaluate(() => window.__PONCHO__!.bossBar())).toMatchObject({ shown: true, name: 'La Catorce', pips: 3, outlines: 0 });
  expect(await page.evaluate(() => window.__PONCHO__!.scenery())).toMatchObject({ place: 'casa' });
  // Age 5: plain (floor(5 / 4) % 2 = 1), her wheels' third quarter (floor(5 / 2) % 4 = 2); facing left.
  await drawnAs(page, { look: 'spin3_2', flash: null, lamps: 3, left: true });
  await shot(page, info, 'catorce-arena');
});

test('GDD-BOS-04 catorce: mid-charge to the left, her red flash off, the plume of her armour', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  expect(await stepToMode(page, 'charge')).toBeLessThan(100);
  await page.evaluate(() => window.__PONCHO__!.step(40));
  const c = (await page.evaluate(() => window.__PONCHO__!.catorce()))!;
  expect(c).toMatchObject({ mode: 'charge', age: 40, armoured: true, dir: -1 });
  expect(c.x).toBeLessThan(400);
  expect(c.x).toBeGreaterThan(240);
  // x 400 - 40 x 80 / 60 = 346.67: q = floor(346.67 / 2 pi) = 55, facing left the turn ((-55 % 4) + 4) % 4 = 1.
  await drawnAs(page, { look: 'run3_1', flash: null, lamps: 3, left: true });
  await shot(page, info, 'catorce-charge');
});

test('GDD-BOS-04 catorce: her telegraph flashing red, facing left, her wheels spinning', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  await page.evaluate(() => window.__PONCHO__!.step(2));
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'telegraph', age: 2, x: 400 });
  await drawnAs(page, { look: 'spinRed3_1', flash: 'red', lamps: 3, left: true });
  await shot(page, info, 'catorce-telegraph-red');
});

test('GDD-BOS-04 catorce: hit by an empty cart, flashing white, one lamp out, two pips', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  expect(await hitHer(page, 1)).toBe(55);
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'hurt', age: 0, hits: 1, x: 80 });
  expect(await page.evaluate(() => window.__PONCHO__!.bossBar())).toMatchObject({ pips: 2, outlines: 1 });
  // Facing right: her slam at the left stop turned her round.
  await drawnAs(page, { look: 'hurtWhite2', flash: 'white', lamps: 2, plume: null, left: false });
  await shot(page, info, 'catorce-hurt');
});

test('GDD-BOS-04 catorce: phase 1, the step after her first slam at the left stop, squashed', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  // Her first slam at the left stop is step 270 of a fresh phase 1 (30 of telegraph, 240 of charge): one step on, her rest's age 1.
  await page.evaluate(() => window.__PONCHO__!.step(271));
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'rest', age: 1, x: 80, hits: 0, armoured: false, dir: 1 });
  await drawnAs(page, { look: 'slam3', flash: null, lamps: 3, left: false, plume: null });
  await shot(page, info, 'catorce-slam');
});

test('GDD-BOS-04 catorce: phase 2, her slam at the left stop shaking home\'s left tile', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 1);
  // Poncho on home's right tile (x 248), so the left tile that her slam shakes down does not take him with it.
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 160));
  const slam = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let n = 0;
    while (n < 400 && d.catorce()!.home[0] !== 'warning') {
      d.step(1);
      n++;
    }
    d.step(3);
    return n;
  });
  expect(slam).toBeLessThan(400);
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ x: 80, hits: 1, home: ['warning', 'idle'] });
  await page.waitForFunction(() => {
    const t = window.__PONCHO__!.homeDrawn();
    return t[0]!.phase === 'warning' && t[0]!.visible && t[0]!.x !== 224 && t[1]!.phase === 'idle' && t[1]!.x === 240;
  });
  // Three steps after her slam: still squashed, facing right.
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'rest', age: 3 });
  await drawnAs(page, { look: 'slam2', lamps: 2, left: false });
  await shot(page, info, 'catorce-phase2-home-warning');
});

test('GDD-BOS-04 catorce: phase 3, charging wall to wall, one lamp lit', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 2);
  expect(await stepToMode(page, 'charge')).toBeLessThan(100);
  await page.evaluate(() => window.__PONCHO__!.step(30));
  const c = (await page.evaluate(() => window.__PONCHO__!.catorce()))!;
  expect(c).toMatchObject({ mode: 'charge', hits: 2, dir: -1 });
  expect(c.x).toBeLessThan(448);
  expect(await page.evaluate(() => window.__PONCHO__!.bossBar())).toMatchObject({ pips: 1, outlines: 2 });
  // x 448 - 30 x 150 / 60 = 373: q = floor(373 / 2 pi) = 59, facing left the turn ((-59 % 4) + 4) % 4 = 1.
  await drawnAs(page, { look: 'run1_1', flash: null, lamps: 1, left: true });
  await shot(page, info, 'catorce-phase3');
});

test('GDD-BOS-04 catorce: phase 3, the step after her slam at the left wall, squashed and red', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 2);
  // Phase 3's first slam, at the left wall buffer (x 32), is step 197 of the phase (30 of telegraph, 167 of charge): one step on, the
  // telegraph that follows it with no rest, age 1, squashed and red. Poncho stays on home: the left tile her slam starts is still whole.
  await page.evaluate(() => window.__PONCHO__!.step(198));
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ x: 32, hits: 2, mode: 'telegraph', age: 1, dir: 1 });
  expect(await page.evaluate(() => window.__PONCHO__!.state())).toMatchObject({ x: 240, y: 160, grounded: true });
  await drawnAs(page, { look: 'slamRed1', flash: 'red', lamps: 1, left: false });
  await shot(page, info, 'catorce-phase3-slam');
});

test('GDD-BOS-04 catorce: defeated, no lamp lit, three outlines on the bar', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 2);
  expect(await hitHer(page, 3)).toBe(55);
  await page.evaluate(() => window.__PONCHO__!.step(20));
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'defeated', hits: 3, age: 20 });
  expect(await page.evaluate(() => window.__PONCHO__!.phase())).toBe('playing');
  expect(await page.evaluate(() => window.__PONCHO__!.bossBar())).toMatchObject({ pips: 0, outlines: 3 });
  // Past her white and plain 4 steps each: the wreck.
  await drawnAs(page, { look: 'wreck', flash: null, lamps: 0, plume: null });
  await shot(page, info, 'catorce-defeated');
});

// GDD-BOS-04: her tells (la purga, her rock, the sparks under her wheels, the puffs of her charge, her slam's burst, her smoke rings, the studs'
// white, the shed's shake in phases 2 and 3). Each is reached by the debug steps from her phase's start (L-045) and asserts its state right
// before the picture (L-016), her state and what was drawn read in one callback (L-033).

test('GDD-BOS-04 catorce: her telegraph, la purga along the floor ahead of her, rocked back, studs white', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  await page.evaluate(() => window.__PONCHO__!.step(2));
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'telegraph', age: 2, x: 400, armoured: true });
  // Age 2: la purga's first frame from her front edge (368) 48 px out; rocked 1 px back; her studs drawn; the sparks under her three wheels.
  await page.waitForFunction(() => {
    const d = window.__PONCHO__!;
    const fx = d.catorceFxDrawn()!;
    return fx.purga !== null && fx.purga.x0 === 320 && fx.purga.x1 === 368 && fx.studs !== null && fx.sparks.length === 3 && Math.abs(d.catorceDrawn()!.rock - 1) < 0.01;
  });
  await shot(page, info, 'catorce-telegraph-purga');
});

test('GDD-BOS-04 catorce: her charge, a trail of puffs left behind her, sparks under her wheels', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  expect(await stepToMode(page, 'charge')).toBeLessThan(100);
  await page.evaluate(() => window.__PONCHO__!.step(45));
  // Charge age 45 at 80 px/s: a chuff at ages 19 and 38 (a turn of her wheels, 25.13 px), so two puffs on screen (they live 30 steps: the one
  // at 57 is not born yet, and an older one would be gone).
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'charge', age: 45, dir: -1 });
  await page.waitForFunction(() => {
    const fx = window.__PONCHO__!.catorceFxDrawn()!;
    return fx.particles.filter((p) => p.kind === 'puff').length === 2 && fx.sparks.length === 3 && fx.purga === null;
  });
  await shot(page, info, 'catorce-charge-trail');
});

test('GDD-BOS-04 catorce: phase 3, her faster charge, three puffs in 30 steps, sparks under her wheels', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 2);
  expect(await stepToMode(page, 'charge')).toBeLessThan(100);
  await page.evaluate(() => window.__PONCHO__!.step(40));
  // Charge age 40 at 150 px/s (2.5 px a step): a chuff every 10 steps, at ages 11, 21 and 31, all three alive.
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'charge', age: 40, hits: 2, dir: -1 });
  await page.waitForFunction(() => {
    const fx = window.__PONCHO__!.catorceFxDrawn()!;
    return fx.particles.filter((p) => p.kind === 'puff').length === 3 && fx.sparks.length === 3 && fx.purga === null;
  });
  await shot(page, info, 'catorce-charge-trail-phase3');
});

test('GDD-BOS-04 catorce: her slam at the left stop, a fountain of brake sparks and dust either side', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  // Her first slam is step 270 of a fresh phase 1: three steps on, her rest's age 3.
  await page.evaluate(() => window.__PONCHO__!.step(273));
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'rest', age: 3, x: 80, armoured: false });
  await page.waitForFunction(() => {
    const fx = window.__PONCHO__!.catorceFxDrawn()!;
    return fx.particles.filter((p) => p.kind === 'brake').length >= 4 && fx.particles.filter((p) => p.kind === 'dust').length === 2 && fx.studs === null;
  });
  await shot(page, info, 'catorce-slam-burst');
});

test('GDD-BOS-04 catorce: at rest, a ring of smoke from her stack', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  // Her first rest, 45 steps in (age 45): the ring born at age 30 is 15 steps up, on its first frame; the burst of her slam is gone.
  await page.evaluate(() => window.__PONCHO__!.step(315));
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'rest', age: 45, x: 80, armoured: false });
  await page.waitForFunction(() => {
    const fx = window.__PONCHO__!.catorceFxDrawn()!;
    return fx.particles.length === 1 && fx.particles[0]!.kind === 'ring';
  });
  await shot(page, info, 'catorce-rest-ring');
});

test("GDD-BOS-04 catorce: phase 2's slam shakes the shed 1 px down, then 1 px up", async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 1);
  // Poncho on home's right tile (x 248), so the left tile that her slam shakes down does not take him with it.
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 160));
  const slam = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let prev = d.catorce()!.mode;
    for (let n = 0; n < 400; n++) {
      d.step(1);
      const mode = d.catorce()!.mode;
      if (prev === 'charge' && mode === 'rest') return n;
      prev = mode;
    }
    return 400;
  });
  expect(slam).toBeLessThan(400);
  // The shake's age 0: the world drawn 1 px lower (the camera 1 px up), the brake sparks at her wheel.
  expect(await page.evaluate(() => window.__PONCHO__!.shake())).toMatchObject({ px: 1, age: 0, offset: 1 });
  await page.waitForFunction(() => window.__PONCHO__!.cameraScrollY() === -1);
  await page.waitForFunction(() => window.__PONCHO__!.catorceFxDrawn()!.particles.filter((p) => p.kind === 'brake').length === 10);
  await shot(page, info, 'catorce-phase2-shake-down');
  await page.evaluate(() => window.__PONCHO__!.step(2));
  expect(await page.evaluate(() => window.__PONCHO__!.shake())).toMatchObject({ px: 1, age: 2, offset: -1 });
  await page.waitForFunction(() => window.__PONCHO__!.cameraScrollY() === 1);
  await page.waitForFunction(() => window.__PONCHO__!.catorceFxDrawn()!.particles.filter((p) => p.kind === 'brake').length >= 4);
  await shot(page, info, 'catorce-phase2-shake-up');
});
