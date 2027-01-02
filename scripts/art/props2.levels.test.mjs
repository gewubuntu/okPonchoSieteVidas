// GDD-ART-01, GDD-ART-06, GDD-WLD-05 (L-059):
// checks every frame of assets/sprites/props/ (spike, spring, platform, crusher, door, key, fragile, crumble)
// against solid ground and slopes in all real levels and SANDBOX_LEVEL.
import { describe, expect, it } from 'vitest';
import { PLATFORM, PROPS_ART, SPIKE, TILE } from '../../src/config/tuning';
import { LEVELS } from '../../src/levels/index';
import { SANDBOX_LEVEL } from '../../src/levels/sandbox';
import { blockAt } from '../../src/sim/block';
import { platformAt } from '../../src/sim/platform';
import { surfaceY } from '../../src/sim/slope';
import {
  CRUMBLE_LOOKS,
  CRUSHER_LOOKS,
  DOOR_LOOKS,
  FRAGILE_LOOKS,
  KEY_LOOKS,
  PLATFORM_LOOKS,
  SPIKE_LOOKS,
  SPRING_LOOKS,
  crusherTileFrame,
  doorTileFrame,
  keyFrame,
  platformTileFrame,
  spikeFrame,
} from '../../src/ui/propPose';
import { artSetFor } from '../../src/ui/scenery/looks';
import { drawProps2 } from './props2.mjs';

const DRAWN = drawProps2();

/** Painted pixel centres relative to top-left ('topLeft') or center ('center') anchor, in game px. */
function pixelsOf(frames, anchor) {
  return frames.map(({ look, grid }) => {
    const pts = [];
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        if (grid.get(x, y) === null) continue;
        const dx = anchor === 'center' ? (x + 0.5 - grid.width / 2) / 2 : (x + 0.5) / 2;
        const dy = anchor === 'center' ? (y + 0.5 - grid.height / 2) / 2 : (y + 0.5) / 2;
        pts.push([dx, dy]);
      }
    }
    return { look, pts };
  });
}

const PIXELS = {
  spike: pixelsOf(DRAWN.spike, 'topLeft'),
  spring: pixelsOf(DRAWN.spring, 'topLeft'),
  platform: pixelsOf(DRAWN.platform, 'topLeft'),
  crusher: pixelsOf(DRAWN.crusher, 'topLeft'),
  door: pixelsOf(DRAWN.door, 'topLeft'),
  key: pixelsOf(DRAWN.key, 'center'),
  fragile: pixelsOf(DRAWN.fragile, 'topLeft'),
  crumble: pixelsOf(DRAWN.crumble, 'topLeft'),
};

const ENTRIES = [
  ...LEVELS.filter((e) => !e.test),
  { id: 'sandbox', world: 1, test: true, level: SANDBOX_LEVEL },
];
const POSED = new Set();

/** Returns painted pixels of `sheetName` frame at `(ax, ay)` that fall outside `[bx0, by0, bx1, by1]` or hit a solid level tile/slope. */
function checkBoxAndSolid(level, sheetName, frameIndex, ax, ay, box, checkSolid = true) {
  const frame = PIXELS[sheetName][frameIndex];
  POSED.add(`${sheetName}:${frame.look}`);
  const out = [];
  for (const [dx, dy] of frame.pts) {
    const px = ax + dx;
    const py = ay + dy;
    if (px < box.x0 || px > box.x1 || py < box.y0 || py > box.y1) {
      out.push({ look: frame.look, px, py, reason: 'outside-box' });
      continue;
    }
    if (!checkSolid) continue;
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    const slope = level.world.slopeAt?.(tx, ty) ?? null;
    const what = level.world.solidTile(tx, ty) ? 'tile' : slope && py > surfaceY(tx, ty, slope, px) ? 'slope' : null;
    if (what) out.push({ look: frame.look, px, py, tx, ty, reason: what });
  }
  return out;
}

