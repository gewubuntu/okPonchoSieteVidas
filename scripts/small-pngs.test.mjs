// GDD-TEC-03: a build's shrunk PNGs show the very pixels of the files they stand for.
import { globSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { encodePng } from './art/png.mjs';
import { smallInline, smallPng } from './small-pngs.mjs';

const SPRITES = globSync('assets/sprites/**/*.png').map((file) => [file, readFileSync(file)]);

/** A PNG's RGBA pixels, unfiltered 8-bit RGBA or a palette of 1 to 8 bits: the two kinds a build ships. */
function pixels(png) {
  const parts = {};
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) parts[png.toString('ascii', at + 4, at + 8)] = png.subarray(at + 8, at + 8 + png.readUInt32BE(at));
  const [width, height, depth, type] = [parts.IHDR.readUInt32BE(0), parts.IHDR.readUInt32BE(4), parts.IHDR[8], parts.IHDR[9]];
  const raw = inflateSync(parts.IDAT);
  const row = Math.ceil((width * depth * (type === 3 ? 1 : 4)) / 8) + 1;
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    expect(raw[y * row]).toBe(0);
    if (type === 6) raw.copy(out, y * width * 4, y * row + 1, (y + 1) * row);
    else
      for (let x = 0; x < width; x++) {
        const c = (raw[y * row + 1 + ((x * depth) >> 3)] >> (8 - depth - ((x * depth) & 7))) & (2 ** depth - 1);
        out.set([parts.PLTE[c * 3], parts.PLTE[c * 3 + 1], parts.PLTE[c * 3 + 2], parts.tRNS[c]], (y * width + x) * 4);
      }
  }
  return { width, height, out };
}

describe('GDD-TEC-03 small PNGs', () => {
  it('GDD-TEC-03 every sprite sheet keeps its pixels, and together the sheets take under 40% of the bytes, World 5\'s pictures, drawn in whole game px and so small already, under two thirds', () => {
    const [sheets, pictures] = [{ before: 0, after: 0 }, { before: 0, after: 0 }];
    for (const [file, png] of SPRITES) {
      const small = smallPng(png);
      const [a, b] = [pixels(png), pixels(small)];
      expect([b.width, b.height, b.out.equals(a.out)], file).toEqual([a.width, a.height, true]);
      const sum = /[\\/]cenote[\\/]/.test(file) ? pictures : sheets;
      sum.before += png.length;
      sum.after += small.length;
    }
    expect(SPRITES.length).toBeGreaterThan(100);
    expect(sheets.after / sheets.before).toBeLessThan(0.4);
    expect(pictures.after / pictures.before).toBeLessThan(2 / 3);
  });

  it('GDD-TEC-03 a picture of more than 256 colours is left as it is', () => {
    const colours = (n) => encodePng(n, 1, Uint8Array.from({ length: n * 4 }, (_, i) => (i % 4 === 3 ? 255 : i % 4 === 0 ? (i >> 2) & 255 : i % 4 === 1 ? i >> 10 : 0)));
    const many = colours(257);
    expect(smallPng(many)).toBe(many);
    expect(pixels(smallPng(colours(256))).out.equals(pixels(colours(256)).out)).toBe(true);
  });

  it('GDD-TEC-03 a PNG inside a script is shrunk in its place', () => {
    const [, png] = SPRITES.find(([file]) => file.endsWith('ui/logo.png'));
    const url = (bytes) => `data:image/png;base64,${bytes.toString('base64')}`;
    expect(smallInline(`a="${url(png)}",b=1`)).toBe(`a="${url(smallPng(png))}",b=1`);
  });
});
