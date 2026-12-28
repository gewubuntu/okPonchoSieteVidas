import { expect, test, type Page } from '@playwright/test';
import { TILE } from '../src/config/tuning';
import { LEVEL_3_1, LEVEL_3_1_GROUND } from '../src/levels/level3-1';
import { kindOf } from '../src/sim/enemy';
import { HILO_HUD } from '../src/ui/hiloCounter';
import { textLayers } from '../src/ui/pixelFont';
import { boot, clearOfButtons, hideButtons, nearHex, pixelsAt, start } from './helpers';

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));

/** How far a pixel's colour is from a colour (r, g, b). */
const near = (c: { r: number; g: number; b: number }, to: [number, number, number]) => Math.hypot(c.r - to[0], c.g - to[1], c.b - to[2]);

// The sandbox has 20 hilos. The first is on the floor in tile column 4 (middle x 72, y 216), 16 px right of the spawn; the second
// is in column 6 (x 104), on the other side of the key at column 5.

/** Paused after boot with Poncho on the floor at x = 56, a few steps in, short of the first hilo. */
const atFirst = async (page: Page) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => {
    window.__PONCHO__!.pause(true);
    window.__PONCHO__!.teleport(56, 224);
    window.__PONCHO__!.step(2);
  });
};
/** Runs right one step at a time until Poncho is past x = 72, which takes the first hilo and not yet the second. */
const pastFirst = (page: Page) =>
  page.evaluate(() => {
    for (let i = 0; i < 60 && window.__PONCHO__!.state().x <= 72; i++) window.__PONCHO__!.step(1, { move: 1, jumpHeld: false });
  });

test('GDD-WLD-04 walking into a hilo collects it: it leaves the level and the counter goes up', async ({ page }) => {
  await atFirst(page);
  expect(await api(page, () => window.__PONCHO__!.hilos())).toEqual({ taken: 0, total: 20, drawn: 20, faded: 0 });
  expect((await api(page, () => window.__PONCHO__!.hudHilos())).text).toBe('0/20');
  await pastFirst(page);
  expect(await api(page, () => window.__PONCHO__!.hilos())).toEqual({ taken: 1, total: 20, drawn: 19, faded: 0 });
  expect((await api(page, () => window.__PONCHO__!.hudHilos())).text).toBe('1/20');
});

test('GDD-LIFE-02 a lost life keeps collected hilos', async ({ page }) => {
  await atFirst(page);
  await pastFirst(page);
  await page.evaluate(() => window.__PONCHO__!.teleport(262, 170)); // into the pit, clear of the hilo over its middle (x 244 to 252) and of the ledge and platform above
  await page.evaluate(() => window.__PONCHO__!.step(140));
  expect(await api(page, () => window.__PONCHO__!.phase())).toBe('playing');
  expect(await api(page, () => window.__PONCHO__!.lives())).toBe(6);
  expect(await api(page, () => window.__PONCHO__!.hilos())).toEqual({ taken: 1, total: 20, drawn: 19, faded: 0 });
  expect((await api(page, () => window.__PONCHO__!.hudHilos())).text).toBe('1/20');
});

test('GDD-WLD-04 a hilo is drawn in its colour and gone once collected', async ({ page }) => {
  await atFirst(page);
  // The first hilo is red (#D23F42, [210, 63, 66]) and sits on the far desert's sand (the strip's checker of #E8B87A and #D19A5E, GDD-ART-06) once gone.
  // Its middle drawing pixel (12, 12) is pure base thread colour on all 3 phases. With the arrow buttons the phone's Right button lies over it
  // (GDD-CTL-03), so the picture is read with the buttons' layer hidden (L-018).
  const spot = { x: 72, y: 216 };
  await hideButtons(page);
  await frames(page);
  const [before] = await pixelsAt(page, [spot]);
  expect(near(before!, [210, 63, 66])).toBeLessThan(Math.min(near(before!, [232, 184, 122]), near(before!, [209, 154, 94])));
  expect(near(before!, [210, 63, 66])).toBeLessThan(40);
  await pastFirst(page);
  await page.evaluate(() => window.__PONCHO__!.teleport(300, 100)); // out of the way, so he is not drawn over the spot
  await page.evaluate(() => window.__PONCHO__!.step(1));
  await frames(page);
  const [after] = await pixelsAt(page, [spot]);
  expect(Math.min(near(after!, [232, 184, 122]), near(after!, [209, 154, 94]))).toBeLessThan(near(after!, [210, 63, 66]));
});

