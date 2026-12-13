// Screenshots of the liana drawn in the game (GDD-WLD-19, GDD-ART-06), for visual review, in its lab lab-4l: the stations at rest, Poncho
// hanging at the bottom of a swing and at its forward turn (step 30), on the right on station 2 and, caught moving left, on the left on
// station 3, a liana settling after a let-go, the chain, the high ledge and the wall-kick catch.
// Run with `npm run shots`; images land in shots/ (not committed). Where things are comes from `src/levels/lab4l.ts` (L-062). A hanging
// shot hangs him at step k - 20 of the swing and steps 20, so the camera settles and the swing is at step k when shot.
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { LIANA, TILE } from '../../src/config/tuning';
import { LAB_4L_DENTIL_ROW, LAB_4L_DENTILS, LAB_4L_FLOOR_ROW, LAB_4L_LEDGE, LAB_4L_LIANAS, LAB_4L_OFRENDAS } from '../../src/levels/lab4l';
import { start } from '../helpers';

const FLOOR_Y = LAB_4L_FLOOR_ROW * TILE;
/** On the floor half way between the first two stations (x 376). */
const BETWEEN_STATIONS = (LAB_4L_LIANAS[0]!.x + LAB_4L_LIANAS[1]!.x) / 2;
/** On the floor half way between the ledge's right face and the kick's liana (x 1868). */
const BEFORE_KICK = ((LAB_4L_LEDGE.col1 + 1) * TILE + LAB_4L_LIANAS[6]!.x) / 2;

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // L-042: real time is fine here, only to let the paused frame render before the screenshot
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};

/** Starts lab-4l the device's way (L-045) and pauses it; with `at`, Poncho is put down there (a teleport: the camera cuts) and lands first. */
const open = async (page: Page, isMobile: boolean, at?: { x: number; y: number }) => {
  const errors = await start(page, isMobile, '/?level=lab-4l');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate((p) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    if (p) d.teleport(p.x, p.y - 1);
    d.step(20);
  }, at ?? null);
  expect(errors).toEqual([]);
};

/** Poncho hanging on liana `i` at step `k` of its swing to the side `dir`: hung at step k - 20 (mod 120), then 20 steps. */
const hangAt = (page: Page, i: number, k: number, dir: 1 | -1) =>
  page.evaluate(
    (p) => {
      const d = window.__PONCHO__!;
      d.hangOn(p.i, p.from, p.dir);
      d.step(20);
    },
    { i, from: (k - 20 + LIANA.periodSteps) % LIANA.periodSteps, dir },
  );

const view = (page: Page) => page.evaluate(() => ({ cam: window.__PONCHO__!.camera(), s: window.__PONCHO__!.state(), lianas: window.__PONCHO__!.lianas() }));
type View = Awaited<ReturnType<typeof view>>;

/** A point inside the 480 x 270 view. */
const expectPointOnScreen = (cam: View['cam'], p: { x: number; y: number }, what: string) => {
  expect(p.x - cam.viewX, what).toBeGreaterThanOrEqual(0);
  expect(p.x - cam.viewX, what).toBeLessThanOrEqual(480);
  expect(p.y - cam.scrollY, what).toBeGreaterThanOrEqual(0);
  expect(p.y - cam.scrollY, what).toBeLessThanOrEqual(270);
};
/** Each named liana's anchor and drawn grip inside the view. */
const expectLianasOnScreen = (v: View, indices: readonly number[]) => {
  for (const i of indices) {
    expectPointOnScreen(v.cam, v.lianas[i]!.anchor, `liana ${i} anchor`);
    expectPointOnScreen(v.cam, v.lianas[i]!.drawn.grip, `liana ${i} grip`);
  }
};
/** Each tile [column, row] whole inside the view. */
const expectTilesOnScreen = (cam: View['cam'], tiles: readonly (readonly [number, number])[]) => {
  for (const [tx, ty] of tiles) {
    expectPointOnScreen(cam, { x: tx * TILE, y: ty * TILE }, `${tx},${ty}`);
    expectPointOnScreen(cam, { x: (tx + 1) * TILE, y: (ty + 1) * TILE }, `${tx},${ty}`);
  }
};

test('GDD-WLD-19 liana: the first two stations at rest under the frieze and its dentils', async ({ page, isMobile }, info) => {
  await open(page, isMobile, { x: BETWEEN_STATIONS, y: FLOOR_Y });
  const v = await view(page);
  expect(v.s).toMatchObject({ x: BETWEEN_STATIONS, y: FLOOR_Y, grounded: true });
  expect(v.lianas[0]!.phase).toBe('free');
  expect(v.lianas[1]!.phase).toBe('free');
  expectLianasOnScreen(v, [0, 1]);
  // The dentils between the two stations, under the frieze.
  expectTilesOnScreen(v.cam, LAB_4L_DENTILS.filter((c) => c > 16 && c < 30).map((c) => [c, LAB_4L_DENTIL_ROW] as const));
  await shot(page, info, 'liana-stations');
});

