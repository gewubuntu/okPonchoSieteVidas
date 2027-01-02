import { describe, expect, it } from 'vitest';
import { CENOTE_ANIMALS, DAMA, JICOTEA, TILE } from '../config/tuning';
import { LEVEL_5_2, LEVEL_5_2_DAMAS, LEVEL_5_2_GOTERAS, LEVEL_5_2_JICOTEAS, LEVEL_5_2_OJOS, LEVEL_5_2_SALAS } from '../levels/level5-2';
import { drips, type DamaState } from '../sim/dama';
import { shellTop } from '../sim/jicotea';
import { startRun, type RunState } from '../sim/run';
import { DAMA_LOOKS, damaBits, damaPose, DRIP, dripBits, hallDark, JICOTEA_LOOKS, jicoteaPose, litAfter, ojoBits, RIO_COLOURS, roofOver, SALA, wormBits, type Bit } from './rioLook';

// GDD-WLD-27, GDD-ENM-06: 5-2's things as drawn, over the level's real data.
const span = (bits: readonly Bit[]) => ({ x0: Math.min(...bits.map((b) => b.x)), x1: Math.max(...bits.map((b) => b.x + b.w)), y0: Math.min(...bits.map((b) => b.y)), y1: Math.max(...bits.map((b) => b.y + b.h)) });
const run = startRun(LEVEL_5_2);
const [turtle] = LEVEL_5_2_JICOTEAS;
const dama = LEVEL_5_2_DAMAS[1];
const fish = (o: Partial<DamaState> = {}): DamaState => ({ x: dama.x, dir: 1, phase: 'idle', t: 0, to: dama.x + 100, ...o });
const look = (t: number, clock = 0) => JICOTEA_LOOKS[jicoteaPose(turtle, t, clock).frame];

describe('GDD-ENM-06 the Jicotea drawn', () => {
  it('GDD-ENM-06 her shell is drawn where he stands on it, asleep and at every step of her ride', () => {
    for (const t of [0, 1, 20, 48, 64, 90]) {
      const top = shellTop(turtle, t);
      const pose = jicoteaPose(turtle, t, 0);
      expect([pose.x + CENOTE_ANIMALS.jicotea.x, pose.y + CENOTE_ANIMALS.jicotea.y], `${t}`).toEqual([Math.round(top.x), Math.round(top.y)]);
    }
  });

  it('GDD-ENM-06 asleep she nods, and ridden she is awake: down, level at the bottom, and up', () => {
    const { nodSteps } = CENOTE_ANIMALS.jicotea;
    expect([0, nodSteps - 1, nodSteps, 2 * nodSteps].map((clock) => look(0, clock))).toEqual(['sleep0', 'sleep0', 'sleep1', 'sleep0']);
    const bottom = JICOTEA.downSteps + JICOTEA.bottomSteps;
    expect([1, JICOTEA.downSteps, JICOTEA.downSteps + 1, bottom, bottom + 1].map((t) => look(t))).toEqual(['sink', 'sink', 'level', 'level', 'rise']);
  });
});

describe('GDD-ENM-06 the Dama Blanca drawn', () => {
  it('GDD-ENM-06 her middle is drawn where the box that hurts has it, looking the way she goes, two frames to each thing she does', () => {
    for (const [phase, looks] of [['idle', ['calm0', 'calm1']], ['home', ['calm0', 'calm1']], ['hears', ['hear0', 'hear1']], ['rush', ['rush0', 'rush1']]] as const) {
      const poses = Array.from({ length: 60 }, (_, clock) => damaPose(dama, fish({ phase }), clock));
      expect(new Set(poses.map((p) => DAMA_LOOKS[p.frame])), phase).toEqual(new Set(looks));
      for (const p of poses) {
        expect(p.x + CENOTE_ANIMALS.dama.x).toBe(dama.x);
        expect(Math.abs(p.y + CENOTE_ANIMALS.dama.y - dama.y)).toBeLessThanOrEqual(2);
      }
    }
    expect(([1, -1] as const).map((dir) => damaPose(dama, fish({ dir }), 0).flip)).toEqual([false, true]);
  });

  it('GDD-ENM-06 when she hears, rings and the dashes of her lane point to the splash, as far as she will go', () => {
    for (const dir of [1, -1] as const) {
      const bits = damaBits(dama, fish({ phase: 'hears', dir, to: dama.x + dir * 100, t: 6 }));
      expect(bits.length).toBeGreaterThan(8);
      for (const b of bits) expect((b.x + b.w / 2 - dama.x) * dir, JSON.stringify(b)).toBeGreaterThan(DAMA.width / 2);
      const far = Math.max(...bits.map((b) => Math.max((b.x - dama.x) * dir, (b.x + b.w - dama.x) * dir)));
      expect(far).toBeGreaterThan(100);
      expect(far).toBeLessThanOrEqual(100 + DAMA.pastPx + 6);
    }
    expect(damaBits(dama, fish())).toEqual([]);
  });

  it('GDD-ENM-06 in her rush the lines are behind her', () => {
    for (const dir of [1, -1] as const) for (const b of damaBits(dama, fish({ phase: 'rush', dir }))) expect((b.x + b.w / 2 - dama.x) * dir).toBeLessThan(-DAMA.width / 2);
  });
});

