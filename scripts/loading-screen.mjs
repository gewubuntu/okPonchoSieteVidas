// GDD-UI-02, "Loading": puts the loading screen's few drawings into the page itself, so it is there before anything else is asked for.
// index.html names each as `{{name}}`: a UI sheet of assets/sprites/ui/, or `subtitle`, "Siete Vidas" as the title draws it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UI_LOOK } from '../src/config/tuning.ts';
import { textLayers } from '../src/ui/pixelFont.ts';
import { encodePng } from './art/png.mjs';
import { smallPng } from './small-pngs.mjs';

/** "Siete Vidas" in the look of the title's (`PlayScene.ts`), one pixel to a drawing px; its size and the pad left of and above its glyphs. */
export function drawSubtitle() {
  const { width, height, pad, layers } = textLayers(['Siete Vidas'], { size: 2, color: UI_LOOK.gold, shadow: UI_LOOK.crimson });
  const rgba = new Uint8Array(width * height * 4);
  for (const { color, rects } of layers) {
    const paint = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    for (const r of rects) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) rgba.set([...paint, 255], ((pad.top + y) * width + pad.left + x) * 4);
  }
  return { width, height, pad, png: encodePng(width, height, rgba) };
}

const drawing = (name) => (name === 'subtitle' ? drawSubtitle().png : readFileSync(fileURLToPath(new URL(`../assets/sprites/ui/${name}.png`, import.meta.url))));

/** `html` with each `{{name}}` as a data URL. */
export const withDrawings = (html) => html.replace(/\{\{([a-z-]+)\}\}/g, (_, name) => `data:image/png;base64,${smallPng(drawing(name)).toString('base64')}`);

/** The Vite plugin. */
export const loadingScreen = () => ({ name: 'loading-screen', transformIndexHtml: { order: 'pre', handler: withDrawings } });
