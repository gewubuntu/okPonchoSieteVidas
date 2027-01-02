import { expect, test, type Page } from '@playwright/test';
import { TILE } from '../src/config/tuning';
import { LEVEL_5_1, LEVEL_5_1_LAJA, LEVEL_5_1_OFRENDAS, LEVEL_5_1_POOLS, LEVEL_5_1_SILLS } from '../src/levels/level5-1';
import { skyWindows } from '../src/ui/cenoteLook';
import { boot, clearOfButtons, nearHex, pixelsAt, readSheet, start, twoFrames } from './helpers';

// GDD-WLD-26: 5-1 in the real game, on both screens: the dive through the crust, the water, the straws, the well and the exit, and what is drawn
// and heard of them. The rules themselves are unit-tested in `src/sim/` (`dive`, `water`, `laja`, `popote`) and `src/levels/level5-1.test.ts`.
const LEVEL = '/?level=5-1';
const CRUST_X = 32.5 * TILE;
const CRUST_Y = LEVEL_5_1_LAJA.row * TILE;
const SURFACE = LEVEL_5_1_POOLS[1].row0 * TILE;
const OPEN_X = 104 * TILE;

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const put = (page: Page, x: number, y: number) => page.evaluate((p) => window.__PONCHO__!.teleport(p.x, p.y), { x, y });
const go = (page: Page, n: number, jumpHeld = false, move = 0) => page.evaluate((p) => window.__PONCHO__!.step(p.n, { move: p.move, jumpHeld: p.jumpHeld }), { n, jumpHeld, move });
/** The next step on which `sfx` holds this sound, at most `max` steps on. */
const until = (page: Page, sound: string, max: number, jumpHeld = false) =>
  page.evaluate(
    (p) => {
      const d = window.__PONCHO__!;
      const had = d.sfx().filter((s) => s === p.sound).length;
      for (let i = 1; i <= p.max; i++) {
        d.step(1, { move: 0, jumpHeld: p.jumpHeld });
        if (d.sfx().filter((s) => s === p.sound).length > had) return i;
      }
      return -1;
    },
    { sound, max, jumpHeld },
  );
const paused = async (page: Page) => {
  const errors = await boot(page, LEVEL);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('GDD-WLD-25, GDD-MOV-10 the crust holds him as he walks and jumps on it, and a dive goes through it into the water', async ({ page }) => {
  const errors = await paused(page);
  await put(page, CRUST_X, CRUST_Y);
  await go(page, 20);
  expect(await api(page, () => window.__PONCHO__!.state())).toMatchObject({ grounded: true, y: CRUST_Y });
  await go(page, 14, true); // a jump, held
  await go(page, 60);
  expect(await api(page, () => window.__PONCHO__!.state())).toMatchObject({ grounded: true, y: CRUST_Y });
  expect((await api(page, () => window.__PONCHO__!.cenote()))!.crusts).toEqual([true, true, true, true]);
  await go(page, 18, true);
  await go(page, 1);
  await go(page, 2, true); // the tap
  expect(await until(page, 'dive', 3)).toBeGreaterThan(0);
  await go(page, 6);
  expect(await api(page, () => ({ look: window.__PONCHO__!.ponchoSprite().look, lines: window.__PONCHO__!.cenote()!.diveLines > 0 }))).toEqual({ look: 'flip4', lines: true });
  expect(await until(page, 'crust', 20)).toBeGreaterThan(0);
  expect((await api(page, () => window.__PONCHO__!.cenote()))!.crusts).toEqual([false, true, true, true]);
  await go(page, 12);
  expect((await api(page, () => window.__PONCHO__!.state())).swimming).toBe(true);
  expect(errors).toEqual([]);
});

test('GDD-WLD-24 jump held under water opens his poncho and throws him out higher than a jump goes, the claw stays in, and he is seen in the water', async ({ page }) => {
  const errors = await paused(page);
  await put(page, OPEN_X, SURFACE - 100);
  await go(page, 8);
  await go(page, 2, true);
  expect(await until(page, 'splash', 40)).toBeGreaterThan(0);
  expect((await api(page, () => window.__PONCHO__!.cenote()))!.fx).toContain('splash');
  await go(page, 24);
  const swings = await api(page, () => window.__PONCHO__!.swings());
  await page.evaluate(() => window.__PONCHO__!.step(3, { move: 0, jumpHeld: false, claw: true }));
  expect(await api(page, () => window.__PONCHO__!.swings())).toBe(swings);
  const under = await api(page, () => window.__PONCHO__!.state());
  expect(under.swimming).toBe(true);
  await go(page, 6, true);
  const drawn = await api(page, () => window.__PONCHO__!.ponchoSprite());
  expect(drawn.look).toMatch(/^glide/);
  // The water beside him on the real picture: teal, neither the night nor the backdrop.
  await twoFrames(page);
  const view = await api(page, () => window.__PONCHO__!.camera());
  const [water] = await pixelsAt(page, [{ x: drawn.centerX - view.viewX + 60, y: drawn.bottom - view.viewY - 24 }]);
  expect(water!.b, JSON.stringify(water)).toBeGreaterThan(water!.r + 40);
  expect(water!.g, JSON.stringify(water)).toBeGreaterThan(water!.r + 40);
  expect(await until(page, 'breach', 60, true)).toBeGreaterThan(0);
  const top = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    let y = Infinity;
    for (let i = 0; i < 90; i++) {
      d.step(1, { move: 0, jumpHeld: true });
      y = Math.min(y, d.state().y);
    }
    return y;
  });
  // GDD-WLD-24: a jump from the surface is a hop of 2.5 tiles; this dive throws him over four.
  expect((SURFACE - top) / TILE).toBeGreaterThan(4);
  expect(errors).toEqual([]);
});

