// Screenshots of Poncho's wingsuit glide for visual review (GDD-MOV-07, GDD-ART-04). Run with `npm run shots`; images land in shots/ (not committed).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { TILE } from '../../src/config/tuning';
import { LEVEL_3_1_GROUND } from '../../src/levels/level3-1';
import { start } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(250); // L-042: only lets the paused frame render before the picture; nothing is timed
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};

const mid = (col: number) => col * TILE + TILE / 2;
const groundRow = (col: number): number => LEVEL_3_1_GROUND.find((s) => col >= s.col0 && col <= s.col1)!.row;

test('GDD-MOV-07, GDD-ART-04 sandbox: fall0, glide0 unfurl snap, glide1 and glide2 wind-ripple loop', async ({ page, isMobile }, info) => {
  test.slow();
  await start(page, isMobile, '/?level=sandbox'); // the device's way (L-045)
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.teleport(40, 100);
    d.step(6, { move: 0, jumpHeld: true }); // 6-step jump buffer: vy 168.75, fall0 right before glide
  });
  expect(await page.evaluate(() => window.__PONCHO__!.ponchoSprite().look)).toBe('fall0');
  expect(await page.evaluate(() => window.__PONCHO__!.glideDrawn())).toBe(false);
  await shot(page, info, 'glide-falling');

  await page.evaluate(() => window.__PONCHO__!.step(1, { move: 1, jumpHeld: true })); // glide step 1: glide0
  expect(await page.evaluate(() => window.__PONCHO__!.ponchoSprite().look)).toBe('glide0');
  expect(await page.evaluate(() => window.__PONCHO__!.glideDrawn())).toBe(true);
  await shot(page, info, 'glide-open');

  await page.evaluate(() => window.__PONCHO__!.step(4, { move: 1, jumpHeld: true })); // glide step 5: glide1
  expect(await page.evaluate(() => window.__PONCHO__!.ponchoSprite().look)).toBe('glide1');
  await shot(page, info, 'glide-loop-a');

  await page.evaluate(() => window.__PONCHO__!.step(8, { move: 1, jumpHeld: true })); // glide step 13: glide2
  expect(await page.evaluate(() => window.__PONCHO__!.ponchoSprite().look)).toBe('glide2');
  await shot(page, info, 'glide-loop-b');
});

test('GDD-MOV-07, GDD-ART-04 3-1: wingsuit glide over the Sierra canyon', async ({ page, isMobile }, info) => {
  await start(page, isMobile, '/?level=3-1'); // the device's way (L-045)
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.pause(true);
    for (let i = 0; i < 30 && !d.state().grounded; i++) d.step(1);
    // Collect the four hilos of the flat's arc in play first (L-045).
    let jumped = false;
    let air = false;
    for (let i = 0; i < 300 && !(air && d.state().grounded); i++) {
      if (!jumped && d.state().x >= 92) jumped = true;
      d.step(1, { move: 1, jumpHeld: jumped });
      air ||= !d.state().grounded;
    }
    d.step(10);
  });
  expect(await page.evaluate(() => window.__PONCHO__!.hilos().taken)).toBe(4);
  const look = await page.evaluate(([x, y, take, targetX]) => {
    const d = window.__PONCHO__!;
    d.teleport(x!, y! - 1);
    for (let i = 0; i < 30 && !d.state().grounded; i++) d.step(1);
    let jumped = false;
    for (let i = 0; i < 300; i++) {
      if (!jumped && d.state().grounded && d.state().x >= take!) jumped = true;
      d.step(1, { move: 1, jumpHeld: jumped });
      if (d.state().x >= targetX! && d.ponchoSprite().look === 'glide1') break;
    }
    return { look: d.ponchoSprite().look, gliding: d.state().gliding, drawn: d.glideDrawn() };
  }, [mid(36), groundRow(36) * TILE, 37 * TILE, mid(47)]);
  expect(look).toEqual({ look: 'glide1', gliding: true, drawn: true });
  await shot(page, info, 'glide-sierra');
});
