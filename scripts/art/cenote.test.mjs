import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ANGUILA, BACKDROP_RISE, CENOTE_ANIMALS, CENOTE_ART, DAMA, JICOTEA, RONCA, RONCA_ART, TILE } from '../../src/config/tuning';
import { levelById } from '../../src/levels';
import { LEVEL_5_2_JICOTEAS, LEVEL_5_2_RAICES } from '../../src/levels/level5-2';
import { LEVEL_5_3_HUNDIDOS } from '../../src/levels/level5-3';
import { backingAt, skyWindows } from '../../src/ui/cenoteLook';
import { CENOTE, OUTLINE } from '../../src/ui/cenotePalette';
import { CAVE_CELL, CAVE_CELLS } from '../../src/ui/scenery/caveCells';
import { panesOf, SEEN } from '../../src/ui/scenery/cavePanes';
import { ANIMAL_COLOURS } from './enemies5/kit.mjs';
import * as anguila from './enemies5/anguila.mjs';
import * as dama from './enemies5/dama.mjs';
import * as jicotea from './enemies5/jicotea.mjs';
import { cellsModule } from './cenote/cells.mjs';
import { CENOTE_PALETTE, P } from './cenote/kit.mjs';
import { buildPictures, buildShared, PLACES, stripHeight } from './cenote/pictures.mjs';
import { factsOf } from './cenote/rock.mjs';
import * as ronca from './cenote/ronca.mjs';
import { PALETTE as DESERT } from './desert.mjs';
import { cellsFile, pngOf, sheets } from './make-cenote.mjs';
import { PALETTE as MERCADO } from './mercado.mjs';
import { encodePng } from './png.mjs';
import { COLOURS as PONCHO } from './poncho-pixels.mjs';
import { SELVA_PALETTE } from './selva.mjs';
import { SIERRA_PALETTE } from './sierra.mjs';

// GDD-ART-06: World 5's own look: a picture of each level's rock drawn to its map, and the sheets of what lives in it.
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'sprites', 'cenote');
const levels = Object.fromEntries(Object.values(PLACES).map((id) => [id, levelById(id).level]));
const pictures = { ...buildShared(), ...buildPictures(levels, backingAt) };
const grids = sheets();

// World 5's 24 colours, in the GDD's table's order, written here rather than read back from the script (L-011).
const GDD = {
  bone: '#F3F0CC', lit: '#DDD3A0', stone: '#BAAD88', shade: '#8C8A76', deep: '#54665F',
  far: '#224A50', mid: '#183840', near: '#10282F', night: '#0B1F26',
  gold: '#F0BE5A',
  foam: '#E6FFFA', glint: '#7FE9DE', turquoise: '#34C3BD', teal: '#188592', blue: '#115E78', depth: '#0C3F5A',
  fern: '#A6C858', leaf: '#5C8C40', moss: '#2E5A3C',
  root: '#7A563A',
  bronze: '#5A9478', bronzeLit: '#9ACCAA',
  flesh: '#D98A96', wine: '#85485E',
};

/** CIE L*a*b* (D65) of a colour, as `scripts/art/mercado.test.mjs` works it out. */
function lab(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(lin);
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const [fx, fy, fz] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883].map(f);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
const deltaE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
/** The colours painted in a picture, without the see-through ones. */
const painted = (pix) => new Set(pix.d.filter((c) => c !== 0));
/** The box of what a grid's frame has painted, in its own px: x1 and y1 are one past the last. */
function span(g) {
  const box = { x0: g.width, y0: g.height, x1: 0, y1: 0 };
  for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) if (g.get(x, y) !== null) { box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x + 1); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y + 1); }
  return box;
}
/** The drawing px of an animal's sheet in a game px. */
const PX = 2;

describe('GDD-ART-03 World 5 colours', () => {
  it('GDD-ART-03 24 colours, the GDD table, the same in the scripts and in the game', () => {
    expect(CENOTE_PALETTE).toEqual(GDD);
    expect(Object.keys(GDD)).toHaveLength(24);
    expect(Object.fromEntries(Object.entries(CENOTE).map(([name, n]) => [name, `#${n.toString(16).padStart(6, '0').toUpperCase()}`]))).toEqual(GDD);
    expect(OUTLINE).toBe(0x070509);
    expect(CENOTE_ART.dark).toBe(CENOTE.night);
  });

  it('GDD-ART-03 none is another world\'s, and none is close to one of Poncho\'s', () => {
    const others = [DESERT, MERCADO, SIERRA_PALETTE, SELVA_PALETTE].flatMap((p) => Object.values(p).flat()).map((c) => c.toUpperCase());
    for (const [name, colour] of Object.entries(GDD)) {
      expect(others, name).not.toContain(colour);
      for (const his of Object.values(PONCHO)) expect(deltaE(colour, his), `${name} and his ${his}`).toBeGreaterThanOrEqual(12);
    }
  });
});

