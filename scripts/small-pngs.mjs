// GDD-TEC-03: a build's PNGs with a palette in place of 4 bytes a pixel, the same pixels in about a third of the bytes. The art scripts
// write 8-bit RGBA (`scripts/art/png.mjs`) and the art tests read it back, so the files in the repository stay as they are and only the
// build's copies shrink. No sprite sheet has more than 256 colours; a file this cannot make smaller is left alone.
import { deflateSync, inflateSync } from 'node:zlib';
import { chunk, SIGNATURE } from './art/png.mjs';

/** The chunks of a PNG file, in order. */
function chunks(png) {
  const out = [];
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    out.push({ type: png.toString('ascii', at + 4, at + 8), data: png.subarray(at + 8, at + 8 + length) });
    at += 12 + length;
  }
  return out;
}

/** `png` (a Buffer) with a palette, or `png` itself: not the 8-bit unfiltered RGBA of the art scripts, more than 256 colours, or no smaller. */
export function smallPng(png) {
  const parts = chunks(png);
  const header = parts[0].data;
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  if (header[8] !== 8 || header[9] !== 6 || header[12] !== 0) return png;
  const raw = inflateSync(Buffer.concat(parts.filter((p) => p.type === 'IDAT').map((p) => p.data)));
  const from = width * 4 + 1;
  const colours = new Map();
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    if (raw[y * from] !== 0) return png;
    for (let x = 0; x < width; x++) {
      const rgba = raw.readUInt32BE(y * from + 1 + x * 4);
      let index = colours.get(rgba);
      if (index === undefined) {
        if (colours.size === 256) return png;
        colours.set(rgba, (index = colours.size));
      }
      pixels[y * width + x] = index;
    }
  }
  const depth = [1, 2, 4, 8].find((bits) => colours.size <= 2 ** bits);
  const row = Math.ceil((width * depth) / 8) + 1;
  const packed = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) packed[y * row + 1 + ((x * depth) >> 3)] |= pixels[y * width + x] << (8 - depth - ((x * depth) & 7));
  const ihdr = Buffer.from(header);
  ihdr[8] = depth;
  ihdr[9] = 3; // colour type: palette
  const list = [...colours.keys()];
  const plte = Buffer.from(list.flatMap((c) => [c >>> 24, (c >>> 16) & 255, (c >>> 8) & 255]));
  const trns = Buffer.from(list.map((c) => c & 255));
  const idat = deflateSync(packed, { level: 9, memLevel: 9 });
  const small = Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('tRNS', trns), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
  return small.length < png.length ? small : png;
}

const INLINE = /data:image\/png;base64,([A-Za-z0-9+/=]+)/g;

/** `code` with the PNGs inside it, as data URLs, shrunk. */
export const smallInline = (code) => code.replace(INLINE, (_, data) => `data:image/png;base64,${smallPng(Buffer.from(data, 'base64')).toString('base64')}`);

/** The Vite plugin: every PNG a build writes, as a file or inside a script, shrunk. */
export const smallPngs = () => ({
  name: 'small-pngs',
  apply: 'build',
  renderChunk: (code) => (code.includes('data:image/png') ? { code: smallInline(code), map: null } : null),
  generateBundle(_options, bundle) {
    for (const file of Object.values(bundle)) if (file.type === 'asset' && file.fileName.endsWith('.png')) file.source = smallPng(Buffer.from(file.source));
  },
});
