// GDD-CTL-03: the touch buttons as the markup of an SVG layer laid over the whole page, so a button can sit on a bar beside the picture.
// Pure, no Phaser and no DOM: `TouchControls` writes the markup in. Every coordinate is in viewport CSS px: a game px point (x, y) is at
// (origin.left + x * k, origin.top + y * k), so a button keeps its size on the player's screen.
import { TIPS } from '../config/tuning';
import type { ButtonOpacity } from '../sim/settings';
import { isDrawn, type TouchDrawn } from './touchDrawn';
import type { TouchButton, TouchButtonId } from './touchLayout';
import { touchAlpha } from './touchOpacity';

export interface TouchSvgButtons {
  /** The buttons as laid out, in game px. */
  readonly buttons: readonly TouchButton[];
  /** The canvas's top-left corner, in viewport CSS px. */
  readonly origin: { readonly left: number; readonly top: number };
  /** CSS px per game px (`TouchScreen.k`). */
  readonly k: number;
  readonly drawn: TouchDrawn;
  readonly pressed: ReadonlySet<TouchButtonId>;
  /** The slide stick's last analog move, -1 to 1. */
  readonly stick: number;
  /** The slide stick's track as held under the thumb (GDD-CTL-03), or null: it is drawn there while the controls are live, and at its laid-out place otherwise. */
  readonly track: TouchButton | null;
  readonly opacity: ButtonOpacity;
}

export interface TouchSvgDrawn {
  readonly markup: string;
  /** The ids drawn, in layout order, and those of them drawn as pressed. */
  readonly drawnIds: TouchButtonId[];
  readonly drawnPressed: TouchButtonId[];
  /** The alpha of the outline of an idle and of a pressed button drawn (0 while none of that kind is). */
  readonly alphas: { idleOutline: number; pressedOutline: number };
}

const BODY = '#1b2036';
const CREAM = '#fff3dc';
const AMBER = '#e8a33d';
const FLAME = '#e8602d';
const IDLE_ALPHA = 0.35;
const PRESSED_ALPHA = 0.75;
/** The pause button's corner radius, CSS px. */
const PAUSE_RADIUS = 10;

/** A number in the markup: 2 decimals, so the markup is short and stable. */
const n = (v: number): string => String(Math.round(v * 100) / 100);
/** An alpha in the markup: 4 decimals, so a Button opacity step's alphas (0.675, 0.525) stay as `touchAlpha` gives them. */
const al = (v: number): string => String(Math.round(v * 10000) / 10000);

/** A box in viewport CSS px. */
interface Css {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const cssBox = (b: TouchButton, origin: TouchSvgButtons['origin'], k: number): Css => ({ x: origin.left + b.x * k, y: origin.top + b.y * k, w: b.w * k, h: b.h * k });

/** The attributes of a button's shape in `box`, grown by `g` on every side (negative: inset): a circle, a pill or the pause button's rounded square. */
function shapeOf(shape: TouchButton['shape'], box: Css, g: number): { tag: 'circle' | 'rect'; attrs: string } {
  if (shape === 'circle') return { tag: 'circle', attrs: `cx="${n(box.x + box.w / 2)}" cy="${n(box.y + box.h / 2)}" r="${n(box.w / 2 + g)}"` };
  const rect = `x="${n(box.x - g)}" y="${n(box.y - g)}" width="${n(box.w + 2 * g)}" height="${n(box.h + 2 * g)}"`;
  if (shape === 'pill') return { tag: 'rect', attrs: `${rect} rx="${n(box.h / 2 + g)}" ry="${n(box.h / 2 + g)}"` };
  return { tag: 'rect', attrs: `${rect} rx="${n(PAUSE_RADIUS + g)}"` };
}

const triangle = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): string => `points="${n(x0)},${n(y0)} ${n(x1)},${n(y1)} ${n(x2)},${n(y2)}"`;

