// GDD-UI-07, GDD-ART-07: the world map's pictures, put together from the game's own art on canvases of 2 px per game px (the drawing px of
// GDD-ART-01): a world's stage (its backdrop, the hilo and its stops) and the row of pennants. What it draws is told to it; it knows no save
// and no Phaser, only canvases. `MapScene.ts` makes the textures.
import { ART_SCALE, BASE_WIDTH, BOSS, BOSS_ART, CATORCE_ART, DECOR_FRAME, ESTRELLA_ART, TILE, UI_LOOK, WORLD_MAP } from '../config/tuning';
import type { Medal } from '../sim/results';
import { bossFrame } from './bossPose';
import { CATORCE_LEFT } from './catorceLooks';
import { EARTH_FRAME, TOP_FRAME } from './groundTiles';
import { layoutStops, pennantX, type StopPlace } from './mapLayout';
import { textLayers, type PixelTextLook } from './pixelFont';

/** Canvas px in a game px. */
export const MAP_PX = 2;

/** A picture to copy from: the rectangle of `image` that holds it, in art px. */
export interface Piece {
  readonly image: CanvasImageSource;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The pictures the map is made of, by name: a frame of one of the game's sheets. `world` is a place in `WORLD_MAP.worlds`. */
export interface MapPieces {
  sun(): Piece;
  cloud(world: number, i: number): Piece;
  far(world: number): Piece;
  mid(world: number): Piece;
  ground(world: number, frame: number): Piece;
  decor(world: number, kind: number): Piece;
  boss(world: number): Piece;
  medal(medal: Medal): Piece;
  flag(): Piece;
}

/** A stop as it is drawn: open or locked, with the medal won, or null. */
export interface StopLook {
  readonly open: boolean;
  readonly medal: Medal | null;
}

export interface StageLook {
  /** Each stop's, in the row's order. */
  readonly stops: readonly StopLook[];
  /** The place in the row of the stop where the current game stands, or -1. */
  readonly flag: number;
  /** Whether the hilo runs on, whole, to the next world. */
  readonly nextOpen: boolean;
}

const { stop: STOP, thread: THREAD, pennant: PENNANT } = WORLD_MAP;
const { ink, navy, cream, greyed, dim, red, redLight, blue } = UI_LOOK;
/** The frames of the bosses' sheets that `scripts/art/make-map-bosses.mjs` cuts the map's pictures from: Don Zopilote sweeping, all his hits left, drawn mirrored so that he faces Poncho, La Estrella's first and La Catorce's first facing left. */
export const MAP_BOSS_FRAMES = [bossFrame({ look: 'sweep', crown: BOSS.hits }), 0, CATORCE_LEFT] as const;
const BOSS_SIZES = [{ w: BOSS_ART.frameW, h: BOSS_ART.frameH }, { w: ESTRELLA_ART.frame, h: ESTRELLA_ART.frame }, { w: CATORCE_ART.frameW, h: CATORCE_ART.frameH }] as const;

/** The pennant on the exit's picture, in art px from its top left. */
const FLAG = { x: 52, w: 64, h: 46 } as const;

type Ctx = CanvasRenderingContext2D;
const px = (v: number): number => Math.round(v * MAP_PX);

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, colour: string): void {
  ctx.fillStyle = colour;
  ctx.fillRect(px(x), px(y), px(w), px(h));
}

