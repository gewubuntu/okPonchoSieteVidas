// GDD-ART-07: the bars beside the picture on a screen wider than it: a dark weave with a serape edge along the picture, bright on the title
// and muted in a level. Two elements on the page behind the game, the right one the left one mirrored. Layout is pure; no Phaser.
import edgePng from '../../assets/sprites/ui/edge.png';
import edgeQuietPng from '../../assets/sprites/ui/edge-quiet.png';
import weavePng from '../../assets/sprites/ui/weave.png';
import { BASE_WIDTH, UI_ART } from '../config/tuning';
import { readViewportRight } from './safeArea';

/** A rectangle on the page, in CSS px. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The canvas's edges on the page, as its bounding rectangle gives them. */
export interface CanvasEdges {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface SideBarsLayout {
  readonly left: Box | null;
  readonly right: Box | null;
  /** CSS px in a drawing px: the picture is 2 drawing px a game px wide. */
  readonly px: number;
}

/** The strips between the page's sides and the canvas's, as tall as the canvas; none where the strip is under 1 CSS px wide. */
export function layoutSideBars(canvas: CanvasEdges, page: { readonly w: number; readonly h: number }): SideBarsLayout {
  const bar = (x: number, w: number): Box | null => (w < 1 ? null : { x, y: canvas.top, w, h: canvas.bottom - canvas.top });
  return { left: bar(0, canvas.left), right: bar(canvas.right, page.w - canvas.right), px: (canvas.right - canvas.left) / (BASE_WIDTH * 2) };
}

/**
 * Under the game, which comes after them on the page and covers only the picture with anything drawn. The edge lies over the weave, at the
 * right, the picture's side of the left bar; the weave starts at the left, the page's side of it.
 */
const STYLE = 'position:fixed;pointer-events:none;image-rendering:pixelated;display:none';

function makeBar(mirrored: boolean): HTMLDivElement {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('style', mirrored ? `${STYLE};transform:scaleX(-1)` : STYLE);
  document.body.insertBefore(el, document.getElementById('game'));
  return el;
}

/** The two bars, made by their owner and removed with `destroy()`, as the touch buttons' layer is with its scene. */
export class SideBars {
  private readonly left = makeBar(false);
  private readonly right = makeBar(true);
  /** What the styles were last written from. */
  private shown = '';

  update(canvas: CanvasEdges, quiet: boolean): void {
    const page = { w: readViewportRight(), h: document.documentElement.clientHeight };
    const from = [canvas.left, canvas.top, canvas.right, canvas.bottom, page.w, quiet].join();
    if (from === this.shown) return;
    this.shown = from;
    const { left, right, px } = layoutSideBars(canvas, page);
    const size = (art: { w: number; h: number }) => `${art.w * px}px ${art.h * px}px`;
    for (const [el, box] of [[this.left, left], [this.right, right]] as const) {
      el.style.display = box === null ? 'none' : '';
      if (box === null) continue;
      el.style.left = `${box.x}px`;
      el.style.top = `${box.y}px`;
      el.style.width = `${box.w}px`;
      el.style.height = `${box.h}px`;
      el.style.backgroundImage = `url("${quiet ? edgeQuietPng : edgePng}"), url("${weavePng}")`;
      el.style.backgroundRepeat = 'repeat-y, repeat';
      el.style.backgroundPosition = 'right top, left top';
      el.style.backgroundSize = `${size(UI_ART.edge)}, ${size(UI_ART.weave)}`;
    }
  }

  destroy(): void {
    this.left.remove();
    this.right.remove();
  }
}
