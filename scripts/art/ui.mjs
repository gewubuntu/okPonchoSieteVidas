// GDD-ART-07: the UI's drawn parts (serape bands, the title's logo, the lives, medals, clock, menu rows and the bars' weave and edges), on
// the sprites' grid: 1 drawing px = 2 x 2 art px = 0.5 game px (GDD-ART-01). GDD-ART-05: #070509 as every part's outer line, light from the
// upper left, three shades a material, no dither, no anti-aliasing. Colours are UI_LOOK's and MEDAL_ART's.
import { MEDAL_ART, UI_ART, UI_LOOK } from '../../src/config/tuning.ts';
import { scaled, sheet } from './enemies1/kit.mjs';
import { encodePng } from './png.mjs';
import { Grid } from './raster.mjs';

const { ink, night, navy, cream, dim, red, crimson, redLight, blue, blueDark, sand, weave, quietCream, quietRed } = UI_LOOK;

/** Fills the rectangle from (x0, y0) up to, not including, (x1, y1). */
function block(g, x0, y0, x1, y1, colour) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g.set(x, y, colour);
}

/** A grid of `w` by `h` with each pixel `colour(x, y)`. */
function painted(w, h, colour) {
  const g = new Grid(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g.set(x, y, colour(x, y));
  return g;
}

const grid = (name) => new Grid(UI_ART[name].w, UI_ART[name].h);

// ---- the serape: cream triangles on red over red teeth on blue ----

/** Inside a triangle of `h` px in 2-px steps, repeated every `per` px; `y` is within its height, which is at most half of `per`. */
function triangle(x, y, per, h, up = true) {
  const col = Math.floor((x % per) / 2);
  const line = Math.floor(y / 2);
  const row = up ? line : Math.floor(h / 2) - 1 - line;
  const centre = Math.floor(Math.floor(per / 2) / 2);
  return col >= centre - row - 1 && col < centre + row + 1;
}

const BAND_ROWS = 28;
/** The fringe's threads: a colour and a length each, 6 px apart, so the fringe repeats every 24 px. */
const FRINGE = [[red, 12], [crimson, 10], [red, 12], [blue, 8]];

/** A band: the woven strip 14 game px tall, its triangles every 20 px; `flip`ped for the bottom of the screen, the fringe at its inner edge. */
function band(name, { flip = false, fringe = true } = {}) {
  const g = grid(name);
  const woven = (x, y) => {
    if (y < 2 || y >= 26) return ink;
    if (y < 4) return flip ? crimson : red;
    if (y < 12) return triangle(x, y - 4, 20, 8) ? cream : red;
    if (y < 14) return cream;
    if (y < 22) return triangle(x + 10, y - 14, 20, 8, false) ? red : blue;
    return blueDark;
  };
  for (let x = 0; x < g.width; x++) {
    for (let y = 0; y < BAND_ROWS; y++) g.set(x, y, woven(x, y));
    if (!fringe) continue;
    const [colour, length] = FRINGE[Math.floor(x / 6) % FRINGE.length];
    // Each thread is 4 px wide with a line of ink beside it that stops short of its end, and an ink tip.
    for (let y = 0; y < length; y++) {
      const gap = x % 6 >= 4;
      g.set(x, BAND_ROWS + y, gap ? (y < length - 4 ? ink : null) : y >= length - 2 ? ink : colour);
    }
  }
  return flip ? painted(g.width, g.height, (x, y) => g.get(x, g.height - 1 - y)) : g;
}

// ---- the bars beside the picture ----

/** The weave: rows of low triangles, tone on tone, each row half a triangle along from the last. */
const weaveTile = () =>
  painted(UI_ART.weave.w, UI_ART.weave.h, (x, y) => {
    const a = Math.floor(x / 2);
    const b = Math.floor(y / 2);
    const k = b % 16;
    const c = ((a + (Math.floor(b / 16) % 2) * 12) % 24) - 12;
    if (k < 2) return weave;
    // Above a triangle's first row (k 3) its width is below nothing, so no pixel is inside it.
    return k < 13 && Math.abs(c + 0.5) <= (k - 3) * 0.6 + 0.5 ? weave : night;
  });

/** The serape edge along the picture, which lies to its right: ink lines round a strip of triangles pointing at the picture. */
const edgeTile = (name, light, dark) =>
  painted(UI_ART[name].w, UI_ART[name].h, (x, y) => {
    const d = UI_ART[name].w - 1 - x; // from the picture's edge
    if (d < 2 || d >= 12) return ink;
    return triangle(y, d - 2, 20, 10) ? light : dark;
  });

// ---- the lives: the poncho's triangle ----

/** A life, kept or lost: a cream edge in an ink line, its inside lit from the upper left. */
function life(full) {
  const g = grid('life');
  // A triangle from its apex at `top` to its base: above `top` its width is nothing, so no pixel is inside it there.
  const inside = (x, y, top, bottom, half) => y < bottom && Math.abs(x - 13.5) <= ((y - top + 1) / (bottom - top)) * half;
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++) {
      if (inside(x, y, 0, 24, 14)) g.set(x, y, ink);
      if (inside(x, y, 3, 22, 11)) g.set(x, y, full ? cream : dim);
      if (!inside(x, y, 8, 20, 6.6)) continue;
      const side = ((y - 8 + 1) / 12) * 6.6 - 2.2;
      let colour = red;
      if (!full) colour = night;
      else if (13.5 - x > side && y < 17) colour = redLight;
      else if (y >= 18 || x - 13.5 > side) colour = crimson;
      g.set(x, y, colour);
    }
  }
  return g;
}

