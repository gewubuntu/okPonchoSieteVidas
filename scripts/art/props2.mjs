// Shared gameplay props PR 2 pixel-art generator (Option A: Artesanía Viva; approved 2026-12-09).
// GDD-ART-01, GDD-ART-05, GDD-ART-06, GDD-WLD-05, GDD-UI-01:
// 1 drawing px = 2 x 2 art px = 0.5 x 0.5 game px; closed #070509 outline, upper-left 3-shade cel shading, zero dither.
import { OUTLINE, sheet } from './enemies1/kit.mjs';
import { encodePng } from './png.mjs';
import { Grid, polygon } from './raster.mjs';

/** Unified Artesanía Viva palette for the 8 PR 2 gameplay prop sheets. */
const PAL = {
  // Outline & neutrals
  out: OUTLINE,
  cream: '#FFF4DC',
  parchment: '#E4CC9E',
  hollow: '#231A26',

  // Stone (Aztec monolith crusher)
  stoneLight: '#B8B4C2',
  stone: '#8B8799',
  stoneDark: '#595568',

  // Gold & brass
  goldLight: '#FFE678',
  gold: '#F9C23C',
  goldDark: '#B8761E',
  brassDark: '#8C5B1C',

  // Crimson (feria spring pad)
  redLight: '#F26B68',
  red: '#D23F42',
  redDark: '#8C2434',

  // Teal wood (moving platform)
  tealLight: '#64D4C8',
  teal: '#2AA198',
  tealDark: '#1A6968',

  // Iron & steel
  steelHighlight: '#B5C2CF',
  steel: '#93A0AE',
  steelDark: '#566070',
  ironLight: '#7A7D94',
  iron: '#4C4E63',
  ironDark: '#2B2C3B',

  // Agave thorns (Desierto spikes)
  agaveLight: '#7EC48E',
  agave: '#488F62',
  agaveDark: '#2A5940',

  // Desert earth & sandstone (Desierto spikes base & crumble)
  sandLight: '#F4D29C',
  sand: '#E8B87A',
  sandDark: '#C48A4E',
  earth: '#A0472F',
  earthDark: '#7A3326',
  terra: '#C45A38',

  // Sierra timber (Sierra spikes base)
  sTimberLight: '#A89480',
  sTimber: '#75614F',
  sTimberDark: '#43362F',

  // Cedar & pine (spring base & fragile crate)
  woodLight: '#D99A5B',
  wood: '#A86434',
  woodDark: '#6E3C1D',
  pineLight: '#E8C58E',
  pine: '#C49252',

  // Mahogany (door)
  mahoganyLight: '#B06240',
  mahogany: '#7C3E24',
  mahoganyDark: '#4D2314',
};

export const PROPS2_PALETTE = [...new Set(Object.values(PAL))];

export const SPIKE_WORLDS = ['desierto', 'mercado', 'sierra'];

/** Frame sizes in drawing pixels (2 x 2 art px each). */
export const FRAME_SIZES2 = {
  spike: { w: 32, h: 16 },
  spring: { w: 32, h: 32 },
  platform: { w: 32, h: 16 },
  crusher: { w: 32, h: 32 },
  door: { w: 32, h: 32 },
  key: { w: 24, h: 24 },
  fragile: { w: 32, h: 32 },
  crumble: { w: 32, h: 32 },
};

/** Frame look names in exact sheet order, matching `src/ui/propPose.ts`. */
export const LOOKS2 = {
  spike: ['desierto', 'mercado', 'sierra'],
  spring: ['spring0'],
  platform: ['left', 'mid', 'right'],
  crusher: ['single', 'top', 'mid', 'bottom'],
  door: ['top', 'mid', 'lock', 'bottom'],
  key: ['key0', 'key1', 'key2'],
  fragile: ['fragile0'],
  crumble: ['rest', 'flash'],
};

