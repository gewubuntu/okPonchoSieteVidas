import { expect, test, type Page } from '@playwright/test';
import { PROPS_ART, TILE } from '../src/config/tuning';
import { LEVEL_0_1 } from '../src/levels/level0-1';
import { LEVEL_2_1 } from '../src/levels/level2-1';
import { LEVEL_3_2 } from '../src/levels/level3-2';
import { SANDBOX_OFRENDAS, SANDBOX_PINATAS } from '../src/levels/sandbox';
import { boot, clearOfButtons, nearHex, pixelsAt, readSheet, spotsIn } from './helpers';

const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));

const OFRENDA_SHEET = readSheet('props/ofrenda.png');
const PINATA_SHEET = readSheet('props/pinata.png');
const VELADORA_SHEET = readSheet('props/veladora.png');
const EXIT_SHEET = readSheet('props/exit.png');

const OFRENDA_FLAME_COLOURS = ['#F28A2E', '#F9C23C', '#FFE066'] as const;
const PINATA_SPECIAL_COLOURS = ['#D6DCFA', '#F9C23C'] as const;

test('GDD-WLD-04, GDD-WLD-05, GDD-PWR-05, GDD-ART-01 sandbox props animate and change sprites on canvas', async ({ page }) => {
  const errors = await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 0);

  // Batch pause, alignment, and stepping in one page.evaluate() (L-073).
  const initial = await page.evaluate(({ hiloPhase, hiloPhases, pinPhase }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.teleport(56, 224);
    const hiloCycle = hiloPhase * hiloPhases;
    const align = (hiloCycle - (d.clock() % hiloCycle)) % hiloCycle;
    d.step(align > 0 ? align : 1);
    if (d.clock() % hiloCycle !== 0) d.step(hiloCycle - (d.clock() % hiloCycle));
    const p0 = d.propsDrawn();
    d.step(hiloPhase);
    const p1 = d.propsDrawn();
    d.step(hiloPhase);
    const p2 = d.propsDrawn();

    // Check piñata normal + special 2-frame sway cycle across +pinPhase steps.
    const pinBefore = d.propsDrawn().pinatas;
    d.step(pinPhase);
    const pinAfter = d.propsDrawn().pinatas;

    // Align special piñata [2] to frame 2 (special0) for the canvas pixel check.
    const specialIndex = 2;
    for (let i = 0; i < pinPhase * 2 && d.propsDrawn().pinatas[specialIndex]!.frame !== 2; i++) d.step(1);
    const specialNow = d.propsDrawn().pinatas[specialIndex]!;
    const ofrenda0 = d.propsDrawn().ofrendas[0]!;
    const cam = d.camera();
    return { p0, p1, p2, pinBefore, pinAfter, specialNow, ofrenda0, cam };
  }, { hiloPhase: PROPS_ART.hilo.phaseSteps, hiloPhases: PROPS_ART.hilo.phases, pinPhase: PROPS_ART.pinata.phaseSteps });

  expect(initial.p0.hilos[0]).toMatchObject({ frame: 0, look: 'red0', visible: true, alpha: 1 });
  expect(initial.p1.hilos[0]).toMatchObject({ frame: 1, look: 'red1', visible: true, alpha: 1 });
  expect(initial.p2.hilos[0]).toMatchObject({ frame: 2, look: 'red2', visible: true, alpha: 1 });
  expect(initial.p0.hiloIcon).toMatchObject({ frame: 3, look: 'yellow0', visible: true });
  expect(initial.ofrenda0).toMatchObject({ frame: 0, look: 'unlit' });

  expect(new Set([initial.pinBefore[0]!.look, initial.pinAfter[0]!.look])).toEqual(new Set(['normal0', 'normal1']));
  expect(new Set([initial.pinBefore[2]!.look, initial.pinAfter[2]!.look])).toEqual(new Set(['special0', 'special1']));
  expect(initial.specialNow).toMatchObject({ frame: 2, look: 'special0' });

  // Canvas pixel check: ofrenda[0] flame spot is NOT marigold/gold while unlit, and special piñata[2] shows lavender/gold.
  const ofrendaSpots = spotsIn(OFRENDA_SHEET, PROPS_ART.ofrenda.frame.w, PROPS_ART.ofrenda.frame.h, 1, OFRENDA_FLAME_COLOURS, { size: 2, not: 0 });
  expect(ofrendaSpots.length).toBeGreaterThan(0);
  const ofrendaScreenPoints = await clearOfButtons(
    page,
    ofrendaSpots.map((s) => ({
      x: initial.ofrenda0.x - initial.cam.scrollX + s.dx,
      y: initial.ofrenda0.y - PROPS_ART.ofrenda.frame.h / 2 - initial.cam.scrollY + s.dy,
    })),
  );
  expect(ofrendaScreenPoints.length).toBeGreaterThan(0);
  const ofrendaSpot = ofrendaScreenPoints[0]!;

  const specialSpots = spotsIn(PINATA_SHEET, PROPS_ART.pinata.frame.w, PROPS_ART.pinata.frame.h, 2, PINATA_SPECIAL_COLOURS, { size: 2 });
  expect(specialSpots.length).toBeGreaterThan(0);
  const specialScreenPoints = await clearOfButtons(
    page,
    specialSpots.map((s) => ({
      x: initial.specialNow.x - initial.cam.scrollX + s.dx,
      y: initial.specialNow.y - initial.cam.scrollY + s.dy,
    })),
  );
  expect(specialScreenPoints.length).toBeGreaterThan(0);
  const specialSpot = specialScreenPoints[0]!;

  await frames(page);
  const [ofrendaUnlitPx, specialPx] = await pixelsAt(page, [ofrendaSpot, specialSpot]);
  expect(OFRENDA_FLAME_COLOURS.some((hex) => nearHex(ofrendaUnlitPx!, hex, 28))).toBe(false);
  expect(PINATA_SPECIAL_COLOURS.some((hex) => nearHex(specialPx!, hex, 28))).toBe(true);

  // Touch ofrenda[0], verify lit0 -> lit1 -> lit2 cycle, align to lit0 (frame 1) and verify canvas flame pixels.
  const litCycle = await page.evaluate(({ ox, oy, phaseSteps, litPhases }) => {
    const d = window.__PONCHO__!;
    d.teleport(ox, oy);
    d.step(1);
    d.teleport(56, 224); // move Poncho away from ofrenda[0]
    const cycle = phaseSteps * litPhases;
    const align = (cycle - (d.clock() % cycle)) % cycle;
    d.step(align > 0 ? align : 1);
    if (d.clock() % cycle !== 0) d.step(cycle - (d.clock() % cycle));
    const l0 = d.propsDrawn().ofrendas[0]!;
    d.step(phaseSteps);
    const l1 = d.propsDrawn().ofrendas[0]!;
    d.step(phaseSteps);
    const l2 = d.propsDrawn().ofrendas[0]!;
    d.step(phaseSteps); // back to lit0 (frame 1) for pixel check
    return { l0, l1, l2, back: d.propsDrawn().ofrendas[0]! };
  }, { ox: SANDBOX_OFRENDAS[0]!.x, oy: SANDBOX_OFRENDAS[0]!.y, phaseSteps: PROPS_ART.ofrenda.phaseSteps, litPhases: PROPS_ART.ofrenda.litPhases });

  expect(litCycle.l0).toMatchObject({ frame: 1, look: 'lit0' });
  expect(litCycle.l1).toMatchObject({ frame: 2, look: 'lit1' });
  expect(litCycle.l2).toMatchObject({ frame: 3, look: 'lit2' });
  expect(litCycle.back).toMatchObject({ frame: 1, look: 'lit0' });

  await frames(page);
  const [ofrendaLitPx] = await pixelsAt(page, [ofrendaSpot]);
  expect(OFRENDA_FLAME_COLOURS.some((hex) => nearHex(ofrendaLitPx!, hex, 28))).toBe(true);

  // Open piñata[0] by opening the door with the key and bumping from underneath.
  const opened = await page.evaluate(({ px }) => {
    const d = window.__PONCHO__!;
    d.teleport(60, 224);
    d.step(2);
    d.step(90, { move: 1, jumpHeld: false }); // key at col 5 opens door at col 8
    d.teleport(px, 224);
    d.step(2);
    d.step(25, { move: 0, jumpHeld: true });
    return { pinata0: d.propsDrawn().pinatas[0]!, drawn: d.pinatasDrawn() };
  }, { px: SANDBOX_PINATAS[0]!.col * TILE + TILE / 2 });

  expect(opened.pinata0).toMatchObject({ frame: 4, look: 'open' });
  expect(opened.drawn).toEqual([true, false, false]);
  expect(errors).toEqual([]);
});