// ---- the medals and the clock ----

/** A medal on its ribbon, in its light, base and dark shades, with the poncho's triangle on it. */
function medal([light, base, dark]) {
  const g = grid('medal');
  const R = 17;
  const ribbon = [red, cream, blue];
  ribbon.forEach((_, i) => block(g, 16 + i * 12, 0, 32 + i * 12, 32, ink));
  ribbon.forEach((colour, i) => block(g, 18 + i * 12, 2, 30 + i * 12, 30, colour));
  const cx = 36;
  const cy = 54;
  for (let yy = -R - 1; yy <= R; yy++) {
    for (let xx = -R - 1; xx <= R; xx++) {
      const r = Math.sqrt((xx + 0.5) ** 2 + (yy + 0.5) ** 2);
      if (r >= R + 0.6) continue;
      const rim = r > R - 3.2;
      let colour = base;
      if (r >= R - 0.4) colour = ink;
      else if (rim) colour = xx + yy > 0 ? dark : light;
      // The triangle's half width, from nothing at its apex (yy -8), where no pixel is inside it; the cream lies 2 in from its sides.
      const half = (yy + 8) * 0.62;
      if (yy < 6 && Math.abs(xx + 0.5) <= half) colour = Math.abs(xx + 0.5) <= half - 2 && yy < 4 ? cream : dark;
      block(g, cx + xx * 2, cy + yy * 2, cx + xx * 2 + 2, cy + yy * 2 + 2, colour);
    }
  }
  return g;
}

/** A small clock face, its hands at three o'clock. */
function clock() {
  const g = grid('clock');
  for (let yy = -6; yy < 6; yy++) {
    for (let xx = -6; xx < 6; xx++) {
      const r = Math.sqrt((xx + 0.5) ** 2 + (yy + 0.5) ** 2);
      if (r < 6.2) block(g, 12 + xx * 2, 12 + yy * 2, 14 + xx * 2, 14 + yy * 2, r > 4.9 ? ink : cream);
    }
  }
  block(g, 12, 4, 14, 14, ink);
  block(g, 12, 12, 18, 14, ink);
  return g;
}

// ---- the menu rows ----

/** A row's plate with cut corners; the chosen one red, lit along its top, with a strip of cream triangles at each end. */
function row(name, chosen) {
  const g = grid(name);
  const { width: w, height: h } = g;
  block(g, 2, 0, w - 2, h, ink);
  block(g, 0, 2, w, h - 2, ink);
  block(g, 2, 2, w - 2, h - 2, chosen ? red : navy);
  if (!chosen) return g;
  block(g, 2, 2, w - 2, 4, redLight);
  for (let y = 4; y < h - 4; y += 2) {
    const half = [0, 1, 2, 3, 2, 1][((y - 4) / 2) % 6];
    block(g, 2, y, 2 + half * 2, y + 2, cream);
    block(g, w - 2 - half * 2, y, w - 2, y + 2, cream);
  }
  return g;
}

// ---- the logo: PONCHO in the lettering of the user's own drawing (front/01-pointing.jpg) ----

/** A mask of the logo's letters or swashes is a grid with `ON` where it is set. */
const ON = 'on';

const masked = (w, h, test) => painted(w, h, (x, y) => (test(x, y) ? ON : null));

/** `m` grown `n` px every way, the diagonals included, on a mask `n` px bigger on each side. */
const grown = (m, n) =>
  masked(m.width + 2 * n, m.height + 2 * n, (x, y) => {
    for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) if (m.get(x - n + dx, y - n + dy)) return true;
    return false;
  });

/** The logo is laid out in units, 2 mask px each, and a mask px is 2 drawing px. */
const UNIT = 4;
/** How far the letters start in and down from the sheet's top left: the ink round them. */
const LOGO_EDGE = 6;