function fillRect(g, x0, y0, w, h, c) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) g.set(x, y, c);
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

function borderBox(g) {
  const { width: w, height: h } = g;
  for (let x = 0; x < w; x++) {
    g.set(x, 0, PAL.out);
    g.set(x, h - 1, PAL.out);
  }
  for (let y = 0; y < h; y++) {
    g.set(0, y, PAL.out);
    g.set(w - 1, y, PAL.out);
  }
}

function drawRivet(g, x, y, light = PAL.ironLight, base = PAL.iron, dark = PAL.ironDark) {
  g.set(x, y, light);
  g.set(x + 1, y, base);
  g.set(x, y + 1, base);
  g.set(x + 1, y + 1, dark);
}

/** GDD-WLD-05, GDD-ART-06: 3 world-adapted spikes inside 32 x 16 drawing px with closed #070509 outline. */
function drawSpike(world) {
  const g = new Grid(FRAME_SIZES2.spike.w, FRAME_SIZES2.spike.h);
  const centers = [6, 16, 26];

  if (world === 'desierto') {
    // 3 agave thorns tipped with ivory on a sandy earth base.
    for (const cx of centers) {
      const thorn = polygon([[cx, 2], [cx + 4, 12], [cx - 4, 12]]);
      for (let y = 2; y <= 11; y++) {
        for (let x = cx - 4; x <= cx + 4; x++) {
          if (!thorn(x + 0.5, y + 0.5)) continue;
          let c = PAL.agave;
          if (x < cx) c = PAL.agaveLight;
          else if (x > cx + 1) c = PAL.agaveDark;
          if (y <= 4) c = PAL.cream;
          g.set(x, y, c);
        }
      }
      g.set(cx, 2, PAL.cream);
      g.set(cx, 3, PAL.cream);
    }
    fillRectShaded(g, 1, 11, 30, 4, [PAL.sand, PAL.earth, PAL.earthDark]);
    for (let x = 2; x < 30; x += 4) {
      g.set(x, 12, PAL.sand);
      g.set(x + 2, 13, PAL.earthDark);
    }
  } else if (world === 'mercado') {
    // 3 wrought-iron fence spears with steel highlight tips and gold collar rings on an iron base.
    for (const cx of centers) {
      const spear = polygon([[cx, 2], [cx + 3, 9], [cx + 2, 12], [cx - 2, 12], [cx - 3, 9]]);
      for (let y = 2; y <= 11; y++) {
        for (let x = cx - 3; x <= cx + 3; x++) {
          if (!spear(x + 0.5, y + 0.5)) continue;
          let c = PAL.iron;
          if (x < cx) c = PAL.ironLight;
          else if (x > cx) c = PAL.ironDark;
          if (y <= 4) c = PAL.steelHighlight;
          g.set(x, y, c);
        }
      }
      g.set(cx, 2, PAL.steelHighlight);
      // Gold collar ring at base of spearhead
      g.set(cx - 2, 9, PAL.goldLight);
      g.set(cx - 1, 9, PAL.goldLight);
      g.set(cx, 9, PAL.gold);
      g.set(cx + 1, 9, PAL.gold);
      g.set(cx + 2, 9, PAL.brassDark);
    }
    fillRectShaded(g, 1, 11, 30, 4, [PAL.ironLight, PAL.iron, PAL.ironDark]);
    for (const rx of [3, 11, 20, 27]) g.set(rx, 12, PAL.gold);
  } else {
    // Sierra: 3 hammered mine-iron spikes riveted to a Sierra timber plate.
    for (const cx of centers) {
      const spike = polygon([[cx, 2], [cx + 4, 11], [cx - 4, 11]]);
      for (let y = 2; y <= 10; y++) {
        for (let x = cx - 4; x <= cx + 4; x++) {
          if (!spike(x + 0.5, y + 0.5)) continue;
          let c = PAL.steel;
          if (x < cx) c = PAL.steelHighlight;
          else if (x > cx + 1) c = PAL.steelDark;
          if (y <= 3) c = PAL.cream;
          g.set(x, y, c);
        }
      }
      g.set(cx, 2, PAL.cream);
    }
    fillRectShaded(g, 1, 11, 30, 4, [PAL.sTimberLight, PAL.sTimber, PAL.sTimberDark]);
    for (const rx of [2, 11, 20, 28]) drawRivet(g, rx, 12, PAL.steelHighlight, PAL.steel, PAL.steelDark);
  }

  // Close silhouette outline strictly inside 32 x 16, including bottom & side base edges.
  g.outline(PAL.out, 1);
  for (let x = 0; x < 32; x++) g.set(x, 15, PAL.out);
  for (let y = 11; y < 16; y++) {
    g.set(0, y, PAL.out);
    g.set(31, y, PAL.out);
  }
  return g;
}