describe('GDD-ART-06 World 5 pictures', () => {
  it('GDD-ART-06 the committed files are what the scripts draw from the levels as they are', () => {
    const files = { ...Object.fromEntries(Object.entries(pictures).map(([name, pix]) => [name, pngOf(pix)])), ...Object.fromEntries(Object.entries(grids).map(([name, g]) => [name, encodePng(g.width, g.height, g.toRgba())])) };
    expect(readdirSync(dir).sort()).toEqual(Object.keys(files).sort());
    for (const [name, png] of Object.entries(files)) expect(readFileSync(join(dir, name)).equals(png), `${name}: run node scripts/art/make-cenote.mjs`).toBe(true);
    expect(readFileSync(cellsFile, 'utf8'), 'caveCells.ts: run node scripts/art/make-cenote.mjs').toBe(cellsModule(pictures, levels, skyWindows));
  });

  it('GDD-TEC-03 no px that is seen is left out: the rock, what shows past it, and the strips where neither nor the open sky hides them', () => {
    for (const [place, id] of Object.entries(PLACES)) {
      const [whole, open, back] = [`rock-${place}.png`, `rock-${place}-open.png`, `back-${place}.png`].map((name) => pictures[name]?.toRgba());
      const { w, h } = pictures[`rock-${place}.png`];
      const skies = skyWindows(levels[id]);
      /** 1 for each px in a pane of the layer. */
      const inPanes = (layer) => {
        const drawn = new Uint8Array(w * h);
        for (const p of panesOf(CAVE_CELLS[place], CAVE_CELL, layer, { width: w, height: h })) for (let y = p.y; y < p.y + p.h; y++) drawn.fill(1, y * w + p.x, y * w + p.x + p.w);
        return drawn;
      };
      const [rock, still, strips] = [SEEN.rock, SEEN.back, SEEN.strips].map(inPanes);
      const missed = { rock: 0, back: 0, strips: 0 };
      for (let i = 0; i < w * h; i++) {
        const [a, b] = [whole[i * 4 + 3], back[i * 4 + 3]];
        const most = Math.max(a, open?.[i * 4 + 3] ?? 0);
        const least = Math.min(a, open?.[i * 4 + 3] ?? 255);
        if (most > 0 && !rock[i]) missed.rock++;
        if (least < 255 && b > 0 && !still[i]) missed.back++;
        if (least < 255 && b < 255 && !strips[i] && !skies.some((s) => i % w >= s.x && i % w < s.x + s.w && i < (s.y + s.h) * w)) missed.strips++;
      }
      expect(missed, place).toEqual({ rock: 0, back: 0, strips: 0 });
    }
  });

  it('GDD-ART-06, GDD-TEC-03 a level\'s rock and back are as large as it is, its strips as tall as they are seen, none wider than a phone\'s graphics take, each in no more colours than a small file holds', () => {
    for (const [place, id] of Object.entries(PLACES)) {
      const { world } = levels[id];
      for (const image of ['rock', 'back']) expect([pictures[`${image}-${place}.png`].w, pictures[`${image}-${place}.png`].h], `${image} ${place}`).toEqual([world.width * TILE, world.height * TILE]);
      expect(pictures[`far-${place}.png`].h, place).toBe(stripHeight(world.height, BACKDROP_RISE.far));
      expect(pictures[`near-${place}.png`].h, place).toBe(stripHeight(world.height, BACKDROP_RISE.mid));
    }
    for (const [name, pix] of Object.entries(pictures)) {
      expect(Math.max(pix.w, pix.h), name).toBeLessThanOrEqual(4096);
      expect(painted(pix).size, name).toBeLessThanOrEqual(255);
    }
  });

  it('GDD-ART-06 the rock is where it is solid and nowhere else but the teeth under it, in the palette\'s colours where no water is', () => {
    const palette = new Set(Object.values(P));
    for (const [place, id] of Object.entries(PLACES)) {
      const level = levels[id];
      const facts = factsOf(level, backingAt);
      const rock = pictures[`rock-${place}.png`];
      const wet = (tx, ty) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => facts.surfaceAt(tx + dx, ty + dy) !== null)) || (level.ronca === undefined && facts.pools.some((p) => ty >= p.row0 - 1));
      for (let ty = 0; ty < facts.rows; ty++) {
        for (let tx = 0; tx < facts.cols; tx++) {
          const colours = [];
          for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) colours.push(rock.get(tx * TILE + x, ty * TILE + y));
          const shown = colours.filter((c) => c !== 0).length;
          if (facts.solid(tx, ty)) expect(shown, `${place} ${tx},${ty}`).toBeGreaterThan(TILE * TILE * 0.8);
          if (!wet(tx, ty)) expect(colours.filter((c) => c !== 0 && !palette.has(c)), `${place} ${tx},${ty}`).toEqual([]);
        }
      }
    }
  });

  it('GDD-WLD-27 roots fill the tiles they block, down to a frayed foot', () => {
    const rock = pictures['rock-rio.png'];
    for (const r of LEVEL_5_2_RAICES) {
      for (let row = r.row0; row < r.row1; row++) {
        let shown = 0;
        for (let y = 0; y < TILE; y++) for (let x = r.col0 * TILE; x < (r.col1 + 1) * TILE; x++) if (rock.get(x, row * TILE + y) !== 0) shown++;
        expect(shown / (TILE * TILE * (r.col1 - r.col0 + 1)), `${r.col0}, row ${row}`).toBeGreaterThan(0.5);
      }
    }
  });

  it('GDD-WLD-28 each drowned thing stands on rock, its box free of it, and shows in it', () => {
    const { world } = levels['5-3'];
    const back = pictures['back-aguas.png'];
    const bare = buildPictures({ ...levels, '5-3': { ...levels['5-3'], hundidos: [] } }, backingAt, ['aguas'])['back-aguas.png'];
    for (const h of LEVEL_5_3_HUNDIDOS) {
      const name = `${h.kind} at ${h.col0}`;
      for (let col = h.col0; col <= h.col1; col++) {
        expect(world.solidTile(col, h.row1 + 1), name).toBe(true);
        for (let row = h.row0; row <= h.row1; row++) expect(world.solidTile(col, row), `${name}, ${col} ${row}`).toBe(false);
      }
      let drawn = 0;
      for (let y = h.row0 * TILE; y < (h.row1 + 1) * TILE; y++) for (let x = h.col0 * TILE; x < (h.col1 + 1) * TILE; x++) if (back.get(x, y) !== bare.get(x, y)) drawn++;
      expect(drawn, name).toBeGreaterThan(200);
    }
  });
});

