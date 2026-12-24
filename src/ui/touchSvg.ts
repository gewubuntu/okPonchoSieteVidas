// GDD-CTL-03: the touch buttons as the markup of an SVG layer laid over the whole page, so a button can sit on a bar beside the picture.
// Pure, no Phaser and no DOM: `TouchControls` writes the markup in. Every coordinate is in viewport CSS px: a game px point (x, y) is at
// (origin.left + x * k, origin.top + y * k), so a button keeps its size on the player's screen.
import { TIPS, TOUCH_STICK } from '../config/tuning';
import type { ButtonOpacity } from '../sim/settings';
import type { StickShown } from './slideStick';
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
  /** What the slide stick shows (GDD-CTL-03) while a finger holds it in play or its demonstration plays, or null: it is drawn idle at its laid-out place then. */
  readonly stick: StickShown | null;
  /** Whether the idle slide stick is drawn faded in play: the player has learned it, and nothing has held it for a while. */
  readonly rest: boolean;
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
/** The slide stick's dark casing, CSS px: how far it reaches past the rail on every side, and the width of its line under a chevron idle or lit and under the ring, not at full speed or at it. */
const CASING = { rail: 2, chevron: 7.5, chevronLit: 4, ring: 7, ringFull: 9 } as const;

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

/**
 * GDD-CTL-03 "Slide stick": the area the idle stick is drawn over, in game px: its rails, ring and chevrons with their casing, as wide as the
 * chevrons' tips reach and as tall as the ring, round the centre of its laid-out box `b` (108.5 x 35 CSS px, whatever `k`).
 */
