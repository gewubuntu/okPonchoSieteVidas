import { describe, expect, it } from 'vitest';
import { BASE_WIDTH, LIVES_MAX } from '../config/tuning';
import { drawnLife, layoutLives, LIVES_HUD } from './livesLayout';

describe('GDD-ART-07 the life sprites on the HUD', () => {
  it('GDD-ART-07 life i has its sprite 2 px left of and 2.5 px above its box, 13.5 px from one to the next', () => {
    const places = layoutLives(7).map((t) => drawnLife(t, null));
    expect(places.map((p) => p.x)).toEqual([6, 19.5, 33, 46.5, 60, 73.5, 87]);
    for (const p of places) expect(p).toMatchObject({ y: 5.5, scale: 1 });
    // The last sprite, 14 px wide, ends at 101, clear of the power-up icon, whose middle is 6 px past the eighth place (108.5) and which is 12 px wide.
    const iconMiddle = LIVES_HUD.left + 7 * (LIVES_HUD.width + LIVES_HUD.gap) + 6;
    expect(iconMiddle).toBe(108.5);
    expect(iconMiddle - 6 - (places[6]!.x + 14)).toBe(1.5);
  });

  it('GDD-ART-07 the pulsing life grows about its triangle\'s centre', () => {
    const [first] = layoutLives(1);
    // The first triangle: apex (13, 8), bottom left (8, 17), bottom right (18, 17), so its centre is (13, 14).
    expect(first!.points).toEqual([13, 8, 8, 17, 18, 17]);
    for (const [scale, x, y] of [[1.4, 3.2, 2.1], [1.2, 4.6, 3.8], [1, 6, 5.5]] as const) {
      const at = drawnLife(first!, scale);
      expect(at.x, `x at ${scale}`).toBeCloseTo(x, 9);
      expect(at.y, `y at ${scale}`).toBeCloseTo(y, 9);
      expect(at.scale).toBe(scale);
    }
  });
});

const filled = (lives: number) => layoutLives(lives).filter((t) => t.filled).length;

describe('GDD-UI-01 lives HUD layout', () => {
  it('always shows seven triangles', () => {
    for (const lives of [0, 1, 4, 7]) expect(layoutLives(lives)).toHaveLength(LIVES_MAX);
  });

  it('fills as many triangles as there are lives', () => {
    for (let lives = 0; lives <= LIVES_MAX; lives++) expect(filled(lives)).toBe(lives);
  });

  it('empties from the right: a lost life empties the rightmost filled triangle', () => {
    const flags = layoutLives(5).map((t) => t.filled);
    expect(flags).toEqual([true, true, true, true, true, false, false]);
  });

  it('clamps out-of-range and fractional lives', () => {
    expect(filled(-3)).toBe(0);
    expect(filled(12)).toBe(7);
    expect(filled(3.9)).toBe(3);
  });

  it('sits in the top-left corner and fits well inside the 480 px screen', () => {
    const [first] = layoutLives(7);
    const last = layoutLives(7)[LIVES_MAX - 1];
    expect(first!.points[3]).toBe(LIVES_HUD.top + LIVES_HUD.height); // bottom-left y
    expect(first!.points[2]).toBe(LIVES_HUD.left); // bottom-left x
    expect(last!.points[4]).toBeLessThan(BASE_WIDTH / 3); // right edge of the last triangle
  });

  it('keeps triangles apart so outlines do not touch', () => {
    const [a, b] = layoutLives(7);
    expect(b!.points[2]).toBeGreaterThan(a!.points[4]); // next left edge is right of previous right edge
  });

  it('draws each triangle pointing up', () => {
    for (const t of layoutLives(7)) {
      const [x1, y1, x2, y2, x3, y3] = t.points;
      expect(y1).toBeLessThan(y2);
      expect(y2).toBe(y3);
      expect(x2).toBeLessThan(x1);
      expect(x1).toBeLessThan(x3);
    }
  });
});
