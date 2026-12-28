// GDD-ART-07: the bars beside the picture, where they are and what their elements carry (on a stand-in for the page).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { layoutSideBars, SideBars } from './sideBars';

/** The canvas of an 844 x 390 phone: 390 * 16 / 9 wide, in the middle. */
const PHONE = { left: (844 - (390 * 16) / 9) / 2, top: 0, right: 844 - (844 - (390 * 16) / 9) / 2, bottom: 390 };

describe('GDD-ART-07 bars beside the picture', () => {
  it('GDD-ART-07 a wide screen has a bar on each side, as tall as the picture', () => {
    const bars = layoutSideBars(PHONE, { w: 844, h: 390 });
    expect(bars.left!.x).toBe(0);
    expect(bars.left!.y).toBe(0);
    expect(bars.left!.w).toBeCloseTo(75.33, 2);
    expect(bars.left!.h).toBe(390);
    expect(bars.right!.x).toBeCloseTo(768.67, 2);
    expect(bars.right!.w).toBeCloseTo(75.33, 2);
    expect(bars.right!.h).toBe(390);
    expect(bars.px).toBeCloseTo(0.7222, 4);
  });

  it('GDD-ART-07 a picture as wide as the page has no bars', () => {
    expect(layoutSideBars({ left: 0, top: 0, right: 960, bottom: 540 }, { w: 960, h: 540 })).toEqual({ left: null, right: null, px: 1 });
  });

  it('GDD-ART-07 a strip under 1 px is no bar', () => {
    const half = layoutSideBars({ left: 0.5, top: 0, right: 959.5, bottom: 540 }, { w: 960, h: 540 });
    expect([half.left, half.right]).toEqual([null, null]);
    const one = layoutSideBars({ left: 1, top: 0, right: 959, bottom: 540 }, { w: 960, h: 540 });
    expect(one.left).toEqual({ x: 0, y: 0, w: 1, h: 540 });
    expect(one.right).toEqual({ x: 959, y: 0, w: 1, h: 540 });
  });

  it('GDD-ART-07 bars above and below a tall page are not drawn', () => {
    const tall = layoutSideBars({ left: 0, top: 287.5, right: 400, bottom: 512.5 }, { w: 400, h: 800 });
    expect([tall.left, tall.right]).toEqual([null, null]);
  });

  it('GDD-ART-07 a bar takes the picture top and height, each side on its own', () => {
    const one = layoutSideBars({ left: 0, top: 10, right: 900, bottom: 516 }, { w: 960, h: 540 });
    expect(one.left).toBeNull();
    expect(one.right).toEqual({ x: 900, y: 10, w: 60, h: 506 });
  });
});

interface FakeElement {
  style: Record<string, string> & { cssText?: string };
  attributes: Record<string, string>;
  removed: boolean;
}