/** GDD-WLD-05: crimson-and-cream feria bounce pad with coiled gold/brass spring and warm wood base. */
function drawSpring() {
  const g = new Grid(FRAME_SIZES2.spring.w, FRAME_SIZES2.spring.h);
  // Dark interior recess behind the coil
  fillRect(g, 1, 1, 30, 30, PAL.hollow);

  // Cream cushion top with crimson band and upward chevron
  fillRectShaded(g, 2, 1, 28, 4, [PAL.cream, PAL.cream, PAL.parchment]);
  fillRectShaded(g, 1, 5, 30, 5, [PAL.redLight, PAL.red, PAL.redDark]);
  // Upward chevron in center of crimson band
  for (let i = 0; i <= 3; i++) {
    g.set(15 - i, 6 + Math.floor(i / 2), PAL.cream);
    g.set(16 + i, 6 + Math.floor(i / 2), PAL.cream);
    g.set(15 - i, 7 + Math.floor(i / 2), PAL.goldLight);
    g.set(16 + i, 7 + Math.floor(i / 2), PAL.goldLight);
  }
  // Underside lip under pad
  fillRect(g, 1, 10, 30, 1, PAL.out);

  // Coiled gold/brass spring across dark recess (rows 11..22)
  const coils = [
    [6, 12, 25, 14],
    [25, 14, 6, 17],
    [6, 17, 25, 20],
    [25, 20, 8, 22],
  ];
  for (const [x0, y0, x1, y1] of coils) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let s = 0; s <= steps; s++) {
      const x = Math.round(x0 + ((x1 - x0) * s) / steps);
      const y = Math.round(y0 + ((y1 - y0) * s) / steps);
      g.set(x, y - 1, PAL.goldLight);
      g.set(x, y, PAL.gold);
      g.set(x, y + 1, PAL.brassDark);
    }
  }

  // Warm wood base with corner iron rivets
  fillRect(g, 1, 23, 30, 1, PAL.out);
  fillRectShaded(g, 1, 24, 30, 7, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  for (let x = 2; x < 30; x++) g.set(x, 27, PAL.woodDark);
  drawRivet(g, 3, 25);
  drawRivet(g, 27, 25);
  drawRivet(g, 3, 28);
  drawRivet(g, 27, 28);

  borderBox(g);
  return g;
}

