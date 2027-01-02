// What stands still behind a level of World 5, one picture of it (GDD-ART-06): the dark right behind its rock, the light that falls in, the water with what lies drowned in
// it and the salt under the water. See-through where the cave's strips or the open sky show.
import { drawBack } from './cueva.mjs';
import { P, blend, lumps } from './kit.mjs';

const TILE = 16;
/** The steps light fades in, and how many px down it takes to go (`SHADE.beamRows` in `src/ui/cenoteLook.ts`). */
const BEAM = { steps: 6, px: 26 * TILE };
/** The water's tones, from the surface down, with the depth each begins at, px, and how much of what is behind it each hides. */
export const TONES = [[0, P.glint, 0.8], [3, P.turquoise, 0.74], [26, blend(P.turquoise, P.teal, 0.5), 0.76], [58, P.teal, 0.78], [104, blend(P.teal, P.blue, 0.55), 0.8], [160, P.blue, 0.82], [230, P.depth, 0.86]];

/** Which of the water's tones is at (x, down): bands whose borders wave and meet in a checker. */
export const toneAt = (x, y, down) => {
  const wave = 3 * Math.sin((x * Math.PI) / 24 + down / 40) + 2 * Math.sin((x * Math.PI) / 10 + 1);
  let n = 0;
  TONES.forEach(([from], i) => { if (down + (i > 1 ? wave : 0) >= from + (i > 1 && (x + y) % 2 === 0 ? 5 : 0)) n = i; });
  return TONES[n];
};

/** How dark the salt is at (x, y), `down` px under its top. */
export const saltAt = (x, y, down) => {
  const d = down + 4 * (lumps(x / 14, 9) - 0.5) + ((x + y) % 2 === 0 ? 3 : 0);
  return d < 24 ? 0.3 : d < 64 ? 0.42 : 0.55;
};

export function drawScene(facts, { seed = 0, still = true, drowned = null } = {}) {
  const c = drawBack(facts, seed);
  const each = (draw) => {
    for (let ty = 0; ty < facts.rows; ty++) for (let tx = 0; tx < facts.cols; tx++) {
      if (facts.solid(tx, ty)) continue;
      const light = facts.lightAt(tx, ty);
      for (let y = ty * TILE; y < (ty + 1) * TILE; y++) for (let x = tx * TILE; x < (tx + 1) * TILE; x++) draw(x, y, tx, ty, light);
    }
  };
  // Light down a shaft: pale gold, in steps, its edges a checker where no rock bounds it.
  const beams = new Map();
  const spanOf = (tx, ty) => {
    const key = ty * facts.cols + tx;
    if (!beams.has(key)) {
      let a = tx, b = tx;
      while (facts.lightAt(a - 1, ty)?.kind === 'beam') a--;
      while (facts.lightAt(b + 1, ty)?.kind === 'beam') b++;
      for (let k = a; k <= b; k++) beams.set(ty * facts.cols + k, [facts.solid(a - 1, ty) ? -Infinity : a * TILE, facts.solid(b + 1, ty) ? Infinity : (b + 1) * TILE - 1]);
    }
    return beams.get(key);
  };
  const beamAt = (x, y, tx, ty, light) => {
    const [x0, x1] = spanOf(tx, ty);
    const edge = Math.min(x - x0, x1 - x);
    const fallen = y - (ty - Math.round(light.shade * 26)) * TILE;
    const k = Math.max(0, Math.ceil(BEAM.steps * (1 - fallen / BEAM.px) + ((x + y) % 2 === 0 ? 0.06 : -0.06)) / BEAM.steps);
    return { edge, k };
  };
  each((x, y, tx, ty, light) => {
    if (light?.kind !== 'beam') return;
    const { edge, k } = beamAt(x, y, tx, ty, light);
    if (edge < 2 && (x + y) % 2 === 0) return;
    const alpha = (0.1 + 0.34 * k) * (edge < 5 ? 0.55 : edge > 14 ? 1.35 : 1);
    c.over(x, y, blend(P.glint, P.bone, Math.round(3 * (0.3 + 0.7 * k)) / 3), Math.round(alpha * 20) / 20);
  });
  if (!still) return c;
  const water = (x, y, tx, ty, light, tall) => {
    const surface = facts.surfaceAt(tx, ty);
    if (surface === null) return;
    const down = y - surface;
    const [, tone, alpha] = toneAt(x, y, down);
    c.over(x, y, tone, alpha * tall);
    if (light?.kind === 'beam') { const { edge } = beamAt(x, y, tx, ty, light); if (edge >= 2 || (x + y) % 2) c.over(x, y, P.glint, Math.max(0.1, Math.round(20 * (0.3 - down / 700)) / 20)); }
  };
  each((x, y, tx, ty, light) => water(x, y, tx, ty, light, 1));
  each((x, y, tx, ty) => {
    const s = facts.saltAt(tx, ty);
    if (s !== null) c.over(x, y, P.night, saltAt(x, y, y - s));
  });
  if (drowned) drowned(c);
  // Its see-through pixels in steps nobody sees, 5 in each of their four bytes, which keep the picture under the 256 colours a small file holds (`scripts/small-pngs.mjs`).
  const step = (v, at) => Math.round(((v >>> at) & 255) / 5) * 5 << at;
  c.d.forEach((v, i) => { if (v !== 0 && v >>> 24 !== 255) c.d[i] = (step(v, 0) | step(v, 8) | step(v, 16) | step(v, 24)) >>> 0; });
  return c;
}
