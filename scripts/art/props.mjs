// Shared gameplay props pixel-art generator (Proposal A: Fiesta Clásica; approved 2026-12-07).
// GDD-ART-01, GDD-ART-05, GDD-WLD-04, GDD-LIFE-03, GDD-WLD-05, GDD-PWR-05, GDD-WLD-03:
// 1 drawing px = 2 x 2 art px = 0.5 x 0.5 game px; closed #070509 outline, upper-left 3-shade cel shading, zero dither.
import { OUTLINE, sheet } from './enemies1/kit.mjs';
import { encodePng } from './png.mjs';
import { Grid, and, ellipse, or, polygon, rect, stroke } from './raster.mjs';

/** Unified warm Mexican folk-art palette for the 5 shared gameplay prop sheets (58 unique hex colours). */
const PAL = {
  // Outlines & neutrals
  out: OUTLINE,
  cream: '#FFF4DC',
  parchment: '#E4CC9E',
  stoneLight: '#B8B4C2',
  stone: '#8B8799',
  stoneDark: '#595568',
  hollow: '#231A26',

  // Warm wood & terracotta
  woodLight: '#D99A5B',
  wood: '#A86434',
  woodDark: '#6E3C1D',
  terraLight: '#E8855A',
  terra: '#C45A38',
  terraDark: '#823424',

  // Flame & marigold (cempasúchil)
  flameCore: '#FFF8DC',
  goldLight: '#FFE066',
  gold: '#F9C23C',
  marigold: '#F28A2E',
  marigoldDark: '#C4531D',

  // Serape / Fiesta colour ramps [light, base, dark]
  red: ['#F26B68', '#D23F42', '#8C2434'],
  yellow: ['#FFE678', '#F2B830', '#B8761E'],
  green: ['#9CCB4A', '#569E3D', '#2F662B'],
  blue: ['#6B93DF', '#3F66B1', '#273E7A'],
  pink: ['#F585B3', '#D94384', '#8E2356'],
  teal: ['#64D4C8', '#2AA198', '#1A6968'],
  orange: ['#FFA952', '#F07D2B', '#B04619'],

  // Special Chile Fantasma lavender & gold
  ghostLight: '#F2F4FF',
  ghost: '#D6DCFA',
  ghostShade: '#A2AAE6',
  ghostDeep: '#6B72B0',

  // Brass & iron
  brassDark: '#8C5B1C',
  ironLight: '#7A7D94',
  iron: '#4C4E63',
  ironDark: '#2B2C3B',

  // Mercado authentic accents (matching scripts/art/mercado.mjs)
  plasterLight: '#F2B0A6',
  plaster: '#E07F8E',
  plasterDark: '#B85E6E',
  cobalt: '#1C3F9E',

  // Sierra authentic timber/steel/amber (matching scripts/art/sierra.mjs & rails.mjs)
  sTimberLight: '#A89480',
  sTimber: '#75614F',
  sTimberDark: '#43362F',
  steelLight: '#93A0AE',
  steelDark: '#353A48',
  rust: '#B0562E',
  lampAmber: '#F0A23A',
};

export const PROPS_PALETTE = [...new Set(Object.values(PAL).flat())];

export const HILO_COLOUR_NAMES = ['red', 'yellow', 'green', 'blue', 'pink'];

export const HILO_RAMPS = [PAL.red, PAL.yellow, PAL.green, PAL.blue, PAL.pink];

export const EXIT_WORLDS = ['desierto', 'mercado', 'sierra'];

/** Frame sizes in drawing pixels (2 x 2 art px each). */
export const FRAME_SIZES = {
  hilo: { w: 24, h: 24 },
  veladora: { w: 32, h: 32 },
  ofrenda: { w: 48, h: 72 },
  pinata: { w: 40, h: 40 },
  exit: { w: 64, h: 120 },
};

/** Frame look names in exact sheet order, matching `src/ui/propPose.ts`. */
export const LOOKS = {
  hilo: HILO_COLOUR_NAMES.flatMap((name) => [0, 1, 2].map((p) => `${name}${p}`)),
  veladora: ['veladora0', 'veladora1', 'veladora2'],
  ofrenda: ['unlit', 'lit0', 'lit1', 'lit2'],
  pinata: ['normal0', 'normal1', 'special0', 'special1', 'open'],
  exit: EXIT_WORLDS.flatMap((world) => [0, 1, 2].map((p) => `${world}${p}`)),
};

