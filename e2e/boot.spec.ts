import { expect, test, type Page } from '@playwright/test';
import { boot, nearHex, openGame, pixelsAt } from './helpers';

/** The two bars beside the picture, as the page holds them: whether each is drawn. */
const bars = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('body > div[aria-hidden="true"]')].map((el) => getComputedStyle(el).display !== 'none'));

/** The colours of the page at these points (CSS px), from a screenshot, once the game has drawn two more frames. */
async function pageAt(page: Page, points: { x: number; y: number }[]) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  return pixelsAt(page, points.map((p) => ({ x: (p.x - box.x) / k, y: (p.y - box.y) / k })));
}
test('GDD-TEC-01 boots with a canvas and no console errors', async ({ page }) => {
  const errors = await boot(page);
  await expect(page.locator('#game canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('GDD-ART-01 and GDD-TEC-03 canvas fits the screen without scrolling', async ({ page }) => {
  await boot(page);
  const m = await page.evaluate(() => {
    const c = document.querySelector('#game canvas');
    if (!c) throw new Error('no canvas');
    const r = c.getBoundingClientRect();
    return {
      w: r.width, h: r.height, vw: innerWidth, vh: innerHeight,
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      overflowY: document.documentElement.scrollHeight > document.documentElement.clientHeight,
    };
  });
  expect(m.w).toBeLessThanOrEqual(m.vw + 0.5);
  expect(m.h).toBeLessThanOrEqual(m.vh + 0.5);
  expect(Math.abs(m.w / m.h - 16 / 9)).toBeLessThan(0.02);
  expect(m.overflowX || m.overflowY).toBe(false);
});

test('GDD-MOV-02 holding jump reaches about 56 px in the real game', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test; touch controls arrive with GDD-CTL-03');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.keyboard.down('Space');
  await page.waitForTimeout(450);
  await page.keyboard.up('Space');
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const peak = await page.evaluate(() => window.__PONCHO__!.peakRise());
  expect(peak).toBeGreaterThan(54);
  expect(peak).toBeLessThan(58);
});

test('GDD-MOV-01 holding right runs at the max speed', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test; touch controls arrive with GDD-CTL-03');
  await boot(page);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(500);
  const vx = await page.evaluate(() => window.__PONCHO__!.state().vx);
  await page.keyboard.up('ArrowRight');
  expect(vx).toBeCloseTo(120, 0);
});

test('GDD-ART-07 the bars beside a wide picture have a bright serape edge on the title and a muted one in a level', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await openGame(page);
  // 844 x 390: the picture is 693.33 wide, so each bar is about 75 wide; 3 to 4 CSS px out from the picture lies in the edge's triangles.
  const edge = [{ x: 72, y: 195 }, { x: 772, y: 195 }];
  for (const c of await pageAt(page, edge)) expect(nearHex(c, '#F1F3E3', 8) || nearHex(c, '#D23F42', 8), JSON.stringify(c)).toBe(true);
  expect(await bars(page)).toEqual([true, true]);
  // They lie on the page under the game and take no pointer: what is at a bar's place is the game's element.
  expect(await page.evaluate(() => document.elementFromPoint(40, 195)!.id)).toBe('game');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
  for (const c of await pageAt(page, edge)) expect(nearHex(c, '#8E6A74', 8) || nearHex(c, '#5E2738', 8), JSON.stringify(c)).toBe(true);
  // 960 x 540 is 16:9: no bars.
  await page.setViewportSize({ width: 960, height: 540 });
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLElement>('body > div[aria-hidden="true"]')].every((el) => el.style.display === 'none'));
  expect(await bars(page)).toEqual([false, false]);
  expect(errors).toEqual([]);
});

test('GDD-ART-07 the bars go with their scene: a level that replaces it has its own two', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await openGame(page);
  // "Tutorial", under "Start": 0-1 is another level than the sandbox behind the title, so a new scene takes this one's place.
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'tutorial');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__?.level() === '0-1' && window.__PONCHO__.ticks() > 5);
  expect(await bars(page)).toEqual([true, true]);
  expect(errors).toEqual([]);
});

test('GDD-ART-07 the page round the picture is the panel\'s dark colour', async ({ page }) => {
  await boot(page);
  expect(await page.evaluate(() => [document.querySelector('meta[name="theme-color"]')!.getAttribute('content'), getComputedStyle(document.body).backgroundColor])).toEqual(['#1D1428', 'rgb(29, 20, 40)']);
  // An upright page: the picture across the middle, the page above and below it.
  await page.setViewportSize({ width: 400, height: 800 });
  await page.waitForFunction(() => document.querySelector('canvas')!.getBoundingClientRect().width === 400);
  const [above] = await pageAt(page, [{ x: 200, y: 100 }]);
  expect(nearHex(above!, '#1D1428', 3), JSON.stringify(above)).toBe(true);
});
