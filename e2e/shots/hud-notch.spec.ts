// Screenshots of the HUD beside a notch, and of the pause and level clear screens on a low phone screen (GDD-UI-01, GDD-ART-07). Run with
// `npm run shots`; images land in shots/ (not committed).
import { expect, test, type Page } from '@playwright/test';
import { start } from '../helpers';

const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(250); // L-042: a screenshot of a drawn frame, nothing is asserted
  await page.screenshot({ path: `shots/${name}-phone.png` });
};

test('GDD-UI-01 the HUD beside a notch', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 740, height: 416 }); // 16:9, so the notch lies over the picture
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 44, top: 0, right: 0, bottom: 0 } });
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.touch().insets.left > 0 && window.__PONCHO__!.state().grounded);
  await shot(page, 'hud-notch-left');
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 0, top: 30, right: 0, bottom: 0 } });
  await page.waitForFunction(() => window.__PONCHO__!.touch().insets.top > 0);
  await shot(page, 'hud-notch-top');
});

test('GDD-UI-01 the boss bar beside a notch', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 740, height: 416 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 0, top: 30, right: 0, bottom: 0 } });
  await start(page, isMobile, '/?level=1-4');
  await page.waitForFunction(() => window.__PONCHO__!.bossBar().shown);
  expect(await page.evaluate(() => window.__PONCHO__!.bossBar().nameY)).toBeGreaterThan(20);
  await shot(page, 'hud-notch-boss');
});

test('GDD-ART-07 the pause panel on a phone with its browser bar showing', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 844, height: 330 });
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  await shot(page, 'low-pause');
});

test('GDD-ART-07 the level clear panel on a phone with its browser bar showing', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await page.setViewportSize({ width: 844, height: 330 });
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await page.evaluate(() => window.__PONCHO__!.teleport(1400, 224));
  await page.evaluate(() => window.__PONCHO__!.step(70));
  await page.waitForFunction(() => window.__PONCHO__!.clearDrawn().menu.shown);
  await shot(page, 'low-clear');
});