/** A new canvas of `w` by `h` px. */
function canvas(w: number, h: number): Ctx {
  const ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
  if (ctx === null) throw new Error('No 2D canvas');
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

/** A picture's size on these canvases: `ART_SCALE` art px are a game px. */
const sizeOf = (p: Piece) => ({ w: (p.w * MAP_PX) / ART_SCALE, h: (p.h * MAP_PX) / ART_SCALE });

/** The picture on a canvas of its own, `share` of it in one colour (1 is a flat shape). */
function tinted(p: Piece, colour: string, share: number): Ctx {
  const { w, h } = sizeOf(p);
  const c = canvas(w, h);
  c.drawImage(p.image, p.x, p.y, p.w, p.h, 0, 0, w, h);
  c.globalCompositeOperation = 'source-atop';
  c.globalAlpha = share;
  c.fillStyle = colour;
  c.fillRect(0, 0, w, h);
  return c;
}

/** The medal's own shape, dull: none is won yet. */
function dullMedal(p: Piece): Ctx {
  const { w, h } = sizeOf(p);
  const c = canvas(w, h);
  c.drawImage(p.image, p.x, p.y, p.w, p.h, 0, 0, w, h);
  for (const [mode, colour] of [['color', '#5A4A6B'], ['multiply', '#6E5C80']] as const) {
    c.globalCompositeOperation = mode;
    c.fillStyle = colour;
    c.fillRect(0, 0, w, h);
  }
  // The colours filled the picture's box: only the medal is kept.
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(p.image, p.x, p.y, p.w, p.h, 0, 0, w, h);
  return c;
}

/** Copies a picture, or one tinted, with its top left at (x, y) in game px, `mirrored` left to right. */
function put(ctx: Ctx, from: Piece | Ctx, x: number, y: number, mirrored = false): void {
  const p: Piece = 'canvas' in from ? { image: from.canvas, x: 0, y: 0, w: from.canvas.width, h: from.canvas.height } : from;
  const { w, h } = 'canvas' in from ? { w: p.w, h: p.h } : sizeOf(p);
  ctx.save();
  ctx.translate(px(x) + (mirrored ? w : 0), px(y));
  if (mirrored) ctx.scale(-1, 1);
  ctx.drawImage(p.image, p.x, p.y, p.w, p.h, 0, 0, w, h);
  ctx.restore();
}

/** A text in the pixel font, centred on `x`, its capitals' top at `y`. */
function text(ctx: Ctx, value: string, x: number, y: number, look: PixelTextLook): number {
  const drawn = textLayers([value], look);
  const left = Math.round(x * MAP_PX - drawn.box.w / 2);
  for (const layer of drawn.layers) {
    ctx.fillStyle = layer.color;
    for (const r of layer.rects) ctx.fillRect(left + r.x, px(y) + r.y, r.w, r.h);
  }
  return drawn.box.w / MAP_PX;
}

/** The hilo between two points, hanging `sag` in its middle: twisted thread where the way is open, loose stitches where it is not. */
function thread(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, sag: number, whole: boolean): void {
  const n = px(x2 - x1);
  const at = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return { i, x: px(x1) + i, y: px(y1 + (y2 - y1) * t + 4 * sag * t * (1 - t)) };
  });
  const run = (points: typeof at, colour: (x: number) => string, up: number, h: number) => {
    for (const p of points) {
      ctx.fillStyle = colour(p.x);
      ctx.fillRect(p.x, p.y - up, 1, h);
    }
  };
  if (whole) {
    run(at, () => ink, 4, 9);
    run(at, (x) => ((x + 1200) % 12 < 8 ? red : redLight), 2, 5);
  } else {
    run(at.filter((p) => p.i % 16 < 9), () => ink, 3, 7);
    run(at.filter((p) => p.i % 16 > 1 && p.i % 16 < 7), () => dim, 1, 3);
  }
}

/** A padlock, one cell 2 x 2 canvas px. */
const LOCK = ['...######...', '..########..', '..##....##..', '..##....##..', '..##....##..', '############', '############', '#####..#####', '#####..#####', '############', '############'];

function lock(ctx: Ctx, middle: number, top: number): void {
  const cell = 2;
  const cells = LOCK.flatMap((row, j) => Array.from(row).flatMap((c, i) => (c === '#' ? [{ x: px(middle) - LOCK[0]!.length + i * cell, y: px(top) + j * cell }] : [])));
  ctx.fillStyle = ink;
  for (const c of cells) ctx.fillRect(c.x - cell, c.y - cell, 3 * cell, 3 * cell);
  ctx.fillStyle = dim;
  for (const c of cells) ctx.fillRect(c.x, c.y, cell, cell);
}

/** A stop's ground: its top tiles over a strip of earth, the lower corners cut in two steps and its underside shaded, a piece of the world hanging there. */
function ground(ctx: Ctx, world: number, at: StopPlace, open: boolean, pieces: MapPieces): void {
  const [x, y, w, h] = [px(at.x), px(at.top), px(at.w), px(STOP.thick)];
  const tile = (frame: number) => (open ? pieces.ground(world, frame) : tinted(pieces.ground(world, frame), WORLD_MAP.lockedTint, WORLD_MAP.lockedShare));
  const frames = [TOP_FRAME, TOP_FRAME + 1, EARTH_FRAME, EARTH_FRAME + 1].map(tile);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h - 12);
  ctx.rect(x + 4, y, w - 8, h - 6);
  ctx.rect(x + 12, y, w - 24, h);
  ctx.clip();
  for (let i = 0; i * TILE < at.w; i++) for (const row of [0, 1]) put(ctx, frames[2 * row + (i % 2)]!, at.x + i * TILE, at.top + row * TILE);
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = ink;
  ctx.fillRect(x + 12, y + h - 4, w - 24, 4);
  ctx.fillRect(x + 4, y + h - 10, 8, 4);
  ctx.fillRect(x + w - 12, y + h - 10, 8, 4);
  ctx.restore();
}

/** The number on its plate, red on the stop Poncho stands at. */
export function paintPlate(ctx: Ctx, id: string, middle: number, top: number, look: { readonly open: boolean; readonly chosen: boolean }): void {
  const w = textLayers([id], {}).box.w / MAP_PX + 10;
  const y = top + STOP.plateDrop;
  rect(ctx, middle - w / 2, y, w, STOP.plateH, ink);
  rect(ctx, middle - w / 2 + 1, y + 1, w - 2, STOP.plateH - 2, look.chosen ? red : navy);
  text(ctx, id, middle, y + 2.5, { outline: null, color: look.open ? cream : greyed });
}

