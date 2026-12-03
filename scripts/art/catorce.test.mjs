import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { OUTLINE } from './enemies1/kit.mjs';
import { BOX, COLD_FLAME, COLD_FLAME_DEEP, COLUMNS, drawDigits, drawFrames, drawLook, drawPlate, drawPlateFrames, drawPlateSheet, drawPlumeFrames, FRAME, HEADLAMP, LAMPS, LOOKS, PLATE, PLATE_FRAMES, PLUME, STUD_TOP, STUDS, W3 } from './catorce.mjs';
import { CATORCE_ART } from '../../src/config/tuning';
import { CATORCE_PLATE_FRAMES, CATORCE_LOOKS } from '../../src/ui/catorceLooks';
import { buildCatorce } from './make-catorce.mjs';

// GDD-BOS-04: La Catorce's sprite, drawn by scripts/art/catorce.mjs as the user approved it (user, 2026-11-22: "Approve"; her cold flame, "Yes,
// this blue-green"; assets/characters/la-catorce/). The drawing is pinned by the committed PNGs' bytes; the checks below state what the game
// relies on, each measured on the approved drawing (L-072).
const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..', '..', 'assets', 'sprites', 'boss');
const out = (s) => process.stdout.write(`${s}\n`);

// Drawing the frames takes seconds, so they are drawn once.
const FRAMES = drawFrames();
const frame = (look, left = false) => FRAMES.find((f) => f.look === look && f.left === left).grid;

/** The painted extent of a grid: its first and last painted column and row. */
function extent(grid) {
  let [x0, x1, y0, y1] = [Infinity, -1, Infinity, -1];
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      if (grid.get(x, y) === null) continue;
      [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
    }
  }
  return { x0, x1, y0, y1 };
}

/** CIE L*a*b* (D65) of a colour (as `scripts/art/mercado.test.mjs` measures it). */
function lab(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(lin);
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const [fx, fy, fz] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883].map(f);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
/** CIE76: the distance between two colours in L*a*b*. */
const deltaE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

/** Her body moved on her springs in a look (drawing px down), her wheels staying on the rail: hurt 1, the wreck 3, the rest none. */
const SAG = { rest3: 0, rest2: 0, spin1_0: 0, spinRed3_0: 0, hurtWhite2: 1, wreck: 3 };
/** The colour at each hit lamp's middle + (1, 1), rear to front, in a look facing right: inside the flame, clear of its mist glint. */
const lampsOf = (look) => LAMPS.map(([x, y]) => frame(look).get(BOX.x0 + x + 1, BOX.y0 + y + 1 + SAG[look]));

