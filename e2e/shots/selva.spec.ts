// Screenshots of the Selva's look, 4-1 Las Ruinas, for visual review (GDD-ART-06): the golden-hour backdrop, the terraces, the stela, the
// lintel, the slab, the tower, the pit's shaft, the ramp and the HUD over the rose band, in lab-4r. Run with `npm run shots`; images land in
// shots/ (not committed). Where things are comes from `src/levels/lab4r.ts` (L-062).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { LIVES_MAX, TILE } from '../../src/config/tuning';
import { LAB_4R_FLOOR_ROW, LAB_4R_LINTEL, LAB_4R_LOWER, LAB_4R_PIT, LAB_4R_RAMP, LAB_4R_SLAB, LAB_4R_SPAWN, LAB_4R_STELA, LAB_4R_TERRACES, LAB_4R_TOWER } from '../../src/levels/lab4r';
import { start } from '../helpers';

const FLOOR_Y = LAB_4R_FLOOR_ROW * TILE;

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine here, only to let the paused frame render before the screenshot
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};

/** Starts lab-4r the device's way (L-045) and pauses it; with `at`, Poncho is put down there (a teleport: the camera cuts) and lands first. */
const open = async (page: Page, isMobile: boolean, at?: { x: number; y: number }) => {
  await start(page, isMobile, '/?level=lab-4r');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate((p) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    if (p) d.teleport(p.x, p.y - 1);
    d.step(20);
  }, at ?? null);
  expect(await page.evaluate(() => window.__PONCHO__!.scenery())).toEqual({ set: 'selva', midKey: 'selva:mid', place: 'ruinas' });
};

const view = (page: Page) => page.evaluate(() => ({ cam: window.__PONCHO__!.camera(), s: window.__PONCHO__!.state() }));

type Cam = Awaited<ReturnType<typeof view>>['cam'];

/** Each tile [column, row] whole inside the 480 x 270 view. */
const expectOnScreen = (cam: Cam, tiles: readonly (readonly [number, number])[]) => {
  for (const [tx, ty] of tiles) {
    expect(tx * TILE - cam.viewX, `${tx},${ty}`).toBeGreaterThanOrEqual(0);
    expect((tx + 1) * TILE - cam.viewX, `${tx},${ty}`).toBeLessThanOrEqual(480);
    expect(ty * TILE - cam.scrollY, `${tx},${ty}`).toBeGreaterThanOrEqual(0);
    expect((ty + 1) * TILE - cam.scrollY, `${tx},${ty}`).toBeLessThanOrEqual(270);
  }
};

const cols = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const LINTEL = cols(LAB_4R_LINTEL.col0, LAB_4R_LINTEL.col1).map((c) => [c, LAB_4R_LINTEL.row] as const);
const STELA = cols(LAB_4R_STELA.row0, LAB_4R_STELA.row1).map((r) => [LAB_4R_STELA.col, r] as const);

test('GDD-ART-06 selva: at the start, the backdrop, the terraces, the stela, the lintel and the decor', async ({ page, isMobile }, info) => {
  await open(page, isMobile);
  const { cam, s } = await view(page);
  expect(s).toMatchObject({ x: LAB_4R_SPAWN.x, y: LAB_4R_SPAWN.y, grounded: true });
  expect(cam.scrollX).toBe(0);
  const t = LAB_4R_TERRACES;
  expectOnScreen(cam, [[t.lowerCol0, t.lowerRow], [t.lowerCol1, t.lowerRow], [t.upperCol0, t.upperRow], ...STELA, ...LINTEL]);
  // Some of the Selva's decor stands on the floor in view: its foot on the floor's top, not on a terrace.
  const plants = await page.evaluate(() => window.__PONCHO__!.plants());
  expect(plants.filter((p) => p.x < 480 && Math.abs(p.y - FLOOR_Y) <= 1).length).toBeGreaterThan(0);
  await shot(page, info, 'selva-start');
});

test('GDD-ART-06 selva: under the lintel, the stela behind', async ({ page, isMobile }, info) => {
  // On the floor at column 24, under the lintel's middle.
  const col = (LAB_4R_LINTEL.col0 + LAB_4R_LINTEL.col1) / 2;
  await open(page, isMobile, { x: col * TILE + TILE / 2, y: FLOOR_Y });
  const { cam, s } = await view(page);
  expect(s).toMatchObject({ y: FLOOR_Y, grounded: true });
  expect(Math.floor(s.x / TILE)).toBe(24);
  expectOnScreen(cam, [...LINTEL, ...STELA]);
  await shot(page, info, 'selva-lintel');
});