/** The icon of a button: the same shapes the buttons were drawn with, scaled from the button's CSS size, at the Button opacity's alphas. */
function iconOf(b: TouchButton, css: Css, down: boolean, live: boolean, stick: number, opacity: ButtonOpacity): string {
  const a = (base: number) => al(touchAlpha(base, opacity));
  const cx = css.x + css.w / 2;
  const cy = css.y + css.h / 2;
  const D = css.w;
  const ink = down ? AMBER : CREAM;
  if (b.id === 'stick') {
    const H = css.h;
    const r = H * 0.18;
    const arrows = `fill="${CREAM}" fill-opacity="${a(IDLE_ALPHA + 0.1)}"`;
    const s = live ? stick : 0;
    const thumb = s !== 0;
    return (
      `<polygon ${triangle(css.x + 10, cy, css.x + 10 + r, cy - r, css.x + 10 + r, cy + r)} ${arrows}/>` +
      `<polygon ${triangle(css.x + D - 10, cy, css.x + D - 10 - r, cy - r, css.x + D - 10 - r, cy + r)} ${arrows}/>` +
      `<circle cx="${n(cx + s * (D / 2 - H * 0.3))}" cy="${n(cy)}" r="${n(H * 0.3)}" fill="${thumb ? AMBER : CREAM}" fill-opacity="${a(thumb ? PRESSED_ALPHA : IDLE_ALPHA + 0.25)}"/>`
    );
  }
  if (b.id === 'claw') {
    const r = D * 0.24;
    return [-0.7 * r, 0, 0.7 * r]
      .map((dx) => `<line x1="${n(cx + dx - 0.4 * r)}" y1="${n(cy - r)}" x2="${n(cx + dx + 0.4 * r)}" y2="${n(cy + r)}" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-opacity="${a(down ? PRESSED_ALPHA : IDLE_ALPHA + 0.25)}"/>`)
      .join('');
  }
  if (b.id === 'fuego') {
    const r = D * 0.24;
    const paint = `fill="${down ? CREAM : FLAME}" fill-opacity="${a(down ? PRESSED_ALPHA : IDLE_ALPHA + 0.35)}"`;
    return `<circle cx="${n(cx)}" cy="${n(cy + 0.3 * r)}" r="${n(0.8 * r)}" ${paint}/><polygon ${triangle(cx - 0.7 * r, cy, cx + 0.7 * r, cy, cx + 0.1 * r, cy - 1.4 * r)} ${paint}/>`;
  }
  const paint = `fill="${ink}" fill-opacity="${a(down ? PRESSED_ALPHA : IDLE_ALPHA + 0.25)}"`;
  if (b.id === 'pause') {
    const h = D * 0.44;
    const w = Math.max(3, Math.round(D * 0.12));
    return `<rect x="${n(cx - 1.5 * w)}" y="${n(cy - h / 2)}" width="${n(w)}" height="${n(h)}" ${paint}/><rect x="${n(cx + 0.5 * w)}" y="${n(cy - h / 2)}" width="${n(w)}" height="${n(h)}" ${paint}/>`;
  }
  const r = D * 0.22;
  if (b.id === 'left') return `<polygon ${triangle(cx - r, cy, cx + r, cy - r, cx + r, cy + r)} ${paint}/>`;
  if (b.id === 'right') return `<polygon ${triangle(cx + r, cy, cx - r, cy - r, cx - r, cy + r)} ${paint}/>`;
  return `<polygon ${triangle(cx, cy - r, cx - r, cy + r, cx + r, cy + r)} ${paint}/>`;
}

/**
 * GDD-CTL-03: the markup of every button `drawn` leaves, in layout order, each in a `<g data-id>` of its body (`data-body`), its outline
 * and its icon. The preview is drawn idle, whatever a finger presses (a tap on a settings row lies in a touch zone); the pause button is
 * drawn as before, pressed while a finger holds it.
 */
