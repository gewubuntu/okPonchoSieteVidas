import { describe, expect, it } from 'vitest';
import { WORLD_MAP } from '../config/tuning';
import { layoutStops } from './mapLayout';
import { stepWalk, walkPose, type Walk } from './mapWalk';

const STOPS = layoutStops(0);
const AT = (here: number): Walk => ({ here, hop: null });
/** Every pose of a walk, a frame of 16 ms at a time, until he stands. */
function walkFrames(from: number, to: number, ms = 16) {
  const poses = [walkPose(AT(from), STOPS)];
  let walk = AT(from);
  for (let i = 0; i < 2000; i++) {
    walk = stepWalk(walk, to, ms, STOPS);
    poses.push(walkPose(walk, STOPS));
    if (walk.hop === null) return { poses, walk, ms: (i + 1) * ms };
  }
  throw new Error('he never arrives');
}

describe('GDD-UI-07 the walk on the map', () => {
  it('GDD-UI-07 standing, he looks right in his standing pose at his place', () => {
    expect(walkPose(AT(1), STOPS)).toEqual({ x: STOPS[1]!.stand, y: STOPS[1]!.top, left: false, look: 'idle' });
    expect(stepWalk(AT(1), 1, 500, STOPS)).toEqual(AT(1));
  });

  it('GDD-UI-07 he runs to the edge, hops over the hilo and runs on, to the stop he was sent to, never jumping in place', () => {
    for (const [from, to] of [[0, 1], [1, 0], [0, 4], [4, 1]] as const) {
      const { poses, walk } = walkFrames(from, to);
      expect(walk).toEqual(AT(to));
      const steps = poses.slice(1).map((p, i) => Math.hypot(p.x - poses[i]!.x, p.y - poses[i]!.y));
      expect(Math.max(...steps), `${from} to ${to}`).toBeLessThan(9);
      const looks = new Set(poses.map((p) => p.look));
      for (const look of ['jump1', 'apex', 'fall0'] as const) expect(looks.has(look), look).toBe(true);
      expect([...looks].filter((l) => l.startsWith('run')).length, `${from} to ${to}`).toBeGreaterThanOrEqual(3);
      // On his way he looks where he goes.
      expect(poses.slice(1, -1).every((p) => p.left === to < from)).toBe(true);
    }
  });

  it('GDD-UI-07 the hop is as high as set over the line between the two edges, and only over the gap', () => {
    const { poses } = walkFrames(0, 1, 4);
    const [a, b] = [STOPS[0]!, STOPS[1]!];
    const off = a.x + a.w - WORLD_MAP.stand.edge, on = b.x + WORLD_MAP.stand.edge;
    const over = poses.filter((p) => p.x > off && p.x < on).map((p) => a.top + ((b.top - a.top) * (p.x - off)) / (on - off) - p.y);
    expect(Math.max(...over)).toBeGreaterThan(WORLD_MAP.walk.hopPx - 0.5);
    expect(Math.max(...over)).toBeLessThanOrEqual(WORLD_MAP.walk.hopPx + 1e-9);
    for (const p of poses.filter((q) => q.x < off)) expect(p.y).toBe(a.top);
  });

  it('GDD-UI-07 turned back on the way he finishes the hop he began and then turns', () => {
    const under = stepWalk(AT(0), 2, 100, STOPS);
    expect(under.hop?.to).toBe(1);
    const same = stepWalk(under, 0, 16, STOPS);
    expect(same.hop).toEqual({ to: 1, ms: 116 });
    let walk = same;
    for (let i = 0; i < 400 && walk.hop?.to !== 0; i++) walk = stepWalk(walk, 0, 16, STOPS);
    expect(walk.here).toBe(1);
    expect(walkPose(walk, STOPS).left).toBe(true);
  });

  it('GDD-UI-07 one long frame takes him as far as many short ones', () => {
    const { ms } = walkFrames(0, 4);
    expect(stepWalk(AT(0), 4, ms, STOPS)).toEqual(AT(4));
    const half = stepWalk(AT(0), 4, 800, STOPS);
    let walk = AT(0);
    for (let i = 0; i < 100; i++) walk = stepWalk(walk, 4, 8, STOPS);
    expect(walk.here).toBe(half.here);
    expect(walk.hop?.ms).toBeCloseTo(half.hop!.ms, 6);
  });
});
