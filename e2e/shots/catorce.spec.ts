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

/** Waits until a frame has drawn the hit's frame: the impact star at the middle of the overlap and the scoring cart held (`carts()[0]`), read with her state in one callback (L-033). */
const heldFrame = (page: Page, star: { x: number; y: number }) =>
  page.waitForFunction((at) => {
    const d = window.__PONCHO__!;
    const stars = d.catorceFxDrawn()!.particles.filter((p) => p.kind === 'impact');
    const cart = d.carts()[0]!;
    return stars.length === 1 && Math.abs(stars[0]!.x - at.x) < 0.01 && Math.abs(stars[0]!.y - at.y) < 0.01 && stars[0]!.depth === 3.25 && cart.held === true && cart.phase === 'gone' && cart.layers!.front < 3.25;
  }, star);

test('GDD-BOS-04 catorce: hit by an empty cart, flashing white, one lamp out, two pips', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  expect(await hitHer(page, 1)).toBe(55);
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'hurt', age: 0, hits: 1, x: 80 });
  expect(await page.evaluate(() => window.__PONCHO__!.bossBar())).toMatchObject({ pips: 2, outlines: 1 });
  // Facing right: her slam at the left stop turned her round.
  await drawnAs(page, { look: 'hurtWhite2', flash: 'white', lamps: 2, plume: null, left: false });
  // GDD-BOS-04: the frame of the hit is the cart's first touch on her roof, the white star over both (59.25, 193.5625), the burst not yet out.
  await heldFrame(page, { x: 59.25, y: 193.5625 });
  expect((await page.evaluate(() => window.__PONCHO__!.catorceFxDrawn()!.particles)).filter((p) => ['plank', 'nail', 'coal', 'shard'].includes(p.kind))).toEqual([]);
  await shot(page, info, 'catorce-hurt');
});

/** The burst of the first hit, `steps` steps on from the hit's (the star gone, the cart not drawn): asserts its counts and that its pieces are all at different places (L-120). */
async function burstAfter(page: Page, steps: number, coal: string, nails: number): Promise<void> {
  await page.evaluate((n) => window.__PONCHO__!.step(n), steps);
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'hurt', age: steps, hits: 1, x: 80 });
  await page.waitForFunction(
    ({ look, nails: want }) => {
      const d = window.__PONCHO__!;
      const p = d.catorceFxDrawn()!.particles;
      const of = (k: string) => p.filter((q) => q.kind === k);
      const spread = new Set([...of('plank'), ...of('nail')].map((q) => `${q.x} ${q.y}`)).size;
      return of('impact').length === 0 && of('plank').length === 6 && of('nail').length === want && of('coal').length === 1 && of('coal')[0]!.look === look && of('shard').length === 3 && spread === 6 + want && d.carts()[0]!.held === undefined;
    },
    { look: coal, nails },
  );
}

test('GDD-BOS-04 catorce: the first hit bursts, planks and nails thrown up and out, a ring of coal dust, glass from her front lamp', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  expect(await hitHer(page, 1)).toBe(55);
  // Three steps on: the first frame of the ring, ages 0 to 2 of the pieces, all ten of them still in the air.
  await burstAfter(page, 3, 'coal0', 4);
  await shot(page, info, 'catorce-hit-burst');
});

test('GDD-BOS-04 catorce: the first hit bursts, later, the pieces falling and the ring faded', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  expect(await hitHer(page, 1)).toBe(55);
  // 14 steps on (their age 13): the ring's second frame, the pieces on their way down, one nail already at the floor.
  await burstAfter(page, 14, 'coal1', 3);
  const low = await page.evaluate(() => Math.max(...window.__PONCHO__!.catorceFxDrawn()!.particles.filter((p) => p.kind === 'plank' || p.kind === 'nail').map((p) => p.y1)));
  expect(low).toBeGreaterThan(200);
  await shot(page, info, 'catorce-hit-burst-late');
});

