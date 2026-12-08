// Screenshots of the shared gameplay props (Hilos, Veladora, Ofrenda, Piñata, Exit Arch) for visual review (GDD-ART-01, GDD-ART-05).
// Run with `npm run shots -- e2e/shots/props.spec.ts`; images land in shots/ (not committed).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { TILE } from '../../src/config/tuning';
import { LEVEL_0_1 } from '../../src/levels/level0-1';
import { LEVEL_2_1 } from '../../src/levels/level2-1';
import { LEVEL_3_2 } from '../../src/levels/level3-2';
import { LEVEL_3_3 } from '../../src/levels/level3-3';
import { SANDBOX_PINATAS } from '../../src/levels/sandbox';
import { start } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(250); // L-042: only lets the paused frame render before the picture; nothing is timed
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};

test('GDD-ART-01, GDD-WLD-04, GDD-WLD-05, GDD-PWR-05 sandbox: lit and unlit ofrendas, open and closed pinatas, hilos and special pinata', async ({ page, isMobile }, info) => {
  test.slow();
  await start(page, isMobile, '/?level=sandbox'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);

  // Collect 2 floor hilos, pick up the key, light ofrenda 0, open the door, and bump piñata 0 open in play (L-045).
  const state = await page.evaluate(({ pin0X }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.step(100, { move: 1, jumpHeld: false }); // collects hilos [0] and [1], key at col 5, lights ofrenda[0], opens door at col 8
    d.teleport(pin0X, 224);
    d.step(2);
    d.step(25, { move: 0, jumpHeld: true }); // bumps piñata[0] open
    d.teleport(96, 224); // stand beside lit ofrenda[0] and opened piñata[0], with unlit ofrenda[1] and closed piñata[1] in view
    d.step(2);
    return { hilos: d.hilos(), props: d.propsDrawn() };
  }, { pin0X: SANDBOX_PINATAS[0]!.col * TILE + TILE / 2 });

  expect(state.hilos.taken).toBeGreaterThanOrEqual(2);
  expect(state.props.ofrendas[0]!.frame).toBeGreaterThan(0);
  expect(state.props.ofrendas[1]!.frame).toBe(0);
  expect(state.props.pinatas[0]!.look).toBe('open');
  expect(state.props.pinatas[1]!.look).toMatch(/^normal[01]$/);
  await shot(page, info, 'props-sandbox');

  // Stand on the top-right ledge beside the closed special Chile Fantasma piñata [2].
  const special = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.teleport(406, 6 * 16);
    d.step(2);
    return d.propsDrawn().pinatas[2]!;
  });
  expect(special.look).toMatch(/^special[01]$/);
  await shot(page, info, 'props-special');
});

test('GDD-ART-01, GDD-LIFE-03, GDD-WLD-03 0-1 desert: veladora, hilos, lit ofrenda and exit arch', async ({ page, isMobile }, info) => {
  test.slow();
  await start(page, isMobile, '/?level=0-1'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);

  const v = LEVEL_0_1.veladora!;
  const o2 = LEVEL_0_1.ofrendas[2]!;
  const exit = LEVEL_0_1.exit!;

  // Collect initial hilos in play (L-045), light ofrenda[2], and stand on the veladora ledge beside the veladora.
  const velState = await page.evaluate(({ ox, oy, vx, vy }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.step(60, { move: 1, jumpHeld: false }); // collects floor hilos at cols 4, 5, 6
    d.teleport(ox, oy);
    d.step(1); // lights ofrenda[2]
    d.teleport(vx + 20, vy); // stand on right half of veladora ledge (col 71) without touching veladora at col 70
    d.step(2);
    return { hilos: d.hilos(), props: d.propsDrawn() };
  }, { ox: o2.x, oy: o2.y, vx: v.col * TILE + TILE / 2, vy: (v.row + 1) * TILE });

  expect(velState.hilos.taken).toBeGreaterThanOrEqual(3);
  expect(velState.props.veladora?.visible).toBe(true);
  expect(velState.props.ofrendas[2]!.frame).toBeGreaterThan(0);
  await shot(page, info, 'props-veladora');

  // Stand just before the desert exit arch.
  const exitState = await page.evaluate(({ ex, ey }) => {
    const d = window.__PONCHO__!;
    d.teleport(ex - 36, ey);
    d.step(2);
    return { drawn: d.exitDrawn(), exit: d.propsDrawn().exit! };
  }, { ex: exit.x, ey: exit.y });

  expect(exitState.drawn).toBe(true);
  expect(exitState.exit.look).toMatch(/^desierto[0-2]$/);
  await shot(page, info, 'props-exit-desert');
});

test('GDD-ART-01, GDD-WLD-03, GDD-WLD-05 2-1 mercado and 3-3 sierra cliff-side exit', async ({ page, isMobile }, info) => {
  test.slow();
  await start(page, isMobile, '/?level=2-1'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);

  const mercadoExit = LEVEL_2_1.exit!;
  const mercado = await page.evaluate(({ ex, ey }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.step(60, { move: 1, jumpHeld: false }); // collects floor hilos at cols 5 and 7 (L-045)
    d.teleport(ex - 40, ey); // rooftop before exit arch with hilos and awnings in view
    d.step(2);
    return { hilos: d.hilos(), exit: d.propsDrawn().exit! };
  }, { ex: mercadoExit.x, ey: mercadoExit.y });

  expect(mercado.hilos.taken).toBeGreaterThanOrEqual(2);
  expect(mercado.exit.look).toMatch(/^mercado[0-2]$/);
  await shot(page, info, 'props-mercado');

  // 3-2 Sierra underground silver mine exit arch on the exit ledge.
  await start(page, isMobile, '/?level=3-2'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);

  const minaExit = LEVEL_3_2.exit!;
  const mina = await page.evaluate(({ ex, ey }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.step(30, { move: 1, jumpHeld: false }); // collects initial hilos in play (L-045)
    d.teleport(ex - 32, ey); // standing on the exit ledge before the mine portal
    d.step(2);
    return { drawn: d.exitDrawn(), exit: d.propsDrawn().exit! };
  }, { ex: minaExit.x, ey: minaExit.y });

  expect(mina.drawn).toBe(true);
  expect(mina.exit.look).toMatch(/^sierra[0-2]$/);
  await shot(page, info, 'props-sierra-mina');

  // 3-3 Sierra exit arch right against col 235's cliff wall.
  await start(page, isMobile, '/?level=3-3'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);

  const sierraExit = LEVEL_3_3.exit!;
  const sierra = await page.evaluate(({ ex, ey }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.step(30, { move: 1, jumpHeld: false }); // collects first hilo [3, 33] in play (L-045)
    d.teleport(ex - 28, ey); // standing on bank (col 232) before exit arch at col 234 against col 235 cliff
    d.step(2);
    return { hilos: d.hilos(), drawn: d.exitDrawn(), exit: d.propsDrawn().exit! };
  }, { ex: sierraExit.x, ey: sierraExit.y });

  expect(sierra.hilos.taken).toBeGreaterThanOrEqual(1);
  expect(sierra.drawn).toBe(true);
  expect(sierra.exit.look).toMatch(/^sierra[0-2]$/);
  await shot(page, info, 'props-sierra-exit');
});
