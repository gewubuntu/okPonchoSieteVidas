import { describe, expect, it } from 'vitest';
import { gripAt, type Liana, type LianaState } from '../sim/liana';
import { lianaPose } from './lianaPose';

// GDD-WLD-19: the expected values are the plan's, worked from `gripAt`'s pinned values for a 4-tile liana (64 px): at step 10 of its swing it
// is 22.5° from straight down (45° x sin 30°), its grip 24.4917 px across and 59.1283 px down from the anchor.

const L4: Liana = { x: 200, y: 64, length: 64 };
const FREE: LianaState = { phase: 'free' };
const held = (k: number, dir: 1 | -1 = 1): LianaState => ({ phase: 'held', k, dir });
const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

describe('GDD-WLD-19 the liana drawn', () => {
  it('GDD-WLD-19 free at rest the grip hangs straight under the anchor, the vine unturned, at any alpha', () => {
    for (const alpha of [0, 0.3, 1]) {
      const pose = lianaPose(L4, FREE, FREE, alpha);
      expect(pose.grip.x).toBeCloseTo(200, 9);
      expect(pose.grip.y).toBeCloseTo(128, 9);
      expect(pose.rotation).toBeCloseTo(0, 9);
    }
  });

  it('GDD-WLD-19 held k 10 dir 1 the grip is 22.5 degrees right and the vine turned by -22.5 degrees', () => {
    const pose = lianaPose(L4, held(10), held(10), 1);
    expect(pose.grip.x).toBeCloseTo(224.4917, 4);
    expect(pose.grip.y).toBeCloseTo(123.1283, 4);
    expect(pose.rotation).toBeCloseTo(-0.392699, 5);
  });

  it('GDD-WLD-19 held k 10 dir -1 the grip is 22.5 degrees left and the vine turned by +22.5 degrees', () => {
    const pose = lianaPose(L4, held(10, -1), held(10, -1), 1);
    expect(pose.grip.x).toBeCloseTo(175.5083, 4);
    expect(pose.grip.y).toBeCloseTo(123.1283, 4);
    expect(pose.rotation).toBeCloseTo(0.392699, 5);
  });

  it('GDD-WLD-19 between two steps the grip is the straight blend of the two grips, as Poncho is', () => {
    const was = gripAt(L4, held(9));
    const now = gripAt(L4, held(10));
    const half = lianaPose(L4, held(9), held(10), 0.5).grip;
    expect(half.x).toBeCloseTo(mid(was, now).x, 9);
    expect(half.y).toBeCloseTo(mid(was, now).y, 9);
    // The ends of the blend: the previous step's grip at alpha 0, this step's at alpha 1; and a quarter of the way at 0.25.
    for (const [alpha, want] of [
      [0, was],
      [1, now],
      [0.25, { x: was.x + (now.x - was.x) / 4, y: was.y + (now.y - was.y) / 4 }],
    ] as const) {
      const grip = lianaPose(L4, held(9), held(10), alpha).grip;
      expect(grip.x, `${alpha}`).toBeCloseTo(want.x, 9);
      expect(grip.y, `${alpha}`).toBeCloseTo(want.y, 9);
    }
  });

  it('GDD-WLD-19 across the wrap of the period, step 119 to step 0, the grip blends with no jump', () => {
    const pose = lianaPose(L4, held(119), held(0), 0.5);
    const m = mid(gripAt(L4, held(119)), gripAt(L4, held(0)));
    expect(Math.abs(pose.grip.x - m.x)).toBeLessThan(1e-9);
    expect(Math.abs(pose.grip.y - m.y)).toBeLessThan(1e-9);
    // Step 119 is 45° x sin(357°) = -2.355° (0.0411 rad left), step 0 straight down: the midpoint is about 0.0206 rad left, so the vine is
    // turned between 0 and +0.0411, never by a period's worth.
    expect(pose.rotation).toBeGreaterThan(0);
    expect(pose.rotation).toBeLessThan(0.0411);
    expect(pose.rotation).toBeCloseTo(-Math.atan2(m.x - 200, m.y - 64), 9);
  });

  it('GDD-WLD-19 no jump at the let-go: the let-go step settles from where the held grip was', () => {
    const settling: LianaState = { phase: 'settling', k: 20, dir: 1, s: 0 };
    for (const [alpha, state] of [[0, held(20)], [1, settling]] as const) {
      const grip = lianaPose(L4, held(20), settling, alpha).grip;
      expect(grip.x).toBeCloseTo(gripAt(L4, state).x, 9);
      expect(grip.y).toBeCloseTo(gripAt(L4, state).y, 9);
    }
  });

  it('GDD-WLD-19 settling, between two steps the grip is the straight blend of the two grips', () => {
    const was: LianaState = { phase: 'settling', k: 20, dir: 1, s: 4 };
    const now: LianaState = { phase: 'settling', k: 20, dir: 1, s: 5 };
    const [a, b] = [gripAt(L4, was), gripAt(L4, now)];
    // The two steps' grips differ, so each end and the middle read the blend.
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(0.05);
    expect(Math.abs(a.y - b.y)).toBeGreaterThan(0.001);
    for (const [alpha, want] of [
      [0, a],
      [0.5, mid(a, b)],
      [1, b],
    ] as const) {
      const grip = lianaPose(L4, was, now, alpha).grip;
      expect(grip.x, `${alpha}`).toBeCloseTo(want.x, 9);
      expect(grip.y, `${alpha}`).toBeCloseTo(want.y, 9);
    }
  });
});