test('GDD-BOS-04 catorce: a cart that meets her armoured breaks in two halves that drop', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  // Her phase 1 afresh, the left cart set rolling at step 205: it breaks on her roof 55 steps later, 10 steps before her first slam, while her armour holds.
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.step(205);
    d.setCart(0, 'rolling', 16);
    let n = 0;
    while (n < 100 && d.carts()[0]!.phase !== 'gone') {
      d.step(1);
      n++;
    }
    d.step(2);
  });
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ hits: 0, armoured: true, mode: 'charge' });
  expect(await page.evaluate(() => window.__PONCHO__!.state())).toMatchObject({ x: 240, y: 160, grounded: true });
  // Two steps after the break: the halves between her roof (192) and the floor (224), no star, nothing of the burst, the cart not drawn.
  await page.waitForFunction(() => {
    const d = window.__PONCHO__!;
    const p = d.catorceFxDrawn()!.particles;
    const halves = p.filter((q) => q.kind === 'half');
    return halves.length === 2 && halves.every((h) => h.y1 > 195.125 && h.y1 < 224) && p.every((q) => q.kind !== 'impact' && q.kind !== 'plank' && q.kind !== 'coal') && d.carts()[0]!.phase === 'gone' && d.carts()[0]!.held === undefined;
  });
  await shot(page, info, 'catorce-halves');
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
  await shot(page, info, 'catorce-defeated-wreck');
});

test('GDD-BOS-04 catorce: defeated, the frame of her last hit, the star over the cart and her white body', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 2);
  expect(await hitHer(page, 3)).toBe(55);
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'defeated', hits: 3, age: 0, x: 32 });
  expect(await page.evaluate(() => window.__PONCHO__!.bossBar())).toMatchObject({ pips: 0, outlines: 3 });
  await drawnAs(page, { look: 'defeatedWhite', flash: 'white', lamps: 0, plume: null });
  // The cart's first touch at her left wall: the overlap of its box (x 38.5 to 70.5) with hers (x 0 to 64) is centred at 51.25.
  await heldFrame(page, { x: 51.25, y: 193.5625 });
  await shot(page, info, 'catorce-defeated');
});

// GDD-BOS-04: her tells (la purga, her rock and the sparks under her wheels are in `catorce-telegraph-red` above, taken at the same step; the puffs of her charge, her slam's burst, her smoke rings, the studs'
// white, the shed's shake in phases 2 and 3). Each is reached by the debug steps from her phase's start (L-045) and asserts its state right
// before the picture (L-016), her state and what was drawn read in one callback (L-033).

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

// GDD-BOS-04: the shed's floor and phase 3's turn (phase D3b): the low rail wall to wall with a buffer at each wall, the wheel stops and the pale sleepers of
// the drop spots, her brake shoes and the stops breaking in phase 3, the dust from the trusses, the home tile's grit. Phase 3 is reached the way the fight
// goes (phase 2's hurt by a cart, `hitHer` above), her state and what was drawn read in one callback (L-033) and asserted right before each picture (L-016).

/** The wheel stops' drawn frames and the shoes lying or falling (their drawn bottoms), read in one callback with what else a shot asserts. */
const floorNow = (page: Page) =>
  page.evaluate(() => {
    const fx = window.__PONCHO__!.catorceFxDrawn()!;
    return { stops: fx.stops.map((s) => s.look), shoes: fx.particles.filter((p) => p.kind === 'shoe').map((p) => p.y1), motes: fx.particles.filter((p) => p.kind === 'mote'), grit: fx.particles.filter((p) => p.kind === 'grit') };
  });

/** Phase 2's hurt by the cart (`hitHer`), and on to the first step of phase 3 (her telegraph, hits 2). Poncho stays on home. */
async function intoPhase3(page: Page, isMobile: boolean): Promise<void> {
  await fight(page, isMobile, 1);
  expect(await hitHer(page, 2)).toBe(55);
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'hurt', hits: 2, x: 80 });
  expect(await stepToMode(page, 'telegraph')).toBeLessThan(100);
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'telegraph', age: 0, hits: 2, x: 80, dir: 1 });
}

/** Steps the paused game until the wheel stop `i` is drawn broken (checked before each step); the steps it took. */
const stepToBreak = (page: Page, i: number) =>
  page.evaluate((k) => {
    const d = window.__PONCHO__!;
    let n = 0;
    while (n < 600 && d.catorceFxDrawn()!.stops[k]!.look === 'stop') {
      d.step(1);
      n++;
    }
    return n;
  }, i);

