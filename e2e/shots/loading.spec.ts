// Screenshots of the loading screen for visual review (GDD-UI-02, "Loading"), held on its way: some of the level's own files are kept back,
// so four of the seven lives are lit and the fifth is next (dark, since the pictures ask for reduced motion).
import { expect, test } from '@playwright/test';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const [name, upright] of [['loading', false], ['loading-upright', true]] as const)
  test(`GDD-UI-02 the loading screen${upright ? ' on an upright phone' : ''}`, async ({ page, isMobile }, info) => {
    test.skip(upright && !isMobile, 'a phone held upright');
    if (upright) await page.setViewportSize({ width: 390, height: 844 });
    await page.route(/\/sprites\/(?!poncho\.png)[\w/-]+\.png$/, () => {});
    await page.goto('/', { waitUntil: 'commit' });
    await expect.poll(() => page.evaluate(() => document.querySelectorAll('#loading i.lit').length)).toBe(4);
    await expect.poll(() => page.evaluate(() => document.getElementById('loading')?.dataset['by'])).toBe('game');
    await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
  });