describe('GDD-ENM-06 the drips drawn', () => {
  const [g] = LEVEL_5_2_GOTERAS;
  const roof = roofOver(LEVEL_5_2, g!);

  it('GDD-ENM-06 a drip swells under the walkway, falls, and is at the water on the step before she hears it', () => {
    expect(roof).toBe(12 * TILE);
    const seen = Array.from({ length: g!.every }, (_, i) => dripBits(g!, g!.first + 1 + i, roof));
    const heard = seen.length - 1;
    expect(drips(g!, g!.first + 1 + heard)).toBe(true);
    const last = span(seen[heard - 1]!);
    expect(last.y1).toBeGreaterThan(g!.y - 6);
    expect(last.y1).toBeLessThanOrEqual(g!.y);
    const shown = seen.filter((b) => b.length > 0);
    // It swells for 45 steps and takes 16 to fall the two tiles.
    expect(shown).toHaveLength(DRIP.swellSteps + 16);
    let y = 0;
    for (const b of shown) {
      expect(span(b).y1).toBeGreaterThanOrEqual(y);
      y = span(b).y1;
    }
  });

  it('GDD-ENM-06 before the first one too', () => {
    expect(dripBits(g!, g!.first - 1, roof).length).toBeGreaterThan(0);
    expect(dripBits({ ...g!, first: 200 }, 0, roof)).toEqual([]);
  });
});

describe('GDD-WLD-24 the ojos de agua drawn', () => {
  it('GDD-WLD-24 bubbles are inside their spring and never in the roots, rise, and only those in view are worked out', () => {
    const wide = LEVEL_5_2.world.width * TILE;
    for (const clock of [0, 100, 5000]) {
      const bits = ojoBits(LEVEL_5_2, clock, 0, wide);
      expect(bits.length).toBeGreaterThan(80);
      for (const b of bits) {
        expect(LEVEL_5_2_OJOS.some((o) => b.x >= o.col0 * TILE && b.x + b.w <= (o.col1 + 1) * TILE && b.y >= o.row0 * TILE && b.y + b.h <= (o.row1 + 1) * TILE), JSON.stringify(b)).toBe(true);
        expect(LEVEL_5_2.world.solidTile(Math.floor(b.x / TILE), Math.floor(b.y / TILE))).toBe(false);
      }
    }
    expect(ojoBits(LEVEL_5_2, 0, 70 * TILE, 100 * TILE)).toEqual([]);
    const still = { ...LEVEL_5_2, ojos: [{ col0: 183, col1: 184, row0: 14, row1: 27 }] };
    const [a, b] = [ojoBits(still, 100, 0, wide), ojoBits(still, 104, 0, wide)];
    // In 4 steps none goes down but those that went round.
    expect(a.filter((p, i) => b[i]!.y < p.y).length).toBeGreaterThan(a.length * 0.8);
  });
});

const [hall] = LEVEL_5_2_SALAS;
/** A step that ends with him at column `col`. */
const step = (col: number, o: Partial<RunState['player']> = {}, phase: RunState['phase'] = 'playing'): RunState => ({ ...run, phase, player: { ...run.player, x: col * TILE, ...o } });

describe('GDD-WLD-27 the hall a splash lights', () => {
  it('GDD-WLD-27 a splash in the hall lights it, one elsewhere does not, and a quiet way in does not', () => {
    expect(litAfter(null, hall, step(120, { water: 'splash' }))).toBe(0);
    expect(litAfter(null, hall, step(100, { water: 'splash' }))).toBeNull();
    expect(litAfter(null, hall, step(120, { water: 'skim' }))).toBeNull();
  });

  it('GDD-WLD-27 it is bright for 1.5 s, then dark again, and a second splash keeps it bright with no new flash', () => {
    const darks: number[] = [];
    let ago: number | null = 0;
    for (let i = 0; i < 200 && ago !== null; i++) {
      darks.push(hallDark(ago));
      ago = litAfter(ago, hall, step(120));
    }
    expect(ago).toBeNull();
    expect(darks.filter((d) => d === 0).length).toBeGreaterThanOrEqual(90);
    expect(darks[0]).toBe(SALA.dark);
    // No step jumps by more than a sixth of the way.
    darks.forEach((d, i) => i > 0 && expect(Math.abs(d - darks[i - 1]!)).toBeLessThanOrEqual(SALA.dark / 6 + 1e-9));
    expect(litAfter(50, hall, step(120, { water: 'splash' }))).toBe(SALA.lightSteps);
    expect(litAfter(3, hall, step(120, { water: 'splash' }))).toBe(3);
    expect(litAfter(50, hall, step(120, {}, 'respawning'))).toBeNull();
  });

  it('GDD-WLD-27 glow-worms hang under its roof, and shine more while it is lit', () => {
    const shine = (ago: number | null) => wormBits(LEVEL_5_2, hall, 0, ago).reduce((sum, b) => sum + b.alpha!, 0);
    expect(wormBits(LEVEL_5_2, hall, 0, null).length).toBeGreaterThan(20);
    for (const b of wormBits(LEVEL_5_2, hall, 0, null)) expect(LEVEL_5_2.world.solidTile(Math.floor(b.x / TILE), 0)).toBe(true);
    expect(shine(20)).toBeGreaterThan(shine(null) * 1.5);
  });

  it('GDD-ART-06 every colour is a full one', () => {
    for (const c of Object.values(RIO_COLOURS)) expect(c >= 0 && c <= 0xffffff).toBe(true);
  });
});
