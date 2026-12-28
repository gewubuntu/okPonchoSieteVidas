// GDD-ART-07: the blocky pixel font and how a text in it is drawn: its glyphs, widths, wrapping and the rectangles of its layers. Pure
// data and logic, no Phaser; `PixelText.ts` draws them. A font px is 1 game px at size 1 and 2 at size 2.
// With its extension: scripts/loading-screen.mjs reads this file as Vite's config loads, where Node resolves it.
import { UI_LOOK } from '../config/tuning.ts';

/** A character: its rows of ink ('#') and space, and the row its first one sits on. Row 0 is the top of a capital, 8 rows tall. */
export interface Glyph {
  readonly top: number;
  readonly rows: readonly string[];
}

const g = (rows: string, top = 0): Glyph => ({ top, rows: rows.split('/') });

export const GLYPHS: Readonly<Record<string, Glyph>> = {
  'A': g('.####./######/##..##/##..##/######/######/##..##/##..##'),
  'B': g('#####./######/##..##/#####./#####./##..##/######/#####.'),
  'C': g('.#####/######/##..../##..../##..../##..../######/.#####'),
  'D': g('#####./######/##..##/##..##/##..##/##..##/######/#####.'),
  'E': g('######/######/##..../#####./#####./##..../######/######'),
  'F': g('######/######/##..../#####./#####./##..../##..../##....'),
  'G': g('.#####/######/##..../##.###/##.###/##..##/######/.####.'),
  'H': g('##..##/##..##/##..##/######/######/##..##/##..##/##..##'),
  'I': g('##/##/##/##/##/##/##/##'),
  'J': g('....##/....##/....##/....##/....##/##..##/######/.####.'),
  'K': g('##..##/##.###/#####./####../####../#####./##.###/##..##'),
  'L': g('##..../##..../##..../##..../##..../##..../######/######'),
  'M': g('##...##/###.###/#######/#######/##.#.##/##...##/##...##/##...##'),
  'N': g('##..##/###.##/######/######/##.###/##..##/##..##/##..##'),
  'O': g('.####./######/##..##/##..##/##..##/##..##/######/.####.'),
  'P': g('#####./######/##..##/##..##/######/#####./##..../##....'),
  'Q': g('.####./######/##..##/##..##/##..##/##.###/######/.#####'),
  'R': g('#####./######/##..##/##..##/#####./#####./##.###/##..##'),
  'S': g('.#####/######/##..../#####./.#####/....##/######/#####.'),
  'T': g('######/######/..##../..##../..##../..##../..##../..##..'),
  'U': g('##..##/##..##/##..##/##..##/##..##/##..##/######/.####.'),
  'V': g('##..##/##..##/##..##/##..##/##..##/######/.####./..##..'),
  'W': g('##...##/##...##/##...##/##.#.##/##.#.##/#######/###.###/##...##'),
  'X': g('##..##/##..##/.####./..##../..##../.####./##..##/##..##'),
  'Y': g('##..##/##..##/##..##/######/.####./..##../..##../..##..'),
  'Z': g('######/######/...##./..##../.##.../##..../######/######'),
  'a': g('.###./...##/.####/##.##/#####/.####', 2),
  'b': g('##.../##.../####./#####/##.##/##.##/#####/####.'),
  'c': g('.####/#####/##.../##.../#####/.####', 2),
  'd': g('...##/...##/.####/#####/##.##/##.##/#####/.####'),
  'e': g('.###./##.##/#####/##.../#####/.####', 2),
  'f': g('.###/####/##../####/####/##../##../##..'),
  'g': g('.####/#####/##.##/##.##/#####/.####/...##/####.', 2),
  'h': g('##.../##.../####./#####/##.##/##.##/##.##/##.##'),
  'i': g('##/##/../##/##/##/##/##'),
  'j': g('.##/.##/.../.##/.##/.##/.##/.##/###/##.'),
  'k': g('##.../##.../##.##/#####/####./####./#####/##.##'),
  'l': g('##/##/##/##/##/##/##/##'),
  'm': g('#######./########/##.##.##/##.##.##/##.##.##/##.##.##', 2),
  'n': g('####./#####/##.##/##.##/##.##/##.##', 2),
  'o': g('.###./#####/##.##/##.##/#####/.###.', 2),
  'p': g('####./#####/##.##/##.##/#####/####./##.../##...', 2),
  'q': g('.####/#####/##.##/##.##/#####/.####/...##/...##', 2),
  'r': g('##.#/####/###./##../##../##..', 2),
  's': g('.####/##.../####./.####/...##/####.', 2),
  't': g('.##./.##./####/####/.##./.##./.###/..##'),
  'u': g('##.##/##.##/##.##/##.##/#####/.####', 2),
  'v': g('##.##/##.##/##.##/##.##/.###./..#..', 2),
  'w': g('##.##.##/##.##.##/##.##.##/##.##.##/########/.######.', 2),
  'x': g('##.##/#####/.###./.###./#####/##.##', 2),
  'y': g('##.##/##.##/##.##/##.##/#####/.####/...##/####.', 2),
  'z': g('#####/#####/..##./.##../#####/#####', 2),
  '0': g('.####./######/##..##/##..##/##..##/##..##/######/.####.'),
  '1': g('..##/.###/####/..##/..##/..##/..##/..##'),
  '2': g('#####./######/....##/..####/.####./##..../######/######'),
  '3': g('#####./######/....##/.####./.####./....##/######/#####.'),
  '4': g('...###/..####/.##.##/##..##/######/######/....##/....##'),
  '5': g('######/######/##..../#####./######/....##/######/#####.'),
  '6': g('.#####/#####./##..../#####./######/##..##/######/.####.'),
  '7': g('######/######/....##/...##./..##../..##../..##../..##..'),
  '8': g('.####./######/##..##/.####./.####./##..##/######/.####.'),
  '9': g('.####./######/##..##/######/.#####/....##/.#####/#####.'),
  '.': g('##/##', 6),
  ',': g('##/##/#.', 6),
  '!': g('##/##/##/##/##/../##/##'),
  ':': g('##/##/../##/##', 3),
  '/': g('....#/...##/...#./..##./..#../.##../.#.../##...'),
  "'": g('##/##/#.'),
  '-': g('####/####', 3),
  '?': g('####./#####/...##/..##./.##../...../.##../.##..'),
  ' ': g('...'),
  'á': g('..##./.##../...../.###./...##/.####/##.##/#####/.####', -1),
  'é': g('..##./.##../...../.###./##.##/#####/##.../#####/.####', -1),
  'ó': g('..##./.##../...../.###./#####/##.##/##.##/#####/.###.', -1),
  'ú': g('..##./.##../...../##.##/##.##/##.##/##.##/#####/.####', -1),
  'ñ': g('.#.#./#.#../...../####./#####/##.##/##.##/##.##/##.##', -1),
  'ü': g('##.##/...../...../##.##/##.##/##.##/##.##/#####/.####', -1),
  'ö': g('##.##/...../...../.###./#####/##.##/##.##/#####/.###.', -1),
  'ä': g('##.##/...../...../.###./...##/.####/##.##/#####/.####', -1),
  'í': g('.##/##./.../##./##./##./##./##./##.', -1),
  '¡': g('##/##/../##/##/##/##/##', 2),
  // Added for texts the mockups' font lacked: the ellipsis of "Signing in\u2026" and a short address, and the settings' arrows.
  '\u2026': g('##.##.##/##.##.##', 6),
  '<': g('....##/...##./.##.../##..../.##.../...##./....##', 1),
  '>': g('##..../.##.../...##./....##/...##./.##.../##....', 1),
};

