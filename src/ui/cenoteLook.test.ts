import { describe, expect, it } from 'vitest';
import { LEVEL_5_1, LEVEL_5_1_CURRENT, LEVEL_5_1_POOLS, LEVEL_5_1_POPOTES } from '../levels/level5-1';
import { LEVEL_5_3, LEVEL_5_3_SALTS } from '../levels/level5-3';
import { LEVEL_5_4 } from '../levels/level5-4';
import { LEVEL_5_2, LEVEL_5_2_GOTERAS, LEVEL_5_2_LUCES, LEVEL_5_2_MURO } from '../levels/level5-2';
import { startRun, type RunState } from '../sim/run';
import { backingAt, CENOTE_FX_STEPS, currentStreaks, diveLines, fxDrops, hasCenoteThings, litWater, shiverAt, skyWindows, stepCenoteFx, STRAWS, strawsOf, surfaces, waterRects, waveAt, type CenoteFx } from './cenoteLook';

// GDD-WLD-24, GDD-WLD-25, GDD-MOV-10: the cenote as drawn, over 5-1's real tiles.
const run = startRun(LEVEL_5_1);
const after = (player: Partial<RunState['player']>, o: Partial<RunState> = {}): RunState => ({ ...run, ...o, player: { ...run.player, ...player } });
const splash: CenoteFx = { kind: 'splash', x: 100, y: 208, age: 0, power: 1 };

/** 5-1's current's streaks at `clock`. */
const at = (clock: number) => currentStreaks(LEVEL_5_1, clock);

/** The middle, up and down, of all an effect of 5-3's throws. */
const middle = (e: CenoteFx) => fxDrops(e, LEVEL_5_3).reduce((sum, d, _, all) => sum + d.y / all.length, 0);

