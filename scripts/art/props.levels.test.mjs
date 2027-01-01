// GDD-ART-01, GDD-WLD-04, GDD-LIFE-03, GDD-WLD-05, GDD-PWR-05, GDD-WLD-03 (L-059):
// checks every frame of assets/sprites/props/ (hilo, veladora, ofrenda, pinata, exit) against solid ground and slopes in all real levels and SANDBOX_LEVEL.
import { describe, expect, it } from 'vitest';
import { EXIT, OFRENDA, PROPS_ART, TILE } from '../../src/config/tuning';
import { LEVELS } from '../../src/levels/index';
import { SANDBOX_LEVEL } from '../../src/levels/sandbox';
import { withPinatas } from '../../src/sim/pinata';
import { surfaceY } from '../../src/sim/slope';
import {
  EXIT_LOOKS,
  HILO_LOOKS,
  OFRENDA_LOOKS,
  PINATA_LOOKS,
  VELADORA_LOOKS,
  exitFrame,
  hiloFrame,
  ofrendaFrame,
  pinataFrame,
  veladoraFrame,
} from '../../src/ui/propPose';
import { artSetFor } from '../../src/ui/scenery/looks';
import { drawProps } from './props.mjs';

const DRAWN = drawProps();

/** Painted pixel centres relative to anchor ('center' or 'bottom'), in game px. */
function pixelsOf(frames, anchor) {
  return frames.map(({ look, grid }) => {
    const pts = [];
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        if (grid.get(x, y) === null) continue;
        const dx = (x + 0.5 - grid.width / 2) / 2;
        const dy = anchor === 'bottom' ? (y + 0.5 - grid.height) / 2 : (y + 0.5 - grid.height / 2) / 2;
        pts.push([dx, dy]);
      }
    }
    return { look, pts };
  });
}

const PIXELS = {
  hilo: pixelsOf(DRAWN.hilo, 'center'),
  veladora: pixelsOf(DRAWN.veladora, 'center'),
  ofrenda: pixelsOf(DRAWN.ofrenda, 'bottom'),
  pinata: pixelsOf(DRAWN.pinata, 'center'),
  exit: pixelsOf(DRAWN.exit, 'bottom'),
};

const ENTRIES = [
  ...LEVELS.filter((e) => !e.test),
  { id: 'sandbox', world: 1, test: true, level: SANDBOX_LEVEL },
];
const POSED = new Set();

/** Returns every painted pixel of `entry` at `(cx, cy)` that lands inside a solid tile or slope sand (excluding `ownTile`). */
function solidHits(level, world, sheetName, frameIndex, cx, cy, ownTile = null) {
  const frame = PIXELS[sheetName][frameIndex];
  POSED.add(`${sheetName}:${frame.look}`);
  const out = [];
  for (const [dx, dy] of frame.pts) {
    const px = cx + dx;
    const py = cy + dy;
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    if (ownTile && tx === ownTile.col && ty === ownTile.row) continue;
    const slope = level.world.slopeAt?.(tx, ty) ?? null;
    const what = world.solidTile(tx, ty) ? 'tile' : slope && py > surfaceY(tx, ty, slope, px) ? 'slope' : null;
    if (what) out.push({ look: frame.look, px, py, tx, ty, what });
  }
  return out;
}