test('GDD-UI-01 the counter is top-right, left of the pause button on touch', async ({ page, isMobile }) => {
  await atFirst(page);
  const hud = await api(page, () => window.__PONCHO__!.hudHilos());
  expect(hud.top).toBe(9); // GDD-ART-07: the capitals' top
  const touch = await api(page, () => window.__PONCHO__!.touch());
  if (isMobile) {
    const pause = touch.buttons.find((b) => b.id === 'pause')!;
    expect(touch.visible).toBe(true);
    // The pause button is on the bar beside the picture (GDD-CTL-03), so the counter stops at the picture's edge, 480 - 8: the nearer of the two.
    expect(hud.right).toBe(Math.min(472, pause.x - 6));
  } else {
    expect(hud.right).toBe(472);
  }
  // "0/20" is 26 px wide: the 12 px spool's left edge 16 px left of the text's, so its middle 26 + 10 left of the right edge.
  expect(hud.iconX).toBe(hud.right - 36);
});

test('GDD-UI-01 the counter updates in real play', async ({ page }) => {
  // Unpaused (L-021): nothing but the scene's own frames redraws the counter.
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.teleport(56, 224));
  expect((await api(page, () => window.__PONCHO__!.hudHilos())).text).toBe('0/20');
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(() => window.__PONCHO__!.hudHilos().text === '1/20');
  await page.keyboard.up('ArrowRight');
  expect((await api(page, () => window.__PONCHO__!.hilos())).taken).toBeGreaterThanOrEqual(1);
});

/** The middle of 3-1's tile column `col`, and the top row of its ground there. */
const mid = (col: number) => col * TILE + TILE / 2;
const groundRow = (col: number): number => LEVEL_3_1_GROUND.find((s) => col >= s.col0 && col <= s.col1)!.row;
/**
 * The colours of the screenshot's pixels over a box of the game (game px, `x1` and `y1` left out), row by row at the screenshot's own
 * scale, and the screenshot's px per game px (`k`).
 */
async function screenBox(page: Page, area: { x0: number; y0: number; x1: number; y1: number }) {
  const canvas = (await page.locator('canvas').boundingBox())!;
  const png = await page.screenshot();
  return page.evaluate(
    async ({ b64, c, area: box }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const cv = document.createElement('canvas');
      [cv.width, cv.height] = [img.width, img.height];
      const ctx = cv.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const k = (c.width / 480) * (img.width / window.innerWidth); // screenshot px per game px
      const at = (gx: number, gy: number) => [Math.round(c.x * (img.width / window.innerWidth) + gx * k), Math.round(c.y * (img.width / window.innerWidth) + gy * k)] as const;
      const [sx0, sy0] = at(box.x0, box.y0);
      const [sx1, sy1] = at(box.x1, box.y1);
      const data = ctx.getImageData(sx0, sy0, sx1 - sx0, sy1 - sy0).data;
      const px = Array.from({ length: sy1 - sy0 }, (_r, y) => Array.from({ length: sx1 - sx0 }, (_c, x) => ({ r: data[(y * (sx1 - sx0) + x) * 4]!, g: data[(y * (sx1 - sx0) + x) * 4 + 1]!, b: data[(y * (sx1 - sx0) + x) * 4 + 2]! })));
      return { k, px };
    },
    { b64: png.toString('base64'), c: canvas, area },
  );
}

type Rect = { x: number; y: number; w: number; h: number };
const within = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

type Part = 'fill' | 'outline' | null;

/**
 * Where a text drawn in the pixel font puts its ink, with its capitals' top at `top` and its right edge at `right` (game px, a font px a game
 * px): the middle of every font px of its box and of the 1 px round it, with what is there, and the middle of every 2 x 2 block of its fill.
 */
function textSpots(text: string, right: number, top: number) {
  const drawn = textLayers([text], {});
  const left = right - drawn.box.w / 2;
  const rects = (part: 'fill' | 'outline') => drawn.layers.find((l) => l.part === part)!.rects;
  // The layers are in drawing px from the box's top left, 2 a game px: the middle of font px (fx, fy) is at its drawing px 2 fx + 1.
  const partAt = (fx: number, fy: number): Part => (rects('fill').some((r) => within(r, 2 * fx + 1, 2 * fy + 1)) ? 'fill' : rects('outline').some((r) => within(r, 2 * fx + 1, 2 * fy + 1)) ? 'outline' : null);
  const spots: { x: number; y: number; part: Part }[] = [];
  const blocks: { x: number; y: number }[] = [];
  for (let fy = -1; fy <= drawn.box.h / 2; fy++) {
    for (let fx = -1; fx <= drawn.box.w / 2; fx++) {
      spots.push({ x: left + fx + 0.5, y: top + fy + 0.5, part: partAt(fx, fy) });
      if ([partAt(fx, fy), partAt(fx + 1, fy), partAt(fx, fy + 1), partAt(fx + 1, fy + 1)].every((p) => p === 'fill')) blocks.push({ x: left + fx + 1, y: top + fy + 1 });
    }
  }
  return { spots, blocks };
}