function shaded(g, test, [light, base, dark], { lightDepth = 1, darkDepth = 1 } = {}) {
  const inside = (x, y) => test(x + 0.5, y + 0.5);
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++) {
      if (!inside(x, y)) continue;
      let c = base;
      if (!inside(x + darkDepth, y) || !inside(x, y + darkDepth) || !inside(x + darkDepth, y + darkDepth)) c = dark;
      if (!inside(x - lightDepth, y) || !inside(x, y - lightDepth)) c = light;
      g.set(x, y, c);
    }
  }
}

function fillRectShaded(g, x0, y0, w, h, [light, base, dark]) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      let c = base;
      if (x === x0 + w - 1 || y === y0 + h - 1) c = dark;
      if (x === x0 || y === y0) c = light;
      g.set(x, y, c);
    }
  }
}

function drawFlame(g, cx, baseY, h, w, phase) {
  const sway = phase === 0 ? 0 : phase === 1 ? -1 : 1;
  const tall = h + (phase === 1 ? 1 : phase === 2 ? -1 : 0);
  const outer = (x, y) => {
    const ny = (baseY - y) / tall;
    if (ny < 0 || ny > 1) return false;
    const tipX = cx + sway * ny * 1.4;
    const halfW = w * Math.sin(Math.pow(ny, 0.72) * Math.PI);
    return Math.abs(x - tipX) <= halfW;
  };
  const mid = (x, y) => {
    const ny = (baseY - 0.5 - y) / (tall * 0.75);
    if (ny < 0 || ny > 1) return false;
    const tipX = cx + sway * ny * 1.0;
    const halfW = w * 0.65 * Math.sin(Math.pow(ny, 0.75) * Math.PI);
    return Math.abs(x - tipX) <= halfW;
  };
  const core = (x, y) => {
    const ny = (baseY - 1 - y) / (tall * 0.45);
    if (ny < 0 || ny > 1) return false;
    const halfW = w * 0.38 * Math.sin(Math.pow(ny, 0.8) * Math.PI);
    return Math.abs(x - cx) <= halfW;
  };
  g.fill(outer, PAL.marigold);
  g.fill(mid, PAL.gold);
  g.fill(core, PAL.flameCore);
}

function drawMarigold(g, cx, cy, r = 3) {
  g.fill(ellipse(cx, cy, r, r), PAL.marigold);
  g.fill(and(ellipse(cx, cy, r, r), (x, y) => x + y > cx + cy + r * 0.55), PAL.marigoldDark);
  g.fill(ellipse(cx - 0.4, cy - 0.4, r * 0.62, r * 0.62), PAL.gold);
  g.fill(ellipse(cx - 0.6, cy - 0.7, r * 0.32, r * 0.32), PAL.goldLight);
}

function drawGlint(g, cx, cy, size = 2) {
  g.set(cx, cy, PAL.flameCore);
  for (let d = 1; d <= size; d++) {
    const col = d === 1 ? PAL.flameCore : PAL.goldLight;
    g.set(cx - d, cy, col);
    g.set(cx + d, cy, col);
    g.set(cx, cy - d, col);
    g.set(cx, cy + d, col);
  }
}

function finishOutline(g) {
  g.outline(OUTLINE, 1);
  return g;
}