/** The letters and the swashes under them, as masks in drawing px: six letters 14 x 19 units with 2-unit slits. */
function logoMasks() {
  const letters = new Grid(188, 54);
  const swashes = new Grid(188, 54);
  /** A box of units, set or cleared; `cut` names the corners rounded off by three mask px. */
  const box = (m, x, y, w, h, v = ON, cut = '') => {
    block(m, x * 2, y * 2, (x + w) * 2, (y + h) * 2, v);
    for (const corner of cut.split(' ').filter(Boolean)) {
      const left = corner.includes('l');
      const top = corner.includes('t');
      const cx = left ? x * 2 : (x + w) * 2 - 1;
      const cy = top ? y * 2 : (y + h) * 2 - 1;
      for (const [a, b] of [[0, 0], [1, 0], [0, 1]]) m.set(cx + a * (left ? 1 : -1), cy + b * (top ? 1 : -1), v ? null : ON);
    }
  };
  const at = (i) => i * 16;
  // P
  box(letters, at(0), 0, 14, 12, ON, 'tl tr br');
  box(letters, at(0), 11, 7, 8);
  box(letters, at(0) + 6, 5, 2, 2, null);
  // O, and the last O
  for (const x of [at(1), at(5)]) {
    box(letters, x, 0, 14, 19, ON, 'tl tr bl br');
    box(letters, x + 6, 5, 2, 10, null);
  }
  // N
  box(letters, at(2), 0, 14, 19, ON, 'tr');
  box(letters, at(2) + 6, 5, 2, 14, null);
  // C
  box(letters, at(3), 0, 14, 19, ON, 'tl tr bl br');
  box(letters, at(3) + 6, 5, 2, 10, null);
  box(letters, at(3) + 7, 7, 7, 4, null);
  // H
  box(letters, at(4), 0, 14, 19);
  box(letters, at(4) + 6, 0, 2, 7, null);
  box(letters, at(4) + 6, 11, 2, 8, null);
  // The two underlines, each hung from a letter's foot.
  for (const x of [at(2) + 8, at(4) + 8]) {
    box(letters, x, 19, 6, 4);
    box(swashes, x, 21, 22, 6, ON, 'bl br');
  }
  return [scaled(letters, UNIT / 2), scaled(swashes, UNIT / 2)];
}

/** The logo: cream letters on a red edge in ink, shaded along their lower edges, their underlines the hem of the poncho. */
function logo() {
  const g = grid('logo');
  const [letters, swashes] = logoMasks();
  const full = masked(letters.width, letters.height, (x, y) => letters.get(x, y) || swashes.get(x, y));
  const paint = (m, dx, dy, colour) => {
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (m.get(x, y)) g.set(x + dx, y + dy, colour);
  };
  const n = LOGO_EDGE;
  const wide = grown(full, n);
  // The ink reaches 8 px further down, round the red edge.
  paint(wide, 0, 0, ink);
  paint(wide, 0, 8, ink);
  paint(full, n, n + 8, red);
  paint(grown(full, 2), n - 2, n - 2, ink);
  paint(letters, n, n, cream);
  // The letters' lower edges, in shade; where a swash lies over one, the hem is painted over it.
  paint(masked(letters.width, letters.height, (x, y) => letters.get(x, y) && !letters.get(x, y + 4)), n, n, sand);
  const hem = (x, y) => {
    const below = y - 21 * UNIT;
    if (below < 4) return red;
    if (below < 14 && triangle(x, below - 4, 20, 10)) return cream;
    return below < 18 ? blue : blueDark;
  };
  for (let y = 0; y < swashes.height; y++) for (let x = 0; x < swashes.width; x++) if (swashes.get(x, y)) g.set(x + n, y + n, hem(x, y));
  return g;
}

/** Every part's frames, in drawing px, by the name of its sheet. */
export function drawUi() {
  const { bronze, silver, gold } = MEDAL_ART.shades;
  return {
    'band-top': [band('band-top')],
    'band-bottom': [band('band-bottom', { flip: true })],
    'band-bottom-plain': [band('band-bottom-plain', { flip: true, fringe: false })],
    logo: [logo()],
    life: [life(true), life(false)],
    medal: [medal(bronze), medal(silver), medal(gold)],
    clock: [clock()],
    row: [row('row', true), row('row', false)],
    'row-wide': [row('row-wide', true), row('row-wide', false)],
    weave: [weaveTile()],
    edge: [edgeTile('edge', cream, red)],
    'edge-quiet': [edgeTile('edge-quiet', quietCream, quietRed)],
  };
}

/** The sheets as PNG files, each drawing px 2 x 2 art px. */
export function renderUi(drawn = drawUi()) {
  return Object.fromEntries(
    Object.entries(drawn).map(([name, frames]) => {
      const strip = sheet(frames, UI_ART[name], UI_ART[name].columns);
      return [name, encodePng(strip.width, strip.height, strip.toRgba())];
    }),
  );
}