test('GDD-ART-07 the hilo counter is crisp cream with an ink outline, at its place', async ({ page, isMobile }) => {
  // In 3-1 at the lower pen, where the buttress's pale rock is behind the counter, reached as its screenshot scenario does: the arc's four
  // hilos taken over the flat, then a few tiles before the pen's Alacrán.
  await start(page, isMobile, '/?level=3-1');
  const taken = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.pause(true);
    for (let i = 0; i < 30 && !d.state().grounded; i++) d.step(1);
    let [jumped, air] = [false, false];
    for (let i = 0; i < 300 && !(air && d.state().grounded); i++) {
      if (!jumped && d.state().x >= 92) jumped = true;
      d.step(1, { move: 1, jumpHeld: jumped });
      air ||= !d.state().grounded;
    }
    d.step(10);
    return d.hilos().taken;
  });
  expect(taken).toBe(4);
  const pen = Math.floor(LEVEL_3_1.enemies.find((e) => kindOf(e) === 'alacran' && Math.floor(e.x / TILE) === 157)!.x / TILE) - 7;
  const stood = await page.evaluate(
    ([x, y, to]) => {
      const d = window.__PONCHO__!;
      d.teleport(x!, y! - 1);
      for (let i = 0; i < 30 && !d.state().grounded; i++) d.step(1);
      for (let i = 0; i < 300 && d.state().x < to!; i++) d.step(1, { move: 1, jumpHeld: false });
      for (let i = 0; i < 30 && d.state().vx !== 0; i++) d.step(1);
      return d.state();
    },
    [mid(pen - 3), groundRow(pen - 3) * TILE, mid(pen)],
  );
  expect(stood).toMatchObject({ grounded: true, y: groundRow(pen) * TILE });
  const hud = await api(page, () => window.__PONCHO__!.hudHilos());
  // "4/50" is 26 px wide (glyphs 6, 5, 6 and 6 with 1 px between), so the 12 px spool's middle is 26 + 4 + 6 left of the right edge.
  expect(hud).toEqual({ text: '4/50', right: 472, top: 9, iconX: 436 });
  // Unpaused, through two of the game's own frames (L-021).
  await page.evaluate(() => window.__PONCHO__!.pause(false));
  await frames(page);
  // Clear of the touch buttons (L-018).
  expect(await clearOfButtons(page, [{ x: 445, y: 8 }, { x: 473, y: 18 }], 0)).toHaveLength(2);
  const { spots, blocks } = textSpots('4/50', 472, 9);
  // The glyphs' 2 x 2 blocks, sampled in their middles (L-017), are the cream itself.
  expect(blocks.length).toBeGreaterThan(10);
  expect((await pixelsAt(page, blocks)).filter((c) => !nearHex(c, '#F1F3E3', 8))).toEqual([]);
  // A font px is 2.7 screenshot px on the desktop and 1.4 on the phone, where the drawn canvas is rounded to whole px and a middle at its
  // right end can fall in the next font px (L-017): every font px is read on the desktop.
  if (!isMobile) {
    const colours = await pixelsAt(page, spots);
    for (const part of ['fill', 'outline'] as const) {
      const of = colours.filter((_c, i) => spots[i]!.part === part);
      expect(of.length).toBeGreaterThan(20);
      // Crisp glyphs: every one of these is the cream or the ink itself, no mix of the two or of the rock behind.
      expect(of.filter((c) => !nearHex(c, part === 'fill' ? '#F1F3E3' : '#070509', 8))).toEqual([]);
    }
    // Nothing cream beside the glyphs: they are drawn nowhere else in the box.
    expect(colours.filter((c, i) => spots[i]!.part === null && nearHex(c, '#F1F3E3', 8))).toEqual([]);
  }
  // The yellow spool sprite's dark #070509 outline along its left edge (`hud.iconX - 4` to `hud.iconX - 2`, GDD-ART-05, GDD-UI-01).
  const ring = await screenBox(page, { x0: hud.iconX - 4, y0: hud.top + 2, x1: hud.iconX - 2, y1: hud.top + 9 });
  expect(ring.px.flat().some((c) => nearHex(c, '#070509', 24)), JSON.stringify(ring.px)).toBe(true);
});


test('GDD-UI-01 the hilo counter moves with the pause button in the frame the screen changes', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  // 844 x 390: the pause button is on the bar, so the counter ends at the picture's edge less its margin (L-033).
  expect((await api(page, () => window.__PONCHO__!.hudHilos())).right).toBe(480 - HILO_HUD.margin);
  const layouts = (await api(page, () => window.__PONCHO__!.touch())).layouts;
  // 640 x 360 is 16:9: no bars, the pause button 12 CSS px in from the right edge, at 435 game px, over the picture.
  await page.setViewportSize({ width: 640, height: 360 });
  const first = await page.waitForFunction((n) => {
    const t = window.__PONCHO__!.touch();
    if (t.layouts <= n) return null;
    return { right: window.__PONCHO__!.hudHilos().right, pause: t.buttons.find((b) => b.id === 'pause')!.x };
  }, layouts);
  const read = (await first.jsonValue())!;
  expect(read.pause).toBeCloseTo(435, 5);
  expect(read.right).toBe(Math.min(480 - HILO_HUD.margin, read.pause - HILO_HUD.pauseGap));
  expect(read.right).toBeCloseTo(429, 5);
});