/** GDD-WLD-05: carved teal painted wood beam with cream top lip, recessed panel, gold center accent, and brass end-caps. */
function drawPlatform(kind) {
  const g = new Grid(FRAME_SIZES2.platform.w, FRAME_SIZES2.platform.h);
  // Teal wood beam body
  fillRectShaded(g, 1, 1, 30, 14, [PAL.tealLight, PAL.teal, PAL.tealDark]);
  // Bright cream top lip so it reads as a standable one-way floor
  fillRect(g, 1, 1, 30, 2, PAL.cream);
  fillRect(g, 1, 3, 30, 1, PAL.tealLight);

  // Recessed carved panel
  const px0 = kind === 'left' ? 7 : 1;
  const px1 = kind === 'right' ? 25 : 31;
  fillRect(g, px0, 5, px1 - px0, 7, PAL.tealDark);
  fillRect(g, px0 + 1, 6, px1 - px0 - 2, 5, PAL.teal);
  fillRect(g, px0 + 1, 6, px1 - px0 - 2, 1, PAL.tealLight);

  // Gold center diamond accent
  const cx = 16;
  const cy = 8;
  for (let dy = -2; dy <= 2; dy++) {
    const span = 2 - Math.abs(dy);
    for (let dx = -span; dx <= span; dx++) {
      let c = PAL.gold;
      if (dx < 0 || dy < 0) c = PAL.goldLight;
      else if (dx > 0 || dy > 0) c = PAL.brassDark;
      g.set(cx + dx, cy + dy, c);
    }
  }

  // Brass end-caps on left / right frames
  if (kind === 'left') {
    fillRectShaded(g, 1, 1, 6, 14, [PAL.goldLight, PAL.gold, PAL.brassDark]);
    g.set(6, 1, PAL.out);
    for (let y = 1; y < 15; y++) g.set(6, y, PAL.brassDark);
    drawRivet(g, 2, 4, PAL.cream, PAL.goldLight, PAL.brassDark);
    drawRivet(g, 2, 10, PAL.cream, PAL.goldLight, PAL.brassDark);
  } else if (kind === 'right') {
    fillRectShaded(g, 25, 1, 6, 14, [PAL.goldLight, PAL.gold, PAL.brassDark]);
    for (let y = 1; y < 15; y++) g.set(25, y, PAL.brassDark);
    drawRivet(g, 28, 4, PAL.cream, PAL.goldLight, PAL.brassDark);
    drawRivet(g, 28, 10, PAL.cream, PAL.goldLight, PAL.brassDark);
  }

  borderBox(g);
  return g;
}

/** GDD-WLD-05: carved warm-grey Aztec monolith stone crusher with stepped-fret relief, gold center inlay, and iron bolts. */
function drawCrusher(kind) {
  const g = new Grid(FRAME_SIZES2.crusher.w, FRAME_SIZES2.crusher.h);
  // Base warm-grey carved stone block
  fillRectShaded(g, 1, 1, 30, 30, [PAL.stoneLight, PAL.stone, PAL.stoneDark]);
  // Inner bevel highlight/shadow
  fillRect(g, 2, 2, 28, 1, PAL.stoneLight);
  fillRect(g, 2, 2, 1, 28, PAL.stoneLight);
  fillRect(g, 2, 29, 28, 1, PAL.stoneDark);
  fillRect(g, 29, 2, 1, 28, PAL.stoneDark);

  // Stepped-fret recessed frame
  fillRect(g, 6, 6, 20, 20, PAL.stoneDark);
  fillRect(g, 7, 7, 18, 18, PAL.stone);
  // Corner notches of stepped-fret
  for (const [nx, ny] of [[7, 7], [23, 7], [7, 23], [23, 23]]) {
    fillRect(g, nx, ny, 2, 2, PAL.stoneDark);
  }
  fillRect(g, 9, 9, 14, 14, PAL.hollow);
  fillRectShaded(g, 10, 10, 12, 12, [PAL.stoneLight, PAL.stone, PAL.stoneDark]);

  // Gold center inlay (6 x 6 drawing px = 3 x 3 game px)
  fillRectShaded(g, 13, 13, 6, 6, [PAL.goldLight, PAL.gold, PAL.brassDark]);
  fillRect(g, 14, 14, 4, 4, PAL.gold);
  g.set(14, 14, PAL.goldLight);
  g.set(15, 14, PAL.goldLight);
  g.set(14, 15, PAL.goldLight);
  g.set(17, 17, PAL.brassDark);

  // Iron corner bolts per tile position
  const hasTop = kind === 'single' || kind === 'top';
  const hasBottom = kind === 'single' || kind === 'bottom';
  if (hasTop) {
    drawRivet(g, 3, 3);
    drawRivet(g, 27, 3);
  }
  if (hasBottom) {
    drawRivet(g, 3, 25);
    drawRivet(g, 27, 25);
  }
  // Dark iron bottom hazard rim on bottom frame (distinct from single & mid)
  if (kind === 'bottom') {
    fillRectShaded(g, 1, 28, 30, 3, [PAL.ironLight, PAL.iron, PAL.ironDark]);
    for (let x = 3; x < 29; x += 4) g.set(x, 29, PAL.steelHighlight);
  }

  borderBox(g);
  return g;
}