export function stickDrawing(b: TouchButton, k: number): { x: number; y: number; w: number; h: number } {
  const { ringD, chevronIdle, fullCss } = TOUCH_STICK;
  const w = (2 * (fullCss + chevronIdle.gap + chevronIdle.w / 2 + CASING.chevron / 2)) / k;
  const h = (ringD + CASING.ring) / k;
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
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
function iconOf(b: TouchButton, css: Css, down: boolean, opacity: ButtonOpacity): string {
  const a = (base: number) => al(touchAlpha(base, opacity));
  const cx = css.x + css.w / 2;
  const cy = css.y + css.h / 2;
  const D = css.w;
  const ink = down ? AMBER : CREAM;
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

/** A group drawn at `alpha` of itself, its elements first laid over each other at their own alphas; at 1 a plain group. */
const groupAt = (alpha: number, inner: string): string => (alpha === 1 ? `<g>${inner}</g>` : `<g opacity="${al(alpha)}">${inner}</g>`);

/**
 * GDD-CTL-03 "Slide stick": the slide stick round `shown`'s centre, or idle round its laid-out box's (null). A ring, and on each side a rail from
 * the ring to where full speed comes and a chevron past it; while it shows a push, on that side alone, the rail filled as far as the push goes and
 * the chevron lit. The ring shows the finger's own push: amber grown round it from its far side, which the thumb does not cover, and at full
 * speed amber all round with a dot. Everything lies on a dark casing, so its cream is seen on sand and on sky. `rest` fades the whole of it.
 */
function stickSvg(b: TouchButton, shown: StickShown | null, rest: boolean, origin: TouchSvgButtons['origin'], k: number, opacity: ButtonOpacity): string {
  const a = (base: number) => al(touchAlpha(base, opacity));
  const T = TOUCH_STICK;
  const box = cssBox(b, origin, k);
  const cx = shown ? origin.left + shown.x * k : box.x + box.w / 2;
  const cy = shown ? origin.top + shown.y * k : box.y + box.h / 2;
  const r = T.ringD / 2;
  const cream = a(shown ? 0.75 : 0.6);
  const casing = touchAlpha(shown ? 0.7 : 0.5, opacity);

  const push = shown?.push ?? 0;
  const side = Math.sign(push);
  const chevron = side === 0 ? T.chevronIdle : T.chevron;
  let dark = '';
  let light = '';
  for (const d of [-1, 1] as const) {
    if (side === -d) continue;
    const reach = d < 0 ? shown?.reach.left : shown?.reach.right;
    const full = reach?.full ?? T.fullCss;
    // The rail as far as `to` from the centre, grown by `g`: none where that is inside the ring, or no wider than `g` takes off it.
    const railTo = (to: number, g: number, paint: string): string =>
      to - r <= Math.max(0, -2 * g) ? '' : `<rect ${shapeOf('pill', { x: d > 0 ? cx + r : cx - to, y: cy - T.railH / 2, w: to - r, h: T.railH }, g).attrs} ${paint}/>`;
    const [base, tip] = [cx + d * (full + chevron.gap - chevron.w / 2), cx + d * (full + chevron.gap + chevron.w / 2)];
    const [top, bottom] = [cy - chevron.h / 2, cy + chevron.h / 2];
    dark += railTo(full, CASING.rail, `fill="${BODY}"`);
    light += railTo(full, -1, `fill="none" stroke="${CREAM}" stroke-width="2" stroke-opacity="${a(IDLE_ALPHA)}"`);
    if (side === d) {
      const lit = `<polygon ${triangle(tip, cy, base, top, base, bottom)}`;
      const dead = reach?.dead ?? T.deadCss;
      dark += `${lit} fill="${BODY}" stroke="${BODY}" stroke-width="${CASING.chevronLit}" stroke-linejoin="round"/>`;
      light += railTo(dead + Math.abs(push) * (full - dead), 0, `fill="${AMBER}" fill-opacity="${a(0.9)}"`) + `${lit} fill="${AMBER}" fill-opacity="${a(0.9)}"/>`;
    } else {
      const open = `<polyline ${triangle(base, top, tip, cy, base, bottom)} fill="none" stroke-linecap="round" stroke-linejoin="round"`;
      dark += `${open} stroke="${BODY}" stroke-width="${CASING.chevron}"/>`;
      light += `${open} stroke="${CREAM}" stroke-width="3" stroke-opacity="${cream}"/>`;
    }
  }
  const under = shown?.finger && side !== 0 ? T.underThumb : 1;

  const own = shown?.own ?? 0;
  const full = Math.abs(own) === 1;
  const circle = (x: number, radius: number, paint: string): string => `<circle cx="${n(x)}" cy="${n(cy)}" r="${n(radius)}" ${paint}/>`;
  // The arc's two ends lie `half` a turn each way from the far side of the ring.
  const half = Math.PI * Math.abs(own);
  const on = (t: number): string => `${n(cx + r * Math.cos((own > 0 ? Math.PI : 0) + t))} ${n(cy + r * Math.sin((own > 0 ? Math.PI : 0) + t))}`;
  const arc =
    own === 0 || full
      ? ''
      : `<path d="M ${on(-half)} A ${r} ${r} 0 ${half > Math.PI / 2 ? 1 : 0} 1 ${on(half)}" fill="none" stroke="${AMBER}" stroke-width="${Math.abs(own) <= T.walkPush ? 3 : 5}" stroke-opacity="${a(0.95)}"/>`;
  const thumb = shown?.thumb ?? null;
  return groupAt(
    rest ? T.rest.alpha : 1,
    groupAt(under, groupAt(casing, dark) + light) +
      circle(cx, r, `fill="none" stroke="${BODY}" stroke-width="${full ? CASING.ringFull : CASING.ring}" stroke-opacity="${al(casing)}"`) +
      // With nothing holding it the ring is filled light: the thumb's place, brighter than the chevrons beside it.
      circle(cx, r, `data-body="" fill="${shown ? BODY : CREAM}" fill-opacity="${a(shown ? 0.45 : 0.6)}" stroke="${full ? AMBER : CREAM}" stroke-width="${full ? 5 : 2}" stroke-opacity="${full ? a(0.95) : cream}"`) +
      (full ? circle(cx, 6.5, `fill="${AMBER}" fill-opacity="${a(0.95)}"`) : '') +
      arc +
      // The demonstration's thumb is no part of the controls: the Button opacity does not change it.
      (thumb === null
        ? ''
        : circle(cx + thumb, T.demo.thumbR, `fill="${CREAM}" fill-opacity="0.45" stroke="${BODY}" stroke-opacity="0.8" stroke-width="5"`) + circle(cx + thumb, T.demo.thumbR, `fill="none" stroke="${CREAM}" stroke-width="2"`)),
  );
}

/**
 * GDD-CTL-03: the markup of every button `drawn` leaves, in layout order, each in a `<g data-id>` of its body (`data-body`; the slide stick's
 * is its ring), its outline and its icon. The preview is drawn idle, whatever a finger presses (a tap on a settings row lies in a touch zone);
 * the pause button is drawn as before, pressed while a finger holds it.
 */
export function buttonsSvg(input: TouchSvgButtons): TouchSvgDrawn {
  const { buttons, origin, k, drawn, pressed, stick, rest, opacity } = input;
  const live = drawn.controls === 'live';
  const out: TouchSvgDrawn = { markup: '', drawnIds: [], drawnPressed: [], alphas: { idleOutline: 0, pressedOutline: 0 } };
  let markup = '';
  for (const b of buttons) {
    // GDD-CTL-03 "In the menus": a menu leaves the move and action buttons out, or the pause button on the title.
    if (!isDrawn(b.id, drawn)) continue;
    out.drawnIds.push(b.id);
    if (b.id === 'stick') {
      // The slide stick is never pressed: its outline is always the idle one.
      out.alphas.idleOutline = touchAlpha(IDLE_ALPHA, opacity);
      markup += `<g data-id="stick">${stickSvg(b, stick, live && rest, origin, k, opacity)}</g>`;
      continue;
    }
    const down = pressed.has(b.id) && (b.id === 'pause' || live);
    if (down) out.drawnPressed.push(b.id);
    const css = cssBox(b, origin, k);
    const outline = touchAlpha(down ? PRESSED_ALPHA : IDLE_ALPHA, opacity);
    if (down) out.alphas.pressedOutline = outline;
    else out.alphas.idleOutline = outline;
    const body = shapeOf(b.shape, css, 0);
    const edge = shapeOf(b.shape, css, -1);
    markup +=
      `<g data-id="${b.id}">` +
      `<${body.tag} data-body="" ${body.attrs} fill="${BODY}" fill-opacity="${al(touchAlpha(down ? 0.7 : 0.45, opacity))}"/>` +
      `<${edge.tag} ${edge.attrs} fill="none" stroke="${CREAM}" stroke-width="2" stroke-opacity="${al(outline)}"/>` +
      iconOf(b, css, down, opacity) +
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
  /** Whether a finger holds the slide stick or its demonstration plays: no outline is drawn round it then, since the one moves it and the other says more. */
  readonly held: boolean;
  /** 0 to 1: how far the outline has grown towards its widest. */
  readonly grow: number;
  readonly alpha: number;
}

/**
 * GDD-UI-05, GDD-CTL-03: the tip's dashed outline round `button`, grown by the tip's margin and `grow` of its growth, in the tip's own alpha
 * whatever the Button opacity. A circle round a round button, one pill round the Left and Right buttons together, a pill round the idle slide
 * stick's drawing (none while a finger holds it or its demonstration plays), or the pause button's rounded square grown. Nothing unless the
 * buttons are live, or for a button that is not laid out.
 */
export function tipSvg(input: TouchSvgTip): string {
  const { buttons, origin, k, drawn, button, grow, alpha, held } = input;
  // No clause for null (L-025): no button's id is null, so `boxes` is empty below.
  if (drawn.controls !== 'live') return '';
  const boxes = buttons.filter((b) => (button === 'move' ? b.id === 'left' || b.id === 'right' || b.id === 'stick' : b.id === button));
  if (boxes.length === 0) return '';
  const g = (TIPS.marginPx + grow * TIPS.growPx) * k;
  const dash = `fill="none" stroke="${CREAM}" stroke-width="2" stroke-opacity="${al(alpha)}" stroke-dasharray="${n(TIPS.dashPx * k)} ${n(TIPS.gapPx * k)}" data-tip=""`;
  if (button === 'move' && boxes.some((b) => b.id === 'stick')) {
    // GDD-CTL-03 "Slide stick": the dashed pill round the idle drawing.
    if (held) return '';
    const area = stickDrawing(boxes[0]!, k);
    return `<rect ${shapeOf('pill', cssBox({ ...boxes[0]!, ...area }, origin, k), g).attrs} ${dash}/>`;
  }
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

/** One element of a layer's markup: its tag, its attributes, the `data-id` of the group it is in (null outside one), and the `opacity` of the groups it is in, multiplied (1 with none). */
export interface SvgElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly id: string | null;
  readonly opacity: number;
}

/** Reads the markup of this file back into its elements in document order, the groups' own tags left out. For the tests. */
export function svgElements(markup: string): SvgElement[] {
  const out: SvgElement[] = [];
  const groups: Pick<SvgElement, 'id' | 'opacity'>[] = [{ id: null, opacity: 1 }];
  for (const m of markup.matchAll(/<(\/?)([a-z]+)([^>]*)>/g)) {
    const tag = m[2] ?? '';
    if (m[1] === '/') {
      groups.pop(); // only a group has a closing tag here: every other element closes itself
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of (m[3] ?? '').matchAll(/([\w-]+)="([^"]*)"/g)) attrs[a[1]!] = a[2]!;
    const { id, opacity } = groups.at(-1)!;
    if (tag === 'g') groups.push({ id: attrs['data-id'] ?? id, opacity: opacity * Number(attrs['opacity'] ?? 1) });
    else out.push({ tag, attrs, id, opacity });
  }
  return out;
}
