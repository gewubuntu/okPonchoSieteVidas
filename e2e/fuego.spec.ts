import { expect, test, type Page } from '@playwright/test';
import { itemFrame, type PickupLook } from '../src/ui/ponchoLooks';
import { itemAt, pickupLook } from '../src/ui/ponchoPose';
import { boot, pixelsAt, readSheet, spotsIn } from './helpers';

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));

// The sandbox level has a piñata at tile column 23, row 7 (x 368 to 384, underside y = 128) above the 3-tile wall at columns
// 22 and 23 (top y = 176). Poncho in Taco bumps it from the wall top and a chile comes out.
const start = async (page: Page, x: number, y: number) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(
    ({ px, py }) => {
      window.__PONCHO__!.pause(true);
      window.__PONCHO__!.teleport(px, py);
      window.__PONCHO__!.step(2);
    },
    { px: x, py: y },
  );
};

test('GDD-PWR-03 a piñata bumped in Taco releases a chile that stays put, and eating it makes Poncho Fuego', async ({ page }) => {
  await start(page, 372, 176);
  await page.evaluate(() => window.__PONCHO__!.setPower('taco'));
  await page.evaluate(() => window.__PONCHO__!.step(25, { move: 0, jumpHeld: true }));
  const items = await api(page, () => window.__PONCHO__!.itemsDrawn());
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({ kind: 'chile', y: 112 }); // on top of the piñata (row 7, top y = 112)
  expect(items[0]!.frameAt).toEqual(itemAt('chile', items[0]!.x, 112)); // drawn standing on it (GDD-ART-04, L-059)
  const { x } = items[0]!;
  await page.evaluate(() => window.__PONCHO__!.step(20));
  expect((await api(page, () => window.__PONCHO__!.itemsDrawn()))[0]!.x).toBe(x); // a chile does not walk
  await page.evaluate(({ cx, cy }) => {
    window.__PONCHO__!.teleport(cx, cy);
    window.__PONCHO__!.step(2);
  }, { cx: x, cy: 112 });
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.power())).toBe('fuego');
  expect(await api(page, () => window.__PONCHO__!.itemsDrawn())).toEqual([]);
  expect(await api(page, () => window.__PONCHO__!.heldPowerDrawn())).toBe('fuego');
  expect(await api(page, () => window.__PONCHO__!.hudPowerDrawn())).toBe('fuego');
});

test('GDD-PWR-03 a Fuego press spits a fireball that flies, bounces and is drawn where it is', async ({ page }) => {
  await start(page, 300, 224); // open floor between the pit and the spikes: nothing in the way of the first few px
  await page.evaluate(() => window.__PONCHO__!.setPower('fuego'));
  await page.evaluate(() => window.__PONCHO__!.step(1, { move: 0, jumpHeld: false, fuego: true }));
  await page.evaluate(() => window.__PONCHO__!.step(4));
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.fireballs())).toBe(1);
  await page.waitForFunction(() => window.__PONCHO__!.fireballsDrawn() === 1);
  const [f] = await api(page, () => window.__PONCHO__!.fireballAt());
  expect(f!.x).toBeGreaterThan(300 + 9);
  const [core] = await pixelsAt(page, [{ x: f!.x, y: f!.y - 3 }]);
  expect(core!.r).toBeGreaterThan(200); // the yellow core, 255 226 122
  expect(core!.g).toBeGreaterThan(170);
  expect(core!.b).toBeLessThan(170);
  // The orange ring around the core, 2 px out from the middle of the 6 px ball.
  expect((await pixelsAt(page, around(f!.x + 2.2, f!.y - 3))).some(orange)).toBe(true);
});

test('GDD-PWR-03 only in Fuego: a press in Taco spits nothing', async ({ page }) => {
  await start(page, 120, 224);
  await page.evaluate(() => window.__PONCHO__!.setPower('taco'));
  await page.evaluate(() => window.__PONCHO__!.step(3, { move: 0, jumpHeld: false, fuego: true }));
  expect(await api(page, () => window.__PONCHO__!.fireballs())).toBe(0);
});

type Colour = { r: number; g: number; b: number };
const orange = (c: Colour) => c.r > 200 && c.g > 60 && c.g < 140 && c.b < 90; // the fireball's ring, 232 96 45
const gold = (c: Colour) =>
  (Math.abs(c.r - 249) < 25 && Math.abs(c.g - 194) < 25 && Math.abs(c.b - 60) < 25) || // props-key gold #F9C23C
  (Math.abs(c.r - 255) < 25 && Math.abs(c.g - 230) < 25 && Math.abs(c.b - 120) < 25); // props-key goldLight #FFE678 (not the golden sky, 227 154 72)