/** GDD-WLD-05: studded mahogany door planks with iron cross-straps and ornate gold keyhole plate. */
function drawDoor(kind) {
  const g = new Grid(FRAME_SIZES2.door.w, FRAME_SIZES2.door.h);
  // 4 vertical mahogany planks (each ~7 drawing px wide)
  const planks = [
    [1, 7],
    [8, 8],
    [16, 8],
    [24, 7],
  ];
  for (const [x0, w] of planks) {
    fillRectShaded(g, x0, 1, w, 30, [PAL.mahoganyLight, PAL.mahogany, PAL.mahoganyDark]);
    // Subtle wood grain streaks
    for (let y = 3; y < 29; y += 6) {
      g.set(x0 + 2, y, PAL.mahoganyLight);
      g.set(x0 + w - 2, y + 2, PAL.mahoganyDark);
    }
  }
  // Plank vertical seams
  for (const sx of [8, 16, 24]) {
    for (let y = 1; y < 31; y++) g.set(sx, y, PAL.hollow);
  }

  if (kind === 'top') {
    fillRect(g, 1, 5, 30, 1, PAL.out);
    fillRectShaded(g, 1, 6, 30, 5, [PAL.ironLight, PAL.iron, PAL.ironDark]);
    fillRect(g, 1, 11, 30, 1, PAL.out);
    for (const rx of [3, 11, 19, 27]) drawRivet(g, rx, 7, PAL.steelHighlight, PAL.ironLight, PAL.ironDark);
  } else if (kind === 'bottom') {
    fillRect(g, 1, 20, 30, 1, PAL.out);
    fillRectShaded(g, 1, 21, 30, 5, [PAL.ironLight, PAL.iron, PAL.ironDark]);
    fillRect(g, 1, 26, 30, 1, PAL.out);
    for (const rx of [3, 11, 19, 27]) drawRivet(g, rx, 22, PAL.steelHighlight, PAL.ironLight, PAL.ironDark);
  } else if (kind === 'lock') {
    // Ornate gold keyhole plate in the center
    fillRect(g, 9, 6, 14, 20, PAL.out);
    fillRectShaded(g, 10, 7, 12, 18, [PAL.goldLight, PAL.gold, PAL.brassDark]);
    fillRect(g, 11, 8, 10, 16, PAL.gold);
    // Corner studs on plate
    g.set(11, 8, PAL.cream);
    g.set(20, 8, PAL.goldLight);
    g.set(11, 23, PAL.goldLight);
    g.set(20, 23, PAL.brassDark);
    // Dark keyhole silhouette
    fillRect(g, 14, 11, 4, 4, PAL.hollow);
    fillRect(g, 15, 15, 2, 6, PAL.hollow);
    g.set(14, 20, PAL.hollow);
    g.set(17, 20, PAL.hollow);
  }

  borderBox(g);
  return g;
}