test('GDD-WLD-19 liana: hanging at the bottom of station 2, facing right', async ({ page, isMobile }, info) => {
  await open(page, isMobile);
  await hangAt(page, 1, 0, 1);
  const v = await view(page);
  expect(v.s.liana).toBe(1);
  expect(v.s.facing).toBe(1);
  expect(v.lianas[1]).toMatchObject({ phase: 'held', k: 0, dir: 1 });
  expectLianasOnScreen(v, [1]);
  await shot(page, info, 'liana-hang-bottom');
});

test('GDD-WLD-19 liana: hanging at the forward turn of station 2, facing right', async ({ page, isMobile }, info) => {
  await open(page, isMobile);
  await hangAt(page, 1, 30, 1);
  const v = await view(page);
  expect(v.s.liana).toBe(1);
  expect(v.lianas[1]).toMatchObject({ phase: 'held', k: 30, dir: 1 });
  // The turn: 64 px x sin 45° = 45.3 px right of the anchor.
  expect(v.lianas[1]!.grip.x - v.lianas[1]!.anchor.x).toBeCloseTo(45.25, 1);
  expectLianasOnScreen(v, [1]);
  await shot(page, info, 'liana-hang-turn');
});

test('GDD-WLD-19 liana: hanging at the forward turn of station 3 caught moving left, facing left', async ({ page, isMobile }, info) => {
  await open(page, isMobile);
  await hangAt(page, 2, 30, -1);
  const v = await view(page);
  expect(v.s.liana).toBe(2);
  expect(v.s.facing).toBe(-1);
  expect(v.lianas[2]).toMatchObject({ phase: 'held', k: 30, dir: -1 });
  // The forward turn of a swing to the left: 80 px x sin 45° = 56.6 px left of the anchor.
  expect(v.lianas[2]!.anchor.x - v.lianas[2]!.grip.x).toBeCloseTo(56.57, 1);
  expectLianasOnScreen(v, [2]);
  await shot(page, info, 'liana-hang-turn-left');
});

test('GDD-WLD-19 liana: station 2 settling after a let-go, Poncho in the air ahead of it', async ({ page, isMobile }, info) => {
  await open(page, isMobile);
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.hangOn(1, 9, 1);
    d.step(1, { move: 0, jumpHeld: true }); // the let-go, on step 10 of the swing
    d.step(10, { move: 0, jumpHeld: true });
  });
  const v = await view(page);
  expect(v.s.liana).toBeUndefined();
  expect(v.s.grounded).toBe(false);
  expect(v.s.x).toBeGreaterThan(LAB_4L_LIANAS[1]!.x);
  expect(v.lianas[1]).toMatchObject({ phase: 'settling', k: 10, s: 10 });
  expectLianasOnScreen(v, [1]);
  await shot(page, info, 'liana-settling');
});

test('GDD-WLD-19 liana: hanging on the chain\'s first liana, the second in view', async ({ page, isMobile }, info) => {
  await open(page, isMobile);
  await hangAt(page, 3, 20, 1);
  const v = await view(page);
  expect(v.s.liana).toBe(3);
  expect(v.lianas[3]).toMatchObject({ phase: 'held', k: 20, dir: 1 });
  expectLianasOnScreen(v, [3, 4]);
  await shot(page, info, 'liana-chain');
});

test('GDD-WLD-19 liana: hanging on the ledge\'s liana, the ledge\'s top and its ofrenda in view', async ({ page, isMobile }, info) => {
  await open(page, isMobile);
  await hangAt(page, 5, 25, 1);
  const v = await view(page);
  expect(v.s.liana).toBe(5);
  expect(v.lianas[5]).toMatchObject({ phase: 'held', k: 25, dir: 1 });
  expectLianasOnScreen(v, [5]);
  const l = LAB_4L_LEDGE;
  expectTilesOnScreen(v.cam, [[l.col0, l.row], [l.col1, l.row]]);
  const ofrenda = LAB_4L_OFRENDAS.find((o) => o.y === l.row * TILE)!;
  expectPointOnScreen(v.cam, ofrenda, 'the ledge\'s ofrenda');
  await shot(page, info, 'liana-ledge');
});

test('GDD-WLD-19 liana: on the floor between the ledge\'s right face and the kick\'s liana', async ({ page, isMobile }, info) => {
  await open(page, isMobile, { x: BEFORE_KICK, y: FLOOR_Y });
  const v = await view(page);
  expect(v.s).toMatchObject({ x: BEFORE_KICK, y: FLOOR_Y, grounded: true });
  expect(v.lianas[6]!.phase).toBe('free');
  expectLianasOnScreen(v, [6]);
  // The ledge's right face, from its top to the floor.
  const l = LAB_4L_LEDGE;
  expectTilesOnScreen(v.cam, [[l.col1, l.row], [l.col1, LAB_4L_FLOOR_ROW - 1]]);
  await shot(page, info, 'liana-kick');
});
