import { expect, test, type Page } from '@playwright/test';
import { LIVES_MAX, TILE } from '../src/config/tuning';
import { LEVEL_4_3_CORRIENTES, LEVEL_4_3_LIANAS, LEVEL_4_3_ROW } from '../src/levels/level4-3';
import { boot } from './helpers';

// GDD-WLD-23, GDD-WLD-20, GDD-ENM-05: 4-3 in the real game, on both screens: the breathing floor whose stones cork the air and the lift that follows,
// and the Mono araña with its vine, drawn and heard. The rules are unit-tested in `src/sim/`, and the level is played from start to exit in
// `src/levels/level4-3.test.ts`. What takes many steps is stepped inside the page: one call to it each step is too slow on a busy runner.
const paused = async (page: Page) => {
  const errors = await boot(page, '/?level=4-3');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  return errors;
};

test('GDD-WLD-23 the stones of the breathing floor cork the air; they fall with him, and holding jump it lifts him over the terrace', async ({ page }) => {
  const errors = await paused(page);
  const air = LEVEL_4_3_CORRIENTES[0]!;
  const seen = await page.evaluate(
    (p) => {
      const game = window.__PONCHO__!;
      const idle = { move: 0, jumpHeld: false };
      const tops = () => game.selva()!.air[0]!.tops;
      // Each stone falls only if he stands on it: he stands between the two in the middle.
      game.teleport(p.x, p.court);
      game.step(1, idle);
      const corked = tops();
      let n = 0;
      while (n++ < 90 && game.state().y < p.court + 8) game.step(1, idle);
      const open = tops();
      const quiet = game.sfx().filter((s) => s === 'updraft').length;
      let top = game.state().y;
      for (let i = 0; i < 260; i++) {
        game.step(1, { move: 0, jumpHeld: true });
        top = Math.min(top, game.state().y);
      }
      return { corked, open, quiet, top, motes: game.selva()!.air[0]!.motes, heard: game.sfx().filter((s) => s === 'updraft').length, lives: game.lives() };
    },
    { x: (air.col0 + 2) * TILE, court: LEVEL_4_3_ROW.court * TILE },
  );
  const [cork, over] = [(LEVEL_4_3_ROW.court + 1) * TILE, air.row0 * TILE];
  expect(seen.corked).toEqual([cork, cork, cork, cork]);
  expect(seen.open).toEqual([cork, over, over, cork]);
  expect(seen.top).toBeLessThan(LEVEL_4_3_ROW.terrace * TILE);
  expect(seen.motes).toBeGreaterThan(20);
  expect([seen.quiet, seen.heard]).toEqual([0, 1]);
  expect(seen.lives).toBe(LIVES_MAX);
  expect(errors).toEqual([]);
});

test('GDD-ENM-05 the Mono araña hangs from its vine\'s drawn grip; stomped, it is gone and he can catch the vine', async ({ page }) => {
  const errors = await paused(page);
  const vine = LEVEL_4_3_LIANAS[0]!;
  const seen = await page.evaluate((p) => {
    const game = window.__PONCHO__!;
    const idle = { move: 0, jumpHeld: false };
    game.teleport(p.x - 5 * 16, p.terrace);
    game.step(20, idle);
    const [monkey, liana] = [game.enemies()[0]!, game.lianas()[0]!];
    const apart = [monkey.x - liana.grip.x, monkey.y - liana.grip.y];
    // Over it at an end of its swing, where it all but stands.
    for (let i = 0; i < 130 && game.enemies()[0]!.dir === monkey.dir; i++) game.step(1, idle);
    game.teleport(game.enemies()[0]!.x, game.enemies()[0]!.y - 12);
    let n = 0;
    while (n++ < 20 && game.enemies()[0]!.alive) game.step(1, idle);
    const after = { alive: game.enemies()[0]!.alive, liana: game.lianas()[0]!.phase, lives: game.lives() };
    game.teleport(p.x - 5 * 16, p.terrace);
    game.step(70, idle);
    return { apart, held: liana.phase, after, later: game.lianas()[0]!.phase };
  }, { x: vine.x, terrace: LEVEL_4_3_ROW.terrace * TILE });
  expect(seen.apart[0]).toBeCloseTo(0, 5);
  expect(seen.apart[1]).toBeCloseTo(10, 5);
  expect(seen).toMatchObject({ held: 'held', after: { alive: false, liana: 'settling', lives: LIVES_MAX }, later: 'free' });
  expect(errors).toEqual([]);
});