test('GDD-BOS-04 catorce: the floor, the low rail wall to wall, a buffer at each wall, the stops and the drop spots sleepers', async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 0);
  await page.evaluate(() => window.__PONCHO__!.step(1));
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ x: 400, mode: 'telegraph', age: 1, hits: 0 });
  expect(await page.evaluate(() => window.__PONCHO__!.state())).toMatchObject({ x: 240, y: 160, grounded: true });
  const fx = (await page.evaluate(() => window.__PONCHO__!.catorceFxDrawn()))!;
  expect(fx.floor).toEqual({ rails: 30, y: 204, buffers: [{ x: 0, flip: true }, { x: 464, flip: false }] });
  expect(fx.stops).toEqual([{ look: 'stop', x: 44, y: 224 }, { look: 'stop', x: 436, y: 224 }]);
  expect(fx.sleepers).toEqual([{ x: 54.5, y: 224 }, { x: 425.5, y: 224 }]);
  await shot(page, info, 'catorce-floor');
});

test("GDD-BOS-04 catorce: phase 3's start, her brake shoes falling, her firebox open", async ({ page, isMobile }, info) => {
  await intoPhase3(page, isMobile);
  await page.evaluate(() => window.__PONCHO__!.step(2));
  // Age 2 of her telegraph: red (floor(2 / 4) is even), her wheels' second quarter, one lamp, the door open. The shoes are 2 of 6 steps down, 224 - 4 x (1 - 2/6) = 221.33.
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'telegraph', age: 2, hits: 2, x: 80 });
  expect(await page.evaluate(() => window.__PONCHO__!.state())).toMatchObject({ x: 240, y: 160, grounded: true });
  await drawnAs(page, { look: 'spinRed1_1', flash: 'red', lamps: 1, left: false });
  const now = await floorNow(page);
  expect(now.shoes).toHaveLength(2);
  for (const y of now.shoes) expect(y).toBeCloseTo(221.333, 2);
  expect(now.stops).toEqual(['stop', 'stop']);
  await shot(page, info, 'catorce-phase3-start');
});

test('GDD-BOS-04 catorce: the right wheel stop breaks, the shed shaken 2 px down, then 2 px up', async ({ page, isMobile }, info) => {
  await intoPhase3(page, isMobile);
  // Her first charge runs right: at age 129 her box (x 402.5, to 434.5) first covers the right stop, 432 to 440.
  expect(await stepToBreak(page, 1)).toBeLessThan(600);
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'charge', age: 129, hits: 2, dir: 1 });
  expect(await page.evaluate(() => window.__PONCHO__!.state())).toMatchObject({ x: 240, y: 160, grounded: true });
  expect(await page.evaluate(() => window.__PONCHO__!.shake())).toMatchObject({ px: 2, age: 0, offset: 2 });
  await page.waitForFunction(() => window.__PONCHO__!.cameraScrollY() === -2);
  await page.waitForFunction(() => {
    const fx = window.__PONCHO__!.catorceFxDrawn()!;
    return fx.stops[0]!.look === 'stop' && fx.stops[1]!.look === 'stopBroken' && fx.particles.filter((p) => p.kind === 'shoe' && p.y1 === 224).length === 2;
  });
  await shot(page, info, 'catorce-stop-break-down');
  await page.evaluate(() => window.__PONCHO__!.step(2));
  expect(await page.evaluate(() => window.__PONCHO__!.shake())).toMatchObject({ px: 2, age: 2, offset: -2 });
  await page.waitForFunction(() => window.__PONCHO__!.cameraScrollY() === 2);
  await page.waitForFunction(() => window.__PONCHO__!.catorceFxDrawn()!.stops[1]!.look === 'stopBroken');
  await shot(page, info, 'catorce-stop-break-up');
});