/** GDD-WLD-05, GDD-UI-01: antique Mexican skeleton key in gold inside 24 x 24 drawing px (outline strictly inside [1..22]). */
function drawKey(phase) {
  const g = new Grid(FRAME_SIZES2.key.w, FRAME_SIZES2.key.h);
  const dy = phase === 1 ? -1 : 0;

  // Ring bow (top circle, y = 4..10 + dy, x = 8..15)
  for (let y = 4; y <= 10; y++) {
    for (let x = 8; x <= 15; x++) {
      const dx = x - 11.5;
      const ddy = y - 7;
      const dist = Math.hypot(dx, ddy);
      if (dist > 3.6 || dist < 1.5) continue;
      let c = PAL.gold;
      if (dx < 0 || ddy < -1) c = PAL.goldLight;
      else if (dx > 1.2 || ddy > 1.2) c = PAL.goldDark;
      g.set(x, y + dy, c);
    }
  }
  // Collar below bow
  fillRect(g, 9, 11 + dy, 6, 1, PAL.goldLight);
  fillRect(g, 9, 12 + dy, 6, 1, PAL.goldDark);
  // Vertical shaft (x = 11..12, y = 13..20 + dy)
  for (let y = 13; y <= 20; y++) {
    g.set(11, y + dy, PAL.goldLight);
    g.set(12, y + dy, y === 20 ? PAL.goldDark : PAL.gold);
  }
  // Two teeth on right of shaft
  fillRect(g, 13, 16 + dy, 4, 1, PAL.goldLight);
  fillRect(g, 13, 17 + dy, 4, 1, PAL.goldDark);
  fillRect(g, 13, 19 + dy, 3, 1, PAL.goldLight);
  fillRect(g, 13, 20 + dy, 3, 1, PAL.goldDark);

  // Phase 2 adds a bright cream glint on the upper-left bow
  if (phase === 2) {
    g.set(9, 5 + dy, PAL.cream);
    g.set(10, 5 + dy, PAL.cream);
    g.set(9, 6 + dy, PAL.cream);
  }

  g.outline(PAL.out, 1);
  return g;
}

