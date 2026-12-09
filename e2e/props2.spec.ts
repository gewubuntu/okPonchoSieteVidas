import { expect, test } from '@playwright/test';
import { PROPS_ART, TILE } from '../src/config/tuning';
import { SANDBOX_CRUMBLES, SANDBOX_FRAGILES } from '../src/levels/sandbox';
import { boot } from './helpers';

test('GDD-WLD-05, GDD-UI-01, GDD-ART-01 sandbox PR 2 props draw real sprites, animate keys, break fragiles and flash crumbles', async ({ page }) => {
  const errors = await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 0);

  const check = await page.evaluate(({ keyPhase, keyPhases, crumbleCol, crumbleRow, fragileCol }) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.teleport(56, 224);
    const cycle = keyPhase * keyPhases;
    const align = (cycle - (d.clock() % cycle)) % cycle;
    d.step(align > 0 ? align : 1);
    if (d.clock() % cycle !== 0) d.step(cycle - (d.clock() % cycle));

    const p0 = d.props2();
    d.step(keyPhase);
    const k1 = d.props2().keys[0]!;
    d.step(keyPhase);
    const k2 = d.props2().keys[0]!;
    d.step(keyPhase);
    const k3 = d.props2().keys[0]!;

    // Walk right to collect key at col 5 (before door at col 8): floor key hides, HUD key sprite appears.
    d.step(34, { move: 1, jumpHeld: false });
    const withKey = d.props2();

    // Keep walking right to open door at col 8: door tiles hide, HUD key hides.
    d.step(60, { move: 1, jumpHeld: false });
    const afterDoor = d.props2();

    // Teleport in front of fragile wall (4 tiles), swipe claw -> 2 tiles remain visible.
    d.teleport(fragileCol * 16 - 14, 224);
    d.step(2);
    const fragBefore = d.props2().fragiles.filter((f) => f.visible).length;
    d.step(1, { move: 0, jumpHeld: false, claw: true });
    d.step(4);
    const fragAfter = d.props2().fragiles.filter((f) => f.visible).length;

    // Teleport onto middle sandbox crumble tile and step through warning flash to gone.
    d.teleport(crumbleCol * 16 + 8, crumbleRow * 16 - 1);
    let sawFlash = false;
    for (let i = 0; i < 60 && d.crumbles()[1]!.phase !== 'gone'; i++) {
      d.step(1);
      if (d.props2().crumbles[1]!.look === 'flash') sawFlash = true;
    }
    const crumbleGone = d.props2().crumbles[1]!;

    return { p0, k1, k2, k3, withKey, afterDoor, fragBefore, fragAfter, sawFlash, crumbleGone };
  }, {
    keyPhase: PROPS_ART.key.phaseSteps,
    keyPhases: PROPS_ART.key.phases,
    crumbleCol: SANDBOX_CRUMBLES[1]!.col,
    crumbleRow: SANDBOX_CRUMBLES[1]!.row,
    fragileCol: SANDBOX_FRAGILES[0]!.col,
  });

  expect(check.p0.spikes.length).toBeGreaterThan(0);
  expect(check.p0.spikes.every((s) => s.frame === 0 && s.look === 'desierto' && s.visible)).toBe(true);
  expect(check.p0.springs).toHaveLength(1);
  expect(check.p0.springs[0]).toMatchObject({ frame: 0, look: 'spring0', visible: true });
  expect(check.p0.platforms[0]!.map((t) => t.look)).toEqual(['left', 'mid', 'right']);
  expect(check.p0.blocks[0]!.map((t) => t.look)).toEqual(['single']);
  expect(check.p0.doors[0]!.map((t) => t.look)).toEqual(['top', 'lock', 'bottom']);
  expect(check.p0.doors[0]!.every((t) => t.visible)).toBe(true);

  expect(check.p0.keys[0]).toMatchObject({ frame: 0, look: 'key0', visible: true });
  expect(check.k1).toMatchObject({ frame: 1, look: 'key1', visible: true });
  expect(check.k2).toMatchObject({ frame: 2, look: 'key2', visible: true });
  expect(check.k3).toMatchObject({ frame: 0, look: 'key0', visible: true });

  expect(check.withKey.keys[0]!.visible).toBe(false);
  expect(check.withKey.hudKeys.filter((k) => k.visible)).toHaveLength(1);
  expect(check.withKey.hudKeys[0]).toMatchObject({ frame: 0, look: 'key0', visible: true });

  expect(check.afterDoor.doors[0]!.every((t) => !t.visible)).toBe(true);
  expect(check.afterDoor.hudKeys.filter((k) => k.visible)).toHaveLength(0);

  expect(check.fragBefore).toBe(4);
  expect(check.fragAfter).toBe(2);

  expect(check.p0.crumbles[1]).toMatchObject({ texture: 'props-crumble', frame: 0, look: 'rest', visible: true });
  expect(check.sawFlash).toBe(true);
  expect(check.crumbleGone.visible).toBe(false);
  expect(errors).toEqual([]);
});

