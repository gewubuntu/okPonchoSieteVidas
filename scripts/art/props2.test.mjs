// GDD-ART-01, GDD-ART-05, GDD-ART-06, GDD-WLD-05, GDD-UI-01:
// verifies the 8 PR 2 shared gameplay prop sprite sheets under assets/sprites/props/ against PROPS_ART and GDD-ART-05 rules.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ART_SCALE, KEY, PROPS_ART, SPIKE, TILE } from '../../src/config/tuning';
import {
  CRUMBLE_LOOKS,
  CRUSHER_LOOKS,
  DOOR_LOOKS,
  FRAGILE_LOOKS,
  KEY_LOOKS,
  PLATFORM_LOOKS,
  SPIKE_LOOKS,
  SPRING_LOOKS,
} from '../../src/ui/propPose';
import { OUTLINE, sheet } from './enemies1/kit.mjs';
import { drawProps2, FRAME_SIZES2, LOOKS2, PROPS2_PALETTE, renderSheets2, SPIKE_WORLDS } from './props2.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'props');
const DRAWN = drawProps2();
const NAMES = ['spike', 'spring', 'platform', 'crusher', 'door', 'key', 'fragile', 'crumble'];
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** GDD collision box of each PR 2 prop inside its drawing grid (1 game px = 2 drawing px). */
const BOXES = {
  spike: { x0: 0, y0: 0, x1: TILE * 2, y1: SPIKE.height * 2 },
  spring: { x0: 0, y0: 0, x1: TILE * 2, y1: TILE * 2 },
  platform: { x0: 0, y0: 0, x1: TILE * 2, y1: PROPS_ART.platform.frame.h * 2 },
  crusher: { x0: 0, y0: 0, x1: TILE * 2, y1: TILE * 2 },
  door: { x0: 0, y0: 0, x1: TILE * 2, y1: TILE * 2 },
  key: { x0: 0, y0: 0, x1: KEY.size * 2, y1: KEY.size * 2 },
  fragile: { x0: 0, y0: 0, x1: TILE * 2, y1: TILE * 2 },
  crumble: { x0: 0, y0: 0, x1: TILE * 2, y1: TILE * 2 },
};