/** The level's own exit flag on a pole, where the current game stands. */
function flag(ctx: Ctx, at: StopPlace, pieces: MapPieces): void {
  rect(ctx, at.x + 3, at.top - 34, 4, 36, ink);
  rect(ctx, at.x + 4, at.top - 33, 2, 34, '#8A4F2C');
  rect(ctx, at.x + 4, at.top - 33, 1, 34, '#C7834A');
  const exit = pieces.flag();
  put(ctx, { image: exit.image, x: exit.x + FLAG.x, y: exit.y, w: FLAG.w, h: FLAG.h }, at.x - 9.5, at.top - 39, true);
}

/** Draws a world's stage, `BASE_WIDTH` by `WORLD_MAP.stageBottom` game px and the fringe's height under it. */
export function paintStage(ctx: Ctx, world: number, look: StageLook, pieces: MapPieces): void {
  const w = WORLD_MAP.worlds[world]!;
  const row = layoutStops(world);
  ctx.imageSmoothingEnabled = false;
  let y = 0;
  for (const [colour, end] of w.sky) {
    rect(ctx, 0, y, BASE_WIDTH, end - y, colour);
    y = end;
  }
  if (w.sun !== null) put(ctx, pieces.sun(), w.sun.x - pieces.sun().w / ART_SCALE / 2, w.sun.y - pieces.sun().h / ART_SCALE / 2);
  for (const c of w.clouds) put(ctx, pieces.cloud(world, c.cloud), c.x, c.y);
  put(ctx, pieces.far(world), 0, w.far);
  put(ctx, pieces.mid(world), 0, w.mid);

  const [first, last] = [row[0]!, row[row.length - 1]!];
  // It comes from the world before, which is always walked through, and goes on to the next.
  if (world > 0) thread(ctx, -THREAD.off, first.top + THREAD.tie - 3, first.x + THREAD.tieIn, first.top + THREAD.tie, THREAD.slack, true);
  thread(ctx, last.x + last.w - THREAD.tieIn, last.top + THREAD.tie, BASE_WIDTH + THREAD.off, last.top + THREAD.tie - 3, THREAD.slack, look.nextOpen);
  row.slice(1).forEach((b, i) => {
    const a = row[i]!;
    thread(ctx, a.x + a.w - THREAD.tieIn, a.top + THREAD.tie, b.x + THREAD.tieIn, b.top + THREAD.tie, THREAD.sag, look.stops[i + 1]!.open);
  });

  row.forEach((at, i) => {
    const { open, medal } = look.stops[i]!;
    const spec = w.stops[i]!;
    const middle = at.x + at.w / 2;
    if (open) put(ctx, medal === null ? dullMedal(pieces.medal('silver')) : pieces.medal(medal), middle - 18, at.top + STOP.medalDrop);
    if ('decor' in spec) {
      const decor = pieces.decor(world, spec.decor.kind);
      put(ctx, open ? decor : tinted(decor, WORLD_MAP.lockedTint, WORLD_MAP.lockedShare), at.x + spec.decor.x - DECOR_FRAME.w / 2, at.top - DECOR_FRAME.h);
    }
    if (look.flag === i) flag(ctx, at, pieces);
    if ('boss' in spec) {
      const boss = pieces.boss(world);
      put(ctx, open ? boss : tinted(boss, WORLD_MAP.shadow, 1), at.x + spec.boss.x - BOSS_SIZES[world]!.w / 2, at.top - spec.boss.foot, world === 0);
    }
    ground(ctx, world, at, open, pieces);
    paintPlate(ctx, at.id, middle, at.top, { open, chosen: false });
    if (!open) lock(ctx, middle, at.top + STOP.thick + 5);
  });
}

/** Draws the seven pennants, the shown world's longer and red, the open ones blue, the rest dark; the canvas's top is the screen's. */
export function paintPennants(ctx: Ctx, shown: number, open: readonly boolean[]): void {
  open.forEach((ok, i) => {
    const h = PENNANT.h + (i === shown ? PENNANT.chosen : 0);
    /** The cloth `inset` canvas px inside its edge: straight down for `h`, then to a point in steps. */
    const cloth = (inset: number, colour: string) => {
      ctx.fillStyle = colour;
      const [left, wide] = [px(pennantX(i)) + inset, px(PENNANT.w) - 2 * inset];
      ctx.fillRect(left, px(PENNANT.top), wide, px(h));
      for (let d = 0; d * 4 < wide / 2; d++) ctx.fillRect(left + d * 4, px(PENNANT.top + h) + d * 2 - inset / 2, wide - 8 * d, 2);
    };
    cloth(0, ink);
    cloth(2, ok ? cream : greyed);
    cloth(6, i === shown ? red : ok ? blue : navy);
    text(ctx, String(i + 1), pennantX(i) + PENNANT.w / 2, PENNANT.top + h - 6, ok ? {} : { color: greyed });
  });
}
