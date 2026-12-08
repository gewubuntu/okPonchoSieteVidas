// GDD-ART-01, GDD-ART-05, GDD-WLD-04, GDD-LIFE-03, GDD-WLD-05, GDD-PWR-05, GDD-WLD-03:
// verifies the 5 shared gameplay prop sprite sheets under assets/sprites/props/ against PROPS_ART and GDD-ART-05 rules.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ART_SCALE, EXIT, HILO, OFRENDA, PROPS_ART, TILE, VELADORA } from '../../src/config/tuning';
import { EXIT_LOOKS, HILO_LOOKS, OFRENDA_LOOKS, PINATA_LOOKS, VELADORA_LOOKS } from '../../src/ui/propPose';
import { OUTLINE, sheet } from './enemies1/kit.mjs';
import { drawProps, FRAME_SIZES, HILO_COLOUR_NAMES, HILO_RAMPS, LOOKS, PROPS_PALETTE, renderSheets } from './props.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'props');
const DRAWN = drawProps();
const NAMES = ['hilo', 'veladora', 'ofrenda', 'pinata', 'exit'];
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** GDD collision box of each prop inside its drawing grid (1 game px = 2 drawing px). */
const BOXES = {
  // Centred 8 x 8 game px box in 24 x 24 drawing px
  hilo: { x0: (24 - HILO.size * 2) / 2, y0: (24 - HILO.size * 2) / 2, x1: (24 + HILO.size * 2) / 2, y1: (24 + HILO.size * 2) / 2 },
  // Centred 12 x 12 game px box in 32 x 32 drawing px
  veladora: { x0: (32 - VELADORA.size * 2) / 2, y0: (32 - VELADORA.size * 2) / 2, x1: (32 + VELADORA.size * 2) / 2, y1: (32 + VELADORA.size * 2) / 2 },
  // Bottom-flush 16 x 32 game px box in 48 x 72 drawing px
  ofrenda: { x0: (48 - OFRENDA.width * 2) / 2, y0: 72 - OFRENDA.height * 2, x1: (48 + OFRENDA.width * 2) / 2, y1: 72 },
  // Centred 16 x 16 game px tile in 40 x 40 drawing px
  pinata: { x0: (40 - TILE * 2) / 2, y0: (40 - TILE * 2) / 2, x1: (40 + TILE * 2) / 2, y1: (40 + TILE * 2) / 2 },
  // Bottom-flush 16 x 48 game px box in 64 x 120 drawing px
  exit: { x0: (64 - EXIT.width * 2) / 2, y0: 120 - EXIT.height * 2, x1: (64 + EXIT.width * 2) / 2, y1: 120 },
};

