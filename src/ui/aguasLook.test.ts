import { describe, expect, it } from 'vitest';
import { ANGUILA, LLUVIA, STEP, TILE } from '../config/tuning';
import { LEVEL_5_3, LEVEL_5_3_ANGUILAS, LEVEL_5_3_HUNDIDOS, LEVEL_5_3_LLUVIAS, LEVEL_5_3_SALTS, LEVEL_5_3_WALL } from '../levels/level5-3';
import { anguilaBox, type AnguilaState } from '../sim/anguila';
import { fallsAt, strawFloor, strawsAt } from '../sim/lluvia';
import { withPools } from '../sim/water';
import { AGUAS_COLOURS, clouds, EEL, eelBits, HUNDIDOS, hundidoBits, MIST, mistAt, mistBits, RAIN, rainBits, saltRects, trembleAt, type AguasBit } from './aguasLook';
import { CENOTE_FX_STEPS, type CenoteFx } from './cenoteLook';

// GDD-WLD-28: 5-3's things as drawn, over the level's real data.
const span = (bits: readonly AguasBit[]) => ({ x0: Math.min(...bits.map((b) => b.x)), x1: Math.max(...bits.map((b) => b.x + b.w)), y0: Math.min(...bits.map((b) => b.y)), y1: Math.max(...bits.map((b) => b.y + b.h)) });
const of = (bits: readonly AguasBit[], ...tones: string[]) => bits.filter((b) => tones.includes(b.tone));
const world = withPools(LEVEL_5_3.world, LEVEL_5_3.pools!);
const all = clouds(LEVEL_5_3);
const hole = (o: Partial<CenoteFx> = {}): CenoteFx => ({ kind: 'mist', x: 200, y: 22 * TILE, age: 6, power: 1, ...o });

const eel = (o: Partial<AnguilaState> = {}): AnguilaState => ({ x: 960, phase: 'follow', t: 0, still: 0, up: 0, ...o });
const open = () => true;

describe('GDD-WLD-24 the cloud drawn', () => {
  it('GDD-WLD-24 a cloud lies on the top edge of every salt, and nowhere in rock', () => {
    expect(new Set(all.map((c) => c.y))).toEqual(new Set(LEVEL_5_3_SALTS.map((s) => s.row0 * TILE)));
    for (const c of all) for (let x = c.x; x < c.x + c.w; x += TILE) expect(world.solidTile(x / TILE, c.y / TILE), `${x}`).toBe(false);
    // The false floor's runs on under the thin wall, where rock is right over it.
    const floor = all.filter((c) => c.x < 46 * TILE);
    expect(floor.map((c) => [c.x / TILE, c.w / TILE, c.under])).toEqual([[8, LEVEL_5_3_WALL.col0 - 8, false], [30, 1, true], [31, 15, false]]);
    for (const r of saltRects(LEVEL_5_3)) expect(r.y).toBeGreaterThanOrEqual(22 * TILE);
  });

  it('GDD-WLD-24 its mist covers the line its whole length, swells no further than it may, and drifts', () => {
    const c = all[0]!;
    for (const clock of [0, 500, 3000]) {
      const bank = of(mistBits(c, clock, [], c.x, c.x + c.w), 'mist');
      expect(bank).toHaveLength(c.w / MIST.bit);
      for (const b of bank) {
        expect(b.y).toBeGreaterThanOrEqual(c.y - MIST.over[1]);
        expect(b.y).toBeLessThan(c.y);
        expect(b.y + b.h).toBeLessThanOrEqual(c.y + MIST.below[1]);
      }
    }
    expect(mistBits(c, 0, [], c.x, c.x + 200)).not.toEqual(mistBits(c, 200, [], c.x, c.x + 200));
    // Under the wall it lies under the rock; only the part in view is worked out.
    expect(span(mistBits(all[1]!, 0, [], 0, 9999)).y0).toBeGreaterThanOrEqual(all[1]!.y);
    expect(span(mistBits(c, 0, [], 300, 340))).toMatchObject({ x0: 300, x1: 340 });
  });

  it('GDD-WLD-24 the veil before him is thin, so his feet are seen in it', () => {
    const c = all[0]!;
    for (const b of mistBits(c, 0, [], c.x, c.x + c.w, true)) expect(b.alpha).toBeLessThanOrEqual(0.45);
  });

  it('GDD-WLD-24 it opens where he goes through and closes again, on his cloud only', () => {
    const y = 22 * TILE;
    expect(mistAt(200, y, [])).toBe(1);
    expect(mistAt(200, y, [hole()])).toBe(0);
    expect(mistAt(200 + MIST.hole, y, [hole()])).toBe(1);
    expect(mistAt(200, y + 32, [hole()])).toBe(1);
    expect(mistAt(200, y, [hole({ age: CENOTE_FX_STEPS.mist - 1 })])).toBeGreaterThan(0.9);
    expect(mistAt(200, y, [hole({ kind: 'splash' })])).toBe(1);
    const c = all[0]!;
    expect(mistBits(c, 0, [hole()], 190, 210).length).toBeLessThan(mistBits(c, 0, [], 190, 210).length);
  });
});

