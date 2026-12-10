// Screenshots of the PR 2 shared gameplay props (Spikes, Spring, Platform, Crusher, Door, Key + HUD Key, Fragile Wall, Desert Crumble)
// for visual review (GDD-ART-01, GDD-ART-05, GDD-ART-06, GDD-WLD-05, GDD-UI-01).
// Run with `npm run shots -- e2e/shots/props2.spec.ts`; images land in shots/ (not committed).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { TILE } from '../../src/config/tuning';
import { LEVEL_1_2 } from '../../src/levels/level1-2';
import { LEVEL_1_3 } from '../../src/levels/level1-3';
import { LEVEL_2_2 } from '../../src/levels/level2-2';
import { LEVEL_3_2, LEVEL_3_2_CUTTING_F } from '../../src/levels/level3-2';
import { start } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(250); // L-042: only lets the paused frame render before the picture; nothing is timed
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};

test('GDD-ART-01, GDD-WLD-05, GDD-UI-01 sandbox: all PR 2 props plus key held in HUD', async ({ page, isMobile }, info) => {
  test.slow();
  await start(page, isMobile, '/?level=sandbox'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);

  const state = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.pause(true);
    // Collect floor hilos and pick up the key at col 5 without reaching the door at col 8 (so HUD key shows AND door stays shut).
    for (let i = 0; i < 80 && d.keysHeld() === 0; i++) d.step(1, { move: 1, jumpHeld: false });
    return { hilos: d.hilos(), props2: d.props2() };
  });

  expect(state.hilos.taken).toBeGreaterThanOrEqual(1);
  expect(state.props2.hudKeys.filter((k) => k.visible)).toHaveLength(1);
  expect(state.props2.doors[0]!.every((t) => t.visible)).toBe(true);
  await shot(page, info, 'props2-sandbox');
});

test('GDD-ART-01, GDD-WLD-05 1-2 desert: spring, desert spikes, and crumbling bridge in warning flash', async ({ page, isMobile }, info) => {
  test.slow();
  await start(page, isMobile, '/?level=1-2'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);

  // Spring at col 137 throws onto 3 crumbling tiles (cols 140..142, row 10) over 6 spikes (cols 138..143).
  const bridgeCrumble = LEVEL_1_2.crumbles.find((c) => c.col === 140)!;
  const state = await page.evaluate(({ cx, cy }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.step(30, { move: 1, jumpHeld: false }); // collect initial hilos in play (L-045)
    d.teleport(cx, cy - 1);
    for (let i = 0; i < 30; i++) {
      d.step(1);
      const flashing = d.props2().crumbles.some((c) => c.look === 'flash' && c.visible);
      if (flashing) break;
    }
    return { hilos: d.hilos(), props2: d.props2() };
  }, { cx: bridgeCrumble.col * TILE + TILE / 2, cy: bridgeCrumble.row * TILE });

  expect(state.hilos.taken).toBeGreaterThanOrEqual(3);
  expect(state.props2.crumbles.some((c) => c.look === 'flash' && c.visible)).toBe(true);
  await shot(page, info, 'props2-level1-2');
});

test('GDD-ART-01, GDD-WLD-05 1-3 desert: 1x2 crushers, moving platform, 1x4 door, key and fragile wall', async ({ page, isMobile }, info) => {
  test.slow();
  await start(page, isMobile, '/?level=1-3'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);

  // Corridor crushers at cols 129 & 133, key at col 131, 1x4 door at col 140, fragile wall at col 143.
  const door = LEVEL_1_3.doors[2]!;
  const state = await page.evaluate(({ px, py }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.step(30, { move: 1, jumpHeld: false }); // collect initial hilos in play (L-045)
    d.teleport(px, py);
    d.step(2);
    return { blocks: d.props2().blocks, doors: d.props2().doors, fragiles: d.props2().fragiles };
  }, { px: (door.col - 4) * TILE + TILE / 2, py: (door.row + door.height) * TILE });

  expect(state.blocks[2]!.map((t) => t.look)).toEqual(['top', 'bottom']);
  expect(state.doors[2]!.map((t) => t.look)).toEqual(['top', 'lock', 'mid', 'bottom']);
  expect(state.fragiles.some((f) => f.visible)).toBe(true);
  await shot(page, info, 'props2-level1-3');
});

test('GDD-ART-01, GDD-ART-06, GDD-WLD-05 2-2 mercado spikes and 3-2 sierra spikes', async ({ page, isMobile }, info) => {
  test.slow();
  await start(page, isMobile, '/?level=2-2'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);

  const mSpike = LEVEL_2_2.spikes[0]!;
  const mercado = await page.evaluate(({ px, py }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.step(30, { move: 1, jumpHeld: false });
    d.teleport(px, py);
    d.step(2);
    return d.props2().spikes[0]!;
  }, { px: (mSpike.col - 2) * TILE + TILE / 2, py: (mSpike.row + 1) * TILE });

  expect(mercado).toMatchObject({ frame: 1, look: 'mercado', visible: true });
  await shot(page, info, 'props2-mercado-spikes');

  await start(page, isMobile, '/?level=3-2'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);

  const sSpike = LEVEL_3_2.spikes[0]!;
  const sierra = await page.evaluate(({ px, py }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.step(30, { move: 1, jumpHeld: false });
    d.teleport(px, py);
    d.step(2);
    return d.props2().spikes[0]!;
  }, { px: (sSpike.col - 2) * TILE + TILE / 2, py: LEVEL_3_2_CUTTING_F.row * TILE });

  expect(sierra).toMatchObject({ frame: 2, look: 'sierra', visible: true });
  await shot(page, info, 'props2-sierra-spikes');
});
