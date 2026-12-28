// Writes the world map's bosses (GDD-UI-07), map-0.png to map-2.png in assets/sprites/boss/: one frame cut out of each boss's sheet, so that
// the map loads three small pictures and not the three whole sheets, 50 MB of a phone's memory (GDD-TEC-03). The PNGs are committed; run
// this after changing one of those sheets (scripts/art/map-bosses.test.mjs checks they match).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { encodePng } from './png.mjs';

const file = (name) => fileURLToPath(new URL(`../../assets/sprites/boss/${name}.png`, import.meta.url));

/** Each world's boss: its sheet, the frame the map shows (`MAP_BOSS_FRAMES`, `src/ui/mapArt.ts`) and a frame's size in art px. */
export const MAP_BOSSES = [
  { sheet: 'don-zopilote', frame: 8, w: 300, h: 248 },
  { sheet: 'la-estrella', frame: 0, w: 288, h: 288 },
  { sheet: 'la-catorce', frame: 56, w: 288, h: 144 },
];

/** Frame `frame` of an art script's sheet (8-bit RGBA, unfiltered, one IDAT), as a PNG of its own. */
function cut(png, { frame, w, h }) {
  const width = png.readUInt32BE(16);
  const at = png.indexOf('IDAT');
  const raw = inflateSync(png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4)));
  const [left, top] = [(frame % (width / w)) * w, Math.floor(frame / (width / w)) * h];
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) raw.copy(rgba, y * w * 4, (top + y) * (width * 4 + 1) + 1 + left * 4, (top + y) * (width * 4 + 1) + 1 + (left + w) * 4);
  return encodePng(w, h, rgba);
}

/** The PNG bytes of each picture, World 1's first. */
export const buildMapBosses = () => MAP_BOSSES.map((boss) => cut(readFileSync(file(boss.sheet)), boss));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildMapBosses().forEach((bytes, i) => {
    writeFileSync(file(`map-${i}`), bytes);
    console.log(`wrote ${file(`map-${i}`)} (${bytes.length} bytes)`);
  });
}