describe('GDD-ENM-06 the Anguila drawn', () => {
  const [a] = LEVEL_5_3_ANGUILAS;

  it('GDD-ENM-06 in a strike her body stands where she hurts, as high, and she has no eyes', () => {
    for (const up of [16, 40, ANGUILA.height]) {
      const box = anguilaBox(a, eel({ phase: 'strike', up }));
      expect(span(of(eelBits(a, eel({ phase: 'strike', up }), 0, open), 'eel', 'eelDark')), `${up}`).toMatchObject({ x0: box.x0, x1: box.x1, y0: box.y0 });
    }
    expect(Object.keys(AGUAS_COLOURS)).not.toContain('eye');
  });

  it('GDD-ENM-06 she is a line in the mist, which rises the longer he stands still and keeps out of the rock', () => {
    const calm = span(eelBits(a, eel(), 0, open));
    expect(calm.x1 - calm.x0).toBe(EEL.long);
    expect(calm.y0).toBeGreaterThan(a.y - 14);
    expect(span(eelBits(a, eel({ still: 30 }), 0, open)).y0).toBe(calm.y0 - 3);
    expect(span(eelBits(a, eel(), 0, (x) => x < 960)).x1).toBeLessThanOrEqual(960);
  });

  it('GDD-ENM-06 the whirl bubbles up as high as she will reach before she strikes', () => {
    const early = of(eelBits(a, eel({ phase: 'whirl', t: 2 }), 0, open), 'bubble');
    const late = Array.from({ length: 12 }, (_, i) => of(eelBits(a, eel({ phase: 'whirl', t: 18 + i }), 0, open), 'bubble')).flat();
    expect(span(late).y0).toBeLessThan(a.y - ANGUILA.height + 8);
    expect(span(late).y0).toBeGreaterThan(a.y - ANGUILA.height - 8);
    expect(early.length).toBeLessThan(late.length / 12);
    for (const b of late) expect(Math.abs(b.x + 1 - 960)).toBeLessThanOrEqual(ANGUILA.width / 2);
  });

  it('GDD-ENM-06 scared off she goes, is not seen, and is back in the mist when she follows again', () => {
    expect(eelBits(a, eel({ phase: 'gone', t: 5 }), 0, open).length).toBeGreaterThan(0);
    expect(eelBits(a, eel({ phase: 'gone', t: 100 }), 0, open)).toEqual([]);
    expect(eelBits(a, eel({ phase: 'gone', t: ANGUILA.goneSteps - 5 }), 0, open).length).toBeGreaterThan(0);
    for (const t of [2, 60]) expect(span(eelBits(a, eel({ phase: 'settle', t }), 0, open)).y0, `${t}`).toBeGreaterThan(a.y - 1.5 * TILE - 1);
  });
});

