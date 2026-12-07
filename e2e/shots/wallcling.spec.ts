// Screenshots of the wall cling for visual review. Run with `npm run shots`; images land in shots/ (not committed).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { LEVEL_1_2 } from '../../src/levels/level1-2';
import { boot, start } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150); // let the paused frame render
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};

test('GDD-MOV-08 sliding down the left wall with claw marks, then just after the kick', async ({ page }, info) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await page.evaluate(() => window.__PONCHO__!.teleport(6, 100));
  await page.evaluate(() => window.__PONCHO__!.step(12, { move: -1, jumpHeld: false }));
  expect(await page.evaluate(() => window.__PONCHO__!.clingDrawn())).toBe(-1);
  await shot(page, info, 'wallcling-sliding');
  await page.evaluate(() => window.__PONCHO__!.step(1, { move: -1, jumpHeld: true }));
  await page.evaluate(() => window.__PONCHO__!.step(7, { move: -1, jumpHeld: true }));
  expect(await page.evaluate(() => window.__PONCHO__!.state().vx)).toBe(130);
  await shot(page, info, 'wallcling-kicked');
});

// GDD-PRG-01: a save with 3-4 cleared, as `CLEARED_24` in `e2e/glide.spec.ts`, set before the game opens.
const CLEARED_34 = JSON.stringify({ version: 1, settings: { master: 10, effects: 10, language: 'en' }, progress: { tutorialPlayed: true }, levels: { '3-4': { hilos: '', medal: 'gold', bestSteps: 5000, cleared: true } } });

test('GDD-PRG-01 with 3-4 cleared the wall cling works in 1-2: sliding down its 4-tile wall', async ({ page, isMobile }, info) => {
  // 1-2's wall at columns 78 and 79, rows 10 to 13: its left face at x 1248 and its top at y 160, open to its left. Flush against that face
  // his feet are at x 1242 (his box is 12 px wide); from y = 175 he falls beside it.
  const w = LEVEL_1_2.world;
  expect([10, 11, 12, 13].every((row) => w.solidTile(78, row) && !w.solidTile(77, row)) && !w.solidTile(78, 9)).toBe(true);
  await page.addInitScript(([key, text]) => localStorage.setItem(key!, text!), ['poncho-siete-vidas', CLEARED_34]);
  await start(page, isMobile, '/?level=1-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  const clinging = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.teleport(1242, 175);
    for (let i = 0; i < 30 && d.state().clinging !== true; i++) d.step(1, { move: 1, jumpHeld: false });
    return d.state().clinging;
  });
  expect(clinging).toBe(true);
  expect(await page.evaluate(() => window.__PONCHO__!.clingDrawn())).toBe(1);
  expect(await page.evaluate(() => window.__PONCHO__!.level())).toBe('1-2');
  await shot(page, info, 'wallcling-unlocked-1-2');
});
