import { describe, expect, it } from 'vitest';
import { Fingers } from './fingers';

const places = (f: Fingers<string>) => f.live.map((x) => ({ claim: x.claim, x: x.x, y: x.y }));
const downs = (f: Fingers<string>) => f.live.map((x) => ({ anchorX: x.anchorX, downY: x.downY }));

describe('GDD-CTL-03 fingers on the page', () => {
  it('a finger is live from down to up, with its claim and where it is now', () => {
    const f = new Fingers<string>();
    expect(f.live).toEqual([]);
    f.down(1, 'jump', 10, 20);
    expect(places(f)).toEqual([{ claim: 'jump', x: 10, y: 20 }]);
    f.move(1, 30, 40);
    expect(places(f)).toEqual([{ claim: 'jump', x: 30, y: 40 }]);
    f.up(1);
    expect(f.live).toEqual([]);
  });

  it('fingers are listed oldest first', () => {
    const f = new Fingers<string>();
    f.down(5, 'a', 0, 0);
    f.down(2, 'b', 0, 0);
    f.down(9, 'c', 0, 0);
    expect(f.live.map((x) => x.claim)).toEqual(['a', 'b', 'c']);
    f.up(2);
    expect(f.live.map((x) => x.claim)).toEqual(['a', 'c']);
  });

  it('a move or an up for an unknown pointer does nothing', () => {
    const f = new Fingers<string>();
    f.down(1, 'move', 10, 20);
    f.move(2, 99, 99);
    f.up(3);
    expect(places(f)).toEqual([{ claim: 'move', x: 10, y: 20 }]);
  });

  it('the same pointer down again is a new finger with a new key (L-036)', () => {
    const f = new Fingers<string>();
    const first = f.down(1, 'move', 0, 0).key;
    f.up(1);
    const second = f.down(1, 'move', 0, 0).key;
    expect(second).not.toBe(first);
    expect(f.live.map((x) => x.key)).toEqual([second]);
  });

  it('a down for a pointer that never lifted replaces that finger and goes last', () => {
    const f = new Fingers<string>();
    const one = f.down(1, 'a', 0, 0).key;
    const two = f.down(2, 'b', 0, 0).key;
    const again = f.down(1, 'c', 5, 5).key;
    expect(again).not.toBe(one);
    expect(f.live.map((x) => x.key)).toEqual([two, again]);
    expect(f.live.map((x) => x.claim)).toEqual(['b', 'c']);
  });

  it('clear drops every finger, and a pointer down after it is a new finger', () => {
    const f = new Fingers<string>();
    const one = f.down(1, 'move', 0, 0).key;
    f.down(2, 'jump', 0, 0);
    f.clear();
    expect(f.live).toEqual([]);
    f.move(1, 9, 9);
    expect(f.live).toEqual([]);
    const again = f.down(1, 'claw', 3, 4);
    expect(again.key).not.toBe(one);
    expect(places(f)).toEqual([{ claim: 'claw', x: 3, y: 4 }]);
  });

  it('a move changes only that finger\'s place, not its claim', () => {
    const f = new Fingers<string>();
    f.down(1, 'jump', 0, 0);
    f.down(2, 'move', 50, 60);
    f.move(1, 300, 10);
    expect(places(f)).toEqual([
      { claim: 'jump', x: 300, y: 10 },
      { claim: 'move', x: 50, y: 60 },
    ]);
  });

  it('GDD-CTL-03 a finger keeps where it went down as it slides', () => {
    const f = new Fingers<string>();
    const down = f.down(1, 'move', 100, 200);
    expect([down.x, down.y, down.anchorX, down.downY]).toEqual([100, 200, 100, 200]);
    f.move(1, 150, 180);
    const [live] = f.live;
    expect([live!.x, live!.y, live!.anchorX, live!.downY]).toEqual([150, 180, 100, 200]);
    // The same pointer down again is a new finger, which keeps its own landing.
    f.down(1, 'move', 7, 8);
    f.move(1, 9, 9);
    expect(downs(f)).toEqual([{ anchorX: 7, downY: 8 }]);
  });

  it("GDD-CTL-03 a move can carry the finger's centre along", () => {
    const f = new Fingers<string>();
    f.down(1, 'move', 100, 200);
    f.down(2, 'move', 300, 200);
    f.move(1, 170, 200, (finger) => finger.x - 60);
    expect(downs(f)).toEqual([
      { anchorX: 110, downY: 200 },
      { anchorX: 300, downY: 200 },
    ]);
    // The function reads the finger after it moved: its place is the new one.
    f.move(2, 340, 190, (finger) => finger.x + finger.y);
    expect(f.live.map((x) => x.anchorX)).toEqual([110, 530]);
    // A pointer id that is not down: nothing, and the function is not asked.
    let asked = 0;
    f.move(9, 5, 5, () => ++asked);
    expect(asked).toBe(0);
    expect(f.live.map((x) => x.anchorX)).toEqual([110, 530]);
  });

  it('GDD-CTL-03 reanchor puts the centre where the finger is', () => {
    const f = new Fingers<string>();
    const a = f.down(1, 'move', 100, 200).key;
    f.down(2, 'move', 300, 200);
    f.move(1, 150, 200);
    f.move(2, 340, 200);
    f.reanchor(a);
    expect(f.live.map((x) => x.anchorX)).toEqual([150, 300]);
    f.reanchor('9:99');
    expect(f.live.map((x) => x.anchorX)).toEqual([150, 300]);
  });

  it("GDD-CTL-03 remap moves every finger's place, centre and landing height, and keeps its key and claim", () => {
    const f = new Fingers<string>();
    const a = f.down(1, 'move', 100, 200);
    const b = f.down(2, 'jump', 300, 50);
    f.move(1, 170, 180, (finger) => finger.x - 60); // its centre (110) is no longer where it is (170)
    const keys = f.live.map((x) => x.key);
    f.remap((x) => 2 * x + 1, (y) => y - 3);
    expect(f.live.map((x) => ({ x: x.x, y: x.y, anchorX: x.anchorX, downY: x.downY }))).toEqual([
      { x: 341, y: 177, anchorX: 221, downY: 197 },
      { x: 601, y: 47, anchorX: 601, downY: 47 },
    ]);
    expect(f.live.map((x) => x.key)).toEqual(keys);
    expect(f.live.map((x) => x.claim)).toEqual(['move', 'jump']);
    // The finger objects are the same ones, kept in order: a later move still reaches them.
    expect(f.live[0]).toBe(a);
    expect(f.live[1]).toBe(b);
    f.move(2, 10, 10);
    expect(f.live[1]!.anchorX).toBe(601);
  });
});