const red = (c: Colour) => c.r > 170 && c.g < 90 && c.b < 90; // the chile's red, 210 63 66
/** A few points around a spot, so a pixel that lands on an edge of a small shape still finds it. */
const around = (x: number, y: number) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: x + dx, y: y + dy })));
const anyRed = async (page: Page, x: number, y: number) => (await pixelsAt(page, around(x, y))).some(red);

// GDD-ART-04: where the chile's red is, read from the sheets: in each pickup frame (squares 2 game px across), and in the held frame with
// the chile (1 game px across: the held chile is small); game px from each frame's middle.
const CHILES = readSheet('poncho/chile.png');
const HELD = readSheet('poncho/held.png');
const CHILE_RED = (look: PickupLook) => spotsIn(CHILES, 16, 16, itemFrame('chile', look), '#D23F42', { size: 2 });
const HELD_RED = spotsIn(HELD, 12, 12, itemFrame('held', 'chileHeld'), '#D23F42', { size: 1 }); // L-017: before the check; no failure in 200 CI runs (2026-11-10 to 18)

test('GDD-PWR-03 the chile is painted: on the piñata, in Poncho\'s hand in Fuego (not in Taco), and on the HUD', async ({ page }) => {
  await start(page, 372, 176);
  await page.evaluate(() => window.__PONCHO__!.setPower('taco'));
  await page.evaluate(() => window.__PONCHO__!.step(25, { move: 0, jumpHeld: true }));
  await frames(page);
  const chile = (await api(page, () => window.__PONCHO__!.itemsDrawn()))[0]!;
  // The pickup stands on its feet, its frame's middle `itemAt` (GDD-ART-04), in the bob frame of the run's clock.
  const look = pickupLook('chile', await api(page, () => window.__PONCHO__!.clock()));
  const body = CHILE_RED(look)[0]!;
  const middle = itemAt('chile', chile.x, chile.y);
  expect(chile.frameAt).toEqual(middle); // standing on the piñata, no frame below its feet (L-059)
  expect(await anyRed(page, middle.x + body.dx, middle.y + body.dy)).toBe(true); // the pepper's body
  // Poncho in the empty sky, facing right: the chile in his paw where the taco alone shows the sky.
  await page.evaluate(() => {
    window.__PONCHO__!.teleport(300, 100);
    window.__PONCHO__!.step(2);
  });
  await frames(page);
  const taco = (await api(page, () => window.__PONCHO__!.heldDrawn()))!;
  expect(taco.look).toBe('tacoHeld');
  // Taco: a taco, no chile. The spots of the chile's red where nothing red shows now (not the taco's tomato, nor his own red behind it).
  const clear: { dx: number; dy: number }[] = [];
  for (const s of HELD_RED) if (!(await anyRed(page, taco.x + s.dx, taco.y + s.dy))) clear.push(s);
  expect(clear.length).toBeGreaterThan(0);
  const spot = clear[0]!;
  await page.evaluate(() => {
    window.__PONCHO__!.setPower('fuego');
    window.__PONCHO__!.teleport(300, 100);
    window.__PONCHO__!.step(2);
  });
  await frames(page);
  const both = (await api(page, () => window.__PONCHO__!.heldDrawn()))!;
  expect(both.look).toBe('chileHeld');
  expect(await anyRed(page, both.x + spot.dx, both.y + spot.dy)).toBe(true);
  // The HUD icon, right of the triangles: the taco and the chile in his paw, its middle at (8 + 7 * 13.5 + 6, 8 + 5).
  expect(await anyRed(page, 8 + 7 * 13.5 + 6 + spot.dx, 8 + 5 + spot.dy)).toBe(true);
});

test('GDD-CTL-03 the Fuego button has its flame drawn', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.setPower('fuego'));
  await page.waitForFunction(() => window.__PONCHO__!.touch().buttons.some((b) => b.id === 'fuego'));
  await frames(page);
  const b = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((x) => x.id === 'fuego')!;
  const [flame] = await pixelsAt(page, [{ x: b.x + b.w / 2, y: b.y + b.h / 2 + b.w * 0.08 }]);
  expect(flame!.r - flame!.b).toBeGreaterThan(70); // orange over the dark button, not the dark button itself
});

test('GDD-WLD-05 a key icon on the HUD sits clear of the Fuego icon, to its right', async ({ page }) => {
  await start(page, 88, 224); // on the key at column 5
  await page.evaluate(() => window.__PONCHO__!.setPower('fuego'));
  await page.evaluate(() => window.__PONCHO__!.step(2));
  await frames(page);
  expect(await api(page, () => window.__PONCHO__!.hudKeys())).toBe(1);
  expect((await pixelsAt(page, around(8 + 7 * 13.5 + 34, 8 + 5 - 3))).some(gold)).toBe(true); // the key's ring
  expect((await pixelsAt(page, around(8 + 7 * 13.5 + 24, 8 + 5 - 3))).some(gold)).toBe(false); // not where it was before the chile icon
});