/** GDD-WLD-05: weathered cedar crate slats with pale pine diagonal cross-brace, claw-break cracks, and 4 corner nails. */
function drawFragile() {
  const g = new Grid(FRAME_SIZES2.fragile.w, FRAME_SIZES2.fragile.h);
  // Horizontal cedar slats
  for (const y0 of [1, 9, 17, 25]) {
    const h = y0 === 25 ? 6 : 8;
    fillRectShaded(g, 1, y0, 30, h, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  }
  // Horizontal plank seams
  for (const sy of [8, 16, 24]) {
    fillRect(g, 1, sy, 30, 1, PAL.hollow);
  }

  // Pale pine diagonal cross-brace
  for (let t = 4; t <= 27; t++) {
    const y = t;
    const x = t;
    g.set(x - 1, y, PAL.pineLight);
    g.set(x, y, PAL.pineLight);
    g.set(x + 1, y, PAL.pine);
    g.set(x + 2, y, PAL.woodDark);
  }

  // Outer cedar crate frame border (inside the #070509 outline)
  fillRectShaded(g, 1, 1, 30, 3, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  fillRectShaded(g, 1, 28, 30, 3, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  fillRectShaded(g, 1, 4, 3, 24, [PAL.woodLight, PAL.wood, PAL.woodDark]);
  fillRectShaded(g, 28, 4, 3, 24, [PAL.woodLight, PAL.wood, PAL.woodDark]);

  // Jagged dark #231A26 claw-break cracks across the slats
  const crack1 = [
    [18, 4], [17, 5], [16, 6], [16, 7], [15, 8], [14, 9], [15, 10],
    [14, 11], [13, 12], [12, 13], [13, 14], [12, 15], [11, 16],
  ];
  const crack2 = [
    [22, 12], [21, 13], [20, 14], [21, 15], [20, 16], [19, 17],
    [18, 18], [18, 19], [17, 20], [16, 21], [17, 22], [16, 23],
  ];
  for (const [cx, cy] of [...crack1, ...crack2]) {
    g.set(cx, cy, PAL.hollow);
    g.set(cx + 1, cy, PAL.woodDark);
  }

  // 4 iron corner nails
  drawRivet(g, 2, 2);
  drawRivet(g, 28, 2);
  drawRivet(g, 2, 28);
  drawRivet(g, 28, 28);

  borderBox(g);
  return g;
}

/** GDD-WLD-05: sun-baked desert sandstone/adobe crumbling brick (rest & pale warning flash). */
function drawCrumble(kind) {
  const g = new Grid(FRAME_SIZES2.crumble.w, FRAME_SIZES2.crumble.h);
  const flash = kind === 'flash';
  const ramp = flash ? [PAL.cream, PAL.sandLight, PAL.parchment] : [PAL.sandLight, PAL.sand, PAL.sandDark];
  const seam = flash ? PAL.terra : PAL.earthDark;
  const crack = flash ? PAL.terra : PAL.hollow;

  // Two staggered courses of adobe bricks
  fillRectShaded(g, 1, 1, 15, 15, ramp);
  fillRectShaded(g, 16, 1, 15, 15, ramp);
  fillRectShaded(g, 1, 16, 9, 15, ramp);
  fillRectShaded(g, 10, 16, 14, 15, ramp);
  fillRectShaded(g, 24, 16, 7, 15, ramp);

  // Mortar seams
  fillRect(g, 1, 15, 30, 1, seam);
  fillRect(g, 15, 1, 1, 15, seam);
  fillRect(g, 9, 16, 1, 15, seam);
  fillRect(g, 23, 16, 1, 15, seam);

  // Jagged fault crack running down the block
  const fault = [
    [10, 2], [11, 3], [11, 4], [12, 5], [13, 6], [12, 7], [13, 8], [14, 9],
    [15, 10], [16, 11], [15, 12], [16, 13], [17, 14], [16, 15], [15, 16],
    [14, 17], [15, 18], [16, 19], [16, 20], [15, 21], [14, 22], [15, 23],
    [14, 24], [13, 25], [14, 26], [13, 27], [12, 28], [12, 29],
  ];
  for (const [fx, fy] of fault) {
    g.set(fx, fy, crack);
    if (!flash) g.set(fx + 1, fy, PAL.sandDark);
  }
  // Branch crack
  for (const [fx, fy] of [[16, 11], [17, 11], [18, 12], [19, 12], [20, 13], [21, 13]]) {
    g.set(fx, fy, crack);
  }

  borderBox(g);
  return g;
}

/** Build all 8 PR 2 prop sheets as `{ look, grid }[]` in exact sheet order. */
export function drawProps2() {
  return {
    spike: SPIKE_WORLDS.map((w) => ({ look: w, grid: drawSpike(w) })),
    spring: [{ look: 'spring0', grid: drawSpring() }],
    platform: LOOKS2.platform.map((k) => ({ look: k, grid: drawPlatform(k) })),
    crusher: LOOKS2.crusher.map((k) => ({ look: k, grid: drawCrusher(k) })),
    door: LOOKS2.door.map((k) => ({ look: k, grid: drawDoor(k) })),
    key: [0, 1, 2].map((p) => ({ look: `key${p}`, grid: drawKey(p) })),
    fragile: [{ look: 'fragile0', grid: drawFragile() }],
    crumble: LOOKS2.crumble.map((k) => ({ look: k, grid: drawCrumble(k) })),
  };
}

/** Render all 8 PR 2 prop sheets as single-row horizontal PNG buffers (2 x 2 art px per drawing px). */
export function renderSheets2(drawn = drawProps2()) {
  const out = {};
  for (const name of Object.keys(FRAME_SIZES2)) {
    const frames = drawn[name];
    const strip = sheet(frames.map((f) => f.grid), FRAME_SIZES2[name], frames.length);
    out[name] = encodePng(strip.width, strip.height, strip.toRgba());
  }
  return out;
}