describe('GDD-WLD-24 the cenote drawn', () => {
  it('GDD-WLD-24 only a level with water, crusts or popotes has any of it', () => {
    expect(hasCenoteThings(LEVEL_5_1)).toBe(true);
    expect(hasCenoteThings({ ...LEVEL_5_1, pools: [] })).toBe(true);
    const { pools: _p, lajas: _l, popotes: _s, ...dry } = LEVEL_5_1;
    expect(hasCenoteThings(dry)).toBe(false);
  });

  it('GDD-WLD-24 water is drawn in every tile of a pool that is not rock, and in no other', () => {
    const drawn = new Set(waterRects(LEVEL_5_1).flatMap((r) => Array.from({ length: r.w / 16 }, (_, i) => `${r.x / 16 + i},${r.y / 16}`)));
    for (const p of LEVEL_5_1_POOLS) {
      for (let row = p.row0; row <= p.row1; row++) for (let col = p.col0; col <= p.col1; col++) expect(drawn.has(`${col},${row}`), `${col},${row}`).toBe(!LEVEL_5_1.world.solidTile(col, row));
    }
    expect(drawn.has('24,13')).toBe(false);
    expect(drawn.has('31,12')).toBe(false);
  });

  it('GDD-WLD-24 the surface is drawn where air or a crust is over the water, not under rock', () => {
    const tops = surfaces(LEVEL_5_1).map((s) => [s.x / 16, s.y / 16, s.w / 16]);
    // Under the crust, in the mirror room (from the tunnel's mouth to its wall) and the open sky's whole pool.
    expect(tops).toEqual([[30, 13, 5], [57, 13, 25], [93, 22, 37], [136, 22, 7], [145, 22, 7], [154, 22, 7], [179, 39, 6], [197, 39, 6]]);
  });

  it('GDD-WLD-24 light falls straight down: sky over the first room, night in the tunnel, a beam in the mirror room', () => {
    expect(backingAt(LEVEL_5_1, 10, 5)).toEqual({ kind: 'sky', shade: 0 });
    expect(backingAt(LEVEL_5_1, 10, 12)).toBeNull();
    expect(backingAt(LEVEL_5_1, 44, 15)).toEqual({ kind: 'night', shade: 1 });
    expect(backingAt(LEVEL_5_1, 70, 13)).toEqual({ kind: 'beam', shade: 0.5 });
    expect(backingAt(LEVEL_5_1, 75, 10)!.kind).toBe('night');
    expect(backingAt(LEVEL_5_1, 105, 20)!.kind).toBe('sky');
  });

  it('GDD-ART-06 the open sky is seen through every column open to it, from the top of the level down to its first rock, and through no other', () => {
    for (const level of [LEVEL_5_1, LEVEL_5_2, LEVEL_5_3]) {
      const seen = new Map(skyWindows(level).flatMap((w) => Array.from({ length: w.w / 16 }, (_, i) => [w.x / 16 + i, (w.y + w.h) / 16] as const)));
      for (let col = 0; col < level.world.width; col++) {
        let row = 0;
        while (backingAt(level, col, row)?.kind === 'sky') row++;
        expect(seen.get(col) ?? 0, `${col}`).toBe(row);
      }
    }
    expect(skyWindows(LEVEL_5_1).length).toBeGreaterThan(1);
    // La Ronca's arena is closed over, though no rock shows at its screen's top.
    expect(skyWindows(LEVEL_5_4)).toEqual([]);
  });

  it('GDD-WLD-24 the strong net of light is where light falls into the water, and nowhere in the shade', () => {
    const lit = litWater(LEVEL_5_2);
    const isLit = (col: number, row: number) => lit.some((r) => col * 16 >= r.x && col * 16 < r.x + r.w && row * 16 >= r.y && row * 16 < r.y + r.h);
    for (const p of LEVEL_5_2.pools!) {
      for (let row = p.row0; row <= p.row1; row++) for (let col = p.col0; col <= p.col1; col++) {
        const kind = backingAt(LEVEL_5_2, col, row)?.kind;
        if (kind !== undefined) expect(isLit(col, row), `${col},${row}`).toBe(kind !== 'night');
      }
    }
  });

  it('GDD-WLD-27 under a closed roof a chink lets a beam fall, brightest at its top, and the rest is night', () => {
    const light = LEVEL_5_2_LUCES[4];
    expect(backingAt(LEVEL_5_2, light.col0, light.row0)).toEqual({ kind: 'beam', shade: 0 });
    expect(backingAt(LEVEL_5_2, light.col1, light.row1)).toEqual({ kind: 'beam', shade: 19 / 26 });
    expect(backingAt(LEVEL_5_2, light.col1 + 1, light.row1)).toEqual({ kind: 'night', shade: 1 });
    expect(backingAt(LEVEL_5_2, light.col0, light.row0 - 1)).toBeNull();
    // Every beam falls through air, from the roof to a floor.
    for (const l of LEVEL_5_2_LUCES) {
      for (let col = l.col0; col <= l.col1; col++) {
        expect([LEVEL_5_2.world.solidTile(col, l.row0 - 1), LEVEL_5_2.world.solidTile(col, l.row1 + 1)], `${col}`).toEqual([true, true]);
        for (let row = l.row0; row <= l.row1; row++) expect(LEVEL_5_2.world.solidTile(col, row), `${col},${row}`).toBe(false);
      }
    }
  });

  it('GDD-ENM-06 a drip makes a small splash on the step it meets the water', () => {
    const river = startRun(LEVEL_5_2);
    const [g] = LEVEL_5_2_GOTERAS;
    const tick = (platformTick: number): RunState => ({ ...river, platformTick });
    expect(stepCenoteFx([], river, tick(g!.first), LEVEL_5_2)).toEqual([{ kind: 'drip', x: g!.x, y: g!.y, age: 0, power: 0.3 }]);
    expect(stepCenoteFx([], river, tick(g!.first + 1), LEVEL_5_2)).toEqual([]);
    expect(fxDrops({ kind: 'drip', x: g!.x, y: g!.y, age: 4, power: 0.3 }, LEVEL_5_2)).toHaveLength(6);
  });

  it('GDD-WLD-25 a broken wall falls apart in lumps from where it stood, away from her and down', () => {
    const river = startRun(LEVEL_5_2);
    const broken = { ...river, murosBroken: [true] };
    const [rubble] = stepCenoteFx([], river, broken, LEVEL_5_2);
    expect(rubble).toMatchObject({ kind: 'rubble', muro: 0 });
    expect(stepCenoteFx([], broken, broken, LEVEL_5_2)).toEqual([]);
    const [early, late] = [0, 40].map((age) => fxDrops({ ...rubble!, age }, LEVEL_5_2));
    expect(early).toHaveLength(4 * 2 * 7);
    for (const d of early!) expect(d.x > LEVEL_5_2_MURO.col0 * 16 && d.x < (LEVEL_5_2_MURO.col1 + 1) * 16 && d.y > LEVEL_5_2_MURO.row0 * 16 && d.y < (LEVEL_5_2_MURO.row1 + 1) * 16).toBe(true);
    early!.forEach((d, i) => expect(late![i]!.x > d.x && late![i]!.y > d.y).toBe(true));
  });

  it('GDD-WLD-24 a splash, a breach, bubbles and a broken crust each begin their effect once, and each ends', () => {
    expect(stepCenoteFx([], run, after({ x: 500, y: 226, vy: 480, water: 'splash' }), LEVEL_5_1)).toEqual([{ kind: 'splash', x: 500, y: 208, age: 0, power: 1 }]);
    expect(stepCenoteFx([], run, after({ x: 1700, y: 360, vy: -240, water: 'out' }), LEVEL_5_1)).toEqual([{ kind: 'out', x: 1700, y: 352, age: 0, power: 0.5 }]);
    const broken = after({ x: 500 }, { lajasBroken: [true] });
    expect(stepCenoteFx([], run, broken, LEVEL_5_1)).toEqual([{ kind: 'chips', x: 500, y: 192, age: 0, power: 1, laja: 0 }]);
    expect(stepCenoteFx([], broken, broken, LEVEL_5_1)).toEqual([]);
    const rising = after({ x: 500, y: 300, vy: -200, swimming: true, jumpHeldSteps: 9 }, { clock: 10 });
    expect(stepCenoteFx([], run, rising, LEVEL_5_1).map((e) => e.kind)).toEqual(['bubble']);
    expect(stepCenoteFx([], run, after({ x: 500, y: 300, vy: 60, swimming: true }, { clock: 10 }), LEVEL_5_1)).toEqual([]);
    expect(stepCenoteFx([{ ...splash, age: CENOTE_FX_STEPS.splash - 1 }], run, after({}), LEVEL_5_1)).toEqual([]);
    expect(stepCenoteFx([splash], run, after({}, { phase: 'respawning' }), LEVEL_5_1)).toEqual([]);
  });

  it('GDD-WLD-24 drops fly up from the surface and are gone once they are back under it; a crust falls in chips', () => {
    const early = fxDrops({ ...splash, age: 6 }, LEVEL_5_1);
    expect(early.length).toBeGreaterThan(8);
    for (const d of early) expect(d.y).toBeLessThanOrEqual(208);
    const chips = fxDrops({ kind: 'chips', x: 520, y: 192, age: 30, power: 1, laja: 0 }, LEVEL_5_1);
    expect(chips).toHaveLength(15);
    for (const d of chips) expect(d.y).toBeGreaterThan(192);
  });

  it('GDD-WLD-24 the surface is still within a pixel, and rises at a splash', () => {
    for (let x = 0; x < 200; x += 4) expect(Math.abs(waveAt(x, 77, []))).toBeLessThanOrEqual(1);
    expect(Math.abs(waveAt(100, 0, [splash]))).toBeGreaterThan(1);
  });

  it('GDD-WLD-29 a cluster is three straws to a tile, all inside it, one in each tile as long as the cluster', () => {
    for (const p of LEVEL_5_1_POPOTES) {
      const [left, right, top, foot] = [p.col0 * 16, (p.col1 + 1) * 16, p.row0 * 16, (p.row1 + 1) * 16];
      const straws = strawsOf(p);
      expect(straws).toHaveLength((p.col1 - p.col0 + 1) * 3);
      for (const s of straws) expect(s.x >= left && s.x + s.w <= right && s.y === top && s.h > 0 && s.y + s.h <= foot, JSON.stringify(s)).toBe(true);
      for (let col = p.col0; col <= p.col1; col++) expect(straws.filter((s) => Math.floor(s.x / 16) === col && s.y + s.h === foot), String(col)).toHaveLength(1);
    }
  });

  it('GDD-WLD-29 it shivers a pixel to each side as he comes near, and hangs still after', () => {
    expect(shiverAt({ broken: false, near: 0 })).toBe(0);
    const ringing = Array.from({ length: STRAWS.shiverSteps }, (_, i) => shiverAt({ broken: false, near: i + 1 }));
    expect(new Set(ringing)).toEqual(new Set([1, -1]));
    expect(shiverAt({ broken: false, near: STRAWS.shiverSteps + 1 })).toBe(0);
  });

  it('GDD-WLD-29 a broken cluster falls in shards, which go on falling while he waits to come back and are gone when he does', () => {
    const whole = { broken: false, near: 0 };
    const popotes = [whole, { broken: true, near: 3 }, whole];
    const broken = after({ x: 2380 }, { phase: 'respawning', popotes });
    const shards: CenoteFx = { kind: 'shards', x: 2380, y: LEVEL_5_1_POPOTES[1]!.row0 * 16, age: 0, power: 1, popote: 1 };
    expect(stepCenoteFx([], run, broken, LEVEL_5_1)).toEqual([shards]);
    expect(stepCenoteFx([shards, splash], broken, broken, LEVEL_5_1)).toEqual([{ ...shards, age: 1 }]);
    expect(stepCenoteFx([shards], broken, run, LEVEL_5_1)).toEqual([]);
    const [early, late] = [4, 40].map((age) => fxDrops({ ...shards, age }, LEVEL_5_1));
    expect(early).toHaveLength(strawsOf(LEVEL_5_1_POPOTES[1]!).length * 2);
    early!.forEach((d, i) => expect(late![i]!.y).toBeGreaterThan(d.y));
  });

  it('GDD-WLD-24 going through the cloud leaves torn mist the way he went, and a tap in the salt a gush that rises', () => {
    const deep = startRun(LEVEL_5_3);
    const y = LEVEL_5_3_SALTS[0].row0 * 16;
    const wet = (water: 'cloud' | 'plunge', vy: number, feet: number): RunState => ({ ...deep, player: { ...deep.player, x: 320, y: feet, vy, grounded: false, swimming: true, water } });
    expect(stepCenoteFx([], deep, wet('cloud', 240, y + 18), LEVEL_5_3)).toEqual([{ kind: 'mist', x: 320, y, age: 0, power: 1 }]);
    expect(stepCenoteFx([], deep, wet('cloud', -300, y + 8), LEVEL_5_3)).toEqual([{ kind: 'mist', x: 320, y, age: 0, power: -1 }]);
    const [gush] = stepCenoteFx([], deep, wet('plunge', 480, y + 40), LEVEL_5_3);
    expect(gush).toMatchObject({ kind: 'gush', x: 320, age: 0 });
    expect(middle({ ...gush!, age: 20 })).toBeLessThan(middle(gush!) - 5);
    const torn: CenoteFx = { kind: 'mist', x: 320, y, age: 20, power: 1 };
    expect(middle(torn)).toBeGreaterThan(y);
    expect(middle({ ...torn, power: -1 })).toBeLessThan(y);
    // The water's surface has nothing to do with either.
    expect(waveAt(320, 0, [torn, gush!])).toBe(waveAt(320, 0, []));
  });

  it("GDD-WLD-24 a current's streaks stay in it, run its way and come round again", () => {
    const c = LEVEL_5_1_CURRENT;
    expect(at(0).length).toBeGreaterThan(10);
    for (const clock of [0, 60, 997, 5000]) {
      for (const r of at(clock)) expect(r.x >= c.col0 * 16 && r.x + r.w <= (c.col1 + 1) * 16 && r.y >= c.row0 * 16 && r.y < (c.row1 + 1) * 16, JSON.stringify(r)).toBe(true);
    }
    const moved = at(10).map((r, i) => r.x - at(0)[i]!.x);
    // 60 px/s is 10 px in 10 steps for the fastest; most have not come round in that time.
    expect(moved.filter((d) => d >= 6 && d <= 11).length).toBeGreaterThan(moved.length * 0.8);
    const { currents: _c, ...still } = LEVEL_5_1;
    expect(currentStreaks(still, 5)).toEqual([]);
  });

  it('GDD-MOV-10 the dive has its lines once it drops, not in the tuck', () => {
    expect(diveLines(undefined, 100, 200)).toEqual([]);
    expect(diveLines(4, 100, 200)).toEqual([]);
    const lines = diveLines(12, 100, 200);
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l.y + l.h).toBeLessThanOrEqual(168);
  });
});