describe('GDD-WLD-30 the straws drawn', () => {
  const [ark, front] = LEVEL_5_3_LLUVIAS;
  const col = 114;
  const only = (t: number) => rainBits(world, ark, t, col * TILE, col * TILE + 15);

  it('GDD-WLD-30 on every step the straws that hurt are drawn where they hurt, and end at the water', () => {
    const first = fallsAt(ark, col);
    for (let t = first; t < first + 60; t++) {
      const hurts = strawsAt(ark, col, t, world);
      const falling = of(only(t), 'straw').filter((b) => b.y > ark.row0 * TILE && b.h > 3);
      if (hurts && hurts.y1 - hurts.y0 > 8 && hurts.y0 > ark.row0 * TILE) expect(span(falling), `${t}`).toMatchObject({ y0: hurts.y0, y1: hurts.y1 });
      if (!hurts) expect(falling, `${t}`).toEqual([]);
      for (const b of only(t)) expect(b.y, `${t}`).toBeLessThanOrEqual(strawFloor(ark, col, world));
    }
  });

  it('GDD-WLD-30 each stroke shakes them, and its dust is down by him before the straws fall', () => {
    const roots = (t: number) => of(only(t), 'strawLight').map((b) => b.x);
    expect(roots(1)).not.toEqual(roots(0));
    expect(roots(1 + RAIN.shiverSteps)).toEqual(roots(0));
    expect(of(only(0), 'straw').every((b) => b.y === ark.row0 * TILE)).toBe(true);
    const last = LLUVIA.strokes * LLUVIA.beatSteps;
    expect(Math.max(...only(last).map((b) => b.y))).toBeGreaterThan(10 * TILE);
  });

  it('GDD-WLD-30 they grow again before the next round, and splash where they meet the water', () => {
    const tall = (t: number) => Math.max(...of(only(t), 'strawLight').filter((b) => b.y === ark.row0 * TILE).map((b) => b.h));
    expect(tall(0)).toBe(LLUVIA.length);
    expect(tall(fallsAt(ark, col) + 6)).toBeLessThan(6);
    expect(tall(ark.every)).toBe(LLUVIA.length);
    const lands = fallsAt(ark, col) - 1 + Math.ceil((strawFloor(ark, col, world) - TILE * ark.row0) / (LLUVIA.speed * STEP));
    expect(of(only(lands - 1), 'drop')).toEqual([]);
    expect(of(only(lands + 4), 'drop').length).toBeGreaterThan(0);
  });

  it('GDD-WLD-30 the front hangs in what is open of the roof only, each column whole until its turn', () => {
    const bits = rainBits(world, front, 200, 146 * TILE, 172 * TILE);
    for (const b of bits) expect(world.solidTile(Math.floor((b.x + b.w / 2) / TILE), front.row0), `${b.x}`).toBe(false);
    const hanging = (c: number) => Math.max(...of(bits, 'strawLight').filter((b) => b.y === front.row0 * TILE && Math.floor(b.x / TILE) === c).map((b) => b.h));
    expect(hanging(147)).toBeLessThan(hanging(170));
  });

  it('GDD-WLD-30 the water under it trembles after a stroke, and only there', () => {
    expect(Math.abs(trembleAt(114 * TILE, [ark, front], [1, 0]))).toBe(1);
    expect(trembleAt(114 * TILE, [ark, front], [1 + RAIN.shiverSteps, 0])).toBe(0);
    expect(trembleAt(150 * TILE, [ark, front], [1, 0])).toBe(0);
    expect(trembleAt(114 * TILE, [ark, front], [0, 0])).toBe(0);
  });
});

describe('GDD-WLD-28 the drowned things drawn', () => {
  it('GDD-WLD-28 each stands on rock, its box free of it, and is drawn inside its box', () => {
    for (const h of LEVEL_5_3_HUNDIDOS) {
      const name = `${h.kind} at ${h.col0}`;
      for (let col = h.col0; col <= h.col1; col++) {
        expect(world.solidTile(col, h.row1 + 1), name).toBe(true);
        for (let row = h.row0; row <= h.row1; row++) expect(world.solidTile(col, row), `${name}, ${col} ${row}`).toBe(false);
      }
      const drawn = span(hundidoBits(h));
      expect(drawn.x0, name).toBeGreaterThanOrEqual(h.col0 * TILE - 2);
      expect(drawn.x1, name).toBeLessThanOrEqual((h.col1 + 1) * TILE + 2);
      expect(drawn.y0, name).toBeGreaterThanOrEqual(h.row0 * TILE - 4);
      expect(Math.abs(drawn.y1 - (h.row1 + 1) * TILE), name).toBeLessThanOrEqual(4);
      if (h.kind !== 'arbol') expect(HUNDIDOS[h.kind].w, name).toBeLessThanOrEqual((h.col1 - h.col0 + 1) * TILE);
    }
  });
});