describe('GDD-BOS-04 La Catorce art', { timeout: 120_000 }, () => {
  it('GDD-BOS-04 art sheet: the committed PNGs are the ones the script makes, the sheet under the phone\'s texture limit', () => {
    const built = buildCatorce();
    expect(Object.keys(built).sort()).toEqual(['catorce-fx.png', 'catorce-plate.png', 'catorce-plume.png', 'la-catorce.png']);
    for (const [name, bytes] of Object.entries(built)) expect(bytes.equals(readFileSync(join(dir, name))), name).toBe(true);
    // A PNG's width and height are the IHDR's first two words.
    const size = (bytes) => [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
    // 8 columns of 7 rows facing right over 7 facing left, each frame 288 x 144 art px (72 x 36 game px).
    expect(size(built['la-catorce.png'])).toEqual([2304, 2016]);
    expect(Math.max(...size(built['la-catorce.png']))).toBeLessThanOrEqual(4096); // L-068
    expect(size(built['catorce-plume.png'])).toEqual([48, 40]); // two frames of 24 x 40 art px: 6 x 10 game px
    expect(size(built['catorce-plate.png'])).toEqual([96, 48]); // two frames of 48 x 48 art px: 12 x 12 game px
    // 52 looks (the wreck's fade added three): still 7 rows of 8, so the sheet is the size it was.
    expect(LOOKS).toHaveLength(52);
    expect(new Set(LOOKS).size).toBe(52);
    expect(FRAMES).toHaveLength(104);
  });

  it('GDD-BOS-04 art looks: the game loads her sheet as the art makes it, CATORCE_ART and the looks agree with the drawing', () => {
    expect(CATORCE_LOOKS).toEqual(LOOKS);
    expect([CATORCE_ART.frameW, CATORCE_ART.frameH]).toEqual([FRAME.w / 2, FRAME.h / 2]);
    expect([CATORCE_ART.boxX, CATORCE_ART.boxY]).toEqual([BOX.x0 / 2, BOX.y0 / 2]);
    expect([CATORCE_ART.columns, CATORCE_ART.looks]).toEqual([COLUMNS, LOOKS.length]);
    expect([CATORCE_ART.plume.w, CATORCE_ART.plume.h]).toEqual([PLUME.w / 2, PLUME.h / 2]);
    expect(CATORCE_ART.looks).toBe(52);
    expect(CATORCE_PLATE_FRAMES).toEqual(PLATE_FRAMES);
    expect([CATORCE_ART.plate.w, CATORCE_ART.plate.h]).toEqual([PLATE_FRAMES.plate0.w, PLATE_FRAMES.plate0.h]);
    // The plume stands over her middle stud: 3 drawing px wide from STUDS[1] - 1, its middle measured from her box's (L-003), its foot
    // on the stud's top row.
    expect(CATORCE_ART.plume.ahead).toBe((STUDS[1] - 1 + 3 / 2 - (BOX.x1 - BOX.x0) / 2) / 2);
    expect(CATORCE_ART.plume.rise).toBe(STUD_TOP / 2);
  });

  // L-059: how far each frame of assets/sprites/boss/la-catorce.png reaches past her 64 x 32 box (drawing px 8 to 135 across, 8 to 71 down),
  // measured on the approved drawing; src/levels/level3-4.sprite.test.ts fits them over the fight.
  it('GDD-BOS-04 art box: every frame inside her box but the slam\'s squash, half a game px ahead, her wheels on its bottom row', () => {
    expect(FRAME).toEqual({ w: 144, h: 72 });
    expect(BOX).toEqual({ x0: 8, y0: 8, x1: 136, y1: 72 });
    for (const { look, left, grid } of FRAMES) {
      const e = extent(grid);
      const name = `${look} ${left ? 'left' : 'right'}`;
      // Her slam moves her body 1 game px forward; her cowcatcher stops 1 drawing px short of her box's front, so the squash reaches 1
      // drawing px past it (column 135 facing right, 8 facing left).
      const ahead = look.startsWith('slam');
      if (ahead && !left) expect([e.x0 >= 8, e.x1], name).toEqual([true, 136]);
      else if (ahead) expect([e.x0, e.x1 <= 135], name).toEqual([7, true]);
      else expect([e.x0 >= 8, e.x1 <= 135], name).toEqual([true, true]);
      expect(e.y0, name).toBeGreaterThanOrEqual(8);
      // Her wheels' outline is on her box's bottom row (the floor's top is under it).
      expect(e.y1, name).toBe(71);
      expect([...Array(FRAME.w).keys()].some((x) => grid.get(x, 71) === OUTLINE), `${name} wheels`).toBe(true);
      // Nothing touches the frame's edges.
      expect([e.x0 > 0, e.x1 < 143, e.y0 > 0], name).toEqual([true, true, true]);
    }
  });

  it('GDD-BOS-04 art colours: World 3\'s colours, the outline, the flash reds and her cold flame, far from the sky, the mist and the steel', () => {
    const used = new Set(FRAMES.flatMap(({ grid }) => grid.cells.filter((c) => c !== null)));
    const want = ['#070509', '#93A0AE', '#221D2E', '#353A48', '#EEF1EA', '#EDCB86', '#F0A23A', '#3D3650', '#9A6A2C', '#2E9E96', '#63E6C4', '#D8473A', '#A0472F', '#5A3B28'];
    expect([...used].sort()).toEqual([...want].sort());
    expect(COLD_FLAME).toBe('#63E6C4');
    // GDD-ART-06: the cold flame stands out from the mist, the steel and the three sky bands of World 3, and from Poncho's blue (GDD-ART-03).
    const against = { mist: '#EEF1EA', steel: '#93A0AE', 'sky top': '#527391', 'sky middle': '#8AA5B8', 'sky horizon': '#BFCDD2', "Poncho's blue": '#3F66B1' };
    const figures = Object.entries(against).map(([name, c]) => [name, c, deltaE(COLD_FLAME, c)]);
    out(`GDD-BOS-04 cold flame ${COLD_FLAME}, CIE76 against ${figures.map(([name, c, d]) => `${name} ${c} ${d.toFixed(1)}`).join(', ')}`);
    for (const [name, c, d] of figures) expect(d, `${name} ${c}`).toBeGreaterThanOrEqual(12);
  });

  it('GDD-BOS-04 art lamps: three, two, one, none lit, the front one out first, the flame lit through both flashes', () => {
    const lit = (look) => lampsOf(look).map((c) => c === COLD_FLAME);
    expect(lit('rest3')).toEqual([true, true, true]);
    expect(lit('rest2')).toEqual([true, true, false]);
    expect(lit('spin1_0')).toEqual([true, false, false]);
    expect(lit('wreck')).toEqual([false, false, false]);
    // The red and the white flash recolour her, not the cold flame.
    expect(lampsOf('spinRed3_0')).toEqual([COLD_FLAME, COLD_FLAME, COLD_FLAME]);
    expect(lampsOf('hurtWhite2').slice(0, 2)).toEqual([COLD_FLAME, COLD_FLAME]);
  });

  it('GDD-BOS-04 art left: facing left is the mirror image but for her plate\'s 14, which reads the same both ways', () => {
    const right = frame('rest3');
    const left = drawLook('rest3', true);
    const digits = drawDigits();
    // The digits' place: 9 x 7 drawing px at x 22, y 40 facing right; mirrored, at x 144 - 22 - 9 = 113.
    const place = { x: 113, y: 40, w: 9, h: 7 };
    const inPlace = (x, y) => x >= place.x && x < place.x + place.w && y >= place.y && y < place.y + place.h;
    const off = [];
    for (let y = 0; y < FRAME.h; y++) for (let x = 0; x < FRAME.w; x++) if (!inPlace(x, y) && left.get(x, y) !== right.get(FRAME.w - 1 - x, y)) off.push(`${x},${y}`);
    expect(off).toEqual([]);
    // There, the digits unmirrored, as facing right, on the plate's lamp amber.
    for (let j = 0; j < place.h; j++) {
      for (let i = 0; i < place.w; i++) {
        const d = digits.get(i, j);
        expect(left.get(place.x + i, place.y + j), `${i},${j}`).toBe(d ?? W3.lampAmber);
        if (d) expect(right.get(22 + i, place.y + j), `right ${i},${j}`).toBe(d);
      }
    }
    // The wreck has lost her plate: an exact mirror.
    const wreck = frame('wreck');
    const wreckLeft = frame('wreck', true);
    const differ = [];
    for (let y = 0; y < FRAME.h; y++) for (let x = 0; x < FRAME.w; x++) if (wreckLeft.get(x, y) !== wreck.get(FRAME.w - 1 - x, y)) differ.push(`${x},${y}`);
    expect(differ).toEqual([]);
  });

  it('GDD-BOS-04 art studs: three mist white studs close together on her boiler\'s top, the mark that she cannot be stomped', () => {
    // GDD-CMB-01: the not-stompable mark.
    expect([STUDS, STUD_TOP]).toEqual([[61, 66, 71], 8]);
    // Each stud's top row is STUD_TOP, mist white, with her outline on the row above it: the plume's foot stands there (CATORCE_ART.plume.rise).
    for (const x of [61, 66, 71]) {
      expect([frame('rest3').get(BOX.x0 + x, BOX.y0 + STUD_TOP - 1), frame('rest3').get(BOX.x0 + x, BOX.y0 + STUD_TOP), frame('rest3').get(BOX.x0 + x, BOX.y0 + STUD_TOP + 1)], `stud ${x}`).toEqual([OUTLINE, '#EEF1EA', '#EEF1EA']);
    }
  });

  it('GDD-BOS-04 art wreck: the wreck holds no cold flame, in her lamps, her eye, her cab or her ash pan', () => {
    for (const left of [false, true]) {
      const cells = frame('wreck', left).cells;
      expect(cells.filter((c) => c === COLD_FLAME || c === '#2E9E96').length, left ? 'left' : 'right').toBe(0);
    }
    // Before her defeat her cab glows: the rest look holds the flame's deep shade.
    expect(frame('rest3').cells.includes('#2E9E96')).toBe(true);
  });

  it('GDD-BOS-04 art old looks: every one of her first 49 looks is the pixels it was before the wreck\'s fade', () => {
    // Each look's right- and left-facing frame hashed (sha256 of their cells as JSON, the first 20 hex digits) on 2026-12-03, before the three fade looks were added:
    // the sheet's old frames stay byte for byte (the fade's looks come after the wreck, in cells that were empty).
    const before = {
  rest3: 'f75f47cfbd105dfb90bd', rest2: '27e8683c9e9e618088be', spin3_0: '96552a3fea2bbdb5ffa3',
  spinRed3_0: '94e1abf538cf631e0dc6', spin3_1: '6726072525af46d9eec3', spinRed3_1: 'ddb661b746ff4e37f4e3',
  spin3_2: 'f73f568c0cbbc0f54725', spinRed3_2: '80ed81fea29bea14da7a', spin3_3: 'b7ec574078c1b0a408b2',
  spinRed3_3: 'b672904d22143ac979a7', spin2_0: 'e0cc20cde0514deffa5f', spinRed2_0: '706cabf2e28e0e3574ff',
  spin2_1: 'edb78868d7ff396473f9', spinRed2_1: 'dfc46140b64348de26dc', spin2_2: 'f9cdf8ba5139ff9013f8',
  spinRed2_2: '5207e30d930a224c494e', spin2_3: '10117a8f094650da7a95', spinRed2_3: '4efec79c97dcfc2d76f9',
  spin1_0: '9cbd82b28330d01a2e42', spinRed1_0: '2f58371b04dbc3a1da6a', spin1_1: 'ca2b739dfbadd194ccaa',
  spinRed1_1: '9f01fba263e858fcd342', spin1_2: '92d477b017fda07df812', spinRed1_2: '6c9782865cf69527b360',
  spin1_3: '1c403f0d89d843c49f27', spinRed1_3: 'e205d565006d47de6c28', run3_0: '96552a3fea2bbdb5ffa3',
  run3_1: '9ebd44c91a32e79219b7', run3_2: 'f73f568c0cbbc0f54725', run3_3: 'ad25787a5f6715f3de01',
  run2_0: 'e0cc20cde0514deffa5f', run2_1: '902d98babe6bc3bfe90d', run2_2: 'f9cdf8ba5139ff9013f8',
  run2_3: 'c90b43acd2028525b7b3', run1_0: '9cbd82b28330d01a2e42', run1_1: '9ab9602a4ca653b46a30',
  run1_2: '92d477b017fda07df812', run1_3: '1cad7b57b039f7ed33d7', slam3: 'f16ec3314f39fff101bf',
  slam2: '9f7cfd950dbfbd54305e', slam1: '783678bad809c31fb7c6', slamRed1: 'd5935e7c7532e95c4131',
  hurt2: '66cac18654a47a324ceb', hurtWhite2: 'e52060c6f9d89259b31a', hurt1: 'ab33b009011d7a0806a3',
  hurtWhite1: '5eb7c96dc3fdd8ad225e', defeated: '4b70c48b663440914a77', defeatedWhite: '123179390e2a72640619',
  wreck: '02872be6ce966c0efc56',
    };
    const now = Object.fromEntries(Object.keys(before).map((look) => [look, createHash('sha256').update(JSON.stringify([frame(look).cells, frame(look, true).cells])).digest('hex').slice(0, 20)]));
    expect(Object.keys(before)).toHaveLength(49);
    expect(LOOKS.slice(0, 49)).toEqual(Object.keys(before));
    expect(now).toEqual(before);
  });

  it('GDD-BOS-04 art fade: three looks after the wreck, her wreck\'s body with the lens at a stage of the fade from the cold flame to lamp amber', () => {
    // GDD-BOS-04: "her headlamp's cold flame fades to lamp amber over 30 steps", through the palette's own steps (no blend, no dither on her, GDD-ART-05). Her lens: the ellipse of
    // `drawCatorce` at (HEADLAMP + (1, 1.5)), 5 by 6.5 drawing px, under the level heavy brow every defeated look has; the wreck sags 3 drawing px. Measured on the
    // drawing: its middle pixel (115, 34) is the core's, (111, 37) the lens's own colour.
    expect(LOOKS.slice(48)).toEqual(['wreck', 'wreckCold', 'wreckOut', 'wreckEmber']);
    const [hx, hy] = HEADLAMP;
    const sag = 3;
    const at = (look, x, y, left = false) => (left ? frame(look, true).get(FRAME.w - 1 - (BOX.x0 + x), BOX.y0 + y + sag) : frame(look).get(BOX.x0 + x, BOX.y0 + y + sag));
    const lens = { cold: COLD_FLAME_DEEP, flame: COLD_FLAME, gallery: W3.galleryDeep, rock: W3.rockDeep, shade: W3.ochreShade, amber: W3.lampAmber };
    for (const left of [false, true]) {
      const name = left ? 'left' : 'right';
      // The core (hx + 2, hy + 3) and the lens beside it (111, 37), each stage.
      expect([at('wreckCold', hx + 2, hy + 3, left), at('wreckCold', 111, 37, left)], `wreckCold ${name}`).toEqual([lens.cold, lens.cold]);
      expect([at('wreckOut', hx + 2, hy + 3, left), at('wreckOut', 111, 37, left)], `wreckOut ${name}`).toEqual([lens.gallery, lens.gallery]);
      expect([at('wreckEmber', hx + 2, hy + 3, left), at('wreckEmber', 111, 37, left)], `wreckEmber ${name}`).toEqual([lens.shade, lens.rock]);
      expect([at('wreck', hx + 2, hy + 3, left), at('wreck', 111, 37, left)], `wreck ${name}`).toEqual([lens.amber, lens.rock]);
    }
    // The body of each is the wreck's, to the pixel: they differ from it only inside the lens's box (x 109 to 119, y 26 to 39, as drawn), under the same brow.
    for (const look of ['wreckCold', 'wreckOut', 'wreckEmber']) {
      for (const left of [false, true]) {
        const a = frame(look, left);
        const b = frame('wreck', left);
        const box = (x, y) => {
          const bx = left ? FRAME.w - 1 - x : x;
          return bx >= BOX.x0 + 109 && bx <= BOX.x0 + 119 && y >= BOX.y0 + 26 + sag && y <= BOX.y0 + 39 + sag;
        };
        const off = [];
        let inside = 0;
        for (let y = 0; y < FRAME.h; y++) {
          for (let x = 0; x < FRAME.w; x++) {
            if (a.get(x, y) === b.get(x, y)) continue;
            if (box(x, y)) inside++;
            else off.push(`${x},${y}`);
          }
        }
        expect(off, `${look} ${left ? 'left' : 'right'} differs outside her lens`).toEqual([]);
        expect(inside, `${look} ${left ? 'left' : 'right'} differs in her lens`).toBeGreaterThan(10);
        // Her lamps are all out, her plate gone (the wreck's, the same pixels), and each frame is drawn like the wreck's inside her box.
        expect(LAMPS.map(([x, y]) => frame(look).get(BOX.x0 + x + 1, BOX.y0 + y + 1 + sag)), look).toEqual([W3.galleryDeep, W3.galleryDeep, W3.galleryDeep]);
      }
    }
    // The cold flame is in the lens of wreckCold alone: no other pixel of it, and none in the other fade looks (the glow of her cab and ash pan are out too).
    const flames = (look) => frame(look).cells.filter((c) => c === COLD_FLAME || c === COLD_FLAME_DEEP).length;
    expect([flames('wreckOut'), flames('wreckEmber'), flames('wreck')]).toEqual([0, 0, 0]);
    expect(flames('wreckCold')).toBeGreaterThan(10);
    // The four lenses are four pictures; the left-facing frame is the right one's mirror image (she has no plate).
    expect(new Set(['wreckCold', 'wreckOut', 'wreckEmber', 'wreck'].map((look) => JSON.stringify(frame(look).cells))).size).toBe(4);
    for (const look of ['wreckCold', 'wreckOut', 'wreckEmber']) {
      const [r, l] = [frame(look), frame(look, true)];
      const differ = [];
      for (let y = 0; y < FRAME.h; y++) for (let x = 0; x < FRAME.w; x++) if (l.get(x, y) !== r.get(FRAME.w - 1 - x, y)) differ.push(`${x},${y}`);
      expect(differ, look).toEqual([]);
    }
  });

  it('GDD-BOS-04 art plate: her plate alone on its own sheet, level and turned a quarter, standing on its bottom middle, outlined', () => {
    // GDD-BOS-04: her plate "14" pops off and tumbles to the floor; the crown's frames (GDD-BOS-02) are the model: two frames, level and tilted, a piece of the character
    // keeping her outline (GDD-ART-05). The turned plate is the plate turned a quarter, its long side upright, its digits turned with it and never mirrored ("14"
    // reads the same whichever way she faces), and re-lit from the upper left as every drawing is.
    expect(PLATE_FRAMES).toEqual({ plate0: { x: 0, y: 0, w: 12, h: 12 }, plate1: { x: 12, y: 0, w: 12, h: 12 } });
    const sheet = drawPlateSheet();
    expect([sheet.width, sheet.height]).toEqual([96, 48]);
    const frames = drawPlateFrames();
    expect(frames.map((g) => [g.width, g.height])).toEqual([[24, 24], [24, 24]]);
    // Each frame's painted pixels, tight: the plate level is 23 by 12 drawing px (her plate's 21 by 10 and its outline), turned 12 by 23, on its frame's bottom row.
    const tight = (g) => {
      const e = extent(g);
      return { e, rows: Array.from({ length: e.y1 - e.y0 + 1 }, (_, y) => Array.from({ length: e.x1 - e.x0 + 1 }, (_, x) => g.get(e.x0 + x, e.y0 + y))) };
    };
    const [level, turned] = frames.map(tight);
    expect([level.rows[0].length, level.rows.length, turned.rows[0].length, turned.rows.length]).toEqual([23, 12, 12, 23]);
    expect([level.e.y1, turned.e.y1]).toEqual([23, 23]);
    // Level is drawPlate() as it is: every painted pixel of it, in place.
    const alone = tight(drawPlate());
    expect(level.rows).toEqual(alone.rows);
    // The sheet is the two frames side by side, each drawing px 2 by 2 art px: the first frame's cell is art px 0 to 47, the second's 48 to 95.
    const wrong = [];
    for (const [i, g] of frames.entries()) for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (sheet.get(i * 48 + 2 * x + u, 2 * y + v) !== g.get(x, y)) wrong.push(`${i}:${x},${y}`);
    expect(wrong).toEqual([]);
    // Colours: her outline, the plate's lamp amber with its light and its shade, the digits' gallery deep: the same five in both.
    const hex = [W3.lampAmber, W3.ochreLight, W3.ochreShade, W3.galleryDeep, OUTLINE].sort();
    for (const [i, g] of frames.entries()) expect([...new Set(g.cells.filter((c) => c !== null))].sort(), `frame ${i}`).toEqual(hex);
    // Outlined: every painted pixel that is not the outline has its four neighbours painted.
    for (const [i, g] of frames.entries()) {
      const open = [];
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (g.get(x, y) !== null && g.get(x, y) !== OUTLINE) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.get(x + dx, y + dy) === null) open.push(`${x},${y}`);
      expect(open, `frame ${i} open`).toEqual([]);
    }
    // The digits: level, they are `drawDigits()` unmirrored (the 1 left, the 4 right) at their place on the plate; turned they are those pixels turned a quarter clockwise
    // (((x, y) to (11 - y, x) in the tight frame) and not the mirror of that.
    const digitsOf = (t) => new Set(t.rows.flatMap((row, y) => row.flatMap((c, x) => (c === W3.galleryDeep ? [`${x},${y}`] : []))));
    const d0 = digitsOf(level);
    const d1 = digitsOf(turned);
    const digits = drawDigits();
    const expected = new Set();
    for (let y = 0; y < digits.height; y++) for (let x = 0; x < digits.width; x++) if (digits.get(x, y)) expected.add(`${x + 6},${y + 2}`);
    expect(d0, 'level digits').toEqual(expected);
    expect(d0.size).toBe(22); // the 1's 10 pixels and the 4's 12
    const turn = (set) => new Set([...set].map((p) => { const [x, y] = p.split(',').map(Number); return `${11 - y},${x}`; }));
    const mirror = (set) => new Set([...set].map((p) => { const [x, y] = p.split(',').map(Number); return `${y},${x}`; }));
    expect(d1, 'turned digits').toEqual(turn(d0));
    expect(d1).not.toEqual(mirror(d0));
    // Light from the upper left (GDD-ART-05) on both: the plate's top row and left column (inside the outline) lamp amber's light, its bottom row and right column its shade.
    for (const [i, t] of [level, turned].entries()) {
      const w = t.rows[0].length;
      const h = t.rows.length;
      expect([t.rows[1][w >> 1], t.rows[h >> 1][1], t.rows[h - 2][w >> 1], t.rows[h >> 1][w - 2]], `frame ${i} light`).toEqual([W3.ochreLight, W3.ochreLight, W3.ochreShade, W3.ochreShade]);
    }
  });

  it('GDD-BOS-04 art plate place: where the plate is drawn on her cab in her frame, measured, is CATORCE_ART.plate', () => {
    // GDD-BOS-04: it starts "on top of" her cab where the plate is drawn, in the frame she shows on the hit's step. Her plate is the rect PLATE on her cab (box drawing px);
    // `drawPlate()` is that plate with a 1 px outline, so its sprite's origin is one drawing px up and left of the rect. Measured on her drawn rest3 frame: every
    // plate pixel of the sprite (not its outline) is in her frame there, so the sprite sits at (8, 30) in her box, and its painted bottom middle is her plate's.
    expect(PLATE).toEqual({ x: 9, y: 31, w: 21, h: 10 });
    const rest = frame('rest3');
    const sprite = drawPlate();
    const e = extent(sprite);
    expect(e).toEqual({ x0: 0, x1: 22, y0: 0, y1: 11 });
    const off = [];
    for (let y = 0; y < sprite.height; y++) for (let x = 0; x < sprite.width; x++) if (sprite.get(x, y) !== null && sprite.get(x, y) !== OUTLINE && rest.get(BOX.x0 + PLATE.x - 1 + x, BOX.y0 + PLATE.y - 1 + y) !== sprite.get(x, y)) off.push(`${x},${y}`);
    expect(off).toEqual([]);
    // The painted plate's middle across and its bottom edge, in game px from her box's back and top (the origin of the sprite's painted bottom middle).
    const x = (PLATE.x - 1 + (e.x0 + e.x1 + 1) / 2) / 2;
    const y = (PLATE.y - 1 + e.y1 + 1) / 2;
    expect([x, y]).toEqual([9.75, 21]);
    expect([CATORCE_ART.plate.x, CATORCE_ART.plate.y]).toEqual([x, y]);
  });

  it('GDD-BOS-04 art plume: two frames of 12 by 20, mist and steel only, not outlined, its foot on the bottom row', () => {
    const plume = drawPlumeFrames();
    expect(plume).toHaveLength(2);
    for (const [k, g] of plume.entries()) {
      expect([g.width, g.height], `frame ${k}`).toEqual([12, 20]);
      expect([...new Set(g.cells.filter((c) => c !== null))].sort(), `frame ${k}`).toEqual(['#93A0AE', '#EEF1EA']);
      expect(extent(g).y1, `frame ${k}`).toBe(19);
    }
    expect(plume[0].cells.some((c, i) => c !== plume[1].cells[i])).toBe(true);
  });
});