describe('GDD-ART-07 the bars elements', () => {
  let children: (FakeElement | 'game')[] = [];
  let writes = 0;
  const made: FakeElement[] = [];

  const element = (): FakeElement & { setAttribute(n: string, v: string): void; remove(): void } => {
    const style: Record<string, string> = {};
    const el: FakeElement & { setAttribute(n: string, v: string): void; remove(): void } = {
      style: new Proxy(style, {
        set(target, key: string, value: string) {
          writes++;
          target[key] = value;
          return true;
        },
      }),
      attributes: {},
      removed: false,
      setAttribute(n: string, v: string) {
        el.attributes[n] = v;
      },
      remove() {
        el.removed = true;
        children = children.filter((c) => c !== el);
      },
    };
    made.push(el);
    return el;
  };

  beforeEach(() => {
    children = ['game'];
    writes = 0;
    made.length = 0;
    vi.stubGlobal('document', {
      createElement: () => element(),
      getElementById: (id: string) => (id === 'game' ? 'game' : null),
      body: { insertBefore: (el: FakeElement, before: 'game' | null) => children.splice(before === null ? children.length : children.indexOf(before), 0, el) },
      documentElement: { clientWidth: 844 },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const setUp = () => {
    const bars = new SideBars();
    return { bars, left: made[0]!, right: made[1]! };
  };

  it('GDD-ART-07 two elements go before the game, fixed, hidden from readers and taking no pointer', () => {
    const { left, right } = setUp();
    expect(children).toEqual([left, right, 'game']);
    for (const el of [left, right]) {
      expect(el.attributes['aria-hidden']).toBe('true');
      expect(el.attributes['style']).toContain('position:fixed');
      expect(el.attributes['style']).toContain('pointer-events:none');
      expect(el.attributes['style']).toContain('image-rendering:pixelated');
      expect(el.attributes['style']).toContain('display:none');
    }
    // The right one is the left one mirrored, so its weave starts at the page's edge too and its edge lies along the picture.
    expect(right.attributes['style']).toContain('transform:scaleX(-1)');
    expect(left.attributes['style']).not.toContain('scaleX');
  });

  it('GDD-ART-07 the bars lie on the strips, their weave and edge sized by the picture', () => {
    const { bars, left, right } = setUp();
    bars.update(PHONE, false);
    const px = 390 / 540;
    for (const el of [left, right]) {
      expect(el.style['display']).toBe('');
      expect(el.style['top']).toBe('0px');
      expect(el.style['height']).toBe('390px');
      expect(parseFloat(el.style['width']!)).toBeCloseTo(75.33, 2);
      expect(el.style['backgroundImage']).toMatch(/edge\.png.*weave\.png/);
      expect(el.style['backgroundRepeat']).toBe('repeat-y, repeat');
      expect(el.style['backgroundPosition']).toBe('right top, left top');
      const [edge, weave] = el.style['backgroundSize']!.split(', ').map((s) => s.split(' ').map(parseFloat));
      expect(edge).toEqual([expect.closeTo(14 * px, 4), expect.closeTo(20 * px, 4)]);
      expect(weave).toEqual([expect.closeTo(48 * px, 4), expect.closeTo(64 * px, 4)]);
    }
    expect(left.style['left']).toBe('0px');
    expect(parseFloat(right.style['left']!)).toBeCloseTo(768.67, 2);
  });

  it('GDD-ART-07 a level mutes the edge', () => {
    const { bars, left } = setUp();
    bars.update(PHONE, true);
    expect(left.style['backgroundImage']).toContain('edge-quiet.png');
    bars.update(PHONE, false);
    expect(left.style['backgroundImage']).not.toContain('edge-quiet.png');
  });

  it('GDD-ART-07 the style is written only when something changed', () => {
    const { bars } = setUp();
    bars.update(PHONE, false);
    const after = writes;
    expect(after).toBeGreaterThan(0);
    bars.update({ ...PHONE }, false);
    expect(writes).toBe(after);
    for (const moved of [{ left: PHONE.left + 1 }, { top: 1 }, { right: PHONE.right - 1 }, { bottom: 389 }]) {
      const before = writes;
      bars.update({ ...PHONE, ...moved }, false);
      expect(writes, JSON.stringify(moved)).toBeGreaterThan(before);
    }
    bars.update(PHONE, false);
    const quietBefore = writes;
    bars.update(PHONE, true);
    expect(writes).toBeGreaterThan(quietBefore);
    // The page alone grows.
    const pageBefore = writes;
    vi.stubGlobal('document', { documentElement: { clientWidth: 900 } });
    bars.update(PHONE, true);
    expect(writes).toBeGreaterThan(pageBefore);
  });

  it('GDD-ART-07 a picture as wide as the page hides both bars', () => {
    const { bars, left, right } = setUp();
    bars.update(PHONE, false);
    bars.update({ left: 0, top: 0, right: 844, bottom: 475 }, false);
    expect([left.style['display'], right.style['display']]).toEqual(['none', 'none']);
  });

  it('GDD-ART-07 destroy removes both bars', () => {
    const { bars, left, right } = setUp();
    bars.destroy();
    expect([left.removed, right.removed]).toEqual([true, true]);
    expect(children).toEqual(['game']);
  });
});
