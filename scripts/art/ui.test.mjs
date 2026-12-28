// GDD-ART-07, GDD-ART-05: verifies the UI's sheets under assets/sprites/ui/ against UI_ART, UI_LOOK and the parts' rules.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MEDAL, MEDAL_ART, UI_ART, UI_LOOK } from '../../src/config/tuning';
import { drawUi, renderUi } from './ui.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'ui');
const DRAWN = drawUi();
const INK = '#070509';
/** The sheets and their sizes in drawing px: frame width and height, frames across and down. */
const SIZES = {
  'band-top': [120, 42, 1, 1],
  'band-bottom': [120, 42, 1, 1],
  'band-bottom-plain': [120, 28, 1, 1],
  logo: [388, 128, 1, 1],
  life: [28, 26, 2, 1],
  medal: [72, 92, 3, 1],
  clock: [24, 24, 1, 1],
  row: [320, 48, 1, 2],
  'row-wide': [520, 48, 1, 2],
  weave: [48, 64, 1, 1],
  edge: [14, 20, 1, 1],
  'edge-quiet': [14, 20, 1, 1],
};

const pixels = (g) => Array.from({ length: g.width * g.height }, (_, i) => ({ x: i % g.width, y: Math.floor(i / g.width), c: g.cells[i] }));
const painted = (g) => pixels(g).filter((p) => p.c !== null);