describe('GDD-ART-01 shared gameplay props fit all real levels and sandbox (L-059)', () => {
  it('checks every real level plus sandbox', () => {
    expect(ENTRIES.map((e) => e.id)).toEqual([
      '0-1', '1-1', '1-2', '1-3', '1-4',
      '2-1', '2-2', '2-3', '2-4',
      '3-1', '3-2', '3-3', '3-4', '4-1', '4-2', '4-3', '4-4', '5-1', '5-2', '5-3', '5-4',
      'sandbox',
    ]);
  });

  const inspected = new Map();
  function inspectEntry(entry) {
    const cached = inspected.get(entry.id);
    if (cached) return cached;
    const { level } = entry;
    const world = withPinatas(level.world, level.pinatas);
    const checks = [];

    // Hilos: 0 overlaps across all 3 animation phases (and saved static phase 0).
    (level.hilos ?? []).forEach((h, i) => {
      const cx = h.col * TILE + TILE / 2;
      const cy = h.row * TILE + TILE / 2;
      for (let p = 0; p < PROPS_ART.hilo.phases; p++) {
        const clock = p * PROPS_ART.hilo.phaseSteps;
        const idx = hiloFrame(i, clock, false);
        checks.push([solidHits(level, world, 'hilo', idx, cx, cy), [], `${entry.id} hilo#${i} f${idx}`]);
      }
      const savedIdx = hiloFrame(i, 0, true);
      checks.push([solidHits(level, world, 'hilo', savedIdx, cx, cy), [], `${entry.id} hilo#${i} saved`]);
    });

    // Veladora: 0 overlaps across all 3 flame phases.
    if (level.veladora) {
      const cx = level.veladora.col * TILE + TILE / 2;
      const cy = level.veladora.row * TILE + TILE / 2;
      for (let p = 0; p < PROPS_ART.veladora.phases; p++) {
        const idx = veladoraFrame(p * PROPS_ART.veladora.phaseSteps);
        checks.push([solidHits(level, world, 'veladora', idx, cx, cy), [], `${entry.id} veladora f${idx}`]);
      }
    }

    // Ofrendas: bottom flush on floor (below === 0) and 0 overlaps in unlit + 3 lit phases.
    level.ofrendas.forEach((o, i) => {
      const frames = [
        ofrendaFrame(false, 0),
        ...Array.from({ length: PROPS_ART.ofrenda.litPhases }, (_, p) => ofrendaFrame(true, p * PROPS_ART.ofrenda.phaseSteps)),
      ];
      for (const idx of frames) {
        const hits = solidHits(level, world, 'ofrenda', idx, o.x, o.y);
        checks.push([hits, [], `${entry.id} ofrenda#${i} f${idx}`]);
        const below = PIXELS.ofrenda[idx].pts.filter(([, dy]) => o.y + dy > o.y);
        checks.push([below, [], `${entry.id} ofrenda#${i} f${idx} below floor`]);
        checks.push([OFRENDA.height, 32, `${entry.id} ofrenda height`]);
      }
    });

    // Piñatas: 0 below bottom edge everywhere; 0 overlaps in all real levels;
    // in SANDBOX_LEVEL only pinata[0]'s left tassel enters adjacent solid tile (col 7, row 10) by <= 1.5 px.
    const pinatas = [];
    level.pinatas.forEach((p, i) => {
      const cx = p.col * TILE + TILE / 2;
      const cy = p.row * TILE + TILE / 2;
      const special = Boolean(p.special);
      const frames = [
        ...Array.from({ length: PROPS_ART.pinata.phases }, (_, ph) => pinataFrame(false, special, ph * PROPS_ART.pinata.phaseSteps, 0)),
        pinataFrame(true, special, 0, 0),
      ];
      for (const idx of frames) {
        const bottomEdge = (p.row + 1) * TILE;
        const below = PIXELS.pinata[idx].pts.filter(([, dy]) => cy + dy > bottomEdge);
        checks.push([below, [], `${entry.id} pinata#${i} f${idx} below bottom`]);
        const hits = solidHits(level, world, 'pinata', idx, cx, cy, p);
        pinatas.push({ p, i, idx, bottomEdge, hits });
      }
    });

    // Exit arch: bottom flush on floor (below === 0) and 0 over opening everywhere;
    // 0 beside overlaps in all levels except 3-3, where only the right post/lintel/pennant rests against cliff wall col 235 (<= 6.5 px right, 0 left, 0 below).
    const exits = [];
    if (level.exit) {
      const { x, y } = level.exit;
      const openLeft = x - EXIT.width / 2;
      const openRight = x + EXIT.width / 2;
      for (let p = 0; p < PROPS_ART.exit.phases; p++) {
        const idx = exitFrame(artSetFor(entry.world), p * PROPS_ART.exit.phaseSteps);
        const below = PIXELS.exit[idx].pts.filter(([, dy]) => y + dy > y);
        checks.push([below, [], `${entry.id} exit f${idx} below floor`]);
        const hits = solidHits(level, world, 'exit', idx, x, y);
        exits.push({ idx, y, openLeft, openRight, hits });
      }
    }

    const result = { checks, pinatas, exits };
    inspected.set(entry.id, result);
    return result;
  }

  for (const entry of ENTRIES) {
    it(`${entry.id}: sprites/props/ frames fit ground, slopes and walls`, () => {
      const { checks, pinatas, exits } = inspectEntry(entry);
      for (const [actual, expected, msg] of checks) {
        expect(actual, msg).toEqual(expected);
      }
      for (const { p, i, idx, bottomEdge, hits } of pinatas) {
        if (entry.id === 'sandbox' && i === 0) {
          const tileLeft = p.col * TILE;
          for (const hit of hits) {
            expect([hit.tx, hit.ty], `${entry.id} pinata#0 f${idx}`).toEqual([7, 10]);
            expect(tileLeft - (hit.px - 0.25), `${entry.id} pinata#0 f${idx} depth`).toBeLessThanOrEqual(1.5);
            expect(hit.py, `${entry.id} pinata#0 f${idx} vertical`).toBeGreaterThanOrEqual(p.row * TILE);
            expect(hit.py, `${entry.id} pinata#0 f${idx} vertical`).toBeLessThanOrEqual(bottomEdge);
          }
        } else {
          expect(hits, `${entry.id} pinata#${i} f${idx}`).toEqual([]);
        }
      }
      for (const { idx, y, openLeft, openRight, hits } of exits) {
        if (entry.id === '3-3') {
          expect(hits.length, '3-3 exit hits col 235 wall').toBeGreaterThan(0);
          for (const hit of hits) {
            expect(hit.tx, `3-3 exit f${idx} col`).toBe(235);
            expect(hit.px, `3-3 exit f${idx} right of opening`).toBeGreaterThan(openRight);
            expect((hit.px + 0.25) - openRight, `3-3 exit f${idx} right depth`).toBeLessThanOrEqual(6.5);
            expect(hit.py, `3-3 exit f${idx} above floor`).toBeLessThan(y);
          }
          expect(hits.some((h) => h.px < openLeft), '3-3 exit 0 left overlaps').toBe(false);
        } else {
          expect(hits, `${entry.id} exit f${idx}`).toEqual([]);
        }
      }
    });
  }

  it('poses all 36 frames across the 5 sheets', () => {
    for (const entry of ENTRIES) inspectEntry(entry);
    const expected = [
      ...HILO_LOOKS.map((l) => `hilo:${l}`),
      ...VELADORA_LOOKS.map((l) => `veladora:${l}`),
      ...OFRENDA_LOOKS.map((l) => `ofrenda:${l}`),
      ...PINATA_LOOKS.map((l) => `pinata:${l}`),
      ...EXIT_LOOKS.map((l) => `exit:${l}`),
    ];
    expect(expected).toHaveLength(36);
    expect([...POSED].sort()).toEqual([...expected].sort());
  });
});