test('GDD-WLD-24 played live: a tap over the pool dives, and the button held brings him up and out', async ({ page, isMobile }) => {
  const errors = await start(page, isMobile, LEVEL);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await put(page, OPEN_X, SURFACE - 160);
  await page.keyboard.press('Space', { delay: 20 });
  await page.waitForFunction(() => window.__PONCHO__!.state().swimming === true);
  await page.keyboard.down('Space');
  await page.waitForFunction(() => window.__PONCHO__!.sfx().includes('breach'));
  await page.keyboard.up('Space');
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(7);
  expect(errors).toEqual([]);
});

test('GDD-WLD-29 a cluster of straws rings as he comes near, breaks at a touch and hangs again after the lost life', async ({ page }) => {
  const errors = await paused(page);
  // In the first straws' pool, deep enough to be thrown into them.
  await put(page, 139.5 * TILE, LEVEL_5_1_POOLS[2].row0 * TILE + 110);
  await go(page, 40);
  expect((await api(page, () => window.__PONCHO__!.cenote()))!.straws).toEqual([true, true, true]);
  expect(await until(page, 'ring', 90, true)).toBeGreaterThan(0);
  expect(await until(page, 'straws', 60, true)).toBeGreaterThan(0);
  expect(await api(page, () => ({ lives: window.__PONCHO__!.lives(), ...window.__PONCHO__!.cenote()! }))).toMatchObject({ lives: 6, straws: [false, true, true], fx: ['shards'] });
  await go(page, 120);
  expect((await api(page, () => window.__PONCHO__!.cenote()))!.straws).toEqual([true, true, true]);
  expect(errors).toEqual([]);
});

test('GDD-WLD-26 the well: one dive through its three crusts; then the water carries him along with nothing held', async ({ page }) => {
  const errors = await paused(page);
  await put(page, 181 * TILE, LEVEL_5_1_SILLS[2].row * TILE - 50);
  await go(page, 8);
  await go(page, 2, true);
  await go(page, 60);
  expect((await api(page, () => window.__PONCHO__!.cenote()))!.crusts).toEqual([true, false, false, false]);
  await go(page, 60);
  const from = (await api(page, () => window.__PONCHO__!.state())).x;
  await go(page, 60);
  // 60 px/s for a second.
  expect((await api(page, () => window.__PONCHO__!.state())).x - from).toBeCloseTo(60, 0);
  expect(errors).toEqual([]);
});

test('GDD-WLD-26 5-1 is built ahead of its place: an ofrenda and its exit are played, and nothing of it is saved', async ({ page }) => {
  const errors = await paused(page);
  const saved = () => api(page, () => localStorage.getItem('poncho-siete-vidas'));
  const before = await saved();
  const [ofrenda] = LEVEL_5_1_OFRENDAS;
  await put(page, ofrenda!.x, ofrenda!.y);
  await go(page, 10);
  await put(page, LEVEL_5_1.exit!.x - 30, LEVEL_5_1.exit!.y);
  await go(page, 40, false, 1);
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('clear');
  await go(page, 200);
  expect(await saved()).toBe(before);
  expect(errors).toEqual([]);
});