describe('GDD-ART-07 UI parts', () => {
  it('GDD-ART-07 committed PNGs in assets/sprites/ui/ match renderUi() byte for byte', () => {
    const built = renderUi();
    expect(Object.keys(built).sort()).toEqual(Object.keys(SIZES).sort());
    for (const name of Object.keys(SIZES)) expect(built[name].equals(readFileSync(join(DIR, `${name}.png`))), `${name}.png`).toBe(true);
  });

  it('GDD-ART-07 sheet sizes are UI_ART, at 2 x 2 art px a drawing px', () => {
    expect(Object.keys(UI_ART).sort()).toEqual(Object.keys(SIZES).sort());
    for (const [name, [w, h, across, down]] of Object.entries(SIZES)) {
      expect(UI_ART[name], name).toEqual({ w, h, frames: across * down, columns: across });
      expect(DRAWN[name].map((g) => [g.width, g.height]), name).toEqual(Array.from({ length: across * down }, () => [w, h]));
      const png = readFileSync(join(DIR, `${name}.png`));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], name).toEqual([w * across * 2, h * down * 2]);
    }
  });

  it('GDD-ART-07 each band is 14 game px of weave with a 7 px fringe at its inner edge', () => {
    const woven = (g, from) => pixels(g).filter((p) => p.y >= from && p.y < from + 28).every((p) => p.c !== null);
    const holes = (g, from) => pixels(g).filter((p) => p.y >= from && p.y < from + 14 && p.c === null).length;
    const [top, bottom, plain] = ['band-top', 'band-bottom', 'band-bottom-plain'].map((n) => DRAWN[n][0]);
    expect(woven(top, 0)).toBe(true);
    expect(holes(top, 28)).toBeGreaterThan(0);
    expect(woven(bottom, 14)).toBe(true);
    expect(holes(bottom, 0)).toBeGreaterThan(0);
    expect(woven(plain, 0)).toBe(true);
    // The longest thread ends 12 drawing px from the weave, as in the approved drawing.
    expect(Math.max(...painted(top).map((p) => p.y))).toBe(39);
    expect(Math.min(...painted(bottom).map((p) => p.y))).toBe(2);
  });

  it('GDD-ART-07 each band tiles sideways, its triangles every 20 px and its fringe every 24 px', () => {
    for (const [name, weaveFrom] of [['band-top', 0], ['band-bottom', 14], ['band-bottom-plain', 0]]) {
      const g = DRAWN[name][0];
      const seams = pixels(g).filter((p) => {
        const inWeave = p.y >= weaveFrom && p.y < weaveFrom + 28;
        return p.c !== g.get((p.x + (inWeave ? 20 : 24)) % g.width, p.y);
      });
      expect(seams.length, name).toBe(0);
    }
  });

  it("GDD-ART-07 the edges' and the weave's periods divide their sizes", () => {
    for (const name of ['edge', 'edge-quiet']) {
      const g = DRAWN[name][0];
      // A triangle every 20 px: symmetric in its period, so it meets the next one.
      expect(pixels(g).filter((p) => p.c !== g.get(p.x, g.height - 1 - p.y)).length, name).toBe(0);
      expect(pixels(g).some((p) => p.c !== g.get(p.x, (p.y + 10) % g.height)), name).toBe(true);
    }
    const weave = DRAWN.weave[0];
    // The weave's rows of triangles are each half a triangle along from the last: 24 across and 32 down is the same picture.
    expect(pixels(weave).filter((p) => p.c !== weave.get((p.x + 24) % weave.width, (p.y + 32) % weave.height)).length).toBe(0);
    expect(painted(weave).length).toBe(weave.width * weave.height);
  });

  it("GDD-ART-07 the parts use only UI_LOOK's colours and the medals' shades", () => {
    const palette = new Set([...Object.values(UI_LOOK), ...Object.values(MEDAL_ART.shades).flat()]);
    for (const [name, frames] of Object.entries(DRAWN)) {
      const used = new Set(frames.flatMap((g) => painted(g).map((p) => p.c)));
      expect([...used].filter((c) => !palette.has(c)), name).toEqual([]);
    }
  });

  it('GDD-ART-05 the lives, medals, clock, rows and logo have the ink outline all round', () => {
    for (const name of ['life', 'medal', 'clock', 'row', 'row-wide', 'logo']) {
      DRAWN[name].forEach((g, i) => {
        const bare = painted(g).filter((p) => p.c !== INK && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.get(p.x + dx, p.y + dy) === null));
        expect(bare.length, `${name} ${i}`).toBe(0);
      });
    }
  });

  it('GDD-ART-07 a lost life has the shape of a kept one, dark and without red', () => {
    const [kept, lost] = DRAWN.life;
    expect(lost.cells.map((c) => c === null)).toEqual(kept.cells.map((c) => c === null));
    const reds = [UI_LOOK.red, UI_LOOK.crimson, UI_LOOK.redLight];
    for (const red of reds) expect(kept.cells).toContain(red);
    for (const red of reds) expect(lost.cells).not.toContain(red);
    expect(lost.cells).toContain(UI_LOOK.night);
    expect(lost.cells).toContain(UI_LOOK.dim);
  });

  it('GDD-ART-05 a kept life is lit from the upper left', () => {
    const kept = DRAWN.life[0];
    const mean = (c, axis) => {
      const at = painted(kept).filter((p) => p.c === c);
      return at.reduce((sum, p) => sum + p[axis], 0) / at.length;
    };
    expect(mean(UI_LOOK.redLight, 'x')).toBeLessThan(mean(UI_LOOK.crimson, 'x'));
    expect(mean(UI_LOOK.redLight, 'y')).toBeLessThan(mean(UI_LOOK.crimson, 'y'));
  });

  it("GDD-ART-07 each medal is in its own three shades, its base MEDAL's colour, lit from the upper left", () => {
    const names = ['bronze', 'silver', 'gold'];
    names.forEach((name, i) => {
      const [light, base, dark] = MEDAL_ART.shades[name];
      expect(parseInt(base.slice(1), 16), name).toBe(MEDAL.colours[name]);
      const g = DRAWN.medal[i];
      for (const shade of [light, base, dark]) expect(g.cells, name).toContain(shade);
      for (const other of names.filter((n) => n !== name)) for (const shade of MEDAL_ART.shades[other]) expect(g.cells, name).not.toContain(shade);
      const mean = (c) => {
        const at = painted(g).filter((p) => p.c === c);
        return at.reduce((sum, p) => sum + p.x + p.y, 0) / at.length;
      };
      expect(mean(light), name).toBeLessThan(mean(dark));
    });
  });

  it('GDD-ART-07 the chosen row has cream triangles at both ends, mirrored, and the other none', () => {
    for (const name of ['row', 'row-wide']) {
      const [chosen, other] = DRAWN[name];
      const cream = painted(chosen).filter((p) => p.c === UI_LOOK.cream);
      const left = cream.filter((p) => p.x < 10);
      const right = cream.filter((p) => p.x >= chosen.width - 10);
      expect(left.length, name).toBeGreaterThan(0);
      expect(left.length + right.length, name).toBe(cream.length);
      expect(new Set(right.map((p) => `${chosen.width - 1 - p.x},${p.y}`)), name).toEqual(new Set(left.map((p) => `${p.x},${p.y}`)));
      // A triangle's width changes down the row.
      expect(new Set([...new Set(left.map((p) => p.y))].map((y) => left.filter((p) => p.y === y).length)).size, name).toBeGreaterThan(1);
      expect(other.cells, name).not.toContain(UI_LOOK.cream);
      expect(chosen.get(chosen.width / 2, 24), name).toBe(UI_LOOK.red);
      expect(other.get(other.width / 2, 24), name).toBe(UI_LOOK.navy);
    }
  });
});
