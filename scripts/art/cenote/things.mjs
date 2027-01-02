// The crusts of World 5 (GDD-WLD-25, GDD-ART-06), each a strip the game cuts to a crust's size: the level one a dive goes through, and the upright one. Paler than the rock,
// cracked all through and ragged where it ends, so that it is seen to be thin before it is known to break.
import { P, Pix, hash, lumps } from './kit.mjs';

/** The longest crust there is room for, px: 6 tiles across, and 2 by 8 upright. */
export const LAJA = { w: 96, h: 18 };
export const MURO = { w: 32, h: 128 };

/** A crack from (x, y) on, a pixel a step down (or across with `flat`), wandering; a lit lip at its right. */
function crack(c, x, y, long, flat, seed) {
  let at = flat ? y : x;
  for (let k = 0; k < long; k++) {
    const turn = hash(Math.floor(k / 2), seed);
    at += turn > 0.66 ? 1 : turn < 0.33 ? -1 : 0;
    const [px, py] = flat ? [x + k, at] : [at, y + k];
    if (!c.get(px, py)) continue;
    c.set(px, py, P.far);
    if (flat ? c.get(px, py + 1) : c.get(px + 1, py)) c.set(flat ? px : px + 1, flat ? py + 1 : py, P.bone);
    if (k === Math.round(long * 0.45) && long > 9) crackArm(c, px, py, flat, seed);
  }
}
const crackArm = (c, x, y, flat, seed) => { for (let k = 1; k < 5; k++) { const s = hash(seed, 3) > 0.5 ? 1 : -1; const [px, py] = flat ? [x + Math.round(k / 2), y + s * k] : [x + s * k, y + Math.round(k / 2)]; if (c.get(px, py)) c.set(px, py, P.deep); } };

/** Pale stone: lit most, mottled, its beds thin. */
const pale = (x, y, seed) => { const v = lumps(x / 7, y / 2.6 + seed) + 0.35 * (hash(x, y + seed) - 0.5); return v > 0.76 ? P.bone : v > 0.24 ? P.lit : P.stone; };

export function drawLaja() {
  const c = new Pix(LAJA.w, LAJA.h);
  for (let x = 0; x < LAJA.w; x++) {
    // Its foot is broken off, deeper here than there.
    const foot = 11 + Math.round(4.5 * lumps(x / 4, 5) + 1.6 * hash(Math.floor(x / 2), 9));
    for (let y = 0; y <= foot; y++) c.set(x, y, y === 0 ? P.bone : y > foot - 2 ? P.shade : y > foot - 4 ? P.stone : pale(x, y, 3));
  }
  for (let i = 0; i < 12; i++) crack(c, 4 + i * 8 + Math.round(3 * hash(i, 41)), 0, 16, false, 60 + i);
  return c;
}

export function drawMuro() {
  const c = new Pix(MURO.w, MURO.h);
  for (let y = 0; y < MURO.h; y++) {
    const left = Math.round(2.4 * lumps(y / 4, 15)), right = Math.round(2.4 * lumps(y / 5, 25));
    for (let x = left; x < MURO.w - right; x++) c.set(x, y, x < left + 2 ? P.bone : x > MURO.w - right - 3 ? P.shade : x > MURO.w - right - 7 ? P.stone : pale(x, y, 33));
  }
  for (let i = 0; i < 11; i++) crack(c, 0, 6 + i * 12 + Math.round(4 * hash(i, 42)), 32, true, 80 + i);
  return c;
}