// GDD-ART-06, GDD-TEC-03: the four layers of the scenery are cut into panes, each shown only while it is in view. So each is looked for on the screen, in the colours its
// picture has there, at the spawn and where the camera has gone on.
const LAYERS = ['rock', 'back', 'near', 'far'] as const;
type Layer = (typeof LAYERS)[number];
const ART = { rock: readSheet('cenote/rock-boca.png'), back: readSheet('cenote/back-boca.png'), near: readSheet('cenote/near-boca.png'), far: readSheet('cenote/far-boca.png') };
/** Where something is drawn over the layers, with a margin: the water, and the windows of open sky. */
const OVER = [
  ...LEVEL_5_1_POOLS.map((p) => ({ x: p.col0 * TILE, y: p.row0 * TILE, w: (p.col1 - p.col0 + 1) * TILE, h: (p.row1 - p.row0 + 1) * TILE })),
  ...skyWindows(LEVEL_5_1),
];
/** The screen's top left corner in the level, and each strip's own place behind it, game px. */
interface View { readonly x: number; readonly y: number; readonly far: { readonly x: number; readonly y: number }; readonly near: { readonly x: number; readonly y: number } }
/** The layer seen at a point of the level, in front of all others, and its colour there; null where it is not the same 1 px around. */
function layerAt(x: number, y: number, view: View): { layer: Layer; colour: string } | null {
  if (OVER.some((r) => x > r.x - 12 && x < r.x + r.w + 12 && y > r.y - 12 && y < r.y + r.h + 12)) return null;
  const spots = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => {
    const px = (name: Layer): [number, number] =>
      name === 'rock' || name === 'back' ? [x + dx, y + dy] : [Math.floor(x + dx - view.x + view[name].x) % ART[name].width, Math.floor(y + dy - view.y - view[name].y)];
    const layer = LAYERS.find((name) => ART[name].alpha(...px(name)) > 0)!;
    return { layer, colour: ART[layer].alpha(...px(layer)) === 255 ? ART[layer].at(...px(layer)) : null };
  }));
  const { layer, colour } = spots[4]!;
  return colour !== null && spots.every((s) => s.layer === layer && s.colour === colour) ? { layer, colour } : null;
}

test('GDD-ART-06, GDD-TEC-03 the rock, what stands still behind it and the two strips of cave are on the screen, at the spawn and further on', async ({ page }) => {
  const errors = await paused(page);
  const spots: readonly { x: number; y: number; least: Partial<Record<Layer, number>> }[] = [
    { ...LEVEL_5_1.spawn, least: { rock: 200 } }, // under the open sky, which hides the strips
    { x: 66 * TILE, y: 12 * TILE, least: { rock: 50, back: 20, near: 20, far: 50 } },
  ];
  for (const { x, y, least } of spots) {
    await put(page, x, y);
    await go(page, 4);
    await twoFrames(page);
    const view: View = await api(page, () => {
      const d = window.__PONCHO__!;
      const [camera, along, top] = [d.camera(), d.backdrop(), d.backdropLayout()];
      return { x: camera.viewX, y: camera.viewY, far: { x: along.mountains, y: top.mountainsY }, near: { x: along.desert, y: top.desertY } };
    });
    // A point every 8 px, under the HUD and clear of Poncho.
    const grid = Array.from({ length: 59 * 28 }, (_, i) => ({ x: 8 + (i % 59) * 8, y: 44 + Math.floor(i / 59) * 8 })).filter((p) => Math.hypot(p.x + view.x - x, p.y + view.y - y) > 50);
    const points = (await clearOfButtons(page, grid)).flatMap((p) => {
      const at = layerAt(Math.floor(p.x + view.x), Math.floor(p.y + view.y), view);
      return at ? [{ ...p, ...at }] : [];
    });
    const colours = await pixelsAt(page, points);
    for (const [layer, atLeast] of Object.entries(least)) {
      const right = points.flatMap((p, i) => (p.layer === layer ? [nearHex(colours[i]!, p.colour, 8)] : []));
      expect(right.length, `points of ${layer} at ${x}`).toBeGreaterThan(atLeast);
      // A few may have a straw or an item over them.
      expect(right.filter(Boolean).length / right.length, `${layer} as drawn at ${x}`).toBeGreaterThan(0.95);
    }
  }
  expect(errors).toEqual([]);
});
