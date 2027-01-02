import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ART_SCALE, ENEMY_ART, MONO, PEJELAGARTO, RANA, TEJEDORA } from '../../src/config/tuning';
import { ENEMY_LOOKS, MONO_LOOKS, PEJELAGARTO_LOOKS, RANA_LOOKS, TEJEDORA_LOOKS } from '../../src/ui/enemyLooks';
import { ENEMY_COLOURS, FLASH, OUTLINE } from './enemies4/kit.mjs';
import * as mono from './enemies4/mono.mjs';
import * as pejelagarto from './enemies4/pejelagarto.mjs';
import * as rana from './enemies4/rana.mjs';
import * as tejedora from './enemies4/tejedora.mjs';
import { buildEnemies, enemySheet, KINDS } from './make-enemies.mjs';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'enemies');
const FRAMES = rana.drawFrames();
const frame = (look) => FRAMES.find((f) => f.look === look).grid;
const has = (look, colour) => frame(look).cells.includes(colour);

describe('GDD-ENM-05 the Rana sprite', { timeout: 60_000 }, () => {
  it('GDD-ENM-05 the committed PNG is the one the script makes, one row of its frames in the order the game picks them', () => {
    expect(buildEnemies()['rana.png'].equals(readFileSync(join(dir, 'rana.png')))).toBe(true);
    expect(KINDS.rana).toBe(rana);
    expect(rana.LOOKS).toEqual([...RANA_LOOKS]);
    expect(rana.LOOKS).toEqual([...ENEMY_LOOKS.rana]);
    expect(ENEMY_ART.frames.rana).toEqual({ w: rana.FRAME.w / 2, h: rana.FRAME.h / 2 });
    const s = enemySheet(rana, FRAMES);
    expect([s.width, s.height]).toEqual([7 * ENEMY_ART.frames.rana.w * ART_SCALE, ENEMY_ART.frames.rana.h * ART_SCALE]);
  });

  it('GDD-ENM-05 its box is the simulation\'s, in the frame\'s middle', () => {
    const { BOX, FRAME } = rana;
    expect([(BOX.x1 - BOX.x0) / 2, (BOX.y1 - BOX.y0) / 2]).toEqual([RANA.width, RANA.height]);
    expect([(BOX.x0 + BOX.x1) / 2, (BOX.y0 + BOX.y1) / 2]).toEqual([FRAME.w / 2, FRAME.h / 2]);
  });

  it('GDD-ART-06 it uses only the Selva\'s colours, the outline and the telegraph\'s reds', () => {
    for (const { look, grid } of FRAMES) for (const c of new Set(grid.cells.filter((c) => c !== null))) expect(ENEMY_COLOURS, `${look} ${c}`).toContain(c);
  });

  it('GDD-ENM-05 its eyes are red only when they are open: shut asleep, so the eyes tell if it will go', () => {
    for (const look of ['sleep0', 'sleep1']) expect(has(look, FLASH.colour), look).toBe(false);
    for (const look of ['tele', 'teleRed', 'hop']) expect(has(look, FLASH.colour), look).toBe(true);
    expect(frame('sleep0').cells).not.toEqual(frame('sleep1').cells);
  });

  it('GDD-ART-05 on a wall at its left nothing of it is drawn in the wall, and every frame has its outline (L-059)', () => {
    for (const { look, grid } of FRAMES) {
      const off = [];
      for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) {
          const c = grid.get(x, y);
          if (c === null) continue;
          if (x < rana.BOX.x0 && ['sleep0', 'sleep1', 'tele', 'teleRed'].includes(look)) off.push(`wall ${x},${y}`);
          if (c !== OUTLINE && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid.get(x + dx, y + dy) === null)) off.push(`bare ${x},${y}`);
        }
      }
      expect(off, look).toEqual([]);
    }
  });
});

describe.each([
  ['pejelagarto', pejelagarto, PEJELAGARTO_LOOKS, PEJELAGARTO],
  ['tejedora', tejedora, TEJEDORA_LOOKS, TEJEDORA],
  ['mono', mono, MONO_LOOKS, MONO],
])('GDD-ENM-05 the %s sprite', { timeout: 60_000 }, (name, mod, looks, size) => {
  const frames = mod.drawFrames();
  const of = (look) => frames.find((f) => f.look === look).grid;
  it('GDD-ENM-05 the committed PNG is the one the script makes, one row of its frames in the order the game picks them, its box in their middle', () => {
    expect(buildEnemies()[`${name}.png`].equals(readFileSync(join(dir, `${name}.png`)))).toBe(true);
    expect(KINDS[name]).toBe(mod);
    expect(mod.LOOKS).toEqual([...looks]);
    expect(mod.LOOKS).toEqual([...ENEMY_LOOKS[name]]);
    const { BOX, FRAME } = mod;
    expect(ENEMY_ART.frames[name]).toEqual({ w: FRAME.w / 2, h: FRAME.h / 2 });
    expect([(BOX.x1 - BOX.x0) / 2, (BOX.y1 - BOX.y0) / 2]).toEqual([size.width, size.height]);
    expect([(BOX.x0 + BOX.x1) / 2, (BOX.y0 + BOX.y1) / 2]).toEqual([FRAME.w / 2, FRAME.h / 2]);
  });

  it('GDD-ART-06 it uses only the Selva\'s colours, the outline and the telegraph\'s reds, and only its warning is all red', () => {
    for (const { look, grid } of frames) for (const c of new Set(grid.cells.filter((cell) => cell !== null))) expect(ENEMY_COLOURS, `${look} ${c}`).toContain(c);
    for (const look of mod.LOOKS) expect(of(look).cells.filter((c) => c === FLASH.colour).length > 60, look).toBe(look.endsWith('Red'));
  });

  it('GDD-ART-05 every frame out of the water has its outline (L-059)', () => {
    for (const { look, grid } of frames.filter((f) => !['shade', 'rings', 'ringsRed'].includes(f.look))) {
      const bare = [];
      for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) {
        const c = grid.get(x, y);
        if (c !== null && c !== OUTLINE && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid.get(x + dx, y + dy) === null)) bare.push(`${x},${y}`);
      }
      expect(bare, look).toEqual([]);
    }
  });
});