test('GDD-LIFE-03, GDD-WLD-03, GDD-ART-01 0-1 veladora and exit arch draw real art frames and veladora hides on pickup', async ({ page }) => {
  const errors = await boot(page, '/?level=0-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 0);

  const v = LEVEL_0_1.veladora!;
  const exit = LEVEL_0_1.exit!;

  // Step veladora through veladora0 -> veladora1 -> veladora2 -> veladora0 while viewing its ledge from safe floor at col 75.
  const safeX = (v.col + 5) * TILE + TILE / 2;
  const safeY = 14 * TILE;
  const velCheck = await page.evaluate(({ px, py, phaseSteps, phases }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.teleport(px, py);
    const cycle = phaseSteps * phases;
    const align = (cycle - (d.clock() % cycle)) % cycle;
    d.step(align > 0 ? align : 1);
    if (d.clock() % cycle !== 0) d.step(cycle - (d.clock() % cycle));
    const v0 = d.propsDrawn().veladora!;
    d.step(phaseSteps);
    const v1 = d.propsDrawn().veladora!;
    d.step(phaseSteps);
    const v2 = d.propsDrawn().veladora!;
    d.step(phaseSteps);
    const v3 = d.propsDrawn().veladora!;
    return { v0, v1, v2, v3, drawn: d.veladoraDrawn(), cam: d.camera() };
  }, { px: safeX, py: safeY, phaseSteps: PROPS_ART.veladora.phaseSteps, phases: PROPS_ART.veladora.phases });

  expect(velCheck.drawn).toBe(true);
  expect(velCheck.v0).toMatchObject({ frame: 0, look: 'veladora0', visible: true });
  expect(velCheck.v1).toMatchObject({ frame: 1, look: 'veladora1', visible: true });
  expect(velCheck.v2).toMatchObject({ frame: 2, look: 'veladora2', visible: true });
  expect(velCheck.v3).toMatchObject({ frame: 0, look: 'veladora0', visible: true });

  const velSpots = spotsIn(VELADORA_SHEET, PROPS_ART.veladora.frame.w, PROPS_ART.veladora.frame.h, 0, '#D23F42', { size: 2 });
  expect(velSpots.length).toBeGreaterThan(0);
  const velScreenPoints = await clearOfButtons(
    page,
    velSpots.map((s) => ({ x: velCheck.v3.x - velCheck.cam.scrollX + s.dx, y: velCheck.v3.y - velCheck.cam.scrollY + s.dy })),
  );
  expect(velScreenPoints.length).toBeGreaterThan(0);
  const velSpot = velScreenPoints[0]!;

  await frames(page);
  const [velBefore] = await pixelsAt(page, [velSpot]);
  expect(nearHex(velBefore!, '#D23F42', 28)).toBe(true);

  // Collect veladora and move Poncho back to the safe floor so he does not cover the spot.
  const velGone = await page.evaluate(({ vx, vy, px, py }) => {
    const d = window.__PONCHO__!;
    d.teleport(vx, vy);
    d.step(1);
    d.teleport(px, py);
    d.step(1);
    return { drawn: d.veladoraDrawn(), prop: d.propsDrawn().veladora! };
  }, { vx: v.col * TILE + TILE / 2, vy: (v.row + 1) * TILE, px: safeX, py: safeY });

  expect(velGone.drawn).toBe(false);
  expect(velGone.prop.visible).toBe(false);

  await frames(page);
  const [velAfter] = await pixelsAt(page, [velSpot]);
  expect(nearHex(velAfter!, '#D23F42', 28)).toBe(false);

  // Teleport left of exit arch (clear of trigger & Alacrán) and verify desierto0 -> desierto1 -> desierto2 -> desierto0 + timber pixel.
  const exitCheck = await page.evaluate(({ ex, ey, phaseSteps, phases }) => {
    const d = window.__PONCHO__!;
    d.teleport(ex - 36, ey);
    const cycle = phaseSteps * phases;
    const align = (cycle - (d.clock() % cycle)) % cycle;
    d.step(align > 0 ? align : 1);
    if (d.clock() % cycle !== 0) d.step(cycle - (d.clock() % cycle));
    const e0 = d.propsDrawn().exit!;
    d.step(phaseSteps);
    const e1 = d.propsDrawn().exit!;
    d.step(phaseSteps);
    const e2 = d.propsDrawn().exit!;
    d.step(phaseSteps);
    const e3 = d.propsDrawn().exit!;
    return { e0, e1, e2, e3, drawn: d.exitDrawn(), cam: d.camera() };
  }, { ex: exit.x, ey: exit.y, phaseSteps: PROPS_ART.exit.phaseSteps, phases: PROPS_ART.exit.phases });

  expect(exitCheck.drawn).toBe(true);
  expect(exitCheck.e0).toMatchObject({ frame: 0, look: 'desierto0' });
  expect(exitCheck.e1).toMatchObject({ frame: 1, look: 'desierto1' });
  expect(exitCheck.e2).toMatchObject({ frame: 2, look: 'desierto2' });
  expect(exitCheck.e3).toMatchObject({ frame: 0, look: 'desierto0' });

  const exitSpots = spotsIn(EXIT_SHEET, PROPS_ART.exit.frame.w, PROPS_ART.exit.frame.h, 0, '#A86434', { size: 2 });
  expect(exitSpots.length).toBeGreaterThan(0);
  const exitScreenPoints = await clearOfButtons(
    page,
    exitSpots.map((s) => ({
      x: exitCheck.e3.x - exitCheck.cam.scrollX + s.dx,
      y: exitCheck.e3.y - PROPS_ART.exit.frame.h / 2 - exitCheck.cam.scrollY + s.dy,
    })),
  );
  expect(exitScreenPoints.length).toBeGreaterThan(0);
  const exitSpot = exitScreenPoints[0]!;

  await frames(page);
  const [exitPx] = await pixelsAt(page, [exitSpot]);
  expect(nearHex(exitPx!, '#A86434', 28)).toBe(true);
  expect(errors).toEqual([]);
});

test('GDD-WLD-03, GDD-ART-06 mercado and sierra exits draw world-styled frames on canvas', async ({ page }) => {
  const errors = await boot(page, '/?level=2-1');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 0);

  const mercadoExit = LEVEL_2_1.exit!;
  const mercadoCheck = await page.evaluate(({ ex, ey, phaseSteps, phases }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.teleport(ex - 36, ey);
    const cycle = phaseSteps * phases;
    const align = (cycle - (d.clock() % cycle)) % cycle;
    d.step(align > 0 ? align : 1);
    if (d.clock() % cycle !== 0) d.step(cycle - (d.clock() % cycle));
    const e0 = d.propsDrawn().exit!;
    d.step(phaseSteps);
    const e1 = d.propsDrawn().exit!;
    d.step(phaseSteps);
    const e2 = d.propsDrawn().exit!;
    return { e0, e1, e2, cam: d.camera() };
  }, { ex: mercadoExit.x, ey: mercadoExit.y, phaseSteps: PROPS_ART.exit.phaseSteps, phases: PROPS_ART.exit.phases });

  expect(mercadoCheck.e0).toMatchObject({ frame: 3, look: 'mercado0' });
  expect(mercadoCheck.e1).toMatchObject({ frame: 4, look: 'mercado1' });
  expect(mercadoCheck.e2).toMatchObject({ frame: 5, look: 'mercado2' });

  const mercadoSpots = spotsIn(EXIT_SHEET, PROPS_ART.exit.frame.w, PROPS_ART.exit.frame.h, 5, '#E07F8E', { size: 2 });
  expect(mercadoSpots.length).toBeGreaterThan(0);
  const mercadoScreenPoints = await clearOfButtons(
    page,
    mercadoSpots.map((s) => ({
      x: mercadoCheck.e2.x - mercadoCheck.cam.scrollX + s.dx,
      y: mercadoCheck.e2.y - PROPS_ART.exit.frame.h / 2 - mercadoCheck.cam.scrollY + s.dy,
    })),
  );
  expect(mercadoScreenPoints.length).toBeGreaterThan(0);
  await frames(page);
  const [mercadoPx] = await pixelsAt(page, [mercadoScreenPoints[0]!]);
  expect(nearHex(mercadoPx!, '#E07F8E', 28)).toBe(true);

  const sierraErrors = await boot(page, '/?level=3-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 0);

  const sierraExit = LEVEL_3_2.exit!;
  const sierraCheck = await page.evaluate(({ ex, ey, phaseSteps, phases }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.teleport(ex - 28, ey);
    const cycle = phaseSteps * phases;
    const align = (cycle - (d.clock() % cycle)) % cycle;
    d.step(align > 0 ? align : 1);
    if (d.clock() % cycle !== 0) d.step(cycle - (d.clock() % cycle));
    const e0 = d.propsDrawn().exit!;
    d.step(phaseSteps);
    const e1 = d.propsDrawn().exit!;
    d.step(phaseSteps);
    const e2 = d.propsDrawn().exit!;
    return { e0, e1, e2, cam: d.camera() };
  }, { ex: sierraExit.x, ey: sierraExit.y, phaseSteps: PROPS_ART.exit.phaseSteps, phases: PROPS_ART.exit.phases });

  expect(sierraCheck.e0).toMatchObject({ frame: 6, look: 'sierra0' });
  expect(sierraCheck.e1).toMatchObject({ frame: 7, look: 'sierra1' });
  expect(sierraCheck.e2).toMatchObject({ frame: 8, look: 'sierra2' });

  const sierraSpots = spotsIn(EXIT_SHEET, PROPS_ART.exit.frame.w, PROPS_ART.exit.frame.h, 8, '#75614F', { size: 2 });
  expect(sierraSpots.length).toBeGreaterThan(0);
  const sierraScreenPoints = await clearOfButtons(
    page,
    sierraSpots.map((s) => ({
      x: sierraCheck.e2.x - sierraCheck.cam.scrollX + s.dx,
      y: sierraCheck.e2.y - PROPS_ART.exit.frame.h / 2 - sierraCheck.cam.scrollY + s.dy,
    })),
  );
  expect(sierraScreenPoints.length).toBeGreaterThan(0);
  await frames(page);
  const [sierraPx] = await pixelsAt(page, [sierraScreenPoints[0]!]);
  expect(nearHex(sierraPx!, '#75614F', 28)).toBe(true);
  expect([...errors, ...sierraErrors]).toEqual([]);
});

test('GDD-ART-01 unpaused live frames animate hilos and exit arch without debug stepping', async ({ page, isMobile }) => {
  test.skip(isMobile, 'live animation loop check runs on desktop');
  const errors = await boot(page, '/?level=0-1');

  // Unpaused (L-021, L-033): both exit arch and hilos advance frames strictly through live update() calls.
  await page.waitForFunction(
    (hiloPhases) => {
      const p = window.__PONCHO__!.propsDrawn();
      return (p.exit?.frame ?? 0) > 0 && (p.hilos[0]?.frame ?? 0) % hiloPhases > 0;
    },
    PROPS_ART.hilo.phases,
    { timeout: 8000 },
  );

  // Touching an ofrenda live plays the marimba SFX strictly once, not on every animated flame frame.
  const o0 = LEVEL_0_1.ofrendas[0]!;
  await page.evaluate(({ x, y }) => window.__PONCHO__!.teleport(x, y), o0);
  await page.waitForFunction(() => {
    const d = window.__PONCHO__!;
    return d.ofrendas()[0]!.used && d.propsDrawn().ofrendas[0]!.frame > 0 && d.sfx().filter((s) => s === 'ofrenda').length === 1;
  });
  const firstLitFrame = await page.evaluate(() => window.__PONCHO__!.propsDrawn().ofrendas[0]!.frame);
  await page.waitForFunction((prev) => {
    const f = window.__PONCHO__!.propsDrawn().ofrendas[0]!.frame;
    return f > 0 && f !== prev;
  }, firstLitFrame);
  expect(await page.evaluate(() => window.__PONCHO__!.sfx().filter((s) => s === 'ofrenda'))).toEqual(['ofrenda']);
  expect(errors).toEqual([]);
});