describe('GDD-ART-01, GDD-ART-05, GDD-WLD-05 shared gameplay props PR 2 sheets', () => {
  it('GDD-ART-01 committed PNGs in assets/sprites/props/ match renderSheets2() byte-for-byte', () => {
    const built = renderSheets2();
    expect(Object.keys(built)).toEqual(NAMES);
    for (const name of NAMES) {
      expect(built[name].equals(readFileSync(join(DIR, `${name}.png`))), `${name}.png`).toBe(true);
    }
  });

  it('GDD-ART-01 sheet dimensions fit within 4096 px (L-068) and match PROPS_ART frame sizes * ART_SCALE and LOOKS2 order', () => {
    expect(SPIKE_WORLDS).toEqual(['desierto', 'mercado', 'sierra']);
    const uiLooks = {
      spike: SPIKE_LOOKS,
      spring: SPRING_LOOKS,
      platform: PLATFORM_LOOKS,
      crusher: CRUSHER_LOOKS,
      door: DOOR_LOOKS,
      key: KEY_LOOKS,
      fragile: FRAGILE_LOOKS,
      crumble: CRUMBLE_LOOKS,
    };
    for (const name of NAMES) {
      expect(LOOKS2[name], `${name} UI looks`).toEqual([...uiLooks[name]]);
      expect(DRAWN[name].map((f) => f.look), `${name} drawn looks`).toEqual(LOOKS2[name]);
      const frame = FRAME_SIZES2[name];
      const artFrame = PROPS_ART[name].frame;
      expect([frame.w * 2, frame.h * 2], `${name} frame art px`).toEqual([artFrame.w * ART_SCALE, artFrame.h * ART_SCALE]);
      const strip = sheet(DRAWN[name].map((f) => f.grid), frame, LOOKS2[name].length);
      expect([strip.width, strip.height], `${name} strip`).toEqual([LOOKS2[name].length * artFrame.w * ART_SCALE, artFrame.h * ART_SCALE]);
      expect(strip.width, `${name} width <= 4096`).toBeLessThanOrEqual(4096);
      expect(strip.height, `${name} height <= 4096`).toBeLessThanOrEqual(4096);
    }
  });

  it('GDD-ART-05 palette is exact 43 unique hex colours across all 8 sheets with pinned per-sheet counts (L-072)', () => {
    expect(PROPS2_PALETTE).toHaveLength(43);
    expect(new Set(PROPS2_PALETTE).size).toBe(43);
    const allowed = new Set(PROPS2_PALETTE);
    const totalUsed = new Set();
    const expectedPerSheet = {
      spike: 20,
      spring: 16,
      platform: 8,
      crusher: 12,
      door: 13,
      key: 5,
      fragile: 10,
      crumble: 9,
    };
    for (const name of NAMES) {
      const used = new Set();
      for (const { look, grid } of DRAWN[name]) {
        for (const c of grid.cells) {
          if (c === null) continue;
          expect(allowed.has(c), `${name} ${look} rogue colour ${c}`).toBe(true);
          used.add(c);
          totalUsed.add(c);
        }
      }
      expect(used.size, `${name} colour count`).toBe(expectedPerSheet[name]);
    }
    expect(totalUsed.size).toBe(43);
  });

  it('GDD-ART-05 every frame has a closed #070509 outer outline and key never clips frame edges', () => {
    const tileFilling = new Set(['spring', 'platform', 'crusher', 'door', 'fragile', 'crumble']);
    for (const name of NAMES) {
      const { w, h } = FRAME_SIZES2[name];
      for (const { look, grid } of DRAWN[name]) {
        expect([grid.width, grid.height], `${name} ${look} size`).toEqual([w, h]);
        const open = [];
        let minX = w, maxX = -1, minY = h, maxY = -1;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const c = grid.get(x, y);
            if (c === null) continue;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            if (c === OUTLINE) continue;
            if (N4.some(([dx, dy]) => grid.get(x + dx, y + dy) === null)) open.push(`${x},${y}`);
            if (x === 0 || x === w - 1 || y === 0 || y === h - 1) open.push(`edge:${x},${y}`);
          }
        }
        expect(open, `${name} ${look} open outline`).toEqual([]);
        if (name === 'key') {
          expect(minX, `key ${look} minX`).toBeGreaterThanOrEqual(1);
          expect(maxX, `key ${look} maxX`).toBeLessThanOrEqual(w - 2);
          expect(minY, `key ${look} minY`).toBeGreaterThanOrEqual(1);
          expect(maxY, `key ${look} maxY`).toBeLessThanOrEqual(h - 2);
        } else if (tileFilling.has(name)) {
          expect([minX, maxX, minY, maxY], `${name} ${look} tile boundary`).toEqual([0, w - 1, 0, h - 1]);
        } else {
          // spike: flush along bottom row and strictly inside [0..w-1, 0..h-1]
          expect(maxY, `spike ${look} flush bottom`).toBe(h - 1);
          expect(minY, `spike ${look} inside top`).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('GDD-ART-01 measured reach past each PR 2 prop GDD box matches PROPS_ART exactly (L-059, L-072, L-119)', () => {
    for (const name of NAMES) {
      const box = BOXES[name];
      const reach = { left: 0, right: 0, above: 0, below: 0 };
      for (const { grid } of DRAWN[name]) {
        for (let y = 0; y < grid.height; y++) {
          for (let x = 0; x < grid.width; x++) {
            if (grid.get(x, y) === null) continue;
            reach.left = Math.max(reach.left, (box.x0 - x) / 2);
            reach.right = Math.max(reach.right, (x + 1 - box.x1) / 2);
            reach.above = Math.max(reach.above, (box.y0 - y) / 2);
            reach.below = Math.max(reach.below, (y + 1 - box.y1) / 2);
          }
        }
      }
      expect(reach, `${name} reach`).toEqual(PROPS_ART[name].reach);
    }
  });

  it('GDD-ART-01 every pair of frames within each multi-frame sheet is pixel-distinct', () => {
    for (const name of NAMES) {
      const frames = DRAWN[name];
      for (let i = 0; i < frames.length; i++) {
        for (let j = i + 1; j < frames.length; j++) {
          const a = frames[i].grid.cells;
          const b = frames[j].grid.cells;
          const differs = a.some((c, k) => c !== b[k]);
          expect(differs, `${name} ${frames[i].look} vs ${frames[j].look}`).toBe(true);
        }
      }
    }
  });
});
