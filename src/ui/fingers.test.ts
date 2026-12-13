import { describe, expect, it } from 'vitest';
import { Fingers } from './fingers';

const places = (f: Fingers<string>) => f.live.map((x) => ({ claim: x.claim, x: x.x, y: x.y }));
const downs = (f: Fingers<string>) => f.live.map((x) => ({ downX: x.downX, downY: x.downY }));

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
    const down = f.down(1, 'move', 10, 20);
    expect([down.x, down.y, down.downX, down.downY]).toEqual([10, 20, 10, 20]);
    f.move(1, 50, 60);
    const [live] = f.live;
    expect([live!.x, live!.y, live!.downX, live!.downY]).toEqual([50, 60, 10, 20]);
    // The same pointer down again is a new finger, which keeps its own landing.
    f.down(1, 'move', 7, 8);
    f.move(1, 9, 9);
    expect(downs(f)).toEqual([{ downX: 7, downY: 8 }]);
  });
});