describe('GDD-ART-01, GDD-ART-05 shared gameplay props sheets', () => {
  it('GDD-ART-01 committed PNGs in assets/sprites/props/ match renderSheets() byte-for-byte', () => {
    const built = renderSheets();
    expect(Object.keys(built)).toEqual(NAMES);
    for (const name of NAMES) {
      expect(built[name].equals(readFileSync(join(DIR, `${name}.png`))), `${name}.png`).toBe(true);
    }
  });

  it('GDD-ART-01 sheet dimensions fit within 4096 px (L-068) and match PROPS_ART frame sizes * ART_SCALE and LOOKS order', () => {
    const uiLooks = { hilo: HILO_LOOKS, veladora: VELADORA_LOOKS, ofrenda: OFRENDA_LOOKS, pinata: PINATA_LOOKS, exit: EXIT_LOOKS };
    for (const name of NAMES) {
      expect(LOOKS[name], `${name} UI looks`).toEqual([...uiLooks[name]]);
      expect(DRAWN[name].map((f) => f.look), `${name} drawn looks`).toEqual(LOOKS[name]);
      const frame = FRAME_SIZES[name];
      const artFrame = PROPS_ART[name].frame;
      expect([frame.w * 2, frame.h * 2], `${name} frame art px`).toEqual([artFrame.w * ART_SCALE, artFrame.h * ART_SCALE]);
      const strip = sheet(DRAWN[name].map((f) => f.grid), frame, LOOKS[name].length);
      expect([strip.width, strip.height], `${name} strip`).toEqual([LOOKS[name].length * artFrame.w * ART_SCALE, artFrame.h * ART_SCALE]);
      expect(strip.width, `${name} width <= 4096`).toBeLessThanOrEqual(4096);
      expect(strip.height, `${name} height <= 4096`).toBeLessThanOrEqual(4096);
    }
  });

  it('GDD-ART-05 palette is exact 58 unique hex colours across all 5 sheets with pinned per-sheet counts (L-072)', () => {
    expect(PROPS_PALETTE).toHaveLength(58);
    expect(new Set(PROPS_PALETTE).size).toBe(58);
    const allowed = new Set(PROPS_PALETTE);
    const totalUsed = new Set();
    const expectedPerSheet = { hilo: 20, veladora: 11, ofrenda: 18, pinata: 31, exit: 42 };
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
    expect(totalUsed.size).toBe(58);
  });

  it('GDD-ART-05 no frame clips left/right/top edges, floating props clear bottom, and floor props touch bottom row', () => {
    const floorStanding = new Set(['ofrenda', 'exit']);
    for (const name of NAMES) {
      const { w, h } = FRAME_SIZES[name];
      for (const { look, grid } of DRAWN[name]) {
        expect([grid.width, grid.height], `${name} ${look} size`).toEqual([w, h]);
        let minX = w, maxX = -1, minY = h, maxY = -1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (grid.get(x, y) === null) continue;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        expect(minX, `${name} ${look} minX`).toBeGreaterThanOrEqual(1);
        expect(maxX, `${name} ${look} maxX`).toBeLessThanOrEqual(w - 2);
        expect(minY, `${name} ${look} minY`).toBeGreaterThanOrEqual(1);
        if (floorStanding.has(name)) {
          expect(maxY, `${name} ${look} flush bottom`).toBe(h - 1);
        } else {
          expect(maxY, `${name} ${look} clear bottom`).toBeLessThanOrEqual(h - 2);
        }
      }
    }
  });

  it('GDD-ART-05 every frame has a closed #070509 outer outline', () => {
    for (const name of NAMES) {
      for (const { look, grid } of DRAWN[name]) {
        const open = [];
        for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) {
          const c = grid.get(x, y);
          if (c === null || c === OUTLINE) continue;
          if (N4.some(([dx, dy]) => grid.get(x + dx, y + dy) === null)) open.push(`${x},${y}`);
        }
        expect(open, `${name} ${look} open outline`).toEqual([]);
      }
    }
  });

  it('GDD-ART-01 measured reach past each prop GDD box matches PROPS_ART exactly (L-059, L-072, L-119)', () => {
    for (const name of NAMES) {
      const box = BOXES[name];
      const reach = { left: 0, right: 0, above: 0, below: 0 };
      for (const { grid } of DRAWN[name]) {
        for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) {
          if (grid.get(x, y) === null) continue;
          reach.left = Math.max(reach.left, (box.x0 - x) / 2);
          reach.right = Math.max(reach.right, (x + 1 - box.x1) / 2);
          reach.above = Math.max(reach.above, (box.y0 - y) / 2);
          reach.below = Math.max(reach.below, (y + 1 - box.y1) / 2);
        }
      }
      expect(reach, `${name} reach`).toEqual(PROPS_ART[name].reach);
    }
  });

  it('GDD-ART-01 every pair of frames within each sheet is pixel-distinct', () => {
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

  it('GDD-WLD-04 every hilo frame has pure base thread colour at centre pixel (12, 12)', () => {
    expect(HILO_COLOUR_NAMES).toEqual(['red', 'yellow', 'green', 'blue', 'pink']);
    expect(HILO_RAMPS).toHaveLength(5);
    DRAWN.hilo.forEach(({ look, grid }, i) => {
      const colourIndex = Math.floor(i / PROPS_ART.hilo.phases);
      expect(grid.get(12, 12), look).toBe(HILO_RAMPS[colourIndex][1]);
    });
  });
});