export function buttonsSvg(input: TouchSvgButtons): TouchSvgDrawn {
  const { buttons, origin, k, drawn, pressed, stick, track, opacity } = input;
  const live = drawn.controls === 'live';
  const out: TouchSvgDrawn = { markup: '', drawnIds: [], drawnPressed: [], alphas: { idleOutline: 0, pressedOutline: 0 } };
  let markup = '';
  for (const b of buttons) {
    // GDD-CTL-03 "In the menus": a menu leaves the move and action buttons out, or the pause button on the title.
    if (!isDrawn(b.id, drawn)) continue;
    out.drawnIds.push(b.id);
    const down = pressed.has(b.id) && (b.id === 'pause' || live);
    if (down) out.drawnPressed.push(b.id);
    const css = cssBox(b.id === 'stick' && live && track ? track : b, origin, k);
    const outline = touchAlpha(down ? PRESSED_ALPHA : IDLE_ALPHA, opacity);
    if (down) out.alphas.pressedOutline = outline;
    else out.alphas.idleOutline = outline;
    const body = shapeOf(b.shape, css, 0);
    const edge = shapeOf(b.shape, css, -1);
    markup +=
      `<g data-id="${b.id}">` +
      `<${body.tag} data-body="" ${body.attrs} fill="${BODY}" fill-opacity="${al(touchAlpha(down ? 0.7 : 0.45, opacity))}"/>` +
      `<${edge.tag} ${edge.attrs} fill="none" stroke="${CREAM}" stroke-width="2" stroke-opacity="${al(outline)}"/>` +
      iconOf(b, css, down, live, stick, opacity) +
      '</g>';
  }
  return { ...out, markup };
}

export interface TouchSvgTip {
  readonly buttons: readonly TouchButton[];
  readonly origin: TouchSvgButtons['origin'];
  readonly k: number;
  readonly drawn: TouchDrawn;
  /** The button the tip names: 'move' is the left and right buttons together, or the slide stick. */
  readonly button: TouchButtonId | 'move' | null;
  /** 0 to 1: how far the outline has grown towards its widest. */
  readonly grow: number;
  readonly alpha: number;
}

/**
 * GDD-UI-05, GDD-CTL-03: the tip's dashed outline round `button`, grown by the tip's margin and `grow` of its growth, in the tip's own alpha
 * whatever the Button opacity. A circle round a round button, one pill round the Left and Right buttons together, the stick's pill grown, or
 * the pause button's rounded square grown. Nothing unless the buttons are live, or for a button that is not laid out.
 */
export function tipSvg(input: TouchSvgTip): string {
  const { buttons, origin, k, drawn, button, grow, alpha } = input;
  // No clause for null (L-025): no button's id is null, so `boxes` is empty below.
  if (drawn.controls !== 'live') return '';
  const boxes = buttons.filter((b) => (button === 'move' ? b.id === 'left' || b.id === 'right' || b.id === 'stick' : b.id === button));
  if (boxes.length === 0) return '';
  const g = (TIPS.marginPx + grow * TIPS.growPx) * k;
  const dash = `fill="none" stroke="${CREAM}" stroke-width="2" stroke-opacity="${al(alpha)}" stroke-dasharray="${n(TIPS.dashPx * k)} ${n(TIPS.gapPx * k)}" data-tip=""`;
  if (button === 'move') {
    const css = boxes.map((b) => cssBox(b, origin, k));
    const x0 = Math.min(...css.map((c) => c.x));
    const y0 = Math.min(...css.map((c) => c.y));
    const box = { x: x0, y: y0, w: Math.max(...css.map((c) => c.x + c.w)) - x0, h: Math.max(...css.map((c) => c.y + c.h)) - y0 };
    return `<rect ${shapeOf('pill', box, g).attrs} ${dash}/>`;
  }
  const b = boxes[0]!;
  const shape = shapeOf(b.shape, cssBox(b, origin, k), g);
  return `<${shape.tag} ${shape.attrs} ${dash}/>`;
}

/** One element of a layer's markup: its tag, its attributes, and the `data-id` of the `<g>` it is in (null outside one). */
export interface SvgElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly id: string | null;
}

/** Reads the markup of this file back into its elements in document order, the groups' own tags left out. For the tests. */
export function svgElements(markup: string): SvgElement[] {
  const out: SvgElement[] = [];
  let id: string | null = null;
  for (const m of markup.matchAll(/<(\/?)([a-z]+)([^>]*)>/g)) {
    const close = m[1] === '/';
    const tag = m[2] ?? '';
    const rest = m[3] ?? '';
    const attrs: Record<string, string> = {};
    for (const a of rest.matchAll(/([\w-]+)="([^"]*)"/g)) attrs[a[1]!] = a[2]!;
    if (tag === 'g') id = close ? null : (attrs['data-id'] ?? null);
    else out.push({ tag, attrs, id });
  }
  return out;
}
