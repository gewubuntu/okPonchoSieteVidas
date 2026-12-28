// GDD-ART-07: a text in the pixel font as a game object, drawn to a canvas texture of its own in drawing px and shown at half scale. What it
// draws and where is pixelFont.ts's; this file only talks to Phaser.
import Phaser from 'phaser';
import { UI_LOOK } from '../config/tuning';
import { textLayers, textLines, textOrigin, textSize, type PixelTextLook, type TextLayers } from './pixelFont';

export type { PixelTextLook } from './pixelFont';

/** A texture key no other text has had. */
let made = 0;

export function newTexture(scene: Phaser.Scene): Phaser.Textures.CanvasTexture {
  const key = `pixel-text-${made++}`;
  const texture = scene.textures.createCanvas(key, 1, 1);
  if (texture === null) throw new Error(`Texture ${key} is taken`);
  return texture;
}

export class PixelText extends Phaser.GameObjects.Image {
  private readonly canvas: Phaser.Textures.CanvasTexture;
  private value: string;
  private look: PixelTextLook;
  private drawn: TextLayers;
  /** The origin asked for, on the glyphs' box; `originX` and `originY` are the texture's, padding included. */
  private boxOrigin = { x: 0.5, y: 0.5 };

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, look: PixelTextLook = {}) {
    const canvas = newTexture(scene);
    super(scene, x, y, canvas.key);
    this.canvas = canvas;
    this.value = text;
    this.look = look;
    this.drawn = this.redraw();
    this.setScale(0.5);
    scene.add.existing(this);
    // Scenes are replaced for each level: the texture goes with its text.
    this.once(Phaser.GameObjects.Events.DESTROY, () => scene.textures.remove(canvas.key));
  }

  get text(): string {
    return this.value;
  }

  get color(): string {
    return this.look.color ?? UI_LOOK.cream;
  }

  /** The glyphs' box in game px, the outline and shadow aside. */
  get textWidth(): number {
    return textSize(this.lines(this.value), this.look.size ?? 1).w;
  }

  get textHeight(): number {
    return textSize(this.lines(this.value), this.look.size ?? 1).h;
  }

  getWrappedText(text: string): string[] {
    return this.lines(text);
  }

  setText(text: string): this {
    if (text !== this.value) {
      this.value = text;
      this.drawn = this.redraw();
    }
    return this;
  }

  setColor(color: string): this {
    if (color !== this.color) {
      this.look = { ...this.look, color };
      this.drawn = this.redraw();
    }
    return this;
  }

  override setOrigin(x = 0.5, y = x): this {
    // The Image's own constructor sets an origin before there is a text to take it on; the default is the same.
    if (this.drawn === undefined) return super.setOrigin(x, y);
    this.boxOrigin = { x, y };
    return this.place(this.drawn);
  }

  private lines(text: string): string[] {
    return textLines(text, this.look.wrap, this.look.size ?? 1);
  }

  private redraw(): TextLayers {
    const drawn = textLayers(this.lines(this.value), this.look);
    this.canvas.setSize(drawn.width, drawn.height);
    const ctx = this.canvas.context;
    ctx.clearRect(0, 0, drawn.width, drawn.height);
    for (const layer of drawn.layers) {
      ctx.fillStyle = layer.color;
      for (const r of layer.rects) ctx.fillRect(drawn.pad.left + r.x, drawn.pad.top + r.y, r.w, r.h);
    }
    this.canvas.refresh();
    // `setSize` resizes the frame, not the object, which keeps the size and origin it had.
    this.setSizeToFrame();
    this.place(drawn);
    return drawn;
  }

  private place(drawn: TextLayers): this {
    const at = textOrigin(drawn, this.boxOrigin.x, this.boxOrigin.y);
    return this.setDisplayOrigin(at.x, at.y);
  }
}