describe('GDD-ART-01, GDD-WLD-05 PR 2 props fit all real levels and sandbox (L-059)', () => {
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
    const artSet = artSetFor(entry.world);
    const checks = [];

    // Spikes: world-adapted frame inside lower half of its tile (16 x 8). The Selva's are its own (ruinas-things.test.mjs).
    if (artSet !== 'selva') level.spikes.forEach((s, i) => {
      const x = s.col * TILE;
      const y = (s.row + 1) * TILE - SPIKE.height;
      const idx = spikeFrame(artSet);
      checks.push([checkBoxAndSolid(level, 'spike', idx, x, y, { x0: x, y0: y, x1: x + TILE, y1: y + SPIKE.height }), [], `${entry.id} spike#${i} f${idx}`]);
    });

    // Springs: inside 16 x 16 tile.
    level.springs.forEach((sp, i) => {
      const x = sp.col * TILE;
      const y = sp.row * TILE;
      checks.push([checkBoxAndSolid(level, 'spring', 0, x, y, { x0: x, y0: y, x1: x + TILE, y1: y + TILE }), [], `${entry.id} spring#${i}`]);
    });

    // Moving platforms: sample start, middle, and far end of travel; every tile fits its 16 x 8 box.
    level.platforms.forEach((p, i) => {
      const cols = p.w / TILE;
      const dist = Math.hypot(p.x1 - p.x0, p.y1 - p.y0);
      const halfTicks = Math.round((dist / PLATFORM.speed) * 60);
      for (const tick of [0, Math.floor(halfTicks / 2), halfTicks]) {
        const at = platformAt(p, tick);
        for (let c = 0; c < cols; c++) {
          const idx = platformTileFrame(c, cols);
          const x = at.x + c * TILE;
          const y = at.y;
          checks.push([checkBoxAndSolid(level, 'platform', idx, x, y, { x0: x, y0: y, x1: x + TILE, y1: y + PROPS_ART.platform.frame.h }, false), [], `${entry.id} platform#${i} t${tick} c${c}`]);
        }
      }
    });

    // Moving blocks (crushers): sample start, middle, and far end of travel; every tile fits its 16 x 16 box.
    (level.blocks ?? []).forEach((b, i) => {
      const cols = b.w / TILE;
      const rows = b.h / TILE;
      const dist = Math.hypot(b.x1 - b.x0, b.y1 - b.y0);
      const halfTicks = Math.round((dist / PLATFORM.speed) * 60);
      for (const tick of [0, Math.floor(halfTicks / 2), halfTicks]) {
        const at = blockAt(b, tick);
        for (let r = 0; r < rows; r++) {
          const idx = crusherTileFrame(r, rows);
          for (let c = 0; c < cols; c++) {
            const x = at.x + c * TILE;
            const y = at.y + r * TILE;
            checks.push([checkBoxAndSolid(level, 'crusher', idx, x, y, { x0: x, y0: y, x1: x + TILE, y1: y + TILE }, false), [], `${entry.id} block#${i} t${tick} r${r} c${c}`]);
          }
        }
      }
    });

    // Doors: each row tile fits its 16 x 16 tile box.
    level.doors.forEach((d, i) => {
      for (let r = 0; r < d.height; r++) {
        const idx = doorTileFrame(r, d.height);
        const x = d.col * TILE;
        const y = (d.row + r) * TILE;
        checks.push([checkBoxAndSolid(level, 'door', idx, x, y, { x0: x, y0: y, x1: x + TILE, y1: y + TILE }), [], `${entry.id} door#${i} r${r}`]);
      }
    });

    // Keys: all 3 animation phases fit centred inside the 12 x 12 GDD box with zero solid hits.
    level.keys.forEach((k, i) => {
      const cx = k.col * TILE + TILE / 2;
      const cy = k.row * TILE + TILE / 2;
      const half = PROPS_ART.key.frame.w / 2;
      for (let p = 0; p < PROPS_ART.key.phases; p++) {
        const idx = keyFrame(i, p * PROPS_ART.key.phaseSteps);
        checks.push([checkBoxAndSolid(level, 'key', idx, cx, cy, { x0: cx - half, y0: cy - half, x1: cx + half, y1: cy + half }), [], `${entry.id} key#${i} f${idx}`]);
      }
    });

    // Fragile walls: each tile fits its 16 x 16 box.
    level.fragiles.forEach((f, i) => {
      const x = f.col * TILE;
      const y = f.row * TILE;
      checks.push([checkBoxAndSolid(level, 'fragile', 0, x, y, { x0: x, y0: y, x1: x + TILE, y1: y + TILE }), [], `${entry.id} fragile#${i}`]);
    });

    // Crumbling tiles outside the Sierra and the Selva, which have their own: both rest (0) and flash (1) frames fit their 16 x 16 tile box.
    if (artSet !== 'sierra' && artSet !== 'selva') {
      level.crumbles.forEach((c, i) => {
        const x = c.col * TILE;
        const y = c.row * TILE;
        for (const idx of [0, 1]) {
          checks.push([checkBoxAndSolid(level, 'crumble', idx, x, y, { x0: x, y0: y, x1: x + TILE, y1: y + TILE }), [], `${entry.id} crumble#${i} f${idx}`]);
        }
      });
    }

    inspected.set(entry.id, checks);
    return checks;
  }

  for (const entry of ENTRIES) {
    it(`${entry.id}: PR 2 sprites/props/ frames fit GDD boxes, ground and slopes`, () => {
      for (const [actual, expected, msg] of inspectEntry(entry)) {
        expect(actual, msg).toEqual(expected);
      }
    });
  }

  it('poses every PR 2 frame used across real levels and sandbox (20 of 21; crusher:mid is for 3+-tile tall crushers)', () => {
    for (const entry of ENTRIES) inspectEntry(entry);
    const all = [
      ...SPIKE_LOOKS.map((l) => `spike:${l}`),
      ...SPRING_LOOKS.map((l) => `spring:${l}`),
      ...PLATFORM_LOOKS.map((l) => `platform:${l}`),
      ...CRUSHER_LOOKS.map((l) => `crusher:${l}`),
      ...DOOR_LOOKS.map((l) => `door:${l}`),
      ...KEY_LOOKS.map((l) => `key:${l}`),
      ...FRAGILE_LOOKS.map((l) => `fragile:${l}`),
      ...CRUMBLE_LOOKS.map((l) => `crumble:${l}`),
    ];
    expect(all).toHaveLength(21);
    const expected = all.filter((id) => id !== 'crusher:mid');
    expect([...POSED].sort()).toEqual([...expected].sort());
  });
});