test('GDD-ART-06 selva: on the tower\'s top, the slab\'s underside, the steps and the deep masonry', async ({ page, isMobile }, info) => {
  // On the tower's top (row 6, y 96) at column 47.
  const e = LAB_4R_TOWER;
  await open(page, isMobile, { x: 47 * TILE + TILE / 2, y: e.row * TILE });
  const { cam, s } = await view(page);
  expect(s).toMatchObject({ y: e.row * TILE, grounded: true });
  expect(Math.floor(s.x / TILE)).toBe(47);
  // The slab's underside (33, 6), the first step's left top (40, 10) and deep masonry in the tower (45, 9); with them the second step's
  // top and left face and the tower's left face.
  expectOnScreen(cam, [[LAB_4R_SLAB.col0, LAB_4R_SLAB.row1], [e.step1Col0, e.step1Row], [e.col0 + 1, e.row + 3], [e.step2Col0, e.step2Row], [e.step2Col0, e.step2Row + 1], [e.col0, e.row + 1]]);
  await shot(page, info, 'selva-tower');
});

test('GDD-ART-06 selva: at the pit\'s lip, the shaft and both its walls', async ({ page, isMobile }, info) => {
  // Standing on the last floor column before the pit, his box's right edge 1 px short of the lip.
  await open(page, isMobile, { x: LAB_4R_PIT.col0 * TILE - 7, y: FLOOR_Y });
  const { cam, s } = await view(page);
  expect(s).toMatchObject({ y: FLOOR_Y, grounded: true });
  expect(s.x + 6).toBeLessThanOrEqual(LAB_4R_PIT.col0 * TILE);
  expect(s.x + 6).toBeGreaterThan(LAB_4R_PIT.col0 * TILE - 2);
  // The pit's walls' faces under the floor's top, either side of the shaft.
  expectOnScreen(cam, [[LAB_4R_PIT.col0 - 1, LAB_4R_FLOOR_ROW + 1], [LAB_4R_PIT.col1 + 1, LAB_4R_FLOOR_ROW + 1]]);
  await shot(page, info, 'selva-pit');
});

test('GDD-ART-06 selva: on the ramp down to the lower floor', async ({ page, isMobile }, info) => {
  // On the ramp's second tile, between the floor's top (y 208) and the lower floor's (y 240).
  await open(page, isMobile, { x: (LAB_4R_RAMP.col0 + 1) * TILE + TILE / 2, y: FLOOR_Y + TILE });
  const { cam, s } = await view(page);
  expect(s.grounded).toBe(true);
  expect(Math.floor(s.x / TILE)).toBe(LAB_4R_RAMP.col0 + 1);
  expect(s.y).toBeGreaterThan(FLOOR_Y);
  expect(s.y).toBeLessThan(LAB_4R_LOWER.row * TILE);
  // The ramp's four tiles: two on row 13, two on row 14.
  expectOnScreen(cam, cols(LAB_4R_RAMP.col0, LAB_4R_RAMP.col1).map((c) => [c, c - LAB_4R_RAMP.col0 < 2 ? LAB_4R_FLOOR_ROW : LAB_4R_FLOOR_ROW + 1] as const));
  await shot(page, info, 'selva-ramp');
});

test('GDD-UI-01 selva: two lives lost, the HUD over the rose band', async ({ page, isMobile }, info) => {
  await open(page, isMobile);
  // Two falls into the pit, each back at the spawn after the wait and the flip.
  const lost = await page.evaluate(
    ([x, y]) => {
      const d = window.__PONCHO__!;
      for (let k = 0; k < 2; k++) {
        d.teleport(x!, y!);
        for (let i = 0; i < 300 && d.phase() === 'playing'; i++) d.step(1);
        for (let i = 0; i < 300 && d.phase() !== 'playing'; i++) d.step(1);
      }
      d.step(40);
      return d.lives();
    },
    [(LAB_4R_PIT.col0 + 1) * TILE + TILE / 2, FLOOR_Y - TILE],
  );
  expect(lost).toBe(LIVES_MAX - 2);
  const { cam, s } = await view(page);
  expect(s).toMatchObject({ x: LAB_4R_SPAWN.x, y: LAB_4R_SPAWN.y });
  expect(cam.scrollX).toBe(0);
  const outlines = await page.evaluate(() => window.__PONCHO__!.hudOutlines());
  expect(outlines.map((o) => o.filled)).toEqual([true, true, true, true, true, false, false]);
  await shot(page, info, 'selva-lives');
});