/** Font px from one line's capitals to the next's. */
export const LINE_HEIGHT = 12;
/** A capital's rows. A glyph can reach `ABOVE` rows over them (accents) and `BELOW` rows under them (descenders). */
const CAP_HEIGHT = 8;
const ABOVE = 1;
const BELOW = 2;
/** Font px between glyphs, and the width of a character the font does not have (a space's). */
const GAP = 1;
const SPACE = 3;
/** Drawing px (the sprites' grid, 2 x 2 art px) in a game px. */
const DRAWING_PER_GAME = 2;
/** The outline's thickness by size, in drawing px: 1 game px, 1.5 at size 2. */
const OUTLINE_PX = { 1: 2, 2: 3 } as const;
/** How far below the text its shadow lies, in drawing px: 1 game px. */
const SHADOW_DROP = 2;

/** The text's width in font px: its glyphs and the gaps between them. */
export function textWidth(text: string): number {
  let width = 0;
  for (const c of text) width += (GLYPHS[c]?.rows[0]!.length ?? SPACE) + GAP;
  // No gap after the last glyph; an empty text has none to take off.
  return Math.max(0, width - GAP);
}

/** The lines of `text` no wider than `maxWidth` font px, broken at each newline and then greedily at spaces; a wider word has a line of its own. */
export function wrapText(text: string, maxWidth: number): string[] {
  return text.split('\n').flatMap((paragraph) => {
    const lines: string[] = [];
    for (const word of paragraph.split(' ')) {
      const last = lines.at(-1);
      const joined = `${last} ${word}`;
      if (last === undefined || textWidth(joined) > maxWidth) lines.push(word);
      else lines[lines.length - 1] = joined;
    }
    return lines;
  });
}

/**
 * The same number of lines as `wrapText` gives at `maxWidth`, broken at the narrowest width that still gives it, so the last line is not left
 * with a word or two under a full one.
 */
