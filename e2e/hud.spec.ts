import { expect, test } from '@playwright/test';
import { boot, nearHex, pixelsAt } from './helpers';

type Colour = { r: number; g: number; b: number };
/** How far two pixels are apart, summing the channels' differences. The level's backdrop is the desert sky (GDD-ART-06), so the HUD is told from it by this, not by a colour of its own. */
const apart = (a: Colour, b: Colour) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);

test('GDD-UI-01 the HUD starts with seven filled triangles', async ({ page }) => {
  const errors = await boot(page);
  expect(await page.evaluate(() => window.__PONCHO__!.lives())).toBe(7);
  expect(await page.evaluate(() => window.__PONCHO__!.hudFilled())).toBe(7);
  expect(errors).toEqual([]);
});

test('GDD-UI-01 and GDD-LIFE-02 losing lives empties the HUD one triangle at a time, never below zero', async ({ page }) => {
  await boot(page);
  const hud = () => page.evaluate(() => window.__PONCHO__!.hudFilled());
  for (let expected = 6; expected >= 0; expected--) {
    await page.evaluate(() => window.__PONCHO__!.loseLife());
    expect(await hud()).toBe(expected);
  }
  await page.evaluate(() => window.__PONCHO__!.loseLife());
  expect(await hud()).toBe(0);
});

test('GDD-UI-01 and GDD-LIFE-03 an ofrenda refills one triangle, once', async ({ page }) => {
  await boot(page);
  const hud = () => page.evaluate(() => window.__PONCHO__!.hudFilled());
  for (let i = 0; i < 3; i++) await page.evaluate(() => window.__PONCHO__!.loseLife());
  expect(await hud()).toBe(4);
  await page.evaluate(() => window.__PONCHO__!.activateOfrenda('a'));
  expect(await hud()).toBe(5);
  await page.evaluate(() => window.__PONCHO__!.activateOfrenda('a'));
  expect(await hud()).toBe(5);
});

test('GDD-UI-01 each tap of the dev key L loses exactly one life', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await boot(page);
  // A real tap lasts well over one frame. Playwright's instant press() can start and end inside one frame,
  // which key polling cannot see (see docs/LESSONS.md L-006), so hold each key for 80 ms.
  for (let i = 0; i < 3; i++) {
    await page.keyboard.down('l');
    await page.waitForTimeout(80);
    await page.keyboard.up('l');
    await page.waitForTimeout(80);
  }
  expect(await page.evaluate(() => window.__PONCHO__!.hudFilled())).toBe(4);
});

test('GDD-LIFE-02 a lost life cracks and fades on the HUD for 0.4 s, then stays an outline', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  expect(await page.evaluate(() => window.__PONCHO__!.hudCracking())).toEqual([]);
  const start = await page.evaluate(() => {
    window.__PONCHO__!.loseLife();
    return window.__PONCHO__!.ticks();
  });
  // Cracking now: the lost triangle (the rightmost, index 6) is not counted as filled, and its fill is still showing.
  const first = await page.evaluate(() => ({ cracking: window.__PONCHO__!.hudCracking(), filled: window.__PONCHO__!.hudFilled() }));
  expect(first.filled).toBe(6);
  expect(first.cracking).toHaveLength(1);
  expect(first.cracking[0]).toMatchObject({ index: 6 });
  expect(first.cracking[0]!.fillAlpha).toBeGreaterThan(0.5);
  // Later in the animation the fill has faded, and the crack was seen at some point.
  const seen: number[] = [];
  for (let i = 0; i < 30; i++) {
    const c = await page.evaluate(() => window.__PONCHO__!.hudCracking());
    if (c[0]) seen.push(c[0].crackAlpha);
    await page.waitForTimeout(10);
  }
  expect(Math.max(...seen)).toBeGreaterThan(0.5);
  // After 24 steps it is over: nothing cracking, still six filled.
  await page.waitForFunction((s) => window.__PONCHO__!.ticks() >= s + 26, start);
  expect(await page.evaluate(() => window.__PONCHO__!.hudCracking())).toEqual([]);
  expect(await page.evaluate(() => window.__PONCHO__!.hudFilled())).toBe(6);
});

test('GDD-LIFE-02 a pit fall cracks the lost triangle, and a refilled triangle does not crack', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 150)); // above the pit
  await page.waitForFunction(() => window.__PONCHO__!.lives() === 6);
  expect((await page.evaluate(() => window.__PONCHO__!.hudCracking()))[0]).toMatchObject({ index: 6 });
  await page.evaluate(() => window.__PONCHO__!.activateOfrenda('a')); // refills it at once
  expect(await page.evaluate(() => window.__PONCHO__!.hudCracking())).toEqual([]);
  expect(await page.evaluate(() => window.__PONCHO__!.hudFilled())).toBe(7);
});