test('GDD-WLD-05, GDD-ART-06 level 1-3 draws 1x2 crushers, 1x4 doors, moving platforms and fragile walls', async ({ page }) => {
  const errors = await boot(page, '/?level=1-3');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 0);
  const p = await page.evaluate(() => window.__PONCHO__!.props2());

  expect(p.spikes.every((s) => s.frame === 0 && s.look === 'desierto' && s.visible)).toBe(true);
  expect(p.blocks).toHaveLength(4);
  for (const b of p.blocks) expect(b.map((t) => t.look)).toEqual(['top', 'bottom']);
  expect(p.doors).toHaveLength(3);
  for (const d of p.doors) expect(d.map((t) => t.look)).toEqual(['top', 'lock', 'mid', 'bottom']);
  expect(p.platforms).toHaveLength(3);
  for (const pl of p.platforms) expect(pl.map((t) => t.look)).toEqual(['left', 'mid', 'right']);
  expect(p.fragiles).toHaveLength(12);
  expect(p.fragiles.every((f) => f.look === 'fragile0' && f.visible)).toBe(true);
  expect(errors).toEqual([]);
});

test('GDD-WLD-05, GDD-ART-06 mercado 2-2 draws wrought-iron spikes', async ({ page }) => {
  const errors = await boot(page, '/?level=2-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 0);
  const p = await page.evaluate(() => window.__PONCHO__!.props2());

  expect(p.spikes.length).toBeGreaterThan(0);
  expect(p.spikes.every((s) => s.frame === 1 && s.look === 'mercado' && s.visible)).toBe(true);
  expect(errors).toEqual([]);
});

test('GDD-WLD-05, GDD-ART-06 sierra 3-2 draws mine-iron spikes and 3-3 draws spring while keeping Sierra ledges', async ({ page }) => {
  const errors1 = await boot(page, '/?level=3-2');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 0);
  const p32 = await page.evaluate(() => window.__PONCHO__!.props2());
  expect(p32.spikes.length).toBeGreaterThan(0);
  expect(p32.spikes.every((s) => s.frame === 2 && s.look === 'sierra' && s.visible)).toBe(true);

  const errors2 = await boot(page, '/?level=3-3');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 0);
  const p33 = await page.evaluate(() => window.__PONCHO__!.props2());
  expect(p33.springs.length).toBeGreaterThan(0);
  expect(p33.springs[0]).toMatchObject({ frame: 0, look: 'spring0', visible: true });
  expect(p33.crumbles.every((c) => c.texture !== 'props-crumble')).toBe(true);
  expect([...errors1, ...errors2]).toEqual([]);
});

test('GDD-ART-01 unpaused live frames animate props-key without debug stepping', async ({ page, isMobile }) => {
  test.skip(isMobile, 'live animation loop check runs on desktop');
  const errors = await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.props2().keys[0]!.frame > 0, undefined, { timeout: 8000 });
  expect(await page.evaluate(() => window.__PONCHO__!.props2().keys[0]!.x)).toBe(5 * TILE + TILE / 2);
  expect(errors).toEqual([]);
});
