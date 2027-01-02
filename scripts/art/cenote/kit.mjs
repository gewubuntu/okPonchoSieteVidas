// The tools World 5's art is drawn with (GDD-ART-06): a picture of game pixels, its palette, repeatable noise and a field that knows how far each pixel is from
// the nearest open one. Unlike the other worlds' ground, which is a sheet of tiles, a cave is drawn whole, one picture per level: water hollowed it out, so no
// tile of it repeats.
import { noise } from '../cells.mjs';

/**
 * World 5's palette, 24 colours (GDD-ART-03, GDD-ART-06): limestone from sunlit to shaded, the dark of the caves, which the heart of the rock turns to, light,
 * water from foam down to the deep, green, wood, green bronze, and the flesh of what lives without light.
 */
export const CENOTE_PALETTE = {
  bone: '#F3F0CC', lit: '#DDD3A0', stone: '#BAAD88', shade: '#8C8A76', deep: '#54665F',
  far: '#224A50', mid: '#183840', near: '#10282F', night: '#0B1F26',
  gold: '#F0BE5A',
  foam: '#E6FFFA', glint: '#7FE9DE', turquoise: '#34C3BD', teal: '#188592', blue: '#115E78', depth: '#0C3F5A',
  fern: '#A6C858', leaf: '#5C8C40', moss: '#2E5A3C',
  root: '#7A563A',
  bronze: '#5A9478', bronzeLit: '#9ACCAA',
  flesh: '#D98A96', wine: '#85485E',
};

/** '#RRGGBB' as a pixel of `Pix`, opaque or `alpha` (0 to 1) of it. */
export const px = (hex, alpha = 1) => {
  const n = parseInt(hex.slice(1), 16);
  return ((Math.round(alpha * 255) << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
};

/** Pixel `a` turned into `b` by `t`, 0 to 1, opaque. */
export const blend = (a, b, t) => {
  let out = 0xff000000;
  for (const at of [0, 8, 16]) out |= Math.round(((a >>> at) & 255) * (1 - t) + ((b >>> at) & 255) * t) << at;
  return out >>> 0;
};

/** The palette as pixels. */
export const P = Object.fromEntries(Object.entries(CENOTE_PALETTE).map(([name, hex]) => [name, px(hex)]));

/** A picture `w` by `h` game px, each pixel ABGR, 0 see-through. */
export class Pix {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint32Array(w * h);
  }

  get(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0;
  }

  set(x, y, colour) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = colour;
  }

  rect(x, y, w, h, colour) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, colour);
  }

  /** `colour` laid over the pixel at (x, y), `alpha` (0 to 1) of it: over a see-through one it stays as see-through as that leaves it. */
  over(x, y, colour, alpha = 1) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    const under = this.d[i], had = (under >>> 24) / 255;
    const a = alpha + had * (1 - alpha);
    this.d[i] = ((blend(under, colour, a === 0 ? 0 : alpha / a) & 0xffffff) | (Math.round(a * 255) << 24)) >>> 0;
  }

  /** Lays `from` over this with its top left at (x0, y0), see-through pixels as they are. */
  lay(from, x0, y0) {
    for (let y = 0; y < from.h; y++) {
      for (let x = 0; x < from.w; x++) {
        const c = from.d[y * from.w + x];
        if (c === 0) continue;
        const a = c >>> 24;
        if (a === 255) this.set(x0 + x, y0 + y, c);
        else if (x0 + x >= 0 && y0 + y >= 0 && x0 + x < this.w && y0 + y < this.h) this.set(x0 + x, y0 + y, blend(this.get(x0 + x, y0 + y), (c | 0xff000000) >>> 0, a / 255));
      }
    }
  }

  /** The pixels as RGBA bytes, each `scale` x `scale` of the picture's. */
  toRgba(scale = 1) {
    const out = new Uint32Array(this.w * this.h * scale * scale);
    for (let y = 0; y < this.h * scale; y++) for (let x = 0; x < this.w * scale; x++) out[y * this.w * scale + x] = this.d[Math.floor(y / scale) * this.w + Math.floor(x / scale)];
    return new Uint8Array(out.buffer);
  }
}

/** A number from 0 to 1 for two whole numbers, always the same. */
export const hash = (a, b) => noise(a, b);

/** Smooth noise, 0 to 1, a lump about every whole number. */
export function lumps(x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const ease = (t) => t * t * (3 - 2 * t);
  const u = ease(x - x0), v = ease(y - y0);
  return (hash(x0, y0) * (1 - u) + hash(x0 + 1, y0) * u) * (1 - v) + (hash(x0, y0 + 1) * (1 - u) + hash(x0 + 1, y0 + 1) * u) * v;
}

/** For every pixel, the way to the nearest one for which `seed` holds, as `dx` and `dy` (0, 0 on one), found in two sweeps. */
export function nearest(w, h, seed) {
  const FAR = 9999;
  const dx = new Int16Array(w * h).fill(FAR), dy = new Int16Array(w * h).fill(FAR);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (seed(x, y)) dx[y * w + x] = dy[y * w + x] = 0;
  const look = (x, y, i, ox, oy) => {
    const nx = x + ox, ny = y + oy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
    const n = ny * w + nx;
    if (dx[n] === FAR) return;
    const ax = dx[n] + ox, ay = dy[n] + oy;
    if (dx[i] === FAR || ax * ax + ay * ay < dx[i] * dx[i] + dy[i] * dy[i]) [dx[i], dy[i]] = [ax, ay];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) for (const [ox, oy] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) look(x, y, y * w + x, ox, oy);
    for (let x = w - 1; x >= 0; x--) look(x, y, y * w + x, 1, 0);
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) for (const [ox, oy] of [[1, 0], [0, 1], [-1, 1], [1, 1]]) look(x, y, y * w + x, ox, oy);
    for (let x = 0; x < w; x++) look(x, y, y * w + x, -1, 0);
  }
  return { dx, dy };
}
