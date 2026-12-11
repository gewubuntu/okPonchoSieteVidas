// Screenshots of the HUD on a screen with a notch (GDD-UI-01). Run with `npm run shots`.
import { test } from '@playwright/test';
import { boot } from '../helpers';

test('GDD-UI-01 HUD keeps clear of a notch', async ({ page }, info) => {
  await page.setViewportSize({ width: 800, height: 450 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 60, top: 30 } });
  await boot(page);
  await page.waitForTimeout(800); // L-042: a screenshot of a drawn frame, nothing is asserted
  await page.screenshot({ path: `shots/hud-notch-${info.project.name.replace('shots-', '')}.png` });
});
