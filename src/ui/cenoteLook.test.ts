import { describe, expect, it } from 'vitest';
import { LAB_5C_LAJA, LAB_5C_LEVEL, LAB_5C_POOLS } from '../levels/lab5c';
import { startRun, type RunState } from '../sim/run';
import { backingAt, backingRects, CENOTE_FX_STEPS, crackLines, diveLines, fxDrops, hasCenoteThings, stepCenoteFx, surfaces, waterRects, waveAt, type CenoteFx } from './cenoteLook';

// GDD-WLD-24, GDD-WLD-25, GDD-MOV-10: the cenote's first look, over lab-5c's real tiles.
const run = startRun(LAB_5C_LEVEL);
const after = (player: Partial<RunState['player']>, o: Partial<RunState> = {}): RunState => ({ ...run, ...o, player: { ...run.player, ...player } });
const splash: CenoteFx = { kind: 'splash', x: 100, y: 208, age: 0, power: 1 };

describe('GDD-WLD-24 the cenote drawn', () => {
  it('GDD-WLD-24 only a level with water or crusts has any of it', () => {
    expect(hasCenoteThings(LAB_5C_LEVEL)).toBe(true);
    expect(hasCenoteThings({ ...LAB_5C_LEVEL, pools: [] })).toBe(true);
    const { pools: _p, lajas: _l, ...dry } = LAB_5C_LEVEL;
    expect(hasCenoteThings(dry)).toBe(false);
  });

  it('GDD-WLD-24 water is drawn in every tile of a pool that is not rock, and in no other', () => {
    const drawn = new Set(waterRects(LAB_5C_LEVEL).flatMap((r) => Array.from({ length: r.w / 16 }, (_, i) => `${r.x / 16 + i},${r.y / 16}`)));
    for (const p of LAB_5C_POOLS) {
      for (let row = p.row0; row <= p.row1; row++) for (let col = p.col0; col <= p.col1; col++) expect(drawn.has(`${col},${row}`), `${col},${row}`).toBe(!LAB_5C_LEVEL.world.solidTile(col, row));
    }
    expect(drawn.has('24,13')).toBe(false);
    expect(drawn.has('31,12')).toBe(false);
  });

  it('GDD-WLD-24 the surface is drawn where air or a crust is over the water, not under rock', () => {
    const tops = surfaces(LAB_5C_LEVEL).map((s) => [s.x / 16, s.y / 16, s.w / 16]);
    // Under the crust, in the mirror room (from the tunnel's mouth to its wall) and the open sky's whole pool.
    expect(tops).toEqual([[30, 13, 5], [57, 13, 25], [93, 22, 37]]);
  });

  it('GDD-WLD-24 light falls straight down: sky over the first room, night in the tunnel, a beam in the mirror room', () => {
    expect(backingAt(LAB_5C_LEVEL, 10, 5)).toEqual({ kind: 'sky', shade: 0 });
    expect(backingAt(LAB_5C_LEVEL, 10, 12)).toBeNull();
    expect(backingAt(LAB_5C_LEVEL, 44, 15)).toEqual({ kind: 'night', shade: 1 });
    expect(backingAt(LAB_5C_LEVEL, 70, 13)).toEqual({ kind: 'beam', shade: 0.5 });
    expect(backingAt(LAB_5C_LEVEL, 75, 10)!.kind).toBe('night');
    expect(backingAt(LAB_5C_LEVEL, 105, 20)!.kind).toBe('sky');
    // The bright sky needs no rectangle.
    expect(backingRects(LAB_5C_LEVEL).every((r) => r.kind !== 'sky' || r.shade > 0)).toBe(true);
  });

  it('GDD-WLD-25 a crust has the same three cracks, from its top to its foot, inside it', () => {
    const lines = crackLines(LAB_5C_LAJA);
    expect(lines).toHaveLength(3);
    for (const l of lines) {
      expect(l[0]!.y).toBe(192);
      expect(l.at(-1)!.y).toBe(208);
      for (const p of l) expect(p.x > 480 && p.x < 560).toBe(true);
    }
  });

  it('GDD-WLD-24 a splash, a breach, bubbles and a broken crust each begin their effect once, and each ends', () => {
    expect(stepCenoteFx([], run, after({ x: 500, y: 226, vy: 480, water: 'splash' }), LAB_5C_LEVEL)).toEqual([{ kind: 'splash', x: 500, y: 208, age: 0, power: 1 }]);
    expect(stepCenoteFx([], run, after({ x: 1700, y: 360, vy: -240, water: 'out' }), LAB_5C_LEVEL)).toEqual([{ kind: 'out', x: 1700, y: 352, age: 0, power: 0.5 }]);
    const broken = after({ x: 500 }, { lajasBroken: [true] });
    expect(stepCenoteFx([], run, broken, LAB_5C_LEVEL)).toEqual([{ kind: 'chips', x: 500, y: 192, age: 0, power: 1, laja: 0 }]);
    expect(stepCenoteFx([], broken, broken, LAB_5C_LEVEL)).toEqual([]);
    const rising = after({ x: 500, y: 300, vy: -200, swimming: true, jumpHeldSteps: 9 }, { clock: 10 });
    expect(stepCenoteFx([], run, rising, LAB_5C_LEVEL).map((e) => e.kind)).toEqual(['bubble']);
    expect(stepCenoteFx([], run, after({ x: 500, y: 300, vy: 60, swimming: true }, { clock: 10 }), LAB_5C_LEVEL)).toEqual([]);
    expect(stepCenoteFx([{ ...splash, age: CENOTE_FX_STEPS.splash - 1 }], run, after({}), LAB_5C_LEVEL)).toEqual([]);
    expect(stepCenoteFx([splash], run, after({}, { phase: 'respawning' }), LAB_5C_LEVEL)).toEqual([]);
  });

  it('GDD-WLD-24 drops fly up from the surface and are gone once they are back under it; a crust falls in chips', () => {
    const early = fxDrops({ ...splash, age: 6 }, LAB_5C_LEVEL);
    expect(early.length).toBeGreaterThan(8);
    for (const d of early) expect(d.y).toBeLessThanOrEqual(208);
    const chips = fxDrops({ kind: 'chips', x: 520, y: 192, age: 30, power: 1, laja: 0 }, LAB_5C_LEVEL);
    expect(chips).toHaveLength(15);
    for (const d of chips) expect(d.y).toBeGreaterThan(192);
  });

  it('GDD-WLD-24 the surface is still within a pixel, and rises at a splash', () => {
    for (let x = 0; x < 200; x += 4) expect(Math.abs(waveAt(x, 77, []))).toBeLessThanOrEqual(1);
    expect(Math.abs(waveAt(100, 0, [splash]))).toBeGreaterThan(1);
  });

  it('GDD-MOV-10 the dive has its lines once it drops, not in the tuck', () => {
    expect(diveLines(undefined, 100, 200)).toEqual([]);
    expect(diveLines(4, 100, 200)).toEqual([]);
    const lines = diveLines(12, 100, 200);
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l.y + l.h).toBeLessThanOrEqual(168);
  });
});