test("GDD-BOS-04 catorce: phase 3's first slam with a stop broken, dust sifting from the trusses over her", async ({ page, isMobile }, info) => {
  await intoPhase3(page, isMobile);
  expect(await stepToBreak(page, 1)).toBeLessThan(600);
  // On to her first slam since: at the right wall (x 448), her charge's age 148, which turns her round into her telegraph; 20 steps on the motes are
  // 20 steps old, each at 45 + its own px (0, 6, 2, 9, 4, 1, 7, 3) + its own speed (34, 46, 40, 50, 36, 44, 38, 48 px/s) x 20 / 60 down from the tie beam. Only the right stop
  // is broken by then: she has not run left yet.
  const slam = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let n = 0;
    while (n < 100 && d.catorce()!.x < 448) {
      d.step(1);
      n++;
    }
    return n;
  });
  expect(slam).toBeLessThan(100);
  await page.evaluate(() => window.__PONCHO__!.step(20));
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ mode: 'telegraph', age: 20, hits: 2, x: 448, dir: -1 });
  expect(await page.evaluate(() => window.__PONCHO__!.phase())).toBe('playing');
  await page.waitForFunction(() => {
    const fx = window.__PONCHO__!.catorceFxDrawn()!;
    return fx.stops[0]!.look === 'stop' && fx.stops[1]!.look === 'stopBroken' && fx.particles.filter((p) => p.kind === 'mote').length === 8;
  });
  const now = await floorNow(page);
  expect(now.motes).toHaveLength(8);
  const dy = [0, 6, 2, 9, 4, 1, 7, 3];
  const fall = [34, 46, 40, 50, 36, 44, 38, 48];
  for (const [i, m] of now.motes.entries()) expect(m.y, `mote ${i}`).toBeCloseTo(45 + dy[i]! + (fall[i]! * 20) / 60, 2);
  expect(new Set(now.motes.map((m) => m.y)).size).toBe(8);
  await shot(page, info, 'catorce-truss-dust');
});

test("GDD-BOS-04 catorce: phase 2's slam, the home tile's grit falling under its warning", async ({ page, isMobile }, info) => {
  await fight(page, isMobile, 1);
  // Poncho on home's right tile (x 248), so the left tile that her slam shakes down does not take him with it.
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 160));
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let n = 0;
    while (n < 400 && d.catorce()!.home[0] !== 'warning') {
      d.step(1);
      n++;
    }
    d.step(13);
  });
  // 13 steps into the 30 of its warning (a grain born at steps 0, 6 and 12 of it): three grains, 26, 14 and 2 px down from the tile's underside (y 176).
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ hits: 1, x: 80, home: ['warning', 'idle'] });
  expect(await page.evaluate(() => window.__PONCHO__!.homeDrawn()[0])).toMatchObject({ phase: 'warning', steps: 17 });
  await page.waitForFunction(() => window.__PONCHO__!.catorceFxDrawn()!.particles.filter((p) => p.kind === 'grit').length === 3);
  const grit = (await floorNow(page)).grit;
  expect(grit.map((g) => g.y1)).toEqual([202, 190, 178]);
  await shot(page, info, 'catorce-home-grit');
});

test('GDD-BOS-04 catorce: phase 3 again after a lost life, both stops still broken, her shoes gone', async ({ page, isMobile }, info) => {
  await intoPhase3(page, isMobile);
  // Both stops broken on her two charges (Poncho kept off her lane above the floor until then, as a player on the perch would be), then he steps into her lane.
  const broken = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let n = 0;
    while (n < 600 && d.catorceFxDrawn()!.stops.some((s) => s.look === 'stop')) {
      d.teleport(240, 40);
      d.step(1);
      n++;
    }
    d.teleport(300, 224);
    while (n < 1200 && d.phase() !== 'respawning') {
      d.step(1);
      n++;
    }
    while (n < 1300 && d.phase() !== 'playing') {
      d.step(1);
      n++;
    }
    d.step(3);
    return n;
  });
  expect(broken).toBeLessThan(1200);
  // Back on home, phase 3 at the right wall: her third step of the telegraph, red, one lamp, facing left.
  expect(await page.evaluate(() => window.__PONCHO__!.catorce())).toMatchObject({ x: 448, mode: 'telegraph', age: 3, hits: 2, dir: -1 });
  expect(await page.evaluate(() => window.__PONCHO__!.state())).toMatchObject({ x: 240, y: 160, grounded: true });
  expect(await page.evaluate(() => window.__PONCHO__!.phase())).toBe('playing');
  await drawnAs(page, { look: 'spinRed1_1', flash: 'red', lamps: 1, left: true });
  const now = await floorNow(page);
  expect(now.stops).toEqual(['stopBroken', 'stopBroken']);
  expect(now.shoes).toEqual([]);
  await shot(page, info, 'catorce-phase3-after-loss');
});