export function balancedText(text: string, maxWidth: number): string[] {
  const greedy = wrapText(text, maxWidth);
  let best = greedy;
  for (let w = Math.max(...greedy.map(textWidth)) - 1; w > 0; w--) {
    const lines = wrapText(text, w);
    if (lines.length > greedy.length || Math.max(...lines.map(textWidth)) > w) return best;
    best = lines;
  }
  return best;
}

/** A horizontal run of ink, in font px: `x` from the text box's left edge, `y` from the first line's capitals' top. */
export interface InkRun {
  readonly x: number;
  readonly y: number;
  readonly w: number;
}

export type TextAlign = 'left' | 'center';

/** The ink of the lines, in a box as wide as the widest of them. */
export function inkRuns(lines: readonly string[], align: TextAlign): InkRun[] {
  const box = Math.max(...lines.map(textWidth));
  return lines.flatMap((line, i) => {
    const runs: InkRun[] = [];
    let x = align === 'center' ? Math.floor((box - textWidth(line)) / 2) : 0;
    for (const c of line) {
      const glyph = GLYPHS[c];
      glyph?.rows.forEach((row, r) => {
        for (const run of row.matchAll(/#+/g)) runs.push({ x: x + run.index, y: i * LINE_HEIGHT + glyph.top + r, w: run[0].length });
      });
      x += textWidth(c) + GAP;
    }
    return runs;
  });
}

export interface PixelTextLook {
  readonly size?: 1 | 2;
  /** The text's colour, cream left out. */
  readonly color?: string;
  /** The outline's colour, ink left out; null for none. */
  readonly outline?: string | null;
  /** The shadow's colour; none left out. */
  readonly shadow?: string | null;
  /** The width the text wraps at, in game px; left out it breaks only at newlines. */
  readonly wrap?: number;
  readonly align?: TextAlign;
}

export function textLines(text: string, wrap: number | undefined, size: 1 | 2): string[] {
  return wrap === undefined ? text.split('\n') : balancedText(text, wrap / size);
}

/** The size of the glyphs' box in game px, the outline and shadow aside. */
export function textSize(lines: readonly string[], size: 1 | 2): { w: number; h: number } {
  return { w: Math.max(...lines.map(textWidth)) * size, h: ((lines.length - 1) * LINE_HEIGHT + CAP_HEIGHT) * size };
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** A text's picture in drawing px. */
export interface TextLayers {
  /** The glyphs' box. */
  readonly box: { readonly w: number; readonly h: number };
  /** Where the box's top left lies in the texture, which holds the accents, descenders, outline and shadow round it. */
  readonly pad: { readonly left: number; readonly top: number };
  /** The texture's size. */
  readonly width: number;
  readonly height: number;
  /** What to fill, bottom layer first, in drawing px from the box's top left. */
  readonly layers: readonly { readonly part: 'outline' | 'shadow' | 'fill'; readonly color: string; readonly rects: readonly Rect[] }[];
}

export function textLayers(lines: readonly string[], look: PixelTextLook): TextLayers {
  const size = look.size ?? 1;
  const k = size * DRAWING_PER_GAME;
  const outline = look.outline === undefined ? UI_LOOK.ink : look.outline;
  const shadow = look.shadow ?? null;
  const n = outline === null ? 0 : OUTLINE_PX[size];
  const drop = shadow === null ? 0 : SHADOW_DROP;
  const fill: Rect[] = inkRuns(lines, look.align ?? 'left').map((r) => ({ x: r.x * k, y: r.y * k, w: r.w * k, h: k }));
  const below = fill.map((r) => ({ ...r, y: r.y + SHADOW_DROP }));
  const layers: { part: 'outline' | 'shadow' | 'fill'; color: string; rects: Rect[] }[] = [];
  if (outline !== null) {
    const under = shadow === null ? fill : [...fill, ...below];
    layers.push({ part: 'outline', color: outline, rects: under.map((r) => ({ x: r.x - n, y: r.y - n, w: r.w + 2 * n, h: r.h + 2 * n })) });
  }
  if (shadow !== null) layers.push({ part: 'shadow', color: shadow, rects: below });
  layers.push({ part: 'fill', color: look.color ?? UI_LOOK.cream, rects: fill });
  const game = textSize(lines, size);
  const box = { w: game.w * DRAWING_PER_GAME, h: game.h * DRAWING_PER_GAME };
  const pad = { left: n, top: n + ABOVE * k };
  // An empty text with no outline still has a pixel: a canvas cannot be 0 wide.
  return { box, pad, width: Math.max(1, box.w + 2 * n), height: pad.top + box.h + BELOW * k + drop + n, layers };
}

/** The texture px at `originX`, `originY` of the glyphs' box (0.5 is its middle), on whole px. */
export function textOrigin(t: TextLayers, originX: number, originY: number): { x: number; y: number } {
  return { x: Math.round(t.pad.left + originX * t.box.w), y: Math.round(t.pad.top + originY * t.box.h) };
}