describe('GDD-ENM-06 World 5 animals\' sheets', () => {
  const frames = { jicotea: jicotea.drawFrames(), dama: dama.drawFrames(), anguila: anguila.drawFrames(), strike: anguila.drawStrikes(), ronca: ronca.drawFrames(), clapper: ronca.drawClapper() };

  it('GDD-ART-03, GDD-ART-05 only the world\'s colours and the outline, round every one', () => {
    for (const [name, all] of Object.entries(frames)) {
      for (const g of all) {
        for (const c of new Set(g.cells)) if (c !== null) expect(ANIMAL_COLOURS, name).toContain(c);
        expect(g.cells, name).toContain('#070509');
      }
    }
  });

  it('GDD-ENM-06 the frames and where the rules\' boxes lie in them are the tuning\'s', () => {
    const size = ({ w, h }) => ({ w: w / PX, h: h / PX });
    expect(size(jicotea.FRAME)).toEqual({ w: CENOTE_ANIMALS.jicotea.w, h: CENOTE_ANIMALS.jicotea.h });
    expect(size(dama.FRAME)).toEqual({ w: CENOTE_ANIMALS.dama.w, h: CENOTE_ANIMALS.dama.h });
    expect(size(anguila.FRAME)).toEqual({ w: CENOTE_ANIMALS.anguila.w, h: CENOTE_ANIMALS.anguila.h });
    expect(size(anguila.STRIKE.frame)).toEqual({ w: CENOTE_ANIMALS.strike.w, h: CENOTE_ANIMALS.strike.h });
    expect(size(ronca.FRAME)).toEqual({ w: RONCA_ART.bell.w, h: RONCA_ART.bell.h });
    expect(size(ronca.CLAPPER.frame)).toEqual({ w: RONCA_ART.clapper.w, h: RONCA_ART.clapper.h });
    expect([jicotea.BOX.x0 / PX, jicotea.BOX.y0 / PX]).toEqual([CENOTE_ANIMALS.jicotea.x, CENOTE_ANIMALS.jicotea.y]);
    expect([(jicotea.BOX.x1 - jicotea.BOX.x0) / PX, (jicotea.BOX.y1 - jicotea.BOX.y0) / PX]).toEqual([JICOTEA.width, JICOTEA.height]);
    expect([(dama.BOX.x1 - dama.BOX.x0) / PX, (dama.BOX.y1 - dama.BOX.y0) / PX]).toEqual([DAMA.width, DAMA.height]);
    expect([(dama.BOX.x0 + dama.BOX.x1) / 2 / PX, (dama.BOX.y0 + dama.BOX.y1) / 2 / PX]).toEqual([CENOTE_ANIMALS.dama.x, CENOTE_ANIMALS.dama.y]);
  });

  it('GDD-ENM-06 the Jicotea\'s shell tops out on the line he stands on, and the whole of her fits her well', () => {
    for (const [i, g] of frames.jicotea.entries()) {
      const mid = (jicotea.BOX.x0 + jicotea.BOX.x1) / 2;
      const top = Array.from({ length: g.height }, (_, y) => y).find((y) => g.get(mid, y) !== null);
      expect(Math.abs(top - jicotea.BOX.y0), jicotea.LOOKS[i]).toBeLessThanOrEqual(PX);
      const drawn = span(g);
      for (const j of LEVEL_5_2_JICOTEAS) {
        const at = (x) => (j.x - JICOTEA.width / 2 - CENOTE_ANIMALS.jicotea.x) * PX + x;
        const col = Math.floor(j.x / TILE);
        const { world } = levels['5-2'];
        // Her well is open from wall to wall at the depth she floats down to.
        const row = Math.floor((j.y + 3 * TILE) / TILE);
        let [a, b] = [col, col];
        while (!world.solidTile(a - 1, row)) a--;
        while (!world.solidTile(b + 1, row)) b++;
        expect(at(drawn.x0), jicotea.LOOKS[i]).toBeGreaterThanOrEqual(a * TILE * PX);
        expect(at(drawn.x1), jicotea.LOOKS[i]).toBeLessThanOrEqual((b + 1) * TILE * PX);
      }
    }
  });

  it('GDD-ENM-06 the Dama\'s body covers the box that hurts from end to end', () => {
    const { x0, x1, y0, y1 } = dama.BOX;
    for (const [i, g] of frames.dama.entries()) {
      let shown = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (g.get(x, y) !== null) shown++;
      expect(shown / ((x1 - x0) * (y1 - y0)), dama.LOOKS[i]).toBeGreaterThan(0.6);
      for (const x of [x0, x1 - 1]) expect(Array.from({ length: y1 - y0 }, (_, y) => g.get(x, y0 + y)).some((c) => c !== null), dama.LOOKS[i]).toBe(true);
    }
  });

  it('GDD-ENM-06 striking, the Anguila is as wide as she hurts, give or take a px to each side, all the way from the cloud, her snout where the rules have it', () => {
    for (const g of frames.strike) {
      expect(Math.abs(span(g).y0 / PX - CENOTE_ANIMALS.strike.y)).toBeLessThanOrEqual(1);
      for (let y = anguila.STRIKE.top + 24; y < g.height; y++) {
        const row = Array.from({ length: g.width }, (_, x) => x).filter((x) => g.get(x, y) !== null);
        expect(Math.abs(row.length / PX - ANGUILA.width), `row ${y}`).toBeLessThanOrEqual(2);
      }
    }
    expect((CENOTE_ANIMALS.strike.h - CENOTE_ANIMALS.strike.y)).toBeGreaterThanOrEqual(ANGUILA.height);
  });

  it('GDD-BOS-06 La Ronca fills the box that hurts: her lip its whole width at its foot, give or take a px to each side, narrower up to her crown, her clapper under it', () => {
    for (const [i, g] of frames.ronca.entries()) {
      const drawn = span(g);
      expect([drawn.y0, drawn.y1], `frame ${i}`).toEqual([(RONCA_ART.bell.y - RONCA.height) * PX, RONCA_ART.bell.y * PX]);
      for (const [edge, side] of [[drawn.x0, -1], [drawn.x1, 1]]) {
        const over = side * (edge / PX - (RONCA_ART.bell.x + (side * RONCA.width) / 2));
        expect(over, `frame ${i}`).toBeLessThanOrEqual(0);
        expect(over, `frame ${i}`).toBeGreaterThanOrEqual(-1);
        expect(g.get(side < 0 ? edge : edge - 1, RONCA_ART.bell.y * PX - 1), `frame ${i}`).not.toBeNull();
      }
    }
    let last = 0;
    for (let down = 0; down <= RONCA.height; down++) {
      expect(ronca.halfWidth(down)).toBeGreaterThanOrEqual(last);
      last = ronca.halfWidth(down);
    }
    expect(last).toBe(RONCA.width / 2);
    for (const g of frames.clapper) {
      const foot = span(g).y1 / PX - RONCA_ART.clapper.y;
      expect(foot).toBeGreaterThanOrEqual(RONCA.clapper - 1);
      expect(foot).toBeLessThanOrEqual(RONCA.clapper + 3);
    }
  });
});