/** The colours of the life sprites (GDD-ART-07): a kept life's red, its cream edge, a lost one's dark and its dimmed edge, and the ink outline. */
const RED = '#D23F42';
const CREAM = '#F1F3E3';
const NIGHT = '#1D1428';
const DIM = '#B9A9B8';
const INK = '#070509';
const rgb = (hex: string): Colour => ({ r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) });

test('GDD-LIFE-02 the HUD really draws the fade and the crack: red fill, then a crack line, then the lost life', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => {
    window.__PONCHO__!.pause(true);
    window.__PONCHO__!.loseLife(); // the seventh life (index 6) cracks; its sprite spans x 87 to 101, y 5.5 to 18.5 in game px
  });
  // A spot in the kept life's red away from the crack, and a spot on the crack line (the middle of its second segment).
  const fill = { x: 92.5, y: 13.9 };
  const crack = { x: 93.9, y: 12.3 };

  const [start] = await pixelsAt(page, [fill]);
  expect(nearHex(start!, RED), JSON.stringify(start)).toBe(true); // step 0: the kept life, opaque

  await page.evaluate(() => window.__PONCHO__!.step(5));
  const [early, earlyCrack] = await pixelsAt(page, [fill, crack]);
  expect(earlyCrack!.g).toBeGreaterThan(150); // step 5: the pale crack line is drawn across the fill
  expect(earlyCrack!.b).toBeGreaterThan(150); // and it is cream (#F1F3E3), not the sky's gold
  expect(apart(early!, rgb(RED))).toBeGreaterThan(20); // and the fill has started to fade
  expect(apart(early!, rgb(RED))).toBeLessThan(apart(early!, rgb(NIGHT)));

  await page.evaluate(() => window.__PONCHO__!.step(7));
  const [middle] = await pixelsAt(page, [fill]);
  expect(apart(middle!, rgb(RED))).toBeGreaterThan(apart(early!, rgb(RED))); // step 12: about half faded, so it is between kept and lost
  expect(apart(middle!, rgb(NIGHT))).toBeGreaterThan(40);

  await page.evaluate(() => window.__PONCHO__!.step(12));
  const [done, doneCrack] = await pixelsAt(page, [fill, crack]);
  expect(nearHex(done!, NIGHT), JSON.stringify(done)).toBe(true); // step 24: the kept life is gone, the lost one is left
  expect(nearHex(doneCrack!, NIGHT), JSON.stringify(doneCrack)).toBe(true); // and the crack line is gone too
});

/** A point in the middle of life i's sprite at height y: the sprites are 13.5 px apart. */
const inLife = (i: number, y: number) => ({ x: 13 + 13.5 * i, y });

test('GDD-ART-07 a kept life is red with a cream edge and a lost one dark with a dimmed edge', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => {
    window.__PONCHO__!.pause(true);
    for (let i = 0; i < 3; i++) window.__PONCHO__!.loseLife();
    window.__PONCHO__!.step(30); // past the cracking (24 steps): four kept, three lost
  });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
  // Life i's middle and its base edge: the last kept (3) and the first lost (4).
  const [keptFill, keptEdge, lostFill, lostEdge] = await pixelsAt(page, [inLife(3, 14), inLife(3, 16), inLife(4, 14), inLife(4, 16)]);
  expect(nearHex(keptFill!, RED), JSON.stringify(keptFill)).toBe(true);
  expect(nearHex(keptEdge!, CREAM), JSON.stringify(keptEdge)).toBe(true);
  expect(nearHex(lostFill!, NIGHT), JSON.stringify(lostFill)).toBe(true);
  expect(nearHex(lostEdge!, DIM), JSON.stringify(lostEdge)).toBe(true);
});

test('GDD-LIFE-04 with one life left the last triangle pulses, drawn larger at the peak; not with two', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  for (let i = 0; i < 5; i++) await page.evaluate(() => window.__PONCHO__!.loseLife());
  await page.evaluate(() => window.__PONCHO__!.step(1));
  expect(await page.evaluate(() => window.__PONCHO__!.hudPulse())).toBeNull(); // two lives
  await page.evaluate(() => window.__PONCHO__!.loseLife());
  // The first sprite spans x 6 to 20, y 5.5 to 18.5; at 1.4x about (13, 14) it reaches x 3.2 to 22.8, y 2.1 to 20.3. Count the pixels that
  // are neither sky nor the ink outline in a box over its left half (the second life starts at x 19.5), at the smallest and the largest
  // point of a pulse.
  const box = Array.from({ length: 12 * 21 }, (_, i) => ({ x: 1 + (i % 12), y: 1 + Math.floor(i / 12) }));
  const [sky] = await pixelsAt(page, [{ x: 2, y: 12 }]); // the sky in this band, left of the lives
  const lit = async () => {
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
    return (await pixelsAt(page, box)).filter((c) => apart(c, sky!) > 40 && !nearHex(c, INK, 40)).length;
  };
  const scaleNow = () => page.evaluate(() => window.__PONCHO__!.hudPulse());
  let small = -1;
  let large = -1;
  for (let i = 0; i < 48 && (small < 0 || large < 0); i++) {
    await page.evaluate(() => window.__PONCHO__!.step(1));
    const s = await scaleNow();
    expect(s).not.toBeNull();
    if (small < 0 && s! < 1.01) small = await lit();
    if (large < 0 && s! > 1.39) large = await lit();
  }
  expect(small).toBeGreaterThan(0);
  expect(large).toBeGreaterThan(small * 1.5); // the area nearly doubles at 1.4x
});