/** GDD-WLD-04: classic wooden thread spool wound with vibrant serape thread and curling tail. */
function drawHilo(ramp, phase) {
  const g = new Grid(FRAME_SIZES.hilo.w, FRAME_SIZES.hilo.h);
  const dy = phase === 1 ? -1 : 0;
  fillRectShaded(g, 6, 5 + dy, 12, 3, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  fillRectShaded(g, 6, 16 + dy, 12, 3, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  fillRectShaded(g, 7, 8 + dy, 10, 8, ramp);
  for (let y = 8; y < 16; y++) {
    if ((y + phase) % 3 === 0) {
      g.set(8, y + dy, ramp[0]);
      g.set(9, y + dy, ramp[0]);
      g.set(14, y + dy, ramp[2]);
    }
  }
  const tailPts = phase === 2 ? [[16, 13 + dy], [19, 14 + dy], [20, 12 + dy]] : [[16, 13 + dy], [19, 15 + dy], [21, 13 + dy]];
  g.fill(stroke(tailPts, 1.5), ramp[0]);
  g.set(17, 14 + dy, ramp[1]);
  if (phase === 2) drawGlint(g, 9, 9 + dy, 1);
  return finishOutline(g);
}

/** GDD-LIFE-03: tall red votive glass (vaso veladora) with gold rims, marigold emblem, and flickering flame. */
function drawVeladora(phase) {
  const g = new Grid(FRAME_SIZES.veladora.w, FRAME_SIZES.veladora.h);
  const glass = polygon([[10, 14], [22, 14], [21, 29], [11, 29]]);
  shaded(g, glass, PAL.red, { lightDepth: 2, darkDepth: 2 });
  for (let y = 16; y <= 27; y++) g.set(12, y, PAL.cream);
  fillRectShaded(g, 10, 14, 12, 2, [PAL.goldLight, PAL.gold, PAL.brassDark]);
  fillRectShaded(g, 11, 28, 10, 2, [PAL.goldLight, PAL.gold, PAL.brassDark]);
  g.set(16, 21, PAL.goldLight);
  g.set(15, 21, PAL.gold);
  g.set(17, 21, PAL.gold);
  g.set(16, 20, PAL.gold);
  g.set(16, 22, PAL.gold);
  fillRectShaded(g, 12, 12, 8, 2, [PAL.flameCore, PAL.cream, PAL.parchment]);
  g.set(16, 11, PAL.out);
  drawFlame(g, 16, 11.5, 8.5, 3.6, phase);
  return finishOutline(g);
}

/** GDD-WLD-05: tiered wooden ofrenda altar with embroidered cloth, calaverita, and (when lit) 3 candles + marigold arch. */
function drawOfrenda(lit, phase) {
  const g = new Grid(FRAME_SIZES.ofrenda.w, FRAME_SIZES.ofrenda.h);
  const foot = 70; // bottom filled row; outline lands flush on row 71
  fillRectShaded(g, 8, foot - 24, 32, 25, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  for (let y = foot - 5; y <= foot; y++) for (let x = 14; x <= 33; x++) g.set(x, y, null);
  fillRectShaded(g, 12, foot - 34, 24, 10, [PAL.terraLight, PAL.terra, PAL.terraDark]);
  const cloth = lit ? [PAL.flameCore, PAL.cream, PAL.parchment] : [PAL.stoneLight, PAL.stone, PAL.stoneDark];
  fillRectShaded(g, 11, foot - 24, 26, 14, cloth);
  for (let x = 12; x <= 35; x += 3) {
    g.set(x, foot - 10, lit ? PAL.pink[1] : PAL.stoneDark);
    g.set(x + 1, foot - 10, lit ? PAL.gold : PAL.stoneDark);
  }
  const skull = or(ellipse(24, foot - 19, 3.4, 2.8), rect(22, foot - 17, 4, 2));
  g.fill(skull, lit ? PAL.gold : PAL.stoneDark);
  g.fill(ellipse(23.5, foot - 19.5, 2.2, 1.8), lit ? PAL.goldLight : PAL.stoneLight);
  g.set(22, foot - 19, PAL.out);
  g.set(25, foot - 19, PAL.out);
  g.set(23, foot - 16, PAL.out);
  g.set(24, foot - 16, PAL.out);

  if (!lit) {
    fillRectShaded(g, 21, foot - 43, 6, 9, [PAL.stoneLight, PAL.stone, PAL.stoneDark]);
    g.set(24, foot - 45, PAL.stoneDark);
    g.set(24, foot - 44, PAL.stoneDark);
  } else {
    for (const [mx, my] of [[9, foot - 35], [10, foot - 42], [14, foot - 48], [24, foot - 51], [34, foot - 48], [38, foot - 42], [39, foot - 35]]) {
      drawMarigold(g, mx, my, 3.3);
    }
    g.fill(rect(13, foot - 43, 6, 9), PAL.out);
    g.fill(rect(29, foot - 43, 6, 9), PAL.out);
    g.fill(rect(20, foot - 47, 8, 13), PAL.out);
    fillRectShaded(g, 14, foot - 42, 4, 8, [PAL.flameCore, PAL.cream, PAL.parchment]);
    fillRectShaded(g, 30, foot - 42, 4, 8, [PAL.flameCore, PAL.cream, PAL.parchment]);
    drawFlame(g, 16, foot - 42.5, 7, 2.4, (phase + 1) % 3);
    drawFlame(g, 32, foot - 42.5, 7, 2.4, (phase + 2) % 3);
    fillRectShaded(g, 21, foot - 46, 6, 12, [PAL.flameCore, PAL.cream, PAL.parchment]);
    drawFlame(g, 24, foot - 46.5, 13.5, 4.2, phase);
    drawMarigold(g, 10, foot - 25, 2.6);
    drawMarigold(g, 38, foot - 25, 2.6);
  }
  return finishOutline(g);
}

/** GDD-PWR-05: ruffled striped clay olla piñata (never star-shaped, reserved for La Estrella), special Chile Fantasma variant, and broken open pot. */
function drawPinata(mode, phase) {
  const g = new Grid(FRAME_SIZES.pinata.w, FRAME_SIZES.pinata.h);
  g.fill(rect(19, 2, 2, 3), PAL.parchment);

  if (mode === 'open') {
    const pot = and(ellipse(20, 21, 14.5, 13.5), rect(5, 7, 30, 28));
    shaded(g, pot, [PAL.terraLight, PAL.terra, PAL.terraDark], { lightDepth: 2, darkDepth: 2 });
    fillRectShaded(g, 11, 5, 18, 4, [PAL.woodLight, PAL.terra, PAL.terraDark]);
    const hole = polygon([[11, 16], [16, 13], [21, 16], [28, 13], [30, 21], [24, 27], [15, 26], [10, 22]]);
    g.fill(hole, PAL.hollow);
    g.fill(polygon([[6, 26], [10, 24], [8, 33]]), PAL.parchment);
    g.fill(polygon([[31, 24], [34, 26], [33, 33]]), PAL.stoneLight);
    return finishOutline(g);
  }

  const isSpecial = mode === 'special';
  const body = ellipse(20, 21, 14.5, 13.5);
  const bands = isSpecial
    ? [PAL.ghost, PAL.gold, PAL.ghostLight, PAL.gold, PAL.ghostShade]
    : [PAL.pink[1], PAL.yellow[1], PAL.teal[1], PAL.orange[1], PAL.blue[1]];
  const lights = isSpecial
    ? [PAL.ghostLight, PAL.goldLight, PAL.flameCore, PAL.goldLight, PAL.ghost]
    : [PAL.pink[0], PAL.yellow[0], PAL.teal[0], PAL.orange[0], PAL.blue[0]];
  const darks = isSpecial
    ? [PAL.ghostShade, PAL.marigoldDark, PAL.ghostShade, PAL.marigoldDark, PAL.ghostDeep]
    : [PAL.pink[2], PAL.yellow[2], PAL.teal[2], PAL.orange[2], PAL.blue[2]];

  for (let y = 7; y <= 35; y++) {
    for (let x = 5; x <= 35; x++) {
      if (!body(x + 0.5, y + 0.5)) continue;
      const ruffle = x % 4 < 2 ? 0 : 1;
      const idx = Math.max(0, Math.min(4, Math.floor((y - 8 + ruffle) / 5.4)));
      const inL = !body(x - 1.5, y + 0.5) || !body(x + 0.5, y - 1.5);
      const inD = !body(x + 2.5, y + 0.5) || !body(x + 0.5, y + 2.5);
      g.set(x, y, inL ? lights[idx] : inD ? darks[idx] : bands[idx]);
    }
  }
  fillRectShaded(g, 11, 5, 18, 4, [PAL.goldLight, PAL.gold, PAL.marigoldDark]);
  if (isSpecial) {
    g.fill(ellipse(20, 21, 6, 6), PAL.gold);
    g.fill(ellipse(20, 21, 4.5, 4.5), PAL.ghostLight);
    g.set(18, 20, PAL.out);
    g.set(22, 20, PAL.out);
    g.set(20, 22, PAL.out);
    if (phase === 1) drawGlint(g, 13, 12, 2);
  } else {
    g.fill(polygon([[20, 15], [25, 21], [20, 27], [15, 21]]), PAL.goldLight);
    g.fill(polygon([[20, 17], [23, 21], [20, 25], [17, 21]]), PAL.cream);
  }
  const sw = phase === 1 ? 1 : -1;
  g.fill(stroke([[6, 22], [4 + sw, 31]], 2.2), isSpecial ? PAL.gold : PAL.pink[0]);
  g.fill(stroke([[34, 22], [36 + sw, 31]], 2.2), isSpecial ? PAL.ghostLight : PAL.teal[0]);
  return finishOutline(g);
}

/** GDD-WLD-03, GDD-ART-06 (Desierto): sun-baked adobe & desert timber arch with carved sun emblem, woven tassels & desert pennant. */
function drawExitDesierto(phase) {
  const g = new Grid(FRAME_SIZES.exit.w, FRAME_SIZES.exit.h);
  const foot = 118; // bottom filled row; outline lands flush on row 119
  // Adobe stepped pillars (warm terra with horizontal brick courses)
  fillRectShaded(g, 8, foot - 76, 9, 77, [PAL.terraLight, PAL.terra, PAL.terraDark]);
  fillRectShaded(g, 47, foot - 76, 9, 77, [PAL.terraLight, PAL.terra, PAL.terraDark]);
  for (const py of [foot - 22, foot - 40, foot - 58]) {
    for (let x = 9; x <= 15; x++) g.set(x, py, PAL.terraDark);
    for (let x = 48; x <= 54; x++) g.set(x, py, PAL.terraDark);
  }
  // Sandy adobe plinths & wood-cap brackets
  fillRectShaded(g, 6, foot - 10, 13, 11, [PAL.cream, PAL.parchment, PAL.wood]);
  fillRectShaded(g, 45, foot - 10, 13, 11, [PAL.cream, PAL.parchment, PAL.wood]);
  fillRectShaded(g, 7, foot - 76, 11, 4, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  fillRectShaded(g, 46, foot - 76, 11, 4, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  // Rough timber crossbeam + notched ends + iron bands
  fillRectShaded(g, 4, foot - 88, 56, 12, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  fillRectShaded(g, 7, foot - 92, 50, 4, [PAL.terraLight, PAL.terra, PAL.terraDark]);
  for (const bx of [11, 51]) {
    fillRectShaded(g, bx, foot - 88, 3, 12, [PAL.ironLight, PAL.iron, PAL.ironDark]);
  }
  // Radiant Desert Sun medallion in beam center
  g.fill(ellipse(32, foot - 82, 5.2, 5.2), PAL.marigoldDark);
  g.fill(ellipse(32, foot - 82, 4.1, 4.1), PAL.gold);
  g.fill(ellipse(31.5, foot - 82.5, 2.2, 2.2), PAL.flameCore);
  for (const [rx, ry] of [[32, foot - 88], [32, foot - 76], [26, foot - 82], [38, foot - 82]]) g.set(rx, ry, PAL.goldLight);

  // Three woven desert tassels hanging under lintel
  const tasselCols = [
    [PAL.red[0], PAL.red[1], PAL.red[2]],
    [PAL.goldLight, PAL.gold, PAL.marigoldDark],
    [PAL.green[0], PAL.green[1], PAL.green[2]],
  ];
  for (let i = 0; i < 3; i++) {
    const cx = 22 + i * 10;
    const sw = phase === 1 ? (i % 2 === 0 ? -1 : 0) : phase === 2 ? (i % 2 === 0 ? 1 : 0) : 0;
    g.set(cx, foot - 76, PAL.parchment);
    g.set(cx, foot - 75, PAL.woodLight);
    g.fill(polygon([[cx - 2, foot - 74], [cx + 2, foot - 74], [cx + sw, foot - 67]]), tasselCols[i][1]);
    g.set(cx - 1 + (sw > 0 ? 1 : 0), foot - 73, tasselCols[i][0]);
    g.set(cx + 1, foot - 72, tasselCols[i][2]);
  }

  // Sun-bleached timber mast + gold finial + warm gold/red desert pennant
  fillRectShaded(g, 30, foot - 112, 4, 20, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  g.fill(ellipse(32, foot - 113, 3, 3), PAL.goldLight);
  g.set(32, foot - 113, PAL.flameCore);
  const w1 = phase === 0 ? 0 : phase === 1 ? -2 : 2;
  const w2 = phase === 0 ? 2 : phase === 1 ? 0 : -2;
  const flag = polygon([
    [34, foot - 111],
    [45, foot - 110 + w1],
    [57, foot - 108 + w2],
    [52, foot - 104 + w2],
    [57, foot - 100 + w2],
    [45, foot - 101 + w1],
    [34, foot - 99],
  ]);
  shaded(g, flag, [PAL.goldLight, PAL.gold, PAL.marigold]);
  const stripe = polygon([
    [35, foot - 107],
    [46, foot - 106 + w1],
    [52, foot - 104 + w2],
    [46, foot - 103 + w1],
    [35, foot - 103],
  ]);
  g.fill(stripe, PAL.red[1]);
  return finishOutline(g);
}

/** GDD-WLD-03, GDD-ART-06 (Mercado): pink-plaster & wrought-iron pillars, cobalt & white talavera frieze, terracotta teja roof cap & papel picado. */
function drawExitMercado(phase) {
  const g = new Grid(FRAME_SIZES.exit.w, FRAME_SIZES.exit.h);
  const foot = 118; // bottom filled row; outline lands flush on row 119
  // Pink-plaster pillars matching Mercado walls + wrought-iron trim
  fillRectShaded(g, 8, foot - 76, 9, 77, [PAL.plasterLight, PAL.plaster, PAL.plasterDark]);
  fillRectShaded(g, 47, foot - 76, 9, 77, [PAL.plasterLight, PAL.plaster, PAL.plasterDark]);
  // Wrought-iron plinths & decorative bands (matching awning.png & cordel.png)
  fillRectShaded(g, 6, foot - 10, 13, 11, [PAL.ironLight, PAL.iron, PAL.ironDark]);
  fillRectShaded(g, 45, foot - 10, 13, 11, [PAL.ironLight, PAL.iron, PAL.ironDark]);
  for (const sy of [foot - 28, foot - 54]) {
    fillRectShaded(g, 8, sy, 9, 4, [PAL.ironLight, PAL.iron, PAL.ironDark]);
    fillRectShaded(g, 47, sy, 9, 4, [PAL.ironLight, PAL.iron, PAL.ironDark]);
  }
  // Glaze-white & cobalt-blue Talavera mosaic lintel (cross-and-yellow-dot frieze matching ground.png)
  fillRectShaded(g, 5, foot - 87, 54, 11, [PAL.flameCore, PAL.cream, PAL.parchment]);
  for (let x = 6; x <= 57; x++) {
    g.set(x, foot - 86, PAL.cobalt);
    g.set(x, foot - 78, PAL.cobalt);
    const p = (x - 6) % 6;
    if (p === 2) {
      g.fill(rect(x, foot - 84, 1, 5), PAL.cobalt);
    } else if (p === 1 || p === 3) {
      g.set(x, foot - 82, PAL.cobalt);
    } else if (p === 5) {
      g.set(x, foot - 82, PAL.gold);
    }
  }
  // Gold rosette/diamond talavera centerpiece inside a clean glaze cartouche
  g.fill(rect(26, foot - 85, 13, 7), PAL.cream);
  g.fill(polygon([[32, foot - 86], [37, foot - 81], [32, foot - 76], [27, foot - 81]]), PAL.gold);
  g.fill(polygon([[32, foot - 84], [34, foot - 81], [32, foot - 78], [30, foot - 81]]), PAL.flameCore);

  // Terracotta teja roof cap along top of arch with ribbed barrel ridges
  fillRectShaded(g, 4, foot - 93, 56, 6, [PAL.terraLight, PAL.terra, PAL.terraDark]);
  for (let x = 8; x <= 54; x += 6) {
    g.fill(rect(x, foot - 93, 2, 6), PAL.terraDark);
    g.fill(rect(x + 2, foot - 93, 2, 5), PAL.terraLight);
  }

  // 5 vibrant Mercado papel picado flags under the lintel
  const ppCols = [PAL.pink[1], PAL.gold, PAL.teal[1], PAL.orange[1], PAL.cobalt];
  for (let i = 0; i < 5; i++) {
    const bx = 18 + i * 6;
    const flap = (i + phase) % 2 === 0 ? 0 : 1;
    g.fill(polygon([[bx, foot - 76], [bx + 4, foot - 76], [bx + 2 + flap * 0.5, foot - 68 + flap]]), ppCols[i]);
    if (flap === 0) g.set(bx + 2, foot - 73, PAL.flameCore);
  }

  // Wrought-iron mast & rosa mexicano fiesta pennant with gold stripe
  fillRectShaded(g, 30, foot - 112, 4, 19, [PAL.ironLight, PAL.iron, PAL.ironDark]);
  g.fill(ellipse(32, foot - 113, 3, 3), PAL.goldLight);
  const w1 = phase === 0 ? 0 : phase === 1 ? -2 : 2;
  const w2 = phase === 0 ? 2 : phase === 1 ? 0 : -2;
  const flag = polygon([
    [34, foot - 111],
    [45, foot - 110 + w1],
    [57, foot - 108 + w2],
    [52, foot - 104 + w2],
    [57, foot - 100 + w2],
    [45, foot - 101 + w1],
    [34, foot - 99],
  ]);
  shaded(g, flag, PAL.pink);
  const stripe = polygon([
    [35, foot - 107],
    [46, foot - 106 + w1],
    [52, foot - 104 + w2],
    [46, foot - 103 + w1],
    [35, foot - 103],
  ]);
  g.fill(stripe, PAL.goldLight);
  return finishOutline(g);
}

/** GDD-WLD-03, GDD-ART-06 (Sierra): weathered mine-timber & bolted steel portal with hanging carbide lantern & rust-amber trail pennant. */
function drawExitSierra(phase) {
  const g = new Grid(FRAME_SIZES.exit.w, FRAME_SIZES.exit.h);
  const foot = 118; // bottom filled row; outline lands flush on row 119
  // Heavy weathered Sierra timber posts (matches sierra-mina sets & rails trestles)
  fillRectShaded(g, 8, foot - 76, 9, 77, [PAL.sTimberLight, PAL.sTimber, PAL.sTimberDark]);
  fillRectShaded(g, 47, foot - 76, 9, 77, [PAL.sTimberLight, PAL.sTimber, PAL.sTimberDark]);
  // Wood grain grooves
  for (let y = foot - 70; y < foot - 12; y += 8) {
    g.set(12, y, PAL.sTimberDark);
    g.set(51, y + 3, PAL.sTimberDark);
  }
  // Rough peak-stone plinths
  fillRectShaded(g, 6, foot - 10, 13, 11, [PAL.stoneLight, PAL.stone, PAL.stoneDark]);
  fillRectShaded(g, 45, foot - 10, 13, 11, [PAL.stoneLight, PAL.stone, PAL.stoneDark]);
  // Heavy timber header beam with overhanging notched cap
  fillRectShaded(g, 4, foot - 88, 56, 12, [PAL.sTimberLight, PAL.sTimber, PAL.sTimberDark]);
  fillRectShaded(g, 7, foot - 93, 50, 5, [PAL.steelLight, PAL.iron, PAL.steelDark]);
  // Bolted steel knee-gusset brackets & post straps
  for (const sy of [foot - 24, foot - 54]) {
    fillRectShaded(g, 8, sy, 9, 4, [PAL.steelLight, PAL.iron, PAL.steelDark]);
    fillRectShaded(g, 47, sy, 9, 4, [PAL.steelLight, PAL.iron, PAL.steelDark]);
  }
  fillRectShaded(g, 8, foot - 88, 9, 12, [PAL.steelLight, PAL.iron, PAL.steelDark]);
  fillRectShaded(g, 47, foot - 88, 9, 12, [PAL.steelLight, PAL.iron, PAL.steelDark]);
  for (const [rx, ry] of [
    [10, foot - 86], [14, foot - 86], [10, foot - 79], [14, foot - 79],
    [49, foot - 86], [53, foot - 86], [49, foot - 79], [53, foot - 79],
  ]) g.set(rx, ry, PAL.steelDark);
  // Diagonal timber/steel corner braces under header
  g.fill(polygon([[17, foot - 76], [23, foot - 76], [17, foot - 70]]), PAL.sTimberDark);
  g.fill(polygon([[47, foot - 76], [41, foot - 76], [47, foot - 70]]), PAL.sTimberDark);
  // Center steel diamond boss plate + warm lamp-amber core
  g.fill(polygon([[32, foot - 87], [38, foot - 82], [32, foot - 77], [26, foot - 82]]), PAL.steelLight);
  g.fill(polygon([[32, foot - 85], [35, foot - 82], [32, foot - 79], [29, foot - 82]]), PAL.lampAmber);

  // Hanging swaying carbide mine lantern in the arch opening center (warm amber flicker)
  const lsw = phase === 1 ? -1 : phase === 2 ? 1 : 0;
  g.fill(rect(31, foot - 76, 2, 3), PAL.steelDark);
  const lx = 32 + lsw;
  g.fill(rect(lx - 3, foot - 73, 6, 2), PAL.steelDark);
  g.fill(rect(lx - 4, foot - 71, 8, 7), PAL.steelDark);
  g.fill(rect(lx - 2, foot - 70, 4, 5), phase === 1 ? PAL.goldLight : PAL.lampAmber);
  g.fill(rect(lx - 1, foot - 69, 2, 3), phase === 2 ? PAL.goldLight : PAL.flameCore);
  g.fill(rect(lx - 3, foot - 64, 6, 2), PAL.steelLight);

  // Steel mast with rust-orange & lamp-amber Sierra signal pennant
  fillRectShaded(g, 30, foot - 113, 4, 20, [PAL.steelLight, PAL.iron, PAL.steelDark]);
  g.fill(ellipse(32, foot - 113, 3, 3), PAL.lampAmber);
  g.set(31, foot - 114, PAL.goldLight);
  const w1 = phase === 0 ? 0 : phase === 1 ? -2 : 2;
  const w2 = phase === 0 ? 2 : phase === 1 ? 0 : -2;
  const flag = polygon([
    [34, foot - 111],
    [45, foot - 110 + w1],
    [57, foot - 108 + w2],
    [52, foot - 104 + w2],
    [57, foot - 100 + w2],
    [45, foot - 101 + w1],
    [34, foot - 99],
  ]);
  shaded(g, flag, [PAL.terraLight, PAL.rust, PAL.terraDark]);
  const stripe = polygon([
    [35, foot - 107],
    [46, foot - 106 + w1],
    [52, foot - 104 + w2],
    [46, foot - 103 + w1],
    [35, foot - 103],
  ]);
  g.fill(stripe, PAL.lampAmber);
  return finishOutline(g);
}

/** Draws every frame of all 5 shared gameplay prop sheets in `LOOKS` order. */
export function drawProps() {
  return {
    hilo: HILO_RAMPS.flatMap((ramp, ci) => [0, 1, 2].map((p) => ({ look: `${HILO_COLOUR_NAMES[ci]}${p}`, grid: drawHilo(ramp, p) }))),
    veladora: [0, 1, 2].map((p) => ({ look: `veladora${p}`, grid: drawVeladora(p) })),
    ofrenda: [
      { look: 'unlit', grid: drawOfrenda(false, 0) },
      ...[0, 1, 2].map((p) => ({ look: `lit${p}`, grid: drawOfrenda(true, p) })),
    ],
    pinata: [
      { look: 'normal0', grid: drawPinata('normal', 0) },
      { look: 'normal1', grid: drawPinata('normal', 1) },
      { look: 'special0', grid: drawPinata('special', 0) },
      { look: 'special1', grid: drawPinata('special', 1) },
      { look: 'open', grid: drawPinata('open', 0) },
    ],
    exit: [drawExitDesierto, drawExitMercado, drawExitSierra].flatMap((fn, wi) =>
      [0, 1, 2].map((p) => ({ look: `${EXIT_WORLDS[wi]}${p}`, grid: fn(p) })),
    ),
  };
}

/** Renders the 5 prop sprite sheets as 1-row horizontal PNG Buffers at 2x art px per drawing px. */
export function renderSheets(drawn = drawProps()) {
  const out = {};
  for (const name of Object.keys(FRAME_SIZES)) {
    const frames = drawn[name];
    const strip = sheet(frames.map((f) => f.grid), FRAME_SIZES[name], frames.length);
    out[name] = encodePng(strip.width, strip.height, strip.toRgba());
  }
  return out;
}