test('GDD-LIFE-04 in real play the pulse keeps moving after the crack is over, and starts at the normal size', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  for (let i = 0; i < 5; i++) await page.evaluate(() => window.__PONCHO__!.loseLife());
  // Down to one: the pulse starts here, at 1.0x. Read in the same call, before the running game takes another step.
  const first = await page.evaluate(() => {
    window.__PONCHO__!.loseLife();
    return window.__PONCHO__!.hudPulse();
  });
  expect(first).toBe(1);
  // Not paused: frames run through the scene's own update, as in play. Wait past the 24-step crack, then sample.
  const start = await page.evaluate(() => window.__PONCHO__!.ticks());
  await page.waitForFunction((s) => window.__PONCHO__!.ticks() >= s + 30, start);
  const seen = new Set<number>();
  for (let i = 0; i < 20; i++) {
    seen.add(Math.round((await page.evaluate(() => window.__PONCHO__!.hudPulse()))! * 1000));
    await page.waitForTimeout(50);
  }
  expect(seen.size).toBeGreaterThan(8);
});

test('GDD-LIFE-04 a second drop to one life, after a life came back, starts the pulse at the normal size again', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.__PONCHO__!.loseLife());
  await page.evaluate(() => window.__PONCHO__!.step(20)); // well into the first pulse
  await page.evaluate(() => window.__PONCHO__!.activateOfrenda('a')); // back to two
  await page.evaluate(() => window.__PONCHO__!.step(1));
  expect(await page.evaluate(() => window.__PONCHO__!.hudPulse())).toBeNull();
  const again = await page.evaluate(() => {
    window.__PONCHO__!.loseLife(); // down to one again
    return window.__PONCHO__!.hudPulse();
  });
  expect(again).toBe(1);
});

test('GDD-UI-01 each life has its sprite, a kept one and a lost one, and the pulsing one grows about its middle', async ({ page }) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => {
    window.__PONCHO__!.pause(true);
    for (let i = 0; i < 3; i++) window.__PONCHO__!.loseLife();
    window.__PONCHO__!.step(30); // past the cracking (24 steps): four kept, three lost
  });
  // GDD-ART-07: sprite i's top left at (6 + 13.5 i, 5.5), at its own size.
  const drawn = await page.evaluate(() => window.__PONCHO__!.hudOutlines());
  expect(drawn).toEqual([0, 1, 2, 3, 4, 5, 6].map((i) => ({ index: i, filled: i < 4, x: 6 + 13.5 * i, y: 5.5, scale: 1 })));
  await page.evaluate(() => {
    for (let i = 0; i < 3; i++) window.__PONCHO__!.loseLife();
    window.__PONCHO__!.step(24); // past the cracking, 24 steps into the 48-step pulse: at its largest
  });
  const pulsing = await page.evaluate(() => ({ lives: window.__PONCHO__!.hudOutlines(), scale: window.__PONCHO__!.hudPulse() }));
  const s = pulsing.scale!;
  expect(s).toBeGreaterThan(1.3);
  expect(pulsing.lives.map((o) => [o.index, o.filled])).toEqual([0, 1, 2, 3, 4, 5, 6].map((i) => [i, i < 1]));
  // Scaled about the first triangle's centre (13, 14): the sprite's top left, (6, 5.5) at rest, goes 7 s left of it and 8.5 s above.
  const [first, second] = pulsing.lives;
  expect(first!.scale).toBeCloseTo(s, 9);
  expect(first!.x).toBeCloseTo(13 - 7 * s, 6);
  expect(first!.y).toBeCloseTo(14 - 8.5 * s, 6);
  expect(second).toMatchObject({ x: 19.5, y: 5.5, scale: 1 });
});

test('GDD-UI-01 the dark outline is drawn under a life, on the desktop', async ({ page, isMobile }) => {
  // L-017: the outline under the base is 1 game px, 2.7 px on the desktop's 1280 px canvas and 1.4 px on the phone's, too thin to sample
  // there; the phone draws the same sprite, whose place `hudOutlines` checks above. The first life's base, y 16.5 to 17.5, at its middle.
  test.skip(isMobile, 'a 1 px line is 1.4 px on the phone (L-017)');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 5);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))));
  const [line, sky] = await pixelsAt(page, [{ x: 13, y: 17 }, { x: 13, y: 21 }]);
  expect(nearHex(line!, '#070509', 24), JSON.stringify(line)).toBe(true);
  // Below it, the sky as before.
  expect(nearHex(sky!, '#070509', 60)).toBe(false);
});
